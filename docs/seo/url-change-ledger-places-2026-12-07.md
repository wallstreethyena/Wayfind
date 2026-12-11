# URL Change Protection Ledger — `/places/*` Pruning & Clean Slug Migration (2026-12-07)

**Branch:** `seo/20261207-places-quality`  
**Scope:** Durable `/places/*` indexability tightening (national-chain & thin-stub `noindex` pruning) and opaque `ChIJ...` -> clean human-readable `/places/{slug}` permanent redirect migration.  
**Companion Report:** Unified Pre-Release Baseline & Post-Release Results Report (`seo-results-report-baseline.md`, Cohort A & Cohort D).  
**Caching Policy:** Zero caching / ISR / `Cache-Control` changes (strictly honors no-caching directive).

---

## 1. Pre-Deploy Baseline Capture Contract (Zero Fabricated Numbers)

Live Google Search Console and PostHog production credentials are not read inside CI/worktree environments. **Do not deploy to production until the baseline columns below are populated from live GSC + PostHog (Project `507756`) + Supabase (`gbhtoehdxkzjsmmkisgu`) and frozen.**

### Exact Baseline Queries (Run Before Deploy)

1. **Google Search Console (US Web, Last 28 Days, Page Report):**
   - Property: `https://www.gowayfind.com/`
   - Filters: `Search type = Web`, `Country = United States`, `Page contains /places/`
   - Export full page-level CSV (`Pages.csv`) covering:
     - All `/places/ChIJ...` URLs being migrated to clean `/places/{slug}` URLs (538 initial Atlas/GUIDES slugs + 554 DB-only verified editorial backfill slugs = 1,092 deterministic slugs total).
     - All `/places/ChIJ...` URLs transitioning to `noindex, follow` (national retail/fast-food/hotel chains not featured in editorial Wayfind guides + thin `<160`-char `why_here` / `<220`-char combined `wf_editorial_servable` stubs).
     - `/places` directory hub (upgraded from flat ungrouped list to city-grouped sections with jump anchors).
2. **PostHog HogQL (Project `507756`, Last 28 Days, ET Window — Excludes Gabriel, Cindy, Test Sessions & Bots):**
   ```sql
   SELECT
     properties.$pathname AS path,
     countIf(event IN ('$pageview', 'page_visit')) AS views,
     countIf(event = 'save') AS saves,
     countIf(event = 'directions') AS directions,
     countIf(event = 'commerce_cta_clicked') AS ticket_and_partner_handoffs
   FROM events
   WHERE properties.$host = 'www.gowayfind.com'
     AND properties.$pathname LIKE '/places/%'
     AND coalesce(toString(properties.$virt_is_bot), 'false') NOT IN ('true', '1')
     AND coalesce(toString(person.properties.$internal_or_test_user), 'false') NOT IN ('true', '1')
     AND coalesce(toString(properties.$internal_or_test_user), 'false') NOT IN ('true', '1')
     AND coalesce(toString(properties.is_test), 'false') NOT IN ('true', '1')
     AND coalesce(toString(properties.wf_test), '') = ''
     AND coalesce(toString(properties.$geoip_postal_code), '') != '34219'
     AND coalesce(toString(properties.$geoip_city_name), '') != 'Ashburn'
     AND coalesce(toString(properties.$lib), '') != 'wayfind-server'
     AND NOT (distinct_id IN (<WF_CC_EXCLUDED_USERS>) OR coalesce(toString(properties.$user_id), '') IN (<WF_CC_EXCLUDED_USERS>))
     AND person_id NOT IN (SELECT person_id FROM person_distinct_ids WHERE distinct_id IN (<WF_CC_EXCLUDED_USERS>))
     AND timestamp >= toDateTime('<WINDOW_START_UTC>') AND timestamp < toDateTime('<WINDOW_END_UTC>')
   GROUP BY path
   ORDER BY views DESC;
   ```
   *(Confirmed bookings/commissions are tracked strictly separately in `wf_viator_bookings`, `wf_tp_conversions`, and `wf_reserve_bookings` — never inferred from `commerce_cta_clicked`.)*

---

## 2. Summary of `/places/*` Changes (Verified Local Counts)

