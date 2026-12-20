"use client";

import { manualTrainingSchema, type PlanVersion, type TrainingDraft } from "@/lib/manual-training";
import { useUIStore } from "@/store/use-ui-store";

type Command = { action: "save"; plan: TrainingDraft } | { action: "activate"; target: PlanVersion };

export function planError(reason: "stale" | "invalid" | "unknown" | "refresh") {
  const messages = {
    stale: ["计划已变更，请刷新后核对当前版本。", "The plan changed. Refresh and check the current version."],
    invalid: ["请检查计划名称、训练日、组数、次数和 RPE。", "Check the plan name, days, sets, reps and RPE."],
    unknown: ["未收到保存结果。请重试或刷新核对计划列表。", "No confirmation received. Retry or refresh to check your plans."],
    refresh: ["已保存，暂时无法显示最新计划。请刷新核对。", "Saved. Refresh to check the latest plan."],
  };
  return Error(messages[reason][useUIStore.getState().language === "zh-CN" ? 0 : 1]);
}

// Preserve a lost-response retry key without retaining the user's plan in storage.
// After a reload the server's expected-version check also prevents a duplicate.
let lastAttempt: { fingerprint: string; requestKey: string } | undefined;
export async function commitManualTraining(owner: string, expected: PlanVersion | null, command: Command) {
  const input = manualTrainingSchema.safeParse({ ...command, expected, confirmed: true, requestKey: crypto.randomUUID() });
  if (!input.success) throw planError("invalid");
  const body = input.data;
  const bytes = new TextEncoder().encode(JSON.stringify({ ...body, requestKey: undefined, owner }));
  if (bytes.length > 256 * 1024) throw planError("invalid");
  const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).join("-");
  if (lastAttempt?.fingerprint === fingerprint) body.requestKey = lastAttempt.requestKey;
  lastAttempt = { fingerprint, requestKey: body.requestKey };
  const response = await fetch("/api/agent/manual-training", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Workout-Owner": owner },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (response?.status === 409) throw planError("stale");
  if (response?.status === 400) throw planError("invalid");
  if (response?.status === 401 || response?.status === 403) throw Error("AUTH_REQUIRED");
  const result = response?.ok ? await response.json().catch(() => null) : null;
  const receipt = result?.value;
  if (result?.ok !== true || receipt?.requestKey !== body.requestKey || receipt?.kind !== "training" ||
    typeof receipt?.planId !== "string" || !receipt.id ||
    (command.action === "activate" && command.target.id !== receipt.planId)) throw planError("unknown");
  return receipt.planId as string;
}
