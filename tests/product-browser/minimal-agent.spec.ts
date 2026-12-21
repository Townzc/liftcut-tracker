import { backToAgent, enableAI, memorySettings } from "../agent-controls";
import { fillFixtureLogin, signOutFromSettings } from "./account-fixture";
import { test, expect, type Page } from "@playwright/test";
import { Pool } from "pg";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const db=new Pool({connectionString:process.env.W1B_TEST_DATABASE_URL}),owner="11111111-1111-4111-8111-111111111111";
async function login(page:Page,email="p1-fixture@example.invalid") {
  await fillFixtureLogin(page, email);
  await page.getByRole("button",{name:"登录",exact:true}).click();await page.waitForURL(/\/(?:onboarding)?$/);
}
async function send(page:Page,text:string){const count=await page.getByTestId("coach-turn").count();await page.getByLabel("发给训练助手",{exact:true}).fill(text);await page.getByRole("button",{name:"发送",exact:true}).click();await expect(page.getByTestId("coach-turn")).toHaveCount(Math.min(count+1,40),{timeout:20000});}
async function entries(page:Page){return (await page.request.get("/api/personal-records")).json();}
async function receipts(page:Page){await send(page,"查看回执");}
test.afterEach(async()=>{await db.query("delete from personal_record_events where user_id=$1",[owner]);});
test.afterAll(async()=>{await db.end();});

test.describe("short Agent viewport", () => {
  test.use({ hasTouch: true });
  test("larger text, a shorter viewport and rotation keep Send and the current draft tappable", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/guide");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("直接试用").tap();
    const input = page.locator("#coach-input"), sendButton = button("发送");
    const clearTarget = async (name: string) => {
      const target = button(name);
      await expect(target).toBeInViewport({ ratio: 1 });
      await expect.poll(() => target.evaluate(el => {
        const r = el.getBoundingClientRect(), nav = document.querySelector("nav")!.getBoundingClientRect();
        return r.bottom <= nav.top && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })).toBe(true);
    };
    await expect(button("开启 AI")).toBeVisible();
    await page.addStyleTag({ content: "html { font-size: 20px !important }" });
    await input.tap();
    await input.fill("深蹲 40 公斤，8 次");
    await clearTarget("发送");
    await page.setViewportSize({ width: 320, height: 307 });
    await expect(input).toBeInViewport({ ratio: 1 });
    await clearTarget("发送");
    await expect(input).toHaveValue("深蹲 40 公斤，8 次");
    await page.screenshot({ path: "node_modules/.cache/w1b/short-composer.png", animations: "disabled" });
    await sendButton.tap();
    const draft = page.getByTestId("personal-draft");
    await expect(draft).toContainText("40 kg");
    await page.setViewportSize({ width: 568, height: 320 });
    await clearTarget("确认补录");
    await clearTarget("取消草稿");
    const before = await input.boundingBox();
    await button("取消草稿").tap();
    await expect(draft).toHaveCount(0);
    await expect.poll(async () => (await input.boundingBox())?.y).toBe(before!.y);
    await page.setViewportSize({ width: 320, height: 568 });
    await expect(page.getByRole("navigation")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
});

test("small phone keeps setup in Settings and gives chat the whole composer",async({page})=>{
  await page.setViewportSize({width:320,height:640});await login(page);
  await page.goto("/today");
  const status=page.getByTestId("outbox-status");
  await expect(status).toHaveText("已同步");await expect(status.locator("..")).toHaveClass(/sr-only/);
  await expect(page.getByText(/断网时先保存在此浏览器|请勿清理浏览器数据/)).toHaveCount(0);
  await expect(page.locator("details:not(:has(summary))")).toHaveCount(0);
  await expect(page.locator('select:not(:has(option))')).toHaveCount(0);
  await page.getByRole("navigation").getByRole("link",{name:"Agent",exact:true}).click();
  const input=page.locator("#coach-input"), launch=page.getByRole("button",{name:"开启 AI",exact:true});
  await expect(input).toBeEnabled();
  for(const name of ["历史对话","新对话","开启 AI","发送"])await expect(page.getByRole("button",{name,exact:true})).toBeInViewport({ratio:1});
  await expect(page.getByRole("button",{name:"对话选项"})).toHaveCount(0);
  await expect(page.getByText(/记忆范围|数据模式 ·|AI 可能出错/)).toHaveCount(0);
  const send=page.getByRole("button",{name:"发送",exact:true});
  const rect=await send.boundingBox(),bar=await page.getByRole("navigation").boundingBox();
  expect(rect!.y+rect!.height).toBeLessThan(bar!.y);
  expect(bar!.y-rect!.y).toBeLessThan(100);
  await input.fill("这句话先不发送");await launch.click();
  await expect(page.getByTestId("coach-data-categories").getByRole("listitem")).toHaveCount(9);
  await expect(page.getByRole("button",{name:"同意并开启"})).toBeInViewport({ratio:1});
  await page.keyboard.press("Escape");await expect(input).toHaveValue("这句话先不发送");
  await expect(page.getByTestId("coach-turn")).toHaveCount(0);
  await memorySettings(page);await expect(page.getByTestId("coach-memory-scope").locator("p").first()).not.toBeVisible();
  await enableAI(page);await backToAgent(page);await expect(input).toHaveValue("这句话先不发送");
  await expect(launch).toHaveCount(0);await expect(page.getByTestId("coach-turn")).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
  await page.screenshot({path:"node_modules/.cache/w1b/compact-agent.png",animations:"disabled"});
});

test("Agent composer appears while workout data is still loading; tools stay inside the conversation",async({page})=>{
  await login(page);let release!:()=>void,observed!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;}),blocked=new Promise<void>(resolve=>{observed=resolve;});
  await page.route("**/api/workout-sessions",async route=>{if(route.request().method()!=="GET")return route.continue();observed();await gate;await route.continue();},{times:1});
  try{
    await page.getByRole("navigation").getByRole("link",{name:"Agent",exact:true}).click();await blocked;
    await expect(page.getByLabel("发给训练助手",{exact:true})).toBeVisible();await expect(page.getByLabel("发给训练助手",{exact:true})).toBeEnabled();
    await expect(page.getByTestId("start-session-panel")).toHaveCount(0);await expect(page.getByText("训练工具与使用示例",{exact:true})).toHaveCount(0);await expect(page.getByText("回执与来源",{exact:true})).toHaveCount(0);
    await send(page,"开始训练");await expect(page.getByTestId("conversation-workout")).toBeVisible();await expect(page.getByTestId("conversation-workout")).toContainText("正在读取训练记录");
  }finally{release();await page.unrouteAll({behavior:"wait"});}
});

