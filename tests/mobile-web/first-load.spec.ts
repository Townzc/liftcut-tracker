import { expect } from "@playwright/test";
import { expectBearerOnly, relay, signIn, test, type Sent } from "./helpers";

test("first login without a snapshot: no false sync or empty plan, retry and refresh on return", async ({ page }) => {
  const sent: Sent[] = [];
  await relay(page, sent);
  let reads = 0;
  await page.route("**/api/workout-sessions", async route => {
    if (route.request().method() === "GET" && ++reads === 1) return route.abort("internetdisconnected");
    return route.fallback();
  });
  await signIn(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(page.getByText("无法连接服务器。请联网后重试。")).toBeVisible();
  await expect(button("去快速记录")).toBeVisible();
  await expect(page.getByTestId("outbox-status")).toHaveCount(0);
  await expect(page.getByTestId("today-ready")).toHaveCount(0);
  await expect(page.getByText("还没有训练计划？")).toHaveCount(0);
  await expect(page.getByText("离线 · 显示本机记录")).toHaveCount(0);
  await button("重试").click();
  await expect(page.getByTestId("today-ready")).toBeVisible();
  await expect(page.getByText("已同步",{exact:true})).toHaveCount(0);
  await expect(page.getByTestId("outbox-status")).toHaveCount(0);
  expect(reads).toBe(2);
  await page.getByRole("link", { name: "教练" }).click();
  await page.waitForURL(/\/coach$/);
  await page.goBack();
  await expect.poll(() => reads).toBe(3);
  await expect(page.getByTestId("today-ready")).toBeVisible();
  expectBearerOnly(sent);
});
