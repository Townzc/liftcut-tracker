import { z } from "zod";
import { describesOtherOrFuture, mixesMeals, refersToReport } from "@liftcut/core/report-intent";
import { addsMeasurement, bodySourceMatches, matchesReportDay, nutritionSourceMatches, resolveReportDay, unreportedBody } from "./report-source";
import { isUnreportedMeal, personalEntrySchema, preferenceKeySchema, type PersonalEntry } from "./personal-records";
import { parseWorkoutLog, type LogDraft } from "@liftcut/core/workout-log-parser";
import { workoutContext } from "@liftcut/core/workout-context";
import type { Session } from "@liftcut/core/today";
import { recordPeriod } from "./record-period";
import { standaloneExerciseIssue, workoutSourceIssue } from "./workout-source";

const quote=z.string().trim().min(1).max(120), optionalQuote=quote.nullable();
export const personalExtractionSchema=z.object({
  kind:z.enum(["body","food"]), dateQuote:optionalQuote,
  weightQuote:optionalQuote,waistQuote:optionalQuote,
  foodQuote:optionalQuote,mealQuote:optionalQuote,caloriesQuote:optionalQuote,proteinQuote:optionalQuote,
}).strict();
// Each model tool receives only the fields that belong to its entry type.
// In particular, a body report has no food fields to carry over from history.
export const bodyExtractionSchema=personalExtractionSchema.pick({dateQuote:true,weightQuote:true,waistQuote:true}).extend({
  dateQuote:optionalQuote.describe("Exact date phrase from the user, or JSON null for today."),
  weightQuote:optionalQuote.describe("Exact numeric weight with unit from the user, or JSON null if unreported."),
  waistQuote:optionalQuote.describe("Exact numeric waist with cm unit, or JSON null if unmeasured. Never quote an unknown-value phrase."),
});
export const foodExtractionSchema=personalExtractionSchema.pick({dateQuote:true,foodQuote:true,mealQuote:true,caloriesQuote:true,proteinQuote:true});
export const exerciseExtractionSchema=z.object({exerciseQuote:quote,dateQuote:optionalQuote,weightQuote:optionalQuote,repsQuote:optionalQuote,setsQuote:optionalQuote,rpeQuote:optionalQuote}).strict();
export const preferenceExtractionSchema=z.object({key:preferenceKeySchema,valueQuote:z.string().trim().min(1).max(200)}).strict();
export const workoutExtractionSchema=z.object({
  exerciseId:z.string().min(1).max(150), kind:z.enum(["record","correct"]),
  weightQuote:optionalQuote,repsQuotes:z.array(quote).min(1).max(16),
  rpeQuote:optionalQuote,rpeScope:z.enum(["last","each"]).nullable(),
  correctionSet:z.union([z.literal("last"),z.number().int().min(1).max(100)]).nullable(),
}).strict();
export class GroundingError extends Error {}
export function requestedReadRange(text:string,anchor:string):{from:string;to:string}|null {
  const period=recordPeriod(text,anchor);
  if(period.kind==="range")return {from:period.from,to:period.to};
  return null;
}
const normalize=(v:string)=>v.normalize("NFKC").trim().toLowerCase();
function fail(reason:string):never {throw new GroundingError(reason);}

