// Only for isolated simulators. No proxy, disk storage, SMTP or network clients.
import { createServer } from "node:http";

const sub = "11111111-1111-4111-8111-111111111111";
const user = { id: sub, email: "sim@example.invalid", aud: "authenticated", role: "authenticated" };
const encoded = x => Buffer.from(JSON.stringify(x)).toString("base64url");
const expires_at = Math.floor(Date.now() / 1000) + 3600;
const token = encoded({ alg: "HS256", typ: "JWT" }) + "." + encoded({ sub, exp: expires_at }) + ".synthetic";
const recipient = { id: "a".repeat(64), name: "DeepSeek", origin: "https://api.deepseek.com", model: "local-fixture" };
const stats = { logins: 0, today: 0, created: 0, undone: 0, replies: 0, unexpected: 0 };
let refreshedAfterReply = false;
let entry;

const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0], method = req.method;
  const json = (body, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(body));
  };
  function fail() {
    stats.unexpected++;
    console.error("Unexpected fixture request", method, path);
    json({ error: "INVALID_REQUEST" }, 400);
  }
  try {
    if (method === "GET" && path === "/health") return json({ ready: true });
    if (method === "GET" && path === "/evidence") {
      const ok = stats.logins === 1 && stats.today >= 2 && refreshedAfterReply &&
        stats.created === 1 && stats.undone === 1 && stats.replies === 1 && !stats.unexpected;
      return json(stats, ok ? 200 : 409);
    }
    console.log(method, path, new Date().toISOString());
    const auth = req.headers.authorization;
    if (method === "GET" && path === "/api/account/deletion") return json({ available: false });
    if (method === "GET" && path === "/api/ai/coach" && !auth) return json({ available: true, recipient });
    if (method === "GET" && path === "/auth/v1/user" && auth === "Bearer " + token) return json(user);
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 32768) return fail();
    }
    const body = raw ? JSON.parse(raw) : {};
    if (method === "POST" && path === "/auth/v1/token" && body.email === user.email && body.password === "fixture1234") {
      stats.logins++;
      return json({ access_token: token, refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, expires_at, user });
    }
    if (auth !== "Bearer " + token || req.headers["x-workout-owner"] !== sub) return fail();
    if (path === "/api/coach/history") return json({ items: [], next: null });
    if (method === "GET" && path === "/api/workout-sessions") {
      stats.today++;
      if (stats.replies === 1) refreshedAfterReply = true;
      return json({ days: [], session: null, previous: {} });
    }
    if (method === "GET" && path === "/api/personal-records") return json(entry ? [entry] : []);
    const { id, action } = body, createdAt = new Date().toISOString();
    if (method === "POST" && path === "/api/personal-records" && id) {
      const row = body.entry;
      if (action === "create" && !entry && body.source === "conversation" && !body.modelProof &&
        row?.kind === "exercise" && row.exerciseName.toLowerCase() === "squat" && row.weightKg === 40 && row.reps === 8 &&
        row.sets === null && row.rpe === null) {
        stats.created++;
        entry = { id, text: body.text, source: body.source, entry: row, createdAt, undo: null };
      } else if (action === "undo" && entry && !entry.undo && body.recordId === entry.id && id !== entry.id) {
        stats.undone++;
        entry.undo = { id, createdAt };
      } else return fail();
      console.log("Confirmed synthetic", action);
      return json({ id, recordId: entry.id, action, createdAt });
    }
    if (method === "POST" && path === "/api/ai/coach" && entry?.undo && body.recipient === recipient.id &&
      body.consent === "coach-model-v2" && body.text.toLowerCase() === "hello" && !body.history.length && id) {
      stats.replies++;
      res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" });
      res.write(JSON.stringify({ type: "text", text: "Local response" }) + "\n");
      const result = { requestId: id, message: "Local response complete", provider: "fixture", model: recipient.model, sources: [] };
      return setTimeout(() => res.end(JSON.stringify({ type: "result", result }) + "\n"), 250);
    }
    fail();
  } catch { fail(); }
});
server.listen(55273, "127.0.0.1", () => console.log("Synthetic iOS API ready"));
