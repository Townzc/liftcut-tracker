import {z} from "zod";
import type {AppDataSnapshot} from "@liftcut/core/types";
import {personalEntrySchema,guestFactsSchema,type PersonalEntry} from "@/lib/personal-records";
import {guestRecords,activeGuestFacts,guestWorkspace,saveGuestCommand,clearImportedGuestFacts,nextGuestWorkspace,GUEST_RECORD_PREFIX,GUEST_RECORD_EVENT} from "@/lib/guest-records";
import {ensureGuestSession} from "@/lib/guest-client";
const legacyPrefix="liftcut-guest-legacy-fact-v1:",journalKey="liftcut-guest-import-v1";

/** Called only after a confirmed guest reset. Reset the legacy snapshot first
 * so listeners cannot stage its old entries again when they receive the event. */
export function resetGuestRecords() {
  const keys = Object.keys(localStorage).filter(key =>
    key === journalKey || key.startsWith(legacyPrefix) || key.startsWith(GUEST_RECORD_PREFIX));
  for (const key of keys) localStorage.removeItem(key);
  nextGuestWorkspace();
  window.dispatchEvent(new Event(GUEST_RECORD_EVENT));
}

/** Read the existing legacy key → local event ID links without staging an import. */
export function guestFactMirrors(): ReadonlyMap<string, string> {
  const links = new Map<string, string>();
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(legacyPrefix)) continue;
    const id = localStorage.getItem(key);
    if (id && id !== "imported") links.set(key.slice(legacyPrefix.length), id);
  }
  return links;
}

/** Adapt actual legacy records only. Settings and plan targets are never facts.
 * Mappings persist so a response-loss retry or a later login cannot clone them. */
export function collectGuestFacts(snapshot:AppDataSnapshot|null){
  const mirrors=guestFactMirrors(), byId=new Map(guestRecords().map(row=>[row.id,row]));
  const present=new Set<string>();
  const retire=(id:string)=>{
    const old=byId.get(id);
    if(old&&!old.undo)saveGuestCommand({action:"undo",id:crypto.randomUUID(),recordId:id},false);
  };
  function stage(key:string,entry:PersonalEntry){
    present.add(key);
    const storageKey=legacyPrefix+key,old=localStorage.getItem(storageKey);
    if(old==="imported")return;
    const previous=old?byId.get(old):undefined;
    // The same legacy row must not resurrect a fact the user already undid.
    if(previous&&JSON.stringify(previous.entry)===JSON.stringify(entry))return;
    if(old)retire(old);
    const id=crypto.randomUUID();
    saveGuestCommand({action:"create",id,entry,source:"manual",text:"",anchorDate:entry.date},false);
    localStorage.setItem(storageKey,id);
  }
  if(snapshot){
    for(const r of snapshot.bodyMetricLogs){
      const entry=personalEntrySchema.safeParse({kind:"body",date:r.date,weightKg:r.weight>0?r.weight:null,waistCm:r.waist>0?r.waist:null});
      if(entry.success)stage(`body:${r.id}`,entry.data);
    }
    for(const r of snapshot.foodLogs)stage(`food:${r.id}`,personalEntrySchema.parse({kind:"food",date:r.date,foodName:r.foodName,mealType:r.mealType,calories:r.calories??null,protein:r.protein??null}));
    for(const w of snapshot.workoutLogs)for(const e of w.exercises.filter(e=>e.completed&&(e.actualWeight!==null||e.actualReps!==null))){
      stage(`exercise:${w.id}:${e.id}`,personalEntrySchema.parse({kind:"exercise",date:w.date,exerciseName:e.name,weightKg:e.actualWeight,reps:e.actualReps,sets:e.recordedSets??null,rpe:e.actualRpe}));
    }
    for(const [key,id] of mirrors)if(!present.has(key)){
      retire(id);
      localStorage.removeItem(legacyPrefix+key);
    }
  }
  return activeGuestFacts();
}
export function hasGuestFacts(snapshot:AppDataSnapshot|null){
  if(readJournal()?.phase==="pending"||activeGuestFacts().length)return true;
  return !!snapshot&&(snapshot.bodyMetricLogs.some(r=>(r.weight>0||r.waist>0)&&localStorage.getItem(legacyPrefix+`body:${r.id}`)===null)||
    snapshot.foodLogs.some(r=>localStorage.getItem(legacyPrefix+`food:${r.id}`)===null)||snapshot.workoutLogs.some(w=>w.exercises.some(e=>e.completed&&(e.actualWeight!==null||e.actualReps!==null)&&localStorage.getItem(legacyPrefix+`exercise:${w.id}:${e.id}`)===null)));
}
export function remainingGuestSnapshot(snapshot:AppDataSnapshot|null):AppDataSnapshot|null{
  if(!snapshot)return null;
  const pending=(key:string)=>localStorage.getItem(legacyPrefix+key)!=="imported";
  return {...snapshot,bodyMetricLogs:snapshot.bodyMetricLogs.filter(r=>pending(`body:${r.id}`)),foodLogs:snapshot.foodLogs.filter(r=>pending(`food:${r.id}`)),
    workoutLogs:snapshot.workoutLogs.map(w=>({...w,exercises:w.exercises.filter(e=>pending(`exercise:${w.id}:${e.id}`))})).filter(w=>w.exercises.length>0)};
}

