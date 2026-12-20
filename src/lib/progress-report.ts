import { exerciseLabel } from "@liftcut/core/exercise-display";
import type { PersonalRecord } from "@liftcut/core/personal-records";
import type { AppDataSnapshot, AppLocale, ExerciseLog, MealType } from "@liftcut/core/types";

export type ReportSection = "training" | "food" | "body";
export type ReportOptions = { from: string; to: string; sections: ReportSection[] };
export type ProgressReport = {
  title: string;
  period: string;
  stats: { label: string; value: string }[];
  sections: { id: ReportSection; title: string; columns: string[]; rows: string[][] }[];
};

const missing = "—";
function quantity(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return missing;
  const rounded = Number(value.toFixed(2));
  return String(rounded === 0 ? value : rounded);
}

/** Only display cells leave this projection. The preview and PDF share the same rows. */
export function buildProgressReport(
  data: AppDataSnapshot & { personalRecords: PersonalRecord[] },
  { from, to, sections }: ReportOptions,
  locale: AppLocale,
): ProgressReport {
  const en = locale === "en";
  const period = from && to ? (from === to ? from : `${from} – ${to}`)
    : from ? (en ? `From ${from}` : `自 ${from} 起`)
    : to ? (en ? `Through ${to}` : `截至 ${to}`)
    : (en ? "All dates" : "全部日期");
  const report: ProgressReport = { title: en ? "Fitness report" : "健身报告", period, stats: [], sections: [] };
  const selected = new Set(sections);
  const inRange = (date: string) => (!from || date >= from) && (!to || date <= to);
  type Row = { date: string; at: number; cells: string[] };
  const rows: Record<ReportSection, Row[]> = { training: [], food: [], body: [] };
  const add = (section: ReportSection, date: string, createdAt: string, ...cells: string[]) => {
    rows[section].push({ date, at: Date.parse(createdAt), cells: [date, ...cells] });
  };
  const training = (date: string, at: string, name: string, weight: number | null, sets: number | null | undefined,
    reps: number | null, rpe: number | null, setIndex?: number, hand?: ExerciseLog["perHandLoad"]) => {
    const ordinal = setIndex ? (en ? ` · Set ${setIndex}` : ` · 第${setIndex}组`) : "";
    const load = hand ? `${quantity(hand.value)} ${hand.unit}${en ? "/hand" : "/手"}`
      : weight == null ? missing : `${quantity(weight)} kg`;
    add("training", date, at, (exerciseLabel(name, locale) || missing) + ordinal, load,
      `${quantity(sets)} × ${quantity(reps)}`, quantity(rpe === 0 ? null : rpe));
  };
  const meals: Record<MealType, string> = en
    ? { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" }
    : { breakfast: "早餐", lunch: "午餐", dinner: "晚餐", snack: "加餐" };
  const food = (date: string, at: string, meal: MealType, name: string, kcal: number | null, protein: number | null) =>
    add("food", date, at, meals[meal] ?? missing, name || missing, quantity(kcal), quantity(protein));
  const body = (date: string, at: string, weight: number | null, waist: number | null) => {
    // The legacy body form used zero for an empty measurement.
    const kg = weight != null && weight > 0 ? quantity(weight) : missing;
    const cm = waist != null && waist > 0 ? quantity(waist) : missing;
    if (kg !== missing || cm !== missing) add("body", date, at, kg, cm);
  };

  if (selected.has("training")) {
    for (const log of data.workoutLogs) {
      if (!inRange(log.date)) continue;
      for (const e of log.exercises) {
        if (e.completed) training(log.date, log.createdAt, e.name, e.actualWeight, e.recordedSets, e.actualReps, e.actualRpe, e.setIndex, e.perHandLoad);
      }
    }
  }
  if (selected.has("food")) {
    for (const f of data.foodLogs) if (inRange(f.date)) food(f.date, f.createdAt, f.mealType, f.foodName, f.calories, f.protein);
  }
  if (selected.has("body")) {
    for (const b of data.bodyMetricLogs) if (inRange(b.date)) body(b.date, b.createdAt, b.weight, b.waist);
  }
  for (const { entry, createdAt, undo } of data.personalRecords) {
    if (undo || !inRange(entry.date)) continue;
    if (entry.kind === "exercise" && selected.has("training")) {
      training(entry.date, createdAt, entry.exerciseName, entry.weightKg, entry.sets, entry.reps, entry.rpe);
    } else if (entry.kind === "food" && selected.has("food")) {
      food(entry.date, createdAt, entry.mealType, entry.foodName, entry.calories, entry.protein);
    } else if (entry.kind === "body" && selected.has("body")) {
      body(entry.date, createdAt, entry.weightKg, entry.waistCm);
    }
  }

  const headings = en ? {
    training: ["Training", "Date", "Exercise", "Load", "Sets × reps", "RPE"],
    food: ["Food", "Date", "Meal", "Food", "Energy (kcal)", "Protein (g)"],
    body: ["Body measurements", "Date", "Weight (kg)", "Waist (cm)"],
  } : {
    training: ["训练记录", "日期", "动作", "重量", "组 × 次", "RPE"],
    food: ["饮食记录", "日期", "餐次", "食物", "热量 (kcal)", "蛋白质 (g)"],
    body: ["身体记录", "日期", "体重 (kg)", "腰围 (cm)"],
  };
  for (const id of selected) {
    const [title, ...columns] = headings[id];
    const sorted = rows[id].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
    report.sections.push({ id, title, columns, rows: sorted.map(r => r.cells) });
    if (!sorted.length) continue;
    if (id === "training") {
      report.stats.push({ label: en ? "Training days" : "训练天数", value: String(new Set(sorted.map(r => r.date)).size) });
    } else if (id === "food") {
      report.stats.push({ label: en ? "Food entries" : "饮食条数", value: String(sorted.length) });
    } else {
      const latest = sorted.find(r => r.cells[1] !== missing);
      report.stats.push(latest
        ? { label: en ? "Latest weight" : "最近体重", value: `${latest.cells[1]} kg` }
        : { label: en ? "Latest waist" : "最近腰围", value: `${sorted[0].cells[2]} cm` });
    }
  }
  return report;
}
