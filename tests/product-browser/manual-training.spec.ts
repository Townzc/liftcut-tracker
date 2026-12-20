import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

const connectionString = process.env.W1B_TEST_DATABASE_URL!;
const url = new URL(connectionString);
if (!["127.0.0.1", "localhost"].includes(url.hostname) || !url.pathname.startsWith("/liftcut_p1_")) throw Error("Local fixtures only");
const db = new Pool({ connectionString });
const owner = "11111111-1111-4111-8111-111111111111";
const endpoint = "/api/agent/manual-training";
const headers = { Origin: "http://localhost:3103", "X-Workout-Owner": owner };
const plans = async () => (await db.query("select id,name,is_active,updated_at from public.training_plans where user_id=$1 order by name", [owner])).rows;
const receipts = async () => (await db.query(`select c.receipt from agent_private.receipts c join agent_private.runs r on r.id=c.run_id
  where r.user_id=$1 and r.context ? 'manualTraining' order by r.created_at`, [owner])).rows.map(row => row.receipt);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.locator("#email").fill("p1-fixture@example.invalid");
  await page.locator("#password").fill("p1-fixture-password");
  await button(page,"登录").click();
  await page.waitForURL(/\/(?:onboarding)?$/);
  await page.goto("/plan");
  await expect(button(page, "创建并启用空白计划")).toBeEnabled();
  expect((await plans()).filter(p => p.is_active)).toHaveLength(0);
});
test.afterEach(async () => {
  const runs = "select id from agent_private.runs where user_id=$1 and context ? 'manualTraining'";
  await db.query(`update agent_private.runs set current_proposal=null where id in (${runs})`, [owner]);
  for (const table of ["receipts","events","proposals"]) {
    await db.query(`delete from agent_private.${table} where run_id in (${runs})`, [owner]);
  }
  await db.query(`delete from agent_private.runs where id in (${runs})`, [owner]);
  await db.query("delete from public.training_plans where user_id=$1 and id like 'manual-%'", [owner]);
});
test.afterAll(async () => { await db.end(); });

test("save a blank plan, edit, recover a lost response, and switch back after reload", async ({ page }) => {
  await page.locator("#plan-name").fill("晨练");
  await button(page, "创建并启用空白计划").click();
  await expect(button(page, "晨练")).toBeDisabled();
  const before = (await plans()).find(p => p.is_active);
  expect(before.name).toBe("晨练");
  await button(page, "编辑计划").click();
  await page.locator("#edit-plan-name").fill("周末晨练");
  await button(page, "添加动作").click();
  await page.getByLabel("动作名称", { exact: true }).fill("深蹲");
  const save = button(page, "保存并启用新版本");
  let committed = 0;
  await page.route("**" + endpoint, async route => {
    const response = await route.fetch();
    committed = response.status();
    await route.abort();
  }, { times: 1 });
  await save.click();
  await expect(page.getByText(/未收到保存结果/)).toBeVisible();
  expect(committed).toBe(200);
  await save.click();
  await expect(button(page, "周末晨练")).toBeDisabled();
  await expect(page.getByText("深蹲", { exact: true })).toBeVisible();
  expect((await plans()).filter(p => p.id.startsWith("manual-"))).toHaveLength(2);
  expect(await receipts()).toHaveLength(2);
  await page.reload();
  await expect(button(page, "晨练")).toBeEnabled();
  await button(page, "晨练").click();
  await expect(button(page, "周末晨练")).toBeEnabled();
  await expect(button(page, "晨练")).toBeDisabled();
  await expect(page.getByText("深蹲", { exact: true })).toHaveCount(0);
  expect((await plans()).filter(p => p.is_active).map(p => p.id)).toEqual([before.id]);
  expect(await receipts()).toHaveLength(3);
  const remove = page.getByRole("button", { name: "晨练", exact: true }).locator("..")
    .getByRole("button", { name: "删除", exact: true });
  page.once("dialog", dialog => dialog.accept());
  await remove.click();
  await expect(button(page, "晨练")).toHaveCount(0);
  await expect(button(page, "周末晨练")).toBeDisabled();
  await expect(page.getByText("深蹲", { exact: true })).toBeVisible();
  expect((await plans()).filter(p => p.is_active).map(p => p.name)).toEqual(["周末晨练"]);
});

test("manual changes require confirmation, current owner and version, roll back late faults and replay only the same intent", async ({ page }) => {
  const day = { dayNumber: 1, title: "Day 1", notes: "", exercises: [] };
  const plan = { name: "一", notes: "", weeks: [{ weekNumber: 1, days: [day] }] };
  const request = { action: "save", requestKey: randomUUID(), confirmed: true, expected: null, plan };
  const post = (data: unknown) => page.request.post(endpoint, { headers, data });
  expect((await post({...request, confirmed: false})).status()).toBe(400);
  expect((await post({...request, userId: owner})).status()).toBe(400);
  expect((await page.request.post(endpoint,{headers: { Origin: headers.Origin }, data: request})).status()).toBe(400);
  expect((await page.request.post(endpoint,{headers: {...headers, "X-Workout-Owner": randomUUID()}, data: request})).status()).toBe(409);
  const original = (await (await post(request)).json()).value;
  expect(original.requestKey).toBe(request.requestKey);
  expect((await page.request.get("/api/agent/runs/" + original.runId)).status()).toBe(404);
  const before = await plans();
  const expected = (await db.query(`select id,to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as "updatedAt"
    from public.training_plans where user_id=$1 and is_active`, [owner])).rows[0];
  const next = { ...request, expected, requestKey: randomUUID(), plan: { ...plan, name: "二" } };
  expect((await post({...next, expected: null})).status()).toBe(409);
  expect((await post({...next, expected: {...expected, updatedAt: "2025-01-01T00:00:00Z"}})).status()).toBe(409);
  expect((await post({...next, requestKey: request.requestKey})).status()).toBe(409);
  expect((await post({ ...next, plan:{ ...plan, weeks:[{ weekNumber:1, days:[day, day] }] } })).status()).toBe(400);
  await db.query(`create function public.manual_test_fault() returns trigger language plpgsql as $$
    begin raise exception 'test fault'; end $$;
    create trigger manual_test_fault before insert on public.training_plan_days for each row execute function public.manual_test_fault()`);
  try {
    expect((await post(next)).status()).toBe(503);
    expect(await plans()).toEqual(before);
    expect(await receipts()).toHaveLength(1);
  } finally {
    await db.query("drop trigger manual_test_fault on public.training_plan_days; drop function public.manual_test_fault()");
  }
  const concurrent = await Promise.all([post(next),post(next)]);
  const [one,two] = await Promise.all(concurrent.map(response => response.json()));
  expect(one.ok).toBe(true);
  expect(two.value).toEqual(one.value);
  expect((await (await post(request)).json()).value).toEqual(original);
  expect((await plans()).filter(p => p.is_active).map(p => p.name)).toEqual(["二"]);
  expect(await receipts()).toHaveLength(2);
});
