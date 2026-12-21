import type { CoachHistoryClient, HistoryState } from "@liftcut/core/coach-history-client";
import { useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card } from "./ui";
import { useI18n } from "@/lib/i18n";
import { useColors } from "@/lib/theme";

export function CoachHistory({ history, state, busy, closeDrafts }: { history: CoachHistoryClient; state: HistoryState; busy: boolean; closeDrafts: () => void }) {
  const { t } = useI18n(), c = useColors(), [open, setOpen] = useState(false), [removing, setRemoving] = useState<string | null>(null);
  const disabled = busy || state.loading || !state.ready;
  const close = () => { setOpen(false); setRemoving(null); };
  const action = (label: string, blocked: boolean, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked }} disabled={blocked}
      style={styles.action} onPress={onPress}>
      <Text style={{ color: blocked ? c.muted : c.text, fontWeight: "600", fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
  const failed = !!state.error || state.sync === "offline" || state.sync === "error";
  const synced = state.ready && !failed && state.sync === "saved";
  return <View testID={synced ? "coach-history-synced" : undefined} style={styles.header}>
    <View style={styles.row}>
      {action(t("coachHistory"), busy, () => {
        if (open) return close();
        Keyboard.dismiss(); setOpen(true); void history.refreshList();
      })}
      {action(t("coachNew"), disabled, () => { closeDrafts(); history.newConversation(); close(); })}
    </View>
    {(!state.ready || failed) && <Text testID="coach-history-status" accessibilityLiveRegion="polite" style={[styles.status, { color: c.muted }]}>
      {t(!state.ready ? "loading" : state.error === "LOCAL_STORAGE" ? "coachStorageError" : "coachHistoryError")}
    </Text>}
    {failed && action(t("retry"), disabled, () => { void history.flush(); void history.refreshList(); })}
    {open && <ScrollView style={styles.list} keyboardShouldPersistTaps="handled" testID="coach-history-list">
      {removing ? <Card>
        <Text style={{ color: c.text }}>{state.threads.find(thread => thread.id === removing)?.title}</Text>
        <Text style={{ color: c.text }}>{t("coachDeleteHint")}</Text>
        <Button label={t("coachDeleteConfirm")} disabled={disabled} onPress={() => {
          closeDrafts(); void history.remove(removing).then(() => setRemoving(null));
        }} />
        <Button variant="outline" label={t("coachCancel")} onPress={() => setRemoving(null)} />
      </Card> : <>
        {!state.threads.length && !failed && <Text style={{ color: c.muted }}>{t(state.loading ? "loading" : "coachNoThreads")}</Text>}
        {state.threads.map(chat => <Card key={chat.id}>
          <Button variant="outline" label={chat.title} disabled={disabled} onPress={() => {
            closeDrafts(); void history.select(chat.id).then(close);
          }} />
          {action(t("coachDelete"), disabled, () => setRemoving(chat.id))}
        </Card>)}
        {state.next && <Button variant="outline" label={t("coachMore")} disabled={disabled} onPress={() => void history.refreshList(true)} />}
      </>}
    </ScrollView>}
  </View>;
}
const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 4, maxHeight: "54%" },
  row: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
  action: { minHeight: 44, justifyContent: "center", alignItems: "center", paddingHorizontal: 4 },
  status: { fontSize: 12 },
  list: { flexShrink: 1, marginTop: 4 },
});
