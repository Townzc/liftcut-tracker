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
    await button("AI 对话").click(); await expect(page.getByLabel("发给训练助手")).toHaveValue("");
    await button("快速记录").click(); await expect(input).toHaveValue("深蹲 45 公斤，9 次");
    await button("预览记录").click();
    expect(commands).toEqual([]); expect(await created()).toEqual([]);
    offline = true;
    await button("确认记录").dblclick();
    await expect(page.getByText(/已加入待同步/)).toBeVisible();
    await page.screenshot({ path: "node_modules/.cache/mobile-web/quick-offline.png" });
    await expect.poll(() => commands.length).toBeGreaterThan(0);
    expect(await created()).toEqual([]);
    offline = false;
    await expect(page.getByText("已保存，服务端记录已确认。")).toBeVisible({ timeout: 15000 });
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
