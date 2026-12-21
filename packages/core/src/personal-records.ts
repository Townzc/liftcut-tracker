import { exerciseLabel, isGenericMovement } from "./exercise-display";
import { identifyExercise } from "./exercise-catalog";
import { describesOtherOrFuture, mixesMeals } from "./report-intent";
import { z } from "zod";

export const recordDate = z.iso.date();
const body = z.object({ kind: z.literal("body"), date: recordDate,
  weightKg: z.number().positive().max(500).nullable(), waistCm: z.number().positive().max(300).nullable(),
}).strict().refine(x => x.weightKg !== null || x.waistCm !== null, "Report at least one measurement");
const food = z.object({ kind: z.literal("food"), date: recordDate, foodName: z.string().trim().min(1).max(100),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  calories: z.number().min(0).max(10000).nullable(), protein: z.number().min(0).max(1000).nullable(),
}).strict();
export const preferenceKeySchema = z.enum(["goal", "schedule", "equipment", "diet", "injury", "units"]);
const exercise = z.object({kind:z.literal("exercise"),date:recordDate,exerciseName:z.string().trim().min(1).max(80),
  weightKg:z.number().min(0).max(1000).nullable(),reps:z.number().int().min(1).max(100).nullable(),
  sets:z.number().int().min(1).max(100).nullable(),rpe:z.number().min(1).max(10).nullable(),
}).strict().refine(x=>x.weightKg!==null||x.reps!==null,"Report an actual load or reps");
const preference = z.object({kind:z.literal("preference"),date:recordDate,key:preferenceKeySchema,value:z.string().trim().min(1).max(200)}).strict();
export const personalEntrySchema = z.discriminatedUnion("kind", [body, food, exercise, preference]);
export type PersonalEntry = z.infer<typeof personalEntrySchema>;
export const personalCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), id: z.uuid(), entry: personalEntrySchema,
    source: z.enum(["manual", "conversation"]), text: z.string().max(400), anchorDate: recordDate,
    modelProof:z.string().max(24000).optional() }).strict(),
  z.object({ action: z.literal("undo"), id: z.uuid(), recordId: z.uuid() }).strict(),
]);
export type PersonalCommand = z.infer<typeof personalCommandSchema>;
export type PersonalRecord = { id: string; entry: PersonalEntry; source: "manual" | "conversation";
  text: string; createdAt: string; undo: {id: string; createdAt: string} | null;
  model?:{provider:string;model:string;sourceTexts:string[];version:"coach-v1"} };

// A small structural type keeps the shared core independent of DOM and native fetch types.
type PersonalResponse = { readonly ok: boolean; readonly status: number; json(): Promise<unknown> };

/** A redirected login page or an unrelated 2xx response is never a write receipt. */
export async function personalResponseStatus(response: PersonalResponse, body: string): Promise<number> {
  if (!response.ok && ![400, 404, 409].includes(response.status)) return response.status;
  const data = await response.json().catch(() => null);
  const value = data && typeof data === "object" ? data as Record<string, unknown> : null;
  if (!response.ok) {
    if (value?.error === "ACCOUNT_CHANGED") return 401;
    // A hosting error, a disabled route, or an unrelated proxy response is retryable.
    if (response.status === 400 && value?.error === "INVALID_REQUEST") return 400;
    if (response.status === 404 && value?.error === "NOT_FOUND") return 404;
    if (response.status === 409 && typeof value?.error === "string" && ["CONTENT_CONFLICT", "DRAFT_MISMATCH", "MODEL_PROPOSAL_INVALID_OR_EXPIRED",
      "ALREADY_VOIDED"].includes(value?.error)) return 409;
    return 503;
  }
  const request = personalCommandSchema.parse(JSON.parse(body));
  const record = request.action === "create" ? request.id : request.recordId;
  return value?.id === request.id && value.action === request.action && value.recordId === record
    && typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt)) ? 200 : 503;
}

/** Only confirmed local facts cross the guest boundary. No executable commands/proofs. */
export const guestFactSchema=z.object({id:z.uuid(),entry:personalEntrySchema,source:z.enum(["manual","conversation"]),
  text:z.string().max(400),createdAt:z.iso.datetime(),undo:z.null()}).strict();
export const guestFactsSchema=z.array(guestFactSchema).max(500).refine(rows=>new Set(rows.map(r=>r.id)).size===rows.length,"Duplicate fact ID");

