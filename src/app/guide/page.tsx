import type { Metadata } from "next";
import { FirstSteps } from "@/components/onboarding/first-steps";

const title = "LiftCut 新手教程 · 一句话记录训练";
const description = "免注册试记一次训练、体重或饮食。先预览，再确认，练习数据不会保存。";
export const metadata: Metadata = {
  title: { absolute: title }, description, alternates: { canonical: "/guide" },
  openGraph: { title, description, type: "website", url: "/guide", siteName: "LiftCut" },
};

export default function Guide() {
  return <FirstSteps />;
}
