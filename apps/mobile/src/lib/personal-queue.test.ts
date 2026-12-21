import assert from "node:assert/strict";
import { test } from "node:test";
import { PersonalQueue, personalResponseStatus, type KeyValueStore } from "./personal-queue";

const memory = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: async k => data.get(k) ?? null, setItem: async (k, v) => { data.set(k, v); }, removeItem: async k => { data.delete(k); }, getAllKeys: async () => [...data.keys()] };
};
const body = (id: string, weightKg = 72.5) => ({ action: "create" as const, id, entry: { kind: "body" as const, date: "2026-10-18", weightKg, waistCm: null },
  source: "conversation" as const, text: "昨天早上称了七十二点五公斤", anchorDate: "2026-10-19" });
const ids = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"];

test("a confirmed entry is stored once, resent with the same bytes and removed only after the server acknowledges it", async () => {
  const store = memory(), sent: string[] = [], replies = [503, 200, 200];
  const queue = new PersonalQueue("owner-1", store, async b => { sent.push(b); return replies.shift()!; });
  await queue.submit(body(ids[0])); await queue.submit(body(ids[0])); // A double tap is one request.
  await assert.rejects(queue.submit(body(ids[0], 80)), /CONFLICT/); // Same id, different content.
  assert.equal(await queue.drain(), "retry"); assert.equal(store.data.size, 1);
  await queue.submit(body(ids[1]));
  assert.equal(await queue.drain(), "synced"); assert.equal(store.data.size, 0);
  assert.equal(sent[0], sent[1]); assert.equal(JSON.parse(sent[1]).entry.waistCm, null); // Unknown stays null, never 0.
  assert.deepEqual(sent.map(s => JSON.parse(s).id), [ids[0], ids[0], ids[1]]);
});

test("auth failures keep the queue; a rejected entry stops it until discarded; accounts never mix", async () => {
  const store = memory(), replies = [401, 409, 200];
  const queue = new PersonalQueue("owner-1", store, async () => replies.shift()!);
  await new PersonalQueue("owner-2", store, async () => 200).submit(body(ids[1]));
  await queue.submit(body(ids[0]));
  assert.equal(await queue.drain(), "auth"); assert.deepEqual(await queue.pending(), ["liftcut-personal-v1:owner-1:" + ids[0]]);
  assert.equal(await queue.drain(), "conflict"); assert.equal(await queue.drain(), "conflict");
  await assert.rejects(queue.submit(body(ids[1])), /CONFLICT/);
  await queue.discard(queue.snapshot().conflict!); assert.deepEqual(await queue.pending(), []);
  assert.deepEqual([...store.data.keys()], ["liftcut-personal-v1:owner-2:" + ids[1]]);
});

test("offline restart shows the exact rejected entry, and discarding it preserves the other account and resumes the tail", async () => {
  for (const code of [400, 404, 409]) {
    const store = memory(), a = new PersonalQueue("a", store, async () => code);
    const b = new PersonalQueue("b", store, async () => 200);
    await b.submit(body(ids[0], 80));
    await a.submit(body(ids[0])); await a.submit(body(ids[1], 76));
    const [first, second] = await a.pending(), tail = store.data.get(second);
    const snapshots: string[] = [];
    a.subscribe(() => snapshots.push(a.snapshot().writes.get(ids[0])!));
    assert.equal(await a.drain(), "conflict");
    const stale = a.snapshot().conflict!;
    assert.deepEqual(stale.entry, body(ids[0]).entry);
    assert.deepEqual(snapshots, ["rejected"]);
    a.dispose();
    const sent: string[] = [], next = new PersonalQueue("a", store, async bytes => { sent.push(bytes); return 200; });
    await assert.rejects(next.submit(body(ids[1], 76)), /CONFLICT/);
    assert.equal(await next.drain(), "conflict");
    assert.deepEqual(sent, []);
    const current = next.snapshot().conflict!;
    await assert.rejects(next.discard(stale), /CONFLICT_CHANGED/);
    await assert.rejects(b.discard(current), /CONFLICT_CHANGED/);
    assert.equal(store.data.has(first), true);
    const original = store.removeItem;
    store.removeItem = async () => { throw Error("cannot write"); };
    await assert.rejects(next.discard(current), /cannot write/);
    assert.equal(next.snapshot().conflict, current);
    store.removeItem = original;
    await next.discard(current);
    await assert.rejects(next.discard(current), /CONFLICT_CHANGED/);
    assert.equal(next.snapshot().writes.get(ids[0]), "discarded");
    assert.deepEqual(await next.pending(), [second]);
    assert.equal(await next.drain(), "synced");
    assert.deepEqual(sent, [tail]);
    assert.equal(next.snapshot().writes.get(ids[1]), "saved");
    assert.equal((await b.pending()).length, 1);
    assert.equal(await b.drain(), "synced");
  }
});

