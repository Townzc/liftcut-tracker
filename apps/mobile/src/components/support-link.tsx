import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import * as Linking from "expo-linking";
import { useI18n } from "@/lib/i18n";
import { useColors } from "@/lib/theme";

const labels = {
  support: ["support", "supportOpenFailed"],
  privacy: ["privacy", "privacyOpenFailed"],
  register: ["webSignUp", "webSignUpFailed"],
  "forgot-password": ["webRecovery", "webRecoveryFailed"],
} as const;

function PublicLink({ page }: { page: keyof typeof labels }) {
  const { locale, t } = useI18n(), c = useColors();
  const [failed, setFailed] = useState(false);
  async function open() {
    setFailed(false);
    // Only the explicit UI locale crosses into the browser, never account or record data.
    try { await Linking.openURL(`https://www.liftcuttracker.com/${page}?lang=${locale}`); }
    catch { setFailed(true); }
  }
  return <View>
    <Pressable accessibilityRole="link" onPress={() => void open()}
      style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: c.text, textDecorationLine: "underline", fontSize: 16 }}>{t(labels[page][0])}</Text>
    </Pressable>
    {failed && <Text accessibilityRole="alert" style={{ color: c.muted, lineHeight: 22 }}>{t(labels[page][1])}</Text>}
  </View>;
}

export function SupportLink() { return <PublicLink page="support" />; }
export function PrivacyLink() { return <PublicLink page="privacy" />; }
export function RecoveryLink() { return <PublicLink page="forgot-password" />; }
export function WebSignUpLink() { return <PublicLink page="register" />; }
