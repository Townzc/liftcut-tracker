import type { CoachProposal } from "@liftcut/core/coach-contract";
import { operationBody, operationId, type OutboxState } from "@liftcut/core/workout-outbox";
import { storedSet, workoutCanonical } from "@liftcut/core/workout-context";

export type ReviewProposal = Extract<CoachProposal, { kind: "workoutReview" }>;
/** Only a queue entry or exact server-confirmed rows determine this label. */
export function reviewWriteState(p: ReviewProposal | Extract<CoachProposal, { kind: "workout" }>, state: OutboxState | null) {
  if (!state || state.owner !== p.session.userId) return "unknown";
  const item = state.items.find(i => i.id === operationId(p.operation));
  if (item) return item.status === "conflict" || item.status === "auth" ? "failed" : "pending";
  const session = state.confirmed?.session;
  if (p.kind === "workout") {
    if (!session || session.id !== p.session.id) return "unknown";
    const op = operationBody(p.operation);
    if (p.operation.action === "end")
      return "revision" in op && op.id === session.id && session.status === "ended" && session.revision === op.revision ? "saved" : "unknown";
    const receipt = state.confirmed?.receipts?.find(r => r.id === op.id && r.sessionId === session.id);
    return receipt && !receipt.undo && receipt.changes.length > 0 && receipt.changes.every(({ after }) =>
      session.sets.some(s => workoutCanonical(storedSet(s)) === workoutCanonical(after))) ? "saved" : "unknown";
  }
  return session?.id === p.review.sessionId && p.review.requests.every(r => session.sets.some(s =>
    workoutCanonical(storedSet(s)) === workoutCanonical(r))) ? "saved" : "unknown";
}
