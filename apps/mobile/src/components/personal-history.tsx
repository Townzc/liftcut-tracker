import { entryLines, personalEntrySchema } from "@liftcut/core/personal-records";
import type { Session } from "@supabase/supabase-js";
import { randomUUID } from "expo-crypto";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { PersonalConflictCard } from "@/components/personal-conflict";
import { Button, Card } from "@/components/ui";
import { getJson } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ownerRuntime } from "@/lib/owner-runtime";
import type { PersonalQueue } from "@/lib/personal-queue";
import { useColors } from "@/lib/theme";
import { useWorkout } from "@/lib/workout";

// Discard original messages and model metadata. This screen needs just the confirmed
// facts and their identifiers, in server order. Never merge these into plan volume.
const rowsSchema = z.array(z.object({
  id: z.uuid(), entry: personalEntrySchema, undo: z.object({ id: z.uuid() }).nullable(),
}));
type Rows = z.infer<typeof rowsSchema>;

export function PersonalHistory({ auth }: { auth: Session }) {
  const { personal } = useWorkout();
  if (!personal || personal.owner !== auth.user.id) return null;
  return <Receipts key={personal.owner} auth={auth} queue={personal} />;
}

function Receipts({ auth, queue }: { auth: Session; queue: PersonalQueue }) {
  const { t, locale } = useI18n(), c = useColors(), ink = { color: c.text }, muted = { color: c.muted };
  const status = useSyncExternalStore(queue.subscribe, queue.snapshot, queue.snapshot);
  const [read, setRead] = useState<{ revision: number; rows: Rows | null } | null>(null);
  const [limit, setLimit] = useState(10), [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState(""), [error, setError] = useState("");
  const lock = useRef(false), [busy, setBusy] = useState(false);
  const pending = Array.from(status.writes.values()).includes("pending");
  const revision = retry + Array.from(status.writes.values()).filter(s => s === "saved").length;
  const rows = read?.rows, failed = read?.revision === revision && rows === null;

  useFocusEffect(useCallback(() => {
    let live = true;
    setSelected("");
    if (!ownerRuntime.isBlocked(queue.owner)) {
      void ownerRuntime.run(queue.owner, signal => getJson("/api/personal-records", auth, rowsSchema, fetch, signal))
        .then(list => { if (live) setRead({ revision, rows: list }); })
        .catch(() => { if (live) setRead({ revision, rows: null }); });
    }
    return () => { live = false; };
  }, [queue, auth, revision]));

  async function undo(recordId: string) {
    if (lock.current || selected !== recordId || queue.snapshot().undos.has(recordId) || ownerRuntime.isBlocked(queue.owner)) return;
    lock.current = true;
    setBusy(true); setError("");
    try {
      await queue.submit({ id: randomUUID(), action: "undo", recordId });
      setSelected(""); void queue.drain();
    } catch { setError(recordId); }
    finally { setBusy(false); lock.current = false; }
  }

  return <ScrollView contentContainerStyle={styles.content} testID="entry-history">
    {status.conflict && <PersonalConflictCard key={status.conflict.id} queue={queue} item={status.conflict} disabled={busy} />}
    {pending && <Text style={muted}>{t("quickPending")}</Text>}
    {failed ? <Card>
      <Text accessibilityRole="alert" style={ink}>{t("entriesFailed")}</Text>
      <Button label={t("retry")} variant="outline" onPress={() => setRetry(n => n + 1)} />
    </Card> : !rows ? <Text style={muted}>{t("loading")}</Text> : !rows.length
      ? !pending && !status.conflict && <Text style={muted}>{t("entriesEmpty")}</Text>
      : <>
        <Text style={muted}>{t("entriesHint")}</Text>
        {rows.slice(0, limit).map(row => {
          const undoId = status.undos.get(row.id);
          const action = undoId ? status.writes.get(undoId) : null;
          const voided = !!row.undo || action === "saved";
          const lines = entryLines(row.entry, locale === "en");
          return <View key={row.id} testID={`entry-${row.id}`}>
            <Card>
              <View style={styles.row}>
                <Text style={muted}>{row.entry.date}</Text>
                {voided && <Text style={muted}>{t("entryUndone")}</Text>}
              </View>
              {lines.map((line, i) => <Text key={i} style={[voided ? muted : ink, i === 0 && styles.heading]}>{line}</Text>)}
              {!voided && (action === "pending" ? <Text style={ink}>{t("entryUndoPending")}</Text>
                : selected === row.id ? <>
                  <Text style={muted}>{t("entryUndoCheck")}</Text>
                  {error === row.id && <Text accessibilityRole="alert" style={ink}>{t("entryUndoFailed")}</Text>}
                  <Button label={t("entryUndoConfirm")} disabled={busy || !!status.conflict} onPress={() => void undo(row.id)} />
                  <Button variant="outline" label={t("coachCancel")} disabled={busy} onPress={() => setSelected("")} />
                </> : <View style={styles.end}>
                  <Button variant="outline" label={t("undo")} disabled={busy || !!status.conflict || pending}
                    onPress={() => { setError(""); setSelected(row.id); }} />
                </View>)}
            </Card>
          </View>;
        })}
        {rows.length > limit && <Button variant="outline" label={t("entriesMore")} onPress={() => setLimit(n => n + 10)} />}
      </>}
  </ScrollView>;
}
const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 48 },
  heading: { fontSize: 17, fontWeight: "600" },
  row: { flexDirection: "row", gap: 8, justifyContent: "space-between", flexWrap: "wrap" },
  end: { alignSelf: "flex-end" },
});
