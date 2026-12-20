import { expect, test } from "@playwright/test";

test("guest can save a selected training day locally and reopen it from manual entry", async ({ page, baseURL }) => {
  expect(baseURL).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  const writes: string[] = [];
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.startsWith("/api/") && !["GET", "HEAD"].includes(request.method())) {
      writes.push(url.pathname);
      return route.abort();
    }
    return url.origin === baseURL ? route.continue() : route.abort();
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "以游客身份继续", exact: true }).click();
  await expect(page.getByRole("heading", { name: "今天", exact: true })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "主导航" });
  await expect(nav.getByRole("link")).toHaveText(["首页", "Agent", "设置"]);
  await expect(page.getByTestId("manual-entry")).toBeInViewport();
  await expect(page.getByTestId("personal-entry-form")).toBeHidden();
  await page.screenshot({ path: "node_modules/.cache/support/home-guest.png", animations: "disabled" });
  await page.getByTestId("current-plan-card").click();
  await page.getByLabel("选择训练日", { exact: true }).selectOption({ index: 1 });
  await page.getByRole("link", { name: "在本机记录训练", exact: true }).click();
  await expect(page).toHaveURL(/\/workout$/);
  await expect(page.locator("#day-select")).toHaveValue("2");
  await expect(nav.getByRole("link", { name: "首页", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "返回首页", exact: true })).toHaveAttribute("href", "/");
  const reps = page.getByLabel("实际次数", { exact: true }).first();
  await expect(reps).toHaveValue("");
  await reps.fill("8");
  await page.getByRole("checkbox", { name: "已完成", exact: true }).first().click();
  await page.getByRole("button", { name: "保存训练记录", exact: true }).click();
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem("liftcut-tracker-ui-state")!).state.guestSnapshot.workoutLogs.length
  )).toBe(1);

  await nav.getByRole("link", { name: "首页", exact: true }).click();
  await expect(page.getByTestId("minimal-home")).toBeVisible();
  await page.reload();
  await page.getByText("手动补充一条数据", { exact: true }).click();
  await page.getByRole("link", { name: "训练（本机）", exact: true }).click();
  await expect(page).toHaveURL(/\/workout$/);
  await expect(page.locator("#day-select")).toHaveValue("2");
  await expect(reps).toHaveValue("8");
  await expect(page.getByLabel("实际重量（kg）", { exact: true }).first()).toHaveValue("");
  await expect(page.getByLabel("实际 RPE", { exact: true }).first()).toHaveValue("");
  await page.goto("/settings/data");
  await page.getByRole("button", { name: "预览报告", exact: true }).click();
  const report = page.getByTestId("report-preview");
  await expect(report).toContainText("训练天数");
  await expect(report).toContainText("— × 8");
  await expect(report.locator("tbody tr")).toHaveCount(1);
  expect(writes).toEqual([]);
});
