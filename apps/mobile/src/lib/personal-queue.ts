import { personalCommandSchema, type PersonalCommand, type PersonalEntry } from "@liftcut/core/personal-records";

export type KeyValueStore = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>; getAllKeys(): Promise<readonly string[]> };
export type PersonalStatus = "synced" | "retry" | "auth" | "conflict";
type WriteState = "pending" | "saved" | "discarded" | "rejected";
export type PersonalConflict = Readonly<{ id: string; entry: PersonalEntry | null }>;
type Snapshot = { conflict: PersonalConflict | null; writes: ReadonlyMap<string, WriteState> };
const prefix = (owner: string) => `liftcut-personal-v1:${owner}:`;
// One atomic replacement, no second copy of the entry or its signed proof. Existing
// unmarked v1 values are still the original request bytes and are sent unchanged.
const rejected = "rejected-v1:";

/** A redirected login page or an unrelated 2xx response is never a write receipt. */
export async function personalResponseStatus(response: Response, body: string): Promise<number> {
  if (!response.ok && ![404, 409].includes(response.status)) return response.status;
  const value = await response.json().catch(() => null);
  if (!response.ok) {
    if (value?.error === "ACCOUNT_CHANGED") return 401;
    if (value?.error === "NOT_OPEN" || !value?.error) return 503;
    return response.status;
  }
  const request = personalCommandSchema.parse(JSON.parse(body));
  const record = request.action === "create" ? request.id : request.recordId;
  return value?.id === request.id && value.action === request.action && value.recordId === record
    && typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt)) ? 200 : 503;
}

/** Each confirmed command keeps its UUID and original bytes until a matching receipt
 * or the owner's explicit decision about that exact rejected command. */
export class PersonalQueue {
  private running: Promise<PersonalStatus> | null = null;
  private disposed = false;
  private controller = new AbortController();
  private writing: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();
  private state: Snapshot = { conflict: null, writes: new Map() };
  private blocked: { key: string; value: string } | null = null;
  private restored = false;
  constructor(readonly owner: string, private store: KeyValueStore, private post: (body: string, signal?: AbortSignal) => Promise<number>) {}
  snapshot = () => this.state;
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  private publish(id: string, status: WriteState, conflict = this.state.conflict) {
    if (this.disposed || (this.state.writes.get(id) === status && conflict === this.state.conflict)) return;
    const writes = new Map(this.state.writes);
    writes.set(id, status);
    this.state = { conflict, writes };
    this.listeners.forEach(fn => fn());
  }
  dispose() { this.disposed = true; this.controller.abort(); this.listeners.clear(); }
  async whenIdle() { await Promise.allSettled([this.writing, this.running]); }
  private active() { if (this.disposed) throw Error("QUEUE_DISPOSED"); }
  private change(work: () => Promise<void>) {
    const next = this.writing.then(() => { this.active(); return work(); });
    this.writing = next.catch(() => {}); return next;
  }
  async pending(): Promise<string[]> { return (await this.store.getAllKeys()).filter(k => k.startsWith(prefix(this.owner))).sort(); }
  private block(key: string, value: string) {
    this.active();
    let entry: PersonalEntry | null = null;
    const id = key.slice(prefix(this.owner).length);
    try {
      const req = personalCommandSchema.parse(JSON.parse(value.slice(rejected.length)));
      if (req.id === id && req.action === "create") entry = req.entry;
    } catch { /* Never send corrupted bytes. The owner can still remove this local item. */ }
    this.blocked = { key, value };
    this.publish(id, "rejected", { id, entry });
  }
  /** Check before any submit or replay, even when offline after a restart. */
  private async restore() {
    if (this.restored) return;
    for (const key of await this.pending()) {
      const value = await this.store.getItem(key);
      this.active();
      if (value?.startsWith(rejected)) { this.block(key, value); break; }
    }
    this.restored = true;
  }
  async submit(command: PersonalCommand) {
    return this.change(async () => {
      await this.restore();
      if (this.blocked) throw new Error("CONFLICT");
      const request = personalCommandSchema.parse(command), body = JSON.stringify(request), key = prefix(this.owner) + request.id;
      const old = await this.store.getItem(key); this.active();
      if (old !== null && old !== body) throw new Error("CONFLICT");
      if (old === null) await this.store.setItem(key, body);
      this.publish(request.id, "pending");
    });
  }
  drain(): Promise<PersonalStatus> {
    if (this.disposed) return Promise.resolve("auth");
    return this.running ??= this.run().catch((): PersonalStatus => this.disposed ? "auth" : "retry").finally(() => { this.running = null; });
  }
  async discard(expected: PersonalConflict) {
    return this.change(async () => {
      const current = this.blocked;
      if (!current || expected !== this.state.conflict) throw new Error("CONFLICT_CHANGED");
      const value = await this.store.getItem(current.key);
      this.active();
      if (value === current.value) await this.store.removeItem(current.key);
      this.blocked = null;
      this.restored = false;
      this.publish(expected.id, value === current.value ? "discarded" : "pending", null);
      if (value !== current.value) throw new Error("CONFLICT_CHANGED");
    });
  }
  private async run(): Promise<PersonalStatus> {
    await this.change(() => this.restore());
    if (this.blocked) return "conflict";
    for (const key of await this.pending()) {
      this.active();
      const body = await this.store.getItem(key);
      this.active();
      if (body === null) continue;
      const id = key.slice(prefix(this.owner).length);
      if (body.startsWith(rejected)) { this.block(key, body); return "conflict"; }
      let valid = false;
      try { valid = personalCommandSchema.parse(JSON.parse(body)).id === id; } catch { /* Local conflict. */ }
      this.publish(id, "pending");
      const status = valid ? await this.post(body, this.controller.signal) : 400;
      this.active();
      if (status === 401 || status === 403) return "auth";
      const conflict = [400, 404, 409].includes(status);
      if (!conflict && status !== 200) return "retry";
      await this.change(async () => {
        const current = await this.store.getItem(key); this.active();
        if (current !== body) throw new Error("COMMAND_CHANGED");
        if (conflict) {
          await this.store.setItem(key, rejected + body);
          this.block(key, rejected + body);
        } else {
          await this.store.removeItem(key);
          this.publish(id, "saved");
        }
      });
      if (conflict) return "conflict";
    }
    return "synced";
  }
}