/** A meal name can prefix a question, a plan or a missed meal. Check the
 * whole message, not just a food substring selected by a tool. Keep negated
 * ingredients and unknown nutrients like “没有加糖” and “热量没查” valid. */
export function isUnreportedMeal(input: string): boolean {
  const text = input.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  const zh = text.replaceAll(" ", "");
  const question = /[?吗嘛]|呢[。!]*$|什么|多少|能否|如何|怎么|要不要|可不可以|是不是|推荐|建议/.test(zh)
    || /\b(?:can i|did i|what|how|recommend|suggest)\b/.test(text);
  const intent = /准备|打算|想(?:要)?(?:吃|喝|点|来)|要(?:吃|喝|点)|将要|待会|等会|一会儿|等下|下次|明[天早晚日]|后天|可能|大概|也许|假如|假设|如果|计划|目标/.test(zh)
    || /\b(?:should|could|would|might|maybe|perhaps|planning|planned|intend|tomorrow|later|will|want to|going to)\b/.test(text);
  const skipped = /(?:没(?:有)?|未|不|别|不想|不能)(?:再|去|来得及|打算)?(?:吃|喝|用餐|进食|摄入|点餐)/.test(zh)
    || /跳过|没(?:有)?来得及|没(?:有)?[。!]*$|不记|别记|不要记|不是|取消|撤销/.test(zh)
    || /\b(?:skip(?:ped|ping)?|missed|none|nothing|no (?:food|meal|breakfast|lunch|dinner|snack))\b/.test(text)
    || /\b(?:not|never|(?:did|do|does|has|have|had|was|is|wo|ca)n't) (?:yet|eat\w*|ate|had|have|having|dr[iau]nk\w*|order\w*)\b/.test(text);
  return question || intent || skipped || describesOtherOrFuture(text) || mixesMeals(text);
}

/** A count after a set count could describe total reps. Request clarification instead of multiplying. */
export function needsPerSetReps(text: string): boolean {
  return text.length <= 400 && /\d+\s*(?:组|sets?)\s*[,x×*]?\s*\d+\s*(?:次|个|reps?)\s*[。.!]?$/i.test(text.normalize("NFKC").trim());
}

/** Full-string grammar: no estimate, silent truncation, target-to-actual copy or partial numeric parsing. */
export function parsePersonalEntry(input: string, anchorDate: string, standalone = false): PersonalEntry | null {
  if (!recordDate.safeParse(anchorDate).success || input.length > 400) return null;
  let text = input.normalize("NFKC").trim().replace(/[。.!]+$/, "").trim();
  if (/[?？]|不要|别记|计划|目标|打算|如果|假设|明天|多少|什么|查看|查询|tomorrow|don't|do not|plan|goal|\b(?:if|what|how|show)\b/i.test(text)) return null;
  text = text.replace(/^(?:帮我)?(?:记下|记录|记一下|record|log)\s*[:：]?\s*/i, "");
  let date = anchorDate;
  const explicit = /^(\d{4}-\d{2}-\d{2})\s*/.exec(text);
  if (explicit) { date = explicit[1]; text = text.slice(explicit[0].length); }
  else if (/^(昨天|yesterday)\s*/i.test(text)) {
    const day = new Date(`${anchorDate}T12:00:00Z`); day.setUTCDate(day.getUTCDate() - 1); date = day.toISOString().slice(0,10);
    text = text.replace(/^(昨天|yesterday)\s*/i, "");
  } else text = text.replace(/^(今天|今日|today)\s*/i, "");
  if (date > anchorDate) return null;
  // When a workout is running its own parser owns every set. Outside a
  // session, accept just one named exercise with explicit units. Never infer
  // one set, equipment, or a target effort from a terse report.
  if (standalone) {
    // Require 每组 / sets of for repeated reps. Keep a single standalone
    // fact, never create workout sets or distribute a total across them.
    const match = /^(.{1,80}?)\s*(?:(\d+(?:\.\d+)?)\s*(?:公斤|千克|kg)\s*[,×x*]?\s*)?(?:做了\s*)?(?:(\d+)\s*(?:组\s*,?\s*每组\s*|sets?\s+of\s+))?(\d+)\s*(?:次|个|reps?)(?:[, ]+(?:RPE|强度)\s*(\d+(?:\.\d+)?))?$/i.exec(text);
    const [, movement, kg, sets, reps, effort] = match ?? [];
    const name = movement?.trim();
    if (name && (identifyExercise(name) || isGenericMovement(name))) {
      const result = personalEntrySchema.safeParse({ kind: "exercise", date, exerciseName: name,
        weightKg: kg ? Number(kg) : null, reps: Number(reps), sets: sets ? Number(sets) : null,
        rpe: effort ? Number(effort) : null });
      return result.success ? result.data : null;
    }
  }
  const number = "(\\d+(?:\\.\\d+)?)";
  const weight = new RegExp(`^(?:体重|weight)\\s*${number}\\s*(?:公斤|千克|kg)(?:[ ,，]+(?:腰围|waist)\\s*${number}\\s*(?:厘米|cm))?$`, "i").exec(text);
  const waist = new RegExp(`^(?:腰围|waist)\\s*${number}\\s*(?:厘米|cm)$`, "i").exec(text);
  if (weight || waist) {
    const result = personalEntrySchema.safeParse({kind: "body", date, weightKg: weight ? Number(weight[1]) : null,
      waistCm: weight?.[2] ? Number(weight[2]) : waist ? Number(waist[1]) : null});
    return result.success ? result.data : null;
  }
  const meal = /^(早餐|午餐|晚餐|加餐|breakfast|lunch|dinner|snack)\s*[:：]?\s*(.+)$/i.exec(text);
  if (!meal || isUnreportedMeal(text)) return null;
  // Leading day markers have already been consumed. A remaining day in the
  // food name cannot silently be interpreted as the date of the record.
  if (/昨[天晚日早晨]|前[天晚]|[上本下这]个?(?:周|星期|礼拜|月)|[一二三四五六七八九十两]+天前|\b(?:yesterday|last (?:night|week)|days? ago)\b/i.test(meal[2])) return null;
  const values = new RegExp(`^(.+?)(?:[,， ]+${number}\\s*(?:千卡|大卡|kcal))?(?:[,， ]+(?:蛋白质|protein)\\s*${number}\\s*(?:克|g))?$`, "i").exec(meal[2]);
  if (!values || /\d|千卡|大卡|kcal|蛋白质|protein|kg|[?？]/i.test(values[1])) return null;
  const meals: Record<string,string> = {早餐:"breakfast",午餐:"lunch",晚餐:"dinner",加餐:"snack"};
  const result = personalEntrySchema.safeParse({kind: "food",date,foodName:values[1].trim(),mealType:meals[meal[1]] ?? meal[1].toLowerCase(),
    calories:values[2] === undefined ? null : Number(values[2]),protein:values[3] === undefined ? null : Number(values[3])});
  return result.success ? result.data : null;
}

export function entryLines(entry: PersonalEntry, en: boolean): string[] {
  if(entry.kind==="preference")return [preferenceLabel(entry.key,en),entry.value];
  if (entry.kind === "exercise") {
    const sets = en ? entry.sets === 1 ? "set" : "sets" : "组";
    const reps = en ? entry.reps === 1 ? "rep" : "reps" : "次";
    const counts = entry.sets !== null && entry.reps !== null
      ? `${entry.sets} ${sets} × ${entry.reps} ${reps}`
      : `${entry.reps ?? "—"} ${reps} · ${entry.sets ?? "—"} ${sets}`;
    return [exerciseLabel(entry.exerciseName, en ? "en" : "zh-CN"), `${entry.weightKg ?? "—"} kg · ${counts}`, `RPE · ${entry.rpe ?? "—"}`];
  }
  return entry.kind === "body" ? [
    `${en ? "Weight" : "体重"} · ${entry.weightKg ?? "—"} kg`, `${en ? "Waist" : "腰围"} · ${entry.waistCm ?? "—"} cm`,
  ] : [entry.foodName, `${en ? "Energy" : "热量"} · ${entry.calories ?? "—"} kcal`, `${en ? "Protein" : "蛋白质"} · ${entry.protein ?? "—"} g`];
}

export function preferenceLabel(key:z.infer<typeof preferenceKeySchema>,en:boolean){
  const labels={goal:["目标","Goal"],schedule:["训练安排","Schedule"],equipment:["器械与场地","Equipment"],diet:["饮食偏好","Diet"],injury:["身体注意事项","Physical considerations"],units:["计量单位","Units"]};
  return labels[key][en?1:0];
}
