# GoWayFind (`www.gowayfind.com`) — Unified Pre-Release Baseline & Post-Release SEO Results Report

**Report Created:** December 8, 2026  
**Live Baseline & Post-PR #3376 Pull Completed:** December 9, 2026 (`2026-12-10T02:28:33Z` / `2026-12-09 21:28 ET`)  
**Release Scope:** December 2026 SEO Fix Release — PR `#3376` (`b4667708d55b2cb157213a9687a7359866ab1e02`, Vercel Deployment `dpl_kbgRoX7J2NcpRqwDkp2NDUNQPW6y`, deployed LIVE `2026-12-08T22:57:26Z` / `2026-12-08 17:57 ET`, zero caching changes per user rule)  
**Companion Artifacts:**
- Local Place Usefulness Standard (in repo): `docs/seo/local-place-usefulness-standard.md`
- SEO Release & Rollback Runbook (in repo): `docs/seo/seo-release-rollback-2026-12-07.md`
- Recurring Holiday Update Plan (in repo): `docs/seo/recurring-holiday-update-plan.md`
- Place URL Change Ledger (in repo): `docs/seo/url-change-ledger-places-2026-12-07.md`
- Route Consolidation & Noindex Ledger (in repo): `docs/seo/url-change-ledger-routes-2026-12-07.md`
- Analytics Truth Reference (in repo): `docs/analytics-reconciliation.md` & `docs/baselines/2026-11-01.md`

> [!IMPORTANT]
> **Measurement Integrity Contract (Non-Negotiable):**
> 1. **Zero Fabricated Numbers:** Every figure below populated from live production (`https://www.gowayfind.com/sitemap.xml`) and live read-only Supabase (`gbhtoehdxkzjsmmkisgu`) carries its exact capture UTC timestamp and exact SQL/REST filter. Metrics that genuinely live **only** behind Google Search Console OAuth or PostHog's server-only `POSTHOG_PERSONAL_API_KEY` (not present in local `.env.local`; only browser ingest key `NEXT_PUBLIC_POSTHOG_KEY` is local) remain explicitly tagged `[REQUIRES GSC/POSTHOG LOGIN]`. Zero is reported as `0`; unconfigured or uninstrumented sources are reported as `Not measured` with the exact reason.
> 2. **Strict Separation of Handoff Clicks vs. Confirmed Bookings/Commissions:** A ticket, tour, hotel, or OpenTable handoff click is **intent only** and is **never** counted as a booking or estimated into revenue. Confirmed bookings and commissions come strictly from provider reconciliation ledgers (`wf_viator_bookings`, `wf_affiliate_commissions`, `wf_affiliate_sales`, `wf_tp_conversions`, `wf_reserve_bookings`, or official partner payout statements).
> 3. **Internal & Bot Traffic Excluded Everywhere:** Every Supabase query executed in this capture enforced Wayfind's real exclusion layers (`wf_cc_excluded_users()` = `4` accounts including **Gabriel** and **Cindy**, `wf_cc_excluded_devices()` = `14` devices, `WF_OWNER_USER_ID`, `device_id != 'server'`, and `is_test`/`wf_test` suppression).
> 4. **Christmas Seasonal Demand Normalized:** December holiday spikes and early-January drop-offs are isolated from technical SEO impact using untouched evergreen control pages, day-of-week matched windows, and rate-based metrics (Section 4).

---

## 0. Live Data Source Connectivity & Exclusion Audit (`2026-12-10T02:28:33Z`)

| Data Source | Read-Only Access Status | Exact Live Verification Result |
|---|---|---|
| **Live Production (`https://www.gowayfind.com/sitemap.xml`)** | **CONNECTED — PULLED LIVE** | `HTTP 200`, `2,250` URLs captured `2026-12-10T02:29:17Z` vs. `2,786` URLs captured pre-PR #3376 on `2026-12-08T01:33:17Z` (Dec 7 ET). |
| **Live Supabase (`gbhtoehdxkzjsmmkisgu`, service_role read-only)** | **CONNECTED — PULLED LIVE** | All `wf_cc_*` RPCs, `events`, `saved_places`, `wf_saved_items`, `likes`, `shared_lists`, `wf_viator_*`, `wf_tp_*`, `wf_affiliate_*`, `wf_reserve_*`, and `cwv_runs` queried read-only at `2026-12-10T02:28:33Z`. No PostHog or GSC cache tables exist inside Supabase. |
| **Live Internal Exclusion Audit (`wf_cc_settings`)** | **VERIFIED LIVE** | `wf_cc_excluded_users()` = **`4`** accounts (confirmed includes **Gabriel** AND **Cindy**; `WF_OWNER_USER_ID` is inside `wf_cc_excluded_users()`). `wf_cc_excluded_devices()` = **`14`** devices. `wf_cc_settings('exclude_devices')` = empty. |
| **Lab PSI Cron Freshness (`wf_cc_data_freshness`)** | **ACTIVE (`PAGESPEED_API_KEY` set)** | `cwv_runs` last write `2026-12-10T02:00:27Z` (`0.4h` ago; `698` mobile rows since Nov 10). `popularity` last write `0.1h` ago. `beach_water` last write `38.5h` ago. |
| **Viator Feed Sync (`wf_viator_sync_state`)** | **ACTIVE (`last_error = null`)** | `last_synced_at = 2026-12-10T00:15:36Z`, `sync_epoch = 205`, `last_error = null`. Partner commission backfill imported through `2026-12-07T21:48:00Z`. |
| **Travelpayouts API (`TRAVELPAYOUTS_TOKEN`)** | **NOT IN LOCAL `.env.local`** | `wf_tp_clicks` tracks first-party redirects (`150` pre-28d); `wf_tp_conversions` has `0` rows. Confirm `TRAVELPAYOUTS_TOKEN` on Vercel before treating `0` as portal-verified zero. |
| **PostHog Project `507756` (HogQL Query API)** | **`[REQUIRES GSC/POSTHOG LOGIN]`** | Local `.env.local` has browser ingest key `NEXT_PUBLIC_POSTHOG_KEY` only; `POSTHOG_PERSONAL_API_KEY` (Query Read scope) is not stored locally. |
| **Google Search Console (`https://www.gowayfind.com/`)** | **`[REQUIRES GSC/POSTHOG LOGIN]`** | Requires Google Search Console OAuth login in browser or GSC API service account (not present locally). |

---

## 1. Measurement Windows & Release Checkpoints

Use **exact multiples of 7 days** to neutralize Friday–Sunday weekend traffic spikes. PostHog & Supabase use **America/New_York (ET)** day boundaries (matching `lib/commandCenter/time.js`; EST = UTC-5 throughout Nov 10 – Dec 9, 2026); Google Search Console reports in **Pacific Time (PT)** (matching `docs/measurement/way-9-v2/README.md`) and requires a 3-day data settlement buffer before final sign-off.

| Window | Purpose | Exact ET Date Range & UTC Bounds (`T0 = 2026-12-08T22:57:26Z`) | Status / Settlement Rule |
|---|---|---|---|
| **Pre-Release Baseline (28d)** | Primary pre-change benchmark (4 complete weeks) | **`2026-11-10` through `2026-12-07` ET** (`2026-11-10T05:00:00Z` to `2026-12-08T05:00:00Z`) | **Supabase & Sitemap FROZEN** (`2026-12-10T02:28:33Z`). Export & freeze GSC + PostHog for this exact window. |
| **Pre-Release Baseline (7d)** | Immediate pre-release stability & error/CWV check | **`2026-12-01` through `2026-12-07` ET** (`2026-12-01T05:00:00Z` to `2026-12-08T05:00:00Z`) | **Supabase FROZEN.** Match exact day-of-week distribution against Post +7d. |
| **Release Deploy (`T0`) & Early Snapshot (Dec 8–9)** | Deploy propagation, crawl pickup, immediate CWV/redirect check | **Dec 8–9 ET:** `2026-12-08T05:00:00Z` to `2026-12-10T02:28:33Z` *(Dec 8 full + Dec 9 through 21:28 ET)*<br>**Strict Post-T0 (~27.5h):** `2026-12-08T22:57:26Z` to `2026-12-10T02:28:33Z` | PR `#3376` (`b4667708d`, `dpl_kbgRoX7J2NcpRqwDkp2NDUNQPW6y`) live `2026-12-08 17:57 ET`. Excluded from clean before/after traffic math; monitored for errors, CWV, and redirects. |
| **Post-Release Check #1 (+7d)** | Early safety gate (errors, CWV, redirects, saves) | **`2026-12-09` through `2026-12-15` ET** (`2026-12-09T05:00:00Z` to `2026-12-16T05:00:00Z`) | Verify zero mobile regressions, intact favorites/shared links, and stable/improving p75 CWV. |
| **Post-Release Check #2 (+14d)** | Indexation, CTR & striking-distance lift | **`2026-12-09` through `2026-12-22` ET** (`2026-12-09T05:00:00Z` to `2026-12-23T05:00:00Z`) | Compare against matched 14d baseline; review GSC crawl/indexation & redirect consolidation. |
| **Post-Release Check #3 (+28d)** | Full 28-day before-vs-after release report | **`2026-12-09` through `2027-01-05` ET** (`2026-12-09T05:00:00Z` to `2027-01-06T05:00:00Z`) | Wait 3 days past `2027-01-05` (Jan 8) for GSC settlement before locking final +28d numbers. |
| **Post-Holiday Clean Sign-Off (28d)** | Non-holiday durable SEO proof (eliminates Dec/Jan cliff) | **`2027-01-11` through `2027-02-07` ET** *(4 full Mon–Sun weeks after Jan 6 holiday close)* | Confirms lasting rank/traffic lift on evergreen Florida routes after Christmas noise settles. |

