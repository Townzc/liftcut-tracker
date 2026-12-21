import type { CoachProposal } from "@liftcut/core/coach-contract";
import { exerciseLabel } from "@liftcut/core/exercise-display";
import { entryLines, needsPerSetReps, parsePersonalEntry } from "@liftcut/core/personal-records";
import { localDateAt } from "@liftcut/core/today";
import { operationBody, projectOutbox } from "@liftcut/core/workout-outbox";
import { randomUUID } from "expo-crypto";
import { getCalendars } from "expo-localization";
import { router } from "expo-router";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from "react-native";
import { PersonalConflictCard } from "@/components/personal-conflict";
import { DraftLines, sentencePreview } from "@/components/sentence-entry";
import { Button, Card } from "@/components/ui";
import { reviewWriteState } from "@/lib/coach-review";
import { contextHash } from "@/lib/context-hash";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import { useColors } from "@/lib/theme";
import { useWorkout } from "@/lib/workout";

type Preview = Extract<CoachProposal, { kind: "personal" | "workout" }>;
const empty = () => null;
const idle = () => () => {};

/** A private composer. Neither typing nor previewing enters the chat transcript. */
export function QuickCoach({ onFocus }: { onFocus: () => void }) {
  const { t, locale } = useI18n(), c = useColors(), { outbox, state, personal } = useWorkout();
  const records = useSyncExternalStore(personal?.subscribe ?? idle, personal?.snapshot ?? empty, empty);
  const [text, setText] = useState(""), [draft, setDraft] = useState<Preview | null>(null);
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState<MessageKey | null>(null);
  const lock = useRef(false), input = useRef<TextInputInstance>(null);
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (!settling) return;
    const timer = setTimeout(() => setSettling(false), 400);
    return () => clearTimeout(timer);
  }, [settling]);
  const session = state && projectOutbox(state).data?.session;
  const active = session?.status === "active" ? session : null;
  const entry = draft?.kind === "personal" ? draft.command.entry : null;
  const workout = draft?.kind === "workout" ? draft : null;
  const movement = workout?.draft.kind !== "end" ? workout?.draft.exerciseId : null;
  const undo = draft?.kind === "personal" ? records?.undos.get(draft.command.id) : undefined;
  const saved = draft?.kind === "personal" ? records?.writes.get(undo || draft.command.id)
    : workout ? reviewWriteState(workout, state) : null;
  const undone = workout && state?.confirmed?.receipts?.some(r => r.id === operationBody(workout.operation).id && r.undo);
  const receipt = undone || (undo && saved === "saved") ? "quickUndone" : saved === "saved" ? "coachSaved"
    : saved === "pending" ? "coachQueued" : saved === "failed" ? "localConflict" : saved === "rejected" ? "personalPaused"
    : saved === "discarded" ? "personalDiscarded" : entry ? "personalUnknown" : "coachReceiptUnknown";

  function edit(value: string) {
    setText(value); setDraft(null); setNotice(null); setQueued(false);
  }
  async function run(action: "preview" | "save" | "undo") {
    if (lock.current || !personal || !outbox) return;
    lock.current = true; setBusy(true); setNotice(null); Keyboard.dismiss();
    try {
      if (action === "preview") {
        const line = text.trim(), anchorDate = localDateAt(new Date(), getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
        const fact = parsePersonalEntry(line, anchorDate, !active && !state?.items.some(i => i.action === "start"));
        if (fact) return setDraft({ kind: "personal", command: { action: "create", id: randomUUID(),
          text: line, anchorDate, entry: fact, source: "conversation" } });
        if (active) {
          const { result, command } = await sentencePreview(active, line);
          if (result.status === "clarify") return setNotice(`clarify_${result.reason}` as MessageKey);
          if (result.status === "draft" && command) return setDraft({ kind: "workout", session: active, hash: command.contextHash,
            draft: result.draft, operation: { action: "apply", body: command } });
          if (result.status === "draft" && result.draft.kind === "end") return setNotice("quickEnd");
        }
        return setNotice(!active && needsPerSetReps(line) ? "quickPerSet" : "quickMissing");
      }
      if (!draft) return;
      if (action === "undo") {
        if (draft.kind !== "personal" || !queued || undo || saved !== "saved") return;
        const id = randomUUID();
        await personal.submit({ id, action: "undo", recordId: draft.command.id });
        void personal.drain(); return;
      }
      if (queued) return;
      const latest = await outbox.load(), current = projectOutbox(latest).data?.session;
      if (draft.kind === "workout") {
        if (!current || current.status !== "active" || await contextHash(current) !== draft.hash) {
          setDraft(null); return setNotice("quickStale");
        }
        await outbox.enqueue(draft.operation);
      } else {
        if (entry?.kind === "exercise" && (current?.status === "active" || latest.items.some(i => i.action === "start"))) {
          setDraft(null); return setNotice("quickStale");
        }
        await personal.submit(draft.command); void personal.drain();
      }
      // A second tap on Confirm must never dismiss a receipt or hit Undo
      // while a dynamic font or a translated label changes the layout.
      setSettling(true);
      setQueued(true);
    } catch { setNotice("localConflict"); }
    finally { lock.current = false; setBusy(false); }
  }

  const ink = { color: c.text }, muted = { color: c.muted };
  const first = active?.prescription.exercises[0];
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    {!draft ? <>
      <Text style={[ink, styles.title]}>{t("quickTitle")}</Text>
      <TextInput testID="quick-log-input" ref={input} editable={!busy} multiline maxLength={400} value={text} onFocus={onFocus} onChangeText={edit}
        accessibilityLabel={t("quickInput")} placeholder={t("quickExample")} placeholderTextColor={c.muted}
        style={[ink, styles.input, { backgroundColor: c.card, borderColor: c.border }]} />
      {!text && <View style={styles.row}>
        {[first ? exerciseLabel(first.name, locale) : t("quickTraining"), t("quickWeight"), t("quickMeal")].map((label, i) =>
          <Button key={i} variant="outline" label={label} onPress={() => {
            onFocus(); edit((i === 0 && first ? first.name : label) + " "); input.current?.focus();
          }} />)}
      </View>}
      <Button disabled={!text.trim() || busy || !state} label={t("quickPreview")} onPress={() => void run("preview")} />
      <Text style={muted}>{t("quickHint")}</Text>
      {Array.from(records?.writes.values() ?? []).includes("pending") && <Text style={muted}>{t("quickPending")}</Text>}
    </> : <Card>
      <Text style={muted}>{text.trim()}</Text>
      <Text style={[ink, styles.heading]}>{entry ? entry.date : t("quickActive") + " · " +
        exerciseLabel(workout?.session.prescription.exercises.find(e => e.id === movement)?.name ?? "", locale)}</Text>
      {entry?.kind === "exercise" && <Text style={muted}>{t("quickStandalone")}</Text>}
      {entry && entryLines(entry, locale === "en").map((line, i) => <Text key={i} style={ink}>{line}</Text>)}
      {workout && <DraftLines draft={workout.draft} session={workout.session} />}
      <Text style={muted}>{t("coachRecordUnknown")}</Text>
      {queued ? <>
        <View style={styles.status}><Text accessibilityRole="alert" style={[ink, styles.heading]}>{t(receipt)}</Text></View>
        <View style={styles.row}>
          <Button disabled={busy || settling} label={t("quickNext")} onPress={() => edit("")} />
          {entry && !undo && saved === "saved" && <Button disabled={busy || settling || !!records?.conflict} variant="outline"
            label={t("quickUndo")} onPress={() => void run("undo")} />}
        </View>
        {entry && saved === "saved" && <Button variant="outline" disabled={busy || settling} label={t("openEntries")}
          onPress={() => router.push("/history?view=entries")} />}
        {workout && receipt === "coachSaved" && <Text style={muted}>{t("quickWorkoutUndo")}</Text>}
      </> : <>
        <Button disabled={busy || (!!entry && !!records?.conflict)} label={t("coachConfirm")} onPress={() => void run("save")} />
        <View style={styles.row}>
          <Button disabled={busy} variant="outline" label={t("quickEdit")} onPress={() => edit(text)} />
          <Button disabled={busy} variant="outline" label={t("coachCancel")} onPress={() => edit("")} />
        </View>
      </>}
    </Card>}
    {notice && <Text accessibilityRole="alert" style={ink}>{t(notice)}</Text>}
    {personal && records?.conflict && <PersonalConflictCard key={records.conflict.id} queue={personal} item={records.conflict} disabled={busy} />}
  </ScrollView>;
}
const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  title: { fontSize: 23, fontWeight: "700" },
  heading: { fontSize: 18, fontWeight: "600" },
  status: { minHeight: 48, justifyContent: "center" },
  input: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 17, minHeight: 100, maxHeight: 160, textAlignVertical: "top" },
});
