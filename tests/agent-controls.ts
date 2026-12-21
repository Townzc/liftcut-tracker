import { expect, type Page } from "@playwright/test";

export async function reviewAI(page: Page, en = false) {
  await page.getByRole("button", { name: en ? "Enable AI" : "开启 AI", exact: true }).click();
  const panel = page.getByRole("dialog", { name: en ? "Enable AI chat" : "开启 AI 对话", exact: true });
  await expect(panel).toBeVisible();
  return panel;
}

export async function enableAI(page: Page) {
  const panel = await reviewAI(page);
  await panel.getByRole("button", { name: "同意并开启", exact: true }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("button", { name: "开启 AI", exact: true })).toHaveCount(0);
}

export async function memorySettings(page: Page) {
  await page.getByRole("navigation").getByRole("link", { name: "设置", exact: true }).click();
  await page.getByRole("link", { name: "记忆与 AI", exact: true }).click();
  await expect(page.getByRole("heading", { name: "记忆与 AI" })).toBeVisible();
}

export async function backToAgent(page: Page) {
  await page.getByRole("navigation").getByRole("link", { name: "Agent", exact: true }).click();
  await expect(page.locator("#coach-input")).toBeEnabled();
}

export async function disableAI(page: Page) {
  await memorySettings(page);
  await page.getByRole("button", { name: "关闭自然对话", exact: true }).click();
  await backToAgent(page);
  await expect(page.getByRole("button", { name: "开启 AI", exact: true })).toBeVisible();
}