// Older journals did not distinguish preview from submission. Resolve them read-only first.
const journalSchema=z.object({userId:z.uuid(),workspaceId:z.uuid(),records:guestFactsSchema,
  confirm:z.literal(true),phase:z.enum(["review","pending"]).default("pending")}).strict();
export type GuestImportPreview=z.infer<typeof journalSchema>;
type Source={userId:string;guestSnapshot:AppDataSnapshot|null};
function readJournal():GuestImportPreview|null{
  const raw=localStorage.getItem(journalKey);
  return raw===null?null:journalSchema.parse(JSON.parse(raw));
}
function storeJournal(journal:GuestImportPreview){
  const body=JSON.stringify(journal);
  localStorage.setItem(journalKey,body);
  if(localStorage.getItem(journalKey)!==body)throw new Error("STORAGE_UNAVAILABLE");
}
export function dismissGuestPreview(owner:string){
  const prior=readJournal();
  if(prior?.userId===owner&&prior.phase==="review")localStorage.removeItem(journalKey);
}
export function prepareGuestImport(input:Source):GuestImportPreview{
  const prior=readJournal();
  if(prior&&prior.userId!==input.userId)throw new Error("IMPORT_DESTINATION_CHANGED");
  if(prior?.phase==="pending")return prior;
  const journal=journalSchema.parse({userId:input.userId,workspaceId:guestWorkspace(),
    records:collectGuestFacts(input.guestSnapshot),confirm:true,phase:"review"});
  if(journal.records.length)storeJournal(journal);
  else localStorage.removeItem(journalKey);
  return journal;
}
const receiptSchema=z.object({workspaceId:z.uuid(),count:z.number().int(),recordIds:z.array(z.uuid())});
export async function migrateGuestFactsToUser(input:Source & {preview:GuestImportPreview;latest?:()=>AppDataSnapshot|null}){
  await ensureGuestSession();
  const prior=readJournal(), latest=()=>input.latest?input.latest():input.guestSnapshot;
  if(!prior||prior.userId!==input.userId||prior.workspaceId!==guestWorkspace()||
    JSON.stringify(prior)!==JSON.stringify(input.preview))throw Error("IMPORT_PREVIEW_STALE");
  const lookup=prior.phase==="pending";
  if(!lookup){
    // A preview is replaceable. Once sent, only a receipt query may resolve it.
    const current=collectGuestFacts(latest());
    if(!current.length||JSON.stringify(current)!==JSON.stringify(prior.records)){
      dismissGuestPreview(input.userId);
      throw Error("IMPORT_PREVIEW_STALE");
    }
  }
  const journal:GuestImportPreview={...prior,phase:"pending"};
  storeJournal(journal);
  const response=await fetch("/api/guest-import",{method:"POST",headers:{"Content-Type":"application/json","X-Workout-Owner":input.userId},
    body:JSON.stringify(lookup?{workspaceId:journal.workspaceId,lookup:true}:{workspaceId:journal.workspaceId,records:journal.records,confirm:true}),
    signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error(response.status===409?"IMPORT_CONFLICT":"IMPORT_UNCONFIRMED");
  const result=await response.json();
  if(JSON.stringify(readJournal())!==JSON.stringify(journal)||guestWorkspace()!==journal.workspaceId)throw Error("IMPORT_PREVIEW_STALE");
  if(lookup&&result?.workspaceId===journal.workspaceId&&result.receipt===null){
    localStorage.removeItem(journalKey);
    throw Error("IMPORT_NOT_COMMITTED");
  }
  const receipt=receiptSchema.parse(lookup?result?.receipt:result);
  const ids=new Set(journal.records.map(r=>r.id));
  if(receipt.workspaceId!==journal.workspaceId||receipt.count!==ids.size||receipt.recordIds.length!==ids.size||
    new Set(receipt.recordIds).size!==ids.size||receipt.recordIds.some(id=>!ids.has(id)))throw Error("IMPORT_UNCONFIRMED");
  // Keep new and edited facts created while the request was in flight.
  collectGuestFacts(latest());
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(legacyPrefix)))if(ids.has(localStorage.getItem(key)!))localStorage.setItem(key,"imported");
  clearImportedGuestFacts([...ids]);
  localStorage.removeItem(journalKey);
  nextGuestWorkspace();
  return receipt;
}