test("settings opens real subpages with the Settings tab selected and no disclosure menus",async({page})=>{
  await login(page);await expect(page.getByRole("heading",{name:"今天"})).toBeVisible();
  await expect(page.getByText("今天想聊点什么？",{exact:true})).toHaveCount(0);
  const nav=page.getByRole("navigation");await nav.getByRole("link",{name:"设置",exact:true}).click();
  await expect(page.getByTestId("settings-index")).toBeVisible();await expect(page.locator("main details")).toHaveCount(0);await page.screenshot({path:"node_modules/.cache/coach-plans/settings-light-mobile.png",fullPage:true});
  await page.getByRole("link",{name:/训练与饮食偏好/}).click();await expect(page).toHaveURL(/\/settings\/profile$/);
  await expect(nav.getByRole("link",{name:"设置",exact:true})).toHaveAttribute("aria-current","page");await expect(page.getByRole("button",{name:"保存设置",exact:true})).toBeVisible();
  await page.locator('main a[href="/settings"]').click();await page.getByRole("link",{name:/外观与语言/}).click();await expect(page).toHaveURL(/\/settings\/preferences$/);
  await expect(page.getByRole("combobox")).toHaveCount(2);await expect(page.getByRole("button",{name:"退出登录",exact:true})).toHaveCount(0);
  await nav.getByRole("link",{name:"首页",exact:true}).click();await expect(page.getByTestId("minimal-home")).toBeVisible();
});

