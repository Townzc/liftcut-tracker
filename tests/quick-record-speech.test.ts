import { test } from "node:test";
import assert from "node:assert/strict";
import { entryLines, needsPerSetReps, parsePersonalEntry } from "@liftcut/core/personal-records";
import { parseWorkoutLog } from "@liftcut/core/workout-log-parser";

test("only standalone entry accepts an exact exercise report without a session", () => {
  const date = "2026-12-21";
  const base = { kind: "exercise", date, exerciseName: "深蹲", weightKg: 40, reps: 8, sets: null, rpe: null };
  const simple = "深蹲 40 公斤，8 次";
  assert.deepEqual(drafts(simple), [{ kind: "sets", sets: [[40, 8, null]] }]);
  for (const ambiguous of ["深蹲 40 公斤，，8 次", "深蹲 40 公斤，8", "深蹲 40 公斤，8 还是 9 次", "深蹲 40 公斤，8 次？"]) {
    assert.deepEqual(drafts(ambiguous), [], ambiguous);
  }
  assert.equal(parsePersonalEntry(simple, date), null);
  for (const text of [simple, "深蹲40kg×8次", "今天深蹲 40 千克 8 个。"]) {
    assert.deepEqual(parsePersonalEntry(text, date, true), base, text);
  }
  assert.deepEqual(parsePersonalEntry("Squat 40 kg x 8 reps", date, true), { ...base, exerciseName: "Squat" });
  assert.deepEqual(parsePersonalEntry("昨天深蹲 8 次", date, true), { ...base, date: "2026-12-20", weightKg: null });
  for (const text of ["我朋友深蹲 40 公斤，8 次", "明天深蹲 40 公斤，8 次", "深蹲 40 公斤 8 次吗", "would squat 40 kg 8 reps",
    "深蹲 40 公斤，8 次？", "深蹲 40 磅 8 次", "深蹲 40 8", "深蹲 40 kg 8 次，卧推 5 次", "深蹲 -40 kg 8 次",
    "深蹲 8.5 次", "腿举 8 次 RPE 11", "深蹲 1001 kg 8 次", "2026-12-22 深蹲8次", "深蹲 8 次没做", "深蹲 8 次还是 9 次",
    "没做深蹲 40kg 8次", "室友卧推 40kg 8次", "深蹲 20kg 3组 8次", "深蹲30kg 0次", "体重40kg8次"]) {
    assert.equal(parsePersonalEntry(text, date, true), null, text);
  }
});

test("standalone repeated reps require an explicit per-set phrase and remain one fact", () => {
  const date = "2026-12-21";
  const zh = { kind: "exercise", date, exerciseName: "深蹲", weightKg: 40, reps: 8, sets: 3, rpe: null } as const;
  const english = { ...zh, exerciseName: "Squat" };
  for (const text of ["深蹲 40 公斤，3 组，每组 8 次", "深蹲40kg做了3组每组8次", "记录深蹲４０千克３组每组８个。"]) {
    assert.deepEqual(parsePersonalEntry(text, date, true), zh, text);
    assert.equal(parsePersonalEntry(text, date, false), null, text); // Active workout keeps its own parser.
    assert.equal(needsPerSetReps(text), false);
  }
  assert.deepEqual(parsePersonalEntry("Squat 40 kg, 3 sets of 8 reps", date, true), english);
  assert.deepEqual(parsePersonalEntry("yesterday squat 3 sets of 8 reps", date, true),
    { ...english, exerciseName: "squat", date: "2026-12-20", weightKg: null });
  assert.deepEqual(parsePersonalEntry("卧推60公斤做了8次", date, true),
    { ...zh, exerciseName: "卧推", weightKg: 60, sets: null });
  assert.deepEqual(entryLines(zh, false), ["深蹲", "40 kg · 3 组 × 8 次", "RPE · —"]);
  assert.deepEqual(entryLines(english, true), ["Squat", "40 kg · 3 sets × 8 reps", "RPE · —"]);
  for (const text of ["深蹲40公斤3组8次", "Squat 40 kg, 3 sets, 8 reps"]) {
    assert.equal(parsePersonalEntry(text, date, true), null);
    assert.equal(needsPerSetReps(text), true);
  }
  for (const text of ["深蹲3组总共8次", "深蹲 40 kg 3×8", "深蹲3组每组8或9次", "深蹲3组每组8次最后一组6次",
    "深蹲 3组 每组 8次，卧推 5次", "深蹲 0组 每组 8次", "深蹲 1.5组 每组 8次", "深蹲 101组 每组 8次",
    "深蹲 3组 每组 0次", "深蹲 3组 每组 8.5次", "计划深蹲3组每组8次", "朋友深蹲3组每组8次",
    "没做深蹲3组每组8次", "明天卧推60公斤做了8次", "深蹲3组每组8次？", "squat 3 sets of 8 reps tomorrow",
    "I didn't squat 3 sets of 8 reps", "Squat 3 sets of 8-10 reps", "Squat 3 sets of 8 reps RPE 11"]) {
    assert.equal(parsePersonalEntry(text, date, true), null, text);
  }
});

