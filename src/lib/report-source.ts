import { recordDate } from "@liftcut/core/personal-records";

const normalized = (s: string) => s.normalize("NFKC").trim().toLowerCase().replace(/[’‘]/g, "'");
const relative = new Map([
  ...["今天","今日","现在","刚刚","今早","今早上","今晨","今天早上","今天中午","今天晚上","今晚","刚才",
    "today","now","just now","this morning"].map(v => [v, 0] as const),
  ...["昨天","昨晚","昨日","昨早","昨晨","昨天早上","昨天中午","昨天晚上","yesterday","yesterday morning",
    "last night"].map(v => [v, -1] as const),
  ...["前天","前晚","the day before yesterday","day before yesterday"].map(v => [v, -2] as const),
]);

export function resolveReportDay(span: string, anchor: string): string | null {
  const value = normalized(span), offset = relative.get(value);
  if (!recordDate.safeParse(anchor).success) return null;
  if (offset !== undefined) {
    const date = new Date(anchor + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  }
  const parts = /^(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]?$/.exec(value);
  const day = parts ? [parts[1] ?? anchor.slice(0,4), parts[2].padStart(2,"0"), parts[3].padStart(2,"0")].join("-") : value;
  return recordDate.safeParse(day).success && day <= anchor ? day : null;
}

// Compare the entire report, including dates the tool did not quote. Match
// longer phrases first: "day before yesterday" must not match "yesterday".
const dayPattern = /\d{4}-\d{2}-\d{2}|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]?|前[天晚]|昨[天晚日早晨]|今[天晚日早晨]|\b(?:(?:the )?day before yesterday|yesterday|last night|today|this morning)\b/g;
const unsupportedDay = /[上本下这]个?(?:周|星期|礼拜|月)|去年|前年|大前天|[一二三四五六七八九十两\d]+天[前后]|周[一二三四五六日天]|星期[一二三四五六日天]|\d+[年月日号]|(?:\d{4}\s*[-/]\s*\d{1,2}\s*[-/]\s*\d{1,2}|\d{1,2}\s*[-/]\s*\d{1,2}\s*[-/]\s*\d{4})|\b(?:last (?:week|month|year)|(?:days?|weeks?|months?) ago|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i;
export function matchesReportDay(input: string, date: string, anchor: string): boolean {
  if (/大前天|大前晚/.test(input)) return false;
  let valid = true;
  const rest = normalized(input).replace(dayPattern, span => {
    if (resolveReportDay(span, anchor) !== date) valid = false;
    return " ";
  });
  return valid && !unsupportedDay.test(rest);
}

// Active-session tools cannot backdate sets. Do not confuse the exercise
// name "Bodyweight squat" with a report of the user's own body weight.
export function conflictsWithWorkout(text: string, allowPast: boolean): boolean {
  const value = normalized(text);
  return /体重|腰围|\b(?:body weight(?! squat)|waist|weigh(?:s|ed)?)\b/i.test(value)
    || (!allowPast && (unsupportedDay.test(value) || /昨[天晚日早晨]|前[天晚]|\d{4}-\d{2}-\d{2}|\b(?:last night|yesterday|last workout)\b/i.test(value)));
}

// A new report does not authorize the model to fetch arbitrary numbers from
// the last six user turns. Only a direct continuation can use the preceding
// report and the source still has to match the requested day and field.
export function addsMeasurement(text: string): boolean {
  const value = normalized(text);
  return /(?:再加|补充|加上|再补|顺便加)|\b(?:also add|add (?:a |my )?(?:waist|weight))\b/i.test(value)
    && !!value.match(quantity) && (weight.test(value) || waist.test(value));
}

export function unreportedBody(input: string): boolean {
  const text = normalized(input);
  return /[?吗嘛]|是不是|有没有|多少|是否|怎么样|怎么|行不行|对不对|合不合适|不是|不确定|大概|好像|可能|也许|应该|估计|左右|记不清|差不多|假设|想减|想瘦|希望|争取|\b(?:would|should|could|did i|do i|can i|estimate|perhaps|maybe|around|about|not sure|roughly|probably|might)\b/i.test(text);
}

const weight = /体重|称|秤|空腹|净重|晨重|\b(?:weigh(?:ed|s|ing)?|(?:body ?)?weight|scale)\b/i;
const waist = /腰围|腰周|\bwaist(?:line)?\b/i;
const other = /身高|胸围|臀围|腿围|臂围|负重|哑铃|杠铃|深蹲|卧推|硬拉|划船|推举|肩推|腿举|引体|俯卧撑|健身器材|背包|行李|体脂率|减了|增加了|瘦了|胖了|增重|减重|[0-9零一二两三四五六七八九十]\s*(?:组|次|个)|\b(?:height|backpack|luggage|hips?|chest|biceps?|squat(?:ted|s)?|bench|deadlift|dumbbells?|sets?|reps?|lost|gained|lifted|load|weights)\b/i;
const matchesSingle = (spans: string[], quote: string | null) =>
  quote === null ? spans.length === 0 : spans.length === 1 && spans[0] === normalized(quote);
const quantity = /(?:\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千点]+)\s*(公斤|千克|斤|kg|lbs?|磅|厘米|cm)/gi;

