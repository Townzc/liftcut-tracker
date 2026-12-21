"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { subDays } from "date-fns";
import { ChevronDown, Eye, FileJson, LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ReportPreview } from "@/components/shared/report-preview";
import { todayString, toDateString } from "@/lib/date";
import { exportGuestData } from "@/lib/guest-export";
import { GUEST_USER_ID } from "@/lib/guest-mode";
import { downloadJson } from "@/lib/import-export";
import { ownerLifecycle } from "@/lib/owner-lifecycle";
import { buildProgressReport, type ReportSection } from "@/lib/progress-report";
import { planDocument } from "@/lib/report-document";
import { exportUserData } from "@/services/data-repository";
import { useTrackerStore } from "@/store/use-tracker-store";

type Snapshot = Awaited<ReturnType<typeof exportUserData>>;
const sections: ReportSection[] = ["training", "food", "body"];

function ProgressPreview({ data, owner, onClose }: { data: Snapshot; owner: string; onClose: () => void }) {
  const locale = useLocale() === "en" ? "en" : "zh-CN";
  const en = locale === "en";
  const [selected, setSelected] = useState(sections);
  const [range, setRange] = useState("all");
  const [dates, setDates] = useState({ from: "", to: "" });
  const [today] = useState(() => new Date());
  const { from, to } = range === "custom" ? dates : range === "all" ? { from: "", to: "" }
    : { from: toDateString(subDays(today, Number(range) - 1)), to: toDateString(today) };
  const report = useMemo(() => buildProgressReport(data, { from, to, sections: selected }, locale), [data, from, to, selected, locale]);
  const labels = en ? { training: "Training", food: "Food", body: "Measurements" }
    : { training: "训练", food: "饮食", body: "身体测量" };
  const problem = !selected.length ? (en ? "Select at least one section." : "请至少选择一个栏目。")
    : range === "custom" && (!from || !to) ? (en ? "Choose a start and end date." : "请选择开始和结束日期。")
    : from > to ? (en ? "The end date must be on or after the start date." : "结束日期不能早于开始日期。")
    : !report.sections.some(s => s.rows.length) ? (en ? "No saved records match. Try other dates or sections." : "所选范围内还没有记录。可以更换日期或栏目。")
    : undefined;
  return (
    <ReportPreview kind="report" report={report} problem={problem} owner={owner} onClose={onClose}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <label className="flex items-center gap-3">
          {en ? "Dates" : "日期范围"}
          <select className="h-11 rounded-lg border bg-background px-2 text-base text-foreground sm:text-sm" value={range} onChange={e => setRange(e.target.value)}>
            <option value="all">{en ? "All dates" : "全部日期"}</option>
            <option value="7">{en ? "Last 7 days" : "最近 7 天"}</option>
            <option value="30">{en ? "Last 30 days" : "最近 30 天"}</option>
            <option value="custom">{en ? "Custom" : "自定义"}</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-x-4">
          {sections.map(id => (
            <label key={id} className="flex min-h-10 cursor-pointer items-center gap-1.5">
              <input type="checkbox" className="size-4 accent-foreground" checked={selected.includes(id)}
                onChange={() => setSelected(current => sections.filter(key => key === id ? !current.includes(key) : current.includes(key)))} />
              {labels[id]}
            </label>
          ))}
        </div>
      </div>
      {range === "custom" && <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2">
        {(["from", "to"] as const).map(key => (
          <label key={key} className="min-w-0 text-xs">
            {key === "from" ? (en ? "Start date" : "开始日期") : (en ? "End date" : "结束日期")}
            <input type="date" className="mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-2 text-base text-foreground sm:text-sm" value={dates[key]}
              onChange={e => setDates({ ...dates, [key]: e.target.value })} />
          </label>
        ))}
      </div>}
    </ReportPreview>
  );
}

