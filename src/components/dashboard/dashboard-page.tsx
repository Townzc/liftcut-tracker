"use client";

import { useLocale } from "next-intl";
import { ChevronDown, History, Plus } from "lucide-react";
import { PersonalEntryForm, PersonalReceipts, RecordSyncStatus } from "@/components/agent/personal-entry";
import { usePersonalRecords } from "@/components/agent/personal-records-provider";
import { CurrentPlanCard } from "@/components/plan/current-plan-card";

export function DashboardPage() {
  const en = useLocale() === "en", {records} = usePersonalRecords();
  const date = new Date().toLocaleDateString(en ? "en-US" : "zh-CN", {month:"long",day:"numeric",weekday:"long"});
  return <div className="mx-auto max-w-2xl pt-2 sm:pt-5" data-testid="minimal-home">
    <header className="mb-5 flex items-baseline justify-between gap-3">
      <h1 className="text-2xl font-medium tracking-tight">{en ? "Today" : "今天"}</h1>
      <p className="text-sm text-muted-foreground">{date}</p>
    </header>
    <CurrentPlanCard />
    <details className="group border-t py-1.5 open:pb-5" data-testid="manual-entry">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3">
        <span className="flex items-center gap-3"><Plus className="size-4" /><span className="text-sm">{en ? "Add an entry yourself" : "手动补充一条数据"}</span></span>
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <PersonalEntryForm />
    </details>
    <RecordSyncStatus />
    {records.length > 0 && <details className="group border-t py-1.5">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3">
        <span className="flex items-center gap-3"><History className="size-4" /><span className="text-sm">{en ? "Recent entries & receipts" : "最近补录与回执"}</span></span>
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <PersonalReceipts />
    </details>}
  </div>;
}
