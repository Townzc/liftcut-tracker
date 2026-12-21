import { devices, expect, test, webkit, type Page } from "@playwright/test";

async function practice(page: Page, en: boolean) {
  const posts: string[] = [];
  page.on("request", req => {
    if (req.method() !== "GET" && req.method() !== "OPTIONS" && new URL(req.url()).pathname.startsWith("/api/")) posts.push(req.url());
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const sample = page.getByTestId("guide-preview"), view = page.getByTestId("first-steps");
  const file = en ? "en" : "zh";
  await expect(view).toContainText(en ? "Squat 40 kg x 8 reps" : "深蹲 40 公斤，8 次");
  await page.screenshot({ path: `node_modules/.cache/w1b/guide-${file}.png`, fullPage: true });
  await button(en ? "Weight" : "体重").click(); await button(en ? "Preview example" : "预览示例").click();
  await expect(sample).toContainText("65 kg");
  await button(en ? "Back" : "上一步").click(); await button(en ? "Lunch" : "饮食").click();
  await button(en ? "Preview example" : "预览示例").click(); await expect(sample).toContainText(en ? "noodles" : "牛肉面");
  await button(en ? "Back" : "上一步").click(); await button(en ? "Exercise" : "训练").click();
  await button(en ? "Preview example" : "预览示例").click(); await expect(sample).toContainText("40 kg × 8");
  await button(en ? "Confirm example" : "确认示例").click();
  await expect(view).toContainText(en ? "Practice complete" : "练习完成");
  await expect(view).toContainText("PDF"); await expect(view).toContainText("Agent");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `node_modules/.cache/w1b/guide-places-${file}.png`, fullPage: true });
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("liftcut-guest-record-v1:")))).toEqual([]);
  expect(await page.context().cookies()).not.toContainEqual(expect.objectContaining({ name: "liftcut_guest" }));
  expect(posts).toEqual([]);
}

test("a narrow screen visitor can finish the guide, enter only on request and revisit it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/guide");
  await practice(page, false);
  await page.getByRole("button", { name: "免注册，开始记录" }).click();
  await expect(page).toHaveURL(/\/agent$/); await expect(page.locator("#coach-input")).toHaveValue("");
  await expect(page.getByText(/访客模式 · 数据保存在本机/)).toBeVisible();
  await expect(page.getByTestId("coach-turn")).toHaveCount(0);
  await page.getByRole("navigation").getByRole("link", { name: "设置" }).click();
  await page.getByRole("link", { name: "新手教程" }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await page.getByRole("button", { name: "跳到 Agent" }).click();
  await expect(page.locator("#coach-input")).toHaveValue("");
});

test("iPhone WebKit supports practice in dark mode from the login page", async () => {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({ ...devices["iPhone 13"], baseURL: "http://localhost:3103", colorScheme: "dark" });
    await page.goto("/login"); await page.getByRole("link", { name: /新手教程/ }).click();
    await page.getByRole("button", { name: "English" }).click();
    await practice(page, true);
    await page.getByRole("button", { name: "Try without signing up" }).click();
    await expect(page.locator("#coach-input")).toBeEnabled();
    await expect(page.getByText(/Guest · data stays/)).toBeVisible();
  } finally { await browser.close(); }
});

test("a signed-in user can open a shared guide link and keep their account", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#email").fill("p1-fixture@example.invalid");
  await page.locator("#password").fill("p1-fixture-password");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByTestId("current-plan-card")).toBeVisible();
  await page.goto("/guide");
  await page.getByRole("button", { name: "跳到 Agent" }).click();
  await expect(page.locator("#coach-input")).toBeEnabled();
  await expect(page.getByText(/访客模式 · 数据保存在本机/)).toHaveCount(0);
  expect(await page.context().cookies()).not.toContainEqual(expect.objectContaining({ name: "liftcut_guest" }));
  expect((await page.request.get("/api/personal-records")).status()).toBe(200);
});
