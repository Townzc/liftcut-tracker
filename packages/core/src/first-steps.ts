import { parsePersonalEntry } from "./personal-records";

// Public, fixed examples. No user text, dates, credentials, queues or model calls.
export function guideExamples(en: boolean) {
  const examples = en ? [
    ["Exercise", "Squat 40 kg x 8 reps"], ["Weight", "Weight 65 kg"], ["Lunch", "Lunch noodles"],
  ] : [
    ["训练", "深蹲 40 公斤，8 次"], ["体重", "体重 65 公斤"], ["饮食", "午餐 牛肉面"],
  ];
  return examples.map(([label, text]) => {
    const entry = parsePersonalEntry(text, "2026-01-01", true);
    if (!entry || entry.kind === "preference") throw new Error("INVALID_GUIDE_EXAMPLE");
    const preview = entry.kind === "exercise"
      ? [entry.exerciseName, `${entry.weightKg} kg × ${entry.reps} ${en ? "reps" : "次"}`,
        en ? "No effort rating (RPE) or set count was given. Both stay blank." : "没有提到组数和用力程度（RPE），这两项会留空。"]
      : entry.kind === "body"
        ? [label, `${entry.weightKg} kg`, en ? "No waist measurement was given. It stays blank." : "没有提到腰围，这一项会留空。"]
        : [en ? "Lunch" : "午餐", entry.foodName, en ? "Calories and protein stay blank unless you report them." : "没有提到热量和蛋白质，这两项会留空。"];
    return { label, text, preview };
  });
}

export function guideCopy(en: boolean, mobile: boolean) {
  const places = mobile ? en ? [
    ["Today", "Start a planned workout, log sets and time your rest."],
    ["Coach", "Log a set without a plan. With your consent, AI can review sessions and suggest changes."],
    ["History", "See your calendar and muscle group volume, or check and undo individual entries."],
    ["Settings", "Change language or manage your account. Use the web for plans and PDF reports."],
  ] : [
    ["今日训练", "按计划开练，逐组记录，组间可以计时休息。"],
    ["教练", "没计划也能快速记录。同意后，可请 AI 复盘训练、提出调整建议。"],
    ["历史", "查看训练日历和肌群训练量，也能查找或撤销单独记录。"],
    ["设置", "切换语言、管理账号。制定计划和导出 PDF 请用网页版。"],
  ] : en ? [
    ["Home", "Open your plan, add an entry or review and undo recent entries."],
    ["Agent", "Describe a set or ask about your history. With your consent, AI can review sessions and draft a plan."],
    ["Settings", "Review your records, adjust goals or preview and export a PDF under Your data."],
  ] : [
    ["首页", "查看计划、手动补录，在「最近补录与回执」核对或撤销记录。"],
    ["Agent", "一句话记录，也能问「最近训练」。同意后，可请 AI 复盘、起草计划。"],
    ["设置", "查看记忆、调整目标，在「数据管理」预览并导出 PDF。"],
  ];
  return en ? {
    places, name: "Getting started", skip: "Skip", back: "Back", practice: "Practice only · Nothing is saved or sent to AI",
    titles: ["Start with one sentence", "Check the details", "Find your way around"],
    notes: ["Choose an example to see how LiftCut logs a workout, weight or meal.", "In your log you can edit or cancel before confirming.", "Practice complete. Your records are unchanged."],
    actions: ["Preview example", "Confirm example"], replay: "Try again",
  } : {
    places, name: "新手教程", skip: "跳过", back: "上一步", practice: "仅供练习，不保存，也不发给 AI",
    titles: ["先从一句话开始", "核对后再确认", "接下来，去哪儿？"],
    notes: ["选个例子，试试怎么记训练、体重和饮食。", "实际记录时，数字不对可以修改，也可以取消。", "练习完成，示例没有写入你的记录。"],
    actions: ["预览示例", "确认示例"], replay: "再试一次",
  };
}
