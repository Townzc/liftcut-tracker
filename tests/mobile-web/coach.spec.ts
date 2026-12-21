import { expect } from "@playwright/test";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { MODEL_DATA } from "@liftcut/core/model-data";
import { test, expectBearerOnly, relay, signIn, type Sent } from "./helpers";
// Replies come from the scripted model fixture (never real-model evidence); the API, queue and PostgreSQL writes are real.
const db = new Pool({ connectionString: process.env.W1B_TEST_DATABASE_URL });
const user = "11111111-1111-4111-8111-111111111111", plan = randomUUID(), day = randomUUID(), exercise = randomUUID();
test.beforeAll(async () => {
  await db.query("insert into auth.users values($1) on conflict do nothing", [user]);
  await db.query("update public.training_plans set is_active=false where user_id=$1", [user]);
  await db.query("insert into public.training_plans(id,user_id,name,is_active) values($1,$2,'Mobile coach plan',true)", [plan, user]);
  await db.query("insert into public.training_plan_weeks values($1,$2,1)", [plan + "w", plan]);
  await db.query("insert into public.training_plan_days(id,week_id,day_number,title) values($1,$2,1,'手机训练 C')", [day, plan + "w"]);
  await db.query("insert into public.training_plan_exercises(id,day_id,name,sets,rep_range,target_rpe) values($1,$2,'深蹲',3,'8-12',7)", [exercise, day]);
  await db.query("delete from coach_request_usage where user_id=$1", [user]);
});
test.afterAll(async () => {
  await db.query("delete from workout_sessions where user_id=$1 and training_plan_id=$2", [user, plan]);
  await db.query("delete from training_plans where user_id=$1 and id=$2", [user, plan]);
  await db.query("delete from coach_request_usage where user_id=$1", [user]); await db.end();
});

test("the phone chat asks consent, streams a reply and saves a workout draft only after confirmation, through the queue", async ({ page }) => {
  const errors: string[] = [], sent: Sent[] = [];
  page.on("pageerror", e => errors.push(e.message)); await relay(page, sent);
  await signIn(page);
  await page.getByRole("button", { name: "开始训练" }).click();
  await expect(page.getByText("进行中的训练 · 手机训练 C")).toBeVisible(); await expect(page.getByTestId("today-ready")).toBeVisible();
  await page.getByRole("link", { name: "教练" }).click();
  await page.getByRole("button", { name: "AI 对话", exact: true }).click();
  // The consent list is the same allowlist the server filters with.
  await expect(page.getByTestId("coach-data-category")).toHaveCount(MODEL_DATA.length);
  await page.getByRole("button", { name: "同意并开启" }).click();
  const input = page.getByLabel("发给训练助手"), turns = page.getByTestId("coach-turn");
  const logs = async () => (await db.query(`select l.reps,l.weight_kg,l.rpe,l.weight_source from set_logs l join workout_sessions s on s.id=l.session_id
    where s.training_plan_id=$1 and l.status='done'`, [plan])).rows;

  await input.fill("刚才那组深蹲我实打实做了八次，用的是五十公斤，帮我记上"); await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(turns.last()).toContainText("请核对下方草稿，确认后才会保存。目前尚未写入记录。");
  await expect(turns.last()).toContainText("第 1 组: 50 kg × 8 次 · RPE —");
  expect(await logs()).toEqual([]); // A draft is not a record.
  await page.screenshot({ path: "node_modules/.cache/mobile-web/coach-draft-mobile.png", fullPage: true });
  await turns.last().getByRole("button", { name: "确认记录" }).click();
  await expect(turns.last()).toContainText(/记录待同步|记录已保存/);
  await expect.poll(logs).toEqual([{ reps: 8, weight_kg: "50", rpe: null, weight_source: "user_said" }]);

  // An unconfirmed draft is closed by the next message and never written.
  await input.fill("刚才那组深蹲我实打实做了八次，用的是五十公斤，帮我记上"); await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(turns.last().getByRole("button", { name: "确认记录" })).toBeVisible();
  await input.fill("你好"); await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(turns.last()).toContainText("你好，可以自然地问我记录");
  await expect(turns.nth(1)).toContainText("这份草稿已关闭"); await expect(page.getByRole("button", { name: "确认记录" })).toHaveCount(0);
  expect(await logs()).toHaveLength(1);
  await page.screenshot({ path: "node_modules/.cache/mobile-web/coach-mobile.png", fullPage: true });
  expectBearerOnly(sent); expect(errors).toEqual([]);
});

