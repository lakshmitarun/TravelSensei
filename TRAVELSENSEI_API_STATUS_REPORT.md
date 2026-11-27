# TravelSensei — External API Status Report

**Audit Date:** 2026-11-27  
**Project Directory:** `D:\TravelSensei`

---

## 1. External APIs Inventory & Status

| Service | Provider | Env Variable(s) | Configured | Live Connectivity / Status | Timeout / Caching | Official Registration URL (if missing) |
|---|---|---|---|---|---|---|
| **Supabase Auth & DB** | Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | **PASS (Live)** (`/api/db-test` `200`, RLS verified) | SSR cookie client | — |
| **AI Itinerary** | Groq (`llama-3.3-70b-versatile`) | `GROQ_API_KEY`, `GROQ_MODEL` | Yes | **UNVERIFIED (Live)**; 25s timeout + schema validation verified | `25s` `AbortController` | — |
| **Geocoding** | Open-Meteo Geocoding | None required | Yes | **PASS (Live `HTTP 200`)** | `8s` timeout | — |
| **Weather** | Open-Meteo Forecast | None required | Yes | **PASS (Live `HTTP 200`)** | `8s` timeout | — |
| **Currency** | Frankfurter | None required | Yes | **PASS (Live `HTTP 200`)** | `1h` cache, `8s` timeout | — |
| **Restaurants** | Geoapify → Overpass | `GEOAPIFY_API_KEY`, `GEOAPIFY_API_BASE_URL` | Yes | **PASS (Live `HTTP 200`)** + `11/11` fallback tests | `10m` cache, `8s` timeout, `12s` Overpass deadline | — |
| **Attractions** | Geoapify Places v2 | `GEOAPIFY_API_KEY`, `GEOAPIFY_API_BASE_URL` | Yes | **PASS (Live `HTTP 200`)** + `13/13` UI tests | `10m` cache, `8s` timeout | — |
| **Photos** | Pexels | `PEXELS_API_KEY` | Yes | **PASS (Live `HTTP 200`)** | Server/client proxy | — |
| **Events** | Ticketmaster Discovery v2 | `TICKETMASTER_API_KEY` | **No** | **BLOCKED (`503 EVENTS_SERVICE_UNAVAILABLE`)**; StungEvents `410` disabled | `10m` cache, `8s` timeout | https://developer.ticketmaster.com/ |
| **Flights** | Ignav | `IGNAV_API_KEY`, `IGNAV_API_BASE_URL` | Yes | **PASS (Mocked)**; live provider call unverified | `2m` cache, `25s` timeout | — |
| **Trains** | RailRadar | `RAILRADAR_API_KEY`, `RAILRADAR_API_BASE_URL` | Yes | **PASS (Mocked)**; live provider call unverified | `1h` station cache | — |
| **Hotels** | Nuitee (LiteAPI) | `NUITEE_API_KEY`, `NUITEE_API_BASE_URL` | Yes | **PASS (Mocked)**; live provider call unverified | Server-side proxy | — |
| **Directions** | OpenRouteService | `OPENROUTESERVICE_API_KEY`, `OPENROUTESERVICE_API_BASE_URL` | Yes | **PASS (Mocked)**; live provider call unverified | Server-side proxy | — |
