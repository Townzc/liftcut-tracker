import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test, type TestContext } from "node:test";
import type { AppDataSnapshot } from "@liftcut/core/types";
import { createDefaultSettings, createEmptyTrainingPlan } from "../src/lib/demo-data";
import { exportGuestData } from "../src/lib/guest-export";
import { GUEST_USER_ID as guest } from "../src/lib/guest-mode";
import { GUEST_RECORD_PREFIX, saveGuestCommand } from "../src/lib/guest-records";
import { exportUserData, fetchUserDataBundle } from "../src/services/data-repository";
import { collectGuestFacts } from "../src/services/guest-fact-migration";

const date = "2026-10-12", createdAt = date + "T11:00:00.000Z";

class MemoryStorage {
  getItem(key: string) { return Object.hasOwn(this, key) ? String(Reflect.get(this, key)) : null; }
  setItem(key: string, value: string) { Reflect.set(this, key, value); }
  removeItem(key: string) { Reflect.deleteProperty(this, key); }
}

function guestSnapshot(t: TestContext): AppDataSnapshot {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: new MemoryStorage() });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  return {
    settings: createDefaultSettings(guest), trainingPlan: createEmptyTrainingPlan(guest),
    workoutLogs: [], foodLogs: [], bodyMetricLogs: [], quickFoods: [],
  };
}

test("guest export is read-only, preserves unknowns and undo, and excludes pending account data", t => {
  const snapshot = guestSnapshot(t);
  assert.deepEqual(exportGuestData(snapshot).personalRecords, []);
  assert.deepEqual(Object.keys(localStorage), []);
  const id = randomUUID(), undo = randomUUID();
  saveGuestCommand({ action: "create", id, source: "conversation", text: "记录体重 72.53", anchorDate: date,
    entry: { kind: "body", date, weightKg: 72.53, waistCm: null } }, false);
  saveGuestCommand({ action: "undo", id: undo, recordId: id }, false);
  saveGuestCommand({ action: "create", id: randomUUID(), source: "manual", text: "", anchorDate: date,
    entry: { kind: "food", date, foodName: "燕麦", mealType: "breakfast", calories: null, protein: 0 } }, false);
  localStorage.setItem("liftcut-personal-v1:other:queued", "private pending record");
  const before = JSON.stringify(localStorage);
  const data = exportGuestData(snapshot);
  assert.equal(data.personalRecords.length, 2);
  const original = data.personalRecords.find(row => row.id === id);
  assert.equal(original?.undo?.id, undo);
  assert.deepEqual(original?.entry, { kind: "body", date, weightKg: 72.53, waistCm: null });
  assert.deepEqual(data.personalRecords.find(row => !row.undo)?.entry,
    { kind: "food", date, foodName: "燕麦", mealType: "breakfast", calories: null, protein: 0 });
  assert.doesNotMatch(JSON.stringify(data), /private pending record/);
  assert.equal(JSON.stringify(localStorage), before);
  assert.throws(() => exportGuestData({ ...snapshot, settings: createDefaultSettings(randomUUID()) }));
  localStorage.setItem(GUEST_RECORD_PREFIX + randomUUID(), "not JSON");
  assert.throws(() => exportGuestData(snapshot));
});

test("guest mirrors use IDs, honor legacy edits and removals, and never revive a compensated exercise", t => {
  const snapshot = guestSnapshot(t);
  const meal = { date, foodName: "鸡肉饭", mealType: "lunch" as const, calories: 340, protein: 20 };
  snapshot.foodLogs.push({ ...meal, userId: guest, id: "food", createdAt });
  snapshot.bodyMetricLogs.push({ userId: guest, id: "body", date, weight: 73, waist: 81, createdAt });
  snapshot.workoutLogs.push({
    userId: guest, id: "log", trainingPlanId: "plan", date, weekNumber: 1, dayNumber: 1,
    completed: true, durationMinutes: 24, notes: "", createdAt,
    exercises: ["卧推", "深蹲"].map(name => ({
      id: name, workoutLogId: "log", exercisePlanId: name, name, completed: true,
      actualWeight: null, actualReps: 8, actualRpe: null,
    })),
  });
  const staged = collectGuestFacts(snapshot);
  assert.equal(staged.length, 4);
  assert.deepEqual(exportGuestData(snapshot), { ...snapshot, personalRecords: [] });
  const exercise = staged.find(row => row.entry.kind === "exercise" && row.entry.exerciseName === "卧推")!;
  saveGuestCommand({ action: "undo", id: randomUUID(), recordId: exercise.id }, false);
  const duplicate = randomUUID();
  saveGuestCommand({ action: "create", id: duplicate, source: "manual", text: "", anchorDate: date,
    entry: { kind: "food", ...meal } }, false);
  assert.equal(exportGuestData(snapshot).personalRecords.filter(row => !row.undo).length, 1);
  snapshot.foodLogs[0].calories = 420;
  snapshot.bodyMetricLogs = [];
  const before = structuredClone(snapshot), storage = JSON.stringify(localStorage);
  const backup = exportGuestData(snapshot);
  assert.deepEqual(backup.bodyMetricLogs, []);
  assert.deepEqual(backup.foodLogs.map(row => row.calories), [420]);
  assert.deepEqual(backup.workoutLogs[0].exercises.map(row => row.name), ["深蹲"]);
  assert.deepEqual(backup.personalRecords.filter(row => row.undo).map(row => row.id), [exercise.id]);
  assert.deepEqual(backup.personalRecords.filter(row => !row.undo).map(row => row.id), [duplicate]);
  assert.deepEqual(snapshot, before);
  assert.equal(JSON.stringify(localStorage), storage);
});