test("three-tab monochrome home, optional manual entry, real save/refresh, Agent lookup and compensating undo",async({page})=>{
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));await login(page);
  const nav=page.getByRole("navigation",{name:"主导航"});await expect(nav.getByRole("link")).toHaveText(["首页","Agent","设置"]);
  await expect(page.getByTestId("personal-entry-form")).not.toBeVisible();
  await page.screenshot({path:"node_modules/.cache/minimal/home-mobile.png",fullPage:true});
  await page.getByText("手动补充一条数据",{exact:true}).click();await page.getByLabel("体重（kg）",{exact:true}).fill("72.5");
  await page.getByRole("button",{name:"保存补录",exact:true}).dblclick();
  await expect.poll(async()=>(await entries(page)).length).toBe(1);
  const record=(await entries(page))[0];expect(record.entry).toMatchObject({kind:"body",weightKg:72.5,waistCm:null});
  expect((await db.query("select request->'entry'->'waistCm' as waist from personal_record_events where id=$1",[record.id])).rows[0].waist).toBe(null);
  await page.reload();await expect(page.getByTestId(`personal-receipt-${record.id}`)).toContainText("72.5");
  await nav.getByRole("link",{name:"Agent",exact:true}).click();await expect(page.getByLabel("发给训练助手",{exact:true})).toBeEnabled();
  await send(page,"最近体重");await expect(page.getByRole("log")).toContainText("72.5 kg");
  expect((await page.request.get("/api/workout-sessions")).status()).toBe(200);
  await receipts(page);const card=page.getByTestId(`personal-receipt-${record.id}`);
  await card.getByText("来源与历史",{exact:true}).click();await expect(card).toContainText("首页手动填写");
  await card.getByRole("button",{name:"撤销补录",exact:true}).click();await expect(card).toContainText("已撤销");
  await send(page,"最近体重");await expect(page.getByTestId("coach-turn").last()).toContainText("还没有身体记录");
  expect((await db.query("select count(*)::int as n from personal_record_events where user_id=$1",[owner])).rows[0].n).toBe(2);
  await page.getByRole("navigation").getByRole("link",{name:"设置",exact:true}).click();
  await page.getByRole("link",{name:/数据管理/}).click();
  await page.getByText("数据备份",{exact:true}).click();
  const download=page.waitForEvent("download");await page.getByRole("button",{name:"下载 JSON 备份",exact:true}).click();
  const exported=JSON.parse(await readFile((await (await download).path())!,"utf8"));
  expect(exported.personalRecords).toHaveLength(1);expect(exported.personalRecords[0].entry.waistCm).toBe(null);expect(exported.personalRecords[0].undo).not.toBe(null);
  expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("Agent food drafts do not invent nutrients, response loss replays one request across pages, source survives reload",async({page})=>{
  await login(page);await page.goto("/agent");await expect(page.getByLabel("发给训练助手",{exact:true})).toBeEnabled();
  await send(page,"记录午餐 鸡肉饭");await expect(page.getByTestId("personal-draft")).toContainText("— kcal");
  expect(await entries(page)).toEqual([]);
  await page.route("**/api/personal-records",async route=>{
    if(route.request().method()!=="POST"){await route.continue();return;}
    expect((await route.fetch()).status()).toBe(200);await route.abort("connectionreset");
  });
  await page.getByRole("button",{name:"确认补录",exact:true}).click();await expect(page.getByTestId("personal-sync")).toContainText("同步结果尚未确认");
  const old=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith("liftcut-personal-v1:")).map(k=>localStorage.getItem(k)));
  expect(old).toHaveLength(1);await page.unroute("**/api/personal-records");await page.getByRole("navigation").getByRole("link",{name:"首页",exact:true}).click();
  await page.getByRole("button",{name:"重试补录同步",exact:true}).click();await expect(page.getByTestId("personal-sync")).toHaveCount(0);
  expect((await db.query("select count(*)::int as n from personal_record_events where user_id=$1",[owner])).rows[0].n).toBe(1);
  await page.goto("/agent");await expect(page.getByLabel("发给训练助手",{exact:true})).toBeEnabled();await send(page,"今天吃了什么");
  await expect(page.getByRole("log")).toContainText("鸡肉饭");await expect(page.getByRole("log")).toContainText("不能代表全天摄入");
  await receipts(page);await page.getByText("来源与历史",{exact:true}).click();await expect(page.getByTestId("personal-receipts")).toContainText("记录午餐 鸡肉饭");
  await page.screenshot({path:"node_modules/.cache/minimal/agent-data-mobile.png",fullPage:true});
});

