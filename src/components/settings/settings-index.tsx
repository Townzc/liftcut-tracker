"use client";
import Link from "next/link";
import {useLocale} from "next-intl";
import {BookOpen,ChevronRight,Dumbbell,SlidersHorizontal,FileText,Info,NotebookPen} from "lucide-react";
import {useAuth} from "@/components/auth/auth-provider";
import {UserAvatar} from "@/components/shared/user-avatar";

export function SettingsIndex(){
  const en=useLocale()==="en",{profile,user,authMode}=useAuth();
  const name=authMode==="guest"?(en?"Guest":"访客"):profile?.displayName||user?.email?.split("@")[0]||"LiftCut";
  const groups=[[
    {href:"memory",icon:NotebookPen,title:en?"Memory":"记忆",description:en?"Confirmed measurements and preferences":"已确认的数据与健身偏好"},
    {href:"profile",icon:Dumbbell,title:en?"Training & nutrition":"训练与饮食偏好"},
    {href:"preferences",icon:SlidersHorizontal,title:en?"Appearance & language":"外观与语言"},
  ],[
    {href:"data",icon:FileText,title:en?"Your data":"数据管理",description:en?"PDF reports and backups":"PDF 报告与备份"},
    {href:"/guide",icon:BookOpen,title:en?"Getting started":"新手教程"},
    {href:"about",icon:Info,title:en?"About LiftCut":"关于 LiftCut"},
  ]];
  return <div className="mx-auto max-w-2xl space-y-4 pt-2 sm:pt-6" data-testid="settings-index">
    <h1 className="mb-5 text-2xl font-medium tracking-tight">{en?"Settings":"设置"}</h1>
    <Link href="/settings/account" prefetch className="flex min-h-20 items-center gap-4 rounded-2xl bg-muted/45 px-4 py-4 transition-colors hover:bg-muted">
      <UserAvatar displayName={name} email={user?.email} avatarUrl={profile?.avatarUrl} className="size-11 bg-background text-foreground" />
      <div className="min-w-0 flex-1"><p className="truncate text-base font-medium">{name}</p><p className="mt-1 text-xs text-muted-foreground">{en?"Account & profile":"账号与个人资料"}</p></div><ChevronRight className="size-5 text-muted-foreground"/>
    </Link>
    {groups.map((group,i)=><div key={i} className="overflow-hidden rounded-2xl bg-muted/35 px-4">{group.map(({href,icon:Icon,title,description},j)=><Link key={href} href={href === "/guide" ? href : `/settings/${href}`} prefetch className={`flex min-h-14 items-center gap-4 py-3 transition-colors hover:text-muted-foreground ${j?"border-t border-border/60":""}`}>
      <span className="flex w-6 shrink-0 items-center justify-center"><Icon className="size-5" strokeWidth={1.6}/></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-medium sm:text-base">{title}</span>{description && <span className="mt-1 block text-xs text-muted-foreground">{description}</span>}</span><ChevronRight className="size-4 text-muted-foreground"/>
    </Link>)}</div>)}
    <div className="text-center"><Link href={`/privacy?lang=${en?"en":"zh-CN"}`} prefetch={false} className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4">{en?"Privacy policy":"隐私政策"}</Link></div>
  </div>;
}
