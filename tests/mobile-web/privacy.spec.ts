import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, locale: "zh-CN" | "en", signedIn: boolean) {
  const user = { id: "11111111-1111-4111-8111-111111111111", email: "private-sentinel@local.test", aud: "authenticated" };
  const token = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ sub: user.id, exp: 2200000000 })).toString("base64url")}.synthetic`;
  const session = { access_token: token, refresh_token: "private-refresh-sentinel", expires_at: 2200000000, expires_in: 3600, token_type: "bearer", user };
  await page.addInitScript(({ locale, session, signedIn }) => {
    localStorage.setItem("liftcut-locale", locale);
    if (signedIn) localStorage.setItem("sb-127-auth-token", JSON.stringify(session));
  }, { locale, session, signedIn });
  await page.route(/^http:\/\/(127\.0\.0\.1:55440|localhost:3103)\//, async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    const headers = { "access-control-allow-origin": "http://localhost:8099",
      "access-control-allow-headers": request.headers()["access-control-request-headers"] ?? "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    expect(request.method()).toBe("GET"); // Viewing either entry must not write account or training data.
    const body = path.endsWith("/user") ? user : path === "/api/account/deletion" ? { available: false }
      : path === "/api/workout-sessions" ? { days: [], session: null, previous: {} } : { conversations: [], next: null };
    return route.fulfill({ headers, contentType: "application/json", body: JSON.stringify(body) });
  });
  // Inspect the real Linking navigation without contacting the production site.
  await page.route("https://www.liftcuttracker.com/**", route => route.fulfill({ contentType: "text/html", body: "<title>Public page fixture</title>" }));
}

for (const locale of ["zh-CN", "en"] as const) for (const signedIn of [false, true]) {
  test(`${locale}: ${signedIn ? "settings" : "login"} opens localized privacy and support without private data`, async ({ page }) => {
    await setup(page, locale, signedIn);
    const screen = signedIn ? "/settings" : "/sign-in";
    const labels = locale === "zh-CN" ? { privacy: "隐私政策", support: "帮助与支持" } : { privacy: "Privacy policy", support: "Help & support" };
    await page.goto(screen);
    await expect(page.getByRole("link", { name: labels.privacy, exact: true })).toBeVisible();
    if (!signedIn) {
      await page.getByLabel(locale === "zh-CN" ? "邮箱" : "Email", { exact: true }).fill("private-sentinel@local.test");
      await page.getByLabel(locale === "zh-CN" ? "密码" : "Password", { exact: true }).fill("private-password-sentinel");
    }
    for (const destination of ["privacy", "support"] as const) {
      await page.getByRole("link", { name: labels[destination], exact: true }).click();
      await expect(page).toHaveURL(`https://www.liftcuttracker.com/${destination}?lang=${locale}`);
      await page.goto(screen);
    }
    await expect(page.getByRole("link", { name: labels.privacy, exact: true })).toBeVisible();
    await page.screenshot({ path: `node_modules/.cache/mobile-privacy-${signedIn ? "settings" : "login"}-${locale}.png` });
  });
}

for (const locale of ["zh-CN", "en"] as const) {
  test(`small-screen ${locale} login offers registration and recovery without passing credentials`, async ({ page }) => {
    await setup(page, locale, false);
    await page.setViewportSize({ width: 320, height: 480 });
    for (const [destination, name] of [
      ["forgot-password", locale === "zh-CN" ? "忘记密码？" : "Forgot password?"],
      ["register", locale === "zh-CN" ? "在网页注册" : "Register on the web"],
    ]) {
      await page.goto("/sign-in");
      await page.getByLabel(locale === "zh-CN" ? "邮箱" : "Email", { exact: true }).fill("private-sentinel@local.test");
      await page.getByLabel(locale === "zh-CN" ? "密码" : "Password", { exact: true }).fill("private-password-sentinel");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await page.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(`https://www.liftcuttracker.com/${destination}?lang=${locale}`);
    }
  });
}

for (const locale of ["zh-CN", "en"] as const) test(`guide stays local and leads to a blank quick log in ${locale}`, async ({ page }) => {
  const zh = locale === "zh-CN", posts: string[] = [], errors: string[] = [];
  await page.setViewportSize({ width: zh ? 390 : 320, height: zh ? 844 : 568 });
  await page.emulateMedia({ colorScheme: zh ? "light" : "dark" });
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", req => { if (req.method() === "POST") posts.push(req.url()); });
  await setup(page, locale, false);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/sign-in");
  await button(zh ? "新手教程" : "Getting started").click();
  await expect(page.getByText(zh ? "深蹲 40 公斤，8 次" : "Squat 40 kg x 8 reps")).toBeVisible();
  await page.screenshot({ path: `node_modules/.cache/mobile-web/guide-${locale}.png` });
  await button(zh ? "体重" : "Weight").click(); await button(zh ? "预览示例" : "Preview example").click();
  await expect(page.getByTestId("guide-value")).toHaveText("65 kg");
  await button(zh ? "上一步" : "Back").click();
  await button(zh ? "训练" : "Exercise").click(); await button(zh ? "预览示例" : "Preview example").click();
  await expect(page.getByTestId("guide-value")).toContainText("40 kg × 8");
  await button(zh ? "确认示例" : "Confirm example").click();
  const view = page.getByTestId("guide-page");
  for (const name of zh ? ["今日训练", "教练", "历史", "设置"] : ["Today", "Coach", "History", "Settings"]) {
    await expect(view).toContainText(name);
  }
  await expect(view).toContainText("PDF");
  await page.screenshot({ path: `node_modules/.cache/mobile-web/guide-map-${locale}.png` });
  await button(zh ? "去登录" : "Go to sign in").click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(posts).toEqual([]);
  await setup(page, locale, true);
  await page.goto("/settings");
  await page.getByRole("link", { name: zh ? /新手教程/ : /Getting started/ }).click();
  await button(zh ? "跳过" : "Skip").click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.goto("/");
  await button(zh ? "去快速记录" : "Open quick log").click();
  await expect(page.getByLabel(zh ? "快速记录内容" : "Quick log entry")).toHaveValue("");
  const back = page.getByLabel(/(?:Go|,) back$/);
  for (const path of ["/coach", "/history?view=entries", "/settings"]) {
    await page.goto(path); await back.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(button(zh ? "去快速记录" : "Open quick log")).toBeVisible();
  }
  await page.goto("/guide");
  await button(zh ? "预览示例" : "Preview example").click();
  await button(zh ? "确认示例" : "Confirm example").click();
  await button(zh ? "去快速记录" : "Open quick log").click();
  await expect(page.getByLabel(zh ? "快速记录内容" : "Quick log entry")).toHaveValue("");
  await back.click(); await expect(page).toHaveURL(/\/$/);
  expect(posts).toEqual([]); expect(errors).toEqual([]);
});
