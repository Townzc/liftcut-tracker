import { test, expect, type Page } from "@playwright/test";

async function visitHomeAnonymously(page: Page, entry = "/login") {
  await page.goto(entry);
  // An actual attempted protected navigation also populates the router's cache.
  await page.getByRole("link", { name: "liftcut.", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?redirectedFrom=%2F$/);
}

async function verifyTabSwitches(page: Page) {
  await expect(page).toHaveURL("http://localhost:3103/");
  await expect(page.getByTestId("current-plan-card")).toBeVisible();
  const navigations: string[] = [];
  page.on("framenavigated", frame => {
    if (frame === page.mainFrame()) navigations.push(new URL(frame.url()).pathname);
  });
  for (const [name, path] of [["Agent", "/agent"], ["首页", "/"], ["设置", "/settings"], ["首页", "/"], ["Agent", "/agent"], ["首页", "/"]]) {
    await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL("http://localhost:3103" + path);
    await expect(page.getByRole("navigation").getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    if (path === "/") await expect(page.getByTestId("current-plan-card")).toBeVisible();
  }
  expect(navigations).not.toContain("/login");
  await page.reload();
  await expect(page.getByTestId("current-plan-card")).toBeVisible();
}

test("sign-in discards anonymous redirects before repeated Home, Agent and Settings navigation", async ({ page }) => {
  await visitHomeAnonymously(page);
  await page.locator("#email").fill("p1-fixture@example.invalid");
  await page.locator("#password").fill("p1-fixture-password");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await verifyTabSwitches(page);
});

for (const entry of ["/login", "/register"]) {
  test(`guest entry from ${entry} discards anonymous redirects and survives reload`, async ({ page }) => {
    await visitHomeAnonymously(page);
    if (entry === "/register") await page.getByRole("link", { name: "还没有账号？去注册", exact: true }).click();
    await page.getByRole("button", { name: "以游客身份继续", exact: true }).click();
    await verifyTabSwitches(page);
    await expect(page.getByText("访客模式 · 数据保存在本机", { exact: false })).toBeVisible();
  });
}

test("a new account can leave gender unspecified, save its own numbers, then sign out cleanly", async ({page})=>{
  await page.goto("/login");
  await page.locator("#email").fill("onboarding-fixture@example.invalid");
  await page.locator("#password").fill("p1-fixture-password");
  await page.getByRole("button",{name:"登录",exact:true}).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  const gender=page.getByRole("combobox",{name:/性别/});
  await expect(gender).toBeEnabled();await expect(gender).toHaveText(/^暂不填写\s*▼?$/);
  const values={"年龄":"29","身高（cm）":"170","当前体重（kg）":"68.5","目标体重（kg）":"68","每周训练天数":"3"};
  for(const [name,value] of Object.entries(values)){
    const field=page.getByLabel(name,{exact:true});await expect(field).toHaveValue("");await field.fill(value);
  }
  const age=page.getByLabel("年龄",{exact:true});
  await age.clear();await age.blur();await expect(age).toHaveValue("");
  await page.getByRole("button",{name:"保存并进入应用"}).click();
  await expect(page.getByRole("alert").filter({hasText:/年龄/})).toBeVisible();
  await age.fill("29");
  const sent=page.waitForRequest(r=>r.method()==="POST"&&r.url().includes("/rest/v1/user_settings"));
  await page.getByRole("button",{name:"保存并进入应用"}).click();
  expect((await sent).postDataJSON()).toMatchObject({gender:"unknown",age:29,height:170,current_weight:68.5,target_weight:68,weekly_training_days:3});
  await expect(page).toHaveURL("http://localhost:3103/");
  await page.reload();await expect(page.getByTestId("current-plan-card")).toBeVisible();
  await page.goto("/settings/account");
  await page.getByRole("button",{name:"退出登录",exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);await expect(page.locator("#email")).toHaveValue("");
  await page.goto("/settings/account");await expect(page).toHaveURL(/\/login\?/);
  await expect(page.locator("body")).not.toContainText("onboarding-fixture@example.invalid");
});