test("a body entry drafted in the phone chat is saved once, after confirmation, through the web's records API", async ({ page }) => {
  const errors: string[] = [], sent: Sent[] = [];
  page.on("pageerror", e => errors.push(e.message)); await relay(page, sent, 800); // Keep the history relay in flight beyond the confirmed database write.
  const entries = async () => (await db.query("select id,request from personal_record_events where user_id=$1 and request->>'source'='conversation'", [user])).rows;
  const before = (await entries()).map(r => r.id);
  try {
    await signIn(page); await page.getByRole("link", { name: "教练" }).click();
    await page.getByRole("button", { name: "AI 对话", exact: true }).click(); await page.getByRole("button", { name: "同意并开启" }).click();
    await page.getByLabel("发给训练助手").fill("昨天早上秤了一下，是七十二点五公斤，帮我补上吧"); await page.getByRole("button", { name: "发送", exact: true }).click();
    const turn = page.getByTestId("coach-turn").last();
    await expect(turn).toContainText("体重 · 72.5 kg"); await expect(turn).toContainText("腰围 · — cm");
    expect(await entries()).toHaveLength(before.length); // A draft is not a record.
    await turn.getByRole("button", { name: "确认补录" }).dblclick();
    await expect(turn).toContainText("记录已保存");
    await expect.poll(async () => (await entries()).length).toBe(before.length + 1);
    const saved = (await entries()).find(r => !before.includes(r.id))!.request;
    expect([saved.entry.kind, saved.entry.weightKg, saved.entry.waistCm, saved.text]).toEqual(["body", 72.5, null, "昨天早上秤了一下，是七十二点五公斤，帮我补上吧"]);
    expectBearerOnly(sent); expect(errors).toEqual([]);
  } finally {
    await page.unrouteAll({ behavior: "wait" }); // Drain before removing this test's confirmed records.
    await db.query("delete from personal_record_events where user_id=$1 and not (id = any($2))", [user, before]);
  }
});

test("a rejected body draft survives restart, needs explicit removal, and the next entry survives a lost receipt", async ({ page }) => {
  page.setDefaultTimeout(10000);
  const sent: Sent[] = [], attempts: string[] = [], errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await relay(page, sent);
  const entries = async () => (await db.query("select id,request from personal_record_events where user_id=$1", [user])).rows;
  const before = (await entries()).map(r => r.id);
  let rejected = 0, committed = 0;
  await page.route("**/api/personal-records", async route => {
    const request = route.request();
    if (request.method() !== "POST") return route.fallback();
    sent.push({ url: request.url(), authorization: request.headers().authorization, cookie: request.headers().cookie });
    attempts.push(request.postData()!);
    if (attempts.length === 1) {
      // The issued proof is for 72.5 kg. A different value must be rejected by the real write API.
      const cmd = request.postDataJSON();
      const response = await route.fetch({ postData: { ...cmd, entry: { ...cmd.entry, weightKg: 80 } } });
      rejected = response.status();
      return route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "http://localhost:8099" } });
    }
    if (attempts.length === 2) {
      const response = await route.fetch();
      committed = response.status();
      return route.abort("failed"); // Commit succeeded. The phone never saw that receipt.
    }
    return route.fallback();
  });
  try {
    await signIn(page);
    const coach = page.getByRole("link", { name: "教练" });
    await coach.click();
    await page.getByRole("button", { name: "AI 对话", exact: true }).click();
    await page.getByRole("button", { name: "同意并开启" }).click();
    const turn = page.getByTestId("coach-turn").last();
    const submit = async () => {
      await page.getByLabel("发给训练助手").fill("昨天早上秤了一下，是七十二点五公斤，帮我补上吧");
      await page.getByRole("button", { name: "发送", exact: true }).click();
      await turn.getByRole("button", { name: "确认补录" }).click();
    };
    const remove = page.getByRole("button", { name: "移除这条待同步记录", exact: true });
    await submit();
    await expect(remove).toBeVisible();
    expect(rejected).toBe(409);
    await expect(turn).not.toContainText("记录已保存");
    await expect(page.getByTestId("coach-history-synced")).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/\/coach$/);
    await expect(remove).toBeVisible();
    await expect(page.getByText(/体重 · 72.5 kg/).last()).toBeVisible();
    await remove.click();
    await page.getByRole("button", { name: "取消", exact: true }).click();
    await expect(remove).toBeVisible();
    expect(attempts).toHaveLength(1);
    expect(await entries()).toHaveLength(before.length);
    await remove.click();
    await page.getByRole("button", { name: "确认移除并继续同步" }).click();
    await expect(remove).toHaveCount(0);
    await submit();
    await expect.poll(() => committed).toBe(200);
    await expect(turn).toContainText("记录待同步");
    await expect(turn).toContainText("记录已保存", { timeout: 15000 });
    expect(attempts).toHaveLength(3);
    expect(attempts[1]).toBe(attempts[2]);
    const saved = (await entries()).filter(r => !before.includes(r.id));
    expect(saved).toHaveLength(1);
    expect(saved[0].id).toBe(JSON.parse(attempts[1]).id);
    expect(saved[0].request.entry.weightKg).toBe(72.5);
    expectBearerOnly(sent); expect(errors).toEqual([]);
  } finally {
    await page.unrouteAll({ behavior: "wait" });
    await db.query("delete from personal_record_events where user_id=$1 and id=any($2)", [user, attempts.map(body => JSON.parse(body).id)]);
  }
});