test("phone, desktop and dark views stay monochrome; keyboard prompt and account isolation",async({page,context})=>{
  await page.goto("/login");await expect(page.getByLabel("邮箱",{exact:true})).toBeVisible();await page.screenshot({path:"node_modules/.cache/minimal/login-mobile.png",fullPage:true});
  await login(page);await page.goto(`/agent?prompt=${encodeURIComponent("最近体重")}`);await expect(page.getByLabel("发给训练助手",{exact:true})).toHaveValue("最近体重");
  await expect(page.getByTestId("coach-turn")).toHaveCount(0);await page.getByLabel("发给训练助手",{exact:true}).press("Enter");await expect(page.getByRole("log")).toContainText("还没有身体记录");
  await send(page,"记下体重 73 公斤");await page.getByRole("button",{name:"确认补录",exact:true}).click();await expect.poll(async()=>(await entries(page)).length).toBe(1);
  await page.goto("/");await page.setViewportSize({width:1440,height:1000});await expect(page.getByTestId("minimal-home")).toBeVisible();await page.screenshot({path:"node_modules/.cache/minimal/home-desktop.png",fullPage:true});
  await page.goto("/agent");await expect(page.getByTestId("coach-conversation")).toBeVisible();await page.screenshot({path:"node_modules/.cache/minimal/agent-desktop.png",fullPage:true});
  await page.emulateMedia({colorScheme:"dark"});await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await page.locator("body").evaluate(el=>getComputedStyle(el).backgroundColor)).toBe("rgb(33, 33, 33)");
  await page.screenshot({path:"node_modules/.cache/minimal/agent-dark-desktop.png",fullPage:true,animations:"disabled"});
  await page.setViewportSize({width:390,height:844});await page.goto("/settings");await expect(page.getByTestId("settings-index")).toBeVisible();await expect(page.locator("main details")).toHaveCount(0);await page.screenshot({path:"node_modules/.cache/minimal/settings-dark-mobile.png",fullPage:true});
  await page.getByRole("link",{name:/账号与个人资料/}).click();
  await signOutFromSettings(page);
  await login(page,"offline-second@example.invalid");await page.goto("/agent");
  await expect(page.getByLabel("发给训练助手",{exact:true})).toBeEnabled();await send(page,"最近体重");await expect(page.getByRole("log")).not.toContainText("73 kg");expect(await entries(page)).toEqual([]);
  const forbidden=await page.request.post("/api/personal-records",{headers:{Origin:"https://untrusted.example","Content-Type":"application/json"},data:{}});expect(forbidden.status()).toBe(403);
  expect((await page.request.get("/api/personal-records",{headers:{"X-Workout-Owner":owner}})).status()).toBe(409);
  expect((await page.request.post("http://localhost:3104/api/personal-records",{data:{}})).status()).toBe(404);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await context.clearCookies();expect((await page.request.get("/api/personal-records")).status()).toBe(401);
});

test("offline body entry persists then syncs once; unavailable local storage sends nothing",async({page,context})=>{
  await login(page);await page.goto("/agent");await expect(page.getByLabel("发给训练助手",{exact:true})).toBeEnabled();
  await context.setOffline(true);await send(page,"记下体重 70 公斤");await page.getByRole("button",{name:"确认补录",exact:true}).click();
  await expect(page.getByTestId("personal-sync")).toContainText("1 条补录待同步");
  expect((await db.query("select count(*)::int as n from personal_record_events where user_id=$1",[owner])).rows[0].n).toBe(0);
  const stored=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith("liftcut-personal-v1:")).map(k=>localStorage.getItem(k)));
  expect(stored).toHaveLength(1);await context.setOffline(false);await expect(page.getByTestId("personal-sync")).toHaveCount(0);
  await page.reload();await expect.poll(async()=>(await entries(page)).length).toBe(1);expect((await entries(page))[0].entry.waistCm).toBe(null);
  const sent:string[]=[];page.on("request",r=>{if(r.method()==="POST"&&r.url().includes("/api/personal-records"))sent.push(r.url());});
  await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith("liftcut-personal-v1:"))throw new DOMException("fixture full","QuotaExceededError");return original.call(this,k,v);};});
  await send(page,"记下体重 69 公斤");await page.getByRole("button",{name:"确认补录",exact:true}).click();
  await expect(page.getByTestId("personal-sync")).toContainText("无法在本机保存，未发送数据");expect(sent).toEqual([]);expect((await entries(page)).length).toBe(1);
});

test("data query reads saved measurements even while the initial personal history load is blocked",async({page})=>{
  await login(page);
  const date=await page.evaluate(()=>new Date().toLocaleDateString("en-CA"));
  const response=await page.request.post("/api/personal-records",{headers:{Origin:"http://localhost:3103","X-Workout-Owner":owner},
    data:{action:"create",id:randomUUID(),entry:{kind:"body",date,weightKg:74,waistCm:null},source:"manual",text:"",anchorDate:date}});
  expect(response.status()).toBe(200);
  let release!:()=>void,observed!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;}),blocked=new Promise<void>(resolve=>{observed=resolve;});
  await page.route("**/api/personal-records",async route=>{
    const result=await route.fetch();observed();await gate;await route.fulfill({response:result});
  },{times:1});
  try {
    await page.goto("/agent");await blocked;await expect(page.getByLabel("发给训练助手",{exact:true})).toBeEnabled();
    await send(page,"最近体重");await expect(page.getByTestId("coach-turn").last()).toContainText("74 kg",{timeout:8000});
  } finally {release();await page.unrouteAll({behavior:"wait"});}
});

