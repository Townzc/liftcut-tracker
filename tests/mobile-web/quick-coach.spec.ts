import { expect } from "@playwright/test";
import { Pool } from "pg";
import { test, expectBearerOnly, relay, signIn, type Sent } from "./helpers";

const db = new Pool({ connectionString: process.env.W1B_TEST_DATABASE_URL });
const user = "11111111-1111-4111-8111-111111111111";
test.afterAll(() => db.end());

test("no plan or AI needed: review, change, cancel, confirm once, lose connectivity and undo", async ({ page }) => {
  const sent: Sent[] = [], ai: string[] = [], commands: string[] = [], errors: string[] = [];
  const changes = async () => (await db.query("select id,request from personal_record_events where user_id=$1", [user])).rows;
  const before = (await changes()).map(r => r.id);
  const created = async () => (await changes()).filter(r => !before.includes(r.id));
  await db.query("update training_plans set is_active=false where user_id=$1", [user]);
  await relay(page, sent);
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    if (r.method() === "POST" && /\/api\/(ai\/coach|coach\/history)$/.test(r.url())) ai.push(r.postData() ?? "");
  });
  let offline = false;
  await page.route("**/api/personal-records", route => {
    if (route.request().method() === "POST") {
      commands.push(route.request().postData()!);
      if (offline) return route.abort("failed");
    }
    return route.fallback();
  });
  try {
    await signIn(page);
    await expect(page.getByText(/还没有训练计划/)).toBeVisible();
    await page.getByRole("link", { name: "教练" }).click();
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const input = page.getByLabel("快速记录内容");
    await expect(input).toHaveValue("");
    await page.screenshot({ path: "node_modules/.cache/mobile-web/quick-entry.png" });
    await expect(button("预览记录")).toBeDisabled();
    await button("深蹲").click(); await expect(input).toHaveValue("深蹲 ");
    await input.fill("明天深蹲 40 公斤，8 次"); await button("预览记录").click();
    await expect(page.getByText(/没识别到一条完整记录/)).toBeVisible();
    await expect(button("确认记录")).toHaveCount(0);
    await input.fill("深蹲 40 公斤，8 次"); await button("预览记录").click();
    await expect(page.getByText("40 kg · 8 次 · — 组", { exact: true })).toBeVisible();
    await expect(page.getByText("RPE · —", { exact: true })).toBeVisible();
    await page.screenshot({ path: "node_modules/.cache/mobile-web/quick-preview.png" });
    await button("修改").click(); await expect(input).toHaveValue("深蹲 40 公斤，8 次");
    await input.fill("午餐 牛肉面"); await button("预览记录").click(); await button("取消").click();
    await expect(input).toHaveValue(""); await input.fill("深蹲 45 公斤，9 次");
    await button("AI 对话").click(); await expect(button("同意并开启")).toBeVisible();
    await expect(page.getByTestId("coach-input")).toHaveCount(0);await expect(button("发送")).toHaveCount(0);
    await button("快速记录").click(); await expect(input).toHaveValue("深蹲 45 公斤，9 次");
    await button("预览记录").click();
    expect(commands).toEqual([]); expect(await created()).toEqual([]);
    offline = true;
    await button("确认记录").dblclick();
    await expect(page.getByText(/记录待同步/)).toBeVisible();
    await page.screenshot({ path: "node_modules/.cache/mobile-web/quick-offline.png" });
    await expect.poll(() => commands.length).toBeGreaterThan(0);
    expect(await created()).toEqual([]);
    offline = false;
    await expect(page.getByText("记录已保存。")).toBeVisible({ timeout: 15000 });
    expect(new Set(commands).size).toBe(1); expect(commands.length).toBeGreaterThan(1);
    await page.screenshot({ path: "node_modules/.cache/mobile-web/quick-saved.png" });
    const rows = await created();
    expect(rows).toHaveLength(1);
    expect(rows[0].request.entry).toEqual({ kind: "exercise", exerciseName: "深蹲", date: rows[0].request.anchorDate,
      sets: null, reps: 9, weightKg: 45, rpe: null });
    await button("撤销刚才的记录").click();
    await expect(page.getByText("已撤销这条记录。")).toBeVisible();
    expect((await created()).find(r => r.id !== rows[0].id)?.request).toMatchObject({ action: "undo", recordId: rows[0].id });
    expect(ai).toEqual([]); expectBearerOnly(sent); expect(errors).toEqual([]);
  } finally {
    await page.unrouteAll({ behavior: "wait" });
    await db.query("delete from personal_record_events where user_id=$1 and id=any($2)", [user, commands.map(body => JSON.parse(body).id)]);
  }
});