function mockAccount(t: TestContext, owner: string, respond: (url: URL) => Response) {
  const keys = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"];
  const previous = new Map(keys.map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://export.example.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "synthetic-test-key";
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "https://web.example.invalid");
    if (url.pathname.startsWith("/api/")) {
      assert.equal(new Headers(init?.headers).get("X-Workout-Owner"), owner);
      assert.equal(init?.cache, "no-store");
      assert.ok(init?.signal);
    }
    return respond(url);
  });
}

test("account export checks owner and response shape and fails if any history read fails", async t => {
  const owner = randomUUID();
  const record = {
    id: randomUUID(), source: "conversation", text: "体重 72", createdAt,
    entry: { kind: "body", date, weightKg: 72, waistCm: null },
    undo: { id: randomUUID(), createdAt },
    model: { provider: "fixture", model: "demo", sourceTexts: ["体重 72"], version: "coach-v1" },
  };
  const history = "/api/workout-sessions/history", personal = "/api/personal-records";
  const body = "/rest/v1/body_metric_logs";
  const session = {
    id: "session", source: "session", date, createdAt, userId: owner, trainingPlanId: "plan",
    weekNumber: 1, dayNumber: 1, completed: true, notes: "", durationMinutes: 760,
    exercises: [{ id: "set", workoutLogId: "session", exercisePlanId: "ex", name: "深蹲",
      actualWeight: null, actualReps: 8, actualRpe: null, completed: true, recordedSets: 1, setIndex: 1 }],
  };
  const rows: Record<string, unknown> = {
    [history]: [session], [personal]: [record], "/rest/v1/user_settings": [{ user_id: owner }],
    [body]: [{ id: "body", user_id: owner, date, weight: 72, waist: 81, created_at: createdAt }],
  };
  let unavailable = "";
  mockAccount(t, owner, ({ pathname, searchParams }) => {
    if (pathname === unavailable) return Response.json({ message: "read failed" }, { status: 403 });
    if (Number(searchParams.get("offset")) > 0) return Response.json([]);
    return Response.json(rows[pathname] ?? []);
  });
  const snapshot = await exportUserData(owner);
  assert.deepEqual(snapshot.personalRecords, [record]);
  assert.deepEqual(snapshot.workoutLogs, [session]);
  assert.equal(snapshot.bodyMetricLogs[0].weight, 72);
  for (unavailable of [history, "/rest/v1/training_plans", "/rest/v1/workout_logs", "/rest/v1/food_logs", body, personal]) {
    await assert.rejects(exportUserData(owner), `failed to reject an incomplete response from ${unavailable}`);
  }
  unavailable = "";
  rows[personal] = [{ ...record, undo: {} }];
  await assert.rejects(exportUserData(owner));
  rows[personal] = [];
  rows[history] = { error: "missing history" };
  await assert.rejects(exportUserData(owner));
  rows[history] = [{ ...session, userId: randomUUID() }];
  await assert.rejects(exportUserData(owner));
  rows[history] = [];
  rows[body] = [{ id: "body", user_id: owner, date, weight: null, waist: 81, created_at: createdAt }];
  await assert.rejects(exportUserData(owner));
  rows[body] = [{ id: "body", user_id: randomUUID(), date, weight: 72, waist: 81, created_at: createdAt }];
  await assert.rejects(exportUserData(owner), /account changed/);
});

