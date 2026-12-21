"use client";

import { ArrowLeft, ArrowRight, Check, Dumbbell, Home, MessageCircle, Settings } from "lucide-react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { guideCopy, guideExamples } from "@liftcut/core/first-steps";
import { useAuth } from "@/components/auth/auth-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUIStore } from "@/store/use-ui-store";

const icons = [Home, MessageCircle, Settings];

export function FirstSteps() {
  const { user, authMode, loading, startGuestMode } = useAuth();
  const locale = useLocale();
  const [english, setEnglish] = useState<boolean | null>(null), en = english ?? (locale === "en");
  const [step, setStep] = useState(0), [selected, select] = useState(0);
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const lock = useRef(false), title = useRef<HTMLHeadingElement>(null);
  const guide = guideCopy(en, false), examples = guideExamples(en), sample = examples[selected];
  const fresh = !user && authMode !== "guest";
  const start = fresh ? (en ? "Try without signing up" : "免注册，开始记录") : (en ? "Open Agent" : "打开 Agent");
  useEffect(() => {
    if (step > 0) title.current?.focus();
  }, [step]);

  async function enter() {
    if (lock.current || loading) return;
    lock.current = true; setBusy(true); setFailed(false);
    try {
      if (fresh) {
        // A session may have arrived in another tab since the guide opened.
        const { data, error } = await getSupabaseBrowserClient().auth.getSession();
        if (error) throw error;
        if (!data.session) {
          await startGuestMode();
          if (english !== null) useUIStore.getState().setLanguage(en ? "en" : "zh-CN");
        }
      }
      // Full navigation exercises the usual session and account guards. No
      // example, consent flag, arbitrary destination or user data in the URL.
      window.location.replace("/agent");
    } catch {
      setFailed(true); setBusy(false); lock.current = false;
    }
  }

  return <div className="mx-auto w-full max-w-md" lang={en ? "en" : "zh-CN"} data-testid="first-steps">
    <header className="mb-5 flex min-h-11 items-center justify-between gap-3">
      <span className="text-xl font-bold tracking-[-.06em]">liftcut<span className="text-muted-foreground">.</span></span>
      <div className="flex items-center gap-4 text-sm">
        <button type="button" className="min-h-11 px-1" onClick={() => setEnglish(!en)}>{en ? "中文" : "English"}</button>
        {step < 2 && <button type="button" disabled={busy || loading} className="min-h-11 text-muted-foreground" onClick={enter}>
          {fresh ? en ? "Try as guest" : "直接试用" : en ? "Skip to Agent" : "跳到 Agent"}
        </button>}
      </div>
    </header>
    <div className="mb-3 flex items-center gap-3 text-xs font-medium text-muted-foreground">
      <span>{guide.name}　{step + 1} / 3</span>
      <div className="flex flex-1 gap-1" aria-hidden="true">{[0,1,2].map(i => <div key={i}
        className={`h-1 flex-1 rounded-full ${i <= step ? "bg-foreground" : "bg-muted"}`} />)}</div>
    </div>
    <h1 ref={title} tabIndex={-1} className="text-[clamp(1.45rem,6.6vw,1.9rem)] font-semibold leading-tight tracking-tight outline-none">{guide.titles[step]}</h1>
    <p className="mb-5 mt-2 text-sm leading-6 text-muted-foreground">{guide.notes[step]}</p>
    {step === 0 ? <>
      <div className="mb-3 flex gap-2">
        {examples.map((item, i) => <button type="button" key={item.label} aria-pressed={i === selected} onClick={() => select(i)}
          className="min-h-11 flex-1 rounded-full border text-sm font-medium aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background">{item.label}</button>)}
      </div>
      <div className="flex min-h-36 items-center justify-center rounded-3xl bg-muted/60 p-6" aria-live="polite">
        <p className="rounded-2xl rounded-br-sm bg-background px-5 py-4 text-lg font-medium shadow-sm">{sample.text}</p>
      </div>
    </> : step === 1 ? <section className="rounded-3xl border p-5" data-testid="guide-preview">
      <p className="mb-5 text-sm text-muted-foreground">{sample.text}</p>
      <p className="text-sm font-medium">{sample.preview[0]}</p>
      <p className="text-2xl font-semibold tracking-tight">{sample.preview[1]}</p>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{sample.preview[2]}</p>
    </section> : <ul className="divide-y">
      {guide.places.map(([name, note], i) => {
        const Icon = icons[i];
        return <li key={name} className="flex gap-4 py-3"><Icon className="mt-1 size-5 shrink-0" aria-hidden="true" />
          <div><strong className="text-base font-medium">{name}</strong>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">{note}</p></div></li>;
      })}
    </ul>}
    <p className="my-4 text-center text-xs leading-5 text-muted-foreground">
      {step < 2 ? guide.practice : !user ? en ? "Guest entries stay in this browser. Clearing site data can erase them." : "访客记录只存此浏览器，清除数据可能丢失。" : ""}
    </p>
    <button type="button" disabled={busy || (step === 2 && loading)} onClick={step === 2 ? enter : () => setStep(step + 1)}
      className="flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-foreground px-4 text-base font-medium text-background disabled:opacity-60">
      {step === 1 && <Check className="size-5" aria-hidden="true" />}
      {step === 2 ? start : guide.actions[step]}
      {step !== 1 && <ArrowRight className="size-5" aria-hidden="true" />}
    </button>
    {failed && <p role="alert" className="mt-3 text-sm">{en ? "Check browser storage permissions or sign in to continue." : "请允许浏览器保存网站数据，或登录后继续。"}</p>}
    <footer className="mt-2 flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground">
      {step > 0 ? <button type="button" className="flex min-h-11 items-center gap-1" onClick={() => setStep(0)}>
        <ArrowLeft className="size-4" aria-hidden="true" /> {step === 2 ? guide.replay : guide.back}
      </button> : <Link className="inline-flex min-h-11 items-center gap-1.5" href="/demo" prefetch={false}>
        <Dumbbell className="size-4" aria-hidden="true" />{en ? "Exercise library" : "看动作示范"}
      </Link>}
      <a className="inline-flex min-h-11 items-center" href={user || authMode === "guest" ? "/" : "/login"}>
        {user || authMode === "guest" ? en ? "Home" : "回首页" : en ? "Sign in" : "已有账号，去登录"}
      </a>
    </footer>
  </div>;
}