---

## 1B. Live Sitemap Inventory Diff (Pre-PR #3376 Dec 7 vs. Live Post-PR #3376 Dec 9)

*Sources: Live `GET https://www.gowayfind.com/sitemap.xml` captured `2026-12-08T01:33:17Z` (Dec 7 ET, pre-PR #3376) vs. `2026-12-10T02:29:17Z` (Dec 9 ET, post-PR #3376). Catalog context from `wf_cc_score_coverage()`: `26,084` total active places in `wf_inventory`, `21,541` scoreable, `2,986` with editorial, `116` flagged `needs_review`.*

| Route Family (Top Prefix) | Dec 7 Pre-PR #3376 | Dec 9 Live Post-PR #3376 | Net Delta | Exact Release Explanation |
|---|---:|---:|---:|---|
| **`/places` (Hub + Place Pages)** | **1,629** *(1 hub + 1,626 `ChIJ` + 2 readable)* | **1,108** *(1 hub + **531 clean slugs** + 576 DB-only `ChIJ`)* | **-521** | Pruned national chains & thin editorial stubs (`noindex, follow`, 200 OK); migrated `531` durable places to clean `/places/{slug}` with edge 308s. |
| **`/florida-events` (Hub + Events)** | **778** *(1 hub + 777 events)* | **806** *(1 hub + 805 events)* | **+28** | Daily curated Florida holiday/winter event additions. |
| **`/guides` (Hub + Editorial Guides)** | **80** *(1 hub + 79 guides)* | **63** *(1 hub + 62 guides)* | **-17** | 17 duplicate city-overview & `-2026` seasonal guides 301-redirected into canonical evergreen hubs. |
| **`/movies/*`** | **20** | **0** | **-20** | Off-topic movie pages removed from sitemap & set to `noindex, follow` (still 200 OK for in-app rails). |
| **`/beaches` (Hub + Coastal Cities)** | **16** | **12** | **-4** | Landlocked `/beaches/{orlando,parrish,ellenton,lakewood-ranch}` 301-redirected to `/best-beaches/*`. |
| **`/partners` (Hub + FL Sponsors)** | **2** | **1** | **-1** | Non-FL `/partners/rio-body-wax-gastonia` (NC) removed from sitemap & set to `noindex, follow`. |
| **`/buzzing`** | **1** | **0** | **-1** | Feature-flagged off (`grokBuzzEnabled() === false`). |
| `/events` (Hub + City Windows) | 43 | 43 | 0 | Unchanged (`/events/[city]` edge-redirected 308 -> `/this-weekend`). |
| `/creators` (Hub + Paged Creators) | 36 | 36 | 0 | 1 hub + 35 paged creators (`>= 3` curated spots). |
| `/christmas-in-florida` (Hub + Topics/Regions) | 24 | 24 | 0 | Year-free evergreen holiday hubs (received 301 equity from `-2026` guides). |
| `/things-to-do` (Hub + Cities) | 22 | 22 | 0 | Upgraded to synchronous SSR (removed `<Suspense>` fallback); received 301 equity from 9 overview guides. |
| `/restaurants` (Hub + Cities) | 20 | 20 | 0 | Upgraded to synchronous SSR (removed `<Suspense>` fallback). |
| `/nightlife` (Hub + Cities) | 19 | 19 | 0 | Upgraded to synchronous SSR (removed `<Suspense>` fallback). |
| `/florida` (Town Hubs + Weekend Itineraries) | 19 | 19 | 0 | Titles differentiated as Neighborhood Guides; landlocked beach links repaired. |
| `/itineraries` (Hub + Templates) | 13 | 13 | 0 | Removed noisy daily `generated_at` `<lastmod>` churn. |
| `/spring-break-in-florida` (Hub + Regions) | 11 | 11 | 0 | Unchanged. |
| `/new-years-in-florida` (Hub + Regions) | 10 | 10 | 0 | Received 301 equity from `/guides/florida-new-years-eve-2026`. |
| `/valentines-day-in-florida` (Hub + Regions) | 9 | 9 | 0 | Unchanged. |
| `/compare` (Hub + 8 Matchups) | 9 | 9 | 0 | Now linked directly from `/` homepage. |
| `/culture/*` (Metro Culture Hubs) | 5 | 5 | 0 | Untouched evergreen control (Cohort B). |
| `/trending` (Hub + Metros) | 3 | 3 | 0 | Unchanged. |
| `/best-beaches/*` (Regional Beach Hubs) | 3 | 3 | 0 | Received 301 equity from 4 landlocked `/beaches/*` URLs. |
| `/reports/*` (Data Studies) | 2 | 2 | 0 | Now linked directly from `/` homepage. |
| Core & Static Pages (`/`, `/about`, `/editorial-policy`, `/how-wayfind-ranks`, `/privacy`, `/terms`, `/plan-my-day`, `/fall-in-florida`, `/halloween-in-florida`, `/cosmic-baseball-florida`, `/community`, `/leaderboard`) | 12 | 12 | 0 | Homepage `/` title & H1 aligned, `maplibre-gl.css` removed from global `<head>`, 0 `/p/` links. |
| **TOTAL SITEMAP URLs** | **2,786** | **2,250** | **-536 (-19.2%)** | **Cleaner indexable footprint: 0 off-topic movies, 0 NC salon, 0 landlocked beaches, 0 chains, 531 clean place slugs.** |

---

## 2. Exact Exclusion Filter Specification (Gabriel, Cindy, Test Traffic & Bots)

Every PostHog and Supabase baseline/post-release query MUST run with **all 4 exclusion layers** active so internal activity never distorts small-sample conversion or CWV metrics:

### 2.1 How Each Excluded Group Is Removed in Wayfind's Production Telemetry

| Excluded Group | Client-Side Suppression (`lib/browserAnalytics.js` & `PostHogProvider.js`) | Query-Time Filter (PostHog Project `507756` & Supabase `gbhtoehdxkzjsmmkisgu`) | Live Audit Status (`2026-12-10T02:28Z`) |
|---|---|---|---|
| **Gabriel's Visits (Founder)** | `isOwnerUser(user)` matches `OWNER_EMAIL` / `OWNER_HANDLE` (configured in `lib/browserAnalytics.js`), writes `localStorage.wf_internal_browser_v1 = "1"`, sets `__WF_ANALYTICS_SUPPRESSED = "internal"`, opts out PostHog, and clears `__WF_PH_QUEUE`. Command Center auth also sets `wf_internal_browser_v1 = "1"`. | PostHog `filterTestAccounts: true` (excludes owner home ZIP `34219` — Parrish, FL) + `wf_cc_excluded_users()` ∪ `WF_OWNER_USER_ID` matched across `distinct_id`, `properties.$user_id`, and merged `person_distinct_ids`. Supabase excludes `wf_cc_excluded_users()` & `wf_cc_excluded_devices()`. | **VERIFIED IN SUPABASE:** Gabriel's email & `WF_OWNER_USER_ID` are present in `wf_cc_settings('exclude_emails')` -> `wf_cc_excluded_users()` (4 users / 14 devices). *(Residual M9 edge case: avoid tapping live `/api/*/go` outside `?wf_test=owner`.)* |
| **Cindy's Visits (`@cindy.selects` / Wayfind Team)** | Any browser signed into an email in `wf_cc_settings('exclude_emails')` or marked `wf_internal_browser_v1 = "1"` is suppressed client-side once authenticated/marked. | Home visits from Parrish, FL are filtered by PostHog's project test-account ZIP rule (`$geoip_postal_code != '34219'`). Authenticated/merged activity is excluded via `wf_cc_settings('exclude_emails')` -> `wf_cc_excluded_users()` & `wf_cc_excluded_devices()`. | **VERIFIED IN SUPABASE:** Cindy's email is present in `wf_cc_settings('exclude_emails')` (4 excluded emails total). **Manual device check still recommended:** verify `localStorage.wf_internal_browser_v1 = "1"` on Cindy's phone for cellular visits outside ZIP `34219`. |
| **Automated Bots, Scrapers & Synthetic Monitors** | `analyticsSuppressionReason()` blocks `navigator.webdriver`, `BOT_RX` (`bot`, `crawler`, `spider`, `headless`, `lighthouse`, `pagespeed`, `pingdom`, `uptimerobot`, `google-inspectiontool`, `googleother`, `bingpreview`, `wayfindsyntheticmonitor`), `isInternalVerifierUA` (`WayfindVerify`, `node`), and `isStaleRotationSession` (2023 stale desktop Chrome/Edge/Firefox at `1280×720`). | PostHog excludes `$virt_is_bot IN ('true','1')`; `trafficQuality.js` (`tq-2026-09-30`) additionally removes `no_browser_identity` and `repeated_no_engagement` desktop fingerprints (`>= 5` identical `browser\|os\|pageKind` sessions with 0 clicks, `<= 1` page, `< 10s` active, no referrer). Server redirect failures drop `traffic_class IN ('crawler','qa','synthetic','prefetch')`. Supabase `wf_affiliate_clicks_counted` drops `burst` and `repeat` rows (`32` of `113` rows dropped in `wf_affiliate_click_quality`). | **ACTIVE.** Direct Supabase `events` queries also filter `device_id != 'server'`. Remember PostHog visitor queries must exclude `properties.$lib = 'wayfind-server'` (`VISITOR_EVENTS`). |
| **Preview Hosts, QA & Test Probes** | `?wf_test=<label>` (`sessionStorage.wf_test_v1`) stamps `is_test: true`, `wf_test: <label>`, and `$internal_or_test_user: true` on every event (`lib/browserAnalytics.js:319-326`). | Client queries require `properties.$host = 'www.gowayfind.com'` (excludes `localhost`, `*.vercel.app`, `blog.gowayfind.com`) AND `is_test != 'true'`, `wf_test = ''`, `$internal_or_test_user != 'true'`, `$geoip_city_name != 'Ashburn'` (datacenter traffic). | **ACTIVE.** Note: Supabase `wf_cc_breakdown('referrer')` saw `2` preview-host session rows out of `16,059` sessions in Pre-28d (`0.01%`); PostHog `$host = 'www.gowayfind.com'` strips preview hosts cleanly. |

### 2.2 Canonical Reusable HogQL Filter Block (`<CLEAN_CLIENT>` & `<CLEAN_SERVER>`)

Run every PostHog HogQL query via the Query API with `"filters": { "filterTestAccounts": true }` (project `507756`). Substitute `<EXCLUDED_IDS>` with the live output of `SELECT * FROM public.wf_cc_excluded_users()` unioned with `WF_OWNER_USER_ID`:

```sql
-- <CLEAN_CLIENT> — Production human visitors on www.gowayfind.com (excludes Gabriel, Cindy, test traffic, previews, bots)
    properties.$host = 'www.gowayfind.com'
AND coalesce(toString(properties.$virt_is_bot), 'false') NOT IN ('true', '1')
AND coalesce(toString(person.properties.$internal_or_test_user), 'false') NOT IN ('true', '1')
AND coalesce(toString(properties.$internal_or_test_user), 'false') NOT IN ('true', '1')
AND coalesce(toString(properties.is_test), 'false') NOT IN ('true', '1')
AND coalesce(toString(properties.wf_test), '') = ''
AND coalesce(toString(properties.$geoip_postal_code), '') != '34219'
AND coalesce(toString(properties.$geoip_city_name), '') != 'Ashburn'
AND NOT (distinct_id IN (<EXCLUDED_IDS>) OR coalesce(toString(properties.$user_id), '') IN (<EXCLUDED_IDS>))
AND person_id NOT IN (SELECT person_id FROM person_distinct_ids WHERE distinct_id IN (<EXCLUDED_IDS>))

-- <VISITOR_SCOPE> — Add to visitor/session/pageview counts to exclude server redirect rows
AND coalesce(toString(properties.$lib), '') != 'wayfind-server'

-- <CLEAN_SERVER> — For server-emitted /api/*/go events (which carry no $host or geo)
    coalesce(toString(properties.$virt_is_bot), 'false') NOT IN ('true', '1')
AND coalesce(toString(properties.is_test), 'false') NOT IN ('true', '1')
AND coalesce(toString(properties.wf_test), '') = ''
AND coalesce(toString(properties.traffic_class), '') NOT IN ('crawler', 'qa', 'synthetic', 'prefetch')
```

---

## 3. Unified 5-Family Before-and-After Scorecard

*Live Supabase & Sitemap columns below were populated read-only at `2026-12-10T02:28:33Z` (`2026-12-09 21:28 ET`). Do NOT overwrite frozen Pre-Release Baseline cells after deploy — append Post `+7d`, `+14d`, `+28d`, and `Post-Holiday (Jan 11–Feb 7)` snapshots beside them. Every cell depending exclusively on Google Search Console OAuth or PostHog `POSTHOG_PERSONAL_API_KEY` is marked `[REQUIRES GSC/POSTHOG LOGIN]` with zero fabrication.*

### Family 1: Google Search Impressions & Clicks (Google Search Console — US Web)

*Source: Google Search Console (`https://www.gowayfind.com/`) -> Performance -> Search results -> Search Type: `Web`, Country: `United States`. Keep **Pages** totals and **Queries** totals separate (GSC anonymizes tail queries, so Query sums < Page sums). No GSC credentials exist locally — export `2026-11-10` through `2026-12-07` PT immediately in GSC UI to lock these cells.*

| Segment / Cohort | Exact GSC Filter | Baseline (28d: Nov 10–Dec 7) Impr | Baseline (28d) Clicks | Baseline CTR | Baseline Avg Pos | Post +14d Impr / Clicks | Post +28d Impr / Clicks | Post-Holiday (28d) Impr / Clicks | DiD / Normalized Verdict |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Sitewide Total (All Queries)** | No query filter | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | |
| **Non-Branded Total** | Query regex: `^(?!.*wayfind).*` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | |
| **Branded Search Demand** | Query regex: `.*wayfind.*` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | |
| **Cohort A: Evergreen City Hubs** | Page regex: `^https://www\.gowayfind\.com/(restaurants\|things-to-do\|beaches\|nightlife)/` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | *Primary P0-2 / P1-1 proof* |
| **Cohort A: Kept `/places/*` (Old + New Slug Family)** | Page contains `/places/` (combine old `ChIJ` + 531 new clean slugs from Places Ledger) | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | *Primary P0-4 proof* |
| **Cohort A: Homepage (`/`) & `/compare/*`** | Page exact `/` + Page contains `/compare` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | *Primary P1-3 proof* |
| **Cohort B: Untouched Evergreen Control** | Page regex: `^https://www\.gowayfind\.com/(culture\|creators\|guides/swim-with-manatees\|guides/gatorland-vs-wild-florida)` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | *Seasonality control* |
| **Cohort C: Seasonal Christmas & Reports** | Page regex: `(christmas-in-florida\|florida-holiday-\|christmas-2026)` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | *Judge Avg Pos & CTR only!* |
| **Cohort D: Consolidated / Redirected URL Families** | Rollup of old + destination URLs from `url-change-ledger-routes-2026-12-07.md` (21 308s) | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | *Confirm zero traffic drop across 308s* |
| **Google Image Search (Unblocked Stored Photos)** | Search type: `Image` (sitewide + `/guides/` + `/places/`) | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` | *Primary P0-3 proof* |
| **GSC Indexation Health** | Pages report: Indexed vs. `Crawled - currently not indexed` vs. `404` *(Sitemap reduced `2,786 -> 2,250` live)* | `[REQUIRES GSC/POSTHOG LOGIN]` | — | — | — | `___` | `___` | `___` | *Target: valid ratio >90%* |

---

### Family 2: Saves, Directions, Shares & First-Party Engagement (PostHog Sitewide + Live Supabase First-Party Cross-Check)

*Reconciliation Rule (`docs/analytics-reconciliation.md` M6 & `docs/measurement/way-9-v2/README.md`): PostHog covers **every** route (home shell, guides, city hubs, events, places); Supabase `public.events` (`wf_cc_kpis`) covers the home shell (`/`, `/p/[id]`) plus `recordLikeEvent` and the `commerce_cta_clicked` mirror. Keep `save`, `content_save`, `directions`, and generic `map_open` as **separate series** — never sum `map_open` into `directions`.*

*Live Supabase REST/RPC Filter Used (`2026-12-10T02:28:33Z`): `public.wf_cc_kpis(_from, _to)` + `public.wf_cc_funnel(_from, _to)` + `public.wf_cc_signups(_from, _to, 'America/New_York')` + direct `public.events` / `saved_places` / `wf_saved_items` / `likes` / `shared_lists` / `wf_event_alert_subscriptions` / `wf_newsletter_subscribers` excluding `wf_cc_excluded_users()` (`4` users incl. Gabriel & Cindy), `wf_cc_excluded_devices()` (`14` devices), `device_id = 'server'`, and `meta.is_test`/`meta.wf_test`.*

| Metric | Store & Exact Event / Table Match | Baseline 28d (Nov 10–Dec 7 ET) | Baseline 7d (Dec 1–Dec 7 ET) | Post-PR #3376 Snapshot (Dec 8–9 ET / Strict Post-T0 ~27.5h) | Post +7d | Post +14d | Post +28d |
|---|---|---:|---:|---:|---:|---:|---:|
| **Place Saves — Sitewide (`save`)** | PostHog `event = 'save'` (`<CLEAN_CLIENT>`) | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **Event / Guide Saves — Sitewide (`content_save`, `guide_saved`)** | PostHog `event IN ('content_save','guide_saved')` (`<CLEAN_CLIENT>`, excl. unsave/fail) | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **First-Party Home-Shell Saves** | Supabase `wf_cc_kpis` -> `saves` *(home shell + `recordLikeEvent`, excl. 4 users / 14 devices)* | **3** *(Gatorland 1, Mote SEA 1, Sarasota Farmers Market 1)* | **0** | **0** *(Post-T0: **0**)* | `___` | `___` | `___` |
| **Cloud-Synced `saved_places` (Favorites)** | Supabase `public.saved_places` (`user_id NOT IN excluded_users`) | **0 new** *(All-time clean: **26**; 91 internal rows excl.)* | **0 new** | **0 new** *(Post-T0: **0**)* | `___` | `___` | `___` |
| **Cloud-Synced `wf_saved_items`** | Supabase `public.wf_saved_items` (`user_id NOT IN excluded_users`) | **0 new** *(All-time clean: **0**; 14 internal rows excl.)* | **0 new** | **0 new** *(Post-T0: **0**)* | `___` | `___` | `___` |
| **Explicit Directions Taps — Sitewide (`directions`)** | PostHog `event = 'directions'` (`<CLEAN_CLIENT>`) | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **Outbound Maps Clicks (Visitor Story)** | PostHog `element_click` where `element_label = 'Directions'` or Maps `outbound_domain` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **First-Party Home-Shell Directions** | Supabase `wf_cc_kpis` -> `directions` | **15** *(Top: Sarasota Farmers Market 6, The 1888 Hotel 2)* | **1** | **1** *(Dec 8: 1; Dec 9 / Post-T0: **0**)* | `___` | `___` | `___` |
| **Map Opens — Non-Directions (Sitewide)** | PostHog `event = 'map_open'` (`<CLEAN_CLIENT>`) — *separate from directions* | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **First-Party Home-Shell `map_open` (Separate)** | Supabase `public.events` `action = 'map_open'` *(clean, never summed into directions)* | **16** | **5** | **0** *(Post-T0: **0**)* | `___` | `___` | `___` |
| **First-Party Home-Shell Likes / Shares / Share Flow** | Supabase `wf_cc_kpis` (`likes`, `shares`) + `events` (`share_open`, `share_return`) + `shared_lists` | Likes: **3** (cloud `likes`: **1**; all-time **3**) · Shares: **0** (`share_open`: **71**, `share_return`: **15**; `shared_lists`: **0** new / **6** all-time) | Likes: **0** · Shares: **0** (`share_open`: **0**, `share_return`: **1**) | Likes: **0** · Shares: **0** (`share_open`: **0**, `share_return`: **0**) | `___` | `___` | `___` |
| **First-Party Home-Shell Volume & Funnel Context** | Supabase `wf_cc_kpis` + `wf_cc_funnel` + `wf_cc_time_to_action` + `wf_cc_signups` | Sessions: **16,059** · Active Devices: **15,371** · Screen Views: **16,598** · Detail Opens: **11,533** (`10,593` dev) · Searches: **81** · Engaged Dev: **393** · Signups: **2** *(all-time **17**)* · Median TTA: **0.7s** (p75 **1.1s**) | Sessions: **3,024** · Active Devices: **3,054** · Detail Opens: **1,562** (`1,505` dev) · Searches: **17** · Engaged Dev: **104** · Signups: **0** · Median TTA: **0.7s** | Dec 8–9: Sessions **1,750** (Dec 8: 1,512; Dec 9 partial: 238) · Active Dev **1,760** · Detail Opens **1,122** · Engaged Dev **15**<br>Strict Post-T0: Sessions **466** · Active Dev **466** · Detail Opens **301** · Engaged Dev **9** · Median TTA **0.8s** | `___` | `___` | `___` |
| **First-Party Retention Capture (Alerts & Newsletter)** | Supabase `wf_event_alert_subscriptions` & `wf_newsletter_subscribers` | Event Alerts: **5** *(all-time **6**)* · Newsletter: **11** *(all-time **13**)* | Event Alerts: **5** · Newsletter: **11** | Dec 8–9: Event Alerts **1** *(Post-T0: **1**)* · Newsletter **2** *(Post-T0: **1**)* | `___` | `___` | `___` |

**Exact PostHog HogQL Query — Family 2 (Saves & Directions, ET Window — Run in PostHog UI to fill `[REQUIRES GSC/POSTHOG LOGIN]` cells):**
```sql
SELECT
  event,
  count() AS events_total,
  uniq(person_id) AS unique_users,
  countIf(properties.$device_type = 'Mobile') AS mobile_events,
  countIf(properties.$device_type != 'Mobile') AS desktop_events
FROM events
WHERE event IN ('save', 'content_save', 'guide_saved', 'directions', 'map_open')
  AND timestamp >= toDateTime('2026-11-10 05:00:00') AND timestamp < toDateTime('2026-12-08 05:00:00')
  AND {filters}
  AND <CLEAN_CLIENT>
GROUP BY event
ORDER BY events_total DESC;
```

---

### Family 3: Ticket & Reservation Handoff Clicks — STRICTLY SEPARATED FROM CONFIRMED BOOKINGS

> [!CAUTION]
> **Hard Separation Rule (`lib/commandCenter/eventMap.js` & `docs/revenue/viator-booking-attribution.md`):** Every metric in **Family 3** measures **outbound handoff intent only**. A click or redirect is **NEVER** a confirmed booking and must **NEVER** be multiplied by an assumed conversion rate to fabricate revenue. Furthermore, do **NOT** sum `guide_pick_book_clicked` / `guide_cta_clicked` with `commerce_cta_clicked` (they can share the same `activation_id` / `click_id` per `docs/measurement/way-9-v2/README.md`). Since `2026-10-26T22:45:35Z` (`supabase/command-center.sql:91-105`), `lib/commerce.js` mirrors canonical client `commerce_cta_clicked` rows into Supabase `public.events` (`wf_cc_is_out`), enabling exact first-party clean handoff baselines below even while PostHog HogQL remains behind login!

| Handoff Metric (Intent Only) | Store & Exact Event / Table Match | Baseline 28d (Nov 10–Dec 7 ET) | Baseline 7d (Dec 1–Dec 7 ET) | Post-PR #3376 Snapshot (Dec 8–9 ET / Strict Post-T0 ~27.5h) | Post +7d | Post +14d | Post +28d |
|---|---|---:|---:|---:|---:|---:|---:|
| **All Monetized Commerce CTA Clicks — First-Party Mirror (`wf_cc_kpis.out_clicks`)** | Supabase `public.events` `action = 'commerce_cta_clicked'` (`wf_cc_is_out`, excl. 4 excluded users incl. Gabriel & Cindy + 14 excluded devices; verified zero truncation) | **495 clicks** (`380` devices)<br>*Rate: `3.08` / 100 shell sessions* | **157 clicks** (`104` devices)<br>*Rate: `5.19` / 100 shell sessions* | Dec 8–9: **20 clicks** (`15` dev)<br>Strict Post-T0: **10 clicks** (`9` dev) | `___` | `___` | `___` |
| **↳ Ticket & Tour Handoffs — First-Party Mirror (By Provider)** | Supabase `wf_cc_breakdown('out_provider')` (`organizer`, `viator`, `undercover_tourist`, `ticketmaster`, `tiqets`, `citypass`) | **485 clicks**: `organizer` **213** (`181`d), `viator` **132** (`113`d), `undercover_tourist` **90** (`66`d), `ticketmaster` **28** (`24`d), `tiqets` **21** (`16`d), `citypass` **1** (`1`d) | **155 clicks**: `undercover_tourist` **44** (`28`d), `viator` **43** (`33`d), `organizer` **41** (`34`d), `ticketmaster` **24** (`20`d), `tiqets` **3** (`3`d) | Dec 8–9: **19 clicks** (`organizer` **13**, `ticketmaster` **3**, `viator` **3**)<br>Strict Post-T0: **10 clicks** (`organizer` **6**, `ticketmaster` **3**, `viator` **1**) | `___` | `___` | `___` |
| **↳ Hotel / Stay Handoffs — First-Party Mirror** | Supabase `wf_cc_breakdown('out_provider')` (`provider = 'stay22'`) | **3 clicks** (`1` device) | **2 clicks** | Dec 8–9: **1 click** (`1` dev; Dec 8 pre-T0) · Post-T0: **0** | `___` | `___` | `___` |
| **↳ Local Deal Handoffs — First-Party Mirror** | Supabase `wf_cc_breakdown('out_provider')` (`provider = 'clipp'`) | **7 clicks** (`7` devices) | **0** | **0** *(Post-T0: **0**)* | `___` | `___` | `___` |
| **↳ Top Surfaces — First-Party Mirror (`wf_cc_breakdown('out_src')`)** | Supabase `public.events` `meta->>'surface'` on `commerce_cta_clicked` | `florida_event_page` **134**, `christmas_tickets` **117**, `christmas_intent_rail` **82**, `christmas_tours` **56**, `guide_pick` **38**, `intent_partner_rail` **34**, `christmas_weekend` **8**, `guide_deals` **8**, other **18** | `christmas_intent_rail` **45**, `florida_event_page` **37**, `christmas_tours` **31**, `christmas_tickets` **25**, `christmas_weekend` **8**, other **11** | Dec 8–9: `florida_event_page` **8**, `christmas_tickets` **5**, `christmas_tours` **3**, `nye_hub` **2**, `guide_stays` **1**, `home_start` **1**<br>Post-T0: `florida_event_page` **5**, `christmas_tickets` **2**, `nye_hub` **2**, `christmas_tours` **1** | `___` | `___` | `___` |
| **Server Redirect Ledger — CJ & Impact Clean Counted (`wf_affiliate_clicks_counted`)** | Supabase `wf_affiliate_clicks_counted` *(active since Dec 5, 2026; drops `burst`/`repeat` in `wf_affiliate_click_quality`: 81 clean, 22 burst, 10 repeat all-time)* | **50 counted** *(58 raw: `undercover_tourist` 32 clean / 36 raw, `ticketmaster` 18 clean / 22 raw)* | **50 counted** *(58 raw; table went live Dec 5)* | Dec 8–9: **31 counted** *(55 raw: `ticketmaster` 15, `undercover_tourist` 12, `ticketnetwork` 4)*<br>Post-T0: **17 counted** *(36 raw: `ticketmaster` 8, `undercover_tourist` 7, `ticketnetwork` 2)* | `___` | `___` | `___` |
| **Server Redirect Ledger — Viator Raw Redirects (`wf_viator_clicks`)** | Supabase `wf_viator_clicks` *(raw server `/api/viator/go` tokens — NOT bot/owner-filtered; keep strictly separate from human CTA clicks!)* | **5,461 raw** *(`5,321` w/ `client_click_id`; **NOTE:** `5,104` occurred in a Nov 10–14 automated/burst spike — see steady-state 7d!)* | **57 raw** *(all `57` w/ `client_click_id`)* | Dec 8–9: **114 raw** (`114` w/ cid)<br>Post-T0: **71 raw** (`71` w/ cid) | `___` | `___` | `___` |
| **Server Redirect Ledger — Travelpayouts Raw Redirects (`wf_tp_clicks`)** | Supabase `wf_tp_clicks` *(raw server redirect tokens for `tiqets`, `klook`, `gocity`)* | **150 raw** (`tiqets` **98**, `klook` **46**, `gocity` **6**; all w/ `client_click_id`) | **3 raw** (`tiqets` **3**) | Dec 8–9: **20 raw** (`tiqets` **17**, `klook` **3**)<br>Post-T0: **18 raw** (`tiqets` **15**, `klook` **3**) | `___` | `___` | `___` |
| **All Monetized Commerce CTA Clicks — PostHog Cross-Check** | PostHog `event = 'commerce_cta_clicked'` (`<CLEAN_CLIENT>`) + rate per 100 clean visits | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **Qualified Server Redirects (`qualified_clicks`)** | PostHog `provider_redirect_started` (`<CLEAN_SERVER>`) joined on `click_id` in `commerce_cta_clicked` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **OpenTable Reservation Handoffs (Intent)** | PostHog `reserve_opentable_handoff` (`<CLEAN_CLIENT>`) + `/api/reserve/go` (`opentable_restref`) *(Supabase `wf_reserve_platform_links`: `4` configured links)* | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **Native Wayfind Reservation Requests (Unconfirmed)** | PostHog `event = 'reserve_requested'` (`<CLEAN_CLIENT>`) *(Supabase `wf_booking_agent_events`: **0** in all windows)* | `[REQUIRES GSC/POSTHOG LOGIN]` *(Supabase agent events: **0**)* | `[REQUIRES GSC/POSTHOG LOGIN]` *(**0**)* | `[REQUIRES GSC/POSTHOG LOGIN]` *(**0**)* | `___` | `___` | `___` |
| **Non-Monetized Official Planning Links (Separate)** | PostHog `event = 'guide_official_link_clicked'` (`<CLEAN_CLIENT>`) — *kept strictly separate from monetized handoffs* | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |
| **Qualified Human Redirect Failures (Quality Gate)** | PostHog `provider_redirect_failed` joined to on-page `commerce_cta_clicked.click_id` (`<CLEAN_SERVER>`) — *target: `0`* | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` | `___` |

**Exact PostHog HogQL Query — Family 3 (Run in PostHog UI to fill `[REQUIRES GSC/POSTHOG LOGIN]` cells):**
```sql
-- 3A: Client-side commerce CTA & reservation handoffs (by provider & surface)
SELECT
  event,
  coalesce(nullIf(toString(properties.provider), ''), '(none)') AS provider,
  coalesce(nullIf(toString(properties.surface), ''), '(none)') AS surface,
  count() AS handoff_clicks,
  uniq(person_id) AS unique_users
FROM events
WHERE event IN ('commerce_cta_clicked', 'reserve_opentable_handoff', 'reserve_requested')
  AND timestamp >= toDateTime('2026-11-10 05:00:00') AND timestamp < toDateTime('2026-12-08 05:00:00')
  AND {filters}
  AND <CLEAN_CLIENT>
GROUP BY event, provider, surface
ORDER BY handoff_clicks DESC;

-- 3B: Qualified server redirects (matches lib/commandCenter/sources/posthog.js:543-558)
SELECT
  coalesce(nullIf(toString(properties.provider), ''), '(none)') AS provider,
  count() AS qualified_redirects
FROM events
WHERE event = 'provider_redirect_started'
  AND timestamp >= toDateTime('2026-11-10 05:00:00') AND timestamp < toDateTime('2026-12-08 05:00:00')
  AND {filters}
  AND <CLEAN_SERVER>
  AND toString(properties.click_id) != ''
  AND toString(properties.click_id) IN (
    SELECT toString(properties.click_id) FROM events
    WHERE event = 'commerce_cta_clicked'
      AND timestamp >= toDateTime('2026-11-10 05:00:00') AND timestamp < toDateTime('2026-12-08 05:00:00')
      AND {filters} AND <CLEAN_CLIENT>
      AND toString(properties.click_id) != ''
  )
GROUP BY provider
ORDER BY qualified_redirects DESC;
```

---

### Family 4: Confirmed Bookings & Verified Commissions (Live Supabase Ledgers — Never Estimated)

*Source of truth: Live Supabase conversion ledgers (`service_role` SELECT read-only at `2026-12-10T02:28:33Z`) and official partner payout portals. Zero is reported as `0`; gross booking value is strictly separated from verified commission; never substituted or projected from Family 3 handoff clicks.*

| Revenue / Booking Channel | Authoritative Source & Live Audit Findings (`2026-12-10T02:28Z`) | Baseline 28d (Nov 10–Dec 7 ET) Confirmed Bookings | Baseline 28d Gross Value (Separate!) | Baseline 28d Verified Commission | Post Dec 8–9 ET Snapshot | All-Time Reconciled Ledger Context | Post +28d |
|---|---|---:|---:|---:|---:|---|---:|
| **Viator Tours & Tickets** | Supabase `wf_viator_bookings` (`last_synced_at = 2026-12-10T00:15:36Z`, `last_error = null`) + `wf_affiliate_commissions` (`network = 'viator'`, Viator Partner Report through `2026-12-07T21:48:00Z`) + `wf_affiliate_sales` | **0 new bookings** *(see Amendment Audit Note below)* | **$0.00** | **$0.00** | **0** *(subject to 24h feed lag + partner report import)* | **3 bookings** (all booked **2026-10-28**, prior to 28d baseline): `$351.00` gross · **`$28.08` commission** (`$18.88` approved + `$9.20` pending; `$0.00` paid) | `___` |
| **CJ & Impact (`undercover_tourist`, `ticketmaster`, `ticketnetwork`)** | Supabase `wf_affiliate_commissions` (`network IN ('cj','impact')`) & `wf_affiliate_sales` | **0** | **$0.00** | **$0.00** | **0** | **0** rows all-time in `wf_affiliate_commissions` (click ledger went live Dec 5, 2026) | `___` |
| **Travelpayouts (`tiqets`, `klook`, `gocity`)** | Supabase `wf_tp_conversions` *(NOTE: `TRAVELPAYOUTS_TOKEN` absent in local `.env.local` — confirm Vercel token before treating `0` as portal-verified)* | **0** *(DB rows; verify token on Vercel)* | **$0.00** *(DB)* | **$0.00** *(DB)* | **0** *(DB)* | **0** rows all-time in `wf_tp_conversions` | `___` |
| **Wayfind Native Table Reservations** | Supabase `wf_reserve_bookings` (`user_id NOT IN excluded_users`) & `wf_reserve_partners` | **0** *(0 raw, 0 clean, 0 excluded)* | N/A | N/A | **0** | **0** all-time (`wf_reserve_partners` has 1 demo partner: `wf-test-kitchen`, `stage = 'demo'`) | `___` |
| **Stay22 / Clipp / CityPASS** | No Supabase commission ledger table — requires official partner affiliate portal export matched to `2026-11-10`–`2026-12-07` | `Not measured — portal export required` | `Not measured` | `Not measured` | `Not measured` | *Never projected from clicks (`stay22` 3 clicks, `clipp` 7, `citypass` 1 in 28d)* | `___` |
| **PostHog `booking_confirmed` (Audit Check)** | PostHog `event = 'booking_confirmed'` (`lib/commerce.js:46`, currently `tracked: false` in `eventMap.js:60`) | `[REQUIRES GSC/POSTHOG LOGIN]` | — | — | `[REQUIRES GSC/POSTHOG LOGIN]` | Verify `0` vs live once postback bridge ships | `___` |

> [!NOTE]
> **Viator Ledger Audit Note (Nov 14 Amendment vs. Oct 28 Original Booking):**
> `public.wf_viator_bookings` holds `1` row (`booking_ref = BR-1460387381`, `status = 'amended'`, `product_code = 203023P2`, `campaign_value = wf-g-things-to-do-sarasota-rail-136885p1`, `transaction_at = 2026-11-14T04:42:48.797Z`, `gross_booking_value = NULL`, `commission = NULL`). Cross-referencing `public.wf_affiliate_commissions` (backfilled from Viator's official partner report on Dec 7, 2026) confirms `BR-1460387381` (*Anna Maria Island Dolphin Sunset Boat Tour*, `$115.00` gross / `$9.20` pending commission) was originally booked on **`2026-10-28T08:29:12Z`** — **13 days before** the Nov 10 – Dec 7 baseline window — and merely received an amendment notification on Nov 14. The other two reconciled Viator bookings (`BR-1460333831` *Myakka State Park E-bike Safari* `$170.00` / `$13.60` approved, and `BR-1460569209` *Tampa Terrors Haunted Pub Crawl* `$66.00` / `$5.28` approved) were also booked on **`2026-10-28`**. Therefore, **new confirmed Viator bookings during Nov 10 – Dec 7 ET = `0`**.

**Exact Supabase Read-Only Queries — Family 4 (Service Role Only):**
```sql
-- 4A: Reconciled affiliate sales & commissions (Viator + CJ + Impact — never substitute gross for commission)
SELECT network, provider, state,
       count(*) AS bookings,
       sum(sale_amount_usd) AS gross_sale_usd,
       sum(commission_usd) AS verified_commission_usd
FROM public.wf_affiliate_sales
WHERE event_at >= ('2026-11-10 00:00'::timestamp at time zone 'America/New_York')
  AND event_at <  ('2026-12-08 00:00'::timestamp at time zone 'America/New_York')
GROUP BY network, provider, state;

-- 4B: Wayfind native confirmed table reservations (excluding internal owner/team emails)
SELECT status, count(*) AS reservations
FROM public.wf_reserve_bookings
WHERE created_at >= ('2026-11-10 00:00'::timestamp at time zone 'America/New_York')
  AND created_at <  ('2026-12-08 00:00'::timestamp at time zone 'America/New_York')
  AND (user_id IS NULL OR user_id NOT IN (SELECT public.wf_cc_excluded_users()))
GROUP BY status;
```

---

### Family 5: Mobile Errors & Core Web Vitals (Field RUM + Live `cwv_runs` Lab PSI)

*Published GoWayFind p75 "Good" Thresholds (`app/command-center/ui.js:1129` & `app/api/command-center/[panel]/route.js:258`, separated by **Mobile** (`innerWidth < 768`) vs. **Desktop** (`innerWidth >= 768`)):*
- **LCP p75 <= 2,500 ms (2.5s)**
- **INP p75 <= 200 ms** *(excluding raw INP outliers `> 60,000 ms` per `INP_SAMPLE_CAP_MS` in `posthog.js:425`; lab PSI `cwv_runs` records `tbt_ms` as its proxy — no `inp_ms` column)*
- **CLS p75 <= 0.10** *(remember: PostHog `web_vitals` stores CLS **×1000** -> divide by `1000`; Supabase `cwv_runs.cls` is already unscaled decimal)*

| Metric | Device Split | Target Threshold | Baseline 28d (Nov 10–Dec 7 ET) | Baseline 7d (Dec 1–Dec 7 ET) | Post-PR #3376 Snapshot (`T0 = Dec 8 22:57Z` -> Capture) | Post +7d | Post +28d |
|---|---|---|---|---:|---:|---:|---:|
| **Field RUM LCP (p75)** | **Mobile** (`device = 'mobile'`) | **<= 2,500 ms** | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Field RUM LCP (p75)** | **Desktop** (`device = 'desktop'`) | **<= 2,500 ms** | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Field RUM INP (p75)** | **Mobile** (`device = 'mobile'`) | **<= 200 ms** | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Field RUM INP (p75)** | **Desktop** (`device = 'desktop'`) | **<= 200 ms** | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Field RUM CLS (p75)** | **Mobile** (`device = 'mobile'`) | **<= 0.10** | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Field RUM CLS (p75)** | **Desktop** (`device = 'desktop'`) | **<= 0.10** | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Mobile Lab PSI (`public.cwv_runs`, LIVE)** | **Mobile** (`strategy = 'mobile'`, hourly cron — `PAGESPEED_API_KEY` active) | LCP <= 2.5s · CLS <= 0.10 · TBT <= 300ms | **`n = 652` (24 URLs):**<br>LCP med **7,989 ms** (p75 **13,280 ms**)<br>CLS med **0.000** (p75 **0.000**)<br>TBT med **310 ms** (p75 **514 ms**)<br>TTFB med **25 ms** (p75 **30 ms**)<br>Perf med **64** (p75 **71**) | **`n = 164` (24 URLs):**<br>LCP med **5,289 ms** (p75 **8,251 ms**)<br>CLS med **0.000** (p75 **0.066**)<br>TBT med **450 ms** (p75 **730 ms**)<br>TTFB med **28 ms** (p75 **31 ms**)<br>Perf med **63.5** (p75 **73**) | **Dec 8–9 (`n = 46`, 28 URLs):** LCP med **3,601 ms** (p75 **3,901 ms**) · CLS **0.000** · TBT **634 ms** · TTFB **28.5 ms** · Perf **70**<br>**Strict Post-T0 (`n = 28`, 24 URLs):** LCP med **3,376 ms** (p75 **3,845 ms**) · CLS **0.000** · TBT **634 ms** · TTFB **27.5 ms** · Perf **70.5** *(p75 **79.5**)* | `___` | `___` |
| **Desktop Lab PSI (`public.cwv_runs`)** | **Desktop** (`strategy = 'desktop'`) | — | `Not measured (0 desktop rows — cron runs mobile only)` | `Not measured (0 rows)` | `Not measured (0 rows)` | `___` | `___` |
| **GSC Core Web Vitals ("Good" URLs)** | Mobile vs. Desktop | 100% Good URL groups | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Mobile App Crashes (`app_error`, non-chunk)** | **Mobile** (`$device_type = 'Mobile'`) | `0` spikes | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Mobile Unhandled Exceptions (`$exception`)** | **Mobile** (`$device_type = 'Mobile'`) | `0` new signatures | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Mobile Chunk Load Failures (`chunk_load_failed` / `app_error.chunk='true'`)** | **Mobile** (`$device_type = 'Mobile'`) | Separate from crashes | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Mobile Friction (`$rageclick`, `$dead_click`)** | **Mobile** (`$device_type = 'Mobile'`) | Declining / 1k visits | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |
| **Empty / Missing CTA States — First-Party Shell (`public.events`, LIVE)** | Home shell (`places_none`, `primary_cta_null`, excl. excluded users/devices) | Declining | `places_none`: **1,253** · `primary_cta_null`: **4,609** | `places_none`: **4** · `primary_cta_null`: **327** | Dec 8–9: `places_none` **0** · `primary_cta_null` **215**<br>Post-T0: `places_none` **0** · `primary_cta_null` **66** | `___` | `___` |
| **Desktop Errors (`app_error`, `$exception`, `$rageclick`)** | **Desktop** (`$device_type != 'Mobile'`) | `0` new signatures | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `[REQUIRES GSC/POSTHOG LOGIN]` | `___` | `___` |

#### Live Post-PR #3376 Mobile Lab PSI Breakdown by Key SEO Template (`public.cwv_runs`, `2026-12-08T22:57:26Z` to `2026-12-10T02:28:33Z`)

*Immediate post-deploy lab impact already visible in `cwv_runs` (removing global `85.5 KB` `maplibre-gl.css` + synchronous SSR + unblocked stored images): overall mobile lab LCP median dropped **`-36.2%` vs. Pre-7d (`5,289 ms -> 3,376 ms`)** and **`-57.7%` vs. Pre-28d (`7,989 ms -> 3,376 ms`)**, while homepage `/` lab CLS dropped from **`1.110` -> `0.000`**!*

| URL (Mobile Lab PSI) | Pre-7d Median (`n`) | Post-T0 Median (`n`) | Latest Run (Dec 9–10 UTC) | Early Post-PR #3376 Readout |
|---|---:|---:|---:|---|
| **`/` (Homepage)** | LCP `9,165 ms` · **CLS `1.110`** · TBT `438 ms` · Perf `22` (`n=3`) | LCP **`5,214 ms`** · **CLS `0.000`** · TBT `324 ms` · TTFB `19 ms` · Perf **`67`** (`n=2`) | LCP `5,551 ms` · CLS `0.000` · Perf `65` | **CLS eliminated (`1.110 -> 0.000`); Perf `+45` pts; LCP `-43%`** |
| **`/guides` (Guides Hub)** | LCP `11,682 ms` · CLS `0.000` · TBT `329 ms` · Perf `66` (`n=7`) | LCP **`1,351 ms`** · CLS `0.000` · TBT `447 ms` · TTFB `27 ms` · Perf **`87`** (`n=2`) | LCP `1,351 ms` · CLS `0.000` · Perf **`91`** | **LCP `-88%` (`11.7s -> 1.35s`); PASS <=2.5s** |
| **`/restaurants/sarasota`** *(newly monitored)* | — *(not in pre-7d cron)* | LCP **`2,118 ms`** · CLS `0.002` · TBT `857 ms` · TTFB `44 ms` · Perf `73` (`n=2`) | LCP **`1,085 ms`** · CLS `0.003` · TBT `229 ms` · Perf **`87`** | **Latest run PASSES all 3 lab targets (LCP `1.09s`, CLS `0.003`, TBT `229ms`)** |
| **`/florida-events`** *(newly monitored)* | — *(not in pre-7d cron)* | LCP **`919 ms`** · CLS `0.000` · TBT `294 ms` · TTFB `35 ms` · Perf **`91`** (`n=1`) | LCP **`919 ms`** · CLS `0.000` · TBT `294 ms` · Perf **`91`** | **PASSES all 3 lab targets (`0.92s` LCP, `0` CLS, `294ms` TBT)** |
| **`/places/lummus-park-miami-beach`** *(newly monitored)* | — *(not in pre-7d cron)* | LCP **`1,801 ms`** · CLS `0.000` · TBT `2,571 ms` · TTFB `34 ms` · Perf `63` (`n=1`) | LCP `1,801 ms` · CLS `0.000` · TBT `2,571 ms` | **LCP & CLS PASS**; watch mobile JS hydration TBT (`2,571ms`) |
| **`/things-to-do/sarasota`** *(newly monitored)* | — *(not in pre-7d cron)* | LCP `3,901 ms` · CLS `0.000` · TBT `918 ms` · TTFB `39 ms` · Perf `58` (`n=1`) | LCP `3,901 ms` · CLS `0.000` · TBT `918 ms` | CLS `0.000`; follow-up externalizing inline card CSS will cut LCP/TBT |
| **`/christmas-in-florida`** *(newly monitored)* | — *(not in pre-7d cron)* | LCP `3,708 ms` · CLS `0.091` · TBT `346 ms` · TTFB `23 ms` · Perf `70` (`n=1`) | LCP `3,708 ms` · CLS `0.091` · TBT `346 ms` | CLS within `<=0.10`; LCP above `2.5s` |
| **`/guides/things-to-do-sarasota`** | LCP `8,101 ms` · Perf `58` (`n=7`) | LCP **`2,701 ms`** · CLS `0.000` · Perf **`77`** (`n=1`) | LCP `2,701 ms` · CLS `0.000` · Perf `77` | **LCP `-67%`, Perf `+19` pts** |
| **`/guides/gatorland-vs-wild-florida`** *(Control)* | LCP `4,351 ms` · Perf `77` (`n=7`) | LCP **`2,551 ms`** · CLS `0.000` · Perf `74` (`n=1`) | LCP `2,551 ms` · CLS `0.000` · Perf `74` | **LCP `-41%`**, CLS `0.000` |
| **`/guides/swim-with-manatees-crystal-river`** *(Control)* | LCP `4,501 ms` · Perf `73` (`n=7`) | LCP `6,457 ms` · CLS `0.000` · TBT `2,152 ms` · Perf `48` (`n=1`) | LCP `6,457 ms` · CLS `0.000` · Perf `48` | Single noisy run (`n=1`); re-check at +7d median |

**Exact PostHog HogQL Queries — Family 5 (Run in PostHog UI to fill `[REQUIRES GSC/POSTHOG LOGIN]` cells):**
```sql
-- 5A: Field Core Web Vitals p75 by Metric & Device (matches lib/commandCenter/sources/posthog.js:425-441)
-- IMPORTANT: Divide CLS p75 by 1000 after query returns!
SELECT
  properties.metric AS metric,
  coalesce(nullif(toString(properties.device), ''), 'unknown') AS device,
  count() AS samples,
  round(quantile(0.75)(toFloat(properties.value)), 1) AS p75_raw_cls_x1000
FROM events
WHERE event = 'web_vitals'
  AND properties.metric IN ('LCP', 'INP', 'CLS')
  AND NOT (properties.metric = 'INP' AND toFloat(properties.value) > 60000)
  AND timestamp >= toDateTime('2026-11-10 05:00:00') AND timestamp < toDateTime('2026-12-08 05:00:00')
  AND {filters}
  AND <CLEAN_CLIENT>
GROUP BY metric, device
ORDER BY metric, device;

-- 5B: Route-level Mobile CWV p75 for Changed SEO Templates (/, /restaurants/*, /things-to-do/*, /beaches/*, /places/*, /guides/*)
SELECT
  multiIf(
    coalesce(toString(properties.route), '') = '/', '/',
    match(coalesce(toString(properties.route), ''), '^/(restaurants|things-to-do|beaches|nightlife)/'), 'city-hub',
    match(coalesce(toString(properties.route), ''), '^/places/'), 'places',
    match(coalesce(toString(properties.route), ''), '^/guides/'), 'guides',
    match(coalesce(toString(properties.route), ''), '^/christmas-in-florida'), 'christmas',
    'other'
  ) AS route_group,
  properties.metric AS metric,
  count() AS samples,
  round(quantile(0.75)(toFloat(properties.value)), 1) AS mobile_p75_raw
FROM events
WHERE event = 'web_vitals'
  AND properties.device = 'mobile'
  AND properties.metric IN ('LCP', 'INP', 'CLS')
  AND NOT (properties.metric = 'INP' AND toFloat(properties.value) > 60000)
  AND timestamp >= toDateTime('2026-11-10 05:00:00') AND timestamp < toDateTime('2026-12-08 05:00:00')
  AND {filters}
  AND <CLEAN_CLIENT>
GROUP BY route_group, metric
HAVING samples >= 5
ORDER BY route_group, metric;

-- 5C: Mobile vs. Desktop Error & Friction Rates (separating real app crashes from network chunk failures)
SELECT
  if(properties.$device_type = 'Mobile', 'mobile', 'desktop') AS device_class,
  countIf(event = 'app_error' AND coalesce(toString(properties.chunk), '') != 'true') AS app_crashes,
  uniqIf(person_id, event = 'app_error' AND coalesce(toString(properties.chunk), '') != 'true') AS app_crash_people,
  countIf((event = 'app_error' AND coalesce(toString(properties.chunk), '') = 'true') OR event = 'chunk_load_failed') AS chunk_failures,
  countIf(event = '$exception') AS exceptions,
  uniqIf(person_id, event = '$exception') AS exception_people,
  countIf(event = '$rageclick') AS rage_clicks,
  countIf(event = '$dead_click') AS dead_clicks,
  countIf(event IN ('places_none', 'events_none', 'primary_cta_null')) AS empty_or_missing_cta
FROM events
WHERE event IN ('app_error', 'chunk_load_failed', '$exception', '$rageclick', '$dead_click', 'places_none', 'events_none', 'primary_cta_null')
  AND timestamp >= toDateTime('2026-11-10 05:00:00') AND timestamp < toDateTime('2026-12-08 05:00:00')
  AND {filters}
  AND <CLEAN_CLIENT>
GROUP BY device_class;
```

---

## 4. Christmas Seasonal Demand Normalization Protocol

**Why Raw December–January Totals Will Mislead You:**
GoWayFind's own live data (`Florida Holiday Events Report 2026`, re-verified Dec 9, 2026) proves extreme seasonality across this release window:
- **Dec 9 – Dec 12 (Peak Surge):** Active statewide holiday listings spike from `109` (Wed Dec 9) to **`245` (Sat Dec 12)**, with **`72` light displays** open that single night.
- **Dec 25 – Jan 6 (Holiday Cliff):** Active holiday listings drop from `108` (Dec 24) -> `58` (Jan 2) -> **`22` (Jan 5–6)**, and `24` of `104` light displays close on or before Christmas Day.

Without normalization, **a +40% traffic jump in mid-December looks like SEO magic** (when it is just Christmas demand) and **a -50% drop in Week 1 of January looks like an SEO crash** (when it is just Christmas ending). Apply all 4 controls below before drawing any causal conclusion:

### 4.1 Four-Cohort Difference-in-Differences (DiD) Model

1. **Primary Causal Test — Evergreen Treatment (`Cohort A`) minus Evergreen Control (`Cohort B`):**
   - `Net SEO Lift (%) = (%Δ Cohort A Evergreen Treatment) − (%Δ Cohort B Untouched Evergreen Control)`
   - **Cohort A (Treatment):** `/restaurants/[city]`, `/things-to-do/[city]`, `/beaches/[coastal-city]`, `/nightlife/[city]`, kept `/places/*`, consolidated Gulf Coast towns, `/` homepage, `/compare/*` (non-Christmas).
   - **Cohort B (Untouched Control):** Evergreen Florida pages whose templates/routing did NOT materially change in this release (`/culture/[metro]`, `/creators/[handle]`, `/guides/swim-with-manatees-crystal-river`, `/guides/gatorland-vs-wild-florida`).
   - *Interpretation:* If Florida winter tourism lifts Cohort B by `+12%` in mid-December and Cohort A climbs `+38%`, the defensible SEO-attributed lift is **`+26 percentage points`** — never `+38%`.
2. **Seasonal Christmas Cohort (`Cohort C`) — Rate & Rank Metrics ONLY:**
   - For `/christmas-in-florida*`, `/reports/florida-holiday-*`, and Christmas `/florida-events/*`, **do not use raw clicks or impressions** to judge SEO code changes.
   - Evaluate strictly on demand-invariant metrics:
     - **GSC Average Position** (on queries appearing in both before & after windows)
     - **Position-Adjusted CTR** (CTR within positions 1–3, 4–6, 7–10)
     - **Action Rates per 100 Clean Visits** (Saves/100, Directions/100, Monetized Handoffs/100, Mobile Errors/1,000).
3. **Consolidated URL Rollup (`Cohort D` — Ledger Reconciliation):**
   - Every redirected or merged URL in `docs/seo/url-change-ledger-places-2026-12-07.md` and `docs/seo/url-change-ledger-routes-2026-12-07.md` MUST be summed as a **URL family (`old URLs + canonical destination URL`)**.
   - **Success rule:** Combined URL-family organic clicks, saves, directions, and handoff clicks remain `>= 100%` of baseline (normalized by Cohort B) while canonical destination URL position improves.
4. **Google Trends Macro Benchmark & Post-Holiday Verification (`Jan 11 – Feb 7, 2027`):**
   - Log weekly US Google Trends index (`0–100`) for two anchors during each reporting window:
     - *Evergreen Florida anchor:* `things to do in sarasota`, `best restaurants in tampa`
     - *Seasonal Christmas anchor:* `christmas lights florida`
   - Reserve final "SEO release succeeded" sign-off for **two confirmed gates**:
     - **Gate 1 (+14d / +28d):** Zero error/CWV regression + positive Cohort A vs. Cohort B DiD + intact URL-family traffic across all 308s.
     - **Gate 2 (Jan 11 – Feb 7, 2027 — Post-Holiday 28d):** Clean non-holiday 28-day GSC & PostHog comparison confirming durable non-branded organic growth once December seasonality is completely gone.

---

## 5. Baseline Capture Completion Checklist (Updated Dec 9, 2026)

- [x] **Verify Internal Exclusions (Supabase):** Confirmed BOTH Gabriel's and Cindy's emails are in `wf_cc_settings('exclude_emails')` (`4` excluded users, `14` excluded devices, `WF_OWNER_USER_ID` included). *(Manual follow-up: confirm `localStorage.wf_internal_browser_v1 = "1"` on Cindy's phone for off-WiFi/cellular sessions away from ZIP `34219`.)*
- [x] **Record Exact Deploy Timestamp (`T0`) & Vercel Deployment ID:** PR `#3376`, Git SHA `b4667708d55b2cb157213a9687a7359866ab1e02`, Vercel `dpl_kbgRoX7J2NcpRqwDkp2NDUNQPW6y`, live `2026-12-08T22:57:26Z` (`2026-12-08 17:57 ET`).
- [x] **Capture Live Sitemap Before/After Diff:** Frozen Dec 7 (`2,786` URLs) vs. Dec 9 live (`2,250` URLs, `531` clean `/places/*` slugs, `0` `/movies/*`, `0` Gastonia NC, `0` landlocked beaches).
- [x] **Run All Supabase Read-Only Queries (`wf_cc_kpis`, `wf_cc_funnel`, `wf_cc_breakdown`, `saved_places`, `wf_affiliate_sales`, `wf_viator_bookings`, `wf_tp_conversions`, `wf_reserve_bookings`, `cwv_runs`):** Populated across Pre-28d (`Nov 10–Dec 7`), Pre-7d (`Dec 1–Dec 7`), Dec 8–9, and Strict Post-T0 (`2026-12-10T02:28:33Z`).
- [ ] **Export & Freeze GSC Baseline (`[REQUIRES GSC/POSTHOG LOGIN]`):** In Google Search Console (`https://www.gowayfind.com/`), export `2026-11-10`–`2026-12-07` US Web **Pages** + **Queries** CSVs, **Image** search totals, and **Page Indexing** counts to fill Family 1 and both URL ledgers.
- [ ] **Run PostHog HogQL Queries (2.2, 3A/3B, 5A/5B/5C) (`[REQUIRES GSC/POSTHOG LOGIN]`):** Execute in PostHog Project `507756` (or add `POSTHOG_PERSONAL_API_KEY` read token) to populate sitewide PostHog Saves/Directions, OpenTable/Reserve handoffs, qualified redirects, field RUM LCP/INP/CLS, and mobile error counts.
- [ ] **Export Partner Portal Payout Statements (Stay22 / Clipp / CityPASS) & Confirm `TRAVELPAYOUTS_TOKEN` on Vercel:** Close remaining Family 4 portal-only cells for `2026-11-10`–`2026-12-07`.
