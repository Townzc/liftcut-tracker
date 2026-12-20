// A literal number can describe somebody else or a future intention. Never
// use a model-selected substring to decide whose achievement it describes.
export function describesOtherOrFuture(input: string): boolean {
  const text = input.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  const zh = text.replaceAll(" ", "");
  return /明[天早晚日]|后天|下(?:周|个月|星期|次|一组准备)|等会|稍后|一会儿|待会|等下|晚点|将[要会]|打算|准备(?:要|做|练|去|试|下|吃|喝)|预计|想(?:要)?试/.test(zh)
    || /\b(?:tomorrow|later|next (?:time|week|month)|going to|planning to|will (?:try|do|eat|train|have)|i'll (?:try|do|eat|train|have))\b/.test(text)
    || /(?:^|[^和跟与陪])(?:我(?:的)?|他(?:的)?|她(?:的)?)?(?:室友|同学|同事|朋友|男友|女友|家人|妈妈|爸爸|弟弟|妹妹|姐姐|哥哥|队友|学员)(?:的|刚|今天|昨天|早|午|晚|中午|这|体重|腰围|称|秤|量|练|做|吃|喝|举|深蹲|卧推|硬拉|体测|[，,:])/.test(zh)
    || /(?:^|[,。!])(?:他|她|别人|人家)(?:的|今天|昨天|刚|练|做|体重|腰围|吃|喝|称|量|深蹲|卧推|硬拉)/.test(zh)
    || /\b(?:(?:my|his|her|their) (?:friend|roommate|partner|brother|sister|mom|dad|wife|husband|client|teammate)|(?:he|she|they) (?:did|ate|had|weighs?|weighed|squatted)|(?:his|her|their) (?:body ?weight|waist|squat|lunch|dinner|breakfast))\b/.test(text);
}

// A record represents one meal. Synonyms such as 中午/午餐 can coexist,
// but a tool must not pair a breakfast food with the lunch label.
const mealNames = [
  /早餐|早饭|早上|\bbreakfast\b/i,
  /午餐|午饭|中午|\blunch\b/i,
  /晚餐|晚饭|晚上|\bdinner\b/i,
  /加餐|零食|\bsnack\b/i,
];
export function mixesMeals(text: string): boolean {
  const value = text.normalize("NFKC");
  return mealNames.filter(pattern => pattern.test(value)).length > 1;
}

// Only a direct reference to the previous report can reuse its values.
// A fresh report ("刚才午餐吃了面，帮我记一下") must supply its own fields.
export function refersToReport(text: string, kind: "body" | "food"): boolean {
  const value = text.normalize("NFKC").trim().toLowerCase().replace(/[。.!,]+$/g, "");
  const reference = kind === "food"
    ? "(?:刚才|刚刚|上面|前面|上一条|上条|这条|那条|这份|那份|这顿|那顿)(?:的)?(?:早餐|午餐|晚餐|加餐|早饭|午饭|晚饭|饭|饮食)?"
    : "(?:刚才|刚刚|上面|前面|上一条|上条|这条|那条)(?:的)?(?:体重|腰围|数|数字|数据|测量|测量结果)?";
  const save = "(?:请)?(?:帮我)?(?:记录|记|保存|补记)(?:一下|下来|上|下)?";
  return new RegExp("^(?:" + save + reference + "|(?:请)?(?:帮我)?把?" + reference + save + ")$").test(value.replaceAll(" ", ""))
    || (kind === "food"
      ? /^(?:please )?(?:log|save|record) (?:that|this|it|the previous)(?: meal| breakfast| lunch| dinner| snack)?$/.test(value)
      : /^(?:please )?(?:log|save|record) (?:that|this|it|the previous)(?: measurement| weight| waist)?$/.test(value));
}
