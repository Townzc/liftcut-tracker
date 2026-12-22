import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useEffect, useState } from "react";
import { Link } from "expo-router";
import { Button, Card } from "@/components/ui";
import { PrivacyLink, SupportLink } from "@/components/support-link";
import { useRecipientConsent } from "@/lib/use-recipient-consent";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { useColors } from "@/lib/theme";
import { deletionApi } from "@/lib/deletion-api";
import { useDeletion } from "@/lib/deletion-context";
import { mobileDeletionAccess } from "@/lib/deletion-access";

function MemoryPreferences({ owner }: { owner: string }) {
  const { t } = useI18n(), c = useColors(), policy = useRecipientConsent(owner);
  return <>
    <Text style={{ color: c.muted, lineHeight: 22 }}>{t("memoryScope")}</Text>
    {policy.loading ? <Text style={{ color: c.muted }}>{t("loading")}</Text> : policy.failed ? <>
      <Text accessibilityRole="alert" style={{ color: c.text }}>{t("aiRecipientUnavailable")}</Text>
      <Button label={t("aiRecipientRetry")} variant="outline" onPress={() => void policy.controller.refresh()} />
    </> : policy.consented
      ? <Button label={t("coachRevoke")} variant="outline" onPress={() => void policy.controller.change(false)} />
      : <Link href="/coach?mode=chat" style={{ color: c.text, paddingVertical: 14 }}>{t("coachEnable")} ›</Link>}
  </>;
}

export default function Settings() {
  const [expanded, setExpanded] = useState(false);
  const { t, choice, choose } = useI18n(), { session } = useSession(), c = useColors();
  const deletion = useDeletion(), [available, setAvailable] = useState(false);
  const owner = session?.user.id, access = mobileDeletionAccess(available, owner ? deletion.records.get(owner) : undefined, owner);
  useEffect(() => { let alive = true; void deletionApi().available().then(v => { if (alive) setAvailable(v); }).catch(() => {}); return () => { alive = false; }; }, []);
  return <ScrollView contentContainerStyle={styles.content}>
    <Card>
      <Text style={[styles.heading, { color: c.text }]}>{t("language")}</Text>
      <View style={styles.row}>
        {(["system", "zh-CN", "en"] as const).map(option => <View key={option} style={styles.choice}>
          <Button variant={choice === option ? "primary" : "outline"} label={option === "system" ? t("followSystem") : option === "zh-CN" ? "中文" : "English"} onPress={() => choose(option)} />
        </View>)}
      </View>
    </Card>
    <Card>
      <Text style={[styles.heading, { color: c.text }]}>{t("account")}</Text>
      <Text style={{ color: c.text }}>{session?.user.email ?? "—"}</Text>
      {access.showEntry && <Link href="/delete-account" style={{ color: c.text, paddingVertical: 12 }}>{t("deleteAccount")} ›</Link>}
    </Card>
    {owner && <Card>
      <Pressable accessibilityRole="button" accessibilityLabel={t("memorySettings")} accessibilityState={{ expanded }}
        style={styles.memory} onPress={() => setExpanded(value => !value)}>
        <Text style={[styles.heading, { color: c.text }]}>{t("memorySettings")}</Text>
        <Text accessible={false} style={{ color: c.muted, fontSize: 20 }}>{expanded ? "−" : "+"}</Text>
      </Pressable>
      {expanded && <MemoryPreferences key={owner} owner={owner} />}
    </Card>}
    <Link href="/guide" style={{ color: c.text, fontSize: 16, textAlign: "center", paddingVertical: 14 }}>{t("guide")} ›</Link>
    <Button variant="outline" label={t("signOut")} onPress={() => void supabase?.auth.signOut()} />
    <SupportLink />
    <PrivacyLink />
  </ScrollView>;
}
const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  heading: { fontSize: 18, fontWeight: "600" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { flexGrow: 1 },
  memory: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