test("a quick draft in an active workout uses the shared set queue with an undo receipt", async ({ page }) => {
  const sent: Sent[] = [], writes: string[] = [];
  await db.query("delete from workout_sessions where user_id=$1 and training_plan_id=$2", [user, plan]);
  await relay(page, sent);
  page.on("request", req => { if (req.method() === "POST") writes.push(new URL(req.url()).pathname); });
  await signIn(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("开始训练").click();
  await expect(page.getByText("进行中的训练 · 手机训练 C")).toBeVisible();
  await expect(page.getByTestId("today-ready")).toBeVisible();
  await page.getByRole("link", { name: "教练" }).click();
  const input = page.getByLabel("快速记录内容");
  await input.fill("深蹲 40 公斤，8 次");
  await button("预览记录").click();
  await expect(page.getByText("第 1 组: 40 kg × 8 次 · RPE —")).toBeVisible();
  const logs = async () => (await db.query(`select l.reps,l.weight_kg,l.rpe from set_logs l join workout_sessions s on s.id=l.session_id
    where s.training_plan_id=$1 and l.status='done'`, [plan])).rows;
  expect(await logs()).toEqual([]);
  await button("确认记录").dblclick();
  await expect(page.getByText("记录已保存。")).toBeVisible();
  expect(await logs()).toEqual([{ reps: 8, weight_kg: "40", rpe: null }]);
  await page.goBack();
  await expect(page.getByText("已完成 1 / 3 组")).toBeVisible();
  await button("撤销这句话").click();
  await expect(page.getByTestId("today-ready")).toBeVisible();
  await expect.poll(logs).toEqual([]);
  expect(writes).not.toContain("/api/ai/coach");
  expect(writes).not.toContain("/api/personal-records");
  expectBearerOnly(sent);
});

test("a slow reply can be stopped without replaying it or losing new typing, then edited before retry", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  const errors: string[] = [], sent: Sent[] = [], posts: string[] = [], mutations: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    if (r.method() === "POST" && /\/api\/(personal-records|workout-commands|workout-sessions)/.test(r.url())) mutations.push(r.url());
  });
  await relay(page, sent);
  let release = () => {};
  const hold = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/ai/coach", async route => {
    const req = route.request();
    if (req.method() !== "POST") return route.fallback();
    posts.push(req.postData()!);
    const headers = { "access-control-allow-origin": "http://localhost:8099" };
    if (posts.length === 1) {
      await hold;
      const result = { requestId: req.postDataJSON().id, message: "STALE_LATE_REPLY", provider: "fixture", model: "m", sources: [] };
      return route.fulfill({ headers, contentType: "application/x-ndjson", body: JSON.stringify({ type: "result", result }) + "\n" });
    }
    if (posts.length === 2) return route.fulfill({ headers, status: 429, json: { error: "INTERNAL_DETAIL_MUST_STAY_PRIVATE" } });
    return route.fallback();
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const input = page.getByLabel("发给训练助手"), turns = page.getByTestId("coach-turn");
  try {
    await signIn(page); await page.getByRole("link", { name: "教练" }).click();
    await button("AI 对话").click();
    await expect(page.getByText("开启训练助手", { exact: true })).toBeInViewport();
    await expect(button("同意并开启")).toBeInViewport({ ratio: 1 });
    await expect(input).toHaveCount(0);await expect(button("发送")).toHaveCount(0);
    await page.screenshot({ path: "node_modules/.cache/mobile-web/coach-disclosure.png" });
    await button("同意并开启").click();
    await button("上次训练做了什么？").click();
    await expect(input).toHaveValue("上次训练做了什么？"); expect(posts).toHaveLength(0);
    await button("发送").dblclick();
    await expect.poll(() => posts.length).toBe(1);
    await expect(button("停止")).toBeEnabled();
    await input.fill("下一句话先不发");
    await button("停止").click();
    await expect(turns.last()).toContainText("已停止接收回复");
    await expect(input).toHaveValue("下一句话先不发"); await expect(button("重新编辑")).toBeDisabled();
    release();
    await input.fill(""); await button("重新编辑").click();
    await expect(input).toHaveValue("上次训练做了什么？");
    expect(posts).toHaveLength(1);
    await input.fill("换一条再试"); await button("发送").click();
    await expect(turns.last()).toContainText("请求太频繁");
    await expect(turns.getByText(/AI 生成/)).toHaveCount(0);
    await expect(page.getByText(/STALE_LATE_REPLY|INTERNAL_DETAIL_MUST_STAY_PRIVATE/)).toHaveCount(0);
    await page.screenshot({ path: "node_modules/.cache/mobile-web/coach-retry.png" });
    expect(JSON.parse(posts[1]).history).toEqual([]);
    expect(JSON.parse(posts[1]).id).not.toBe(JSON.parse(posts[0]).id);
    await button("重新编辑").click(); await expect(input).toHaveValue("换一条再试");
    expect(posts).toHaveLength(2);
    // Exercise the real streaming quota path independently of prior fixture turns.
    await db.query("delete from coach_request_usage where user_id=$1", [user]);
    await db.query("insert into coach_request_usage(id,user_id) select gen_random_uuid(),$1 from generate_series(1,6)", [user]);
    await button("发送").click();
    await expect(turns).toHaveCount(3); await expect(turns.last()).toContainText("请求太频繁");
    expect((await db.query("select id from coach_request_usage where user_id=$1", [user])).rowCount).toBe(6);
    await db.query("update coach_request_usage set created_at=now()-interval '2 minutes' where user_id=$1", [user]);
    const phrase = "昨天早上秤了一下，是七十二点五公斤，帮我补上吧";
    await input.fill(phrase); await button("发送").click();
    await expect(turns.last()).toContainText("体重 · 72.5 kg");
    await button("重新编辑").click(); await expect(input).toHaveValue(phrase);
    await expect(button("确认补录")).toHaveCount(0); expect(posts).toHaveLength(4);
    await button("发送").click(); await expect(button("确认补录")).toBeVisible();
    await button("取消草稿").click(); await expect(turns.last()).toContainText("草稿已取消");
    await expect(button("确认补录")).toHaveCount(0);
    await expect(page.getByTestId("coach-history-synced")).toBeVisible();
    await page.reload(); await expect(turns.last()).toContainText("草稿已取消");
    await expect(button("确认补录")).toHaveCount(0);
    await expect(page.getByText(/STALE_LATE_REPLY|INTERNAL_DETAIL_MUST_STAY_PRIVATE/)).toHaveCount(0);
    expect(posts).toHaveLength(5); expect(mutations).toEqual([]); expect(errors).toEqual([]);
    expectBearerOnly(sent);
  } finally { release(); }
});