test("unclear totals need a correction, then three sets remain one confirmed standalone entry", async ({ page }) => {
  await db.query("update training_plans set is_active=false where user_id=$1", [user]);
  const sent: Sent[] = [], ids: string[] = [], chat: string[] = [];
  await relay(page, sent);
  page.on("request", r => {
    if (r.method() !== "POST") return;
    const path = new URL(r.url()).pathname;
    if (path === "/api/personal-records") ids.push(r.postDataJSON().id);
    if (["/api/ai/coach", "/api/coach/history", "/api/workout-commands", "/api/workout-sessions"].includes(path)) chat.push(path);
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const line = "深蹲 3 组，每组 8 次";
  try {
    await signIn(page);
    await button("去快速记录").click();
    const editor = page.getByLabel("快速记录内容");
    await editor.fill("深蹲 3 组 8 次"); await button("预览记录").click();
    await expect(page.getByText(/请说清每组次数/)).toBeVisible();
    await expect(editor).toHaveValue("深蹲 3 组 8 次");
    await expect(button("确认记录")).toHaveCount(0);
    await editor.fill(line); await button("预览记录").click();
    await expect(page.getByText("— kg · 3 组 × 8 次", { exact: true })).toBeVisible();
    await expect(page.getByText("RPE · —", { exact: true })).toBeVisible();
    await page.screenshot({ path: "node_modules/.cache/mobile-web/quick-per-set.png" });
    expect(ids).toEqual([]);
    await button("确认记录").dblclick();
    await expect(page.getByText("记录已保存。")).toBeVisible();
    expect(ids).toHaveLength(1);
    const saved = await db.query("select request from personal_record_events where user_id=$1 and id=$2", [user, ids[0]]);
    expect(saved.rows[0].request).toMatchObject({ text: line, entry: { kind: "exercise", exerciseName: "深蹲", weightKg: null, sets: 3, reps: 8, rpe: null } });
    await button("查看单独记录").click();
    const row = page.getByTestId(`entry-${ids[0]}`);
    await expect(row).toContainText("— kg · 3 组 × 8 次");
    await row.getByRole("button", { name: "撤销", exact: true }).click();
    await row.getByRole("button", { name: "确认撤销", exact: true }).click();
    await expect(row).toContainText("已撤销");
    expect(ids).toHaveLength(2);
    const history = await db.query("select parent_id from personal_record_events where user_id=$1 and id=$2", [user, ids[1]]);
    expect(history.rows).toEqual([{ parent_id: ids[0] }]);
    expect(chat).toEqual([]); expectBearerOnly(sent);
  } finally {
    await page.unrouteAll({ behavior: "wait" });
    await db.query("delete from personal_record_events where user_id=$1 and id=any($2)", [user, ids]);
  }
});

test("a first-time user can find standalone records, retry a failed read and undo one after an offline restart", async ({ page }) => {
  test.setTimeout(75000);
  await db.query("update training_plans set is_active=false where user_id=$1", [user]);
  const commands: string[] = [], errors: string[] = [], sent: Sent[] = [];
  await relay(page, sent);
  page.on("pageerror", e => errors.push(e.message));
  let blockRead = true, blockUndo = false;
  const chatWrites: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/(ai\/coach|coach\/history)$/.test(path) && !["GET", "OPTIONS"].includes(request.method())) {
      chatWrites.push(request.method() + " " + path);
    }
  });
  await page.route("**/api/personal-records", route => {
    const request = route.request();
    if (request.method() === "GET" && blockRead) return route.abort("failed");
    if (request.method() === "POST") {
      const raw = request.postData()!;
      commands.push(raw);
      if (blockUndo && JSON.parse(raw).action === "undo") return route.abort("failed");
    }
    return route.fallback();
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const ids = () => commands.map(b => JSON.parse(b).id);
  const writes = () => commands.filter(b => JSON.parse(b).action === "undo");
  try {
    await page.setViewportSize({ width: 320, height: 640 });
    await signIn(page);
    await button("去快速记录").click();
    const examples = ["午餐 牛肉面", "体重 68.4 公斤", "深蹲 40 公斤，8 次"];
    for (const [i, sample] of examples.entries()) {
      if (i > 0) await button("再记一条").click();
      await page.getByLabel("快速记录内容").fill(sample);
      await button("预览记录").click();
      await button("确认记录").click();
      await expect(page.getByText("记录已保存。")).toBeVisible();
    }
    expect(commands).toHaveLength(3);
    const [meal, weight, squat] = ids().map(id => page.getByTestId(`entry-${id}`));
    await button("查看单独记录").click();
    await expect(page.getByText(/暂时无法读取单独记录/)).toBeVisible();
    await expect(page.getByText(/还没有单独记录/)).toHaveCount(0);
    blockRead = false; await button("重试").click();
    await expect(squat).toContainText("40 kg · 8 次 · — 组");
    await expect(meal).toContainText("牛肉面"); await expect(weight).toContainText("68.4 kg");
    await page.screenshot({ path: "node_modules/.cache/mobile-web/entries-list.png" });
    const undo = squat.getByRole("button", { name: "撤销", exact: true });
    await undo.click(); await expect(squat).toContainText("撤销这整条记录");
    await squat.getByRole("button", { name: "取消" }).click(); expect(writes()).toEqual([]);
    blockUndo = true;
    await undo.click(); await squat.getByRole("button", { name: "确认撤销" }).dblclick();
    await expect(squat).toContainText("撤销待同步"); await expect(squat).not.toContainText("已撤销");
    await expect.poll(() => writes().length).toBeGreaterThan(0);
    await page.goBack();
    await expect(page.getByText("记录待同步。")).toBeVisible();
    await expect(button("撤销刚才的记录")).toHaveCount(0);
    await page.goto("/history?view=entries");
    await expect(squat).toContainText("撤销待同步"); await expect(undo).toHaveCount(0);
    blockUndo = false; await expect(squat).toContainText("已撤销", { timeout: 18000 });
    await page.reload(); await expect(squat).toContainText("已撤销"); await expect(undo).toHaveCount(0);
    await expect(weight).not.toContainText("已撤销"); await expect(meal).not.toContainText("已撤销");
    await page.screenshot({ path: "node_modules/.cache/mobile-web/entries-undone.png" });
    await button("计划训练").click(); await expect(page.getByText("训练日历", { exact: true })).toBeVisible();
    await button("单独记录").click(); await expect(squat).toContainText("已撤销");
    expect(new Set(writes()).size).toBe(1);
    const result = await db.query("select id,parent_id from personal_record_events where user_id=$1 and id=any($2)", [user, ids()]);
    expect(result.rows).toHaveLength(4);
    expect(result.rows.filter(r => r.parent_id)).toEqual([{ id: ids()[3], parent_id: ids()[2] }]);
    expect(errors).toEqual([]); expectBearerOnly(sent);
    expect(chatWrites).toEqual([]); // Reading chat history must never post the entry to a model.
  } finally {
    await page.unrouteAll({ behavior: "wait" });
    await db.query("delete from personal_record_events where user_id=$1 and id=any($2)", [user, ids()]);
  }
});
