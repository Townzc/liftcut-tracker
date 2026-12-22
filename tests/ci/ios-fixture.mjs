// Only for isolated simulators. No proxy, disk storage, SMTP or network clients.
import { createServer } from "node:http";
import { createHash } from "node:crypto";

const sub = "11111111-1111-4111-8111-111111111111";
const user = { id: sub, email: "sim@example.invalid", aud: "authenticated", role: "authenticated" };
const encoded = x => Buffer.from(JSON.stringify(x)).toString("base64url");
const expires_at = Math.floor(Date.now() / 1000) + 3600;
const tokenFor = use => encoded({ alg: "HS256", typ: "JWT" }) + "." + encoded({ sub, exp: expires_at, use }) + ".synthetic";
const token = tokenFor("app"), temporary = tokenFor("confirmation"), fresh = tokenFor("reauth");
const code = "local-simulator-confirmation-code", receipt = "synthetic-deletion-receipt-for-one-simulator-only";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const confirmed = { ...user, email_confirmed_at: new Date().toISOString() };
const session = access_token => ({ access_token, refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, expires_at, user: confirmed });
let challenge, callback, deletionId;
const recipient = { id: "a".repeat(64), name: "DeepSeek", origin: "https://api.deepseek.com", model: "local-fixture" };
const stats = { signups: 0, exchanges: 0, checked: 0, released: 0, logins: 0, today: 0, created: 0, undone: 0, replies: 0,
  partial: 0, reauth: 0, verified: 0, closed: 0, deletions: 0, resumes: 0, signedOut: 0, unexpected: 0 };
let refreshedAfterReply = false;
let callbackIssuedAt, exchangeStartedAt, confirmationMs;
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
      const { today, resumes, unexpected, ...once } = stats;
      const ok = today >= 3 && refreshedAfterReply && resumes === 2 && !unexpected && Object.values(once).every(n => n === 1)
        && Number.isFinite(callbackIssuedAt) && Number.isFinite(confirmationMs) && confirmationMs <= 20000;
      return json(stats, ok ? 200 : 409);
    }
    console.log(method, path, new Date().toISOString());
    const auth = req.headers.authorization;
    const params = new URL(req.url, "http://127.0.0.1:55273").searchParams;
    if (method === "GET" && path === "/callback" && callback) {
      callbackIssuedAt ??= performance.now();
      return json({ url: callback });
    }
    if (method === "GET" && path === "/api/account/deletion" && !auth) return json({ available: true });
    if (method === "GET" && path === "/api/ai/coach" && !auth) return json({ available: true, recipient });
    if (method === "GET" && path === "/auth/v1/user") {
      if (auth === "Bearer " + temporary && stats.exchanges && !stats.released) stats.checked++;
      else if (auth === "Bearer " + fresh && stats.reauth && !stats.closed) stats.verified++;
      else if (auth !== "Bearer " + token || !stats.logins || stats.signedOut) return fail();
      return json(confirmed);
    }
    if (method === "POST" && path === "/auth/v1/logout" && params.get("scope") === "local") {
      if (auth === "Bearer " + temporary && stats.checked) {
        stats.released++;
        confirmationMs = performance.now() - exchangeStartedAt;
        console.log("Simulator timing from exchange to local logout (ms)", Math.round(confirmationMs));
      } else if (auth === "Bearer " + fresh && stats.verified) stats.closed++;
      else if (auth === "Bearer " + token && stats.resumes === 2) stats.signedOut++;
      else return fail();
      res.writeHead(204); res.end(); return;
    }
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 32768) return fail();
    }
    const body = raw ? JSON.parse(raw) : {};
    const credentials = body.email === user.email && body.password === "fixture1234";
    if (method === "POST" && path === "/auth/v1/signup" && !credentials) console.error("Signup fixture mismatch", body.email === user.email ? "password input" : "email input");
    else if (method === "POST" && path === "/auth/v1/signup") console.log(stats.signups ? "Duplicate signup" : "Signup input matched");
    if (method === "POST" && path === "/auth/v1/signup" && credentials && !stats.signups) {
      const target = new URL(params.get("redirect_to")), attempt = target.searchParams.get("attempt");
      if (!uuid.test(attempt) || target.href !== `https://www.liftcuttracker.com/auth/mobile-callback?attempt=${attempt}&lang=en`
        || body.code_challenge_method !== "s256" || !/^[\w-]{43}$/.test(body.code_challenge)) return fail();
      challenge = body.code_challenge;
      // Only return a local scheme to the driver. Never navigate to or proxy the email destination.
      callback = `liftcut://auth/callback?attempt=${attempt}&code=${code}&lang=en`;
      stats.signups++;
      return json(user);
    }
    if (method === "POST" && path === "/auth/v1/token") {
      if (params.get("grant_type") === "pkce" && body.auth_code === code && challenge && !stats.exchanges &&
        createHash("sha256").update(body.code_verifier).digest("base64url") === challenge) {
        exchangeStartedAt = performance.now();
        console.log("Simulator timing from URL retrieval through launch to exchange (ms)", Math.round(exchangeStartedAt - callbackIssuedAt));
        stats.exchanges++;
        return json(session(temporary));
      }
      if (params.get("grant_type") !== "password" || !credentials || !stats.released) return fail();
      if (!stats.logins) { stats.logins++; return json(session(token)); }
      if (!stats.replies || stats.reauth) return fail();
      stats.reauth++;
      return json(session(fresh));
    }
    if (req.headers["x-workout-owner"] !== sub) return fail();
    if (path === "/api/account/deletion") {
      if (method === "POST" && auth === "Bearer " + fresh && stats.verified && !stats.closed &&
          !deletionId && body.confirmed === true && uuid.test(body.requestId)) {
        deletionId = body.requestId;
        stats.deletions++;
        return json({ status: "pending", requestId: deletionId, receipt }, 202);
      }
      if (method === "DELETE" && !auth && deletionId && stats.closed && req.headers["x-liftcut-deletion-receipt"] === "1" &&
          body.receipt === receipt && Object.keys(body).length === 1) {
        stats.resumes++;
        if (stats.resumes === 1) return json({ error: "pending" }, 409);
        return json({ status: "deleted", requestId: deletionId });
      }
      return fail();
    }
    if (auth !== "Bearer " + token || !stats.logins || deletionId) return fail();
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
    if (method === "POST" && path === "/api/ai/coach" && stats.replies && body.recipient === recipient.id &&
      body.consent === "coach-model-v2" && body.text.toLowerCase() === "wait" && id) {
      stats.partial++;
      res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" });
      res.write(JSON.stringify({ type: "text", text: "Partial reply" }) + "\n");
      const timer = setTimeout(() => res.end(), 45000);
      res.on("close", () => clearTimeout(timer));
      return;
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
