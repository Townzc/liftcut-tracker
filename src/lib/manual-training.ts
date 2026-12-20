import { z } from "zod";
import type { TrainingPlan, TrainingPlanSummary } from "@liftcut/core/types";

// Only user-editable fields cross this boundary. A blank day is valid in the
// manual editor. The model's stricter prescription contract stays separate.
const text = (max: number) => z.string().trim().min(1).max(max);
const exercise = z.strictObject({
  name: text(240), sets: z.int().min(1).max(20), repRange: text(240),
  targetRpe: z.number().min(1).max(10), notes: z.string().max(4000),
  alternativeExercises: z.array(z.string().max(240)).max(40),
});
const day = z.strictObject({
  dayNumber: z.int().min(1).max(7), title: text(240), notes: z.string().max(4000),
  exercises: z.array(exercise).max(100),
});
const week = z.strictObject({
  weekNumber: z.int().min(1).max(52),
  days: z.array(day).min(1).max(7).refine(days => new Set(days.map(d => d.dayNumber)).size === days.length),
});
const plan = z.strictObject({
  name: text(240), notes: z.string().max(16000),
  weeks: z.array(week).min(1).max(52).refine(weeks => new Set(weeks.map(w => w.weekNumber)).size === weeks.length),
});
const version = z.strictObject({ id: z.string().min(1).max(512), updatedAt: z.iso.datetime({ offset: true }) });
const common = { requestKey: z.uuid(), confirmed: z.literal(true), expected: version.nullable() };
export const manualTrainingSchema = z.discriminatedUnion("action", [
  z.strictObject({ ...common, action: z.literal("save"), plan }),
  z.strictObject({ ...common, action: z.literal("activate"), target: version }),
]);
export type ManualTraining = z.infer<typeof manualTrainingSchema>;
export type TrainingDraft = z.infer<typeof plan>;
export type PlanVersion = z.infer<typeof version>;

export function planVersion(row?: TrainingPlanSummary): PlanVersion | null {
  return row ? { id: row.id, updatedAt: row.updatedAt } : null;
}

export function trainingDraft(input: TrainingPlan): TrainingDraft {
  return {
    name: input.name, notes: input.notes || "",
    weeks: input.weeks.map(({ weekNumber, days }) => ({
      weekNumber,
      days: days.map(({ dayNumber, title, notes, exercises }) => ({
        dayNumber, title, notes: notes || "",
        exercises: exercises.map(({ name, sets, repRange, targetRpe, notes, alternativeExercises }) => ({
          name, sets, repRange, targetRpe, notes: notes || "", alternativeExercises: alternativeExercises ?? [],
        })),
      })),
    })),
  };
}