test("export follows server page limits with and without counts and batches exercise IDs", async t => {
  const owner = randomUUID(), batches: number[] = [], offsets: number[] = [];
  const workouts = Array.from({ length: 45 }, (_, i) => ({
    id: `workout-${i}`, user_id: owner, date, created_at: createdAt,
  }));
  const foods = Array.from({ length: 1003 }, (_, i) => ({
    id: `meal-${i}`, user_id: owner, date, created_at: createdAt, meal_type: "dinner",
    food_name: "米饭", calories: 100, protein: 3,
  }));
  mockAccount(t, owner, ({ pathname, searchParams }) => {
    const offset = Number(searchParams.get("offset"));
    if (pathname.endsWith("/food_logs")) {
      offsets.push(offset);
      assert.match(searchParams.get("order") ?? "", /id\.asc/);
      return Response.json(foods.slice(offset, offset + 350)); // Count unavailable.
    }
    if (pathname.endsWith("/workout_logs")) {
      return Response.json(workouts.slice(offset, offset + 25), { headers: { "Content-Range": "*/45" } });
    }
    if (pathname.endsWith("/workout_log_exercises")) {
      const ids = searchParams.get("workout_log_id")!.slice(4, -1).split(",");
      batches.push(ids.length);
      const rows = ids.map(id => ({ id: `ex-${id}`, workout_log_id: id, actual_weight: null, actual_reps: 5 }));
      return Response.json(rows, { headers: { "Content-Range": `*/${ids.length}` } });
    }
    return Response.json([]);
  });
  const data = await exportUserData(owner);
  assert.deepEqual(offsets, [0, 350, 700, 1003]);
  assert.equal(data.foodLogs.length, 1003);
  assert.deepEqual(batches, [40, 5]);
  assert.equal(data.workoutLogs.length, 45);
  assert.ok(data.workoutLogs.every(log => log.exercises.length === 1 && log.exercises[0].actualWeight === null));
});

test("full 16-week plan keeps all 2,240 exercises for plan preview and account export", async t => {
  const owner = randomUUID();
  const weeks = Array.from({ length: 16 }, (_, index) => ({
    id: `w${index}`, week_number: index + 1, training_plan_id: "plan",
  }));
  const days = weeks.flatMap(week => Array.from({ length: 7 }, (_, index) => ({
    id: `${week.id}-d${index}`, day_number: index + 1, week_id: week.id, title: "训练",
  })));
  let withCount = false;
  mockAccount(t, owner, ({ pathname, searchParams }) => {
    if (pathname.endsWith("/training_plans")) return Response.json([{
      id: "plan", user_id: owner, name: "力量计划", is_active: true, created_at: createdAt, updated_at: createdAt,
    }]);
    if (pathname.endsWith("/training_plan_weeks")) return Response.json(weeks);
    if (pathname.endsWith("/training_plan_days")) return Response.json(days);
    if (pathname.endsWith("/training_plan_exercises")) {
      const ids = searchParams.get("day_id")!.slice(4, -1).split(",");
      assert.ok(ids.length <= 24);
      const rows = ids.flatMap(day => Array.from({ length: 20 }, (_, index) => ({
        id: `${day}-e${index}`, day_id: day, name: "深蹲", sets: 2, rep_range: "8", target_rpe: 7,
      })));
      if (!withCount) return Response.json(rows); // Legacy UI fixture ignores offsets.
      const offset = Number(searchParams.get("offset"));
      return Response.json(rows.slice(offset, offset + 150), { headers: { "Content-Range": `*/${rows.length}` } });
    }
    return Response.json([]);
  });
  const preview = (await fetchUserDataBundle(owner)).snapshot.trainingPlan;
  withCount = true;
  const backup = (await exportUserData(owner)).trainingPlan;
  assert.deepEqual(preview, backup);
  const exercises = backup.weeks.flatMap(week => week.days.flatMap(day => day.exercises));
  assert.equal(new Set(exercises.map(row => row.id)).size, 2240);
});

test("export rejects inconsistent pages without paginating ordinary log reads", async t => {
  const owner = randomUUID();
  const log = { id: "body", user_id: owner, date, created_at: createdAt, weight: 75, waist: 85 };
  let scenario = "normal";
  mockAccount(t, owner, ({ pathname, searchParams }) => {
    if (!pathname.endsWith("/body_metric_logs")) return Response.json([]);
    if (scenario === "normal") {
      assert.equal(searchParams.has("limit"), false);
      return Response.json([log]);
    }
    const second = Number(searchParams.get("offset")) > 0;
    if (second && scenario === "failure") return Response.json({ message: "unavailable" }, { status: 403 });
    if (second && scenario === "overlap") return Response.json([log]);
    const count = second && scenario === "changed" ? 1 : 2;
    return Response.json(second ? [] : [log], { headers: { "Content-Range": `*/${count}` } });
  });
  assert.equal((await fetchUserDataBundle(owner, { strict: true })).snapshot.bodyMetricLogs.length, 1);
  for (scenario of ["failure", "missing", "overlap", "changed"]) await assert.rejects(exportUserData(owner), scenario);
});
