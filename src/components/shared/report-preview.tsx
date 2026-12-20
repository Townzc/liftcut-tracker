"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, LoaderCircle, X } from "lucide-react";
import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { todayString } from "@/lib/date";
import { GUEST_USER_ID } from "@/lib/guest-mode";
import { ownerLifecycle } from "@/lib/owner-lifecycle";
import type { ReportDocument } from "@/lib/report-document";
import { useTrackerStore } from "@/store/use-tracker-store";

function ReportBody({ report }: { report: ReportDocument }) {
  const en = useLocale() === "en";
  return (
    <article data-testid="report-preview" className="min-w-0 rounded-xl border bg-background p-4 [overflow-wrap:anywhere] sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-lg font-medium tracking-tight sm:text-xl">{report.title}</h3>
        <span className="text-xs tabular-nums text-muted-foreground">{report.period}</span>
      </div>
      <dl className="mt-4 flex divide-x rounded-xl bg-muted/60 py-3">
        {report.stats.map(stat => (
          <div key={stat.label} className="min-w-0 flex-1 px-2.5 sm:px-4">
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-base font-medium tabular-nums sm:text-xl">{stat.value}</dd>
          </div>
        ))}
      </dl>
      {report.sections.map(({ id, title, columns, rows, note }, i) => rows.length || id === "plan" ? (
        <section key={i} className="mt-6">
          <h4 className="mb-2 text-base font-medium">{title}</h4>
          {note && <p className="mb-3 whitespace-pre-wrap text-muted-foreground">{note}</p>}
          {rows.length ? (
            <table className="block w-full text-left text-sm tabular-nums sm:table sm:table-fixed">
              <thead className="sr-only bg-muted/60 text-xs text-muted-foreground sm:not-sr-only">
                <tr>{columns.map(name => <th key={name} scope="col" className="p-2 font-medium">{name}</th>)}</tr>
              </thead>
              <tbody className="block sm:table-row-group">
                {rows.map((row, j) => (
                  <tr key={j} className="block border-t py-3 first:border-foreground/30 sm:table-row">
                    {row.map((cell, k) => (
                      <td key={k} className="flex justify-between gap-4 py-0.5 align-top sm:table-cell sm:p-2">
                        <span aria-hidden className="shrink-0 text-muted-foreground sm:hidden">{columns[k]}</span>
                        <span className="min-w-0 whitespace-pre-wrap text-right sm:text-left">{cell}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p>{en ? "No exercises" : "暂无动作"}</p>}
        </section>
      ) : null)}
      <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">{en ? "—  Not recorded" : "—  表示未记录"}</p>
    </article>
  );
}

export function ReportPreview({ report, kind, onClose, owner, problem, children }: {
  report: ReportDocument;
  kind: "plan" | "report";
  onClose: () => void;
  owner: string;
  problem?: string;
  children?: ReactNode;
}) {
  const locale = useLocale() === "en" ? "en" : "zh-CN";
  const en = locale === "en";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(true);
  const writing = useRef(false);
  const close = () => { active.current = false; onClose(); };
  useEffect(() => {
    active.current = true;
    const stop = () => { active.current = false; onClose(); };
    const unregister = owner === GUEST_USER_ID ? undefined : ownerLifecycle.register(owner, stop);
    return () => { active.current = false; unregister?.(); };
  }, [owner, onClose]);

  async function download() {
    if (problem || writing.current) return;
    writing.current = true;
    setBusy(true);
    setError("");
    try {
      const { createReportPdf } = await import("@/services/report-export");
      if (!active.current) return;
      const day = todayString();
      const pdf = await createReportPdf(report, locale, day);
      if (!active.current) return;
      const current = useTrackerStore.getState();
      if (current.userId !== owner || (owner === GUEST_USER_ID ? current.authMode !== "guest"
        : current.authMode !== "authenticated" || !ownerLifecycle.active(owner))) {
        close();
        return;
      }
      pdf.save(`liftcut-${kind}-${day}.pdf`);
    } catch (cause) {
      if (active.current) setError(cause instanceof Error && cause.message === "UNSUPPORTED_GLYPH"
        ? (en ? "Some characters cannot be printed. Check names for emoji or unusual symbols." : "字体不支持部分字符，请检查名称中是否有表情或特殊符号。")
        : (en ? "PDF creation failed. Check your connection and try again." : "PDF 生成失败，请检查网络后重试。"));
    } finally {
      writing.current = false;
      if (active.current) setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) close(); }}>
      <DialogContent showCloseButton={false} className="flex max-h-[94dvh] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl">
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <DialogTitle>{kind === "report" ? (en ? "Report preview" : "报告预览") : (en ? "Plan preview" : "训练计划预览")}</DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              {kind === "report"
                ? (en ? "Created on this device. Excludes chats, account info and undone entries." : "本机生成，不含聊天原文、账号信息和已撤销记录。")
                : (en ? "Includes your plan notes. Check before sharing." : "包含计划备注，分享前请核对。")}
            </DialogDescription>
          </div>
          <DialogClose render={<Button variant="ghost" size="icon" aria-label={en ? "Close" : "关闭"} />}><X /></DialogClose>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain bg-muted/25 p-3 sm:p-5">
          {children && <fieldset disabled={busy} className="mb-4 min-w-0 px-1" onChange={() => setError("")}>{children}</fieldset>}
          {problem ? <p role="status" className="rounded-xl border bg-background px-5 py-10 text-center text-muted-foreground">{problem}</p>
            : <ReportBody report={report} />}
        </div>
        {error && <p role="alert" className="border-t px-5 pt-3 text-sm text-destructive">{error}</p>}
        <div className="flex shrink-0 items-center justify-end gap-3 border-t p-4">
          <Button type="button" className="h-11 px-5" variant="ghost" onClick={close}>{en ? "Cancel" : "取消"}</Button>
          <Button type="button" className="h-11 flex-1 rounded-full px-6 sm:flex-none" onClick={download} disabled={!!problem || busy}>
            {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
            {busy ? (en ? "Creating PDF…" : "正在生成 PDF…") : (en ? "Download PDF" : "下载 PDF")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
