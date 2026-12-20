"use client";

import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { prepareGuestImport, type GuestImportPreview } from "@/services/guest-fact-migration";
import { useTrackerStore } from "@/store/use-tracker-store";
import { entryLines } from "@/lib/personal-records";

export function GuestUpgradeBanner() {
  const {authMode, user, pendingGuestMigration} = useAuth();
  return authMode === "authenticated" && user && pendingGuestMigration
    ? <GuestReview key={user.id} owner={user.id} email={user.email} /> : null;
}

function GuestReview({owner, email}: {owner: string; email?: string}) {
  const t = useTranslations("guest"), en = useLocale() === "en";
  const {migrateGuestData, dismissGuestMigration} = useAuth();
  const [preview,setPreview] = useState<GuestImportPreview | null>(null);
  const [loading,setLoading] = useState(false), [error,setError] = useState("");
  const flight = useRef(false), pending = preview?.phase === "pending";
  const read = () => prepareGuestImport({userId:owner, guestSnapshot:useTrackerStore.getState().getGuestSnapshot()});

  async function handleMigrate() {
    if (flight.current) return;
    flight.current = true;
    setLoading(true); setError("");
    try {
      if (!preview) {
        const next = read();
        if (!next.records.length) { dismissGuestMigration(); return; }
        setPreview(next);
        return;
      }
      await migrateGuestData(preview);
      setPreview(null);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setPreview(null);
      if (code === "IMPORT_PREVIEW_STALE" || code === "IMPORT_NOT_COMMITTED") {
        setError(en ? "Review your latest entries before syncing." : "请重新核对最新记录，再确认同步。");
      } else if (code === "IMPORT_DESTINATION_CHANGED") {
        setError(en ? "Switch back to the account that started this sync." : "请切回发起同步的账号，核对上次结果。");
      } else {
        setError(en ? "Sync unconfirmed. Your local entries are kept. Check again with this account." : "同步结果待核实。本机记录已保留，请使用当前账号核对。");
        try { const saved = read(); if (saved.phase === "pending") setPreview(saved); } catch { /* Keep the error visible. */ }
      }
    } finally {
      flight.current = false; setLoading(false);
    }
  }

  return <div className="rounded-2xl border bg-muted/30 px-4 py-4" data-testid="guest-import">
    <p className="text-sm font-medium">{en ? "Sync guest records" : "同步访客记录"}</p>
    <p className="mt-1 text-xs leading-6 text-muted-foreground">
      {pending ? (en ? "Check the previous receipt without resending entries." : "只查询上次同步的回执，不会重复提交记录。")
        : (en ? "Review your entries first. Your plans and settings stay unchanged." : "同步前请核对记录。当前计划和设置不会被覆盖。")}
    </p>
    {preview && <div className="mt-3 space-y-3 text-sm" data-testid="guest-import-preview">
      <p className="break-all">{preview.records.length} {en ? "entries" : "条记录"} → {email}</p>
      <div className="max-h-60 space-y-3 overflow-y-auto rounded-xl border p-3">
        {preview.records.map(r => <div key={r.id}><p className="text-xs text-muted-foreground">{r.entry.date}</p>
          {entryLines(r.entry,en).map((line,i) => <p key={i}>{line}</p>)}</div>)}
      </div>
    </div>}
    <div className="mt-3 flex flex-wrap gap-2">
      <Button type="button" size="sm" onClick={handleMigrate} disabled={loading}>
        {loading && <LoaderCircle className="mr-2 h-3.5 w-3.5 animate-spin" />}
        {loading ? t("migrating") : pending ? (en ? "Check sync status" : "核对上次同步")
          : preview ? (en ? "Confirm sync" : "确认同步") : (en ? "Review entries" : "核对待同步记录")}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={dismissGuestMigration} disabled={loading}>
        {t("migrationLater")}
      </Button>
    </div>
    {error && <p role="alert" className="mt-2 text-xs text-rose-700 dark:text-rose-400">{error}</p>}
  </div>;
}
