"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { MODEL_DATA } from "@liftcut/core/model-data";
import type { CoachStatus } from "@/lib/coach-model";
import { ownerLifecycle } from "@/lib/owner-lifecycle";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useCoachMemory } from "./coach-memory-provider";
import { usePersonalRecords } from "./personal-records-provider";
import { useRecipientConsent } from "./use-recipient-consent";

export function useCoachConsent(initialStatus?: CoachStatus) {
  const { owner, guest } = usePersonalRecords();
  return useRecipientConsent(owner ? `liftcut-coach-consent:${owner}` : guest ? "liftcut-coach-consent:guest" : null, initialStatus);
}

export function CoachConsent({ consent, locked = false }: { consent: ReturnType<typeof useCoachConsent>; locked?: boolean }) {
  const en = useLocale() === "en";
  const { owner, guest, canWrite } = usePersonalRecords();
  const { modelRequest } = useCoachMemory();
  const [open, setOpen] = useState(false);
  const { enabled, recipient, error, setEnabled, status } = consent;
  if (!status?.available || !canWrite) return null;
  function change(on: boolean) {
    if (owner && !ownerLifecycle.active(owner)) return;
    if (!on) modelRequest.current?.abort();
    if (setEnabled(on)) setOpen(false);
  }
  const failure = error && <p role="alert" className="text-sm text-destructive">{en ? "Your choice could not be saved in this browser." : "无法在此浏览器保存你的选择，请检查存储权限。"}</p>;
  if (enabled) return <Button variant="outline" type="button" className="min-h-11" onClick={() => change(false)}>{en ? "Turn off natural conversation" : "关闭自然对话"}</Button>;
  return <>
    <Button type="button" size="sm" variant="ghost" className="min-h-11 rounded-full bg-background px-3 text-xs ring-1 ring-border"
      aria-haspopup="dialog" disabled={locked} onClick={() => setOpen(true)}>{en ? "Enable AI" : "开启 AI"}</Button>
    {!open && failure}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-testid="coach-consent" className="max-h-[88dvh] grid-rows-[auto_minmax(0,1fr)_auto] rounded-2xl">
        <DialogTitle className="pr-10">{en ? "Enable AI chat" : "开启 AI 对话"}</DialogTitle>
        <div tabIndex={0} className="min-w-0 space-y-3 overflow-y-auto overscroll-contain pr-1 text-sm leading-6 text-muted-foreground">
          <DialogDescription className="[overflow-wrap:anywhere]">{recipient
            ? (en ? `AI recipient: ${recipient.name} · ${recipient.origin} · ${recipient.model}. Only the information needed from these categories is sent.` : `AI 接收方为 ${recipient.name} · ${recipient.origin} · ${recipient.model}。仅发送以下类别中回答所需的内容。`)
            : (en ? "The AI recipient is not verified. Local records and history remain available." : "AI 接收方尚未核验。仍可记录和查阅历史。")}</DialogDescription>
          {/* The same allowlist filters the reads on the server. */}
          <ul className="list-disc space-y-1 pl-5" data-testid="coach-data-categories">
            {MODEL_DATA.filter(c => !guest || !c.accountOnly).map(c => <li key={c.id}>{en ? c.en : c.zh}</li>)}
          </ul>
          <p>{guest
            ? (en ? "Entries stay in this browser until you sign in and confirm import. Guest chat is not saved to an account. Private browsing or clearing site data can erase local entries. Up to 10 AI requests daily (UTC), subject to shared limits. Failed attempts may count." : "访客聊天不进云端账号。记录先保存在本机，登录并确认导入后才同步。无痕浏览结束或清除网站数据可能丢失记录。每日最多 10 次 AI 请求，按 UTC 重置，受服务总量限制，失败请求也可能计入。")
            : (en ? "Chat is saved to your account. You can delete it in History. Confirmed entries retain the original request and quoted values. Deleting a chat keeps confirmed entries, plans and receipts." : "对话保存在账号中，可从历史对话删除。补录经你确认才保存，保留原话和采用的数值。删除对话会保留已确认的记录、计划和回执。")}</p>
          <p>{en ? "AI can make mistakes. Review changes before confirming." : "AI 可能出错，请核对后再确认。"}</p>
        </div>
        <div className="space-y-2">{failure}<Button className="h-11 w-full" type="button" disabled={locked || !recipient} onClick={() => change(true)}>{en ? "Agree & enable" : "同意并开启"}</Button></div>
      </DialogContent>
    </Dialog>
  </>;
}
