import { z } from "zod";
import { contextSchema, nutritionPlanSchema, planSchema } from "@liftcut/core/agent-contracts";
import { requireApiUser } from "@/app/api/ai/_lib";
import { workoutOwnerMismatch } from "@/lib/workout-owner";
import { agentPool } from "@/services/agent/database";
import { AgentStore } from "@/services/agent/store";
import { boundedJson, errorResponse, outcomeResponse, sameOrigin } from "@/services/agent/http";

export const runtime = "nodejs";

const common = {
  requestKey: z.uuid(), context: contextSchema,
  timezone: z.string().min(1).max(80).refine(timeZone => {
    try { new Intl.DateTimeFormat("en", { timeZone }); return true; } catch { return false; }
  }),
};
const preview = z.discriminatedUnion("kind", [
  z.strictObject({ ...common, kind: z.literal("training"), plan: planSchema }),
  z.strictObject({ ...common, kind: z.literal("nutrition"), plan: nutritionPlanSchema }),
]);

// Edited drafts and historical generations use the very same immutable review as chat.
// This endpoint can neither issue an approval nor write any active plan.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ ok: false, error: "ORIGIN_REJECTED" }, { status: 403 });
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const owner = auth.user.id;
    if (!request.headers.has("X-Workout-Owner")) return Response.json({ ok: false, error: "OWNER_REQUIRED" }, { status: 400 });
    const mismatch = workoutOwnerMismatch(request, owner);
    if (mismatch) return mismatch;
    const body = preview.parse(await boundedJson(request));
    const store = new AgentStore(agentPool());
    const snapshot = await store.planContext(owner, body.kind, undefined, body.timezone);
    return outcomeResponse(await store.prepare(owner, body.requestKey, snapshot, body.context, body.plan,
      { type: "edited_plan_preview", data: { kind: body.kind } }));
  } catch (error) { return errorResponse(error); }
}
