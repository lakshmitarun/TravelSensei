# TravelSensei

TravelSensei plans travel itineraries with AI, recommends destinations, and provides independent flight, train, hotel, route, currency, restaurant, attraction, event and weather tools. Saved trips support day-by-day activity completion.

Built with Next.js App Router, React, TypeScript, Tailwind CSS, Supabase, Groq and Leaflet. Recommendations combine rule-based scoring with cosine similarity.

## Local setup

Use Node.js 20.9 or newer. On a fresh checkout:

```powershell
npm ci
Copy-Item .env.example .env.local
```

Fill in `.env.local` with your project's settings, then run `npm run dev`. Open [localhost:3000](http://localhost:3000). Never commit `.env.local`, passwords, service-role credentials or provider keys. `.env.example` contains placeholders only.

## Configuration

| Feature | Configuration |
| --- | --- |
| Database and authentication | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| Auth confirmation and reset callbacks | `NEXT_PUBLIC_SITE_URL`; matching Supabase redirect allowlist |
| AI itineraries | `GROQ_API_KEY`; optional `GROQ_MODEL` |
| Flights | `IGNAV_API_KEY`; optional provider base URL |
| Trains | `RAILRADAR_API_KEY`; optional provider base URL |
| Hotels | `NUITEE_API_KEY`; optional provider base URL |
| Directions | `OPENROUTESERVICE_API_KEY` |
| Restaurants and attractions | `GEOAPIFY_API_KEY` |
| Events | `TICKETMASTER_API_KEY` |
| Destination and activity photos | `PEXELS_API_KEY` |
| Weather, geocoding and currency | Keyless providers |

Keep non-public provider keys server-side. `SUPABASE_SERVICE_ROLE_KEY` is optional administrative tooling configuration and is not required by the application client. Database migrations are in `supabase/migrations`; review and apply them through an authorized database workflow. Application builds do not apply migrations.

## Checks and production build

```powershell
npm run lint
npx tsc --noEmit
npm audit
npm run build
npm start
```

The production build uses Next.js's supported Webpack option, verified locally after Turbopack failed to start a CSS worker on this Windows environment.

Regression suites are in `scratch/test_*.mjs` and `scripts/`. TypeScript imports in the suites require a runner such as `tsx`. Browser suites require Playwright and Chromium; the final component browser suite also requires esbuild and a completed production build. `PLAYWRIGHT_MODULE`, `CHROMIUM_EXECUTABLE`, `ESBUILD_MODULE` and `BASE_URL` can select existing test-tool installations and a local server.

Authenticated tests require verified disposable test-account configuration. Missing credentials and unavailable database checks must be reported as blocked. `TEST_SKIP_UNAVAILABLE_DATABASE=1` lets the affected security suites continue independent checks while explicitly reporting unavailable database reads; it does not verify those reads. Never use real users as disposable test fixtures.

## Deployment and verification

Production configuration is managed in Vercel; Supabase settings are managed in its dashboard. Set the production application origin, verify the Supabase project is reachable, and configure its email callback allowlist before deployment.

The [latest push-readiness audit](TRAVELSENSEI_PUSH_READINESS_AUDIT.md) records current evidence and release blockers. The [completion checklist](TRAVELSENSEI_FINAL_COMPLETION_CHECKLIST.md) distinguishes implementation from final verification. Earlier reports describe historical checks and should not be treated as current deployment approval.