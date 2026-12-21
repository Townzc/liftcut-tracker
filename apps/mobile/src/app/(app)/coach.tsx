import { conversationHistory } from "@liftcut/core/coach-chat";
import { MODEL_DATA } from "@liftcut/core/model-data";
import { entryLines } from "@liftcut/core/personal-records";
import { exerciseLabel } from "@liftcut/core/exercise-display";
import { sourceTopic } from "@/lib/display";
import { randomUUID } from "expo-crypto";
import { getCalendars } from "expo-localization";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance, type TextInputInstance } from "react-native";
import { useHeaderHeight } from "expo-router/react-navigation";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { QuickCoach } from "@/components/quick-coach";
import { DraftLines } from "@/components/sentence-entry";
import { PersonalConflictCard } from "@/components/personal-conflict";
import { CoachHistory } from "@/components/coach-history";
import { useCoachHistory } from "@/lib/coach-history-context";
import type { CoachTurn as Turn } from "@liftcut/core/coach-history";
import { CoachReview } from "@/components/coach-review";
import { Button, Card } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { askCoach } from "@/lib/coach";
import { reviewWriteState } from "@/lib/coach-review";
import { contextHash } from "@/lib/context-hash";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useColors } from "@/lib/theme";
import { useWorkout } from "@/lib/workout";
import { ownerRuntime } from "@/lib/owner-runtime";
import { useRecipientConsent } from "@/lib/use-recipient-consent";
import { recipientError } from "@/lib/recipient-consent";

const noPersonal = () => null;
const noSubscribe = () => () => {};

