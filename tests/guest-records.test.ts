import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {activeGuestFacts,saveGuestCommand,guestRecords,GUEST_RECORD_PREFIX} from "../src/lib/guest-records";
import {prepareGuestImport,migrateGuestFactsToUser,collectGuestFacts,hasGuestFacts} from "../src/services/guest-fact-migration";
import type {AppDataSnapshot} from "@liftcut/core/types";
import type {PersonalCommand} from "../src/lib/personal-records";
class StorageDouble{
  getItem(key:string){return Object.hasOwn(this,key)?String((this as unknown as Record<string,string>)[key]):null;}
  setItem(key:string,value:string){Object.defineProperty(this,key,{configurable:true,enumerable:true,writable:true,value});}
  removeItem(key:string){delete (this as unknown as Record<string,string>)[key];}
}
test("guest local confirmations are immutable, undo survives reload and failed import retains an exact retry journal",async t=>{
  const previousStorage=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:new StorageDouble()});
  Object.defineProperty(globalThis,"window",{configurable:true,value:new EventTarget()});
  const owner=randomUUID(),other=randomUUID(),command:PersonalCommand={action:"create",id:randomUUID(),entry:{kind:"body",date:"2026-08-16",weightKg:72.5,waistCm:null},source:"conversation",text:"记下体重 72.5 公斤",anchorDate:"2026-08-16"};
  try{
    saveGuestCommand(command);saveGuestCommand(command);assert.equal(activeGuestFacts().length,1);
    assert.throws(()=>saveGuestCommand({...command,text:"changed"}),/CONFLICT/);
    saveGuestCommand({action:"undo",id:randomUUID(),recordId:command.id});assert.equal(activeGuestFacts().length,0);assert.equal(guestRecords().length,1);
    const fresh={...command,id:randomUUID()};saveGuestCommand(fresh);
    const preview=prepareGuestImport({userId:owner,guestSnapshot:null});assert.equal(preview.records.length,1);
    assert.throws(()=>prepareGuestImport({userId:other,guestSnapshot:null}),/DESTINATION/);
    const requests:string[]=[];let attempt=0;
    t.mock.method(globalThis,"fetch",async(url:unknown,options?:RequestInit)=>{
      if(url==="/api/guest-session")return Response.json({remaining:10,limit:10});
      requests.push(String(options?.body));attempt++;
      if(attempt===1)throw new Error("response lost after commit");
      return Response.json({workspaceId:preview.workspaceId,receipt:{workspaceId:preview.workspaceId,count:1,recordIds:[fresh.id]}});
    });
    await assert.rejects(migrateGuestFactsToUser({userId:owner,guestSnapshot:null,preview}),/response lost/);
    assert.equal(activeGuestFacts().length,1);assert.ok(localStorage.getItem("liftcut-guest-import-v1"));
    // A newly confirmed fact in another tab is not deleted by an older import.
    const later={...fresh,id:randomUUID()};saveGuestCommand(later);
    const check=prepareGuestImport({userId:owner,guestSnapshot:null});
    assert.equal(check.phase,"pending");
    await migrateGuestFactsToUser({userId:owner,guestSnapshot:null,preview:check});
    assert.deepEqual(JSON.parse(requests[1]),{workspaceId:preview.workspaceId,lookup:true});
    assert.deepEqual(JSON.parse(requests[0]).records,preview.records);
    assert.equal(activeGuestFacts().length,1);assert.equal(activeGuestFacts()[0].id,later.id);
    assert.equal(localStorage.getItem(GUEST_RECORD_PREFIX+fresh.id),null);assert.equal(localStorage.getItem("liftcut-guest-import-v1"),null);
  }finally{Reflect.deleteProperty(globalThis,"window");if(previousStorage)Object.defineProperty(globalThis,"localStorage",previousStorage);else Reflect.deleteProperty(globalThis,"localStorage");}
});

