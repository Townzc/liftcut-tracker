"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { personalCommandSchema, personalResponseStatus, type PersonalCommand, type PersonalRecord } from "@/lib/personal-records";
import {guestRecords,saveGuestCommand,GUEST_RECORD_EVENT} from "@/lib/guest-records";
import {collectGuestFacts} from "@/services/guest-fact-migration";
import {useTrackerStore} from "@/store/use-tracker-store";
import {ownerLifecycle} from "@/lib/owner-lifecycle";

type Pending = {key: string; body: string; rejected: boolean; command: PersonalCommand | null};
type Context = {owner: string | null; guest:boolean; canWrite:boolean; records: PersonalRecord[]; pending: Pending[]; loading: boolean; error: string;
  submit: (command: PersonalCommand) => Promise<boolean>; retry: () => void; discard: (expected: Pending) => void};
const RecordsContext = createContext<Context | null>(null);
const prefix = (owner: string) => `liftcut-personal-v1:${owner}:`;
const rejection = "rejected-v1:";
function readPending(owner: string): Pending[] {
  const start = prefix(owner);
  return Object.keys(localStorage).filter(key => key.startsWith(start)).sort().map(key => {
    const body = localStorage.getItem(key)!, marked = body.startsWith(rejection);
    let command: PersonalCommand | null = null;
    try {
      const parsed = personalCommandSchema.parse(JSON.parse(marked ? body.slice(rejection.length) : body));
      if (parsed.id === key.slice(start.length)) command = parsed;
    } catch { /* Corrupt requests may be removed locally, never sent. */ }
    return { key, body, rejected: marked || !command, command };
  });
}

/** Immutable requests survive navigation/response loss; concurrent tabs safely replay the same UUID. */
export function PersonalRecordsProvider({owner,guest=false, children}: {owner: string | null; guest?:boolean; children: ReactNode}) {
  const [records,setRecords] = useState<PersonalRecord[]>([]), [pending,setPending] = useState<Pending[]>([]);
  const [loading,setLoading] = useState(!!owner), [error,setError] = useState("");
  const alive = useRef(true), flight = useRef(false);
  const controller=useRef(new AbortController());
  const requested = useRef(false);
  const synchronize = useCallback(async function sync() {
    if(guest&&!owner){try{collectGuestFacts(useTrackerStore.getState().guestSnapshot);setRecords(guestRecords());setError("");}catch{setError("storage");}setLoading(false);return;}
    if (!owner || !alive.current || !ownerLifecycle.active(owner)) return;
    if (flight.current) { requested.current = true; return; }
    requested.current = false;
    flight.current = true;
    try {
      const queue = readPending(owner); setPending(queue);
      const conflict = queue.some(item => item.rejected);
      if (conflict) setError("conflict");
      if (!navigator.onLine) return;
      for (const item of queue) {
        if (!alive.current) return;
        if (conflict) break;
        if (localStorage.getItem(item.key) !== item.body) throw Error("retry");
        const status = await ownerLifecycle.run(owner, async () => {
          const response = await fetch("/api/personal-records", { method:"POST", headers:{
            "Content-Type":"application/json", "X-Workout-Owner":owner }, body:item.body, signal:controller.current.signal });
          return personalResponseStatus(response, item.body);
        });
        if (!alive.current || !ownerLifecycle.active(owner)) return;
        // A concurrent tab may have replaced or already committed this request.
        if (localStorage.getItem(item.key) !== item.body) { setPending(readPending(owner)); throw Error("retry"); }
        if (status === 401 || status === 403) throw Error("auth");
        if ([400,404,409].includes(status)) {
          localStorage.setItem(item.key, rejection + item.body);
          setPending(readPending(owner)); setError("conflict");
          break;
        }
        if (status !== 200) throw Error("retry");
        localStorage.removeItem(item.key);
        setPending(readPending(owner));
      }
      const data: PersonalRecord[] = await ownerLifecycle.run(owner,async()=>{
        const response = await fetch("/api/personal-records",{headers:{"X-Workout-Owner":owner},cache:"no-store",signal:controller.current.signal});
        if (!response.ok) throw new Error([401,403,409].includes(response.status) ? "auth" : response.status === 404 ? "unavailable" : "load");
        return response.json();
      });
      if (alive.current) {setRecords(data); setError(readPending(owner).some(item => item.rejected) ? "conflict" : "");}
    } catch (e) {
      if (alive.current) setError(e instanceof Error && ["auth","conflict","load","unavailable"].includes(e.message) ? e.message : "retry");
    } finally {
      flight.current = false;
      if (alive.current) {
        setLoading(false);
        // A new entry or a discard during the initial GET must not wait for the next poll.
        if (requested.current) void sync();
      }
    }
  },[owner,guest]);
  useEffect(() => {
    alive.current=true;controller.current=new AbortController();
    const unregister=owner?ownerLifecycle.register(owner,()=>{alive.current=false;controller.current.abort();}):()=>{};
    void synchronize();
    const wake = () => void synchronize();
    window.addEventListener("online",wake); window.addEventListener("storage",wake); window.addEventListener("focus",wake);
    window.addEventListener(GUEST_RECORD_EVENT,wake);
    const interval = window.setInterval(wake,15000);
    return () => {unregister();controller.current.abort();alive.current=false; window.clearInterval(interval); window.removeEventListener("online",wake); window.removeEventListener("storage",wake); window.removeEventListener("focus",wake);window.removeEventListener(GUEST_RECORD_EVENT,wake);};
  },[synchronize,owner]);
  async function submit(command: PersonalCommand) {
    if(!alive.current || (owner&&!ownerLifecycle.active(owner)))return false;
    if(guest&&!owner){try{saveGuestCommand(command);setRecords(guestRecords());setError("");return true;}catch{setError("storage");return false;}}
    if (!owner) {setError("auth"); return false;}
    try {
      if (readPending(owner).some(item => item.rejected)) {setError("conflict"); return false;}
      const req = personalCommandSchema.parse(command), body = JSON.stringify(req);
      // A deterministic key per UUID makes double-clicks and retries one operation.
      const key = prefix(owner)+req.id, old = localStorage.getItem(key);
      if (old !== null && old !== body) throw new Error("conflict");
      localStorage.setItem(key,body);
      if (localStorage.getItem(key) !== body) throw new Error("storage");
      setPending(readPending(owner)); setError(""); void synchronize(); return true;
    } catch {setError("storage"); return false;}
  }
  function discard(expected: Pending) {
    if (!alive.current || !owner || !ownerLifecycle.active(owner)) return;
    try {
      const current = readPending(owner).find(item => item.rejected);
      if (current && current.key === expected.key && current.body === expected.body) localStorage.removeItem(current.key);
      const queue = readPending(owner);
      setPending(queue);
      setError(queue.some(item => item.rejected) ? "conflict" : "");
      void synchronize();
    } catch { setError("storage"); }
  }
  return <RecordsContext.Provider value={{owner,guest,canWrite:!!owner||guest,records,pending,loading,error,submit,retry:()=>void synchronize(),discard}}>{children}</RecordsContext.Provider>;
}
export function usePersonalRecords() {
  const value = useContext(RecordsContext); if (!value) throw new Error("PersonalRecordsProvider required"); return value;
}
