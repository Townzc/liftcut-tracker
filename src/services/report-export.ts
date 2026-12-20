import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { AppLocale } from "@liftcut/core/types";
import type { ReportDocument } from "@/lib/report-document";

type Section = ReportDocument["sections"][number];

// Static first-party assets only. Never send record text to a font or PDF service.
async function loadFont(pdf: jsPDF, file: string, family: string) {
  const response = await fetch("/fonts/" + file, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error("FONT_LOAD_FAILED");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const parts = [];
  for (let i = 0; i < bytes.length; i += 32768) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
  }
  pdf.addFileToVFS(file, btoa(parts.join("")));
  pdf.addFont(file, family, "normal");
  pdf.setFont(family, "normal");
  const metadata = pdf.getFont().metadata as { characterToGlyph?: (code: number) => number };
  if (!metadata.characterToGlyph) throw Error("FONT_INVALID");
  return (char: string) => !!metadata.characterToGlyph!(char.codePointAt(0)!);
}

const widths = {
  training: [20, 33, 17, 18, 12],
  food: [19, 16, 30, 19, 16],
  body: [34, 33, 33],
  plan: [24, 9, 12, 10, 24, 21],
};

export async function createReportPdf(report: ReportDocument, locale: AppLocale, date: string) {
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true, putOnlyUsedFonts: true });
  const en = locale === "en";
  const margin = 36, width = pdf.internal.pageSize.getWidth() - margin * 2;
  const height = pdf.internal.pageSize.getHeight();
  const required = new Set<string>();
  for (const char of JSON.stringify(report)) {
    if (char.codePointAt(0)! > 0xffff) throw Error("UNSUPPORTED_GLYPH");
    if (char.charCodeAt(0) > 127) required.add(char);
  }
  let font = "LiftCutReport";
  let covers = await loadFont(pdf, "LiftCutReport-Regular.ttf", font);
  // Uncommon characters in a user-supplied name may need the original CJK font.
  const missing = () => [...required].some(c => !covers(c));
  if (missing()) {
    font = "NotoCJK";
    covers = await loadFont(pdf, "NotoSansCJKsc-VF.ttf", font);
    if (missing()) throw Error("UNSUPPORTED_GLYPH");
  }

  pdf.setProperties({ title: report.title, creator: "LiftCut" });
  let y = 82;
  const startPage = () => { pdf.addPage(); y = 68; };
  const writeLines = (lines: string[], step: number) => {
    for (const line of lines) {
      if (y > height - 55) startPage();
      pdf.text(line, margin, y);
      y += step;
    }
  };
  pdf.setTextColor(23).setFontSize(24);
  writeLines(pdf.splitTextToSize(report.title, width), 28);
  y -= 5;
  if (y > height - 55 - (report.stats.length ? 84 : 0)) startPage();
  pdf.setTextColor(85).setFontSize(11);
  pdf.text(report.period, margin, y);
  y += 19;
  if (report.stats.length) {
    pdf.setFillColor(244, 246, 245).roundedRect(margin, y, width, 65, 7, 7, "F");
    const col = width / report.stats.length;
    report.stats.forEach(({ label, value }, i) => {
      const x = margin + col * i;
      if (i) pdf.setDrawColor(214).line(x, y + 14, x, y + 51);
      pdf.setTextColor(87).setFontSize(10).text(label, x + 15, y + 22);
      pdf.setTextColor(25).setFontSize(18).text(value, x + 15, y + 47);
    });
    y += 78;
  }
  const table = (section: Section) => {
    const { columns, rows, title, note } = section;
    const span = columns.length;
    const intro = note ? title + "\n" + note : title;
    // A repeated header taller than a page would leave no room for any row.
    // Flow long notes once, outside the table, and keep repeating column units.
    pdf.setFont(font, "normal").setTextColor(23).setFontSize(12);
    const lines: string[] = pdf.splitTextToSize(intro, width - 2);
    const longIntro = lines.length > 3;
    if (longIntro) {
      y += 15;
      if (y > height - 110) startPage();
      writeLines(lines, 16);
    }
    autoTable(pdf, {
      startY: y, margin: { top: 54, left: margin, right: margin, bottom: 50 },
      theme: "plain", pageBreak: section.id === "plan" && !longIntro ? "avoid" : "auto", rowPageBreak: "avoid", showHead: "everyPage",
      head: longIntro ? [columns] : [[{ content: intro, colSpan: span, styles: {
        fontSize: 12, fillColor: 255, textColor: 23, cellPadding: { top: 9, bottom: 9, left: 0, right: 0 },
      } }], columns],
      body: rows.length ? rows : [[{ content: en ? "No exercises" : "暂无动作", colSpan: span }]],
      styles: { font, fontStyle: "normal", fontSize: 10.5, cellPadding: 7, textColor: 30, valign: "middle",
        overflow: "linebreak", lineColor: 228, lineWidth: { bottom: 0.5 } },
      headStyles: { fontStyle: "normal", fontSize: 9.5, textColor: 255, fillColor: 39 },
      columnStyles: Object.fromEntries(widths[section.id].map((percent, index) =>
        [index, { cellWidth: width * percent / 100 }])),
    });
    y = (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  };
  for (const section of report.sections) if (section.rows.length || section.id === "plan") table(section);

  const count = pdf.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "bold").setTextColor(23).setFontSize(14).text("liftcut.", margin, 33);
    pdf.setFont(font, "normal").setTextColor(88).setFontSize(9);
    pdf.text((en ? "Exported  " : "导出日期  ") + date, margin + width, 32, { align: "right" });
    pdf.setDrawColor(205).setLineWidth(0.6);
    pdf.line(margin, 43, margin + width, 43);
    pdf.line(margin, height - 40, margin + width, height - 40);
    pdf.text(en ? "—  Not recorded" : "—  表示未记录", margin, height - 23);
    pdf.text(`${page} / ${count}`, margin + width, height - 23, { align: "right" });
  }
  return pdf;
}
