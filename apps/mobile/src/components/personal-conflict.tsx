import { useRef, useState } from "react";
import { Text } from "react-native";
import { entryLines } from "@liftcut/core/personal-records";
import { useI18n } from "@/lib/i18n";
import { useColors } from "@/lib/theme";
import type { PersonalConflict, PersonalQueue } from "@/lib/personal-queue";
import { Button, Card } from "./ui";

export function PersonalConflictCard({ queue, item, disabled }: { queue: PersonalQueue; item: PersonalConflict; disabled: boolean }) {
  const { t, locale } = useI18n(), colors = useColors();
  const [check, setCheck] = useState<PersonalConflict | null>(null);
  const [failed, setFailed] = useState(false), [busy, setBusy] = useState(false);
  const flight = useRef(false);
  const muted = { color: colors.muted }, text = { color: colors.text };
  async function discard() {
    if (flight.current || check !== item || disabled) return;
    flight.current = true;
    setBusy(true); setFailed(false);
    try {
      await queue.discard(item);
      void queue.drain();
    } catch { setFailed(true); }
    finally { flight.current = false; setBusy(false); setCheck(null); }
  }
  return <Card>
    <Text accessibilityRole="alert" style={text}>{t("personalBlocked")}</Text>
    {item.entry && <Text style={text}>{[item.entry.date, ...entryLines(item.entry, locale === "en")].join("\n")}</Text>}
    {failed && <Text accessibilityRole="alert" style={muted}>{t("personalDiscardFailed")}</Text>}
    {check === item ? <>
      <Text style={muted}>{t("personalDiscardCheck")}</Text>
      <Button label={t("coachCancel")} disabled={busy} onPress={() => setCheck(null)} />
      <Button label={t("personalDiscardConfirm")} variant="outline" disabled={busy || disabled} onPress={() => void discard()} />
    </> : <Button label={t("personalDiscard")} disabled={busy || disabled} variant="outline" onPress={() => setCheck(item)} />}
  </Card>;
}
