import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import type { ReportDocument } from "../src/lib/report-document";
import { createReportPdf } from "../src/services/report-export";

const plan: ReportDocument = {
  title: "训练计划",
  period: "Training plan",
  stats: [{ label: "Days", value: "1" }],
  sections: [{
    id: "plan", title: "Day 1", note: "Note.\n".repeat(65),
    columns: ["Exercise", "Sets", "Reps", "RPE", "Notes", "Alternatives"],
    rows: [["深蹲", "3", "8", "7", "Long.\n".repeat(65), "—"]],
  }],
};

test("multiline plan notes flow across pages without an oversized repeating header", async t => {
  t.mock.method(globalThis, "fetch", async (path: string) => {
    assert.equal(path, "/fonts/LiftCutReport-Regular.ttf");
    return new Response(new Uint8Array(await readFile("public" + path)));
  });
  const pdf = await createReportPdf(plan, "zh-CN", "2026-12-20");
  assert.ok(pdf.getNumberOfPages() >= 3 && pdf.getNumberOfPages() <= 5);
  assert.equal(pdf.output().slice(0, 5), "%PDF-");
});

test("PDF generation refuses to silently omit unsupported characters", async () => {
  await assert.rejects(createReportPdf({ ...plan, title: "Plan 🏋" }, "en", "2026-12-20"), /UNSUPPORTED_GLYPH/);
});
