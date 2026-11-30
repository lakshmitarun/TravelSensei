# TravelSensei — Attraction Category Icon UI Fix Report

**Date:** 2026-11-30  
**Project:** `D:\TravelSensei`

---

## 1. Confirmed Root Cause

1. **Material Symbols Font Size & Ligature Overflow (`components/recommendations/CuratedRecommendationCard.tsx`):**
   - The bottom-right category icon badge on each curated attraction thumbnail used Google Material Symbols (`<span className="material-symbols-outlined text-[11px]">{iconName}</span>`) inside a `w-5 h-5` (`20px × 20px`) circle.
   - `app/layout.tsx` loads the Google Fonts `Material Symbols Outlined` stylesheet, whose `.material-symbols-outlined` class sets `font-size: 24px` and `line-height: 1`. When stylesheet specificity overrides `text-[11px]` or when font ligatures (`history_edu`, `account_balance`, `temple_hindu`, `tour`) load late or fail to resolve, the `24px` glyph or ligature text overflows, distorts, clips, and overlaps the thumbnail.
2. **Incomplete / Inappropriate Category Mapping:**
   - The previous `getSourceIcon` helper only handled a narrow subset of categories and used inconsistent Material Symbol names (`tour`, `history_edu`, `temple_hindu`) while missing `building`, `natural`/`nature`, `entertainment`, `shopping`, `beach`, `hotel`, and generic `MapPin` fallback.

---

## 2. Modified Files

- `lib/attractions/categoryIcon.ts` *(new)* — Shared `getCategoryLucideIcon(categories, sourceType)` helper mapping attraction/place categories, subcategories, and `sourceType` values to Lucide React SVG icons.
- `components/recommendations/CuratedRecommendationCard.tsx` — Replaced Material Symbols with Lucide React SVG icons (`16px × 16px`, `strokeWidth={2}`) centered inside a `30px × 30px` (`w-[30px] h-[30px]`) dark circular badge (`bg-[#071a1c]/95 border border-white/15 text-[#9ce062] shadow-md`) positioned at `bottom-1 right-1` (`4px` inset) with `shrink-0 overflow-hidden pointer-events-none`, and replaced the no-photo fallback Material Symbol with the same Lucide icon. Added `min-w-0 max-w-full` on the card container.
- `components/recommendations/CuratedCategoryTabs.tsx` — Added `w-full max-w-full min-w-0` on the horizontal scroll tablist and `shrink-0` on tab buttons to ensure clean horizontal scrolling on narrow mobile viewports (`320px–414px`) without horizontal page overflow.
- `components/attractions/AttractionCard.tsx` — Replaced Material Symbols `getCategoryIcon` with the shared `getCategoryLucideIcon` Lucide SVG helper (`w-4 h-4 shrink-0`, `strokeWidth={2}`).

---

## 3. Previous vs. Updated Icon Mappings

| Category / Subcategory | Previous (Material Symbols) | Updated (Lucide React SVG) |
|---|---|---|
| History (`historic`, `heritage`, `monument`, `memorial`, `castle`, `fort`, `ruin`, `palace`) | `history_edu` / `account_balance` / `fort` | `Landmark` |
| Building (`building`, `architecture`, `tower`, `bridge`) | `tour` (unmapped) | `Building2` |
| Food / Restaurant (`restaurant`, `catering`, `cafe`, `food`, `dining`, `bakery`) | `restaurant` | `Utensils` |
| Museum (`museum`) | `museum` | `Landmark` |
| Nature / Natural (`natural`, `nature`, `forest`, `mountain`, `lake`, `wildlife`) | `tour` (unmapped) | `Trees` |
| Entertainment (`event`, `entertainment`, `theatre`, `cinema`, `amusement`, `zoo`, `aquarium`) | `event` / `tour` | `Ticket` |
| Shopping (`shopping`, `shop`, `mall`, `market`, `bazaar`) | `tour` (unmapped) | `ShoppingBag` |
| Culture (`culture`, `cultural`, `art`, `artwork`, `gallery`, `craft`) | `palette` / `tour` | `Palette` |
| Religious (`religion`, `worship`, `church`, `temple`, `mosque`, `cathedral`, `shrine`) | `temple_hindu` | `Church` |
| Beach (`beach`, `coast`, `shore`, `bay`) | `tour` (unmapped) | `Waves` |
| Park (`park`, `garden`, `botanical`) | `park` | `TreePine` |
| Hotel (`hotel`, `accommodation`, `lodging`, `resort`, `hostel`) | `tour` (unmapped) | `BedDouble` |
| Unknown category fallback | `tour` / `attractions` | `MapPin` |

---

## 4. CSS & Responsive Layout Improvements

- **Badge geometry:** `w-[30px] h-[30px] rounded-full` (`30px × 30px`) with `bottom-1 right-1` (`4px` from bottom and right edges), `flex items-center justify-center`, `shrink-0 overflow-hidden`.
- **SVG icon sizing:** `w-4 h-4 shrink-0` (`16px × 16px`), `strokeWidth={2}` (`2px`), `text-[#9ce062]` on `bg-[#071a1c]/95` with `border border-white/15` and `shadow-md` for crisp legibility on both light and dark thumbnails.
- **Mobile responsiveness:** `CuratedCategoryTabs` enforces `w-full max-w-full min-w-0 overflow-x-auto` with `shrink-0 whitespace-nowrap` tabs, and `CuratedRecommendationCard` enforces `min-w-0 max-w-full` so cards and thumbnails align cleanly at `320px`, `375px`, `390px`, `414px`, `768px`, and desktop widths without horizontal page overflow.

---

## 5. Automated Test Results

All checks ran after the final edit:

- `npm run lint`: **Passed** (`0` errors; `100` pre-existing warnings)
- `npx tsc --noEmit`: **Passed** (`0` errors)
- `npm run build`: **Passed** (`next build` compiled cleanly; `48/48` static pages generated)
- `npm audit --omit=dev`: **Passed** (`found 0 vulnerabilities`)
- `node scratch/test_stage7_auth_ui.mjs`: **Passed (`124/124` assertions)**
- `node scratch/test_users_rls_security.mjs`: **Passed (`10/10` tests)**
- `node scratch/test_attractions_ui.mjs`: **Passed (`13/13` tests)**
- Category Icon Mapping Check (`lib/attractions/categoryIcon.ts`): **Passed (`17/17` assertions)**

---

## 6. Browser Verification & Unverified Items

- **Live Browser Visual Verification:** **Unavailable / Unverified** in this session because Chrome remote debugging (`DevToolsActivePort` at `C:\Users\Win\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`) is not active on this machine.
- **Before/After Screenshots:** Not captured due to the unavailable Chrome DevTools connection.
- **Action Needed:** Please visually verify the Nearby Attractions / Curated Recommendations section in your browser at mobile (`320px`, `375px`, `390px`, `414px`), tablet (`768px`), and desktop widths before committing or deploying.
