import assert from "assert";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const BASE_URL = "http://localhost:3000";

function loadTsModule(filePath, mocks = {}) {
  const source = fs.readFileSync(path.resolve(filePath), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(
    mod.exports,
    (id) => (id in mocks ? mocks[id] : require(id)),
    mod,
    path.resolve(filePath),
    path.dirname(path.resolve(filePath))
  );
  return mod.exports;
}

async function runTests() {
  console.log("=================================================");
  console.log("DESTINATIONS ADMIN RBAC SECURITY TEST SUITE");
  console.log("=================================================\n");

  // 1. Live GET /api/destinations remains public & working
  const getRes = await fetch(`${BASE_URL}/api/destinations`);
  const getJson = await getRes.json();
  if (getRes.status >= 500 && process.env.TEST_SKIP_UNAVAILABLE_DATABASE === "1") {
    console.log("[BLOCKED/UNVERIFIED] Destination catalog availability: database returned HTTP " + getRes.status);
  } else {
    assert.strictEqual(getRes.status, 200, "GET /api/destinations must return 200");
    assert.strictEqual(getJson.success, true);
    assert(Array.isArray(getJson.destinations) && getJson.destinations.length > 0);
    console.log(`[PASS] 1. GET /api/destinations returns 200 (${getJson.destinations.length} destinations)`);
  }

  // 2. Live unauthenticated POST / PATCH / DELETE -> 401
  for (const method of ["POST", "PATCH", "DELETE"]) {
    const res = await fetch(`${BASE_URL}/api/destinations`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "00000000-0000-0000-0000-000000000000", name: "Hack", latitude: 0, longitude: 0 }),
    });
    assert.strictEqual(res.status, 401, `Unauthenticated ${method} must return 401`);
  }
  console.log("[PASS] 2. Unauthenticated POST, PATCH, DELETE return 401");

  // 3. Live normal authenticated user POST / PATCH / DELETE (even with spoofed role) -> 403
  // Uses an explicitly configured, already-verified non-admin test account (TEST_NON_ADMIN_EMAIL / TEST_NON_ADMIN_PASSWORD)
  // so automated testing never creates unverified production accounts when Confirm email is enabled.
  const testEmail = process.env.TEST_NON_ADMIN_EMAIL?.trim();
  const testPassword = process.env.TEST_NON_ADMIN_PASSWORD;

  if (testEmail && testPassword && getRes.ok) {
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
      }),
    });
    assert.strictEqual(loginRes.ok, true, "Verified non-admin test user login must succeed");
    const cookies = typeof loginRes.headers.getSetCookie === "function"
      ? loginRes.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ")
      : (loginRes.headers.get("set-cookie") || "").split(",").map((c) => c.split(";")[0]).join("; ");

    for (const method of ["POST", "PATCH", "DELETE"]) {
      const res = await fetch(`${BASE_URL}/api/destinations`, {
        method,
        headers: { "Content-Type": "application/json", Cookie: cookies },
        body: JSON.stringify({
          id: getJson.destinations[0].id,
          name: "Unauthorized Mutation",
          latitude: 10,
          longitude: 10,
          role: "admin", // frontend-supplied role must be ignored
          is_admin: true,
        }),
      });
      assert.strictEqual(res.status, 403, `Normal user ${method} must return 403 (got ${res.status})`);
    }
    console.log("[PASS] 3. Normal authenticated user (including spoofed body role) gets 403 on POST, PATCH, DELETE");
  } else {
    console.log("[BLOCKED/UNVERIFIED] 3. Live normal-user 403 check skipped: set TEST_NON_ADMIN_EMAIL & TEST_NON_ADMIN_PASSWORD for an already-verified non-admin account");
  }

  // 4. Handler-level verification for admin vs user_metadata spoof
  const adminMod = loadTsModule("lib/auth/admin.ts");
  assert.strictEqual(adminMod.isAdminUser(null), false);
  assert.strictEqual(adminMod.isAdminUser({ id: "u1", user_metadata: { role: "admin" }, app_metadata: {} }), false, "user_metadata.role must NOT grant admin");
  assert.strictEqual(adminMod.isAdminUser({ id: "u2", app_metadata: { role: "admin" } }), true, "app_metadata.role === 'admin' grants admin");
  assert.strictEqual(adminMod.isAdminUser({ id: "u3", app_metadata: { is_admin: true } }), false, "app_metadata.is_admin alone must not grant admin (must match SQL app_metadata.role = 'admin')");
  assert.strictEqual(adminMod.isAdminUser({ id: "u4", app_metadata: { role: "Admin" } }), false, "Case mismatch 'Admin' must not grant admin");
  assert.strictEqual(adminMod.isAdminUser({ id: "u5", app_metadata: { role: "ADMIN" } }), false, "Case mismatch 'ADMIN' must not grant admin");

  let currentMockUser = { id: "admin-1", email: "admin@travelsensei.local", app_metadata: { role: "admin" } };
  const fakeRow = { id: "dest-new-1", name: "Admin City", state_country: "India", description: "Test", latitude: 17.3, longitude: 78.4, created_at: new Date().toISOString() };
  const fakeSupabase = {
    auth: {
      getUser: async () => ({ data: { user: currentMockUser }, error: null }),
    },
    from: () => ({
      insert: () => ({ select: () => ({ single: async () => ({ data: fakeRow, error: null }) }) }),
      update: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: fakeRow, error: null }) }) }) }),
      delete: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: fakeRow, error: null }) }) }) }),
    }),
  };

  const routeMod = loadTsModule("app/api/destinations/route.ts", {
    "next/server": { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    "@/lib/supabase/server": { createClient: async () => fakeSupabase },
    "@/lib/auth/admin": adminMod,
    "@/lib/recommendations": { enrichDestination: (d) => d },
  });

  const postAdminRes = await routeMod.POST(new Request("http://localhost/api/destinations", {
    method: "POST",
    body: JSON.stringify({ name: "Admin City", latitude: 17.3, longitude: 78.4 }),
  }));
  assert.strictEqual(postAdminRes.status, 201, "Authorized admin POST must return 201");

  const patchAdminRes = await routeMod.PATCH(new Request("http://localhost/api/destinations", {
    method: "PATCH",
    body: JSON.stringify({ id: "dest-new-1", name: "Updated City" }),
  }));
  assert.strictEqual(patchAdminRes.status, 200, "Authorized admin PATCH must return 200");

  const delAdminRes = await routeMod.DELETE(new Request("http://localhost/api/destinations", {
    method: "DELETE",
    body: JSON.stringify({ id: "dest-new-1" }),
  }));
  assert.strictEqual(delAdminRes.status, 200, "Authorized admin DELETE must return 200");

  // Spoofed user_metadata on handler
  currentMockUser = { id: "user-1", email: "user@travelsensei.local", user_metadata: { role: "admin" }, app_metadata: {} };
  const postSpoofRes = await routeMod.POST(new Request("http://localhost/api/destinations", {
    method: "POST",
    body: JSON.stringify({ name: "Spoof City", latitude: 17.3, longitude: 78.4 }),
  }));
  assert.strictEqual(postSpoofRes.status, 403, "Spoofed user_metadata.role must return 403");
  console.log("[PASS] 4. Authorized admin POST (201), PATCH (200), DELETE (200) & user_metadata spoof rejection (403) verified");

  console.log("\n=================================================");
  console.log("DESTINATIONS SECURITY CHECKS FINISHED (see any explicit blocked checks above)");
  console.log("=================================================");
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
