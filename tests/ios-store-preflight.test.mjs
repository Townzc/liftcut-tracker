import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { inspectStore, inspectTestFlight } from "../scripts/check-ios-store.mjs";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const eas = read("../apps/mobile/eas.json"), app = read("../apps/mobile/app.json");
const env = { EXPO_PUBLIC_API_URL: "https://www.liftcuttracker.com",
  EXPO_PUBLIC_SUPABASE_URL: "https://ksyopvedhzpxirfyfkhw.supabase.co",
  EXPO_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_synthetic_fixture_not_a_real_key" };

test("valid store configuration is never an App Store or device acceptance", () => {
  const result = inspectStore(eas, app, env);
  assert.equal(result.configurationValid, true); assert.equal(result.appStoreReady, false);
  assert.ok(result.remainingReleaseGates.includes("signed-device-acceptance"));
});

test("the iOS beta alone enables both account paths and inherits device signing", () => {
  const result = inspectTestFlight(eas, app, env);
  assert.equal(result.configurationValid, true);
  assert.equal(result.appStoreReady, false);
  assert.equal(result.profile, "ios-testflight");
  assert.equal(inspectTestFlight(eas, app).configurationValid, false);
  const altered = structuredClone(eas);
  altered.build["ios-store"].ios.simulator = true;
  assert.equal(inspectTestFlight(altered, app, env).configurationValid, false);
  for (const [name, profile] of Object.entries(eas.build)) {
    if (name !== "ios-testflight") assert.doesNotMatch(JSON.stringify(profile), /EXPO_PUBLIC_MOBILE_/);
  }
});

test("a different beta base, extra flag, missing gate or signing override blocks preflight", () => {
  for (const change of [
    p => { p.extends = "preview"; },
    p => { p.ios.simulator = true; },
    p => { p.withoutCredentials = true; },
    p => { p.ios.env.EXPO_PUBLIC_MOBILE_EMAIL_SIGNUP = "false"; },
    p => { delete p.ios.env.EXPO_PUBLIC_MOBILE_ACCOUNT_DELETION; },
    p => { p.ios.env.SECRET = "DO_NOT_ECHO"; },
    p => { p.env = { EXPO_PUBLIC_API_URL: "https://example.org" }; },
  ]) {
    const changed = structuredClone(eas);
    change(changed.build["ios-testflight"]);
    const result = inspectTestFlight(changed, app, env);
    assert.equal(result.configurationValid, false);
    assert.doesNotMatch(JSON.stringify(result), /DO_NOT_ECHO/);
  }
});
test("internal, simulator, inherited and development profiles cannot stand in for store", () => {
  for (const change of [{ distribution: "internal" }, { developmentClient: true }, { extends: "preview" },
    { environment: "preview" }, { ios: { buildConfiguration: "Release", simulator: true } }]) {
    const changed = structuredClone(eas); Object.assign(changed.build["ios-store"], change);
    assert.equal(inspectStore(changed, app, env).configurationValid, false);
  }
});
test("missing and nonproduction endpoints fail without echoing input values", () => {
  assert.equal(inspectStore(eas, app).configurationValid, false);
  for (const url of ["http://127.0.0.1:3000", "https://example.com", "https://www.liftcuttracker.com/?token=private-value"]) {
    const result = inspectStore(eas, app, { ...env, EXPO_PUBLIC_API_URL: url });
    assert.equal(result.configurationValid, false); assert.ok(!JSON.stringify(result).includes(url));
  }
});
test("platform overrides cannot turn a valid root profile into an internal/dev build", () => {
  for (const change of [{ distribution: "internal" }, { developmentClient: true },
    { environment: "preview" }, { autoIncrement: false }, { env: { SECRET: "DO_NOT_DISCLOSE" } }]) {
    const changed = structuredClone(eas); Object.assign(changed.build["ios-store"].ios, change);
    const result = inspectStore(changed, app, env);
    assert.equal(result.configurationValid, false); assert.ok(!JSON.stringify(result).includes("DO_NOT_DISCLOSE"));
  }
});
test("secret keys and signed-in user tokens are rejected; legacy anon format remains supported", () => {
  const jwt = role => ["header", Buffer.from(JSON.stringify({ role })).toString("base64url"), "signature"].join(".");
  for (const key of ["sb_secret_DO_NOT_DISCLOSE", jwt("service_role"), jwt("authenticated")]) {
    const result = inspectStore(eas, app, { ...env, EXPO_PUBLIC_SUPABASE_ANON_KEY: key });
    assert.equal(result.configurationValid, false); assert.ok(!JSON.stringify(result).includes(key));
  }
  assert.equal(inspectStore(eas, app, { ...env, EXPO_PUBLIC_SUPABASE_ANON_KEY: jwt("anon") }).configurationValid, true);
  assert.equal(inspectStore(eas, app, { ...env, SERVICE_ROLE_KEY: "DO_NOT_DISCLOSE" }).configurationValid, false);
});
test("wrong app/project and inline environment cannot bypass reviewed target checks", () => {
  const changedApp = structuredClone(app); changedApp.expo.ios.bundleIdentifier = "com.example.other";
  assert.equal(inspectStore(eas, changedApp, env).configurationValid, false);
  changedApp.expo.extra.eas.projectId = "other";
  assert.ok(inspectStore(eas, changedApp, env).issues.includes("unreviewed-expo-project"));
  const changedEas = structuredClone(eas); changedEas.build["ios-store"].env = { SECRET: "DO_NOT_DISCLOSE" };
  assert.equal(inspectStore(changedEas, app, env).configurationValid, false);
});

test("unsigned or custom workflow/archive paths require independent review", () => {
  for (const layer of ["root", "ios"]) {
    for (const change of [{ withoutCredentials: true }, { withoutCredentials: "false" },
      { config: "unreviewed.yml" }, { prebuildCommand: "prebuild --template unreviewed" },
      { applicationArchivePath: "unreviewed.ipa" }]) {
      const changed = structuredClone(eas), profile = changed.build["ios-store"];
      Object.assign(layer === "ios" ? profile.ios : profile, change);
      const result = inspectStore(changed, app, env);
      assert.equal(result.configurationValid, false);
      assert.equal(result.appStoreReady, false);
      assert.ok(!JSON.stringify(result).includes("unreviewed.ipa"));
    }
  }
  const explicit = structuredClone(eas); explicit.build["ios-store"].ios.withoutCredentials = false;
  assert.equal(inspectStore(explicit, app, env).configurationValid, true);
});

test("an altered callback scheme is not a valid registration build", () => {
  for (const scheme of [undefined, "other", ["liftcut", "other"]]) {
    const changed = structuredClone(app); changed.expo.scheme = scheme;
    assert.ok(inspectStore(eas, changed, env).issues.includes("unreviewed-email-callback-scheme"));
  }
  const changed = structuredClone(app); changed.expo.ios.scheme = "other";
  assert.equal(inspectStore(eas, changed, env).configurationValid, false);
});