// Compare all supplied measurements with the quoted fields. This rejects
// invented values, omitted fields, mixed exercises and stale measurements.
export function bodySourceMatches(messages: string[], weightQuote: string | null, waistQuote: string | null): boolean {
  const weights: string[] = [], waists: string[] = [];
  for (const message of messages) {
    const text = normalized(message);
    if (other.test(text) || unreportedBody(text)) return false;
    // An explicit omission is field-specific ("72kg, didn't measure my waist").
    const unknownWaist = /腰围(?:仍|还)?(?:没(?:有)?|未)(?:量|测)|(?:没(?:有)?|未)(?:量|测)腰围|(?:did not|didn't) measure (?:my )?waist/gi;
    if (waistQuote && unknownWaist.test(text)) return false;
    if (weightQuote && /(?:没(?:有)?|未|不)(?:量|称|秤|测)|(?:did not|didn't|wasn't|not) (?:weigh|measure)/i.test(text.replace(unknownWaist,""))) return false;
    for (const m of text.matchAll(quantity)) {
      const isWaist = m[1] === "厘米" || m[1] === "cm";
      // The field and its value must be reported together, not created by
      // joining two otherwise unrelated messages.
      const label = isWaist ? waist : weight;
      if (!label.test(text)) return false;
      const clause = text.slice(0, m.index).split(/[,;。]/).at(-1) ?? "";
      const labels = clause.match(new RegExp(weight.source + "|" + waist.source, "gi"));
      if (labels?.length && !label.test(labels.at(-1)!)) return false;
      (isWaist ? waists : weights).push(m[0]);
    }
  }
  return matchesSingle(weights, weightQuote) && matchesSingle(waists, waistQuote);
}

const energy = /(?:\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千点]+)\s*(?:千卡|大卡|kcal)/gi;
const grams = /(?:\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千点]+)\s*(?:克|g\b)/gi;

export function nutritionSourceMatches(input: string, caloriesQuote: string | null, proteinQuote: string | null): boolean {
  const text = normalized(input);
  const calories = text.match(energy) ?? [];
  const proteins: string[] = [];
  for (const m of text.matchAll(grams)) {
    const before = text.slice(0, m.index).trimEnd();
    const after = text.slice(m.index! + m[0].length).trimStart();
    if (/(?:蛋白质?|protein)\s*(?::|含量|有|为|是|=)?$/i.test(before)
      || /^(?:的?蛋白(?!质?(?:粉|棒|饮|奶|饼|液))质?|(?:of )?protein\b(?! (?:powder|bars?|shakes?)))/i.test(after)) proteins.push(m[0]);
  }
  return matchesSingle(calories, caloriesQuote) && matchesSingle(proteins, proteinQuote);
}