test("failed legacy reads, failed new-history reads and offline queries never become empty-history claims",async({page,context})=>{
  await login(page);await page.goto("/agent");await page.waitForLoadState("networkidle");
  await page.route("**/rest/v1/body_metric_logs*",async route=>route.fulfill({response:await route.fetch(),status:503,body:JSON.stringify({message:"synthetic unavailable"})}));
  // PostgREST retries idempotent 503 reads with 1/2/4 second backoff.
  await send(page,"最近体重");await expect(page.getByTestId("coach-turn").last()).toContainText("读取失败不代表没有记录",{timeout:15000});
  await expect(page.getByTestId("coach-turn").last()).not.toContainText("还没有身体记录");await page.unroute("**/rest/v1/body_metric_logs*");
  await page.route("**/api/personal-records",route=>route.fulfill({status:503,contentType:"application/json",body:"{}"}));
  await send(page,"今天吃了什么");await expect(page.getByTestId("coach-turn").last()).toContainText("读取失败不代表没有记录");
  await expect(page.getByTestId("coach-turn").last()).not.toContainText("暂无饮食记录");await page.unroute("**/api/personal-records");
  await context.setOffline(true);await send(page,"本周训练");await expect(page.getByTestId("coach-turn").last()).toContainText("读取失败不代表没有记录");
  await expect(page.getByTestId("coach-turn").last()).not.toContainText("已保存 0 次");
  await context.setOffline(false);
  expect((await page.request.get("/api/workout-sessions/history",{headers:{"X-Workout-Owner":"22222222-2222-4222-8222-222222222222"}})).status()).toBe(409);
});

test("a wrong 200 receipt or switched account retains the exact request until the original owner retries", async ({ page }) => {
  await login(page);
  await page.getByText("手动补充一条数据", { exact: true }).click();
  await page.getByLabel("体重（kg）", { exact: true }).fill("73.6");
  const sent: string[] = [];
  let switched = false;
  await page.route("**/api/personal-records", async route => {
    if (route.request().method() !== "POST") return route.continue();
    sent.push(route.request().postData()!);
    if (switched) return route.fulfill({ status: 409, json: { error: "ACCOUNT_CHANGED" } });
    const actual = await route.fetch();
    expect(actual.status()).toBe(200);
    return route.fulfill({ status: 200, json: { ...await actual.json(), recordId: randomUUID() } });
  });
  const status = page.getByTestId("personal-sync");
  await page.getByRole("button", { name: "保存补录", exact: true }).click();
  await expect(status).toContainText("同步结果尚未确认");
  expect(await entries(page)).toHaveLength(1);
  switched = true;
  await status.getByRole("button", { name: "重试补录同步" }).click();
  await expect(status).toContainText("请重新登录");
  await expect(status.getByText("移除被拒绝的请求")).toHaveCount(0);
  expect(new Set(sent).size).toBe(1);
  const key = "liftcut-personal-v1:" + owner + ":" + JSON.parse(sent[0]).id;
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(sent[0]);
  await page.unroute("**/api/personal-records");
  await status.getByRole("button", { name: "重试补录同步" }).click();
  await expect(status).toHaveCount(0);
  await expect(page.getByTestId("personal-receipts")).toContainText("73.6");
  expect(await entries(page)).toHaveLength(1);
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
});