/** The web coach on the phone: same endpoint and consent; a draft is saved only after confirmation, through the same queues as the web. */
export default function Coach() {
  const { session } = useSession();
  return session ? <AccountCoach key={session.user.id} /> : null;
}
function AccountCoach() {
  const { session: auth } = useSession(), { t, locale } = useI18n(), c = useColors(), { outbox, state, personal } = useWorkout();
  const records = useSyncExternalStore(personal?.subscribe ?? noSubscribe, personal?.snapshot ?? noPersonal, noPersonal);
  const policy = useRecipientConsent(auth?.user.id);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(false);
  const history = useCoachHistory();
  const snapshot = useSyncExternalStore(history.subscribe, history.snapshot, history.serverSnapshot);
  const { id: conversationId, text, turns } = snapshot, { setText, setTurns } = history;
  const initial = useLocalSearchParams<{ mode?: string }>().mode;
  const [mode, setMode] = useState<"quick" | "chat" | null>(initial === "quick" ? "quick" : null);
  const chat = mode ? mode === "chat" : !!(policy.consented || turns.length || text);
  const header = useHeaderHeight(), insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const editor = useRef<TextInputInstance>(null), following = useRef(true);
  const [canStop, setCanStop] = useState(false);
  const flight = useRef(false), controller = useRef<AbortController | null>(null);
  useEffect(() => () => { controller.current?.abort(); }, []);
  useEffect(() => { void outbox?.load().catch(() => {}); }, [outbox]);
  const session = state?.confirmed?.session ?? null;
  useEffect(() => {
    following.current = true;
    if (!chat) return;
    if (policy.consented) scroll.current?.scrollToEnd({ animated: false });
    else scroll.current?.scrollTo({ y: 0, animated: false });
  }, [chat, policy.consented, conversationId]);
  const draftId = turns.findLast(x => x.proposal && x.proposal.kind !== "plan")?.id;
  const update = (id: string, patch: Partial<Turn>) => setTurns(ts => ts.map(x => x.id === id ? { ...x, ...patch } : x));

  function editMessage(turn: Turn, openDraft: boolean) {
    if (busy || flight.current || snapshot.loading || history.snapshot().text) return;
    if (openDraft) update(turn.id, { reply: "closed", reason: "CANCELLED" });
    setText(turn.text); editor.current?.focus();
  }
  async function send() {
    const input = text.trim();
    const recipient = policy.controller.token();
    if (!input || !snapshot.ready || busy || flight.current || !auth || !recipient) return;
    flight.current = true; const abort = new AbortController(); controller.current = abort;
    const id = randomUUID(), recent = conversationHistory(turns);
    // Only the newest draft can be confirmed; a new message closes an unconfirmed one.
    setTurns(ts => [...ts.map(x => x.id === draftId && (x.reply === "draft" || x.reply === "personal") ? { ...x, reply: "closed" as const } : x), { id, at: new Date().toISOString(), text: input, reply: "data", pending: true }]);
    following.current = true; Keyboard.dismiss(); setText(""); setBusy(true); setNotice(false);
    // Don't let a second tap on Send land on the Stop button.
    const interactive = setTimeout(() => setCanStop(true), 400);
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; abort.abort(); }, 60000);
    try {
      const reply = await ownerRuntime.run(auth.user.id, async signal => {
        const stop = () => abort.abort(); signal.addEventListener("abort", stop);
        try { return await askCoach(auth, { id, conversationId, recipient, text: input, history: recent, locale: locale === "en" ? "en" : "zh",
          timezone: getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone }, live => update(id, { live }), abort.signal); }
        finally { signal.removeEventListener("abort", stop); }
      });
      if (abort.signal.aborted) throw Error("CANCELLED");
      update(id, { pending: false, live: undefined, lines: [reply.message], model: reply.model, sources: reply.sources, proposal: reply.proposal,
        reply: reply.proposal?.kind === "workout" || reply.proposal?.kind === "workoutReview" ? "draft" : reply.proposal?.kind === "personal" ? "personal" : "data" });
    } catch (error) {
      const api = error instanceof ApiError ? error : null;
      // The quota can reject before HTTP headers or later in a validated stream.
      const limited = api?.status === 429 || (error instanceof Error && error.message === "RATE_LIMITED");
      const reason = timedOut ? "TIMEOUT" : abort.signal.aborted ? "STOPPED"
        : api && recipientError(api.code) ? "RECIPIENT" : limited ? "LIMIT"
        : api?.status === 401 ? "AUTH" : "INTERRUPTED";
      update(id, { pending: false, live: undefined, interrupted: true, reason });
      if (reason === "RECIPIENT") void policy.controller.invalidate();
    } finally {
      clearTimeout(timeout); clearTimeout(interactive); controller.current = null;
      flight.current = false; setCanStop(false); setBusy(false);
    }
  }
  async function confirm(turn: Turn) {
    const p = turn.proposal;
    if (busy || flight.current || !p || p.kind === "plan" || turn.id !== draftId || !["draft", "personal"].includes(turn.reply)) return;
    flight.current = true;
    setBusy(true); setNotice(false);
    try {
      if (p.kind === "personal") { if (!personal || records?.conflict) return; await personal.submit(p.command); update(turn.id, { reply: "personalQueued" }); void personal.drain(); return; }
      if (!outbox) return;
      const current = await outbox.load(), confirmed = current.confirmed?.session;
      if (current.items.length || current.owner !== auth?.user.id) throw new Error("LOCAL_CONFLICT");
      if (!confirmed || confirmed.userId !== auth?.user.id || await contextHash(confirmed) !== p.hash
        || (p.kind === "workoutReview" && p.review.conversationId !== conversationId)) return update(turn.id, { reply: "closed", reason: "STALE" });
      await outbox.enqueue(p.operation); update(turn.id, { reply: "queued" }); void outbox.drain();
    } catch { setNotice(true); } finally { flight.current = false; setBusy(false); }
  }

  const text_ = { color: c.text }, muted = { color: c.muted };
  return <KeyboardAvoidingView style={styles.fill} behavior="padding" keyboardVerticalOffset={header}>
    <View style={[styles.switcher, { backgroundColor: c.card }]}>
      {(["quick", "chat"] as const).map(value => {
        const selected = (value === "chat") === chat;
        return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }}
          style={[styles.tab, selected && { backgroundColor: c.primary }]}
          onPress={() => { Keyboard.dismiss(); setMode(value); }}>
          <Text style={[styles.bold, { color: selected ? c.onPrimary : c.text }]}>{t(value === "chat" ? "chatMode" : "quickMode")}</Text>
        </Pressable>;
      })}
    </View>
    <View style={[styles.fill, { display: chat ? "none" : "flex", paddingBottom: insets.bottom }]}>
      <QuickCoach onFocus={() => setMode("quick")} />
    </View>
    {chat && <>
    <CoachHistory history={history} state={snapshot} busy={busy} closeDrafts={() => setTurns(ts => ts.map(x => x.reply === "draft" || x.reply === "personal" ? { ...x, reply: "closed" } : x))} />
    <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEventThrottle={64}
      onScroll={({ nativeEvent: e }) => {
        following.current = e.contentSize.height - e.contentOffset.y - e.layoutMeasurement.height < 80;
      }}
      onContentSizeChange={() => { if (policy.consented && following.current) scroll.current?.scrollToEnd({ animated: false }); }}>
      {!policy.consented && <Card>
        <Text style={[text_, styles.bold]}>{t("coachConsentTitle")}</Text>
        {policy.failed ? <><Text accessibilityRole="alert" style={muted}>{t("aiRecipientUnavailable")}</Text>
          <Button variant="outline" label={t("aiRecipientRetry")} onPress={() => void policy.controller.refresh()} /></> : <>
        <Text style={muted}>{t("coachConsentHint")}</Text>
        {policy.recipient && <Text testID="ai-recipient" style={text_}>{t("aiRecipient", { name: policy.recipient.name, origin: policy.recipient.origin, model: policy.recipient.model })}</Text>}
        {MODEL_DATA.map(d => <Text key={d.id} testID="coach-data-category" style={text_}>· {locale === "en" ? d.en : d.zh}</Text>)}
        <Button label={t("coachConsent")} disabled={policy.loading || !policy.recipient} onPress={() => void policy.controller.change(true)} />
        </>}
      </Card>}
      {policy.consented && snapshot.ready && !snapshot.loading && !turns.length && !text &&
        (["coachSuggestLast", "coachSuggestWeek"] as const).map(key =>
          <Button key={key} variant="outline" label={t(key)} onPress={() => { setText(t(key)); editor.current?.focus(); }} />)}
      {snapshot.older && <Button variant="outline" label={t("coachMore")} disabled={busy || snapshot.loading} onPress={() => void history.older()} />}
      {turns.map(turn => { const p = turn.proposal, draft = p?.kind === "workout" ? p.draft : null, entry = p?.kind === "personal" && p.command.action === "create" ? p.command.entry : null;
        const open = turn.id === draftId && (turn.reply === "draft" || turn.reply === "personal");
        const review = p?.kind === "workoutReview" ? p : null;
        const saved = p?.kind === "personal" ? records?.writes.get(p.command.id) ?? "unknown"
          : p?.kind === "workout" || p?.kind === "workoutReview" ? reviewWriteState(p, state) : "unknown";
        const undoId = p?.kind === "personal" ? records?.undos.get(p.command.id) : null;
        const undo = undoId ? records?.writes.get(undoId) : null;
        const receipt = undo === "saved" ? "quickUndone" : undo === "pending" ? "entryUndoPending"
          : saved === "saved" ? "coachSaved" : saved === "failed" ? "localConflict"
          : saved === "discarded" ? "personalDiscarded" : saved === "rejected" ? "personalPaused"
          : saved === "pending" ? "coachQueued" : turn.reply === "personalQueued" ? "personalUnknown" : "coachReceiptUnknown";
        return <View key={turn.id} testID="coach-turn" aria-busy={!!turn.pending} style={styles.gap}>
        <Text style={[text_, styles.user, { backgroundColor: c.card }]}>{turn.text}</Text>
        {!turn.interrupted && (turn.model || (turn.pending && turn.live)) ?
          <Text style={[muted, styles.origin]}>{t("coachGenerated")}{turn.model ? ` · ${turn.model}` : ""}</Text> : null}
        <Text style={text_}>{turn.interrupted
          ? t(turn.reason === "STOPPED" ? "coachStopped" : turn.reason === "TIMEOUT" ? "coachSlow"
            : turn.reason === "LIMIT" ? "coachLimited" : turn.reason === "AUTH" ? "coachAuth"
            : turn.reason === "RECIPIENT" ? "coachConsentChanged" : "coachFailed")
          : turn.pending ? turn.live || t("coachReplying") : turn.lines?.join("\n")}</Text>
        {turn.interrupted && turn.id === turns.at(-1)?.id &&
          <Button variant="outline" label={t("coachEdit")} disabled={busy || !!text || snapshot.loading}
            onPress={() => editMessage(turn, false)} />}
        {turn.sources?.map(s => <Text key={s.id} style={muted}>{t("coachSource", { topic: sourceTopic(s.topic, locale), from: s.from, to: s.to, count: s.rows.length })}</Text>)}
        {p?.kind === "plan" && <Text style={muted}>{t("coachWebOnly")}</Text>}
        {(turn.reply === "queued" || turn.reply === "personalQueued") && <Text accessibilityRole="alert" style={text_}>{t(receipt)}</Text>}
        {turn.reply === "personalQueued" && <Button variant="outline" label={t("openEntries")} disabled={busy}
          onPress={() => router.push("/history?view=entries")} />}
        {((draft || entry || review) || (!p && ["draft", "personal", "closed"].includes(turn.reply))) && !open && turn.reply !== "queued" && turn.reply !== "personalQueued" && <Text style={muted}>{t(turn.reason === "STALE" ? "coachStale" : turn.reason === "CANCELLED" ? "coachCancelled" : "coachClosed")}</Text>}
        {review && open && <CoachReview proposal={review} disabled={busy || !!state?.items.length} confirm={() => void confirm(turn)} />}
        {entry && open && <Card><Text style={[text_, styles.bold]}>{t("coachRecordDraft")} · {entry.date}</Text>
          {entryLines(entry, locale === "en").map((line, i) => <Text key={i} style={text_}>{line}</Text>)}
          <Button label={t("coachConfirmRecord")} disabled={busy || !!records?.conflict} onPress={() => void confirm(turn)} />
          <Text style={muted}>{t("coachRecordUnknown")}</Text></Card>}
        {draft && open && session && <Card><Text style={[text_, styles.bold]}>{t("coachDraft")}{draft.kind !== "end" ? ` · ${exerciseLabel(session.prescription.exercises.find(e => e.id === draft.exerciseId)?.name ?? "", locale)}` : ""}</Text>
            <DraftLines draft={draft} session={session} />
            <Button label={t("coachConfirm")} disabled={busy} onPress={() => void confirm(turn)} />
            <Text style={muted}>{t("sentenceUnknown")}</Text></Card>}
        {open && <View style={styles.actions}>
          <Button variant="outline" label={t("coachEdit")} disabled={busy || !!text || snapshot.loading}
            onPress={() => editMessage(turn, true)} />
          <Button variant="outline" label={t("coachCancelDraft")} disabled={busy || snapshot.loading}
            onPress={() => { if (!flight.current) update(turn.id, { reply: "closed", reason: "CANCELLED" }); }} />
        </View>}
      </View>; })}
      {personal && records?.conflict && <PersonalConflictCard key={records.conflict.id} queue={personal} item={records.conflict} disabled={busy} />}
      {notice && <Text accessibilityRole="alert" style={text_}>{t("localConflict")}</Text>}
    </ScrollView>
    <View style={[styles.composer, { borderColor: c.border, paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.row}>
      <TextInput ref={editor} style={[styles.input, { color: c.text, borderColor: c.border }]} onFocus={() => setMode("chat")} editable={policy.consented && snapshot.ready && !snapshot.loading} value={text} onChangeText={setText} maxLength={400} multiline
        testID="coach-input" accessibilityLabel={t("coachInput")} placeholder={t(policy.consented ? "coachInput" : "coachLocked")} placeholderTextColor={c.muted} />
      {busy && turns.some(turn => turn.pending)
        ? <Button variant="outline" label={t("coachStop")} disabled={!canStop} onPress={() => controller.current?.abort()} />
        : <Button label={t("coachSend")} disabled={!policy.consented || !snapshot.ready || busy || snapshot.loading || !text.trim()} onPress={() => void send()} />}
      </View>
      {policy.consented && <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
        style={styles.revoke} onPress={() => void policy.controller.change(false)}><Text style={muted}>{t("coachRevoke")}</Text></Pressable>}
    </View>
    </>}
  </KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  switcher: { marginHorizontal: 16, marginVertical: 6, padding: 3, borderRadius: 24, flexDirection: "row" },
  tab: { minHeight: 44, flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 22 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  revoke: { alignSelf: "center", minHeight: 44, justifyContent: "center" },
  content: { paddingHorizontal: 16, paddingVertical: 8, gap: 14 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  gap: { gap: 6 },
  origin: { fontSize: 13, fontWeight: "500" },
  bold: { fontWeight: "600" },
  user: { alignSelf: "flex-end", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, overflow: "hidden" },
  composer: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12, gap: 8 },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16, minHeight: 48, maxHeight: 110 },
});
