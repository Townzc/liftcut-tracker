import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("guest previews selected records before PDF download and keeps undo history in JSON", async ({ page, baseURL }) => {
  // Use the actual guest form and local persistence in a fresh, isolated browser context.
  expect(baseURL).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== baseURL || (url.pathname.startsWith("/api/") && !["GET", "HEAD"].includes(request.method()))) {
      return route.abort();
    }
    return route.continue();
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const downloads: string[] = [];
  page.on("download", file => downloads.push(file.suggestedFilename()));

  await page.goto("/login");
  await button("以游客身份继续").click();
  await page.getByText("手动补充一条数据", { exact: true }).click();
  const form = page.getByTestId("personal-entry-form");
  await form.getByLabel("体重（kg）").fill("72.53");
  await button("保存补录").click();
  await expect(form.getByRole("status")).toContainText("已保存在本机");
  await button("饮食记录").click();
  const meal = "午餐鸡肉饭Q963", voidedMeal = "误记的晚餐Q964";
  for (const name of [meal, voidedMeal]) {
    const food = form.getByLabel("吃了什么");
    await food.fill(name);
    await button("保存补录").click();
    await expect(food).toHaveValue("");
  }
  await page.reload();
  await page.getByText("最近补录与回执").click();
  const receipts = page.getByTestId("personal-receipts");
  await expect(receipts).toContainText("72.53");
  await expect(receipts).toContainText(meal);
  const mistake = receipts.locator('[data-testid^="personal-receipt-"]').filter({ hasText: voidedMeal });
  await mistake.getByRole("button", { name: "撤销补录" }).click();
  await expect(mistake).toContainText("已撤销");

  await page.goto("/settings");
  await expect(page.getByTestId("settings-index")).toBeVisible();
  await page.screenshot({ path: "node_modules/.cache/support/settings-mobile.png", animations: "disabled" });
  await page.getByRole("link", { name: /数据管理/ }).click();
  const dialog = page.getByRole("dialog");
  const preview = dialog.getByTestId("report-preview");
  const section = (name: string) => dialog.getByRole("checkbox", { name, exact: true });
  const pdf = dialog.getByRole("button", { name: "下载 PDF", exact: true });
  await expect(button("预览报告")).toBeInViewport();
  await expect(button("预览计划")).toBeInViewport();
  await expect(button("下载 JSON 备份")).toBeHidden();
  await page.screenshot({ path: "node_modules/.cache/support/export-mobile.png", fullPage: true });
  await expect(button("下载 PDF")).toHaveCount(0);
  await button("预览报告").click();
  await expect(preview).toBeVisible();
  for (const name of ["训练", "饮食", "身体测量"]) await expect(section(name)).toBeChecked();
  await expect(preview).toContainText("72.53");
  await expect(preview).toContainText(meal);
  await expect(preview).not.toContainText(voidedMeal);
  await expect.poll(() => dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
  await page.screenshot({ path: "node_modules/.cache/support/report-preview.png", animations: "disabled" });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "dark" });
  const range = dialog.getByRole("combobox", { name: "日期范围" });
  await expect(range).toHaveCSS("color-scheme", "dark");
  await range.selectOption("7");
  await expect(preview).toContainText(meal);
  const savedDay = await preview.locator("tbody").getByText(/^\d{4}-\d{2}-\d{2}$/).first().innerText();
  await range.selectOption("custom");
  await expect(pdf).toBeDisabled();
  const start = dialog.getByLabel("开始日期"), end = dialog.getByLabel("结束日期");
  for (const input of [start, end]) {
    await expect(input).toHaveCSS("color-scheme", "dark");
    await input.fill(savedDay);
  }
  await expect(preview).toContainText(savedDay);
  await expect(preview).toContainText(meal);
  await expect(pdf).toBeEnabled();
  await expect.poll(() => dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
  await page.screenshot({ path: "node_modules/.cache/support/report-dates-dark.png", animations: "disabled" });
  await end.fill("2001-01-01");
  await expect(dialog).toContainText("结束日期不能早于开始日期。");
  await expect(pdf).toBeDisabled();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(range).toHaveCSS("color-scheme", "light");
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(downloads).toEqual([]);

  await button("预览报告").click();
  await section("训练").click();
  await expect(section("训练")).not.toBeChecked();
  await expect(preview).not.toContainText("训练记录");
  await section("饮食").click();
  await expect(section("饮食")).not.toBeChecked();
  await expect(preview).not.toContainText(meal);
  await expect(preview).not.toContainText("饮食条数");
  await expect(preview).toContainText("72.53");
  await section("饮食").click();
  await section("身体测量").click();
  await expect(section("身体测量")).not.toBeChecked();
  await expect(preview).not.toContainText("72.53");
  await expect(preview).not.toContainText("最近体重");
  await expect(preview).toContainText(meal);
  await expect(preview).not.toContainText(voidedMeal);
  expect(downloads).toEqual([]);

  const [report] = await Promise.all([page.waitForEvent("download"), pdf.click()]);
  expect(report.suggestedFilename()).toMatch(/^liftcut-report-\d{4}-\d{2}-\d{2}\.pdf$/);
  const bytes = await readFile(await report.path());
  await report.saveAs("node_modules/.cache/support/selected-food.pdf");
  expect(bytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  expect(bytes.subarray(-32).toString("ascii")).toContain("%%EOF");

  // A filtered report must not change the backup, including unknowns and compensated entries.
  await page.goto("/settings/data");
  await page.getByText("备份与重置", { exact: true }).click();
  const [backup] = await Promise.all([page.waitForEvent("download"), button("下载 JSON 备份").click()]);
  const data = JSON.parse(await readFile(await backup.path(), "utf8"));
  expect(data.personalRecords).toEqual(expect.arrayContaining([
    expect.objectContaining({ entry: expect.objectContaining({ kind: "body", weightKg: 72.53, waistCm: null }), undo: null }),
    expect.objectContaining({ entry: expect.objectContaining({ kind: "food", foodName: meal, calories: null, protein: null }), undo: null }),
    expect.objectContaining({ entry: expect.objectContaining({ kind: "food", foodName: voidedMeal }),
      undo: expect.objectContaining({ id: expect.any(String), createdAt: expect.any(String) }) }),
  ]));
  expect(downloads).toEqual([report.suggestedFilename(), backup.suggestedFilename()]);

  const previousWorkspace = await page.evaluate(() => {
    localStorage.setItem("liftcut-personal-v1:other:queued", "preserve");
    localStorage.setItem("liftcut-guest-import-v1", "old");
    localStorage.setItem("liftcut-guest-legacy-fact-v1:synthetic", "old");
    return localStorage.getItem("liftcut-guest-workspace-v1");
  });
  await button("清空访客记录").click();
  await button("取消").click();
  await button("预览报告").click();
  await expect(preview).toContainText(meal);
  await button("取消").click();
  await button("清空访客记录").click();
  await button("确认清空").click();
  await expect(page.getByText("已清空访客记录并恢复默认计划和设置。")).toBeVisible();
  await page.reload();
  await button("预览报告").click();
  await expect(dialog).toContainText("还没有记录");
  await expect(pdf).toBeDisabled();
  expect(await page.evaluate(() => ({
    keep: localStorage.getItem("liftcut-personal-v1:other:queued"),
    guest: Object.keys(localStorage).filter(k => /^liftcut-guest-(record|legacy-fact|import)-v1/.test(k)),
    workspace: localStorage.getItem("liftcut-guest-workspace-v1"),
  }))).toEqual({ keep: "preserve", guest: [], workspace: expect.not.stringMatching(String(previousWorkspace)) });
});