// Development regressions, not a blind measure of model accuracy. Run both
// parsers on every utterance: a rejection in one must not become a draft in
// the other, even when the user names a real exercise on the current plan.
function drafts(text: string) {
  const day = "2026-12-20";
  const personal = parsePersonalEntry(text, day);
  const workout = parseWorkoutLog(text, {
    exercises: [
      { id: "s", name: /[\u4e00-\u9fff]/.test(text) ? "深蹲" : "squat", setCount: 3 },
      { id: "b", name: "卧推", setCount: 3 },
    ],
    actuals: [],
  });
  const results: unknown[] = [];
  if (personal) {
    const { date, ...fact } = personal;
    assert.equal(date, day, text);
    results.push(fact);
  }
  if (workout.status === "draft") {
    const draft = workout.draft;
    assert.ok(draft.kind === "record", text);
    assert.equal(draft.exerciseId, "s", text);
    const sets = draft.sets.map(({ setIndex, weightKg, reps, rpe }, index) => {
      assert.equal(setIndex, index + 1, text);
      return [weightKg, reps, rpe];
    });
    results.push({ kind: "sets", sets });
  }
  return results;
}

test("36 questions, plans, negations, other people and ambiguous messages never generate quick-entry drafts", () => {
  const messages = [
    "明早打算深蹲 40 公斤做 8 次",
    "今天的目标是深蹲 40kg 8次，还没开始",
    "等会儿深蹲 60kg 8次",
    "下组准备深蹲 45公斤 6次",
    "深蹲 50kg 8 次会不会太重？",
    "深蹲 50 公斤 8 次可以吗",
    "我今天没做深蹲 40kg 8次",
    "没练深蹲 40 公斤 8 次，别记录",
    "我朋友深蹲 60kg 8 次，我在旁边看",
    "如果深蹲 50kg 8 次，怎么热身？",
    "深蹲 40kg 8 次只是计划，我没做",
    "I did not do squat 40 kg x 8 today",
    "Tomorrow I plan to do squat 40 kg x 8",
    "Should I do squat 40 kg x 8?",
    "深蹲 30 8",
    "深蹲 40公斤，8次还是9次没记清",
    "今天午饭没吃",
    "午餐没吃",
    "午餐 还没吃呢",
    "早饭没来得及吃",
    "晚餐 不想吃了",
    "早餐 我没吃鸡蛋",
    "午餐 打算吃牛肉面",
    "晚餐 准备吃烤鸡",
    "Tomorrow lunch chicken and rice",
    "今天早餐吃了什么？",
    "午餐 鸡肉饭可以吗",
    "晚餐 吃什么好",
    "晚餐 吃牛肉行不行？",
    "午餐 需要多少蛋白质",
    "lunch skipped today",
    "Lunch I didn't eat today",
    "体重目标 65 公斤",
    "今天没量体重，目标 65kg",
    "体重 72 公斤算正常吗？",
    "室友今天体重 62 公斤",
  ];
  assert.equal(new Set(messages).size, 36);
  for (const message of messages) assert.deepEqual(drafts(message), [], message);
});

test("13 actual reports yield exactly one draft, with the reported values and nulls", () => {
  const reports = [
    ["深蹲 8次，重量忘了", { kind: "sets", sets: [[null, 8, null]] }],
    ["深蹲 12 次", { kind: "sets", sets: [[null, 12, null]] }],
    ["深蹲 42.5kg 8次", { kind: "sets", sets: [[42.5, 8, null]] }],
    ["深蹲 42公斤 10、8，最后一组 RPE 9", { kind: "sets", sets: [[42, 10, null], [42, 8, 9]] }],
    ["深蹲 42公斤 3组 每组9次", { kind: "sets", sets: [[42, 9, null], [42, 9, null], [42, 9, null]] }],
    ["深蹲 20 公斤 8 次，RPE 7.5", { kind: "sets", sets: [[20, 8, 7.5]] }],
    ["体重 72.35 公斤", { kind: "body", weightKg: 72.35, waistCm: null }],
    ["腰围 83 厘米", { kind: "body", weightKg: null, waistCm: 83 }],
    ["体重 74.2 kg 腰围 86 cm", { kind: "body", weightKg: 74.2, waistCm: 86 }],
    ["午餐 番茄鸡蛋面", { kind: "food", mealType: "lunch", foodName: "番茄鸡蛋面", calories: null, protein: null }],
    ["晚餐 鸡胸肉 360 kcal 蛋白质 35 g", { kind: "food", mealType: "dinner", foodName: "鸡胸肉", calories: 360, protein: 35 }],
    ["早餐 豆浆油条", { kind: "food", mealType: "breakfast", foodName: "豆浆油条", calories: null, protein: null }],
    ["午餐 米饭 480 千卡", { kind: "food", mealType: "lunch", foodName: "米饭", calories: 480, protein: null }],
  ] as const;
  assert.equal(new Set(reports.map(([text]) => text)).size, 13);
  for (const [text, expected] of reports) assert.deepEqual(drafts(text), [expected], text);
});
