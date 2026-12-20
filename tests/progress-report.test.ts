import assert from "node:assert/strict";
import { test } from "node:test";
import type { PersonalEntry, PersonalRecord } from "@liftcut/core/personal-records";
import type { ExerciseLog } from "@liftcut/core/types";
import { createDefaultSettings, createEmptyTrainingPlan } from "../src/lib/demo-data";
import { buildProgressReport, type ReportOptions } from "../src/lib/progress-report";

const all: ReportOptions = { from: "", to: "", sections: ["training", "food", "body"] };
const date = "2026-10-18";
const createdAt = "2026-10-18T07:00:00Z";
const userId = "private-owner";
const fact = (entry: PersonalEntry, at = createdAt): PersonalRecord => ({
  id: "private-id", entry, source: "conversation", createdAt: at, undo: null, text: "private-message",
  model: { provider: "private-provider", model: "private-model", sourceTexts: ["private-quote"], version: "coach-v1" },
});
function snapshot(): Parameters<typeof buildProgressReport>[0] {
  const exercise: ExerciseLog = {
    id: "private-set", workoutLogId: "private-log", exercisePlanId: "private-target", name: "深蹲",
    actualWeight: null, actualReps: 8, actualRpe: null, completed: true, setIndex: 2, recordedSets: 1,
  };
  return {
    settings: { ...createDefaultSettings(userId), injuryNotes: "private-injury", currentWeight: 182 },
    trainingPlan: { ...createEmptyTrainingPlan(userId), name: "private-plan" },
    quickFoods: [],
    workoutLogs: [{
      id: "private-log", userId, date, createdAt, trainingPlanId: "private-plan", weekNumber: 1, dayNumber: 1,
      durationMinutes: 0, completed: false, notes: "private-notes", exercises: [
        exercise, { ...exercise, id: "private-other", completed: false, name: "private-unfinished", actualWeight: 188 },
      ],
    }],
    bodyMetricLogs: [{ id: "private-body", userId, date, createdAt, weight: 72.5, waist: 0, notes: "private-note" }],
    foodLogs: [{ id: "private-food", userId, date, createdAt, mealType: "lunch", foodName: "豆腐", calories: 80, protein: 8.4 }],
    personalRecords: [
      fact({ kind: "exercise", date, exerciseName: "划船", weightKg: 22.5, reps: 10, sets: 3, rpe: 7.5 }, "2026-10-18T08:00:00Z"),
      fact({ kind: "food", date: "2026-10-17", mealType: "snack", foodName: "茶", calories: null, protein: 0 }),
      fact({ kind: "body", date: "2026-10-19", weightKg: null, waistCm: 82 }),
      fact({ kind: "preference", date, key: "injury", value: "private-preference" }),
      { ...fact({ kind: "food", date, mealType: "snack", foodName: "private-void", calories: 312, protein: 17 }),
        undo: { id: "private-undo", createdAt } },
    ],
  };
}

test("preview and PDF share only confirmed display fields across both sources", () => {
  const data = snapshot(), original = structuredClone(data);
  const report = buildProgressReport(data, all, "zh-CN");
  assert.deepEqual(data, original);
  assert.equal(report.period, "全部日期");
  assert.deepEqual(report.stats, [
    { label: "训练天数", value: "1" }, { label: "饮食条数", value: "2" }, { label: "最近体重", value: "72.5 kg" },
  ]);
  assert.deepEqual(report.sections[0].rows, [
    [date, "划船", "22.5 kg", "3 × 10", "7.5"], [date, "深蹲 · 第2组", "—", "1 × 8", "—"],
  ]);
  assert.deepEqual(report.sections[1].rows, [
    [date, "午餐", "豆腐", "80", "8.4"], ["2026-10-17", "加餐", "茶", "—", "0"],
  ]);
  assert.deepEqual(report.sections[2].rows, [["2026-10-19", "—", "82"], [date, "72.5", "—"]]);
  assert.doesNotMatch(JSON.stringify(report), /private-|188|182/);
  for (const section of report.sections) assert.ok(section.rows.every(row => row.length === section.columns.length));
});

