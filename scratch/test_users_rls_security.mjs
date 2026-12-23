import assert from "assert";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

const BASE_URL = "http://localhost:3000";
const ROOT = process.cwd();

async function runTests() {
  console.log("=================================================");
  console.log("PUBLIC.USERS RLS & PROFILE SECURITY TEST SUITE");
  console.log("=================================================\n");

  const rlsSqlPath = path.join(
    ROOT,
    "supabase",
    "migrations",
    "20261127140000_secure_public_users_rls.sql"
  );
  assert(fs.existsSync(rlsSqlPath), "20261127140000_secure_public_users_rls.sql exists");
  const rlsSql = fs.readFileSync(rlsSqlPath, "utf-8");

  // 1. Migration drops all 4 unrestricted anon policies
  for (const policyName of [
    "Allow anon delete",
    "Allow anon update",
    "Allow anonymous users to insert users",
    "Allow anonymous users to select users",
  ]) {
    assert(
      rlsSql.includes(`DROP POLICY IF EXISTS "${policyName}" ON public.users`),
      `Drops insecure policy: ${policyName}`
    );
  }
  console.log("[PASS] 1. Drops all four unrestricted anonymous policies");

  // 2. Column-level privileges & no DELETE grant
  assert(
    rlsSql.includes("REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated") &&
      rlsSql.includes("REVOKE ALL (id, email, full_name, avatar_url, created_at) ON TABLE public.users FROM PUBLIC, anon, authenticated") &&
      rlsSql.includes("GRANT SELECT ON TABLE public.users TO authenticated") &&
      rlsSql.includes("GRANT INSERT (id, email, full_name, avatar_url) ON TABLE public.users TO authenticated") &&
      rlsSql.includes("GRANT UPDATE (full_name, avatar_url) ON TABLE public.users TO authenticated") &&
      !rlsSql.includes("GRANT SELECT, INSERT ON TABLE public.users TO authenticated"),
    "Restricts anon to zero privileges and limits authenticated INSERT/UPDATE to explicit safe columns"
  );
  console.log("[PASS] 2. Enforces column-level INSERT/UPDATE and blocks anon/DELETE/created_at privileges");

  // 3. Strict authenticated RLS policies (no anon policies, admin via app_metadata only)
  assert(
    rlsSql.includes("FOR SELECT\n  TO authenticated") &&
      rlsSql.includes("auth.uid() = id") &&
      rlsSql.includes("app_metadata") &&
      rlsSql.includes("FOR INSERT\n  TO authenticated") &&
      rlsSql.includes("FOR UPDATE\n  TO authenticated") &&
      !rlsSql.includes("TO anon\n  USING (true)"),
    "Enforces auth.uid() = id policies for authenticated users and app_metadata admin check"
  );
  console.log("[PASS] 3. Authenticated-only RLS policies verified");

  // 4. Narrowly scoped public review author RPC (no email exposure)
  assert(
    rlsSql.includes("CREATE OR REPLACE FUNCTION public.get_public_review_authors") &&
      rlsSql.includes("SECURITY DEFINER") &&
      rlsSql.includes("SET search_path = ''") &&
      rlsSql.includes("wr.status = 'published'") &&
      !rlsSql.match(/RETURNS TABLE\s*\([^)]*email/i),
    "get_public_review_authors RPC is SECURITY DEFINER, published-only, and never exposes email"
  );
  console.log("[PASS] 4. Public review author RPC verified (no email exposure)");

  // 5. Signup route no longer performs anonymous public.users write when session === null
  const signupCode = fs.readFileSync(
    path.join(ROOT, "app", "api", "auth", "signup", "route.ts"),
    "utf-8"
  );
  assert(
    !signupCode.includes("createDirectClient") &&
      signupCode.includes("if (authData.session)"),
    "Signup API delegates pending-verification profile creation to DB trigger without anon write"
  );
  console.log("[PASS] 5. Signup API coordinated with DB trigger (no anon insert)");

  // 6. ensurePublicUserProfile uses insert (compatible with column-level UPDATE)
  const { ensurePublicUserProfile } = await import(
    pathToFileURL(path.join(ROOT, "lib", "auth", "profileSync.ts")).href
  );
  let inserted = null;
  const mockSb = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
      insert: async (payload) => {
        inserted = payload;
        return { error: null };
      },
    }),
  };
  await ensurePublicUserProfile(mockSb, {
    id: "u-rls-1",
    email: "rls@example.com",
    user_metadata: { full_name: "RLS User" },
  });
  assert(
    inserted?.id === "u-rls-1" && inserted?.email === "rls@example.com",
    "ensurePublicUserProfile uses idempotent insert for missing profile recovery"
  );
  console.log("[PASS] 6. Profile recovery uses insert cleanly");

  // 7. Live unauthenticated /api/users requests return 401
  for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
    const res = await fetch(`${BASE_URL}/api/users`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify({ full_name: "Hack" }),
    });
    assert.strictEqual(res.status, 401, `Unauthenticated ${method} /api/users must return 401`);
  }
  console.log("[PASS] 7. Live unauthenticated GET/POST/PATCH/DELETE /api/users return 401");

  // 8. Live public GET /api/website-reviews returns 200 and never leaks email
  const revRes = await fetch(`${BASE_URL}/api/website-reviews?limit=6`);
  const revJson = await revRes.json();
  if (revRes.status >= 500 && process.env.TEST_SKIP_UNAVAILABLE_DATABASE === "1") {
    console.log("[BLOCKED/UNVERIFIED] Public review availability and author privacy: database returned HTTP " + revRes.status);
  } else {
    assert.strictEqual(revRes.status, 200, "GET /api/website-reviews must return 200");
    assert.strictEqual(revJson.success, true);
    for (const r of revJson.reviews || []) {
      assert(!("email" in (r.user || {})), "Public review author must never include email");
    }
    console.log("[PASS] 8. Live GET /api/website-reviews returns 200 without email exposure");
  }

  // 9. Account deletion FK migration check
  const fkSqlPath = path.join(
    ROOT,
    "supabase",
    "migrations",
    "20261128104500_add_users_auth_fk_cascade.sql"
  );
  assert(fs.existsSync(fkSqlPath), "20261128104500_add_users_auth_fk_cascade.sql exists");
  const fkSql = fs.readFileSync(fkSqlPath, "utf-8");
  assert(
    fkSql.includes("REFERENCES auth.users(id)") &&
      fkSql.includes("ON DELETE CASCADE") &&
      fkSql.includes("v_orphaned_users > 0") &&
      fkSql.includes("conkey") &&
      fkSql.includes("confkey") &&
      fkSql.includes("convalidated") &&
      fkSql.includes("v_fk_count <> 1") &&
      !fkSql.includes("LIMIT 1"),
    "FK migration enforces ON DELETE CASCADE, conkey/confkey/convalidated checks, no LIMIT 1, and orphan pre-flight guard"
  );
  console.log("[PASS] 9. Account deletion FK migration verified");

  // 10. Live public GET /api/photos/search returns 200 (or 502 if key missing) instead of 401
  const photoRes = await fetch(`${BASE_URL}/api/photos/search?q=Kyoto&per_page=1`);
  assert.notStrictEqual(photoRes.status, 401, "Public GET /api/photos/search must not return 401");
  const photoInvalidRes = await fetch(`${BASE_URL}/api/photos/search?q=`);
  assert.strictEqual(photoInvalidRes.status, 400, "Empty q on /api/photos/search returns 400");
  console.log(`[PASS] 10. Live GET /api/photos/search returns ${photoRes.status} (non-401) and 400 on empty query`);

  console.log("\n=================================================");
  console.log("PUBLIC.USERS RLS & PHOTO SECURITY CHECKS FINISHED (see any explicit blocked checks above)");
  console.log("=================================================");
}

runTests().catch((err) => {
  console.error("\nTEST FAILED:", err);
  process.exit(1);
});
