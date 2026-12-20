import type { AppLocale, TrainingPlan } from "@liftcut/core/types";
import type { ProgressReport, ReportSection } from "./progress-report";

export type ReportDocument = Pick<ProgressReport, "title" | "period" | "stats"> & {
  sections: { id: ReportSection | "plan"; title: string; columns: string[]; rows: string[][]; note?: string }[];
};

// Keep future targets out of the progress report. Both views use exactly the
// same ordered plan rows, including exercise alternatives and day notes.
export function planDocument(plan: TrainingPlan, locale: AppLocale): ReportDocument {
  const en = locale === "en";
  const weeks = [...plan.weeks].sort((a, b) => a.weekNumber - b.weekNumber);
  const columns = en
    ? ["Exercise", "Sets", "Reps", "RPE", "Notes", "Alternatives"]
    : ["动作", "组数", "次数", "RPE", "备注", "替代动作"];
  const sections = weeks.flatMap(week =>
    [...week.days].sort((a, b) => a.dayNumber - b.dayNumber).map(day => ({
      id: "plan" as const,
      title: en ? `Week ${week.weekNumber} · Day ${day.dayNumber}   ${day.title}`
        : `第 ${week.weekNumber} 周 · 第 ${day.dayNumber} 天   ${day.title}`,
      note: day.notes,
      columns,
      rows: day.exercises.map(e => [
        e.name, String(e.sets), e.repRange, String(e.targetRpe), e.notes || "—", e.alternativeExercises?.join(" / ") || "—",
      ]),
    })),
  );
  return {
    title: plan.name,
    period: en ? "Training plan · Targets only" : "训练计划 · 以下均为目标值",
    stats: [
      { label: en ? "Weeks" : "计划周数", value: String(weeks.length) },
      { label: en ? "Training days" : "计划训练天数", value: String(sections.length) },
    ],
    sections,
  };
}
