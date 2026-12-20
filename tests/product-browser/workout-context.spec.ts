import {test,expect} from "@playwright/test";
import {Pool} from "pg";
import {randomUUID} from "node:crypto";
const db=new Pool({connectionString:process.env.W1B_TEST_DATABASE_URL}),owner="11111111-1111-4111-8111-111111111111";
const plan=randomUUID(),day=randomUUID(),exercise=randomUUID();
test.afterAll(async()=>{await db.query("delete from workout_sessions where user_id=$1 and training_plan_id=$2",[owner,plan]);await db.query("delete from training_plans where id=$1",[plan]);await db.query('delete from coach_request_usage where user_id=$1',[owner]);await db.end();});
test("conversation context: visible approvals, tab switch, reload, correction, inherited extra set, void and separate redo",async({page})=>{
  // Scripted provider transport; this checks the real browser/API/PG path, not model intelligence.
  await db.query("insert into auth.users values($1) on conflict do nothing",[owner]);
  await db.query('delete from coach_request_usage where user_id=$1',[owner]);
  await db.query("insert into training_plans(id,user_id,name,is_active) values($1,$2,'Context UI fixture',true)",[plan,owner]);
  await db.query("insert into training_plan_weeks values($1,$2,1)",[plan+"w",plan]);
  await db.query("insert into training_plan_days(id,week_id,day_number,title) values($1,$2,1,'Context')",[day,plan+"w"]);
  await db.query("insert into training_plan_exercises(id,day_id,name,sets,rep_range,target_rpe) values($1,$2,'深蹲',1,'99',10)",[exercise,day]);
  await page.goto('/login');await page.locator('#email').fill('p1-fixture@example.invalid');await page.locator('#password').fill('p1-fixture-password');
  await page.getByRole('button',{name:'登录',exact:true}).click();await page.waitForURL(/\/(?:onboarding)?$/);await page.goto('/agent');
  const read=async()=> (await (await page.request.get('/api/workout-sessions')).json()).session;
  const send=async(text:string)=>{const n=await page.getByTestId('coach-turn').count();await page.getByLabel('发给训练助手',{exact:true}).fill(text);
    await page.getByRole('button',{name:'发送',exact:true}).click();await expect(page.getByTestId('coach-turn')).toHaveCount(n+1);
    await expect(page.getByTestId('coach-turn').last()).toHaveAttribute('aria-busy','false');};
  const confirm=async(expected:number)=>{await page.getByTestId('coach-draft').getByRole('button',{name:'确认保存这句话',exact:true}).click();
    await expect(page.getByTestId('coach-draft')).toHaveCount(0);await expect.poll(async()=>(await read()).sets.filter((s:{status:string})=>s.status==='done').length).toBe(expected);};
  await expect(page.getByLabel('发给训练助手',{exact:true})).toBeEnabled();await send('开始训练');
  await page.getByLabel('选择今天的训练日').selectOption(day);await page.getByRole('button',{name:'开始训练',exact:true}).click();
  await expect.poll(async()=>(await read())?.trainingPlanId).toBe(plan);await page.reload();
  await page.getByRole('button',{name:'同意并开启',exact:true}).click();
  // The fixture deliberately quotes the right numbers while dropping the goal
  // or the count. Neither provider response may produce a saveable single set.
  await page.evaluate(()=>{
    const changes:string[]=[];
    (window as unknown as {draftTrace:string[]}).draftTrace=changes;
    const log=document.querySelector('[role=log]')!;
    new MutationObserver(()=>changes.push(log.textContent??'')).observe(log,{childList:true,subtree:true,characterData:true});
  });
  for(const message of ['深蹲目标42公斤，9次 [context-goal]','深蹲42公斤3组每组9次 [context-count]']){
    await send(message);
    await expect(page.getByTestId('coach-draft')).toHaveCount(0);
    await expect(page.getByTestId('coach-turn').last()).toContainText('没有保存');
    expect(await page.evaluate(()=>(window as unknown as {draftTrace:string[]}).draftTrace.some(s=>s.includes('FALSE_RECEIPT')))).toBe(false);
    expect((await read()).sets).toHaveLength(0);
  }
  await send('深蹲42公斤，9次 [context-record]');await expect(page.getByTestId('coach-draft')).toContainText('42 kg × 9');expect((await read()).sets).toHaveLength(0);
  await confirm(1);const first=(await read()).sets[0];
  await page.getByRole('link',{name:'设置',exact:true}).click();await page.getByRole('link',{name:'Agent',exact:true}).click();
  await expect(page.getByRole('log')).toContainText('[context-record]');await page.reload();
  await send('刚才那组不对，5次 [context-correct]');expect((await read()).sets[0].reps).toBe(9);
  await page.getByTestId('coach-draft').getByRole('button',{name:'确认保存这句话',exact:true}).dblclick();
  await expect.poll(async()=>(await read()).sets[0].reps).toBe(5);expect((await read()).sets[0].id).toBe(first.id);
  await send('深蹲重量不变，又做了9次 [context-inherit]');await confirm(2);const inherited=(await read()).sets.find((s:{setIndex:number})=>s.setIndex===2);
  expect(inherited.weightKg).toBe(42);expect(inherited.rpe).toBeNull();
  await send('刚才那组不算，重新做 [context-void]');await expect(page.getByTestId('coach-draft')).toContainText('作废');await confirm(1);
  await send('深蹲42公斤，9次 [context-redo]');
  await expect(page.getByTestId('coach-turn').last()).toContainText('次数已达上限');
  await expect(page.getByTestId('coach-draft')).toHaveCount(0);
  expect((await read()).sets).toHaveLength(2);
  // Only advance the synthetic account's quota window. The retry still uses
  // the real quota function, a new turn ID and the same verified session.
  await db.query("update coach_request_usage set created_at=created_at-interval '61 seconds' where user_id=$1",[owner]);
  await send('深蹲42公斤，9次 [context-redo]');await confirm(2);
  const final=await read();expect(final.sets).toHaveLength(3);expect(final.sets.find((s:{id:string})=>s.id===inherited.id).status).toBe('voided');
  expect(final.prescription.exercises[0].sets).toBe(1);
  await page.evaluate(()=>{const trace:string[]=[];(window as unknown as {observed:string[]}).observed=trace;
    new MutationObserver(()=>trace.push(document.querySelector('[role=log]')?.textContent??'')).observe(document.querySelector('[role=log]')!,{childList:true,subtree:true,characterData:true});});
  await send('训练是不是还差一个动作？ [context-audit]');
  await expect(page.getByTestId('coach-turn').last()).toContainText('已确认完成的记录：深蹲 2组');
  expect(await page.evaluate(()=>(window as unknown as {observed:string[]}).observed.some(x=>x.includes('FORGED_COMPLETION')))).toBe(false);
  expect(await read()).toEqual(final);
  await send('刚才深蹲做了11次，重量忘了，别替我猜。 [context-unknown]');
  await expect(page.getByTestId('coach-draft')).toContainText('— kg × 11');
  await expect(page.getByTestId('coach-turn').last()).not.toContainText('记下了');
  await page.getByRole('button',{name:'取消草稿',exact:true}).click();
  expect(await read()).toEqual(final);
  await page.screenshot({path:'node_modules/.cache/w1b/context-confirmed.png',fullPage:true});
  // After an extra set and a void, a user can switch off the model and still
  // correct the original set and finish without duplicate rows or a lost log.
  await page.getByRole('button',{name:'对话选项'}).click();
  await page.getByRole('button',{name:'关闭自然对话'}).click();
  await send('更正 深蹲 第 1 组 7 次');
  await expect(page.getByTestId('coach-draft')).toContainText('5 → 7');
  expect(await read()).toEqual(final);
  await page.getByTestId('coach-draft').getByRole('button',{name:'确认保存这句话',exact:true}).dblclick();
  await expect.poll(async()=>(await read()).sets.find((s:{id:string})=>s.id===first.id)?.reps).toBe(7);
  const corrected=await read();
  expect(corrected.sets).toHaveLength(3);
  expect(corrected.sets.filter((s:{status:string})=>s.status==='done')).toHaveLength(2);
  await send('练完了');
  expect((await read()).status).toBe('active');
  await page.getByRole('button',{name:'确认结束训练',exact:true}).click();
  await expect.poll(async()=>(await db.query("select status from workout_sessions where id=$1",[final.id])).rows[0]?.status).toBe('ended');
});