| URL Group | Count (Local In-Repo / Production Scope) | Baseline GSC Impr & Clicks (28d) | Baseline PostHog Saves / Directions / Ticket Clicks (28d) | Intended Change & Reason | Redirect / Final Status |
|---|---|---|---|---|---|
| **Existing Pinned Slug (`/places/lummus-park-miami-beach`)** | 1 pinned (`ChIJ--RbNpK02YgRuBwrQraWUZQ`) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | Keep canonical slug byte-identical; upgrade JSON-LD `@type` (`Park`) + `image`. | `/places/ChIJ--RbNpK02YgRuBwrQraWUZQ` -> 301/308 `/places/lummus-park-miami-beach` (edge `next.config.js` + route handler) |
| **Kept Locally Eligible Destinations (Migrated `ChIJ...` -> Clean Slug)** | **390** locally eligible (`listIndexedIds()` offline; **311** non-chain Atlas + **88** locally eligible GUIDES, deduped) + **147** additional substantive GUIDES picks whose coords resolve via `wf_place_ids` at runtime = **538 initial clean slugs** (incl. Lummus Park, all preserved byte-for-byte identically) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | Replace opaque `/places/ChIJ...` URLs with deterministic, collision-free `/places/{name}-{city}` slugs in `lib/placePaths.js` (`lib/placeSlugs.generated.js`); upgrade Schema.org subtypes + `image`; surface verified practical details & sourcing label. | Every `/places/{ChIJ}` -> **1-hop HTTP 308 Permanent Redirect** emitted at the edge via `placeRedirects()` in `next.config.js` (single clean `Location` header, with `permanentRedirect(placePath(canonicalId))` in `app/places/[id]/page.js` kept as runtime fallback) -> `/places/{slug}` (200 OK, self-canonical). |
| **DB-Only Verified Editorial Backfill (2026-12-09 Follow-Up)** | **576** live production `/sitemap.xml` DB-only `/places/ChIJ...` URLs audited -> **554** kept destinations backfilled via hermetic `data/seo/db-place-slugs-seed.json` (**1,092 total clean slugs**, **0** remaining unmapped `/places/ChIJ...` in live sitemap) + **22** additional national chains pruned via `lib/placeEligibility.js` (`Metro Diner`, `Morton's The Steakhouse`, `MISSION BBQ`, `Bar Louie` ×2, `Carvel`, `Fuddruckers`, `KPOT Korean BBQ & Hot Pot`, `MOCHINUT`, `Firebirds Wood Fired Grill`, `Novotel`, `Landry's Seafood House`, `Glory Days Grill`, `Monkey Joe's`, `Parlor Doughnuts`, `The Oceanaire Seafood Room`, `Earls Kitchen + Bar`, `Moxies`, `Crab Du Jour`, `Escapology`, `Tom's Watch Bar`, `Game Show Battle Rooms`) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | Eliminate 100% of remaining live DB-only `/places/ChIJ...` URLs (`576 -> 0`) while keeping `scripts/gen-place-slugs.mjs` 100% offline/hermetic and preserving all 538 original slugs identically. | **1,092** place redirects + **38** site/consolidation redirects = **1,130** total edge redirects in `next.config.js` (**918** headroom under Vercel's 2,048 cap; zero duplicate sources, zero self-redirects). Pruned chains remain `200 OK` with `noindex, follow`. |
| **Pruned National Chains (Local Atlas & Promo-Freebie Chains)** | **170** locally eligible chain rows pruned (e.g., 20× Publix, 6× Walgreens, 6× Home Depot, 5× Target, 6× Chick-fil-A, 4× Chili's, 4× T.J. Maxx, 4× HomeGoods, 4× Holiday Inn Express, 3× Lowe's, 3× Best Buy, 3× Hobby Lobby, 3× Marshalls, 3× Outback, 3× LongHorn, 3× Applebee's, 2× Tractor Supply Co., 2× Costco, 2× Whole Foods, Dairy Queen, Olive Garden, Cracker Barrel, Hampton Inn, Courtyard by Marriott, TownePlace Suites, SpringHill Suites, Home2 Suites, Tru by Hilton, Super 8, Motel 6, Red Roof Inn, VOCO Sarasota, etc.) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | Remove generic national retail, big-box, fast-food, chain dining, and economy/midscale highway hotel brands from `listIndexedIds()` / sitemap and set `robots: { index: false, follow: true }` (unless featured in a written non-freebie Wayfind destination guide). **Pages stay 200 OK for direct visitors, bookmarks, and shared links — zero 404s.** | Kept live at `/places/{ChIJ}` (`200 OK`, `noindex, follow`, removed from `sitemap.xml`). |
| **Pruned Production `wf_editorial_servable` Chains & Thin Stubs** | Live Supabase delta (previously inflated sitemap from ~560 local to 1,628 total `/places/*` URLs — exact live count captured at deploy via `listIndexedIds()`) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | Same shared `placeDurableEligibility()` predicate now gates `listVerifiedEditorialIds()` and `mergePlacePage()`: excludes national chains (Denny's, Dairy Queen, Walmart, McDonald's, Starbucks, CVS, etc.) AND raises the verified editorial floor (`EDITORIAL_WHY_MIN_LEN = 160`, `EDITORIAL_COPY_MIN_LEN = 220` across `why_here` + `local_tip` + `best_time`, preserving creator-featured spots >=80 chars). | Kept live at `/places/{ChIJ}` (`200 OK`, `noindex, follow`, removed from `sitemap.xml`). |
| **Directory Hub (`/places`)** | 1 hub page | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | Replace ungrouped flat link dump with city-grouped `<section id="city-...">` headings + jump-anchor nav (`lib/placePage.js` `PlacesIndexPage`). | `/places` stays canonical `200 OK` (no URL change). |

> **Pre-Deploy Guardrail for High-Traffic Exceptions:** When pulling the 28-day GSC baseline CSV prior to deploy, check if ANY individual pruned chain or thin-stub `/places/ChIJ...` URL currently earns `>= 25` organic clicks/28d or `>= 5` PostHog saves/directions/ticket clicks. Any genuine non-chain Florida venue discovered with meaningful traffic that failed only the copy-length bar should receive rich editorial copy (`why_here` + `local_tip` + `best_time`) before deploy so it stays indexed and gains a clean slug.

---

## 3. Sample Representative URL Migrations (Exact 1-Hop 308 Destinations)

*(Full deterministic mapping of all 1,092 slugs — 538 Atlas/GUIDES + 554 DB-only backfill — lives in `lib/placeSlugs.generated.js`, generated hermetically by `node scripts/gen-place-slugs.mjs`.)*

| Old URL | Exact 301/308 Destination | Venue | Baseline GSC Impr / Clicks | Baseline Saves / Dirs / Tix |
|---|---|---|---|---|
| `/places/ChIJ--RbNpK02YgRuBwrQraWUZQ` | `/places/lummus-park-miami-beach` | Lummus Park (Miami Beach) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJ9RHZGx6H3YgRnWVYIWsHNPM` | `/places/gatorland-orlando` | Gatorland (Orlando) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJaW-sUB9rw4gRrQvxVM94nOY` | `/places/lido-beach-sarasota` | Lido Beach (Sarasota) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJpSsncQ5Fw4gRPwZCzCeVvgU` | `/places/oscar-scherer-state-park-osprey` | Oscar Scherer State Park (Osprey) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJ08zZpRpBw4gRiDJBlBXfAHw` | `/places/bee-ridge-park-sarasota` | Bee Ridge Park (Sarasota) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJ-6lKAInEwogRVnf5NBtjZss` | `/places/glazer-childrens-museum-tampa` | Glazer Children's Museum (Tampa) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJ-Q5hegpw54gR1N58sp-UbH0` | `/places/mead-botanical-garden-winter-park` | Mead Botanical Garden (Winter Park) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJ11hsiYXEwogRjDBv39F04J8` | `/places/oxford-exchange-tampa` | Oxford Exchange (Tampa) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJ0dm17kix2YgRoDAy8rxLOjU` | `/places/sunnys-steakhouse-miami` | Sunny's Steakhouse (Miami) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |
| `/places/ChIJ-1_UDBs_w4gRvIMj4gJYjNo` | `/places/detwilers-farm-market-lockwood-ridge-rd-sarasota` | Detwiler's Farm Market (Sarasota) | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` | `[BASELINE CAPTURE REQUIRED BEFORE DEPLOY]` |

---

## 4. Shared Links & Saved Favorites Continuity Proof

Verified programmatically by `scripts/test-seo-20261207-places-quality.mjs`, `scripts/test-unified-share-flow.mjs`, `scripts/test-group-vote-keep-place.mjs`, and `scripts/test-place-share-metadata.mjs`:

1. **Old `/places/ChIJ...` links (bookmarks, external backlinks, cached SERP results):**
   - For all 1,092 mapped places (538 initial + 554 DB-only backfill): `placeRedirects()` emits all 1,092 single-hop **HTTP 308 Permanent Redirects** at the edge in `next.config.js` (single clean `Location` header, 1,130 total redirects — 918 below Vercel's 2,048 cap, avoiding Next.js 15.5.29's ISR cold-MISS duplicate `Location` header behavior), with `permanentRedirect(placePath(canonicalId))` in `app/places/[id]/page.js` kept as a runtime fallback. Zero redirect chains (`placeSegment(placeIdForSegment(slug)) === slug`).
   - For pruned chain / thin places: `/places/{ChIJ}` continues serving **HTTP 200 OK** with `robots: noindex, follow` — existing visitor links and bookmarks never 404.
2. **Old `/p/[id]` share links (SMS, Instagram, iMessage):**
   - `/p/[id]` continues accepting raw `ChIJ...` IDs directly and loads the exact place in the app shell (`app/p/[id]/page.js`).
   - Its `durablePlaceUrl(id)` canonical points cleanly to `https://www.gowayfind.com/places/{slug}` whenever `isIndexable(p)` is true, or falls back safely to self-canonical `/p/[id]` when `noindex`.
3. **Saved Favorites (`saved_places` table + localStorage):**
   - Verified in `app/home.js` (`saved_places` upsert/delete on `(user_id, place_id, list_name)`) and `lib/shareFlow.js`: favorites are keyed strictly by immutable Google `place_id` (`ChIJ...`), NEVER by `/places/{slug}` URL strings.
   - Sharing or group-voting from a new `/places/{slug}` URL resolves back to the exact Google `place_id` via `placeIdForSegment()` (`lib/shareFlow.js`), preserving full compatibility with `saved_places`, Group Vote, and `/p/[id]` handoffs.