test("per-hand weights keep their own units without implying a total", () => {
  const data = snapshot();
  data.workoutLogs[0].exercises[0].perHandLoad = { value: 17, unit: "lb" };
  assert.equal(buildProgressReport(data, all, "en").sections[0].rows[1][2], "17 lb/hand");
  assert.equal(buildProgressReport(data, all, "zh-CN").sections[0].rows[1][2], "17 lb/手");
});

test("inclusive local dates, open bounds and selection apply to every row and statistic", () => {
  const data = snapshot();
  const filtered = buildProgressReport(data, { from: "2026-10-17", to: date, sections: ["food", "body", "food"] }, "en");
  assert.equal(filtered.period, "2026-10-17 – 2026-10-18");
  assert.deepEqual(filtered.sections.map(s => s.id), ["food", "body"]);
  assert.deepEqual(filtered.sections[0].rows.map(r => r[1]), ["Lunch", "Snack"]);
  assert.deepEqual(filtered.sections[1].rows, [[date, "72.5", "—"]]);
  assert.deepEqual(filtered.stats, [{ label: "Food entries", value: "2" }, { label: "Latest weight", value: "72.5 kg" }]);
  assert.doesNotMatch(JSON.stringify(filtered), /Training|Squat|Row/);
  const single = buildProgressReport(data, { ...all, from: date, to: date }, "en");
  assert.equal(single.period, date);
  assert.deepEqual(single.sections.map(s => s.rows.length), [2, 1, 1]);
  assert.equal(single.sections[0].rows[1][1], "Squat · Set 2");
  const from = buildProgressReport(data, { ...all, from: "2026-10-19" }, "en");
  assert.deepEqual(from.stats, [{ label: "Latest waist", value: "82 cm" }]);
  const through = buildProgressReport(data, { ...all, to: "2026-10-17" }, "en");
  assert.deepEqual(through.stats, [{ label: "Food entries", value: "1" }]);
});

test("unknown legacy sets and RPE stay empty, reported zeroes survive, newest known weight uses actual time", () => {
  const data = snapshot();
  const legacy = data.workoutLogs[0].exercises[0];
  delete legacy.recordedSets;
  delete legacy.setIndex;
  Object.assign(legacy, { actualWeight: 0, actualReps: 0, actualRpe: 0 });
  data.personalRecords.push(
    fact({ kind: "body", date, weightKg: 74, waistCm: null }, "2026-10-18T11:00:00+08:00"),
    fact({ kind: "body", date, weightKg: 71.65, waistCm: null }, "2026-10-18T07:30:00Z"),
    fact({ kind: "exercise", date: "2026-10-17", exerciseName: "深蹲", weightKg: 30, reps: null, sets: null, rpe: null }),
  );
  const report = buildProgressReport(data, all, "en");
  assert.deepEqual(report.sections[0].rows.slice(1), [
    [date, "Squat", "0 kg", "— × 0", "—"], ["2026-10-17", "Squat", "30 kg", "— × —", "—"],
  ]);
  assert.equal(report.stats[0].value, "2");
  assert.equal(report.stats[2].value, "71.65 kg");
});

test("no records or no sections does not synthesize data from goals, notes or an empty body row", () => {
  const data = snapshot();
  data.bodyMetricLogs[0].weight = 0;
  data.workoutLogs[0].exercises[0].completed = false;
  data.foodLogs = [];
  data.personalRecords = data.personalRecords.filter(r => r.undo || r.entry.kind === "preference");
  const empty = buildProgressReport(data, all, "zh-CN");
  assert.deepEqual(empty.stats, []);
  assert.deepEqual(empty.sections.map(s => s.rows), [[], [], []]);
  const none = buildProgressReport(snapshot(), { ...all, sections: [] }, "en");
  assert.deepEqual(none.sections, []);
  assert.deepEqual(none.stats, []);
});