function guestStorage(t: import("node:test").TestContext) {
  const old=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:new StorageDouble()});
  Object.defineProperty(globalThis,"window",{configurable:true,value:new EventTarget()});
  t.after(()=>{
    Reflect.deleteProperty(globalThis,"window");
    if(old)Object.defineProperty(globalThis,"localStorage",old);else Reflect.deleteProperty(globalThis,"localStorage");
  });
}
const legacy=(weight:number|null)=>({foodLogs:[],workoutLogs:[],
  bodyMetricLogs:weight===null?[]:[{id:"local-row",weight,waist:null,date:"2026-12-18"}]}) as unknown as AppDataSnapshot;
test("legacy edits replace only the old mirror and undo, deletion and reload cannot restore a stale preview",async t=>{
  guestStorage(t);
  const userId=randomUUID(), guestSnapshot=legacy(71);
  const old=prepareGuestImport({userId,guestSnapshot});
  assert.equal(old.records.length,1);
  let sends=0;
  t.mock.method(globalThis,"fetch",async(url:unknown)=>{
    if(url!=="/api/guest-session")sends++;
    return Response.json({});
  });
  await assert.rejects(migrateGuestFactsToUser({userId,guestSnapshot,latest:()=>legacy(72),preview:old}),/PREVIEW_STALE/);
  const edited=prepareGuestImport({userId,guestSnapshot:legacy(72)});
  assert.equal(edited.records.length,1);
  assert.notEqual(edited.records[0].id,old.records[0].id);
  assert.equal(edited.records[0].entry.kind==="body"&&edited.records[0].entry.weightKg,72);
  assert.deepEqual(collectGuestFacts(legacy(72)),edited.records);
  saveGuestCommand({action:"undo",id:randomUUID(),recordId:edited.records[0].id});
  await assert.rejects(migrateGuestFactsToUser({userId,guestSnapshot:legacy(72),preview:edited}),/PREVIEW_STALE/);
  assert.equal(prepareGuestImport({userId,guestSnapshot:legacy(72)}).records.length,0);
  assert.equal(hasGuestFacts(legacy(72)),false);
  const newPreview=prepareGuestImport({userId,guestSnapshot:legacy(73)});
  assert.equal(newPreview.records.length,1);
  await assert.rejects(migrateGuestFactsToUser({userId,guestSnapshot:legacy(null),preview:newPreview}),/PREVIEW_STALE/);
  assert.deepEqual(activeGuestFacts(),[]);
  assert.equal(sends,0);
});

test("only a full unique receipt clears the journal, a lost request can be re-reviewed, and old previews never submit",async t=>{
  guestStorage(t);
  const userId=randomUUID(), guestSnapshot=null;
  for (const weightKg of [70,72]) saveGuestCommand({action:"create",id:randomUUID(),entry:{kind:"body",date:"2026-12-18",weightKg,waistCm:null},source:"manual",text:"",anchorDate:"2026-12-18"});
  const preview=prepareGuestImport({userId,guestSnapshot});
  const payloads:string[]=[];
  t.mock.method(globalThis,"fetch",async(url:unknown,init?:RequestInit)=>{
    if(url==="/api/guest-session")return Response.json({});
    payloads.push(String(init?.body));
    const {workspaceId,records}=preview;
    if(payloads.length===1)return Response.json({workspaceId,count:2,recordIds:[records[0].id,records[0].id]});
    if(payloads.length===2)return Response.json({workspaceId,receipt:null});
    return Response.json({workspaceId,count:2,recordIds:records.map(r=>r.id)});
  });
  await assert.rejects(migrateGuestFactsToUser({userId,guestSnapshot,preview}),/UNCONFIRMED/);
  assert.equal(activeGuestFacts().length,2);
  const pending=prepareGuestImport({userId,guestSnapshot});
  await assert.rejects(migrateGuestFactsToUser({userId,guestSnapshot,preview:pending}),/NOT_COMMITTED/);
  await assert.rejects(migrateGuestFactsToUser({userId,guestSnapshot,preview:pending}),/PREVIEW_STALE/);
  assert.equal(payloads.length,2);
  assert.equal(activeGuestFacts().length,2);
  const again=prepareGuestImport({userId,guestSnapshot});
  assert.deepEqual(again,preview);
  await migrateGuestFactsToUser({userId,guestSnapshot,preview:again});
  assert.equal(payloads[0],payloads[2]);
  assert.equal(activeGuestFacts().length,0);
});
