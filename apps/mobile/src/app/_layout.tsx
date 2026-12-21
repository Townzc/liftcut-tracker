import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { I18nProvider } from "@/lib/i18n";
import { SessionProvider, useSession } from "@/lib/session";
import { useColors } from "@/lib/theme";
import { DeletionProvider, useDeletion } from "@/lib/deletion-context";
import { ownerRuntime } from "@/lib/owner-runtime";

export default function RootLayout() {
  return <I18nProvider><SessionProvider><DeletionProvider><RootNavigator /></DeletionProvider></SessionProvider></I18nProvider>;
}

function RootNavigator() {
  const { session, loading } = useSession(), colors = useColors();
  const deletion = useDeletion(), router = useRouter(), blocked = ownerRuntime.isBlocked(session?.user.id);
  const waiting = loading || (!deletion.ready && !deletion.error);
  useEffect(() => {
    if (!waiting && (deletion.error || blocked || (!session && deletion.records.size))) router.replace("/delete-account");
  }, [waiting, deletion.error, deletion.records.size, blocked, session, router]);
  // Preserve the launch route while native storage is still reading, not yet failed.
  if (waiting) return null;
  // Keep the explicit landing screen when public routes are added or sorted
  // differently. Never divert a pending deletion to sign-in or the tutorial.
  const deleting = !deletion.ready || !!deletion.error || blocked || (!session && deletion.records.size > 0);
  return <>
    <StatusBar style="auto" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!deleting && !!session} redirectTo={deleting ? "delete-account" : "sign-in"}><Stack.Screen name="(app)" /></Stack.Protected>
      <Stack.Protected guard={!deleting && !session} redirectTo={deleting ? "delete-account" : "(app)"}>
        <Stack.Screen name="sign-in" /><Stack.Screen name="register" />
      </Stack.Protected>
      <Stack.Protected guard={!deleting} redirectTo="delete-account">
        <Stack.Screen name="guide" />
        <Stack.Screen name="auth/callback" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Screen name="delete-account" />
    </Stack>
  </>;
}
