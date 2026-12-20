import { test } from "node:test";
import assert from "node:assert/strict";
import { parseWorkoutLog } from "@liftcut/core/workout-log-parser";
import { parsePersonalEntry } from "@liftcut/core/personal-records";
import { GroundingError, groundExercise, groundPersonal } from "../src/lib/coach-grounding";
import { conflictsWithWorkout } from "../src/lib/report-source";

const day = "2026-12-20";
const empty = { weightQuote: null, waistQuote: null, foodQuote: null, mealQuote: null, caloriesQuote: null, proteinQuote: null, dateQuote: null };
const body = (text: string | string[], weightQuote: string | null, waistQuote: string | null = null, dateQuote: string | null = null) =>
  groundPersonal({ ...empty, kind: "body", weightQuote, waistQuote, dateQuote }, typeof text === "string" ? [text] : text, day);

test("even an exact model quote needs to be the user's actual body measurement", () => {
  for (const report of [
    "体重 72 公斤正常吗", "室友今天体重 72 公斤", "下周体重会到 72 公斤吗",
    "我没称体重，估计是 72 公斤", "今天体重不是 72 公斤", "体重好像是 72 公斤",
    "深蹲 72 公斤做了 8 次", "杠铃重量 72 公斤", "称了一下哑铃，72 公斤",
    "今天称重 71 公斤，昨天称重 72 公斤", "体重 72 公斤，刚才又称了 73 公斤",
  ]) assert.throws(() => body(report, "72 公斤"), GroundingError, report);
  for (const report of ["My brother weighs 72 kg", "Should I weigh 72 kg?", "I didn't weigh 72 kg", "Bench press 72 kg x 5"])
    assert.throws(() => body(report, "72 kg"), GroundingError, report);
  assert.throws(() => body("身高 180 cm", null, "180 cm"));
  assert.throws(() => body("体重 72 kg，腰围 82 cm", "72 kg"));
  assert.throws(() => body("体重 72 kg，腰围 82 cm", null, "82 cm"));
  assert.deepEqual(body("我刚才称了 72.35 公斤，腰围没量", "72.35 公斤"),
    { kind: "body", date: day, weightKg: 72.35, waistCm: null });
  assert.deepEqual(body("I weighed 72 kg and didn't measure my waist", "72 kg"),
    { kind: "body", date: day, weightKg: 72, waistCm: null });
  assert.deepEqual(body("今早空腹 72 公斤，腰围 82 厘米", "72 公斤", "82 厘米"),
    { kind: "body", date: day, weightKg: 72, waistCm: 82 });
  assert.deepEqual(body("没称体重，腰围 82 厘米", null, "82 厘米"),
    { kind: "body", date: day, weightKg: null, waistCm: 82 });
});

test("a follow-up cannot reuse stale measurements, merge unrelated people or attach the wrong label", () => {
  for (const texts of [
    ["昨天体重 72kg", "今天帮记一下体重"], ["体重 72kg", "今天天气如何？"],
    ["体重 72kg", "新称重 70kg"], ["体重 72kg", "我没称体重，再补一下"],
    ["深蹲 72kg 做了 8 次", "帮我记录刚才的体重"], ["我的背包 72kg", "帮我记录刚才的体重"],
    ["朋友体重 72kg", "记一下刚才的体重"], ["体重 72kg 正常吗", "记一下刚才的体重"],
    ["体重 72kg", "吃完饭了", "帮我记一下刚才的体重"],
    ["体重 72kg", "记一下刚才的午餐"], ["体重 72kg", "记一下刚才的腰围"],
    ["体重 72kg", "刚才吃了牛肉面，记一下"], ["体重 72kg", "再加一份汤"],
  ]) assert.throws(() => body(texts, "72kg"), GroundingError, texts.join(" / "));
  assert.throws(() => body("腰围 72kg，体重 82cm", "72kg", "82cm"));
  assert.throws(() => body(["昨天早上跑了步", "刚才体重 72kg，帮我记录"], "72kg", null, "昨天"));
  assert.deepEqual(body(["体重 72kg", "再加腰围 82 cm"], "72kg", "82 cm"),
    { kind: "body", date: day, weightKg: 72, waistCm: 82 });
  assert.deepEqual(body(["体重 72kg", "帮我记一下刚才的体重"], "72kg"),
    { kind: "body", date: day, weightKg: 72, waistCm: null });
});

test("a model cannot drop or truncate yesterday, month/day or other explicit measurement dates", () => {
  for (const when of ["昨天", "昨晚", "前天", "12月19日", "12月21号", "上周日", "2026-12-21", "last night", "yesterday", "two days ago"])
    assert.throws(() => body(when + " 体重 72kg", "72kg"), /DATE/, when);
  assert.throws(() => body("前天和昨天体重 72kg", "72kg", null, "昨天"), /DATE/);
  assert.throws(() => body("the day before yesterday I weighed 72kg", "72kg", null, "yesterday"), /DATE/);
  assert.equal(body("昨天早上体重 72kg", "72kg", null, "昨天").date, "2026-12-19");
  assert.equal(body("2025年12月19日体重 72kg", "72kg", null, "2025年12月19日").date, "2025-12-19");
  assert.equal(body("last night I weighed 72kg", "72kg", null, "last night").date, "2026-12-19");
});