/** Small numeric grammar. The model selects literal spans; it never supplies values. */
export function reportedNumber(text:string):number|null {
  const v=normalize(text);
  if(/^\d+(?:\.\d+)?$/.test(v))return Number(v);
  if(!/^[零〇一二两三四五六七八九十百千点]+$/.test(v))return null;
  const digits:Record<string,number>={零:0,〇:0,一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9};
  const [whole,decimal,...extra]=v.split("点");if(extra.length || decimal==="")return null;
  let n=0,current=0;
  if(!/[十百千]/.test(whole))n=Number([...whole].map(x=>digits[x]).join(""));
  else {let lastUnit=10000;for(const c of whole){if(c in digits)current=digits[c];else{const unit=({十:10,百:100,千:1000} as Record<string,number>)[c];if(unit>=lastUnit)return null;n+=(current||1)*unit;current=0;lastUnit=unit;}}n+=current;}
  if(decimal){if([...decimal].some(c=>!(c in digits)))return null;n+=Number("0."+[...decimal].map(c=>digits[c]).join(""));}
  return Number.isFinite(n)?n:null;
}
function literal(span:string,texts:string[]) {
  // A follow-up such as "save that" cannot turn an earlier goal/hypothesis into
  // an actual measurement. Validate the message supplying each quoted value too.
  const value=normalize(span),numberChar=/[0-9零〇一二两三四五六七八九十百千点.]/;
  if(!value)fail("QUOTE_NOT_IN_USER_TEXT");
  if(!texts.some(t=>{
    try{assertActualReport(t);}catch{return false;}
    const text=normalize(t);let at=-1;
    while((at=text.indexOf(value,at+1))>=0){
      // "0 kg" inside "80 kg" and "八" inside "十八" are not reports of 0 or 8.
      if(numberChar.test(value[0])&&(numberChar.test(text[at-1]??"")||/[-−]/.test(text[at-1]??"")))continue;
      if(numberChar.test(value.at(-1)!)&&numberChar.test(text[at+value.length]??""))continue;
      return true;
    }
    return false;
  }))fail("QUOTE_NOT_IN_USER_TEXT");
  return value;
}
const num="[0-9零〇一二两三四五六七八九十百千点.]+";
export function measurement(span:string|null,texts:string[],type:"weight"|"waist"|"calories"|"protein"|"reps"|"sets"|"rpe"):{value:number;unit:string}|null {
  if(span===null)return null;
  const value=literal(span,texts);
  const units={weight:"kg|公斤|千克|斤|lbs?|磅",waist:"cm|厘米",calories:"kcal|千卡|大卡",protein:"g|克",reps:"次|个|reps?",sets:"组|sets?",rpe:""};
  const pattern=type==="rpe"?new RegExp(`^rpe\\s*(${num})$`,"i"):
    new RegExp(`^(${num})\\s*(${units[type]})${type==="reps"?"?":""}$`,"i");
  const match=pattern.exec(value);if(!match)fail("EXPLICIT_NUMBER_AND_UNIT_REQUIRED");
  const n=reportedNumber(match[1]);if(n===null)fail("AMBIGUOUS_NUMBER");
  const unit=match[2]??"";
  const converted=type==="weight"?n*(unit==="斤"?0.5:/^lb|磅/.test(unit)?0.45359237:1):n;
  if(converted<0)fail("OUT_OF_RANGE");
  return {value:Math.round(converted*1e6)/1e6,unit:type==="weight"?"kg":unit};
}
export function groundedDate(span:string|null,texts:string[],anchor:string):string {
  if(span===null)return anchor;
  const date=resolveReportDay(literal(span,texts),anchor);
  if(!date)fail("DATE_NEEDS_CLARIFICATION");
  return date;
}
export function assertActualReport(text:string) {
  // User confirmation is still mandatory. Explicit hypothetical/negative reports
  // do not become drafts even when a model ignores its instructions.
  const statement=text.normalize("NFKC");
  if(describesOtherOrFuture(statement) || /(?:不要|不是要|别|不用|不想|不需要)(?:帮我)?(?:保存|记|录|存|算)|假如|假设|如果|明天|目标|计划|打算|准备(?:做|练|要|去)|预计|下次想|想要做|希望能/i.test(statement)
    || /\b(?:hypothetical|if|tomorrow|goal|target|plan|planning|planned|aiming|will do|going to)\b|(?:do not|don['’]t)\s+(?:save|record|log|count)/i.test(statement))
    fail("NOT_AN_ACTUAL_REPORT");
}
export function groundPersonal(input:unknown,texts:string[],anchor:string):PersonalEntry {
  const p=personalExtractionSchema.parse(input), current=texts.at(-1)??"";
  assertActualReport(current);
  // Reject fabricated literals before interpreting their day or intent.
  // A second, narrower check binds them to the relevant report below.
  for(const span of [p.weightQuote,p.waistQuote])if(span)literal(span,texts);
  const eligible=(text:string)=>p.kind==="food" ? !isUnreportedMeal(text) : !unreportedBody(text);
  if(!eligible(current))fail("NOT_AN_ACTUAL_REPORT");
  const previous=texts.at(-2);
  const carry=!!previous && eligible(previous) && (p.kind==="food"
    ? refersToReport(current,"food") && !mixesMeals(previous+" "+current)
    : refersToReport(current,"body") || addsMeasurement(current));
  const actual=carry?[previous,current]:[current];
  const date=groundedDate(p.dateQuote,actual,anchor);
  if(!matchesReportDay(current,date,anchor))fail("DATE_NEEDS_CLARIFICATION");
  // An unrelated turn, a different date or a second number of the same
  // kind may not supply a missing field. Follow-ups stay deliberately local.
  const sources=actual.filter(t=>matchesReportDay(t,date,anchor));
  if(p.kind==="body") {
    if([p.foodQuote,p.mealQuote,p.caloriesQuote,p.proteinQuote].some(v=>v!==null))fail("MIXED_ENTRY");
    const weightKg=measurement(p.weightQuote,sources,"weight")?.value??null;
    const waistCm=measurement(p.waistQuote,sources,"waist")?.value??null;
    const selfContained=bodySourceMatches([current],p.weightQuote,p.waistQuote);
    if(selfContained && p.dateQuote)literal(p.dateQuote,[current]);
    if(!selfContained && refersToReport(current,"body")
      && ((/腰围|\bwaist\b/i.test(current) && !p.waistQuote) || (/体重|\bweight\b/i.test(current) && !p.weightQuote)))
      fail("BODY_SOURCE_NEEDS_CLARIFICATION");
    if(!selfContained && !(sources.length===2 && bodySourceMatches(sources,p.weightQuote,p.waistQuote)))
      fail("BODY_SOURCE_NEEDS_CLARIFICATION");
    return personalEntrySchema.parse({kind:"body",date,weightKg,waistCm});
  }
  if(p.weightQuote!==null || p.waistQuote!==null || p.foodQuote===null || p.mealQuote===null)fail("MEAL_NEEDS_CLARIFICATION");
  // Require a single report for meal, food and nutrients. "150 g chicken"
  // is not a statement that the meal supplied 150 g of protein.
  const foodSources=sources.filter(t=>t===(carry?previous:current));
  if(p.dateQuote)literal(p.dateQuote,foodSources);
  literal(p.foodQuote,foodSources);const meal=literal(p.mealQuote,foodSources);
  const calories=measurement(p.caloriesQuote,foodSources,"calories")?.value??null;
  const protein=measurement(p.proteinQuote,foodSources,"protein")?.value??null;
  if(!foodSources.some(t=>nutritionSourceMatches(t,p.caloriesQuote,p.proteinQuote)))fail("MEAL_NEEDS_CLARIFICATION");
  const meals:Record<string,string>={早餐:"breakfast",早饭:"breakfast",早上:"breakfast",breakfast:"breakfast",午餐:"lunch",午饭:"lunch",中午:"lunch",lunch:"lunch",晚餐:"dinner",晚饭:"dinner",晚上:"dinner",dinner:"dinner",加餐:"snack",零食:"snack",snack:"snack"};
  if(!meals[meal])fail("MEAL_NEEDS_CLARIFICATION");
  return personalEntrySchema.parse({kind:"food",date,foodName:p.foodQuote,mealType:meals[meal],calories,protein});
}
export function groundExercise(input:unknown,texts:string[],anchor:string):PersonalEntry {
  const p=exerciseExtractionSchema.parse(input),current=texts.at(-1)??"",source=[current];assertActualReport(current);
  literal(p.exerciseQuote,source);
  const values={weightKg:measurement(p.weightQuote,source,"weight")?.value??null,reps:measurement(p.repsQuote,source,"reps")?.value??null,
    sets:measurement(p.setsQuote,source,"sets")?.value??null,rpe:measurement(p.rpeQuote,source,"rpe")?.value??null};
  const date=groundedDate(p.dateQuote,source,anchor);
  if(!matchesReportDay(current,date,anchor))fail("DATE_NEEDS_CLARIFICATION");
  const issue=standaloneExerciseIssue(p.dateQuote?normalize(current).replace(normalize(p.dateQuote),""):current,p.exerciseQuote,values);if(issue)fail(issue);
  return personalEntrySchema.parse({kind:"exercise",date,exerciseName:p.exerciseQuote,...values});
}
export function groundPreference(input:unknown,texts:string[],anchor:string):PersonalEntry {
  const p=preferenceExtractionSchema.parse(input),current=texts.at(-1)??"";
  // Preferences may describe goals, unlike actual measurements. They must still
  // be literal, current user statements, never assistant inferences/history.
  if(!normalize(current).includes(normalize(p.valueQuote))||/[?？]|不要记|别记|假如|假设|如果|\b(?:if|hypothetical)\b/i.test(current))fail("PREFERENCE_NEEDS_CLARIFICATION");
  return personalEntrySchema.parse({kind:"preference",date:anchor,key:p.key,value:p.valueQuote});
}
export function groundWorkout(input:unknown,texts:string[],session:Session,selectedExerciseId?:string):{normalizedText:string;draft:LogDraft;exerciseId:string} {
  const p=workoutExtractionSchema.parse(input),current=texts.at(-1)??"";assertActualReport(current);
  const exercise=session.prescription.exercises.find(e=>e.id===p.exerciseId);if(!exercise)fail("EXERCISE_NOT_FOUND");
  // Current actuals cannot borrow measurements from an earlier turn. Explicit
  // inheritance needs a confirmed-record reference, not a historical quote.
  const reps=p.repsQuotes.map(q=>measurement(q,[current],"reps")!.value);
  if(reps.some(n=>!Number.isInteger(n)||n>100))fail("OUT_OF_RANGE");
  const weight=measurement(p.weightQuote,[current],"weight"),rpe=measurement(p.rpeQuote,[current],"rpe");
  if(rpe&&(rpe.value<1||rpe.value>10))fail("OUT_OF_RANGE");
  const issue=workoutSourceIssue(current,session,{...p,reps,weightKg:weight?.value??null,rpe:rpe?.value??null},selectedExerciseId);if(issue)fail(issue);
  let normalizedText:string;
  if(p.kind==="correct"){
    if(reps.length!==1 || p.correctionSet===null || weight || rpe)fail("CORRECTION_NEEDS_CLARIFICATION");
    normalizedText=`更正 ${exercise.name} ${p.correctionSet==="last"?"最后一组":`第 ${p.correctionSet} 组`} ${reps[0]} 次`;
  }else{
    if(p.correctionSet!==null)fail("AMBIGUOUS_SET");
    if(rpe&&reps.length>1&&!p.rpeScope)fail("RPE_SCOPE_REQUIRED");
    normalizedText=`记录 ${exercise.name} ${weight?`${weight.value} kg `:""}${reps.join("、")} 次${rpe?`，${p.rpeScope==="each"?"每组":"最后一组"} RPE ${rpe.value}`:""}`;
  }
  const parsed=parseWorkoutLog(normalizedText,workoutContext(session,p.exerciseId));
  if(parsed.status!=="draft")fail(parsed.reason);
  return {normalizedText,draft:parsed.draft,exerciseId:p.exerciseId};
}
