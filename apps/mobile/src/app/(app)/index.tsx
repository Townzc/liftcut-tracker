import { identifyExercise } from "@liftcut/core/exercise-catalog";
import { exerciseLabel } from "@liftcut/core/exercise-display";
import { nextTarget, ruleForExercise } from "@liftcut/core/progression";
import type { SetRequest } from "@liftcut/core/today";
import { projectOutbox, type WorkoutOperation } from "@liftcut/core/workout-outbox";
import { randomUUID } from "expo-crypto";
import { getCalendars } from "expo-localization";
import { router, useNavigation } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeepScreenOn, RestBar, RestLength, useRest } from "@/components/rest-bar";
import { ReviewCard } from "@/components/review-card";
import { SentenceEntry, SentenceReceipts } from "@/components/sentence-entry";
import { SetRow } from "@/components/set-row";
import { Button, Card } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { workoutTitle } from "@/lib/display";
import { supabase } from "@/lib/supabase";
import { useColors } from "@/lib/theme";
import { useWorkout } from "@/lib/workout";
import { feedback } from "@/lib/workout-aids";

export default function Today() {
  const { t, locale } = useI18n(), c = useColors(), { outbox, state } = useWorkout();
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation(), reading = useRef<typeof outbox>(null);
  const [notice, setNotice] = useState<"offlineData" | "localConflict" | null>(null), [dayId, setDayId] = useState("");
  const load = useCallback(async () => {
    if (!outbox || reading.current === outbox) return;
    reading.current = outbox;
    setLoading(true);
    try { await outbox.load(); await outbox.refresh(); if (reading.current === outbox) setNotice(null); }
    catch (error) {
      if (reading.current !== outbox) return;
      if (error instanceof ApiError && error.status === 401) { await supabase?.auth.signOut(); return; }
      setNotice("offlineData"); // The stored snapshot and queue are already on screen.
    } finally { if (reading.current === outbox) { reading.current = null; setLoading(false); } }
  }, [outbox]);
  useEffect(() => {
    // The protected stack can mount after its first focus event on iOS.
    // Start once on mount and refresh on subsequent returns from other screens.
    let away = false;
    const blur = navigation.addListener("blur", () => { away = true; });
    const focus = navigation.addListener("focus", () => { if (away) { away = false; void load(); } });
    void load();
    return () => { blur(); focus(); };
  }, [navigation, load]);
  async function write(operation: WorkoutOperation) {
    if (!outbox) return false;
    try { await outbox.enqueue(operation); setNotice(null); return true; }
    catch { setNotice("localConflict"); return false; }
  }
  const rest = useRest();
  // Rest and the success haptic follow a newly completed set only; skips and undo get a light tap.
  const submitSet = async (body: SetRequest, completed: boolean) => {
    if (!(await write({ action: "set", body }))) return;
    if (completed) rest.start(); else feedback("light");
  };
  const view = state ? projectOutbox(state) : null, data = view?.data ?? null, head = state?.items[0];
  const session = data?.session, active = session?.status === "active", pending = state?.items.length ?? 0;
  const paused = head?.status === "conflict" || head?.status === "auth";
  const { stop } = rest;
  useEffect(() => { if (!active) stop(); }, [active, stop]); // Ending the workout cancels a pending rest notification.
  const text = { color: c.text }, muted = { color: c.muted };
  const chosen = dayId || data?.days[0]?.id || "";
  const ready = !!data && !head && !notice && !loading && !view?.error;
  const warning = notice ?? (head?.status === "retry" && head.error === "NETWORK" ? "offlineData" : null);
  const offlinePending = warning === "offlineData" && !!head && !paused;
  return <ScrollView testID={ready ? "today-ready" : undefined} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={() => void load()} />}>
    {head && <View testID="outbox-status" style={styles.gap}>
      {head?.status === "conflict" ? <Card>
        <Text accessibilityRole="alert" style={text}>{t("conflict", { count: pending })}</Text>
        <Button variant="outline" label={t("keepCloud")} onPress={() => void outbox?.discardConflict().catch(() => setNotice("offlineData"))} />
      </Card> : head?.status === "auth" ? <Card><Text accessibilityRole="alert" style={text}>{t("authPaused")}</Text></Card>
        : <View style={styles.row}><Text accessibilityRole={offlinePending ? "alert" : undefined} style={muted}>
          {t(offlinePending ? "pendingOffline" : "pending", { count: pending })}</Text>
          <Button variant="outline" label={t("syncNow")} onPress={() => void outbox?.retry()} /></View>}
    </View>}
    {data && warning && !offlinePending && <Text accessibilityRole="alert" style={text}>{t(warning)}</Text>}
    {view?.error && <Text accessibilityRole="alert" style={text}>{t("localConflict")}</Text>}
    {!data ? loading ? <Text style={muted}>{t("loading")}</Text> : <Card>
      <Text accessibilityRole="alert" style={text}>{t("networkError")}</Text>
      <Button label={t("retry")} onPress={() => void load()} />
      <Button variant="outline" label={t("tryQuick")} onPress={() => router.push("/coach?mode=quick")} />
    </Card>
      : !session ? state?.items.some(i => i.action === "start") ? <Card><Text style={text}>{t("starting")}</Text></Card>
        : data.days.length ? <Card>
          <Text style={[styles.heading, text]}>{t("chooseDay")}</Text>
          {data.days.map(d => {
            const day = t("day", { week: d.weekNumber, day: d.dayNumber }), title = workoutTitle(d.title, locale, d.weekNumber, d.dayNumber);
            return <Button key={d.id} variant={d.id === chosen ? "primary" : "outline"} label={title === day ? day : `${day} · ${title}`} onPress={() => setDayId(d.id)} />;
          })}
          <Button label={t("start")} disabled={!chosen || paused} onPress={() => void write({ action: "start", body: { id: randomUUID(), dayId: chosen,
            timezone: getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone } })} />
        </Card> : <Card>
          <Text style={[styles.heading, text]}>{t("noPlan")}</Text>
          <Button label={t("tryQuick")} onPress={() => router.push("/coach?mode=quick")} />
          <Button label={t("guide")} variant="outline" onPress={() => router.push("/guide")} />
        </Card>
      : <>
        <KeepScreenOn active={active} />
        {active && <RestBar rest={rest} />}
        <Card>
          <Text style={[styles.heading, text]}>{active ? t("activeSession") : t("ended")} · {workoutTitle(session.prescription.title, locale, session.weekNumber, session.dayNumber)}</Text>
          <Text style={muted}>{t("progress", { done: session.sets.filter(s => s.status === "done").length, total: session.prescription.exercises.reduce((n, e) => n + e.sets, 0) })}</Text>
          {active && <RestLength rest={rest} />}
        </Card>
        {active && <SentenceEntry key={session.id} session={session} busy={paused} submit={write} />}
        {session.prescription.exercises.map(e => {
          const rule = ruleForExercise(e, { bodyweight: identifyExercise(e.name)?.equipment.length === 0 }), history = data.history?.[e.name];
          const target = rule && history ? nextTarget(rule, history.sessions) : null;
          return <Card key={e.id}>
            <Text style={[styles.heading, text]}>{exerciseLabel(e.name, locale)}</Text>
            <Text style={muted}>{t("target", { sets: e.sets, reps: e.repRange, rpe: e.targetRpe })}</Text>
            {target && <Text style={muted}>{t("progression")} · {locale === "en" ? target.why.en : target.why.zh}</Text>}
            {Array.from({ length: e.sets }, (_, i) => {
              const saved = session.sets.find(s => s.planExerciseId === e.id && s.setIndex === i + 1);
              return <SetRow key={`${session.id}-${e.id}-${i}-${saved?.revision ?? 0}`} sessionId={session.id} exerciseId={e.id} index={i + 1} saved={saved}
                previous={e.originalPlanExerciseId ? undefined : data.previous[e.name]} active={active} busy={paused} submit={submitSet} />;
            })}
          </Card>;
        })}
        <SentenceReceipts receipts={data.receipts ?? []} busy={paused} submit={write}
          pending={state?.items.filter(i => i.action === "apply" || i.action === "undo").map(i => i.action === "apply" ? JSON.parse(i.bodyJson).id : JSON.parse(i.bodyJson).commandId) ?? []} />
        {active ? <View style={styles.gap}><Text style={muted}>{t("endHint")}</Text>
          <Button label={t("end")} disabled={paused} onPress={() => void write({ action: "end", body: { id: session.id, revision: session.revision + 1, status: "ended" } })} /></View>
          : !pending && <><ReviewCard key={session.id} sessionId={session.id} />
            <Button variant="outline" label={t("anotherSession")} onPress={() => void load()} /></>}
      </>}
    {data && !session && <ReviewCard />}
  </ScrollView>;
}
const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 48 },
  heading: { fontSize: 18, fontWeight: "600" },
  gap: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
});
