"use client";

import type { StateCreator } from "zustand";
import type { TrackerState } from "../use-tracker-store";
import type { TrainingPlan } from "@liftcut/core/types";
import { createEmptyTrainingPlan } from "@/lib/demo-data";
import {
  GUEST_USER_ID,
  isGuestMode,
  listFromPlan,
  normalizeSnapshotForUser,
  nowIso,
} from "../utils";
import { deleteTrainingPlan as removeTrainingPlan } from "@/services/data-repository";
import { commitManualTraining, planError } from "@/services/manual-training";
import { planVersion, trainingDraft } from "@/lib/manual-training";
import { ownerLifecycle } from "@/lib/owner-lifecycle";
import { useUIStore } from "@/store/use-ui-store";

export type PlanSlice = Pick<
  TrackerState,
  | "trainingPlan"
  | "trainingPlanList"
  | "selectedWeek"
  | "selectedDay"
  | "setTrainingPlan"
  | "setActivePlan"
  | "deleteTrainingPlan"
  | "setSelectedWeek"
  | "setSelectedDay"
>;

function checkOwner(get: () => TrackerState, owner: string) {
  if (get().userId !== owner || get().authMode !== "authenticated") throw Error("AUTH_REQUIRED");
  ownerLifecycle.assertActive(owner);
}

async function reloadPlans(get: () => TrackerState, owner: string, activeId?: string) {
  checkOwner(get, owner);
  await get().initializeForUser(owner);
  checkOwner(get, owner);
  if (get().error || (activeId && !get().trainingPlanList.some(p => p.isActive && p.id === activeId))) throw planError("refresh");
}

export const createPlanSlice: StateCreator<TrackerState, [], [], PlanSlice> = (set, get) => ({
  trainingPlan: undefined as unknown as TrackerState["trainingPlan"],
  trainingPlanList: [],
  selectedWeek: 1,
  selectedDay: 1,
  setSelectedWeek: (weekNumber) => set({ selectedWeek: weekNumber }),
  setSelectedDay: (dayNumber) => set({ selectedDay: dayNumber }),
  setTrainingPlan: async (plan, baseline) => {
    if (isGuestMode(get())) {
      const payload: TrainingPlan = {
        ...plan,
        userId: GUEST_USER_ID,
        notes: plan.notes || "",
        isActive: true,
        updatedAt: nowIso(),
        createdAt: plan.createdAt || nowIso(),
      };

      const firstWeek = payload.weeks[0];
      const firstDay = firstWeek?.days[0];
      set((state) => {
        const nextSnapshot = state.guestSnapshot
          ? {
              ...state.guestSnapshot,
              trainingPlan: payload,
            }
          : normalizeSnapshotForUser(
              {
                settings: state.settings,
                trainingPlan: payload,
                workoutLogs: state.workoutLogs,
                foodLogs: state.foodLogs,
                bodyMetricLogs: state.bodyMetricLogs,
                quickFoods: state.quickFoods,
              },
              GUEST_USER_ID,
            );
        return {
          trainingPlan: payload,
          trainingPlanList: listFromPlan(payload),
          selectedWeek: firstWeek?.weekNumber ?? 1,
          selectedDay: firstDay?.dayNumber ?? 1,
          guestSnapshot: nextSnapshot,
          guestDataDirty: true,
        };
      });
      return;
    }

    const owner = await get().ensureUserId();
    checkOwner(get, owner);
    if (plan.userId !== owner) throw Error("AUTH_REQUIRED");
    const expected = baseline === undefined ? planVersion(get().trainingPlanList.find(p => p.isActive)) : baseline;
    const planId = await commitManualTraining(owner, expected, { action: "save", plan: trainingDraft(plan) });
    await reloadPlans(get, owner, planId);
  },
  setActivePlan: async (planId) => {
    if (isGuestMode(get())) {
      const currentPlan = get().trainingPlan;
      if (currentPlan.id !== planId) {
        throw new Error("Guest mode currently supports a single active training plan.");
      }

      set((state) => ({
        trainingPlanList: state.trainingPlanList.map((item) => ({
          ...item,
          isActive: item.id === planId,
        })),
      }));
      return;
    }

    const owner = await get().ensureUserId();
    checkOwner(get, owner);
    const list = get().trainingPlanList;
    const target = planVersion(list.find(p => p.id === planId));
    if (!target) throw planError("stale");
    const expected = planVersion(list.find(p => p.isActive));
    if (expected?.id === planId) return;
    await commitManualTraining(owner, expected, { action: "activate", target });
    await reloadPlans(get, owner, planId);
  },
  deleteTrainingPlan: async (planId) => {
    if (isGuestMode(get())) {
      const currentPlan = get().trainingPlan;
      if (currentPlan.id !== planId) {
        throw new Error("Training plan not found or already deleted.");
      }

      const emptyPlan = createEmptyTrainingPlan(GUEST_USER_ID, useUIStore.getState().language);
      set((state) => {
        const nextSnapshot = state.guestSnapshot
          ? {
              ...state.guestSnapshot,
              trainingPlan: emptyPlan,
            }
          : normalizeSnapshotForUser(
              {
                settings: state.settings,
                trainingPlan: emptyPlan,
                workoutLogs: state.workoutLogs,
                foodLogs: state.foodLogs,
                bodyMetricLogs: state.bodyMetricLogs,
                quickFoods: state.quickFoods,
              },
              GUEST_USER_ID,
            );

        return {
          trainingPlan: emptyPlan,
          trainingPlanList: [],
          selectedWeek: 1,
          selectedDay: 1,
          guestSnapshot: nextSnapshot,
          guestDataDirty: true,
        };
      });
      return;
    }

    const owner = await get().ensureUserId();
    checkOwner(get, owner);
    const list = get().trainingPlanList;
    let target = list.find(p => p.id === planId);
    if (!target) throw planError("stale");
    const replacement = list.find(p => p.id !== planId);
    if (target.isActive && replacement) {
      await get().setActivePlan(replacement.id);
      checkOwner(get, owner);
      target = get().trainingPlanList.find(p => p.id === planId && !p.isActive);
      if (!target) throw planError("stale");
    }
    if (!await removeTrainingPlan(owner, target)) throw planError("stale");
    await reloadPlans(get, owner);
  },
});