test("replaced bytes, ambiguous success and stale UI never remove or acknowledge a different entry", async () => {
  const store = memory(), queue = new PersonalQueue("a", store, async () => 409);
  await queue.submit(body(ids[0])); await queue.drain();
  const conflict = queue.snapshot().conflict!, [key] = await queue.pending();
  const changed = JSON.stringify(body(ids[0], 88));
  store.data.set(key, changed);
  await assert.rejects(queue.discard(conflict), /CONFLICT_CHANGED/);
  assert.equal(store.data.get(key), changed);
  assert.notEqual(queue.snapshot().writes.get(ids[0]), "saved");
  const stale = new PersonalQueue("a", store, async () => { store.data.set(key, "changed"); return 200; });
  assert.equal(await stale.drain(), "retry");
  assert.equal(store.data.get(key), "changed");
  assert.notEqual(stale.snapshot().writes.get(ids[0]), "saved");
});

test("HTTP status alone is not a receipt, and account switches or disabled routes keep the entry", async () => {
  const command = body(ids[0]), bytes = JSON.stringify(command);
  const receipt = { id: ids[0], action: "create", recordId: ids[0], createdAt: "2026-10-18T10:30:00.000Z" };
  for (const value of [{}, null, { ...receipt, id: ids[1] }, { ...receipt, action: "undo" }, { ...receipt, recordId: ids[1] }, { ...receipt, createdAt: "" }])
    assert.equal(await personalResponseStatus(Response.json(value), bytes), 503);
  assert.equal(await personalResponseStatus(new Response("<html>Login</html>"), bytes), 503);
  assert.equal(await personalResponseStatus(Response.json(receipt), bytes), 200);
  assert.equal(await personalResponseStatus(Response.json({ error: "ACCOUNT_CHANGED" }, { status: 409 }), bytes), 401);
  assert.equal(await personalResponseStatus(Response.json({ error: "NOT_OPEN" }, { status: 404 }), bytes), 503);
  for (const status of [400,404,409]) {
    assert.equal(await personalResponseStatus(new Response("<html>Proxy</html>", { status }), bytes), 503);
    assert.equal(await personalResponseStatus(Response.json({ error: "UNEXPECTED" }, { status }), bytes), 503);
  }
  assert.equal(await personalResponseStatus(Response.json({ error: "CONTENT_CONFLICT" }, { status: 409 }), bytes), 409);
});

test("a broken local value can be resolved without sending it to the server", async () => {
  const store = memory(), key = "liftcut-personal-v1:a:" + ids[0];
  store.data.set(key, "{");
  let sends = 0;
  const queue = new PersonalQueue("a", store, async () => { sends++; return 200; });
  assert.equal(await queue.drain(), "conflict");
  assert.equal(sends, 0);
  assert.equal(queue.snapshot().conflict?.entry, null);
  await queue.discard(queue.snapshot().conflict!);
  assert.deepEqual(await queue.pending(), []);
});

test("two screens, a restart and lost responses still use exactly the original undo", async () => {
  const store = memory(), sent: string[] = [];
  const id = "00000000-0000-4000-8000-000000000003";
  const command = { action: "undo" as const, id, recordId: ids[0] };
  const first = new PersonalQueue("a", store, async b => { sent.push(b); return 503; });
  const secondTap = { ...command, id: ids[1] };
  await Promise.all([first.submit(command), assert.rejects(first.submit(secondTap), /UNDO_ALREADY_REQUESTED/)]);
  assert.equal(first.snapshot().undos.get(ids[0]), id);
  assert.equal(await first.drain(), "retry");
  first.dispose();
  const restarted = new PersonalQueue("a", store, async b => { sent.push(b); return 200; });
  await assert.rejects(restarted.submit(secondTap), /UNDO_ALREADY_REQUESTED/);
  assert.equal(restarted.snapshot().writes.get(id), "pending");
  const other = new PersonalQueue("b", store, async () => { throw Error("wrong owner"); });
  assert.equal(await other.drain(), "synced");
  assert.equal(other.snapshot().undos.size, 0);
  assert.equal(await restarted.drain(), "synced");
  assert.equal(restarted.snapshot().writes.get(id), "saved");
  await restarted.submit(command);
  await assert.rejects(restarted.submit(secondTap), /UNDO_ALREADY_REQUESTED/);
  assert.equal(await restarted.drain(), "synced");
  assert.equal(sent.length, 2);
  assert.equal(sent[0], sent[1]);
  assert.deepEqual(JSON.parse(sent[0]), command);
  assert.equal(store.data.size, 0);
});

test("discarding a rejected undo never voids the entry or suppresses the owner's next request", async () => {
  const store = memory(), queue = new PersonalQueue("a", store, async () => 409);
  await queue.submit({ action: "undo", id: ids[1], recordId: ids[0] });
  assert.equal(await queue.drain(), "conflict");
  const restarted = new PersonalQueue("a", store, async () => 200);
  assert.equal(await restarted.drain(), "conflict");
  assert.equal(restarted.snapshot().undos.get(ids[0]), ids[1]);
  assert.equal(restarted.snapshot().writes.get(ids[1]), "rejected");
  await restarted.discard(restarted.snapshot().conflict!);
  assert.equal(restarted.snapshot().undos.size, 0);
  const id = "00000000-0000-4000-8000-000000000003";
  await restarted.submit({ action: "undo", id, recordId: ids[0] });
  assert.equal(await restarted.drain(), "synced");
  assert.equal(restarted.snapshot().undos.get(ids[0]), id);
});