test("a rejected supplement can be reviewed after restart, cancelled and removed without losing the next one", async ({ page }) => {
  await login(page);
  // The login redirect can mount the sync provider while we seed localStorage.
  // Seed on a same-origin public document where the provider never runs. Watch
  // the whole lifecycle, including the first request on the next cold start.
  await page.goto("/support");
  const date = "2026-10-18";
  const [id, tail] = [randomUUID(), randomUUID()].sort();
  const pending = (id: string, weightKg: number, source: string) => ({
    id, action: "create", source, text: source === "manual" ? "" : "记录体重 54.1 kg", anchorDate: date,
    entry: { kind:"body", date, weightKg, waistCm:null },
  });
  const queue = [pending(id, 72.8, "conversation"), pending(tail, 72.9, "manual")];
  const sent: string[] = [];
  page.on("request", request => {
    if (request.method()==="POST" && request.url().endsWith("/api/personal-records")) sent.push(request.postDataJSON().id);
  });
  const prefix = "liftcut-personal-v1:" + owner + ":";
  const stored = () => page.evaluate(prefix => Object.keys(localStorage).filter(k => k.startsWith(prefix))
    .sort().map(k => localStorage.getItem(k)), prefix);
  const bodies = queue.map(item => JSON.stringify(item));
  await page.evaluate(({ prefix, queue }) => {
    for (const item of queue) localStorage.setItem(prefix + item.id, JSON.stringify(item));
  }, { prefix, queue });
  expect(await stored()).toEqual(bodies);
  expect(await entries(page)).toEqual([]);
  expect(sent).toEqual([]);
  const status = page.getByTestId("personal-sync");
  const [rejection] = await Promise.all([
    page.waitForResponse(r => r.request().method() === "POST" && r.url().endsWith("/api/personal-records")),
    page.goto("/"),
  ]);
  expect(rejection.status()).toBe(409);
  expect(await rejection.json()).toEqual({ error: "DRAFT_MISMATCH" });
  await expect(status).toContainText("未获通过");
  await expect(status).toContainText("72.8");
  const blocked = ["rejected-v1:" + bodies[0], bodies[1]];
  expect(await stored()).toEqual(blocked);
  expect(sent).toEqual([id]);
  await page.reload();
  await expect(status).toContainText("72.8");
  const discard = status.getByRole("button", { name: "移除被拒绝的请求" });
  page.once("dialog", dialog => dialog.dismiss());
  await discard.click();
  await expect(discard).toBeVisible();
  expect(await stored()).toEqual(blocked);
  expect(await entries(page)).toEqual([]);
  expect(sent).toEqual([id]);
  page.once("dialog", dialog => dialog.accept());
  await discard.click();
  await expect(status).toHaveCount(0);
  expect(sent).toEqual([id, tail]);
  expect(await stored()).toEqual([]);
  expect((await entries(page)).map((row: { id: string }) => row.id)).toEqual([tail]);
  expect((await db.query("select id, request->'entry' as entry, receipt->>'recordId' as record_id from personal_record_events where user_id=$1", [owner])).rows)
    .toEqual([{ id: tail, entry: queue[1].entry, record_id: tail }]);
  await expect(page.getByTestId("personal-receipts")).toContainText("72.9");
});

test("an entry queued while history is loading is sent as soon as that read settles", async ({ page }) => {
  await login(page);
  // Leave the login redirect's document before installing the gate. Its late
  // fetch can be cancelled by navigation and must not count as the held read.
  await page.goto("about:blank");
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let reads = 0;
  const writes: string[] = [];
  await page.route("**/api/personal-records", async route => {
    const request = route.request();
    if (request.method() === "GET") {
      reads++;
      await gate;
    } else if (request.method() === "POST") {
      writes.push(request.postData()!);
    }
    await route.continue();
  });
  const pending = () => page.evaluate(prefix => Object.keys(localStorage)
    .filter(key => key.startsWith(prefix)).map(key => localStorage.getItem(key)), "liftcut-personal-v1:" + owner + ":");
  let queued: (string | null)[];
  try {
    await page.goto("/");
    await expect.poll(() => reads).toBeGreaterThan(0);
    await page.getByText("手动补充一条数据", { exact: true }).click();
    await page.getByLabel("体重（kg）", { exact: true }).fill("71.8");
    await page.getByRole("button", { name: "保存补录", exact: true }).click();
    await expect(page.getByTestId("personal-sync")).toContainText("1 条补录待同步");
    queued = await pending();
    expect(queued).toHaveLength(1);
    expect(JSON.parse(queued[0]!)).toMatchObject({ entry: { kind: "body", weightKg: 71.8, waistCm: null } });
    expect(writes).toEqual([]);
    expect(await entries(page)).toEqual([]);
  } finally { release(); }
  await expect(page.getByTestId("personal-receipts")).toContainText("71.8");
  await expect(page.getByTestId("personal-sync")).toHaveCount(0);
  expect(writes).toEqual(queued);
  expect(await pending()).toEqual([]);
  expect(await entries(page)).toMatchObject([{ id: JSON.parse(queued[0]!).id, entry: { weightKg: 71.8, waistCm: null } }]);
});
