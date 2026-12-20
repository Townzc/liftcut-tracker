import { expect, type Page } from "@playwright/test";

export async function fillFixtureLogin(page: Page, email: string, port = 3103) {
  const url = `http://localhost:${port}/login`;
  if (page.url() !== url) await page.goto(url);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("p1-fixture-password");
}

export async function signOutFromSettings(page: Page) {
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  // A cleared cookie can yield a 401 while the sign-out redirect is still pending.
  await expect(page).toHaveURL("/login");
  await expect(page.locator("#email")).toHaveValue("");
  await expect(page.locator("#password")).toHaveValue("");
  await expect.poll(async () => (await page.request.get("/api/workout-sessions")).status()).toBe(401);
}