export function DataExport({ owner, disabled, children, onCollapse }: {
  owner: string | null; disabled: boolean; children?: ReactNode; onCollapse: () => void;
}) {
  const en = useLocale() === "en", t = useTranslations("settings");
  const [preview, setPreview] = useState<Snapshot | null>(null);
  const [plan, setPlan] = useState<ReturnType<typeof planDocument> | null>(null);
  const [busy, setBusy] = useState<"report" | "backup" | "plan" | null>(null);
  const [error, setError] = useState(false);
  const active = useRef(true);
  const flight = useRef(false);
  const close = useCallback(() => { setPreview(null); setPlan(null); }, []);
  const account = owner ?? GUEST_USER_ID;
  const currentPlan = useTrackerStore(state => state.trainingPlan);
  const blocked = disabled || busy !== null;
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function read(kind: "report" | "backup" | "plan") {
    if (flight.current) return;
    flight.current = true;
    setBusy(kind);
    setError(false);
    try {
      const state = useTrackerStore.getState();
      const mode = owner ? "authenticated" : "guest";
      if (state.authMode !== mode || state.userId !== account) throw Error("ACCOUNT_CHANGED");
      if (kind === "plan") {
        if (owner) ownerLifecycle.assertActive(owner);
        if (state.trainingPlan.userId !== account) throw Error("ACCOUNT_CHANGED");
        setPlan(planDocument(state.trainingPlan, en ? "en" : "zh-CN"));
        return;
      }
      const data = owner ? await ownerLifecycle.run(owner, () => exportUserData(owner)) : exportGuestData(state.getSnapshot());
      const current = useTrackerStore.getState();
      if (!active.current || current.userId !== account || current.authMode !== mode) return;
      if (owner) ownerLifecycle.assertActive(owner);
      if (kind === "report") setPreview(data);
      else downloadJson(`liftcut-${owner ? "" : "guest-"}backup-${todayString()}.json`, data);
    } catch {
      if (active.current) setError(true);
    } finally {
      flight.current = false;
      if (active.current) setBusy(null);
    }
  }

  return (
    <section className="space-y-5">
      <div className="space-y-4 rounded-2xl bg-muted/50 p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-medium">{en ? "Fitness report" : "健身报告"}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("planAndExportDesc")}</p>
          {owner && <p className="text-sm leading-6 text-muted-foreground">
            {en ? "Only synced records are included." : "仅包含已同步的记录。"}
          </p>}
        </div>
        <Button className="h-11 w-full rounded-full" onClick={() => read("report")} disabled={blocked}>
          {busy === "report" ? <LoaderCircle className="animate-spin" /> : <Eye />}
          {busy === "report" ? (en ? "Loading records…" : "正在读取记录…") : (en ? "Preview report" : "预览报告")}
        </Button>
      </div>
      {currentPlan.userId === account && currentPlan.weeks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="min-w-0 flex-1 basis-44">
            <h2 className="font-medium">{en ? "Current plan" : "当前训练计划"}</h2>
            <p className="mt-1 truncate text-sm text-muted-foreground">{currentPlan.name}</p>
          </div>
          <Button variant="outline" className="min-h-11 rounded-full px-4" onClick={() => read("plan")} disabled={blocked}>
            {busy === "plan" ? <LoaderCircle className="animate-spin" /> : <Eye />}
            {en ? "Preview plan" : "预览计划"}
          </Button>
        </div>
      )}
      <details className="group border-t px-1" onToggle={e => { if (!e.currentTarget.open) onCollapse(); }}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-sm text-muted-foreground">
          {owner ? (en ? "Data backup" : "数据备份") : (en ? "Backup and reset" : "备份与重置")}
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <p className="text-sm leading-6 text-muted-foreground">
          {en ? "Includes settings, plan, records, original entries and undo history. Keep this backup private."
            : "备份含设置、当前计划、记录、补录原文和撤销历史，请妥善保管。"}
        </p>
        <Button variant="outline" className="mt-3 min-h-11 rounded-full px-4" onClick={() => read("backup")} disabled={blocked}>
          {busy === "backup" ? <LoaderCircle className="animate-spin" /> : <FileJson />}
          {busy === "backup" ? t("exportingData") : t("exportAll")}
        </Button>
        {children}
      </details>
      {error && <p role="alert" className="px-4 text-sm text-destructive">
        {en ? "Could not read all records. No file was created. Please try again." : "记录未能完整读取，未生成文件。请稍后重试。"}
      </p>}
      {preview && <ProgressPreview data={preview} owner={account} onClose={close} />}
      {plan && <ReportPreview kind="plan" report={plan} owner={account} onClose={close}
        problem={plan.sections.length ? undefined : (en ? "No saved plan yet." : "还没有可导出的训练计划。")} />}
    </section>
  );
}
