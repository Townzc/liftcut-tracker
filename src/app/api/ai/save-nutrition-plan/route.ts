// Old cached clients must not report a preview as a committed plan.
export function POST() {
  return Response.json({
    ok: false, error: "PLAN_REVIEW_REQUIRED",
    message: "Refresh the page and review the plan before applying it.",
  }, { status: 410, headers: { "Cache-Control": "no-store" } });
}
