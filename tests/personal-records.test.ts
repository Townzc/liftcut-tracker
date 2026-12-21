import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePersonalEntry, personalEntrySchema } from "../src/lib/personal-records";
import { answerDataQuestion } from "../src/lib/agent-data";
import { createEmptyTrainingPlan } from "../src/lib/demo-data";

test("body and food drafts preserve unknowns; units, dates and full sentence are explicit",()=>{
  assert.deepEqual(parsePersonalEntry("记下体重 72.5 公斤","2026-10-14"),{kind:"body",date:"2026-10-14",weightKg:72.5,waistCm:null});
  assert.deepEqual(parsePersonalEntry("log yesterday weight 72 kg, waist 80 cm","2026-01-01"),{kind:"body",date:"2025-12-31",weightKg:72,waistCm:80});
  assert.deepEqual(parsePersonalEntry("2026-10-12 腰围 80 厘米","2026-10-14"),{kind:"body",date:"2026-10-12",weightKg:null,waistCm:80});
  assert.deepEqual(parsePersonalEntry("记录午餐 鸡肉饭 600 千卡 蛋白质 35 克","2026-10-14"),{kind:"food",date:"2026-10-14",foodName:"鸡肉饭",mealType:"lunch",calories:600,protein:35});
  assert.deepEqual(parsePersonalEntry("log lunch rice","2026-10-14"),{kind:"food",date:"2026-10-14",foodName:"rice",mealType:"lunch",calories:null,protein:null});
  assert.equal(parsePersonalEntry("午餐 无糖茶 0 kcal","2026-10-14")?.kind,"food");
  assert.equal(personalEntrySchema.safeParse({kind:"body",date:"2026-02-30",weightKg:72,waistCm:null}).success,false);
});
test("unsafe, partial, ambiguous, hypothetical and unreported measurements never become drafts",()=>{
  for(const text of ["不要记录体重72公斤","计划体重72公斤","体重72公斤？","体重72","weight -70 kg","weight 70 lb","体重 0 kg","体重 700 kg",
    "体重72公斤，明天跑步","体重72公斤 腰围未知","午餐 鸡肉饭 600","午餐 鸡肉饭 600 kcal unknown 5","午餐 鸡肉饭 -100 kcal","tomorrow weight 70 kg",
    "if weight 70 kg","2026-02-30 体重72公斤","早餐 2 eggs","午餐 鸡肉饭 蛋白质10000克","午餐吃了什么","lunch what did I eat"]) assert.equal(parsePersonalEntry(text,"2026-10-14"),null,text);
});
test("a meal label is not enough to report a skipped, planned or uncertain meal",()=>{
  const day="2026-12-20";
  for(const text of [
    "午餐没吃","午餐还没吃鸡肉饭","晚餐准备吃鸡肉饭","早餐吃了吗","午餐想吃面条",
    "晚餐不吃了","早餐 跳过","加餐推荐点啥","午餐要不要吃鱼","午餐鸡肉饭可以吗",
    "午餐鸡肉饭没吃，吃了面","午餐 大概吃了牛肉面","早餐：没 喝 牛奶",
    "lunch skipped","breakfast not eaten","snack I haven’t eaten yet","dinner I might have rice",
    "dinner going to have rice","lunch should I eat rice","lunch no food","lunch I didn't have rice",
    "2026-12-21 体重72公斤","2026-12-21 午餐 鸡肉饭"
  ]) assert.equal(parsePersonalEntry(text,day),null,text);
  for(const text of ["午餐 鸡肉饭","早餐 无糖茶 0 kcal","lunch rice without dressing","早餐 没有加糖的咖啡","晚餐 不辣的牛肉面"]){
    assert.equal(parsePersonalEntry(text,day)?.kind,"food",text);
  }
  assert.equal(parsePersonalEntry("2026-12-19 午餐 鸡肉饭",day)?.date,"2026-12-19");
});
test("cross-domain queries need no workout, exclude voids, distinguish missing food from zero and never write",()=>{
  const snapshot={bodyMetricLogs:[],foodLogs:[],workoutLogs:[],trainingPlan:createEmptyTrainingPlan("test")},before=structuredClone(snapshot);
  assert.match(answerDataQuestion("最近体重",snapshot,[],null,false)!.lines.join(" "),/还没有身体记录/);
  assert.match(answerDataQuestion("今天吃了什么",snapshot,[],null,false)!.lines.join(" "),/不代表当天没有进食/);
  assert.equal(answerDataQuestion("记下体重72公斤",snapshot,[],null,false),null);
  assert.match(answerDataQuestion("目标体重多少",snapshot,[],null,false)!.lines.join(" "),/目标与实际记录分开保存/);
  assert.match(answerDataQuestion("what is my protein target",snapshot,[],null,true)!.lines.join(" "),/configured targets/);
  const now=new Date("2026-10-14T12:00:00"),record={id:"r",entry:{kind:"food" as const,date:"2026-10-14",foodName:"rice",mealType:"lunch" as const,calories:null,protein:10},source:"manual" as const,text:"",createdAt:now.toISOString(),undo:null};
  const lines=answerDataQuestion("今天吃了什么",snapshot,[record],null,false,now)!.lines.join(" ");
  const extra = { ...record, entry: parsePersonalEntry("深蹲 40 公斤，8 次", "2026-10-14", true)! };
  const workout = answerDataQuestion("最近训练", snapshot, [extra], null, false, now)!.lines.join(" ");
  assert.match(workout, /^已保存 1 条单独记录，不计入训练场次。.*深蹲 · 40 kg · 8 次 · — 组 · RPE · —/);
  assert.doesNotMatch(workout, /0 次结束的训练|仅显示最近 7 条/);
  const count = answerDataQuestion("最近完成了几次训练", snapshot, [extra], null, false, now)!.lines.join(" ");
  assert.match(count, /已保存 0 次结束的训练.*1 条单独记录.*深蹲 · 40 kg/);
  const many = Array.from({ length: 9 }, (_, i) => ({ ...extra, id: String(i) }));
  const recent = answerDataQuestion("recent workouts", snapshot, many, null, true, now)!.lines;
  assert.match(recent[0], /9 separate entries outside workout totals. Showing the latest 7/);
  assert.equal(recent.filter(line => line.includes("40 kg")).length, 7);
  assert.match(answerDataQuestion("how many workouts this week", snapshot, [extra], null, true, now)!.lines.join(" "),
    /0 completed sessions.*1 separate entry/);
  assert.doesNotMatch(answerDataQuestion("昨天练了什么", snapshot, [extra], null, false, now)!.lines.join(" "), /深蹲/);
  const voided = { ...extra, undo: { id: "x", createdAt: now.toISOString() } };
  assert.doesNotMatch(answerDataQuestion("recent workouts", snapshot, [voided], null, true, now)!.lines.join(" "), /Squat|40 kg/);
  assert.match(lines,/— kcal/);assert.match(lines,/不能代表全天摄入/);assert.doesNotMatch(lines,/0 kcal/);
  assert.match(answerDataQuestion("今天吃了什么",snapshot,[{...record,undo:{id:"u",createdAt:now.toISOString()}}],null,false,now)!.lines.join(" "),/暂无饮食记录/);
  assert.deepEqual(snapshot,before);
});
