"use client";

import { useRef, useState } from "react";
import type { AnyPlan, Context, PlanKind, RunView } from "@liftcut/core/agent-contracts";
import { CoachPlans } from "@/components/agent/coach-plans";
import { Button } from "@/components/ui/button";
import { ownerLifecycle } from "@/lib/owner-lifecycle";

type Props = {
  owner: string; kind: PlanKind; en: boolean; disabled: boolean;
  plan: AnyPlan; context: Context;
};
const noop = () => {};

/** A draft can only open a review. A separate click on that exact preview can apply it. */
export function PlanDraftReview({ owner, kind, en, disabled, plan, context }: Props) {
  const [preview, setPreview] = useState<{ body: string; run: RunView } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const attempt = useRef<{ body: string; requestKey: string } | null>(null), flight = useRef(false);
  const body = JSON.stringify({ owner, kind, plan, context });
  const run = preview?.body === body ? preview.run : null;

  async function review() {
    if (disabled || flight.current || !ownerLifecycle.active(owner)) return;
    flight.current = true;
    setBusy(true); setError("");
    try {
      if (attempt.current?.body !== body) attempt.current = { body, requestKey: crypto.randomUUID() };
      const response = await fetch("/api/agent/runs/preview", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Workout-Owner": owner },
        body: JSON.stringify({ requestKey: attempt.current.requestKey, kind, plan, context,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (!response.ok || !result.ok || result.value?.kind !== kind || !result.value?.proposal) {
        if (result.error === "KEY_CONFLICT") attempt.current = null;
        throw Error(result.error ?? "UNAVAILABLE");
      }
      if (ownerLifecycle.active(owner)) setPreview({ body, run: result.value });
    } catch (e) {
      if (!ownerLifecycle.active(owner)) return;
      const code = e instanceof Error ? e.message : "";
      setError(code === "CONSTRAINT_VIOLATION"
        ? (en ? "Check the number of days and session length against your limits." : "请检查训练天数和单次时长是否超出本次限制。")
        : code === "INVALID_REQUEST"
          ? (en ? "Check the draft for invalid or duplicate days and meals." : "请检查草稿是否有无效内容、重复的天数或餐次。")
          : (en ? "Review unavailable. Your current plan has not changed. Retry later." : "暂时无法生成预览，当前计划未修改。请稍后重试。"));
    } finally { flight.current = false; setBusy(false); }
  }

  if (run) return <CoachPlans key={run.id} owner={owner} en={en} fresh={run} standalone locked={disabled}
    showHistory={false} onBusy={noop} onSelect={noop} onUpdate={value => {
      if (["stale", "declined", "revoked", "budget_exhausted"].includes(value.status)) {
        attempt.current = null;
        setPreview(null);
        setError(value.status === "declined" ? "" : en ? "This preview expired. Review the draft again." : "预览已失效，请重新核对这份草稿。");
      }
    }} />;
  return <div className="space-y-2">
    <Button onClick={() => void review()} disabled={busy || disabled}>
      {busy ? (en ? "Preparing preview…" : "正在准备预览…")
        : kind === "training" ? (en ? "Review training plan" : "核对训练计划") : (en ? "Review meal plan" : "核对饮食计划")}
    </Button>
    {error && <p role="alert" className="text-sm">{error}</p>}
  </div>;
}
