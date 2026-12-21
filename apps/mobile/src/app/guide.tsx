import { guideCopy, guideExamples } from "@liftcut/core/first-steps";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useColors } from "@/lib/theme";

export default function Guide() {
  const { session } = useSession(), { locale } = useI18n(), c = useColors(), en = locale === "en";
  const [step, setStep] = useState(0), [selected, select] = useState(0);
  const guide = guideCopy(en, true), examples = guideExamples(en), sample = examples[selected];
  const ink = { color: c.text }, muted = { color: c.muted };
  const exit = () => router.canGoBack() ? router.back() : router.replace(session ? "/" : "/sign-in");
  const finish = () => session ? router.replace("/coach?mode=quick", { withAnchor: true }) : exit();
  return <SafeAreaView style={styles.fill}>
    <ScrollView key={step} contentContainerStyle={styles.content} testID="guide-page">
      <View style={styles.row}>
        <Text style={[ink, styles.brand]}>liftcut.</Text>
        <Pressable accessibilityRole="button" style={styles.action} onPress={exit} testID="guide-exit">
          <Text style={muted}>{step === 2 ? en ? "Close" : "关闭" : guide.skip}</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        <Text style={muted}>{guide.name}　{step + 1} / 3</Text>
        {[0,1,2].map(i => <View key={i} style={[styles.bar, { backgroundColor: i <= step ? c.text : c.border }]} />)}
      </View>
      <Text accessibilityRole="header" style={[styles.title, ink]}>{guide.titles[step]}</Text>
      <Text style={[styles.body, muted]}>{guide.notes[step]}</Text>
      {step === 0 ? <>
        <View style={styles.wrap}>
          {examples.map((example, i) => <Pressable key={example.label} accessibilityRole="button"
            accessibilityState={{ selected: i === selected }} onPress={() => select(i)}
            style={[styles.choice, { borderColor: i === selected ? c.primary : c.border, backgroundColor: i === selected ? c.primary : c.background }]}>
            <Text style={{ color: i === selected ? c.onPrimary : c.text }}>{example.label}</Text>
          </Pressable>)}
        </View>
        <Card style={styles.example}><Text style={[ink, styles.sentence]}>{sample.text}</Text></Card>
      </> : step === 1 ? <Card>
        <Text style={[muted, styles.body]}>{sample.text}</Text>
        <Text style={[ink, styles.sentence]}>{sample.preview[0]}</Text>
        <Text style={[ink, styles.title]} testID="guide-value">{sample.preview[1]}</Text>
        <Text style={[muted, styles.body]}>{sample.preview[2]}</Text>
      </Card> : guide.places.map(([name, note]) => <View key={name}>
        <Text style={[ink, styles.sentence]}>{name}</Text>
        <Text style={[muted, styles.body]}>{note}</Text>
      </View>)}
      {step < 2 && <Text style={[styles.center, muted]}>{guide.practice}</Text>}
      <Button label={step === 2 ? session ? en ? "Open quick log" : "去快速记录" : en ? "Go to sign in" : "去登录" : guide.actions[step]}
        onPress={step === 2 ? finish : () => setStep(step + 1)} />
      {step > 0 && <Pressable style={styles.action} accessibilityRole="button" onPress={() => setStep(0)}>
        <Text style={[styles.center, muted]}>{step === 2 ? guide.replay : guide.back}</Text>
      </Pressable>}
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", padding: 22, gap: 16, width: "100%", alignSelf: "center", maxWidth: 520 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "space-between" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { flexGrow: 1, minHeight: 48, borderWidth: 1, borderRadius: 24, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  brand: { fontWeight: "800", fontSize: 22, letterSpacing: -1 },
  title: { fontWeight: "700", fontSize: 25 },
  sentence: { fontWeight: "600", fontSize: 18 },
  body: { fontSize: 15, lineHeight: 23 },
  bar: { flex: 1, height: 4, borderRadius: 3 },
  example: { minHeight: 128, alignItems: "center", justifyContent: "center" },
  action: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
});