test("a meal has one source and food mass is not protein", () => {
  const meal = { ...empty, kind: "food", mealQuote: "午餐", foodQuote: "鸡胸肉" };
  assert.throws(() => groundPersonal(meal, ["昨天午餐鸡胸肉"], day), /DATE/);
  assert.throws(() => groundPersonal(meal, ["早餐鸡胸肉", "午餐米饭"], day));
  assert.throws(() => groundPersonal({ ...meal, proteinQuote: "150克" }, ["午餐鸡胸肉 150克"], day));
  assert.throws(() => groundPersonal({ ...meal, proteinQuote: "150克" }, ["午餐鸡胸肉 150克，蛋白质 32克"], day));
  assert.deepEqual(groundPersonal({ ...meal, proteinQuote: "32克" }, ["午餐鸡胸肉 150克，蛋白质 32克"], day),
    { kind: "food", date: day, mealType: "lunch", foodName: "鸡胸肉", calories: null, protein: 32 });
  assert.equal(parsePersonalEntry("午餐 室友吃了鸡胸肉", day), null);
  assert.equal(groundPersonal({ ...meal, dateQuote: "昨天" }, ["昨天午餐鸡胸肉"], day).date, "2026-12-19");
});

test("new food reports cannot borrow a previous meal or treat protein powder mass as protein", () => {
  const meal = { ...empty, kind: "food", mealQuote: "午餐", foodQuote: "鸡胸肉" };
  const previous = "午餐鸡胸肉";
  for (const text of ["刚才午餐吃了面，帮我记一下", "记一下刚才的晚餐", "再加一份汤", "刚才的午餐鸡蛋请记下来"])
    assert.throws(() => groundPersonal(meal, [previous, text], day), GroundingError, text);
  for (const text of ["早餐鸡胸肉，午餐牛肉面", "午餐昨天吃了鸡胸肉"]) {
    assert.equal(parsePersonalEntry(text, day), null);
    assert.throws(() => groundPersonal(meal, [text], day));
  }
  assert.throws(() => groundPersonal({ ...meal, proteinQuote: "30克", foodQuote: "蛋白粉" }, ["午餐喝了30克蛋白粉"], day));
  assert.throws(() => groundPersonal({ ...meal, proteinQuote: "30 g", foodQuote: "protein powder", mealQuote: "lunch" }, ["I had 30 g of protein powder for lunch"], day));
  for (const text of ["帮我记一下刚才的午餐", "把刚才的午餐记一下", "save that meal"])
    assert.deepEqual(groundPersonal(meal, [previous, text], day),
      { kind: "food", date: day, mealType: "lunch", foodName: "鸡胸肉", calories: null, protein: null });
});

test("standalone exercise dates, subject and measurement roles must match", () => {
  const set = { exerciseQuote: "深蹲", dateQuote: null, weightQuote: "40 公斤", repsQuote: "8次", setsQuote: null, rpeQuote: null };
  for (const text of ["朋友刚才深蹲 40 公斤 8次", "等会儿深蹲 40 公斤 8次", "昨晚深蹲 40 公斤 8次", "体重 40 公斤，深蹲 8次"])
    assert.throws(() => groundExercise(set, [text], day), GroundingError, text);
  assert.equal(groundExercise({ ...set, dateQuote: "昨晚" }, ["昨晚深蹲 40 公斤 8次"], day).date, "2026-12-19");
  assert.equal(groundExercise(set, ["我刚才深蹲 40 公斤 8次"], day).date, day);
  assert.equal(conflictsWithWorkout("深蹲 42kg 9/9/7", false), false);
  assert.equal(conflictsWithWorkout("2026/12/19 深蹲 42kg 9/9/7", false), true);
});

test("explicitly forgotten weight leaves known reps intact, never invents load, never erases conflicting numbers", () => {
  const ctx = { exercises: [{ id: "s", name: "深蹲", setCount: 3 }, { id: "p", name: "Bench Press", setCount: 2 }], actuals: [] };
  for (const input of ["深蹲 8次，重量忘了", "深蹲 8次，没记重量", "Bench press 8 reps, I forgot the weight"]) {
    const r = parseWorkoutLog(input, ctx);
    assert.ok(r.status === "draft" && r.draft.kind === "record", input);
    assert.deepEqual(r.draft.sets, [{ setIndex: 1, weightKg: null, inputUnit: null, reportedWeight: null, reps: 8, rpe: null }]);
  }
  for (const input of ["深蹲 8，重量忘了", "深蹲 8次还是9次，重量忘了", "深蹲 50公斤 8次，重量忘了", "深蹲 8次，次数忘了", "深蹲计划8次，重量忘了"])
    assert.equal(parseWorkoutLog(input, ctx).status, "clarify", input);
});
