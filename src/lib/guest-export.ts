import type { AppDataSnapshot } from "@liftcut/core/types";
import type { PersonalRecord } from "@/lib/personal-records";
import { GUEST_USER_ID } from "@/lib/guest-mode";
import { guestRecords } from "@/lib/guest-records";
import { guestFactMirrors } from "@/services/guest-fact-migration";

/** Read the same snapshot for preview and backup. Never stage an import or create a workspace. */
export function exportGuestData(snapshot: AppDataSnapshot): AppDataSnapshot & { personalRecords: PersonalRecord[] } {
  if (snapshot.settings.userId !== GUEST_USER_ID || snapshot.trainingPlan.userId !== GUEST_USER_ID ||
      [snapshot.bodyMetricLogs, snapshot.foodLogs, snapshot.workoutLogs].some(rows =>
        rows.some(row => row.userId !== GUEST_USER_ID))) {
    throw new Error("Guest data is not ready");
  }

  // Legacy rows may have been mirrored for Agent lookup. Only an explicit ID
  // link is a duplicate. Two independently recorded identical meals both count.
  const records = guestRecords();
  const mirrors = guestFactMirrors();
  const mirroredIds = new Set(mirrors.values());
  const voided = new Set(records.filter(record => record.undo).map(record => record.id));
  const keepLegacy = (key: string) => {
    const id = mirrors.get(key);
    return !id || !voided.has(id);
  };

  return {
    ...snapshot,
    bodyMetricLogs: snapshot.bodyMetricLogs.filter(row => keepLegacy(`body:${row.id}`)),
    foodLogs: snapshot.foodLogs.filter(row => keepLegacy(`food:${row.id}`)),
    workoutLogs: snapshot.workoutLogs.flatMap(log => {
      const exercises = log.exercises.filter(row => keepLegacy(`exercise:${log.id}:${row.id}`));
      if (exercises.length === log.exercises.length) return [log];
      return exercises.length ? [{ ...log, exercises }] : [];
    }),
    // Active mirrors follow the current legacy row, including edits/deletions.
    // Retain the original entry with its compensating event for the JSON backup.
    personalRecords: records.filter(record => record.undo || !mirroredIds.has(record.id)),
  };
}