test("English dates, no results, font failure and retry keep the same preview", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("liftcut-ui", JSON.stringify({ state: { language: "en", theme: "light" }, version: 0 }));
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/login");
  await button("Continue as Guest").click();
  await page.getByText("Add an entry yourself").click();
  const form = page.getByTestId("personal-entry-form");
  await form.getByLabel("Date", { exact: true }).fill("2025-01-06");
  await form.getByLabel("Weight (kg)").fill("72.53");
  await button("Save entry").click();
  await expect(form.getByRole("status")).toContainText("Saved on this device");
  await page.goto("/settings/data");
  await button("Preview report").click();
  const dialog = page.getByRole("dialog"), pdf = button("Download PDF");
  const dates = dialog.getByRole("combobox");
  await dates.selectOption("custom");
  await expect(pdf).toBeDisabled();
  await dialog.getByLabel("Start date").fill("2025-01-07");
  await dialog.getByLabel("End date").fill("2025-01-06");
  await expect(dialog).toContainText("end date must be");
  await expect(pdf).toBeDisabled();
  await dialog.getByLabel("End date").fill("2025-01-08");
  await expect(dialog).toContainText("No saved records");
  await expect(pdf).toBeDisabled();
  await dialog.getByLabel("Start date").fill("2025-01-06");
  await expect(dialog).toContainText("72.53");
  await page.screenshot({ path: "node_modules/.cache/support/report-custom.png", animations: "disabled" });
  await page.route("**/fonts/LiftCutReport-Regular.ttf", route => route.abort(), { times: 1 });
  await pdf.click();
  await expect(dialog.getByRole("alert")).toContainText("PDF creation failed");
  await expect(dialog).toContainText("72.53");
  const [download] = await Promise.all([page.waitForEvent("download"), pdf.click()]);
  expect(download.suggestedFilename()).toMatch(/^liftcut-report-.*\.pdf$/);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

test("the saved plan is previewed separately from completed workouts", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/login");
  await button("以游客身份继续").click();
  await expect(page.getByTestId("current-plan-card")).toBeVisible();
  await page.goto("/settings/account");
  await expect(button("退出游客模式")).toBeVisible();
  await expect(button("保存资料")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "注册账号并保留这些数据" })).toHaveAttribute("href", "/register");
  await page.goto("/settings/data");
  await button("预览报告").click();
  await expect(page.getByRole("dialog")).toContainText("还没有记录");
  await expect(button("下载 PDF")).toBeDisabled();
  await button("取消").click();
  await button("预览计划").click();
  await expect(page.getByTestId("report-preview")).toContainText("第 12 周");
  await button("取消").click();
  await page.goto("/plan");
  await button("预览训练计划 (PDF)").click();
  const preview = page.getByTestId("report-preview");
  await expect(preview).toContainText("目标值");
  await expect(preview).toContainText("第 12 周");
  await expect(preview).toContainText("替代动作");
  const [download] = await Promise.all([page.waitForEvent("download"), button("下载 PDF").click()]);
  expect(download.suggestedFilename()).toMatch(/^liftcut-plan-.*\.pdf$/);
});
