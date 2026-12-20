import { requireApiUser } from "@/app/api/ai/_lib";
import { workoutOwnerMismatch } from "@/lib/workout-owner";
import { agentPool } from "@/services/agent/database";
import { AgentStore } from "@/services/agent/store";
import { boundedJson, errorResponse, outcomeResponse, sameOrigin } from "@/services/agent/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ ok: false, error: "ORIGIN_REJECTED" }, { status: 403 });
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const owner = auth.user.id;
    if (!request.headers.has("X-Workout-Owner")) return Response.json({ ok: false, error: "OWNER_REQUIRED" }, { status: 400 });
    const mismatch = workoutOwnerMismatch(request, owner);
    if (mismatch) return mismatch;
    const store = new AgentStore(agentPool());
    return outcomeResponse(await store.commitManual(owner, await boundedJson(request)));
  } catch (error) { return errorResponse(error); }
}
