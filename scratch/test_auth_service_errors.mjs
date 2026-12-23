import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";

const require = createRequire(import.meta.url);
function handler(file, authError) {
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const authResult = async () => ({ data: { user: null, session: null }, error: authError });
  const mocks = {
    "@/lib/supabase/server": { createClient: async () => ({ auth: { signInWithPassword: authResult, signUp: authResult } }) },
    "@/lib/auth/profileSync": { ensurePublicUserProfile: () => { throw new Error("Must not sync a profile on auth failure"); } },
    "@/lib/auth/origin": { getTrustedAppOrigin: () => "https://example.test" },
    "@/lib/security/rateLimit": { getClientIp: () => "test", checkRateLimit: () => ({ allowed: true }) },
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", source)((id) => mocks[id] ?? require(id), mod, mod.exports);
  return mod.exports.POST;
}

for (const action of ["login", "signup"]) {
  for (const error of [new AuthRetryableFetchError("fetch failed", 0), new AuthApiError("Upstream error", 503)]) {
    const response = await handler(`app/api/auth/${action}/route.ts`, error)(new Request(`https://example.test/api/auth/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "fixture@example.test", password: "fixture-password", full_name: "Fixture" }),
    }));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    const json = await response.json();
    assert.match(json.message || json.error, /temporarily unavailable/);
    assert.equal(json.success, false);
  }
  console.log(`[PASS] ${action}: network and upstream failures return safe non-cached 503 responses`);
}
const invalidLogin = handler("app/api/auth/login/route.ts", new AuthApiError("Invalid login credentials", 400));
const invalidResponse = await invalidLogin(new Request("https://example.test/api/auth/login", {
  method: "POST", body: JSON.stringify({ email: "fixture@example.test", password: "incorrect" }),
}));
assert.equal(invalidResponse.status, 401);
assert.equal((await invalidResponse.json()).message, "Invalid email or password");
console.log("[PASS] Invalid credentials still return 401");
const duplicateSignup = handler("app/api/auth/signup/route.ts", new AuthApiError("User already registered", 422));
const duplicateResponse = await duplicateSignup(new Request("https://example.test/api/auth/signup", {
  method: "POST", body: JSON.stringify({ email: "fixture@example.test", password: "fixture-password", full_name: "Fixture" }),
}));
assert.equal(duplicateResponse.status, 200);
assert.equal((await duplicateResponse.json()).requireConfirmation, true);
console.log("[PASS] Duplicate signup retains the generic confirmation response");
