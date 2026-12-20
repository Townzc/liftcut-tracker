import AsyncStorage from "@react-native-async-storage/async-storage";
import type { OutboxState } from "@liftcut/core/workout-outbox";
import { createContext, use, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import { accountAuth, apiBase, apiHeaders } from "./api";
import { MobileOutbox } from "./outbox";
import { outboxApi } from "./outbox-api";
import { outboxStore } from "./outbox-store";
import { PersonalQueue, personalResponseStatus } from "./personal-queue";
import { startQueueSync } from "./queue-sync";
import { useSession } from "./session";
import { ownerRuntime } from "./owner-runtime";

const Workout = createContext<{ outbox: MobileOutbox | null; state: OutboxState | null; personal: PersonalQueue | null } | null>(null);

/**
 * The account's write queues, shared by every screen: workout operations in SQLite and
 * confirmed body/food entries in app storage. Both survive restarts and never mix accounts.
 */
export function WorkoutProvider({ children }: PropsWithChildren) {
  const { session: auth, getAuth } = useSession();
  const owner = auth?.user.id, [state, setState] = useState<OutboxState | null>(null);
  const credentials = useMemo(() => accountAuth(owner, getAuth), [owner, getAuth]);
  const outbox = useMemo(() => owner ? new MobileOutbox(owner, outboxStore, outboxApi(credentials), setState) : null, [owner, credentials]);
  const personal = useMemo(() => owner ? new PersonalQueue(owner, AsyncStorage, async (body, signal) => {
    const auth = credentials();
    if (!auth) return 401;
    const response = await fetch(`${apiBase}/api/personal-records`, { method: "POST", headers: apiHeaders(auth, true), body, signal });
    return personalResponseStatus(response, body);
  }) : null, [owner, credentials]);
  const worker = useMemo(() => ({ stop: () => { outbox?.dispose(); personal?.dispose(); },
    idle: async () => { await Promise.all([outbox?.whenIdle(), personal?.whenIdle()]); } }), [outbox, personal]);
  useEffect(() => {
    if (!owner || !outbox || !personal || ownerRuntime.isBlocked(owner)) return;
    const release = ownerRuntime.register(owner, worker), stop = startQueueSync(outbox, personal, AppState);
    return () => { stop(); release(); };
  }, [owner, outbox, personal, worker]);
  const value = useMemo(() => ({ outbox, state: state?.owner === owner ? state : null, personal }), [outbox, state, owner, personal]);
  return <Workout.Provider value={value}>{children}</Workout.Provider>;
}
export function useWorkout() {
  const value = use(Workout);
  if (!value) throw new Error("useWorkout must be used inside WorkoutProvider");
  return value;
}
