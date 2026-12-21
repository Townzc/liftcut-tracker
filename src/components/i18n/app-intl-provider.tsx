"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { appMessages } from "@/i18n/messages";
import { useUIStore } from "@/store/use-ui-store";

export function AppIntlProvider({ children }: { children: ReactNode }) {
  const preference = useUIStore((state) => state.language);
  const path = usePathname();
  const requested = useSearchParams().get("lang");
  // Public hand-offs from the app should not change the browser's saved language.
  const language = (path === "/register" || path === "/forgot-password" || path === "/guide") &&
    (requested === "zh-CN" || requested === "en") ? requested : preference;

  return (
    <NextIntlClientProvider locale={language} messages={appMessages[language]} timeZone="Asia/Shanghai">
      {children}
    </NextIntlClientProvider>
  );
}
