# TravelSensei — Vercel Deployment Checklist

**Target Platform:** Vercel (Next.js `16.4.6`, Turbopack, Node.js 20+)

---

## 1. Environment Variables (Vercel Project Settings)
Configure all variables from `.env.example` in **Vercel → Settings → Environment Variables**:
- **Required:**
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `NEXT_PUBLIC_SITE_URL` (`https://<your-vercel-domain>`) — ensures `getTrustedAppOrigin()` generates exact production callback URLs
  - `GROQ_API_KEY`, `GROQ_MODEL=llama-3.3-70b-versatile`
  - `GEOAPIFY_API_KEY`, `GEOAPIFY_API_BASE_URL=https://api.geoapify.com/v2`
- **Required for Live Events:**
  - `TICKETMASTER_API_KEY` *(optional if Events is not needed; returns clean `503` if omitted)*
- **Travel Services & Media:**
  - `IGNAV_API_KEY`, `IGNAV_API_BASE_URL`
  - `RAILRADAR_API_KEY`, `RAILRADAR_API_BASE_URL`
  - `NUITEE_API_KEY`, `NUITEE_API_BASE_URL`
  - `OPENROUTESERVICE_API_KEY`, `OPENROUTESERVICE_API_BASE_URL`
  - `PEXELS_API_KEY`

---

## 2. Supabase Production Auth Configuration
- **Site URL:** `https://<your-vercel-domain>`
- **Redirect URLs:** Add `https://<your-vercel-domain>/auth/confirm` (keep `http://localhost:3000/auth/confirm` for local dev).
- **Email Templates:** Confirm Signup (`?token_hash={{ .TokenHash }}&type=signup`) and Reset Password (`?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`) already verified.

---

## 3. Supabase Migration History Reconciliation (Phase 5)
The four security & auth migrations below were applied manually via the Supabase SQL Editor:
- `20261126130000_fix_destinations_rls.sql`
- `20261126131000_create_custom_destination_rpc.sql`
- `20261127103000_sync_auth_users_to_public_users.sql`
- `20261127140000_secure_public_users_rls.sql`

Because Supabase CLI is not installed/linked locally (`npx --no-install supabase` not present), if you later adopt `supabase db push` in CI/CD, mark these manually applied versions as applied first:
```bash
npx supabase migration repair --status applied 20261126130000 20261126131000 20261127103000 20261127140000
npx supabase migration list
```

---

## 4. Serverless & Git Readiness
- [x] `npm run build` succeeds cleanly (`44+` routes, `ƒ Proxy (Middleware)`).
- [x] `lib/ai/groq.ts` (`25s` timeout) and `lib/flights/ignav.ts` (`25s` timeout) fit within Vercel Pro (`60s`) and typical execution windows; note Vercel Hobby `10s` function timeout if AI/Flights calls take >10s (upgrade to Pro or set `maxDuration = 30` if needed).
- [x] `.gitignore` excludes `.env*` and `/scratch/`.
- [ ] Commit all verified changes to Git before connecting/pushing to Vercel.
