"use client";
import { useState } from "react";
import { History,Plus,Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog,DialogContent,DialogTitle,DialogDescription } from "@/components/ui/dialog";
import { useCoachMemory } from "./coach-memory-provider";
import { usePersonalRecords } from "./personal-records-provider";

export function CoachHistoryControls({en,locked,beforeChange}:{en:boolean;locked:boolean;beforeChange:()=>void}){
  const {history,snapshot}=useCoachMemory();
  const {owner}=usePersonalRecords();
  const [open,setOpen]=useState(false),[deleteId,setDeleteId]=useState<string|null>(null);
  return <>
    {owner&&<Button variant="ghost" size="icon" className="size-11" aria-label={en?"Chat history":"历史对话"} onClick={()=>{setOpen(true);void history.refreshList();}}><History className="size-5"/></Button>}
    <Button variant="ghost" size="icon" className="size-11" disabled={locked} aria-label={en?"New conversation":"新对话"} onClick={()=>{beforeChange();history.newConversation();}}><Plus className="size-5"/></Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogTitle>{en?"Chat history":"历史对话"}</DialogTitle>
      <DialogDescription className="sr-only">{en?"Choose a conversation to continue.":"选择一段对话继续聊。"}</DialogDescription>
      <div className="max-h-[55dvh] space-y-1 overflow-y-auto" data-testid="coach-history-list">{snapshot.threads.map(chat=><div key={chat.id} className="flex items-center gap-1 rounded-xl hover:bg-muted">
        <button className="min-h-12 min-w-0 flex-1 truncate px-3 py-3 text-left" disabled={locked} onClick={async()=>{beforeChange();await history.select(chat.id);setOpen(false);}}>{chat.title}</button>
        <Button variant="ghost" size="icon" disabled={locked} aria-label={en?`Delete conversation ${chat.title}`:`删除对话 ${chat.title}`} onClick={()=>setDeleteId(chat.id)}><Trash2 className="size-4"/></Button>
      </div>)}</div>
      {!snapshot.threads.length&&!snapshot.error&&<p role="status" className="text-sm text-muted-foreground">
        {snapshot.loading?(en?"Loading…":"加载中…"):(en?"No conversations yet.":"还没有对话")}
      </p>}
      {snapshot.next&&<Button variant="ghost" disabled={snapshot.loading} onClick={()=>void history.refreshList(true)}>{en?"Load more":"加载更多"}</Button>}
      {snapshot.error&&<p role="status" className="text-xs">{en?"History could not sync.":"历史同步失败"}<Button size="sm" variant="ghost" onClick={()=>{void history.refreshList();void history.flush();}}>{en?"Retry":"重试"}</Button></p>}
      <Dialog open={!!deleteId} onOpenChange={value=>{if(!value)setDeleteId(null);}}><DialogContent><DialogTitle>{en?"Delete this conversation?":"删除这段对话？"}</DialogTitle>
        <DialogDescription>{en?"Your confirmed records, plans and receipts will stay in your account.":"已确认的记录、计划和回执会保留。"}</DialogDescription>
        <div className="flex gap-2"><Button disabled={locked} onClick={async()=>{if(!deleteId)return;if(deleteId===snapshot.id)beforeChange();await history.remove(deleteId);setDeleteId(null);}}>{en?"Confirm deletion":"确认删除"}</Button><Button variant="outline" onClick={()=>setDeleteId(null)}>{en?"Cancel":"取消"}</Button></div>
      </DialogContent></Dialog>
    </DialogContent></Dialog>
  </>;
}
