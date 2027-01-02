# Lessons log — every agent adds one entry at the end of a job

Newest at the bottom. Append, never rewrite another agent's entry. The weekly review
(`WEEKLY_REVIEW.md`) reads this, turns anything that happened twice into a rule or a check,
and marks the entry `PROMOTED → <where>`. Longer incident stories stay in
`docs/claude-lessons.md`; this log is the short intake.

Public repo: no secrets, keys, personal details, money figures or partner terms here.

Format (keep it to these lines):

```
### YYYY-MM-DD · <lane> · <pull request or task>
- What happened: <one line>
- Real cause: <one line, the root, not the symptom>
- Rule or check that prevents it: <one line; "none needed" is fine>
- Status: NEW | PROMOTED → <file or guard> | WATCH
```

A job with nothing to learn still gets one line: `### date · lane · PR — nothing new`.

---
### 2026-12-08 · claude.exe · #3375 share menu
- What happened: #3375 merged with `guards` green, and the production build failed; #3377, #3379 and #3380 failed on top of it until #3378 repaired it.
- Real cause: `guards` had run on a head that did not contain current main. main has no branch protection, so nothing required a re-test after main moved. A green check only proves the code it ran on.
- Rule or check that prevents it: merge only through `scripts/agent-merge.mjs` (contains current main + `guards` green on that exact head). Locked by `scripts/test-agent-merge.mjs`, which replays this case.
- Status: PROMOTED → PLAYBOOK.md §3, scripts/agent-merge.mjs

### 2026-12-09 · claude.exe · agent coordination
- What happened: production deploys sat QUEUED behind ten or more preview builds; live fixes waited an hour or more.
- Real cause: Vercel builds one deployment at a time for the team, and each preview took about 25 minutes: about 6 to clone the repo and about 11 to rerun the whole guard suite that GitHub had already run for the same pull request.
- Rule or check that prevents it: preview builds skip the guard suite (production and GitHub never do); `scripts/lib/previewGuardSkip.mjs`, locked by `scripts/test-preview-guard-skip.mjs`. The 6 minute clone is still open: the repo carries tens of thousands of photo files.
- Status: PROMOTED → run-guards.mjs; WATCH clone time and wayfind-lab
- Also seen: a second Vercel project, wayfind-lab, builds a preview of every pull request too (its bot comment on #3402), so each push takes two turns of the same build slot. Its settings are not visible to the agents' Vercel connector; the preview skip applies to it only if it runs `npm run build`.

### 2026-12-08 · claude.exe · Group Vote
- What happened: a Claude thread and a Cursor agent both changed Group Vote (#3349 conflicted in the Group Vote screen while the share menu was being rebuilt).
- Real cause: nothing showed either agent that the other had open work on the same files.
- Rule or check that prevents it: `scripts/agent-preflight.mjs` before starting; draft pull request as the claim; `docs/agents/areas.json` names the area and says one open pull request at a time.
- Status: PROMOTED → PLAYBOOK.md §1

### 2026-12-09 · claude.exe · agent coordination (history audit)
- What happened: the last two weeks of main carry more than 20 spellings of the `Lane:` line, and the event editorial agent's commits carry none, so "who changed this" could not be answered from git.
- Real cause: the lane list lived only in CLAUDE.md for Claude; other agents invented their own.
- Rule or check that prevents it: one exact `Lane:` line per family in `OWNERSHIP.md`. A guard that rejects unknown Lane lines is the next step if this repeats.
- Status: WATCH

### 2026-12-08 · claude.exe · live bug sweep
- What happened: helpers stopped mid-task waiting on CI or a queued preview instead of finishing or handing back.
- Real cause: waiting was done by polling inside the turn; when the session ended the wait ended with it.
- Rule or check that prevents it: subscribe to the pull request's activity and end the turn; `agent-merge.mjs` exits WAIT (2) or UPDATED (3) to make the moment explicit.
- Status: PROMOTED → PLAYBOOK.md §3

### 2026-12-08 · claude.exe · analytics checks
- What happened: the PostHog connector started answering "invalid token", and several threads raised the same manual action again.
- Real cause: no shared list of known tool outages, so each thread rediscovered it.
- Rule or check that prevents it: PLAYBOOK.md §7 "Known tool problems" lists it with the fallback (Supabase `wf_` tables) and says not to raise it again.
- Status: PROMOTED → PLAYBOOK.md §7

### 2026-12-03 · claude.exe · several merges
- What happened: cancelling stale Vercel builds and some merge calls were denied by the platform's own checks; a few threads retried or looked for another way.
- Real cause: a platform denial was treated as an obstacle instead of a stop.
- Rule or check that prevents it: a denial is reported once as MANUAL ACTION REQUIRED and never routed around (CLAUDE.md); with previews faster, cancelling builds is rarely needed.
- Status: PROMOTED → PLAYBOOK.md §3 and §7

### 2026-12-09 · claude.exe · agent coordination (build log read)
- What happened: the homepage first-load bundle has 2.3 KB left under its 545 KB budget (Dec 9 preview build log).
- Real cause: features keep landing on first paint.
- Rule or check that prevents it: `check-bundle` already fails the build at the budget. Any agent adding homepage code loads it after the page opens (next/dynamic) from now on; the next feature on first paint will turn the build red.
- Status: WATCH

### 2026-11-27 · claude.exe · backlinks and guides
- What happened: a thread edited posts that another agent was bringing up to standard.
- Real cause: no ownership map.
- Rule or check that prevents it: guides and blog area in `areas.json`, closed to other agents.
- Status: PROMOTED → areas.json

### 2026-12-09 · claude.exe · #3402 agent coordination
- What happened: all four guard shards passed, then the final "guards" job failed: it checks out only a handful of files, and the runner now imported a module that was not among them.
- Real cause: the verify job's sparse checkout list in guards.yml is a second copy of the runner's imports, and nothing kept the two in step.
- Rule or check that prevents it: `scripts/test-preview-guard-skip.mjs` now fails when any module `run-guards.mjs` imports is missing from that checkout list (red-proved).
- Status: PROMOTED → scripts/test-preview-guard-skip.mjs

### 2026-12-09 · claude.exe · owner-set score (The Breakfast Company, Parrish)
- What happened: the owner asked for a new place to list with a 9.7; the first pass fixed the listing but could not show any score, and a rebase in a shallow clone replayed other lanes' commits onto a receipt branch.
- Real cause: the score is formula only and an owner pick refuses to mint a number for an unrated place, so there was no door for an owner decision; and a plain `git rebase origin/main` in a depth limited clone has no merge base.
- Rule or check that prevents it: owner-set scores live in `lib/ownerSetScores.js`, always with the Curator's pick mark, locked by `scripts/test-owner-set-score.mjs`. In a shallow clone rebuild the branch from fresh `origin/main` instead of rebasing.
- Status: NEW

### 2026-12-09 · claude.exe · #3417 #3418 #3419 #3420 scorecard improvements
- What happened: `/` served two different pages (`middleware.js` `/start` rewrite vs `/?app=1` full app), splitting mobile LCP and CLS regressions across different routes; the redirect burst detector only counted distinct offers, missing single-offer repeat hammers without visitor cookies; and `test-home-mobile-speed-cls.mjs` passed GitHub CI but failed Vercel production build because `React.act()` throws under `NODE_ENV=production`.
- Real cause: pre-hydration scripts and image preloads assumed one `/` page while `ChristmasIntentRails` cleared mounted rails on geo center changes; `lib/redirectTrafficClass.js` gated only on `BURST_DISTINCT_OFFERS`, and `wf_affiliate_clicks_counted` did not cover Viator or single-offer unattached spikes; GitHub CI runs guards without `NODE_ENV=production` while Vercel production sets `NODE_ENV=production`.
- Rule or check that prevents it: locked by `scripts/test-home-mobile-speed-cls.mjs` (using `flushSync`, verified under `NODE_ENV=production`), `scripts/test-parade-ctr-seo.mjs`, `scripts/test-press-reports-hub.mjs`, and `scripts/test-bot-affiliate-tap-filter.mjs`. Always test new React-mounting guards with `NODE_ENV=production`.
- Status: NEW

### 2026-12-10 · claude.exe · trust authority, E-E-A-T & venue badges
- What happened: `/badge/[id]` only accepted raw Google Place IDs (returning 404 on clean `/places/{slug}` slugs), `/badge` had no index/lookup door, and `/press` and `/reports` were missing from the global footer while report Dataset JSON-LD lacked `application/json` and `text/html` distributions.
- Real cause: `app/badge/[id]/page.js` bypassed `placeIdForSegment()` and no lookup route existed to bridge venue owners from `/press` to their badge without manual hunting; E-E-A-T Organization policy properties (`publishingPrinciples`, `correctionsPolicy`, `ethicsPolicy`, `contactPoint`, `knowsAbout`) and report `data.json` endpoints had not been wired alongside `data.csv`.
- Rule or check that prevents it: locked by `scripts/test-trust-authority.mjs` (tested in both default and `NODE_ENV=production`, red-proved across E-E-A-T schema, degraded 503 JSON responses, and rendered `EditorialTrustBlock`).
- Status: NEW

### 2026-12-10 · claude.exe · home speed wave 2 (/start HTML/images/a11y + /?app=1 rail images)
- What happened: `/` (`/start` rewrite) shipped 247 KB HTML (20 multi-slide raw 1280px photos in `sell.christmas`, 16 KB inline CSS, 87 duplicated SVGs) and 3 mobile accessibility failures (`FooterVeil` `aria-hidden="true"` without `inert`, `.it-turgent` 4.20:1 contrast, `TipCard` conflicting `aria-label`), while `/?app=1` downloaded ~3.9 MB of raw unoptimized 150–371 KB `.jpg` photos via `ChristmasIntentRails` and eager below-fold `SeasonalMoviesRail` cards.
- Real cause: `InsiderTipsClient` inlined its CSS and raw icon paths while `sellModel` forwarded full multi-photo Christmas browse objects across RSC; `FooterVeil` visually veiled links with `aria-hidden` without `inert`; `ChristmasIntentRails` passed raw static `/place-photos/*.jpg` URLs directly to `RailCard` instead of `/_next/image` with raw fallback; and `SeasonalMoviesRail` eagerly loaded 3 below-fold movie posters.
- Rule or check that prevents it: locked by `scripts/test-home-speed-wave2.mjs` (executed with `flushSync` under both default node and `NODE_ENV=production`).
- Status: NEW

### 2026-12-10 · claude.exe · perf-core SDK defer & Sentry treeshake
- What happened: `@sentry/nextjs` loaded a 584.5 KB raw (182.2 KB gz) Replay+Tracing+Feedback async chunk via an early `requestIdleCallback(..., { timeout: 4000 })` during initial mobile paint, while `GoogleTags` (`gtag/js`) and `MetaPixel` (`fbevents.js`) fired via `strategy="lazyOnload"` inside Lighthouse's measurement window, causing ~860ms TBT, 9.2–13.3s TTI, and Best Practices 73–77 (Meta `fr` third-party cookie + Meta CAPI AWS ECS CSP report-only console error).
- Real cause: dynamic `import("@sentry/nextjs")` inside `Promise.all` preserved barrel re-exports (`@sentry/replay`, `@sentry/replay-canvas`, `@sentry/feedback`) even with `replaysSessionSampleRate: 0`, and `lazyOnload` fires right after `window.load` inside Lighthouse's post-load quiet window rather than waiting for user interaction or a post-TTI fallback.
- Rule or check that prevents it: locked by `scripts/test-perf-sdk-defer.mjs` (red-proved, executed under both dev and `NODE_ENV=production` via `flushSync`) plus browser-only Replay/Feedback webpack aliases and full `webpack.treeshake` flags in `next.config.js`.

### 2026-12-10 · claude.exe (Wayfind lane) · #3424 book a table in the chat
- What happened: the booking page finder accepted OpenTable pages and then dropped every one, so the biggest booking site could never produce a booking route; and #3424 went UPDATED four times in a row because main moved faster than one `guards` run.
- Real cause: the finder had no route for an OpenTable page without a numeric id (now a link only card through `/api/reserve/go`, read with `cacheOnly`). The merge race: auto-merge cannot be turned on (no branch protection, "unstable status"), so the merge train never queues a pull request and each agent races main by hand.
- Rule or check that prevents it: `test-booking-page-finder` now locks the OpenTable route and that a redirect never buys a lookup. The merge race needs the train to accept a queue signal that does not depend on GitHub auto-merge (a label, say).
- Status: NEW

### 2026-12-10 · claude.exe · guide pages speed, responsive images, CLS & map deferral
- What happened: live mobile Lighthouse on guide pages showed 1,288 KiB wasted raw `.jpg` images and 0.09 CLS on `/guides/florida-christmas-boat-parades-2026` (-> `/christmas-in-florida/boat-parades`), 48/100 (TBT 2,510 ms) on `/guides/florida-fall-festivals-2026`, and 858 KB HTML on `/guides/anna-maria-island-day-trip` with ~454 KB from 3x duplicated inline `WF_PLACE_CARD_CSS` (HTML + RSC).
- Real cause: `GuidePhoto` rendered raw `src` with no `/_next/image` `srcSet` (while 4 guards compile it in `vm.runInNewContext` with `scripts/`-relative `require` and assert raw `src`), `ChristmasTicketCard` mounted all horizontal slides at once, `StatewideHolidayHeader`'s mobile `minmax(0,1fr) auto` hero grid shifted horizontally and vertically by 0.09 CLS when `SantaDock` added `html.wf-santa-docked` (`display:none` on `[data-santa-ask]`), `GuideMapExplorer` loaded Apple MapKit eagerly below the fold, and `GuideStays` + `EventWhere` duplicated the ~70 KB `WF_PLACE_CARD_CSS` already rendered by the guide shell.
- Rule or check that prevents it: locked by `scripts/test-guides-speed-cls.mjs` (responsive `/_next/image` & Unsplash `srcSet` with raw `onError` recovery, hero `<link rel="preload">` + Unsplash `preconnect`, lazy multi-slide mounting, zero-CLS mobile `auto minmax(0,1fr)` holiday hero row, single post-hero `WF_PLACE_CARD_CSS`, `IntersectionObserver`-deferred `CreatorAppleMap`, and offscreen `content-visibility: auto`).

### 2026-12-10 · claude.exe · Grand Openings poster
- What happened: a new home poster plus two new page routes tripped eleven separate registries (font scope, share classification, photo surfaces, monitored poster ids, band order pins, guard registry) one at a time, because the runner stops at the first red.
- Real cause: there is no single "I added a poster / a page" checklist; each registry is discovered only by its own guard failing.
- Rule or check that prevents it: when adding a poster or a public page, run the remaining guards with a keep-going loop (collect every failure in one pass) before the first push, instead of fix one, rerun all. Also: `next dev` on the home page needs more than 5 GB here and is killed, so verify the home drop on the Vercel preview, not locally.
- Status: NEW

### 2026-12-10 · claude.exe · site audit (speed, bugs, SEO) + restaurant editorial
- What happened: three lanes worked on photo weight the same morning. My #3434 wrapped `GuidePhoto` in a new `LightPhoto` for Christmas card photos; while it waited to merge, #3430 changed `GuidePhoto` itself to emit a `/_next/image` srcSet, which covered the same photos and conflicted on `ChristmasTicketCard.js`. #3434 was closed unmerged. Separately, Book a table read "Italian in Sarasota tonight around 7 for two" as a restaurant NAME with no place, so it listed every "Italian" name statewide (fixed in #3428).
- Real cause: preflight checks overlap by file, and the two PRs touched different files for the same goal (card photo bytes). On Book a table, `lib/reserveConcierge.js` sent a cuisine plus a city straight to the name search with no location.
- Rule or check that prevents it: before a speed or photo change, also search open PRs and the last day of main for the GOAL (`git log origin/main --since=1.day -i --grep=image`, open PR titles), not only the files. Book a table is locked by `scripts/test-reserve-area.mjs` (cuisine plus covered city goes to a nearby cuisine search; cuisine alone asks for a city). Hand checked editorial goes in as a data migration with a `verifyAtlasEditorial` test (`scripts/test-restaurant-editorial-dec10.mjs`); note that the atlas refresh can rewrite verified rows older than 21 days.
- Status: NEW

### 2026-12-10 · claude.exe · Book a table out of the top, booking lists only offer what can be booked
- What happened: a "Book a table" button was put in the top nav, above the home feed and in the menu without the owner approving that placement, and its helper answered "I can't book X, here are similar places" with three places it could not book either, each giving the same answer when tapped.
- Real cause: `findTables` only kept bookable places first in recommendation mode; every other caller ("similar places" under an unbookable restaurant, the table list in chat) was filled up with path "none" rows. And a new entry point shipped on "turn it on for visitors" without the owner seeing where it would sit.
- Rule or check that prevents it: outside recommendation mode `findTables` returns bookable paths only (`scripts/test-reserve-v2.mjs`, red-proved); `scripts/test-booking-visibility.mjs` fails if a standalone Book a table entry returns to the home page or menu. Booking is reached from Santa's chat and from the Reserve button on a place with a real route. A new button on the home page needs the owner to see its placement first.
- Status: NEW

### 2026-12-10 · claude.exe · Christmas hub photos: our own photos given as full addresses skipped the resizer
- What happened: after #3442 shipped (weekend tiles and plan thumbnails through `/_next/image`), Lighthouse mobile on the live deploy still listed the same 276 KB, 1280px place photo on `/christmas-in-florida`.
- Real cause: vault photos reach the hub as absolute `https://www.gowayfind.com/place-photos/...` URLs (`christmasVaultPhoto` in `lib/christmasTickets.js`). Every local-photo optimizer (`lib/startImageUrl.js`, `lib/guideImageUrl.js`, `GuidePhoto`) only matches paths that start with `/`, so our own files went out raw. A unit test fed a relative path and passed.
- Rule or check that prevents it: `sameOriginPhotoPath` in `lib/startImageUrl.js` turns our own https origin back into the local path (raster only, look-alike hosts and `//` refused); `optimizeLocalPhotoSrc`, the hub's top picks and the ticket cards use it; `scripts/test-christmas-small-photos.mjs` feeds the absolute form to all four surfaces (red-proved on each). Measure the live page again after an image fix: a test with the wrong input shape proves nothing.
- Still open: `GuidePhoto` and `lib/guideImageUrl.js` (guides agent's area) have the same gap for any other caller that passes an absolute own-origin URL.

### 2026-12-10 · claude.exe · Florida Experiences Editorial Index (/why-locals-go)
- What happened: the owner's editorial index arrived in eight phases with researcher claims that disagreed with venue sites (closures, moved addresses, wrong founding years, a beef roulade that is beet), and a shared client card component first imported the lib that carries the 646 KB venue JSON, which would have shipped it to every phone.
- Real cause: third party guide text is a claim, not a fact; and a component used by both a server page and a client filter grid is bundled for the browser, so anything it imports goes to the browser too.
- Rule or check that prevents it: `scripts/test-editorial-index.mjs` locks the publish gates (open status, address and hours confirmed on the venue's own site; photo cards need a credited rights-cleared photo), the MICHELIN badge rule (tier read on the venue's own MICHELIN page), held booking facts, sponsored listings never counting, no dashes in public copy, robots.txt manners of the nightly re-check, and that client components never import `lib/editorialIndex.js`.
- Status: NEW

### 2026-12-10 · claude.exe · revenue-telemetry-visitors
- What happened: `taps per 100 visitors` went blank when the PostHog connector token broke, and verified hotel/Viator-search/CityPASS/Vrbo/Ticketmaster partner handoffs dropped event dates, surfaces, page context, or per-click attribution tokens.
- Real cause: standalone SSR routes never emitted a first-party `page_view` row into `public.events`, Command Center did not compute `taps_per_100_visitors` from `wf_partner_clicks_audit` + first-party `active_devices`, and several `/api/*/go` branches skipped click-token persistence or date/surface forwarding.
- Rule or check that prevents it: locked by `scripts/test-revenue-visitor-telemetry.mjs` (first-party visit beacon bot/private/firewall/rate-limit gates, Command Center `taps_per_100_visitors` math & zero-denominator handling, hotel date prefill + surface sync, Viator search attribution, CJ CityPASS/Vrbo click tokens, and Ticketmaster same-host Referer page attribution).
- Status: NEW

### 2026-12-10 · claude.exe · guide pages Wave 2D LCP delay, BrandMark preload & Fall Festivals ISR
- What happened: live mobile Lighthouse on `/guides/florida-fall-festivals-2026` showed `private, no-cache, no-store` (`1,238ms` server render, `resourceLoadDelay: 1,243ms`, LCP `4.3s`, score `79`), 14/17 daily CWV guide slugs hit cold `1.1–4.4s` ISR `REVALIDATED` renders, `BrandMark` triggered React 19 `<head>` image preload ahead of the hero LCP (`10.5 KB` `400w` for `145px`), and `heroSizes` selected oversized `750w` (`71–84 KB`) instead of `640w` on `412px` mobile.
- Real cause: `app/guides/florida-fall-festivals-2026/page.js` lacked `export const revalidate` and called `guidePlaceFigureImage` + `withAttributableSpotPhotos` without `unstable_cache` (so `lib/googlePhotoStore.js`'s internal `cache: "no-store"` opted the route out of ISR, and `app/guides/[slug]/page.js:767` also called `withAttributableSpotPhotos` uncached with `revalidate = 900`); `EditorialStandard` `BrandMark` used lowercase `fetchpriority="low"`, which React 19 ignores when deciding whether to hoist `<link rel="preload" as="image">`; and `calc(100vw - 40px)` at `412px * 1.75 DPR = 651px > 640px` forced `750w`.
- Rule or check that prevents it: locked by `scripts/test-guides-lcp-wave2.mjs` (`BrandMark` `<picture>` with `256w/384w`, `GUIDE_HERO_SIZES` mobile `365px` cap + `q=55`, own-origin absolute raster normalization in `GuidePhoto` + `lib/guideImageUrl.js`, early Unsplash preconnect, `revalidate = 3600` + `unstable_cache` on fall-festivals and `[slug]` map spots, and offscreen `content-visibility: auto`).
- Status: NEW

### 2026-12-10 · claude.exe · seo/bench-ctr-rank-lift (NYE & city/category/place SEO rank lift)
- What happened: cloning `wayfind-akey/node_modules` into a fresh worktree lacked `devDependencies` (`typescript`, `jsdom`), causing `jsxLoad.mjs` guards to fail until `npm ci`; and importing `lib/evergreenCities.js` from new code or guards violates the hardcoded zero-spend importer allowlist (`check-evergreen-landing-zero-spend.mjs`).
- Real cause: `wayfind-akey/node_modules` only caches production installs, and `lib/evergreenCities.js` enforces an explicit static importer list across `app/`, `lib/`, and `scripts/` while `test-jsonld-check.mjs` enforces an exact 2-script JSON-LD block count on NYE region pages.
- Rule or check that prevents it: run `npm ci --prefer-offline --no-audit --no-fund` in fresh worktrees when `jsxLoad` devDependencies are missing, route published city checks through `lib/landing.js` (`landingPair`) instead of importing `lib/evergreenCities.js`, and lock all NYE/landing/category/culture/compare/place/sitemap SEO invariants with `scripts/test-seo-rank-lift.mjs` (red-proved, verified under `NODE_ENV=production`).
- Status: NEW

### 2026-12-10 · claude.exe · Wave 2C venue badge & event organizer trust flywheel
- What happened: indexed Florida event pages lacked an organizer submission/verification door pointing to `/press#submit-event`, eligible place pages carried only a single understated `<p>` badge link below the fold, and `/press` + `/reports` lacked `#submit-event` anchor, verified methodology/last-updated transparency strip, and `SpeakableSpecification` structured data.
- Real cause: `/press` organizer submission existed without inbound links from the 600+ event detail pages that local organizers actually find in Google search, and `SpeakableSpecification` selectors need live DOM parity verification so CSS selectors never drift from rendered IDs.
- Rule or check that prevents it: locked by `scripts/test-trust-flywheel-wave2.mjs` (67 assertions in dev + `NODE_ENV=production`, red-proved across 3 mutations, asserting real SSR DOM parity for `#submit-event`, `#media-desk`, transparency badges, degraded safety, and every `SpeakableSpecification` selector).
- Status: NEW

### 2026-12-10 · claude.exe · wave2 partner tap conversion & Command Center visibility
- What happened: 90 of 107 guides outside Manatee-Sarasota rendered zero Stay22 hotel stay boxes (72 with zero monetized CTA at all), `rel="noreferrer"` partner anchors on `PlacePageBookLink`, `TicketButton`, and `BookItLink` stripped `Referer` without passing `page`, and Command Center UI did not yet display `taps_per_100_visitors` or bot-filtered `affiliate.clickQuality`.
- Real cause: `GuideStays` returned `null` for every guide outside the 17 Manatee-Sarasota `GUIDE_STAYS` verified-property list instead of falling back to a server-routed Stay22 area box (`StayNearbyBox`), `placePageBookHref`/`TicketButton`/`BookItLink` omitted explicit `page` params, and `OverviewSection`/`PlacesSection` had not yet wired tiles for `taps_per_100_visitors` and `affiliate.clickQuality`.
- Rule or check that prevents it: locked by `scripts/test-partner-conversion-wave2.mjs` (67 destination Florida guide Stay22 boxes + live `/api/hotels/go` Roam check + undated `StayNearbyBox` copy honesty, explicit `page` param across noreferrer partner anchors, and Command Center UI + Owner Briefing `taps_per_100_visitors` wiring, red-proved across 3 mutations).
- Status: NEW

### 2026-12-10 · claude.exe · seo/wave2-ctr-internal-graph (de-orphan /why-locals-go & remaining hub CTR/schema)
- What happened: the newly launched `/why-locals-go` editorial index shipped with 0 inbound links from any other hub page plus 176–186c truncated descriptions and 63–72c `<title>` tags on two published guides; `/trending/[city]` shipped em dashes and a 63c Fort Lauderdale title while `/creators` (83c) and `/buzzing` (96c) had short meta descriptions; and `/places`, `/plan-my-day`, `/itineraries`, `/florida/weekend`, `/florida-events`, `/events`, `/trending`, and `/creators` lacked `BreadcrumbList` / `CollectionPage` JSON-LD or tight cross-hub links.
- Real cause: new editorial/directory hubs were wired into `app/sitemap.js` in isolation without a cross-hub link graph audit, and `MARKET_CITIES` (such as `fort-lauderdale`) vs published `LANDING_CITIES` (`bradenton`) needed explicit gating so cross-links never target unpublished city URLs.
- Rule or check that prevents it: locked by `scripts/test-seo-wave2-graph.mjs` (71 assertions across dev + `NODE_ENV=production`, red-proved across 3 mutations, asserting >=12 inbound hub files linking `/why-locals-go`, <=60c/125–155c zero-dash SERP metadata, valid `BreadcrumbList`/`CollectionPage` JSON-LD, and negative control against unpublished `/things-to-do/fort-lauderdale`).
- Status: NEW

### 2026-12-10 · claude.exe · Vercel ISR `/index` pathname mismatch (`React Error #418` on `/?app=1`) and static home bundle leaks
- What happened: live `https://www.gowayfind.com/?app=1` threw uncaught `Minified React error #418` on every visit (Best Practices 69, waking Sentry `96.8 KB`), while local `next dev` and `next build` showed 0 errors. Meanwhile `/` initial JS had thin headroom because `lib/placeDedupe.js -> lib/trips.js` and `lib/native.js` pulled `tripStoreMerge` and `@capacitor/core` into the eager graph, and below-fold rails (`HomeAffiliateActivityRail`, homepage `ThemeParkRail`) eagerly loaded offscreen images.
- Real cause: Vercel ISR revalidates `force-static` `app/page.js` with internal canonical path `["", "index"]` (`usePathname() === "/index"`), whereas local `next build` emits `["", ""]` (`"/"`). `SiteFeedbackEntry` only excluded `"/"` and `"/start"`, so Vercel SSR emitted a `next/dynamic` CSR-bailout `<template>` while the browser hydrated at `"/"` and rendered `null`.
- Rule or check that prevents it: `SiteFeedbackEntry` gates its `ssr:false` child on mount and excludes `"/index"` alongside `"/"` and `"/start"` (`shouldMountSiteFeedback`), `haversineKm` lives in zero-dep `lib/geoMath.js`, `isNative()` lives in zero-dep `lib/nativeDetect.js`, and below-fold homepage rails (`HomeAffiliateActivityRail`, `ThemeParkRail` when `stagedCards=true`) load images lazily. Locked and red-proved (SSR `"/index"` -> `hydrateRoot("/")` + closure walker + real component image checks) by `scripts/test-home-app-wave2.mjs`.
- Status: NEW

### 2026-12-10 · claude.exe · Route JS bundle leaks through shared server/client islands and constants
- What happened: `/christmas-in-florida` shipped `409.1 KiB gz` initial JS (above its `400 KiB` target), `/florida-events/[slug]` shipped `432.9 KiB gz`, `/guides/[slug]` shipped `432.1 KiB gz`, and `/` sat at `2.7 KiB` headroom under its `545 KiB` cap.
- Real cause: `SeasonalEditorialPage` imported `EventWhere` just to render a static region heading (dragging ~165 KiB gz of place-card/map client code into seasonal hubs even when `seoOnly` was set); `EventSignIn` and `EventLogVisit` statically imported `lib/supabase.js` (`~53 KiB gz` of GoTrueClient); root-layout components imported `isNative()` from `lib/native.js` (pulling `@capacitor/core` and native bridge code into `/layout` on every route); `WayfindPlannerLoader` eagerly imported `plannerProactive.js` (`landingCities.js`) used only after a 3.2s timer; and leaf components (`GuidePickOffer`, `GuidePickDecision`, `CreatorAppleMap`, `IntentPartnerPick`, `EventPlaceRail`, `RemindMe`) statically imported giant multi-purpose lib modules (`guidePickOffers`, `intentPartnerPicks`, `appleMapsRuntime`/`appleParking`, `coupons`/`clippOffers`, `RailCard`, `eventReminder`) for one constant or deferred helper.
- Rule or check that prevents it: `scripts/test-route-js-budget-wave2.mjs` (red-proved across 3 real disk mutations, dev + `NODE_ENV=production`) walks the recursive static import graph for each boundary, verifies SSR/JSDOM behavior with `flushSync`, and locks every split (`SeasonalEditorialPage`, `lazySupabase`, `isNativeQuick`, `appleMapsLoader`, `guidePickOfferCta`, `guideInlineBookConfig`, `eventReminderCore`, `RailControls`, and `GuideMapExplorer`'s dynamic `CreatorAppleMap` boundary while keeping `RailCard` synchronous because `scripts/lib/jsxLoad.mjs` stubs `next/dynamic` to `null` for SSR/JSDOM guards like `check-universal-holiday-guide.mjs`).
- Status: NEW

### 2026-12-11 · claude (Claude Duet thread) · A partner ID on the link never proved commission
- What happened: Gabe asked to make sure the partner ID actually tracks commission. Link tests only proved the tag is on the URL. Provider-side evidence: Viator credited Wayfind (3 sales Oct 28, a Nov 14 booking carrying a Wayfind campaign). Travelpayouts (Tiqets 466, Klook 374, Go City 23 durable clicks since Sep 23) reported 0 bookings, and nothing checked whether Travelpayouts even counted those clicks. CJ and Impact cannot be read until their account keys are in Vercel.
- Real cause: the daily job read only booking actions, so "0 bookings" could not tell "no sales" apart from "clicks never credited to Wayfind".
- Rule or check that prevents it: `travelpayouts-attribution` now compares Wayfind's own clicks per campaign (last 30 days) with Travelpayouts' own `redirects_count` and leads its pulse note with `clicks wf/tp ...`, flagging a campaign `UNTRACKED` when Wayfind sent 20+ clicks the provider never counted. Locked by `scripts/test-travelpayouts-attribution.mjs`.
- Status: NEW

### 2026-12-11 · claude.exe · claude/event-nearby-ticket-picks (event pages had nothing to book)
- What happened: free Google visits land mostly on single event and parade pages, but in the seven days to Dec 9 only 2 of 78 counted partner taps came from event pages while the Christmas ticket rows drew 42. A free parade page had no partner pick at all, except a light tour box that only four cities could ever show.
- Real cause: the partner ticket rows lived only on `/christmas-in-florida`; the event page template never read them, so every event page outside St. Augustine, St. Petersburg, Tampa and Key West showed nothing to book.
- Rule or check that prevents it: every event template loads "Things to book nearby" from the SAME rows (`lib/eventNearbyPicks.js`: approved partner `/go` routes only, by distance, dated within the event's nights plus a week, real photo, a free event says it is free and the picks are separate), drawn with the Christmas page's one `TicketCard`. Locked and red-proved by `scripts/test-event-nearby-picks.mjs`.
- Status: NEW

### 2026-12-11 · claude (Claude Duet thread) · A header comment blinded the import guard on the weekend page
- What happened: Gabe asked for a "This weekend in Florida" page and a big "Plan this with friends" button on the top pages. The weekend page already existed (`/florida/this-weekend`, Dec 4, Thursday refresh), so it was improved rather than duplicated: it, home, `/christmas-in-florida` and both event page templates now carry one server-rendered `PlanWithFriends` link into the existing Group Vote flow (no rebuild, off when Group Vote is off). Adding the first `{/* */}` JSX comment to `app/florida/this-weekend/page.js` made `check-lib-call-imports` report `shortDay` and `nyeRegionCrossLinkFor` as un-imported.
- Real cause: the file's header comment says `/api/*/go`. The guard strips `/* ... */` blocks with a regex before reading imports, so that `/*` opened a "comment" that ran to the next `*/`. Before this change there was none, so the guard silently stripped the whole rest of the file and checked nothing there; the new JSX comment closed it after the imports and exposed the blind spot.
- Rule or check that prevents it: the new button is locked by `scripts/test-plan-with-friends.mjs` (switch off gives no link, venue id vs name vs plain picker, label, Wayfind-only links, every top page mounts it; red-proved by `--mutant-ignore-switch`). The comment parsing in `check-lib-call-imports` itself is not fixed yet.
- Status: NEW (future: make `check-lib-call-imports` strip comments with a tokenizer, not a regex, so a path like `/api/*/go` in a line comment cannot hide a file)

### 2026-12-11 · claude.exe · weekend picks sign-up placement
- What happened: asked for "sharper titles and a weekend picks sign-up"; both already existed (dated, Free titles from the SEO routine since Nov 20; the weekly sign-up at the very foot of event pages, none on finished event pages).
- Real cause: placement, not absence; and the site-wide click rate is diluted by chain-store place pages (about a quarter of impressions, about 0 clicks), which made titles look worse than they are.
- Rule or check that prevents it: grep for the existing feature and read Search Console by page type before building; judge title work on event and hub pages only. Placement locked in `scripts/test-newsletter.mjs`.

### 2026-12-11 · claude.exe · claude/group-vote-from-tapped-place (Group Vote forgot the card you tapped)
- What happened: Gabe shared a card as a Group Vote and it opened "Where should your group go?", asking him to search again for the place he had just tapped. The Nov 27 fix only covered place cards that passed `kind` or `groupSearch`.
- Real cause: event cards and several content cards never put their place, venue, day or spot into the share payload (`actionItem` had only id/type/title), and the picker only auto-started on an exact, unique name. A new card surface silently fell back to the blank picker.
- Rule or check that prevents it: event cards spread `eventActionFields(event)` into their `actionItem`; `groupSubjectId` accepts a card's own inventory id; every content share is one subject; the link carries when/ev/near/city through sign-in. `scripts/test-group-vote-from-card.mjs` locks every known event card surface and the picker's matching, red-proved. Also found: Santa's Group Vote shortlist passed `{ fetchImpl }` as the paid-AI lane, so `paidAnthropicRequest` refused every call (`invalid_lane`); a second argument to that function is a ledger lane, never a test hook.
- Status: NEW

### 2026-12-11 · claude.exe · claude/event-nearby-picks-isr-safe (500s on event pages after #3463)
- What happened: #3463 went live at about 23:44 UTC and every uncached `/florida-events/<slug>` page answered 500 ("Page changed from static to dynamic at runtime"). Production was rolled back to afa7e48a within minutes.
- Real cause: the page is ISR (revalidate 3600). The new nearby picks read the partner deals with `readChristmasTicketDeals()`'s default `supabaseLive` client and the listings through `christmasBrowseCached` (a no-store hospitality read). Next.js throws on a no-store fetch inside an ISR render, past every try/catch. The pure tests stubbed every read, so nothing ran the real clients.
- Rule or check that prevents it: a reader called from an ISR page uses the cached `supabase` client or a `next: { revalidate }` fetch, never `supabaseLive`. `scripts/test-event-nearby-isr-safe.mjs` CALLS the real default readers with a recording fetch and fails on any no-store request (negative control: the live client is caught). Red-proved.
- Status: NEW

### 2026-12-11 · claude.exe · Grand Openings cards said "Tour"
- What happened: live, every Grand Openings card read "Tour · Restaurant" and the corner badge cut rough dates ("By spring ...").
- Real cause: the card was saved as type "experience", and RailCard prints "Tour" in front of any experience card's label; the badge has room for about ten characters and got the full wording. Neither showed in the guards, and the home page could not be opened locally.
- Rule or check that prevents it: test-grand-openings now asserts the saved type is "guide" and that every badge text fits in ten characters. For a new card surface, render it with scripts/lib/jsxLoad.mjs and read the text before the first push.

### 2026-12-12 · claude (Claude Duet thread) · claude/exact-ticketmaster-sports-bowls (why Wayfind isn't selling)
- What happened: Gabe asked why almost nothing sells and why a known Enchant purchase showed no credit. Partner dashboards (CJ, Impact, Viator) show tracking reaches them; the Enchant sale went through Enchant's own site, which has no partner program. PostHog `commerce_cta_clicked` Nov 12 to Dec 11: 198 of about 480 real ticket taps were `provider: organizer`, which can never earn.
- Real cause: event pages whose ticket field is a team, bowl or venue page (Jaguars schedule page, every Florida bowl's own "tickets" page, Kia Center, Mahaffey, Florida Theatre) sent the buy button there although Ticketmaster sells the exact game or show. `christmasTicketmaster.js` only covered Christmas shows.
- Rule or check that prevents it: `lib/eventTicketmasterExact.js` (exact date, time and venue match, never parking, club or VIP add-ons) is read by `eventDetailTicketAction` and the JSON-LD ticket check. Locked by `scripts/test-event-ticketmaster-exact.mjs`. Also checked and NOT done: swapping Undercover Tourist park tickets to Viator; the Viator Busch Gardens product is rated 2.6 with gate rejection reviews, US residents only, no refunds.
- Status: NEW

### 2026-12-12 · claude.exe · claude/event-nearby-picks-dates (pick said "next Dec 11" on a Dec 12 parade)
- What happened: the ZooTampa pick on the Brooksville parade page (Dec 12) read "Select dates · next Dec 11", rendered on the evening of Dec 11. Kris Kringle Village (Bonita Springs) showed no picks: checked, no approved partner offer exists within 45 mi (all Southwest Florida Christmas rows link to organizers), so nothing was wrong there.
- Real cause: the pick reused the Christmas page's date line, whose "next" night counts from today. On an event page the reader cares about the event's own night, and an ISR copy can outlive the night it named.
- Rule or check that prevents it: lib/eventNearbyPicks.js counts the "next" night from the event's first night (never before today); test-event-nearby-picks asserts it with a today-based control. Red-proved.

### 2026-12-11 · claude.exe · Santa chat follow ups and dark map (claude/santa-follow-ups-dark-map)
- What happened: Gabe asked for Santa to keep the chat going after an answer ("ask if the user wants more or change the vibe") and for a more premium chat map. The planner had no way to give "more": the same ask returned the same three picks.
- Real cause: the chat never told the server which picks were already on screen, so "more" could only repeat. A test in another file (test-santa-smart-picks) pins the END of the rankRecommendations call, so a new option appended last turned it red.
- Rule or check that prevents it: the chat sends `shown` ids and the ranker leaves them out only when `asksForMore` reads the message as a more ask (test-planner-recommend 8d, red proved by removing the filter). Follow up buttons are built on the server by `followUpPrompts`, and every sentence is asserted through `readAsk` to be a picks ask naming the same area. Add new ranker options before `near:`, never after `late:`.

### 2026-12-11 · claude.exe · Group Vote search results as photo cards (claude/group-picker-photo-cards)
- What happened: Gabe asked for the Group Vote search results (plain name rows, one reading "manatee-sarasota") to look like Santa's pick cards.
- Real cause: the picker drew each result as a text button although every result already carried a photo and a score, and it printed the region slug as the city (QuickCard on the same page already hid it).
- Rule or check that prevents it: `pickerCardFacts` is the one place a result's score, facts line and photo are decided; test-group-vote-keep-place calls it (slug hidden, no score means no badge, a tour borrows no place photo) and asserts every result is drawn as a `PickerCard`. Red proved by printing the raw city.
- Status: NEW

### 2026-12-12 · claude.exe · #3487 and #3492 OpenTable links batches 2 and 3 (69 and 48 restaurants)
- What happened: two more rounds of the same work. A merge loop that called `agent-merge` every ten seconds kept cancelling its own checks, because every call that found a newer main updated the branch and restarted them.
- Real cause: `agent-merge` updates the branch when main has moved, so calling it while checks are still running throws the running checks away.
- Rule or check that prevents it: wait for the `guards` run on the current head to finish, then call `agent-merge` once. On an OpenTable page, `acceptsReservations` is a web address when the place is bookable and false when it is only listed; the id's own profile page names the listing in its canonical link (it does not redirect), so compare that.
- Status: NEW

### 2026-12-11 · claude.exe · #3480 OpenTable links batch 1 (92 restaurants)
- What happened: Wayfind listed thousands of sit down restaurants and had a real booking link for four. Research by search alone produced 123 "found" links, all matched by web address only; checking each page showed 29 of the first 121 were wrong, not bookable, or a different location.
- Real cause: nothing ever collected OpenTable restaurant ids, and a name and city in a web address looked like proof. It is not: the page itself has to say it takes reservations, sit at the same spot as our place, and its id has to lead back to it.
- Rule or check that prevents it: a link row is written only after those three checks (stated in the migration header); `scripts/test-opentable-links-dec11.mjs` locks the batch's shape. OpenTable's robots file bars bots and it cut the owner's browser off after about 250 page reads in a short time, so page checks need the owner's yes, small batches and long gaps, and stop at the first refusal.
- Status: NEW

### 2026-12-11 · codex · codex/dec11-search-repairs
- What happened: The Bonita Springs Christmas market listing and its separate FAQ repeated superseded opening hours.
- Real cause: The original city schedule outlived the organizer update. The event is in the Christmas research feed, outside the primary events table.
- Rule or check that prevents it: Verify the organizer schedule in the composed listing and detail, and reconcile dated FAQ answers when schedules change. The Christmas research guard checks both paths.
- Status: NEW

### 2026-12-11 · codex · Tampa Bay countdowns
- What happened: Family daytime festivities were missing from the list.
- Real cause: Powder fireworks and night displays need distinct labels and times.
- Rule or check that prevents it: Check the daytime event in the rendered model without midnight or fireworks flags.
- Status: NEW

### 2026-12-11 · codex · Weekend search and schedule accuracy
- What happened: Dated cards lost confirmed schedules and old FAQ times could survive a newer fact check.
- Real cause: Occurrence dates and stored FAQs have different update cycles.
- Rule or check that prevents it: Prefer a newer timed listing, bound schedule hints by date, and regression test exemptions and daily showtimes.
- Status: NEW

### 2026-12-11 · codex · Weekly search measurement
- What happened: Counting every ledger entry as an order double counted changes.
- Real cause: A booking can generate multiple records and an amendment may have no original date.
- Rule or check that prevents it: Count distinct network and original order references with dates. Report unidentified records, amendments and visitor links separately.
- Status: NEW

### 2026-12-11 · codex (Wayfind lane) · Public event corrections
- What happened: Two pages sent spectators to different Gulfport addresses.
- Real cause: The boat launch and the public viewing point were treated as the same place.
- Rule or check that prevents it: Check both links against the public viewing location and preserve separate events if their dates disagree.
- Status: NEW

### 2026-12-11 · codex (Wayfind lane) · Offer visibility and Group Vote
- What happened: A visit does not tell us whether a ticket button appeared on screen. Background refreshes can also look like invite openings.
- Real cause: Loading data and seeing a choice are separate steps.
- Rule or check that prevents it: Count each eligible visible link once. Count only the initial invite request and accepted state changes. Keep private links and personal details out of these counters. Test blocked storage and opt outs.
- Status: NEW

### 2026-12-12 · codex · Search release
- What happened: The time display regression check caught a change to the all-day fallback in the weekend branch.
- Real cause: Extra schedule hints ran before the explicit all-day flag.
- Rule or check that prevents it: Resolve the original time and all-day facts first. Only supplement missing times. Preserve the October 19 list-card check.

### 2026-12-12 · claude.exe · Group Vote search results in Santa's swipe deck (claude/group-picker-deck)
- What happened: Gabe asked for the Group Vote search results to "look like the style" of Santa's chat cards. #3482 shipped a grid of small photo cards; he sent a picture of the chat deck and said "it should look like this".
- Real cause: "the style" was read as "photo and score on a card" and a new card was drawn for it, when the thing he pointed at was the deck itself (stacked, swipe, the full Wayfind Score badge). A second look alike card is how two surfaces drift apart.
- Rule or check that prevents it: when the owner points at an existing component, reuse that component. The picker now draws `RecDeck` from PlannerRecs with `onPick` (one "Pick this spot" button per card, no links away); test-group-vote-keep-place renders it and asserts the deck, the button and the chat deck control, and that a distance shows only from a device fix. Red proved three ways.
- Status: NEW

### 2026-12-12 · codex (Wayfind lane) · Delayed detail photos
- What happened: A photo miss moved the place name up by as much as 419px. A late attribution added another 19–20px. Wide photos lost their edges.
- Real cause: The layout chose its height again when the request settled and the default frame cropped the actual photo.
- Rule or check that prevents it: Choose the frame on entry, reserve the credit under the title and render one uncropped image with a decorative fill. Run all of detail-layout.spec.js with delayed success, miss, error and gallery navigation.
- Status: NEW

### 2026-12-12 · codex · Place detail photo credits
- What happened: Credits competed with place names. The first fix moved them below the name but inherited the larger booking disclosure type.
- Real cause: Each layout sized the credit independently of the Holidays at UTC gallery.
- Rule or check that prevents it: Follow AGENTS.md §15. Check the compact font against the gallery, wrap below the full name, and verify the source link opens independently of the viewer.
- Status: NEW

### 2026-12-12 · claude.exe (Wayfind lane) · Group Vote start page layout and load
- What happened: Owner saw the Group Vote start page bleed off the right of the screen on desktop, the stacked deck off centre, tucked cards missing on a phone, a spots rail that would not slide, a giant orange "Text the group" blob on the ready screen, and a slow first load.
- Real cause: `.gq` was a grid with one automatic column, so the horizontal rail of fixed width cards made the column as wide as all its cards; every section inherited that width. The text icon was an svg with no size, so it filled its button. The page also waited for the AI call before showing the pick.
- Rule or check that prevents it: A grid column that holds a horizontal scroller is `minmax(0,1fr)`. An inline svg carries its own width and height. Show own data first and let the AI answer arrive after. `scripts/test-group-vote-deck-fit.mjs` renders the real components in a browser at seven widths and is red proved; a hand built copy of the markup did not reproduce the bug, so layout checks use the component's own output.
- Status: NEW

### 2026-12-12 · gemini-carbon · feat/bm3-taps outbound attribution
- What happened: Card-body taps on ViatorRail and ThanksgivingDetail bypassed `/api/commerce/go`, seasonal rail CTAs ran async `import("../../lib/commerce.js")` after navigation started, and a new React render guard initially used `React.act()` which crashed under Vercel's `NODE_ENV=production`.
- Real cause: Passing raw/external `href` to `RailCard` let body clicks open partner URLs directly, dynamic `import()` inside `onClick` raced navigation, and static `import "react"` evaluated before `process.env.NODE_ENV = "test"`.
- Rule or check that prevents it: Delegate tracked card-body taps through `onOpen` to the inner `/api/commerce/go` anchor, use synchronous `RailCard` `cta.commerce`, use `flushSync` instead of `React.act()` in render guards, and test guards under `NODE_ENV=production`; locked by `scripts/test-bm3-taps.mjs`.
- Status: NEW

### 2026-12-12 · claude.exe (Wayfind lane) · Group Vote "Look closer"
- What happened: Owner asked that voters can read about a choice without leaving the vote page, with a way back to voting, and more room used on desktop.
- Real cause: A tap on a vote card opened the place page, so a voter left the ballot and lost their place.
- Rule or check that prevents it: On the ballot a card tap opens the Look closer area on the same page; the full place page opens only from its own link, in a new tab. Detail rows come only from the vote's own place data and a missing fact is left out. Locked by `scripts/test-group-vote-detail.mjs`.

### 2026-12-12 · claude.exe · Group Vote deck went live with no Wayfind Score (claude/group-picker-deck-score)
- What happened: #3491 put the Group Vote search results in Santa's swipe deck. The live check at phone size showed ten cards, ten photos, ten buttons and zero score badges, and no kind or address line.
- Real cause: the site search answers with a rating and a review count, never a finished score; the picker read `wfScore`/`governed_score`, which that answer does not carry, so every result had a null score (true since the picker was written, hidden while results were plain rows). My test page and my test used hand written results that had a score, so both passed.
- Rule or check that prevents it: build the test from the live response shape, not from the shape the code hopes for. `searchRowScore` now works the score out the site's way (lib/wayfindScore + lib/creatorBoost); test-group-vote-keep-place feeds a copy of the live `/api/search` answer through `pickerItemsFromSearch` into the rendered deck and asserts the badges. Red proved by restoring the old mapping.
- Status: NEW

### 2026-12-12 · gemini-carbon · feat/bm3-speed home mobile speed
- What happened: Programmatic `.wf-scrollarea` scroll on `/?app=1` captured at `window` and booted Sentry/GoogleTags/MetaPixel during initial load, `ChristmasSnow` painted 60fps 2x-DPR frames behind opaque `/start`, and deferring Supabase on anonymous home visits could drop an immediate Sign-in click if `getSupabase()` had not settled yet.
- Real cause: Capture-phase `window` scroll listeners matched inner-container scrolls instead of document/window scroll, backdrop canvas ran unconditionally regardless of `[data-insider-preview]` occlusion, and auth handlers checked `if (!supabase) return` synchronously instead of awaiting lazy hydration.
- Rule or check that prevents it: Filter capture-phase scroll listeners to document/window scroll with re-arm + `wheel`, defer and occlude-gate backdrop canvas with mobile 1x DPR/rAF throttle, and await `ensureSupabase()` in interactive auth handlers while immediately hydrating on PKCE/OAuth/session return cues; locked by `scripts/test-bm3-speed.mjs`.
- Status: NEW

### 2026-12-12 · gemini-carbon · fix/bm3-speed-revert-inlinecss live LCP recovery
- What happened: Shipping `experimental.inlineCss: true` in PR #3501 improved FCP (`1.6s->0.9s` on `/`, `1.5s->0.9s` on `/?app=1`) on localhost and live, but regressed live 1.6 Mbps mobile LCP (`1.9s->2.5s` on `/`, `1.7s->4.3s` on `/?app=1`).
- Real cause: Removing the 3-4 tiny external stylesheets exited Chrome's tight-mode resource scheduler 600ms earlier, letting 42 async JS chunks (500+ KiB) flood HTTP/2 at `t=716ms` before body LCP image discovery (`t=902ms`) and starving the LCP image and font on throttled mobile links (invisible on zero-latency localhost).
- Rule or check that prevents it: Always compare repeatable live-origin before->after Lighthouse waterfalls post-deploy rather than trusting localhost alone; keep `experimental.inlineCss` disabled in `next.config.js`, locked by `scripts/test-bm3-speed.mjs`.
- Status: NEW

### 2026-12-12 · gemini-carbon · feat/bm3-seo internal link canonicals and sourced NYE FAQs
- What happened: Hub pages (`/guides`, `SeasonalSearchHub`, `christmasFaq`, `guideContextLinks`, `/florida-events`, field articles) still emitted internal links to 301-redirected slugs, `/valentines-day-in-florida` emitted duplicate `BreadcrumbList` JSON-LD, and initial NYE FAQ answers included broad `hour < 20` family counts, generic empty-state fallbacks, and hardcoded Panhandle Central Time cities instead of computing strictly from verified listings.
- Real cause: Consolidated slugs in `lib/seoRedirects.js` were not passed through `seoRedirectDestination()` at render sites, and FAQ builders used generic fallback strings rather than omitting questions that lacked verified rows.
- Rule or check that prevents it: Resolve internal hub links through `seoRedirectDestination()`, omit any FAQ item lacking verified repo/DB rows (zero fallback prose), and lock canonical link hygiene, SERP title/description budgets, schema parity, and soft-404 auto-noindex in `scripts/test-bm3-seo.mjs`.
- Status: NEW

### 2026-12-12 · claude.exe (Wayfind lane) · Booking robot never started: "Fill it in for me" answered 503 (claude/reserve-wayfind-books)
- What happened: Owner asked why Wayfind has never booked one table. The robot was switched on in production on 2026-11-25 and had zero runs. The first real tap on "Fill it in for me" (Ulele, owner's own Booking Profile) answered 503 "We couldn't check whether booking help started" and saved no run.
- Real cause: `lib/bookingAgent/selectors.js` read its selector map with `readFileSync(new URL("./selectors/opentable.v1.json", import.meta.url))`. Next does not ship that file with the function, so the read threw on production only. Every test read the JSON file directly from disk and never called `loadSelectorMap()`, and the handler logged "request failed" with no reason, so nothing showed why.
- Rule or check that prevents it: code that runs inside a deployed function imports its data files (`import x from "./file.json" with { type: "json" }`), it never reads them with fs. `scripts/test-booking-agent.mjs` now calls `loadSelectorMap()` and fails if the booking agent's request path reads a file (red proved by restoring the old file). The handler logs the failure kind (error code or class, never the message). A feature is not "on" until one real request has gone through it on production.
- Status: NEW

### 2026-12-12 · codex (Wayfind lane) · New Year’s planner
- What happened: The New Year’s page offered Santa. A first tap could also disappear while the seasonal dock was loading.
- Real cause: The hub reused the Christmas open event. A pointer press can remove the deferred event listener before the dock mounts.
- Rule or check that prevents it: Use the persistent planner bridge for the hub and the same December 31 Wayfind context for the dock. Check the first tap before the dock loads, its own chat button, and the Christmas control in addition to test-new-years-parity.
- Status: NEW

### 2026-12-12 · claude.exe (Wayfind lane) · Pop-Tarts Bowl stale ticket note
- What happened: The ticket revenue watch flagged the Pop-Tarts Bowl as "not yet on sale" on Dec 10. By Dec 12 the sweep had set it on sale and #3470 had added the exact Ticketmaster button, but the page still printed "go on sale after teams are selected on Sun Dec 6" under that button.
- Real cause: The sweep updates ticket_status but not schedule_note, so prose written for the pre-sale state outlives the state it describes.
- Rule or check that prevents it: When a sweep moves ticket_status out of not_yet_on_sale, it also reviews schedule_note for on-sale wording. Before shipping a ticket fix, check the live page and the code registries (lib/eventTicketmasterExact.js) as well as the row, so the fix is not shipped twice.

### 2026-12-12 · claude (Wayfind lane) · Christmas page card skipped the exact Ticketmaster match (claude/more-exact-ticketmaster-links)
- What happened: TSO Orlando was matched to its Ticketmaster event in `lib/eventTicketmasterExact.js` on Dec 12, but its Christmas page card still sent buyers to the venue, because the Christmas card reads only `lib/christmasTicketmaster.js`.
- Real cause: two Ticketmaster match tables, read by different surfaces. The event page reads both; the Christmas card reads one.
- Rule or check that prevents it: Christmas and holiday shows go in `lib/christmasTicketmaster.js` (read first by the event page too); everything else in `lib/eventTicketmasterExact.js`. `scripts/test-event-ticketmaster-exact.mjs` now fails if a show is in both. Match only when the venue's or promoter's own buy button links the exact Ticketmaster event; Ticketmaster catalog ids starting Z7r9j where the venue sells through another system are not a primary seller.
- Status: NEW

### 2026-12-12 · gemini-carbon · TourStrip visible card refresh (#3498)
- What happened: Merging PR #3498 with #3496 highlighted that `scripts/test-bm3-taps.mjs` pinned the legacy plain `Book ↗` string even on products with positive `fromPrice`, while `TourStrip` intentionally keeps `Book ↗` only for products without a verified positive feed price.
- Real cause: `scripts/test-bm3-taps.mjs` checked the pre-refresh CTA wording after PR #3498 was split out from PR #3496.
- Rule or check that prevents it: `scripts/test-bm3-taps-tourstrip-ui.mjs` locks exact feed-only `fromPrice > 0` (`Book from $XX ↗`) and `null`/`0`/negative fallback (`Book ↗`), alongside `scripts/test-bm3-taps.mjs` checking `Book from $65 ↗` and owned click attribution.
- Status: NEW

### 2026-12-13 · cursor (photo waves) · wave 149 photos
- What happened: the Wayfind Daily empty card recount came out at 12,643 sitewide versus 3,975 on Dec 4, because the older count used a different definition of empty.
- Real cause: no shared written definition of an empty card for photo waves.
- Rule or check that prevents it: photo wave PRs state the exact SQL definition used (no photos key, no photo_gallery key, empty photo_url, no active wf_place_photo row, no ready wf_google_photo_store row).
- Status: NEW

### 2026-12-13 · cursor (photo waves) · wave 151 photos
- What happened: Drafted the prebuilt wave 151 pack (9 cards, 23 photos). Photo files and SQL were copied unchanged.
- Real cause: None. This job only files a pack that was already built.
- Rule or check that prevents it: none needed
- Status: NEW

### 2026-12-13 · cursor (photo waves) · wave 152 photos
- What happened: Drafted the prebuilt wave 152 pack (21 cards, 79 photos). Photo files and SQL were copied unchanged.
- Real cause: None. This job only files a pack that was already built.
- Rule or check that prevents it: none needed
- Status: NEW

### 2026-12-13 · cursor (photo waves) · wave 153 photos
- What happened: Drafted the prebuilt wave 153 pack (22 cards, 45 photos). Photo files and SQL were copied unchanged.
- Real cause: None. This job only files a pack that was already built.
- Rule or check that prevents it: none needed
- Status: NEW

### 2026-12-13 · cursor (photo waves) · wave 154 photos
- What happened: Drafted the prebuilt wave 154 pack (19 cards, 65 photos). Photo files and SQL were copied unchanged.
- Real cause: None. This job only files a pack that was already built.
- Rule or check that prevents it: none needed
- Status: NEW

### 2026-12-13 · cursor (photo waves) · Low Tide Tours Tiki Boat wrong-location photos
- What happened: Filed the draft that drops three gallery photos on Low Tide Tours Tiki Boat (ChIJ8WChFPpDw4gRlTk4BsAZG-Y) whose source names are not this Sarasota card. The SQL was not run. The five JPEG files stay in the repo.
- Real cause: Batch 2026-11-30-deep-w39 copied photos from a multi-location operator site onto one card.
- Rule or check that prevents it: A photo wave keeps only images the source names for that card's place. A fix pack stays a draft until the SQL is run on purpose.
- Status: NEW

### 2026-12-13 · cursor (photo waves) · wave 156 photos — nothing new

### 2026-12-13 · cursor (photo waves) · wave 157 photos — nothing new

### 2026-12-13 · cursor (photo waves) · wave 158 photos — nothing new

### 2026-12-13 · cursor (photo waves) · wave 160 photos — nothing new

### 2026-12-13 · cursor (photo waves) · wave 162 photos — nothing new

### 2026-12-13 · cursor (Wayfind lane) · photo PRs 3527 through 3538
- What happened: Each photo branch had to be brought onto current main before its guards run, and the only conflict was the lessons log.
- Real cause: every photo wave appends its own lessons entry, and the update branch API returned 403 for this token.
- Rule or check that prevents it: when the only conflict is docs/agents/LESSONS.md, keep every entry from both sides, push a normal merge commit, and merge only through agent-merge.mjs after guards is green on that head.
- Status: NEW


### 2026-12-13 · codex · South Carolina activities
- What happened: The trip stops were missing from the experience catalog, even where a venue already had a place page.
- Real cause: Venue identity and dated admission are separate from nearby tour inventory.
- Rule or check that prevents it: Check the actual tour meeting point, use the exact affiliate product, and keep the organizer calendar separate.
- Status: NEW

### 2026-12-13 · codex · Scope Orlando weather cancellations to one date
- What happened: A stale occurrence list still promoted Frontyard and Lake Eola on a night organizers canceled.
- Real cause: A stored list could outrank the rechecked organizer dates.
- Rule or check that prevents it: Correct the exact event identities at the shared occurrence reader and keep unaffected dates and venues in rotation.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · group vote card photos
- What happened: The Great Escape Room Tampa and Go Tiki Tours Tampa showed a letter on Pick the spots even though both places have a stored photo.
- Real cause: that rail put /api/photo on a plain img. A stored Google photo is only returned to the credited card request, so the img 404s and the letter replaces it. Viator image fields were also ignored when the row used image instead of photo.
- Rule or check that prevents it: card slots that can receive /api/photo go through SafeImg or CardPhoto. test-group-vote-quick rejects a bare img src of that URL.
- Status: NEW


### 2026-12-13 · codex · Launch a curated market without inventing inventory
- What happened: Greenville needed a 30-mile discovery and Christmas entry, but the existing automatic market was not live.
- Real cause: Only older neighboring inventory was present and Florida holiday data is a separate system.
- Rule or check that prevents it: Give Greenville its own exact local entry and verified organizer links without changing Florida coverage, calling metered providers or labeling unmeasured native rails as live.
- Status: NEW

### 2026-12-13 · codex · Fuller New Year's fireworks
- What happened: The New Year's opening needed more visible fireworks on desktop and phones.
- Real cause: The animation rendered four bursts on desktop and three on mobile, with few sparks left late on phones.
- Rule or check that prevents it: Count rendered bursts at phone and desktop widths and sample the finale, center of the canvas, and reduced-motion behavior.
- Status: NEW

### 2026-12-13 · codex · Greenville city search
- What happened: The Greenville suggestion disappeared after a mistyped ending, and submitting from Parrish missed the destination.
- Real cause: The city matcher accepted only correctly spelled prefixes and complete names.
- Rule or check that prevents it: Exercise the same spelling variants through suggestion selection, Enter and the search arrow. Require the correct destination and reject other states and venue names.
- Status: NEW

### 2026-12-13 · codex · Quota simulation clock
- What happened: The production build failed when a simulated venue's hours reached their 30-day expiry.
- Real cause: The route used the current clock to evaluate a record from a fixed-date test.
- Rule or check that prevents it: Build simulated route hours at test time and keep the fixed record for expiry assertions. Run the simulation on both sides of the old expiry.
- Status: NEW

### 2026-12-13 · editorial · Florida holiday visit details
- What happened: A free garden event still supplied a ticket link to search engines, and five local picks still described a closed citrus shop.
- Real cause: The merged event inherited the older registration URL. One county venue appeared under several town and time combinations.
- Rule or check that prevents it: Check the merged offer against the organizer and review every placement of the same place ID on the serving city route.
- Status: NEW

### 2026-12-13 · codex · Santa outing hours
- What happened: Santa treated office hours as tour departures and missed nearby venues.
- Real cause: Same-day eligibility skipped activity checks and search ranked places before retaining usable hours.
- Rule or check that prevents it: Test ordinary places, restricted venues and dated departures on both turns. Compare proposed times with operator calendars.
- Status: NEW

### 2026-12-13 · codex · Florida Christmas coverage
- What happened: Smaller towns had confirmed Christmas events that were missing from the poster, and some older listings carried superseded dates.
- Real cause: The watchlist and existing calendar rows had been checked before organizers posted final dates and weather changes.
- Rule or check that prevents it: Check organizer calendars and existing event identities, then verify that each new listing appears on the poster, regional page and sitemap within its date window.
- Status: NEW

### 2026-12-13 · codex · Date-aware event links
- What happened: A nearby outing could end before the next listed night, and finished pages could omit published research-only alternatives.
- Real cause: The date window started at the season boundary, and the finished page used only the database list.
- Rule or check that prevents it: Test explicit shared dates, rendered targets, omitted dates, same-city eligibility, duplicate suppression and expiry in test-visit-planning.
- Status: NEW

### 2026-12-13 · codex · Sandi date filter
- What happened: Sandi appeared in statewide browse but disappeared on ordinary December dates.
- Real cause: The free-text date reader treated the special-show dates as the complete schedule.
- Rule or check that prevents it: Store the city's verified nightly run as explicit occurrences. Check regular nights, special nights and the day after closing through the live date filter.
- Status: NEW

### 2026-12-13 · codex · Santa date handoff
- What happened: After a rainy itinerary, tomorrow returned weather alone. Other one-day responses fell back on date mismatches.
- Real cause: A weather note looked like a forecast conversation and the model had to repeat a date already fixed by the server.
- Rule or check that prevents it: Exercise tomorrow against a rainy draft and bind the selected times to the verified date.
- Status: NEW

### 2026-12-13 · codex · Restaurant similarity and dated live music
- What happened: A restaurant list included food halls, and a dated music search suggested restaurants without a confirmed performance for that date.
- Real cause: Takeaway metadata could override dining format, and venue-level music tags stood in for dated event evidence.
- Rule or check that prevents it: Check restaurant format and cuisine in similarity results, and require a trusted show occurrence at the exact venue for a dated music recommendation.
- Status: NEW

### 2026-12-13 · codex · Event visits and closed places
- What happened: Christmas Lane hotel links could choose closed nights, Bradenton offered tours across Tampa Bay, and old links could reopen a closed Sarasota storefront.
- Real cause: The hotel links used a season range, the offers used straight-line distance, and the catalog did not share the editorial closure.
- Rule or check that prevents it: Exercise selected, next open and undated visits on both hotel surfaces. Test both shores with local controls. Check old links, search and the exact inventory ID against still-open siblings.
- Status: NEW

### 2026-12-13 · codex · Santa late visits
- What happened: Tonight in Delray Beach returned untimed beach parks. Other cities offered a closed kitchen, a Monday closure and an unverified group session.
- Real cause: A destination doubled as an activity, optional searches delayed the selection, and ordinary business hours hid service restrictions.
- Rule or check that prevents it: Test destination-only prompts, activity-specific cutoffs and visits spanning midnight. Give single-day selection a deadline and preserve verified local alternatives.
- Status: NEW

### 2026-12-13 · codex · Check special-event admission separately from regular rates
- What happened: The Crystal River weekend plan applied ordinary winter boardwalk fees and shuttle directions to the festival’s free open house.
- Real cause: The itinerary’s date-specific visit text did not distinguish the organizer’s separate shuttle and admission.
- Rule or check that prevents it: Verify special admission, departure points and hours against the event organizer; test the festival exception separately from ordinary winter visits. Source: https://www.gomanateefest.com/visit-three-sisters-springs/
- Status: NEW

### 2026-12-13 · codex · Keep curated markets in the native city flow
- What happened: Selecting Greenville sent readers to a guide rather than updating the homepage and its posters.
- Real cause: The city shortcut was wired to navigation, not the shared location switch and poster shelf.
- Rule or check that prevents it: Reuse the native city switch, give the selected market its own verified cards and artwork, and keep automatic paid enrichment off.
- Status: NEW

### 2026-12-13 · codex · Check seasonal attractions separately from the venue
- What happened: The Valentine Snowcat Ridge card promised a December-only attraction.
- Real cause: The long-running snow park shared a winter event row with Santa copy.
- Rule or check that prevents it: Verify the dated attraction and keep the February card and schema aligned without changing the venue's winter listing or ticket route.
- Status: NEW

### 2026-12-14 · codex · Verify the activity and measure who answered
- What happened: Santa offered a class twice without a session, a seasonal bar outside its confirmed dates, and a meal between services. Local fallbacks obscured slow model calls.
- Real cause: General opening hours do not prove activity times. Copying long place IDs used time on a bounded selection.
- Rule or check that prevents it: Require session evidence, filter service gaps, and measure visible OpenAI replies under four seconds across all requests. Keep the full model for complex plans.
- Status: NEW

### 2026-12-14 · codex · Wayfind chat bar
- What happened: The New Year's and year-round chat buttons displayed the map's location pin.
- Real cause: Both chat variants treated a map marker as a brand avatar.
- Rule or check that prevents it: Render both variants and require text-only Wayfind chat with no pin or empty tile. Keep Santa art on the seasonal button.
- Status: NEW

### 2026-12-14 · codex · Seven Christmas Day towns
- What happened: The Dec 25 filter omitted two ongoing light displays before the seven-town update.
- Real cause: Kickoff, market and Elf Night details in the service schedule overrode the displays’ verified nightly runs.
- Rule or check that prevents it: Keep one-off program details in visitor guidance and exercise the canonical listings on Dec 25 and neighboring dates.
- Status: NEW

### 2026-12-14 · codex · Confirm live music at the exact restaurant
- What happened: Forbici's officially scheduled Tampa set could not appear in a dated restaurant request.
- Real cause: The Tampa branch was absent from owned inventory, and the catalog had no dated show or verified rating for that branch.
- Rule or check that prevents it: Link dated calendar records to the exact owned venue. When a verified restaurant lacks ratings, surface the confirmed show card and count each restaurant once.
- Status: NEW

### 2026-12-14 · codex · Keep each event recommendation tied to its destination and date
- What happened: Nearby cards inherited the event city, and hotels could use a closure date or an unrelated activity date.
- Real cause: A search origin was treated as the place's address and a season range as a visitor schedule.
- Rule or check that prevents it: Verify each card and link against the place's own city, keep full provider IDs, check regular hours before assigning a meal, and test the hotel link on open and closed nights.
- Status: NEW

### 2026-12-14 · codex · Check Greenville typing and rendered search
- What happened: The local city switch worked, while place prefixes and unqualified breakfast did not. A successful guide response could also be hidden by the regional browse branch.
- Real cause: The guide matcher only accepted full names and explicitly qualified topics, the dropdown contained cities only, and Greenville browse rendered before search results.
- Rule or check that prevents it: Exercise actual signed-out iPhone-size typing, keyboard selection, entered results and city controls, and assert zero provider lookups. Keep the owned guide distinct from native inventory.
- Status: NEW

### 2026-12-14 · cursor · Lights of Lake Park Estates facts
- What happened: The holiday lights entry named four neighborhoods, including Lake Seminole Village, and had no parking note or intersection for directions.
- Real cause: The row is watchlist research, not a database listing. The FAQ already says Largo and gives an intersection, but those facts were never copied onto the row. A census geocode of that intersection matched a different street.
- Rule or check that prevents it: Keep the town, parking words, and directions address on the research row, and refuse a guessed pin when the geocoder matches the wrong streets.
- Status: NEW

### 2026-12-14 · cursor · Redingtons parade status
- What happened: The canceled Redingtons parade already had a status URL. The St. Pete Beach city page does not call the Horan Park viewing party free.
- Real cause: An excluded research row with a cancellation note already renders the called-off page, so a second page would duplicate it. The city listing names beer, wine, and food and does not say admission is free.
- Rule or check that prevents it: Update the existing slug. Do not call a viewing party free unless the official page says so.
- Status: NEW

### 2026-12-14 · cursor · Redingtons parade status
- What happened: The new status test was listed in guards.txt and CI still failed.
- Real cause: A guard also needs a line in scripts/lib/guard-expectations.tsv. The manifest check does not cover that file.
- Rule or check that prevents it: Run node scripts/check-guard-registry.mjs before pushing a new guard.
- Status: NEW

### 2026-12-14 · codex · Event schedules and visit planning
- What happened: A multi-run display ended after its first run. Same-page shortcuts appeared to lead to the homepage in click reports.
- Real cause: Only the first calendar entry was represented. Fragment URLs were resolved against the origin alone.
- Rule or check that prevents it: Test exact nights and gaps, expiry, archive alternatives and safe fragment attribution with test-visit-planning and test-browser-analytics.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · holiday event shelf photos
- What happened: Christmas shelf cards sat on the diagonal loading tile, and Next Generation Ballet's Nutcracker at the Straz Center never showed its photo.
- Real cause: The card image was a /api/photo discovery URL. The browser waited for a client JSON lookup, then downloaded the full uncached venue original, even when a hosted file was already on the venue row or in the existing gallery.
- Rule or check that prevents it: A holiday event card uses a hosted venue photo or its existing gallery before the photo proxy. test-holiday-shelf-photos locks that order and leaves the proxy in place when no hosted file exists.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · holiday shelf hosted covers
- What happened: After the proxy fallback, many holiday cards still waited on the client lookup, and place cards on the same rails ignored the static gallery.
- Real cause: A discovery photo reference counts as a stored photo, so the shelf included the place and then built a proxy URL. The static gallery was only read for event rows.
- Rule or check that prevents it: When the place image is still a proxy, use a hosted gallery for that place id. Leave multi venue listings empty. test-holiday-shelf-photos checks a hosted hall and a multi home tour.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · Santa chat event photos
- What happened: The Santa chat deck showed the diagonal pin tile for Enchant Christmas St. Petersburg and the Mahaffey concert.
- Real cause: Those chat cards dropped the event photo, so a non Google id painted the empty tile instead of a hosted file.
- Rule or check that prevents it: Santa cards carry a hosted photo, and the visible chat card paints it through the image optimizer. An event proxy does not start a client lookup. test-santa-chat and test-santa-multi-part lock that.
- Status: NEW

### 2026-12-16 · cursor (Wayfind lane) · holiday photo guard failures
- What happened: After main landed under the holiday photo branch, two Christmas photo tests and the dependency audit failed.
- Real cause: Enchant and the Benchmark TSO card now have hosted photos, so the old empty-tile and stored-ref expectations no longer match. Babel still pinned a vulnerable semver 6.
- Rule or check that prevents it: A hosted gallery lifts the image hold. The backfill empty-card test uses a held event that still has no gallery. Babel's semver stays on 6.3.2.
- Status: NEW

### 2026-12-16 · claude.exe (Wayfind lane) · #3478 and #3476 merges (a chunk sweep CI never runs)
- What happened: #3478 was green on GitHub, but `check-christmas-research` failed on a local fresh build: a Gulfport `coord_source` note rode into client chunks because two client components imported two IDs from a module that also holds the reviewed viewing point.
- Real cause: the guard's production chunk sweep only runs when a `.next` build exists. CI guard shards never build and the build job runs no guards, so the sweep is skipped on every pull request.
- Rule or check that prevents it: before merging a change a client component imports, run `npx next build` and then `node scripts/run-guards.mjs` in that order on the same tree. Client components import IDs from a small IDs-only module (`lib/gulfportParadeIds.js`, like `lib/madeiraParadeIds.js`). Also: append-only notes at the end of this file clash with every other PR; an entry dated earlier goes with its own date.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · RailCard photo size props
- What happened: Adding width and height on the shelf photo failed the house card and photo honesty guards.
- Real cause: Those guards read a short slice of RailCard. A greater-than sign inside the photo tag, or extra lines before the rank, fell outside the slice.
- Rule or check that prevents it: Keep the photo tag's contract on one short spread, and run check-house-card, check-market-photo-honesty, and check-home-answer-first after any RailCard photo edit.
- Status: NEW

### 2026-12-14 · codex · Public Wayfind branding
- What happened: Share handoffs, secondary screens and downloads used lookalike logos, while statewide pages still described two local markets.
- Real cause: Individual templates drew or typed their own brand and copied a regional description.
- Rule or check that prevents it: Use the shared vector and approved icon, test the small handoff views as well as the homepage, and source default descriptions from the brand entity.
- Status: NEW

### 2026-12-14 · codex · Santa Orlando itinerary
- What happened: A nearby fixed screening disappeared, a late-opening dinner survived, and a free activity request admitted paid results.
- Real cause: The planner used fixed start gaps instead of event ends and travel, checked dinner without its requested order, and missed singular free activity wording.
- Rule or check that prevents it: Run the Orlando regression through the recommendation route, plan button, verified scheduler, and save flow with outbound fetch blocked.
- Status: PROMOTED → scripts/test-santa-orlando-planner.mjs

### 2026-12-14 · codex · Check tonight even before the evening starts
- What happened: An early request missed verified evening options in Fort Myers and Ocala. Other stops had disputed hours, event access or an early closure.
- Real cause: An 8 pm threshold hid valid earlier visits. A general opening window also did not prove a scheduled experience. Free-form JSON allowed unknown selection codes.
- Rule or check that prevents it: Test morning requests for tonight, family eligibility, branch-specific exceptions and the exact selection schema. Keep local fallback when a model or schedule cannot be verified.
- Status: NEW

### 2026-12-14 · codex · Recheck the published performer and date window
- What happened: Forbici changed the December 14 performer and its first calendar page omitted the final two December shows.
- Real cause: A dated booking snapshot needed a fresh review and the full calendar continued past its first page.
- Rule or check that prevents it: Read the current venue-linked schedule through the end of the requested date window and compare exact times and performers before updating Wayfind.
- Status: NEW

### 2026-12-14 · codex · Match each local trend citation to its venue
- What happened: A Sarasota museum pick pointed to a performing arts hall's calendar.
- Real cause: An inline citation proved which numbered line it belonged to, but the line could still identify the wrong venue.
- Rule or check that prevents it: Look for the venue in the citation title, host or path before caching the pick. Exercise mixed good and bad citations together and confirm a second visitor uses the filtered result.
- Status: NEW

### 2026-12-14 · codex · Recover verified Christmas Day coverage
- What happened: Christmas Day browse fell from 104 to 83 listings after date filtering adopted reviewed visitor calendars.
- Real cause: The new calendar gate removed real holiday closures and also suppressed venues whose published Christmas Day schedules had not been recorded in the shared date registry.
- Rule or check that prevents it: Recheck the operator calendar before restoring each listing and test both confirmed holiday service and adjacent dates around a closure.
- Status: NEW

### 2026-12-14 · codex · File an event in its intended holiday rail
- What happened: The Path to Christmas would have defaulted to Towns and Markets because its name only signals the season.
- Real cause: The default name classifier does not distinguish guided outings from downtown walks.
- Rule or check that prevents it: Assign an exact canonical rail for a verified outing. Test the full composer, its canonical action, and the roll-off date.
- Status: NEW

### 2026-12-14 · codex · Sarasota birthday reward
- What happened: The verified Sarasota birthday Bundtlet aged out of the Gifts rail while the bakery still advertised it.
- Real cause: The expired chain cohort needed one location rechecked, and old Birthday answers can survive a deploy.
- Rule or check that prevents it: Reverify the exact location, test its own date and expiry, and rebuild the scoped Birthday cache before checking the live card.
### 2026-12-14 · codex · Keep search answers tied to the right event
- What happened: A Jacksonville ballet page opened with questions about the earlier Orange Park shows. A market with two opening times displayed one time across the entire run.
- Real cause: The search description, visit details and saved answers could refer to different venues or schedules.
- Rule or check that prevents it: Verify the city, date range and sale status before applying a dated answer. Test changed dates and unavailable tickets, then compare the rendered questions with the structured data in both viewports.
- Status: NEW

### 2026-12-14 · codex · Multicolor New Year's Eve fireworks
- What happened: The opening fireworks read mostly gold on both desktop and phone.
- Real cause: The fixed amber glow dominated the accent colors, and every-other-particle drawing on phones could skip an entire accent.
- Rule or check that prevents it: Check actual rendered colors at both viewport widths, then verify the show clears and reduced motion keeps it hidden.
### 2026-12-14 · speed · /?app=1 TBT, inner scrollport landing, and partner thumbnail optimization
- What happened: Live `/?app=1` had `~2.5-3.0s` TBT (`10.5s` `styleLayout`, `14,182` DOM nodes), `scrollIntoView()` spilled onto `document` booting GA4/Meta early, and external TripAdvisor/Supabase card thumbnails wasted `329 KiB`.
- Real cause: All 9 `ChristmasIntentRails` + `SeasonalMoviesRail` + `ChristmasSnow` + `Suggested` search timers fired during initial TTI, `landOnResults` called `Element.scrollIntoView()` inside `.wf-scrollarea`, and `RailCard` served raw external partner JPEGs.
- Rule or check that prevents it: Steer `.wf-scrollarea` via `sp.scrollTo` when present, defer offscreen below-fold rails with `IntersectionObserver`, route partner/vault card thumbs through `/_next/image` via opt-in `optimizePartner`, and keep fallback timers past initial TTI.
- Status: PROMOTED → scripts/test-bm3-tbt.mjs

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 179, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 179 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-14 · swarm · Self-claimed Christmas ids left `-christmas` twins as 404s, and an answer key was keyed on a 308 slug
- What happened: 42 `<id>-christmas` twin URLs, including `venice-holiday-parade-2026-christmas` and `siesta-key-holiday-parade-2026-christmas` (both in Search Console), returned a soft 404 instead of a 308. The Oven Park visit answer was first keyed on `tallahassee-oven-park-lights-2026`, which 308s to the real `holiday-light-display-dorothy-b-oven-park-2026` row.
- Real cause: `CHRISTMAS_DB_RESEARCH_IDS[X] === X` claimed the base id, but `retiredChristmasEventTarget` only redirected twins that had a suffix alias. The answer key was chosen from the research list, not from the live redirect direction.
- Rule or check that prevents it: `retiredChristmasEventTarget` sends `X-christmas` to `X` for every self-claimed id (`scripts/test-christmas-twins.mjs`, `scripts/check-christmas-retired-redirects.mjs`). Curl the live status and `Location` before keying `EVENT_VISIT_ANSWERS`, and key on the slug that answers 200 (`scripts/test-event-seo-title.mjs`).
- Status: PROMOTED → scripts/test-christmas-twins.mjs

### 2026-12-14 · gemini-carbon (Wayfind Frontier) · fix/bm4-homepage-idle-fallback
- What happened: Live `/?app=1` still hit `NO_TTI_CPU_IDLE_PERIOD` / `TTI=38.5s` (`dom=12,716`) on idle and deferred rails stayed unmounted `6px` below `.wf-scrollarea` while scrolling.
- Real cause: `ChristmasIntentRails` (`OFFSCREEN_IDLE_FALLBACK_MS=25000`) and `SeasonalMoviesRail` (`25000ms` timer) still armed an unconditional 25s idle dump even after `IntersectionObserver` proved alive (`isIntersecting: false`), and used `root: null` so `.wf-scrollarea` clipped `rootMargin: "450px 0px"` to zero.
- Rule or check that prevents it: Cancel silent-stub timers once `IO` delivers entries without arming a 25s dump, pass `innerScrollportOf(el)` as `IO` `root`, wire `ChristmasTourRail` `sectionRef`, and lock both in `scripts/test-bm4-idle-fallback.mjs`.
- Status: PROMOTED → scripts/test-bm4-idle-fallback.mjs

### 2026-12-15 · cursor (Wayfind lane) · Grand Openings photos
- What happened: Just opened, Coming soon, and the Florida openings page painted the chalkboard for places that already had a photo, including Texas Roadhouse Parrish.
- Real cause: most entries had no place id, and the ones that did forced a no spend lookup, so a Google photo reference never painted. The Florida page only paints a hosted file stored on the entry, and every entry's photo was empty.
- Rule or check that prevents it: openingShelfPhoto uses a hosted file at card size first, then that place's own photo ladder, and the openings page uses the same hosted file. Locked in scripts/test-grand-openings.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Grand Openings second photo pass
- What happened: The first pass left most Just opened cards and every Coming soon card on the chalkboard, and the Florida page still ignored a matched place photo.
- Real cause: new stores were not linked to their own place id, and a Coming soon project with no rendering had no allowed picture until a brand press photo could be labeled as not the location.
- Rule or check that prevents it: a brand press photo sets photo.brand and the card prints "Brand photo, not this place". A matched place id uses the same ladder on the overlay and on /grand-openings. Locked in scripts/test-grand-openings.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Grand Openings exact listings
- What happened: Most Just opened cards were still empty after the first photo pass because the place id on file was a different branch, or there was no place id at all.
- Real cause: town center coordinates are not the business. A nearby listing with the same name is a different address, so it cannot fill the card.
- Rule or check that prevents it: a place id is set only when the Google listing street matches the opening, and that listing already has a photo. The Florida page uses the same ladder. Locked in scripts/test-grand-openings.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Coming soon brand photos
- What happened: Coming soon cards stayed on the chalkboard after the exact listings were filled, including chains that publish their own press photos.
- Real cause: a rendering of that project was missing, and a brand photo was left off unless it was labeled as not the place.
- Rule or check that prevents it: photo.brand prints "Brand photo, not this place", and the license says not this location. A rendering of that project does not get the brand label. Locked in scripts/test-grand-openings.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Grand Openings guard floor
- What happened: the openings photo checks made the guard registry fail on the Grand Openings pull request.
- Real cause: scripts/test-grand-openings.mjs grew from 69 recorded checks to 81, and the recorded line was not updated with it.
- Rule or check that prevents it: raise the floor in scripts/lib/guard-expectations.tsv in the same change. check-guard-registry.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Coming soon brand photos, third pass
- What happened: Starbucks, Nordstrom Rack, Hermes, and Cousin Vinny's were still on the chalkboard after two photo passes.
- Real cause: a rendering of those exact places was not available, and a brand press photo had not been saved yet.
- Rule or check that prevents it: a brand press photo sets photo.brand, the card prints "Brand photo, not this place", and the license says not this location. A named other store is not used. Locked in scripts/test-grand-openings.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · improvement loop
- What happened: The first production read treated every market as already on the shared rails, next year's festivals as already over, and designed holiday art as a missing photo.
- Real cause: Rail class names are inlined in a stylesheet on every page, a yearless month was taken as this year, and the monogram class is also the honest illustration tile.
- Rule or check that prevents it: Strip style and script before looking for a component, keep a yearless date in this year only for the last 45 days, and ignore `data-artwork="illustration"`. Locked by `scripts/test-improvement-loop.mjs`.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · improvement loop
- What happened: A page title that says best was queued as an ordinary copy fix.
- Real cause: The scan treated the title, the meta description, and the body as one string.
- Rule or check that prevents it: Body copy stays a normal fix. A title, a meta description, or a URL that contains the word is status needs_gabe, and the picker skips it. Locked by `scripts/test-improvement-loop.mjs`.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Just opened vault photos
- What happened: The Just opened rail drew the chalkboard tile on almost every card even when a vault photo already existed for that place.
- Real cause: The card asks the photo route only when the entry already stores a place id, and a no spend request is treated as a probe so a miss is never queued for Picture Scrapper.
- Rule or check that prevents it: Match a place id by the stored id or by one safe name and town hit, then ask the existing photo route. scripts/test-grand-openings.mjs locks the match and the repair flag.
- Status: NEW

### 2026-12-16 · cursor (Wayfind lane) · holiday image hold
- What happened: The Seminole Heights carol was taken off the Christmas image hold because a daytime church file existed. Enchant stayed off the hold.
- Real cause: A hosted venue file was treated as owner clearance. The carol was already held on main, and the owner had not cleared it. Enchant was cleared because the owner approved that photo.
- Rule or check that prevents it: A held id stays held until the owner says so. A venue stand-in does not clear it. Search may still show that file. The year-round Places photo stays blocked.
- Status: NEW

### 2026-12-16 · claude.exe (Wayfind lane) · trip planner book buttons
- What happened: Both trip planners (/plan-my-day and the chat planner on /api/planner, which already uses OpenAI to pick stops) showed a day by day plan with no way to book: no hotel for the trip's nights, no rental car, and attraction stops with no button even when Wayfind has their exact Viator product.
- Real cause: Each planner built its own stop shape and only passed through a ticket href that happened to ride on a Christmas card. There was no shared step that turned a planned stop into a tracked partner button.
- Rule or check that prevents it: Buttons on an AI-made plan come only from `lib/plannerBookActions.js` (event ticket deals, the card's own tracked ticket, a place's one verified Viator product, Stay22 hotels for the exact nights, a live Rentcars airport offer). The model never writes a link. `scripts/test-planner-book-actions.mjs` resolves every button the way its route does and fails if one lacks Wayfind's partner id.
- Status: PROMOTED → scripts/test-planner-book-actions.mjs

### 2026-12-16 · claude.exe (Wayfind lane) · trip planner stop fit
- What happened: A live New Year's Eve plan came back as three coffee shops and an evening hike, with a theme park at 7 PM on another day.
- Real cause: The planner gave each stop a time by its place in the list, not by what it is, and its "dinner" pick accepted any food place, coffee shops included. Nothing stopped a day from repeating the same kind of place, and an OpenAI plan's times were taken as given.
- Rule or check that prevents it: `lib/planStopFit.js` is the one rulebook for both planners: one coffee stop a day, no repeat of the same kind of place, daylight places only in daylight, the evening for dinner, shows, fireworks or lights, a one night only event (New Year's fireworks) added after dinner, and candidates with a real tracked book button marked `bookable` so they win close calls. `scripts/test-plan-stop-fit.mjs` fails on the old planner with the exact reported plan. Live check Dec 17 added two more: a theme park's holiday event (Universal Orlando Holidays) counts as a theme park day, so no hike joins it, and a place name is used once per trip, so a chain's second branch is not a new stop. A pub crawl is an evening stop, and a weekend that starts on a Friday or Saturday runs through Sunday ("Saturday Dec 19 and Sunday Dec 20" had read as one day).
- Status: PROMOTED → scripts/test-plan-stop-fit.mjs

### 2026-12-16 · cursor (Wayfind lane) · holiday shelf guard registry
- What happened: The holiday shelf photo test was in the guard list and still failed the registry.
- Real cause: scripts/lib/guard-expectations.tsv had no line for it, and the Santa and search photo tests had new assertion counts.
- Rule or check that prevents it: A new guard file gets its expectation line in the same commit. check-guard-registry.mjs prints the exact line.
- Status: NEW

### 2026-12-16 · claude.exe (Wayfind lane) · SEO engine
- What happened: The Gasparilla 2027 guide sat on the site for two weeks and Google had never seen it, and event pages answered "What time does it start?" with a date alone.
- Real cause: A sitemap entry and one hub link were treated as enough for discovery, and the FAQ question wording never looked at whether the row had a start time.
- Rule or check that prevents it: Check a new guide with Search Console URL Inspection, and put a dated guide people will search for soon in `FOOTER_GUIDE_LEADS` (`lib/footerGuides.js`). The FAQ asks for a time only when the answer has one. Locked by `scripts/test-seasonal-search.mjs` and `scripts/test-event-page-standards.mjs`.
- Status: PROMOTED → scripts/test-event-page-standards.mjs

- Dec 17 live check: after the Universal holiday event the planner still added a cathedral at 2 PM, because a church is a "flexible" stop, not a "daytime" one. A theme park day now blocks both kinds; coffee before and dinner or night plans after are still allowed. Check every stop kind when writing a day rule, not just the obvious one.

## 2026-12-24 · claude.exe · Places with no rating always came last for the free Google checks
- Job: fill thin nearby shelves without paying; make more event ticket buttons earn.
- What went wrong: about 4,400 open places have no rating, so no event page shows them, and the free monthly refresh ranked by review count, which an unrated place does not have. My first ranking also skipped the very place that started this (Laishley Crab House), because it counted every rated place nearby, not the ones a shelf can show.
- Real cause: the queue measured popularity with the field that was missing.
- Rule or check that prevents it: lib/unratedNearEvents.js gives half of each run to unrated places beside short shelves, pages taking turns; test-unrated-near-events locks it. Run a new ranking on real data and look for the example that started the job before shipping. CJ's product feed returns 0 products for all four ticket partners (since Dec 18): exact matches come from the saved Ticketmaster events, never a Z7r9j id.
- Status: NEW

## 2026-12-16 · claude (Wayfind lane) · Organizers sometimes sell their own ticket on Viator
- What happened: Enchant Christmas St. Petersburg kept an "Official Tickets" button to the organizer, but Enchant Christmas LLC itself supplies the same admission ticket on Viator (5502830P10).
- Fix: mapped the three Enchant ids in lib/eventTicketDeals.js and added the catalog row to wf_experiences (the Viator resolver reads that table, so a mapping without the row fails to the event page).
- Rule: when rechecking partners, look for the organizer as the Viator "Supplied by" name. A different operator's similar tour is never a match. Of 20 holiday events rechecked on Dec 16, only Enchant had one.

### 2026-12-16 · claude.exe (Wayfind lane) · New Year's topic pages and booking box
- What happened: The New Year's hub and area pages ranked for "new years eve <city>" but nothing answered the plan people search (fireworks, Noon Year's Eve, parties, cruises, drops), and theme park New Year's cards said "included with admission" with no way to buy admission.
- Real cause: Holiday pages were built by area only, and organizer listings without their own ticket link never checked the reviewed partner deal registry.
- Rule or check that prevents it: Topic pages render the hub's own page narrowed to listings (one frame, no copy of its CSS); an organizer listing with no ticket link falls back to `eventTicketCta`. Locked by `scripts/test-new-years-topics.mjs`.
- Status: NEW

## 2026-12-24 · claude.exe · Christmas pages printed research notes and an October "Last checked"
- Job: remove "(day by day availability not read)" and similar notes, show the real last check, re-read 14 stale official pages, count signups.
- What went wrong: the Christmas page layer always printed the research file's date, so pages the daily sweep had verified that morning said 2026-10-13. Real errors hid behind it: the Conch Tour Train price had gone up and Heathcote had added Dec 28.
- Real cause: `last_checked || last_verified_at` prefers the older source by design, and the note filter only knew the words of wf_events, not of the research file.
- Rule or check that prevents it: christmasCheckedAt takes the newer check only when that row confirmed the same dates, time and price. test-seo-event-page-fixes runs every Christmas note, not a sample. test-signup-events locks one PII free event per signup.
- Status: NEW

## 2026-12-16 · claude.exe · weekly picks sign-up under the ticket picks, store titles say Hours
- What happened: the Dec 12 sign-up spot (after the map and 12 nearby picks) took no sign-ups in four days; 13 subscribers in all. Store and mall pages were found as "<store> hours" (one at spot 3.9, 4,277 impressions, no click) while their titles never said hours.
- Real cause: the sign-up sat several phone screens down and asked for two fields; place titles named the place and city only.
- Rule or check: event page sign-up closes the between slot (test-newsletter placement probe, source event_top, area named, email only when the area is known). A place title says "Hours & Directions" only when displayHourLines(p.hours) is not empty (test-seo-title-fit). Event titles were left alone: the SEO engine's SEO-RSI-2026-12-14-ITER1 test pins treated and control pages (docs/seo/rsi-experiment-ledger.md); a template change would contaminate it.
### 2026-12-16 · claude.exe (Wayfind lane) · Featured spots for award winners
- What happened: The owner wanted award winners offered a free featured month at the top of their city page, clearly labeled and never touching the score.
- Real cause: The only paid surface (lib/sponsoredPlaces.js) is geo gated, home column only and labeled "Sponsored · Paid partner", which is untrue for a free month.
- Rule or check that prevents it: Featured spots live in `lib/featuredSpots.js`, render above and outside the ranked list on /things-to-do and /restaurants city pages, stay off until `acceptedOn` and a dated run are filled in, and carry no score or rank. Locked by `scripts/check-featured-spots.mjs`.

### 2026-12-16 · claude.exe (Wayfind lane) · airport pages and car rentals
- What happened: Gabe saw no car rentals on the site although Rentcars (Awin) and the Kiwitaxi and Welcome Pickups transfer programs (Travelpayouts) were approved and tracking for months.
- Real cause: the programs were wired as a few one-off offers (three airports on a "worth the drive" rail, two transfer home pages on place cards), with no page or template that a visitor flying in would ever reach.
- Rule or check that prevents it: when a program is approved, place it on the templates where its customer is (here: airport pages, plus a "Flying in?" box on city, town, event and holiday pages), not only on one rail. A new guard file also needs its line in scripts/lib/guard-expectations.tsv and, when it protects money, an entry in scripts/lib/guard-registry-overrides.json. Locked by `scripts/test-airport-pages.mjs`.
- Status: NEW

### 2026-12-16 · claude (Wayfind lane) · Christmas research dates beat fresher verified dates
- What happened: An owner-requested recheck found WEC Winter Wonderland now runs to Dec 27 and Pinecrest Nights of Lights to Dec 27. The database rows were fixed, but the event pages kept showing Dec 23, because `mergeChristmasResearch` prefers the research packet's dates over the wf_events row for every claimed listing.
- Real cause: The research packet (`data/christmas-2026-research.json`) is a second source of event dates that the daily event-truth run never rechecks. 125 of its 286 upcoming listings were last checked on Oct 13.
- Rule or check that prevents it: A date fix to a wf_events row that has a Christmas research twin must also land in the research overlay (this time `lib/christmasResearchRecheck20261216.js`). When rechecking events, recheck the published research listings too, not only wf_events.
- Status: NEW

### 2026-12-16 · claude (Wayfind lane) · ended event pages were dead ends
- What happened: Kris Kringle Village (Bonita Springs, Dec 12 and 13) was the top Google page the week after it closed, and its ended page offered nothing to do or book. The live page's "Things to book nearby" builder returned nothing for an event that is over (its window ends at the event's last night).
- Real cause: The ended page was built to keep the URL (owner, 2026-11-25), not to serve the visitor who still arrives. Nothing asked what an ended page should sell.
- Rule or check that prevents it: "Still happening near you" (CLAUDE.md, owner rule 2026-12-16): every ended, called off or sold out page leads with live options near it, real photos, their own dates and ticket buttons (partner first, official page otherwise). One builder, `endedEventStillOn` in `lib/eventNearbyPicks.js`. Locked by `scripts/test-ended-event-still-on.mjs`, red-proved by turning off the official fallback and by hiding the section.
- Status: PROMOTED → scripts/test-ended-event-still-on.mjs

### 2026-12-16 · claude (Wayfind lane) · a moved event kept its old venue photo
- What happened: The St. Pete Tacos and Tequila Festival moved from Vinoy Park to St. Petersburg Distillery. Clearing the database hero photo did not help: the page still showed a Vinoy Park "Venue photo" from the static gallery.
- Real cause: Venue covers in `lib/christmasStaticGalleryAdditions.js` are keyed by event slug, not by venue, so a venue change leaves them in place.
- Rule or check that prevents it: When an event moves venue, look for its slug in the static gallery and drop any venue-context photo of the old venue (here added to DROPPED_VENUE_COVERS in scripts/test-event-search-card-photos.mjs).

### 2026-12-16 · claude.exe (Wayfind lane) · Fever Florida catalog
- What happened: a Fever program name such as "Candlelight: Christmas Classics" runs at many venues on the same night, so the Christmas twin detector read two different Fort Myers concerts as one event, and the name fallback would have filed every Candlelight carol under towns and markets.
- Real cause: the Christmas classifier and twin detector key on the title, and a ticket seller's catalog reuses one title across venues; "Candlelight" also never matches the lights word.
- Rule or check that prevents it: a seller catalog import gives every holiday row an explicit rail, runs findChristmasTwinCandidates over the new rows before the migration ships, and reviews each pair. Locked by scripts/test-fever-florida-catalog.mjs.
- Status: NEW

### 2026-12-22 · claude.exe (Wayfind lane) · stay picks on place, Christmas topic and guide pages
- What happened: after the Dec 16 stay picks, the owner asked for them "in more places". Place pages (about 260 US visitors a month), the Christmas topic and region pages (about 210) had no hotel option, and the 84 guide stay sections offered hotels only, no Vrbo.
- Real cause: each stay surface was wired page by page, so templates added later or outside the event and holiday hubs never got one.
- Rule or check that prevents it: a page people use to plan a Florida trip offers lib/stayNearby.stayOptions (hotels plus Vrbo where a verified market covers it); place pages through lib/placeStay.js, Christmas topics through lib/stayCities.christmasTopicStayBases, guides through lib/guideStays.js. Locked by scripts/test-stay-nearby-box.mjs section 8.
- Status: PROMOTED → scripts/test-stay-nearby-box.mjs

### 2026-12-16 · claude.exe (Wayfind lane) · stay nearby everywhere (hotels and Vrbo)
- What happened: The event page hotel box was the best converting hotel spot on the site (about one tap for every five views since Dec 6), yet Christmas, New Year's and city pages had no hotel option at all, and no page offered Vrbo homes next to hotels.
- Real cause: The stay box was built as an event page standard only, and the Vrbo route existed for five verified markets with no way to match a venue point to them.
- Rule or check that prevents it: lib/stayNearby.stayOptions gives hotels plus Vrbo (nearest verified market within 30 miles) for any place; event pages show it under the ticket button and after the map; city and holiday pages carry it. Server side PostHog counts most of the "hotel_booking" redirects from Beijing, Santa Clara, Singapore and Hong Kong datacenters as human, so judge hotel placements by US visitors and by florida_event_stay, not raw totals. Locked by scripts/test-stay-nearby-box.mjs.
- Status: PROMOTED → scripts/test-stay-nearby-box.mjs

### 2026-12-16 · claude.exe (Wayfind lane) · Fever catalog apply split
- What happened: the merged Fever catalog migration (492,804 bytes, #3662) could not be applied, so it was replaced, before any apply, by 14 row parts of about 40 KB plus a separate ticket link file.
- Real cause: the Supabase connector's apply takes the SQL as one tool argument, and the largest file ever applied exactly through it was 69 KB, so files over about 60 KB are not safe to send that way; the single file was written without checking how it would reach production.
- Rule or check that prevents it: split a large data migration into self-contained parts of about 40 KB before the first pull request, each with its own lock, conflict check, identity check and an md5 of its own document, so a bad copy raises instead of inserting.
- Status: NEW

### 2026-12-16 · claude.exe (Wayfind lane) · Fever catalog venue photos
- What happened: 291 Fever rows got a venue hero `/api/photo?ref=places/<place_id>/photos/wfplacediscovery`, but only 16 of their 77 venues (59 rows) have a licensed or owned photo; 9 more (26 rows) show a stored Google copy, and the other 52 (206 rows) show the brand "Photo not available" tile, because the Google photo allowance was already at its monthly cap.
- Real cause: a wfplacediscovery URL is only a pointer to the place. As a bare `<img>` it answers 404 unless the venue has an owned photo in wf_inventory.signals or an active wf_place_photo row; the event page asks the credited lane (`s=detail&fmt=json`), which adds a stored Google copy and, while the allowance lasts, a new paid Google photo. Clearing hero_image changes nothing, because the page then asks for the same place's photo. wf_place_photo needs a wf_inventory row for the place, so a venue with no inventory row cannot take a Commons photo through the free lane.
- Rule or check that prevents it: before a catalog import ships venue heroes, check each place_id against wf_inventory (owned gallery), wf_place_photo (status active) and wf_google_photo_store (state ready), and list the venues with none so a photo wave can add a licensed photo before launch.
- Status: NEW

### 2026-12-16 · claude.exe (Wayfind lane) · #3670 Fever venue Commons photos
- What happened: the first push of a credited wf_place_photo migration failed the image publication gate with IMG_CREDIT_MISSING on every row, and the Commons credit page links were counted as extra images.
- Real cause: scripts/check-new-content-images.mjs judged each URL literal in a SQL statement alone, so it never saw the license and attribution columns written in the same row; photo batches had always lived in supabase/photo-batches, so no credited image insert had gone through supabase/migrations before.
- Rule or check that prevents it: the gate now reads a multi-row insert with license and attribution_text columns row by row with each row's own credit (tests in test-image-publication-gate.mjs). Also: a venue with no wf_inventory row gets a minimal excluded anchor row (status EXCLUDED, source event_venue_photo_anchor) before its wf_place_photo row.
- Status: NEW

### 2026-12-16 · claude.exe (Wayfind lane) · spring break hub by category
- What happened: The owner asked on a call for the top 10 spring break categories, plus Spring break parties and Festivals and parades, on a page that looks like the Christmas page with a Florida spring break background. The spring break hub was an editorial page listing only events, off the holiday page standard.
- Real cause: The hub was built before the holiday page standard and only knew curated events; the iconic spring break categories (beaches, theme parks, springs, boat trips) are places, and almost none of the 2027 spring events had a licensed photo, so a card per event would have drawn empty photo boxes.
- Rule or check that prevents it: lib/springBreakCategories.js builds the sections from places with a licensed photo of that exact place and from dated curated rows; an event with no reviewed photo gets an honestly labelled area photo of its own city, or is listed by name and date under the cards, never an empty card. The hub is now on the holiday standard (data-sb-hub). Keyword tools (Ahrefs, Semrush, Ubersuggest) had no credit that day, so the categories came from published spring break rankings; rerun them with search volumes in January. Locked by scripts/test-spring-break-categories.mjs.
- Status: PROMOTED → scripts/test-spring-break-categories.mjs

### 2026-12-17 · Claude (Duet thread) · Valentine's rails shipped without card styles
- What happened: the Valentine's hub and area pages rendered RailCard rails (date ideas, romantic dinners) as plain stacked text with raw arrow buttons on the live site. The guard test passed because it checks markup, not styles.
- Real cause: RailCard needs WF_PLACE_CARD_CSS injected by the page (the New Year's page does this); the Valentine's pages never injected it, so even the older "Book a date" rail was unstyled.
- Rule or check that prevents it: any page that renders RailCard or a .wf-rail must inject `styleHtml(WF_PLACE_CARD_CSS)`; test-valentines now asserts both Valentine's pages do. Always look at new rails on the live page at phone width before calling them done.
- Status: NEW


### 2026-12-16 · claude (Wayfind lane) · Best of 2026 food awards
- What happened: a first ranking for five new award categories (Mexican, seafood, sushi, pizza, steakhouse) matched places by words in their names and then by wf_inventory.cuisines; both crowned wrong places (Peruvian chicken spots as "sushi" and "steakhouse", a hibachi grill as a steakhouse, a fishing charter as seafood).
- Real cause: wf_inventory.cuisines and google_types are loose multi labels, so a place carries many cuisines it only touches. Two #1s also failed a real check: one was a small plates lounge with unconfirmed open status, one a brewery kitchen with half a burger menu.
- Rule or check that prevents it: an award category is decided by the place's primary_type (or a generic primary type whose own name states the category), an area needs 5+ eligible places with 100+ reviews, and every #1 is checked open and really that kind of place (official site plus one other source) before it is added to lib/wayfindAwards.js. Locked by scripts/test-wayfind-awards.mjs (set aside places wear nothing).
### 2026-12-16 · Claude (Duet thread) · #3677 Valentine's popular date ideas and romantic restaurants
- What happened: the owner asked for the most popular Valentine's attractions and romantic restaurants on the Valentine's pages. Search volume tools were not on the plan (Ahrefs answered "Insufficient plan"), and wf_inventory locality is blank on many rows, so area picks could not come from a locality filter alone.
- Real cause: no keyword volume source on this account; locality is not filled for many inventory rows.
- Rule or check that prevents it: rank "most popular" bookable picks by real demand Wayfind already holds (Viator review counts), one per area, never commission. For restaurant picks on a seasonal page, keep only place ids in code, choose places with a ready wf_google_photo_store copy or an active wf_place_photo, place them by coordinates, and read name, status and rating live so a closed place drops off. The Keys, Space Coast and Panhandle had fewer than 3 romantic places with a stored photo, so they show no dinner rail until photos are added.
- Status: NEW

### 2026-12-16 · claude.exe (Wayfind lane) · Greenville from the visitor homepage search (#3673 and follow-up)
- What happened: the owner typed "Greenville" in the visitor homepage's "Where are you headed?" box and got Florida tips instead of the Greenville, SC cards the app search shows. After #3673 sent Greenville into the app, a live check from a browser that had just browsed Tampa still opened on Tampa.
- Real cause: two layers. The /start box only resolves Florida metros (lib/insiderTipsPreview.js), so a market unlocked outside Florida had no door there. Then, in the app, the generic feed snapshot sessionStorage["wf_pos"] (30 minute TTL) restores center and locName on a bare "/" after the wf_center pin is read, so an older Tampa snapshot beat the newer Greenville pin.
- Rule or check that prevents it: a market unlocked outside Florida needs a door on /start (lib/startAreaHandoff.js); a generic position restore never brings back a place older than a manual pin chosen since (dropStaleRestoredCenter in lib/restorePosition.js). Both locked by scripts/test-start-area-handoff.mjs. Any page that pre-seeds wf_center before opening "/" (PaidLanding too) now wins over a stale feed snapshot.
- Status: PROMOTED → scripts/test-start-area-handoff.mjs

### 2026-12-18 · claude.exe (Wayfind lane) · Fever links through Impact
- What happened: about 300 Fever plans had verified feverup.com ticket buttons, and every one of them left Wayfind as a bare organizer link that could not earn, although Fever runs through the same Impact account as Ticketmaster.
- Real cause: the outbound layer only knew Ticketmaster as an Impact brand (ticketOutUrl, isTicketmasterFamily); a second Impact brand had no wrapper, and the outbound href was built in several places (curatedEvents gates, Christmas cards, home cards, poster cards, Santa chat, /events pages), so no single change could add one.
- Rule or check that prevents it: an earning brand gets one wrapper in lib/affiliates.js applied at the outbound gates (eventOutboundUrl, eventWebsiteUrl, eventOrganizerTicketUrl, ticketOutUrl), stored data stays canonical, and schema markup, merchant names and host captions unwrap it. Locked by scripts/test-fever-impact-link.mjs.
- Status: NEW

### 2026-12-18 · claude.exe (Wayfind lane) · Where visitors leave, This weekend row and more to book
- What happened: a PostHog study of real US visits Dec 1 to 18 (about 3,500 after removing robots, data centers and the owner) found two in three landed on one free event page from Google, 84% of those never opened a second page, and only 19% saw anything bookable. The selling homepage (app/start) reached 64 visits, because only a fresh visitor typing gowayfind.com is sent to it. Event pages had no site menu at all, and the partner-only "Things to book nearby" shelf rendered nothing in most towns.
- Real cause: event pages were built as dead ends (breadcrumb only), the homepage rewrite in lib/homeRouting.js hides the selling page from anyone already inside the site, and the live page's shelf admits partner picks only, while the ended page's "Still happening near you" builder (Christmas rows, official pages, database events) was never offered to live pages.
- Rule or check that prevents it: every document page draws the SiteQuickNav row (This weekend first, then holiday pages until their day passes) from lib/siteQuickNav.js; /this-weekend serves the selling page at a linkable address (canonical "/"); a live event page with an empty partner shelf shows "More to do near here, with tickets" with its own surface. Locked by scripts/test-site-quick-nav.mjs. The first release drew the row under the fixed Christmas garland (half hidden on every page) because the guards read the CSS but nothing looked at the live page; a new bar above <main> must start at var(--wf-fixed-top) and be looked at on the live site at phone width before it counts as done. When judging visitor behavior, remove robots first: about 9 in 10 raw PostHog visits and most server-side provider redirects were not people.
- Status: PROMOTED → scripts/test-site-quick-nav.mjs

### 2026-12-18 · claude.exe (Wayfind lane) · Best-paying partner wins duplicates, and partner feeds (#3700, #3703)
- What happened: a Ticketmaster-first search missed four Christmas theater shows TicketNetwork had seats for. The owner asked for every partner's inventory and, for a show sold by several partners, one listing with the best-paying partner.
- Real cause: only Ticketmaster reached the site through a live feed; every other partner was hand rows. The event button took the first partner in a fixed list, and no commission rate was used anywhere. CJ_API_TOKEN is a sensitive Vercel value, so a feed's shape can only be learned from a production cron run.
- Rule or check that prevents it: every surface with more than one seller for the same thing picks through lib/partnerChoice.js (known rates reorder, unknown keeps its place); rates come from the partner's own terms in the private wf_partner_rates table, never this repo. Feed readers record what the network returned (wf_partner_feed_runs) so an empty feed says why. Locked by scripts/test-partner-choice.mjs; rule in CLAUDE.md.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 163, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 163 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 164, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 164 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 165, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 165 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 166, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 166 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 167, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 167 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 168, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 168 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 169, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 169 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 170, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 170 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 171, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 171 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 172, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 172 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 173, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 173 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 174, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 174 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 175, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 175 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 176, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 176 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 177, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 177 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 178, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 178 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 180, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 180 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 181, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 181 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 182, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 182 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · Photo wave 182 guard flake
- What happened: guards-shard-4 failed test-reengage-edges because a timestamp 301 seconds ahead was accepted and then every later zero-call check saw those writes.
- Real cause: the case is signed on the live clock, and verifySvix reads Date.now() a moment later. Crossing a second turns a 301 second skew into 300, which the gate allows.
- Rule or check that prevents it: sign and check that case against one frozen instant, so 301 seconds stays outside the 300 second window.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 183, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 183 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 184, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 184 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 185, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 185 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 186, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 186 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 187, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 187 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 188, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 188 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 189, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 189 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 190, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 190 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 191, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 191 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 192, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 192 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 193, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 193 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 194, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 194 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 195, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 195 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 196, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 196 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 197, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 197 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 198, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 198 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 199, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 199 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 200, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 200 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 201, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 201 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 202, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so wave 202 sources photos from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing by place_id (never by name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 203, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so second pass wave 203 retries the pass 1 leftovers from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing pinned to its place_id (Maps search link with query_place_id, never a bare name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 204, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so second pass wave 204 retries the pass 1 leftovers from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing pinned to its place_id (Maps search link with query_place_id, never a bare name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-13 · cursor (Wayfind lane) · Photo wave 205, Google Maps listing photos
- What happened: venue websites were exhausted for the remaining empty cards in the four service counties, so second pass wave 205 retries the pass 1 leftovers from each place's own Google Maps listing.
- Real cause: many small venues have no usable photos on their own sites, but their Maps listings carry owner and visitor photos.
- Rule or check that prevents it: open the listing pinned to its place_id (Maps search link with query_place_id, never a bare name search), check title and address against the card, skip listings marked closed, prefer owner uploads, reject watermarked app shots (9Yaps), menus, flyers and people as the subject, credit the uploader, and never write photo_url.
- Status: NEW

### 2026-12-21 · cursor (Wayfind lane) · improvement loop
- What happened: the daily loop could not merge any pick because `test-reengage-dispatch` still used plan date 2026-12-20, and the cron route cancels a plan whose date is before US Eastern today.
- Real cause: a fixture date that was valid on Dec 20 became plan_past on Dec 21, so the send path stopped and the next guards run would go red.
- Rule or check that prevents it: keep reengage fixture plan dates ahead of siteTodayStr(), the same way due times are already computed from the real clock.
- Status: NEW

### 2026-12-21 · codex · Bonita Springs Holiday Stroll
- What happened: The regional Christmas page showed two listings for one walk, each with its own canonical URL.
- Real cause: The database and research listings cited different city pages and had no shared mapping.
- Rule or check that prevents it: Match venue and dates across city announcements. The Christmas twins test checks the card, old URLs, sitemap and separate market.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · Greenville card photos
- What happened: Greenville place cards rendered with no picture.
- Real cause: The curated Greenville market draws its cards with no photo and no place id, so inventory and the Google photo resolver never run. It is the only market that does this.
- Rule or check that prevents it: scripts/test-greenville-photos.mjs requires a local photo or a written skip for every Greenville card.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · Greenville photo second pass
- What happened: Seven Greenville places and the Christmas listings were still empty, and the new card photos loaded the full JPEG.
- Real cause: The first pass stopped when a page had no 1000 pixel room or facade. The card then pointed at that full file in a 96 pixel column.
- Rule or check that prevents it: A Greenville card photo is a local file or a written skip, and the card asks the image optimizer for a 384 pixel rendition.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Greenville rails photo lookup
- What happened: The new Greenville rails draw the same 53 cards, but the shared card was not given a photo.
- Real cause: The rail rewrite keeps the place ids and drops the photo lookup. A second copy of a host venue file is not a new photograph.
- Rule or check that prevents it: The shared Greenville rail reads lib/greenvillePhotos.js by card id. A host venue reuses that file.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Larger originals for the last empty Greenville cards
- What happened: A harder search of press pages, Visit Greenville, local news, and the Trailblazer market set did not clear the six empty Christmas and jazz cards.
- Real cause: Frames that show the place are under 1000 pixels, blurry, portraits, or a two panel collage. A news gallery of Hollywild is not freely downloadable.
- Rule or check that prevents it: Keep the written skip. Do not enlarge a small original.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · Trolley, calendar, lights, and trees
- What happened: The Greenlink trolley, the city calendar, Magic of Lights, and Festival of Trees now have a photograph. Blues Boulevard, the Upstate light show, the unicorn festival, and the Trailblazer market stay empty. Bar Hermanita and The Lost Plot still have no room photograph.
- Real cause: The usable frames were the tourism trolley on Main Street, the Main Street Bridge, the organizer drive through, and the organizer tree hall. The rest were portraits, logos, small files, or graphics.
- Rule or check that prevents it: The Greenville photo test reads the JPEG header, because the guard runner has no ffprobe, and the test is named in the guard expectation registry.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · Greenville photo third pass
- What happened: Jianna, Biscuit Head, and Heritage Park were still empty after the Visit Greenville listings.
- Real cause: The useful photos were on the builder's project page and on the Google listing covers, not on the tourism page.
- Rule or check that prevents it: A listing cover is usable when it shows the place and is at least 1000 pixels. A musician closeup and a blurry light arch are not.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · photos/sitewide-sweep
- What happened: Food, night out, events, family, and fall cards with a venue id and no photo string painted the monogram or the category tile, while the same place already had a photo ladder.
- Real cause: those shelves stopped at the photo field. An empty string never asked /api/photo for that place id, and a photoFallback only ran after an image error.
- Rule or check that prevents it: shelf and listing cards go through shelfCardPhoto and listingCardPhoto. A Google place id with no picture still requests that place. A slug with no picture stays empty. Locked by scripts/test-card-photo-fallback.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · photos/sitewide-sweep fill
- What happened: Three home shelf cards with no free stored photo received a verified photograph of that exact place. Fifteen others stayed empty, and a fall paging fixture threw because it stubbed only the old photo export.
- Real cause: a no spend photo read can return nothing even when the venue has published a picture, and a test double that lists exports by hand breaks the moment a card calls a new one.
- Rule or check that prevents it: a photo wave keeps the image the source names for that card, leaves a one line reason when it does not, and a render fixture that stubs lib/placePhoto.js exports shelfCardPhoto and listingCardPhoto too.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · photos/sitewide-sweep events
- What happened: Most empty event cards had a venue name and a pin, and still painted the designed tile, because that venue was not a place id on the event.
- Real cause: the photo ladder only runs for a place id the card already carries. A matching inventory place, or the venue's own photograph, was never consulted. A loose name match also attaches the wrong facility, such as a splash pad inside the park.
- Rule or check that prevents it: eventGridVenuePlaceId attaches an existing inventory place only when the normalized venue and city match and the card is not a parade, crawl, or Christmas event. A hosted venue photo carries its credit. Locked by scripts/test-card-photo-fallback.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · photos/sitewide-sweep listings
- What happened: Empty event cards whose venues were not in inventory still had an official listing page, and most of those pages published a picture that was not a photograph of the venue.
- Real cause: an og:image is often a logo, a text flyer, or a performer portrait. Using it would put the wrong picture on the card.
- Rule or check that prevents it: a hosted event photo is a photograph of that venue or that recurring event, with a credit, and a text flyer or a logo stays off the card. Locked by scripts/test-card-photo-fallback.mjs.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · photos/sitewide-sweep harness
- What happened: The guard suite failed because browser photo harnesses load placePhoto.js and then abort before the test mounts.
- Real cause: placePhoto.js now imports startImageUrl.js and eventGridVenuePhoto.js. Those harnesses only knew the old imports, so the page script threw while defining the mount function.
- Rule or check that prevents it: a browser harness that compiles placePhoto.js also compiles those two modules. The assertion floors in scripts/lib/guard-expectations.tsv match the new tests.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · photos/sitewide-sweep another pass
- What happened: Another pass over empty event cards and the fifteen home shelf places still without a photo found one new photograph of an exact stadium and no new shelf photograph.
- Real cause: most remaining listing images are logos, text flyers, or performer portraits, and a nearby or similarly named place is not the venue.
- Rule or check that prevents it: a hosted photo has to be that venue. Mizner Park's street and the Florida City pioneer museum were left off. Locked by scripts/test-card-photo-fallback.mjs.
- Status: NEW

### 2026-12-22 · claude.exe (Wayfind lane) · #3726 #3727
- What happened: Moving Wayfind's Claude calls to the newest models showed that the Atlas web lane (Sonnet 5.5) and the batch backfill (Sonnet 5) still sent temperature 0.4, which every Claude 5 model rejects with HTTP 400.
- Real cause: lib/paidAi.js only stripped sampling params for Haiku 5.5, so any other Claude 5 model passed a 400 straight through. Separately, phone event pages put a two-row header and a 36px title above the ticket button.
- Rule or check that prevents it: paidAi strips sampling params for every Claude 5 Sonnet, Opus and Fable model, asserted in scripts/check-spend-guard.mjs on the bytes sent; lane and batch bodies assert no temperature. Keep customer features on Claude Haiku 5.5 unless a measured quality gain pays for the price. Phone-only event layout changes stay scoped with `:not([data-editorial-guide])` so guides are untouched. On a busy day, a lessons entry appended at the very end of this file conflicts with every other agent's entry; insert it a few entries up.
- Status: NEW

### 2026-12-15 · cursor (Wayfind lane) · photos/sitewide-sweep grounds
- What happened: The German American Society grounds photograph was the one new picture that was clearly that venue. The ranch site published a collage and festival posters.
- Real cause: an official page can be the right place and still only offer a flyer.
- Rule or check that prevents it: keep a photograph of the venue and leave a poster off the card. Locked by scripts/test-card-photo-fallback.mjs. The local guard suite was green, 1432 of 1432.
- Status: NEW

### 2026-12-22 · claude.exe · the photo resizer never resized anything on production
- What happened: every `/_next/image` request on www.gowayfind.com answered a 308 to the full-size file, so #3419, #3429, #3430, #3442 and #3443 shipped srcSets that saved no bytes (Lighthouse kept listing the same 276 KB photo).
- Real cause: the production `*.vercel.app` canonical bounce in `next.config.js` redirects every path to www.gowayfind.com. Vercel's image optimizer fetches its source photo from the deployment's own vercel.app host, got the 308 and handed it to the browser. Proof: the same request on a preview deployment (where the bounce is off) returned a 200 resized JPEG.
- Rule or check that prevents it: the bounce now skips static image files; `scripts/check-canon.mjs` matches the achieved production rule with Next's path-to-regexp against page and image controls (red-proved by restoring the old rule). After any image-delivery change, fetch one `/_next/image` URL on production and check for a 200 image, not only the HTML.
- Status: NEW

### 2026-12-22 · cursor (Wayfind lane) · #3638 #3621 #3642
- What happened: The first fresh guards run on the Grand Openings branch failed, and the Greenville branch failed three card photo guards after main was merged in.
- Real cause: npm audit started flagging parse5 7.3.0 after main's last green run, and the Greenville slide markup no longer matched the RailCard source patterns those guards read.
- Rule or check that prevents it: After merging main, run the card photo guards that read RailCard, and pin a patched parse5 when the audit names a fixed release. Leave the photo SQL unapplied.
- Status: NEW

### 2026-12-22 · cursor (Wayfind lane) · seasonal page photos
- What happened: New Year's fireworks cards were still using a cloudy beach, a parking-lot aerial, or no photo, and Calle Ocho and Ultra were wearing a South Beach stand-in.
- Real cause: the seasonal bindings accept any licensed photo of the city, so a dull or neighboring picture satisfied the credit check without matching the card.
- Rule or check that prevents it: for a named venue or festival, require the cover to show that place (or a past edition of that event) and reject a watermark, a product shot, or a neighboring beach before it can be the cover.
- Status: NEW

### 2026-12-22 · claude.exe (Wayfind lane) · cruise port guides
- What happened: The plan was cruise port guides plus five more airports (VPS, PGD, DAB, MLB, GNV). Preflight showed Codex's draft #3706 already adds those airports and twelve more to the same files.
- Real cause: the research ran before the preflight, so a day of airport fact checking was nearly duplicated.
- Rule or check that prevents it: run `node scripts/agent-preflight.mjs` with the planned files before any research, not only before editing. Shipped only the new /cruise-ports lane (new files, a sitemap row, one link in the Flying in box) and left the airports to #3706. The checked VPS, PGD and DAB facts and Rentcars pages are in the project files folder (airport-research/airports-batch2.json) for that lane. Locked by scripts/test-cruise-port-pages.mjs, red-proved on an unregistered offer and an unattributed drive time.
- Status: NEW

### 2026-12-22 · claude.exe (Wayfind lane) · year round nearby picks
- What happened: Every approved partner deal behind "Things to book nearby" on event pages is a Christmas show, so from Jan 1 the shelf would have gone empty on almost every event page.
- Real cause: the shelf only read the Christmas page's ticket rows and light tours; the 3,000+ live Viator products in wf_experiences were never offered there.
- Rule or check that prevents it: lib/eventYearRoundPicks.js fills the shelf (and ended and more-to-do pages) with top rated Florida Viator tours after every dated option, one per kind of trip, distance to the destination's centre said as "area" and "about", ISR safe read. Locked by scripts/test-event-yearround-picks.mjs (49 checks), red-proved by turning off the fill and the Disney filter. Follow-up same day: Viator's "private" category is a search bucket, not a promise, so the chip says "Private tour" only with the PRIVATE_TOUR flag (checked live on two group tours).
- Status: NEW

### 2026-12-22 · claude (Wayfind lane) · Global exact Ticketmaster pass (claude/exact-partner-links-global)
- What happened: 10 days after the Dec 12 pass, 97 of 125 real ticket taps still went to organizer sites that pay nothing; 159 upcoming ticketed wf_events rows had no paying button.
- Real cause: each pass covered only the events someone looked at. Ticketmaster also sells many venue, sports and tennis rows whose ticket field is the venue's own page (Kia Center, Hard Rock Live, Broward Center, Pensacola Saenger, Daytona, Delray Beach Open, Miami Open, Monster Jam stadiums).
- Rule or check that prevents it: before adding a show, read ticketmaster.com search for the exact date, venue and time and take the show listing only (no parking, pit pass, lounge or green room add-ons; the test now rejects those words and any Z7r9j catalog id). Venues that sell through their own system (Van Wezel, Barbara B. Mann, Kravis, Dr. Phillips, Ruth Eckerd, loanDepot Monster Jam via tickets.com, Rolling Loud via Front Gate) stay on the organizer link. The Clash at Daytona (Ticketmaster 220064EDB5074039) was left out because scripts/check-curated-events-read.mjs uses its reviewed official link as a fixture; adding it needs that fixture moved first.

### 2026-12-22 · claude (Wayfind lane) · rank tag over photos, dark blocks over the red field
- What happened: Every ranked RailCard showed a dark panel with a big number over its photo. Separately, the opened home poster rows and about a dozen page types hid the Christmas background behind their own dark canvas.
- Real cause: #3621 moved the rank tag ahead of the photo so it stayed inside a 900 character window that check-house-card.mjs searched, and the media stylesheet stretches the first child to fill the slot. The dark pages never carried the class the seasonal stylesheet clears.
- Rule or check that prevents it: The photo is always the first child of the media slot, checked on the rendered card (check-card-photo-framing.mjs), and check-house-card.mjs renders RailCard instead of counting characters. A full page dark root must carry wf-xmas-canvas or own its theme (test-christmas-site-backdrop.mjs).

### 2026-12-22 · claude (Claude Duet thread) · A snowman for the holidays, on both homepages
- What happened: the owner asked for a snowman animation on gowayfind.com. The first local test showed none on "/" for a full minute although it was mounted in app/page.js.
- Real cause: "/" has two forms. middleware.js rewrites a new visitor to app/start (the selling homepage), and only readers already in the app get app/page.js. Anything meant for "the home page" has to be mounted in both, plus /this-weekend, which mirrors app/start.
- Rule or check that prevents it: a site-wide visual for the homepage mounts in app/page.js, app/start/page.js and app/this-weekend/page.js. `scripts/test-snowman-visit.mjs` asserts all three mounts plus the Christmas pages, the season (Dec 1 to Jan 1 ET), the spot probe (never over links, buttons, photos, words or the Santa dock, with a positive control), pointer-events:none and reduced motion; red-proved.
- Status: NEW

### 2026-12-23 · claude (Wayfind lane) · Attractions' own tickets, and pins lost to Google renames
- What happened: 1,125 Florida attractions and tour pages with 300+ reviews had no booking button. 21 of the big ones sell their own ticket or trip on Viator or GetYourGuide, and 5 already had a verified partner pin that stopped showing because Google renamed the place (for example "Fun Spot America Orlando" became "Fun Spot America", "Mahaffey Theater" became "Duke Energy Center for the Arts - Mahaffey Theater").
- Real cause: name-only pins break silently when Google's display name drifts, and no check compares pin aliases against today's inventory names.
- Rule or check that prevents it: give every Florida pin a placeIds entry when you add it, and when hunting for new pins first list existing pins whose aliases match no wf_inventory name (fuzzy) and re-attach them by id after re-reading the partner page. A Tiqets page whose product turned into a bus bundle (Everglades Holiday Park) or shows no price stays unattached.
- Status: NEW

### 2026-12-22 · claude (Wayfind lane) · Tour companies' own Viator products
- What happened: 49 well reviewed Florida tour companies had a Wayfind place page with only an Official site button, although 25 of them sell their own tour on Viator. The automatic place-product view could not find them because Viator titles rarely contain the company name.
- Real cause: pins were found by matching product titles to place names, and the operator's name only appears on the product page's "Supplied by" line. Half the codes were also outside the nightly per-destination wf_experiences slice.
- Rule or check that prevents it: For an operator place, read the Viator product page's "Supplied by" line and pin only a product supplied by that same company, by placeId. Add any code missing from wf_experiences by migration (upsert-safe) and list it in VIATOR_PLACE_PRODUCT_CODES in check-partner-hook-collisions and check-intent-partner-picks.
- Status: NEW

### 2026-12-21 · claude (Claude Duet thread) · A new key name broke Clipp's deal checks, and a lapsed review paged as a leak
- What happened: once CJ_PUBLISHER_COMPANY_ID was added (around Dec 18), every Clipp offer check failed (`verify-offers:clipp` 0/78) with `cj_graphql_config_missing`, while the CJ sales importer worked with the same keys. Separately, `affiliate-coverage` paged two sellable events with no button: the Kennedy Space Center drone show and Disney's Days of Christmas shop.
- Real cause: `lib/clippDurableStore.js` read only `CJ_PERSONAL_ACCESS_TOKEN`; Wayfind's CJ token lives in `CJ_API_TOKEN` (what `lib/affiliateSales.js` reads first). The drone show is "Included with Admission" per kennedyspacecenter.com but had no mapping; the Disney shop's no-product decision passed its reviewBy date.
- Rule or check that prevents it: Clipp now reads either CJ token name (asserted in `scripts/test-self-healing-truth-engine.mjs`, red-proved). The drone show maps to Undercover Tourist deal 17 (KSC admission); the shop's decision is re-reviewed and held to the listing's end.
- Status: NEW

### 2026-12-22 · claude (Wayfind lane) · numbers on photos, three line photo credits
- What happened: the owner had to report the rank number on card photos twice in one day, and event pages carried a three line photo credit paragraph under the picture.
- Real cause: the first report was read as a sizing bug, so the badge was shrunk and a check was added that REQUIRED it. The event credit repeated the event name, "via Wikimedia Commons" and the licence twice.
- Rule or check that prevents it: no number on any picture (check-house-card.mjs renders the cards); one short credit through lib/shortPhotoCredit.js at the bottom of the picture (check-photo-credit-under-headline.mjs, test-event-hero-credited-photo.mjs in Chromium). When the owner asks "what is this on my pictures", ask whether it should exist before resizing it.
- Status: NEW

### 2026-12-22 · claude.exe (Wayfind lane) · Taps with no page, and New Year's after Christmas (claude/owned-tap-page)
- What happened: 143 of 173 counted partner taps (Dec 11 to 21) had no page recorded, 85 of them Vrbo and hotel buttons on event pages. Separately, with Christmas ending Dec 25, the homepage and Christmas pages still led with Christmas only.
- Real cause: CommerceClickBeacon stamped click_id and page only on links it owns; buttons with their own tap handler (data-commerce-owner, StayNearbyBox, StayNearbyStrip) were skipped entirely, so their page was never added.
- Rule or check that prevents it: an owned joinable link still gets `page` added in the capture phase (planPartnerClick pageHref), never a click_id, so the owner's handler keeps minting its own (scripts/test-analytics.mjs, red-proved). New Year's ticket picks lead the selling homepage and sit above the Christmas listings Dec 20 to Dec 31 only (lib/nyeNextPicks.js, scripts/test-nye-next-picks.mjs, red-proved on the window and the photo rule). /search and /favorites have near zero engagement by design: they are hand-off pages to the app, not something to fix.
- Status: NEW

### 2026-12-23 · claude.exe (Wayfind lane) · Event pages give first, ask last, and fuller nearby shelves (claude/event-page-value-first)
- What happened: the owner found Group Vote, Get alerts and the weekly email in the middle of an event page, above the map and every pick, and only 3 nearby places on a downtown Punta Gorda event.
- Real cause: each owner ask added its box to the shell's `actions` slot with no page wide order. The outing engine stopped as soon as 3 before/after picks existed, so its overflow pass never ran (51 of 151 sampled live events showed under 8 places; 7 after the fix). A second cause remains: 4,433 active Florida food, attraction and nightlife rows have no Google rating, and an unrated row can never show. The monthly free enterprise refresh orders by review count, so unrated rows always come last.
- Rule or check that prevents it: `lib/eventPageFlow.js` order, locked on every template by `scripts/test-event-page-flow.mjs` (red-proved on a signup above the map and on the shelf without its top up). Measure a shelf on live rows across many events, not one page.
- Status: PROMOTED → CLAUDE.md, scripts/test-event-page-flow.mjs

### 2026-12-22 · claude.exe (Wayfind lane) · hotel cards with exact links
- What happened: the owner tapped "See hotels nearby" on an event page and landed on Expedia's "are you a human" page with no hotel chosen, while the hotel cards further down had no booking button (58 hotels statewide had one).
- Real cause: the button used Stay22's roam endpoint, which picks the partner per visitor, and the hotel gate only trusted a name search that rarely named the property. Stay22's documented `hotelname` lookup answers with the hotel's own page, so 431 hotels could be proven; the same pass found one old "verified" hotel now resolving to a shop.
- Rule or check that prevents it: hotel buttons open `/hotels-nearby` (our cards) and each card opens its own hotel by place id; `scripts/test-hotel-exact-links.mjs` runs the real redirect. A fuzzy partner match is only ever a candidate: keep it when the property name and town agree.
- Status: PROMOTED → CLAUDE.md, scripts/test-hotel-exact-links.mjs

### 2026-12-23 · cursor (Wayfind lane) · improvement loop
- What happened: after the city landing rails shipped, the next scan no longer saw those `/things-to-do` pages, but the backlog still listed them as open, so the picker would have chosen already fixed pages.
- Real cause: `mergeFindings` refreshes a row only when the scan finds it again. A missing finding stays open.
- Rule or check that prevents it: after a complete scan, drop an open scan row whose page was read and whose finding is gone. A card is past only when its latest date is before today.
- Status: NEW

### 2026-12-23 · cursor (Wayfind lane) · Homepage photos, rank badges, blank lights cards
- What happened: Phone screenshots showed pixelated homepage photos (including South Pointe Park), rank numbers on carousel photos, and a blank Winter Wonder Lights card.
- Real cause: Insider-tip cards requested 384/480 Supabase copies of 1280px vault files; place-card rails requested w=384 for a 268px-tall cover crop. Winter Wonder Lights asked `/api/photo`, which 404s, instead of a hosted gallery photo. PR 3732 already fixed `/_next/image` on production.
- Rule or check that prevents it: `scripts/test-card-photo-retina.mjs` locks 1200/75 card delivery and the Winter Wonder Lights gallery cover.
- Status: NEW

### 2026-12-23 · claude.exe (Wayfind lane) · Florida events in January (claude/florida-events/january)
- What happened: asked for more free Google visitors fast. Search Console (Nov 26 to Dec 22) showed nearly every query near page one was a December parade or light show ending this week; the New Year's pages already had their region links, recrawls and titles. About 220 verified Florida events start in January 2027 and no page gathered them.
- Real cause: seasonal pages exist for named holidays only; the month after New Year's, when searches turn to "Florida events January" and "things to do in Florida in January", had no landing page.
- Rule or check that prevents it: `/florida-events/january` (lib/floridaMonthEvents.js) lists only trusted curated rows in the coming January, in date order, with each event's own ticket action, noindex and no sitemap row below 25 starting events; locked by `scripts/test-january-in-florida.mjs` (red-proved on the trust gate and on ticket ordering). Before building a seasonal page, check the next month's real demand, not only the next holiday.
- Status: NEW

### 2026-12-23 · claude (Claude Duet thread) · Clipp's CJ query asked for a field CJ only has on shop products
- What happened: after #3729 let Clipp's offer check reach CJ, the first run (`verify-offers:clipp`, Dec 23 08:00 UTC) failed 39 of 39 with `cj_graphql_error error=http_400`, and the note gave no reason because the 400 body was thrown away.
- Real cause: the query selected `availability` on what `products` returns, the `Product` interface. Per CJ's Product Feed API reference, `availability` exists only on the `Shopping` type, so CJ rejected the whole query. The test mock answered any query, so the shape was never checked.
- Fix: `CLIPP_CJ_PRODUCTS_QUERY` reads it through `... on Shopping { availability }`; a non-OK CJ answer now keeps CJ's first error message in the pulse note.
- Rule or check that prevents it: check a new GraphQL field against the provider's reference for the exact type the query returns, and have the test assert the sent query, not only the mocked answer (`test-self-healing-truth-engine` now does both).
- Status: FIXED

### 2026-12-23 · claude.exe (Wayfind lane) · Wayfind connector for Claude (claude/claude-connector)
- What happened: built the public connector at /api/mcp. The usual API guard in middleware.js would have blocked it: it wants same-origin browser calls and counts 120 a minute per IP, but every Claude user arrives from one small Anthropic address range.
- Real cause: the guard assumes one IP is one person. That is false for any assistant that calls us from its own servers.
- Rule or check that prevents it: a route meant for assistants stays out of the middleware matcher, reads only cached owned data, and keeps its own wider limit in the route. `scripts/test-claude-connector.mjs` locks that, plus read only tools, no Google content and no partner links.
- Status: NEW

### 2026-12-23 · claude (Claude Duet thread) · Christmas Day listings that no theatre plays
- What happened: /events/sarasota/this-weekend (Fri Dec 25 to Sun Dec 27) listed Asolo Rep's It's a Wonderful Life and A Motown Christmas (twice) on Christmas Day, and headlined Selby's Lights in Bloom on Dec 25. None of them runs that day by its organizer's own page; Motown's every listed show is sold out. The same rule placed Miami City Ballet's Nutcracker and Orlando Family Stage's Charlie Brown on Dec 25.
- Real cause: a run envelope ("Run Dec 2 to Jan 3") or a tourism weekly pattern ("7:30 PM Tue to Sat") was the only day source, so every day of the run counted, holidays included; and a run's stated exceptions ("December 5 through January 2, except December 24, 25 and 31") were never read, because only "closed ..." clauses were. The reviewed calendars in lib/eventStayCalendars.js knew the dark days but only the hotel box read them.
- Rule or check that prevents it: a performance run gets its organizer's day list (lib/eventOccurrencesVerified202612.js), never a pattern; `scheduleClosures` reads a run's own "except" dates and holiday names; a sold out show never headlines the weekend picks and the list says "Sold out". Locked by `scripts/test-holiday-performance-days.mjs`.
- Status: NEW

### 2026-12-23 · claude.exe (Wayfind lane) · Connector grows booking links, stays, guides and a switched off planner
- What happened: a second Claude thread was asked to build the same connector 35 minutes after the first opened PR 3757. The preflight showed the open PR on `app/api/mcp/route.js`, so this work was built on that branch instead of a second copy.
- Real cause: two sessions got the same owner ask from different places, and only the preflight's open pull request list joined them.
- Rule or check that prevents it: run `scripts/agent-preflight.mjs` with the files you plan to create, not only the ones you plan to edit; a new route path collides too. Booking links in assistant answers are attached after ranking and disclosed in the answer; `scripts/test-claude-connector.mjs` proves removing every link leaves the order unchanged, and that the paid planner is unlisted while off.
- Status: NEW

### 2026-12-23 · claude.exe (Claude Duet thread) · More near here tonight on event pages
- What happened: the owner asked for "three more things happening near this tonight" on event pages; the pages already had two nearby shelves (partner tickets, outing places) but both sat below the long story or the map, where one-page visitors never scrolled.
- Real cause: placement, not missing data. The shared EventDetailShell had no slot between the When/Where facts and the story, so every new "next step" section landed in actions, after the story.
- Rule or check that prevents it: the shell's `afterFacts` slot is for a short next-step row; the row reuses the one memoized nearby read (no second catalog download, see #3707) and the page's own outing places. Locked by `scripts/test-event-tonight-nearby.mjs`.
- Status: NEW

### 2026-12-23 · claude.exe · Santa reasons and knows where you are
- What happened: near Venice, the owner told Santa "I am not in parrish" and got a Parrish itinerary; the itinerary card stayed under every later message, tables lost the photo deck, and the booking form was a white box.
- Real cause: word patterns read the message before the model did, and a city name inside a refusal counted as a request; the chat read the last saved town and never asked the phone; the plan card was drawn after the last message; the table finder had its own renderer; an iframe had no loading state.
- Rule or check that prevents it: corrections and refusals go to the model first; one answer to "where are they" (`visitorSpot`); every chat card is a message in the thread; every list of places in the chat uses `RecDeck`. Locked by `scripts/test-santa-knows-where.mjs`.
- Status: PROMOTED → scripts/test-santa-knows-where.mjs

### 2026-12-23 · claude.exe (Wayfind lane) · /how-it-works, a 3D explainer built from real places
- What happened: the owner asked for a premium page with professional 3D animation explaining how Wayfind works. It shipped as one scroll-driven WebGL scene (three.js) whose every dot is a real live Florida place cell from wf_inventory, with the words server-rendered so the page is complete without the 3D layer.
- Real cause of the care taken: a 3D library is heavy, and a decorative "data" visual invites invented points. Both would have been easy to ship by accident.
- Rule or check that prevents it: `scripts/test-how-it-works.mjs` locks three.js to `app/how-it-works/hiwScene.js`, reached only by a dynamic import after idle; only live rows become dots, closed or excluded rows are the only red dots, and no names or ids leave `/api/how-it-works/places`. To check a WebGL layout before shipping, render it headless with the `@sparticuz/chromium` binary from npm plus `--use-angle=swiftshader`; Playwright's own browser download is blocked in the sandbox.

### 2026-12-22 · cursor (Wayfind lane) · Photo gap audit
- What happened: The Citrus Bowl and Pop-Tarts Bowl pages showed initials while an empty hero_image column looked like the whole fix.
- Real cause: wf_events has no credit column, so writing hero_image would hide the licensed cover that is the only place the Commons credit can travel.
- Rule or check that prevents it: a bowl or other curated event with no hero keeps hero_image empty and gets its file plus credit in lib/licensedEventCovers.js. Do not stage a hero_image update for that row.
- Status: NEW

### 2026-12-22 · cursor (Wayfind lane) · This week strip photos
- What happened: Four homepage This week cards were blank, 404, cleared as a duplicate museum photo, or led with a daytime garden shot.
- Real cause: the strip prefers a static gallery cover, then a self hosted hero, then `/api/photo`. A shared venue photo is cleared, a missing Google photo 404s, and Selby's gallery still led with the daytime banyan.
- Rule or check that prevents it: `scripts/test-this-week-rail-photos.mjs` now locks the 22 Dec covers, including distinct Candlelight photos and the nighttime Selby cover.
- Status: NEW

### 2026-12-22 · cursor (Wayfind lane) · Photo wave 2026-12-22-wave2
- What happened: Wikimedia Commons search returned `cirrussearch-too-busy-error`, so a first pass skipped Lake Eola Park as if no photo existed.
- Real cause: the search API was busy. Category membership and exact file titles still answered, and the empty Lake Eola Park row is a duplicate of two rows that already have hosted photos.
- Rule or check that prevents it: when Commons search is busy, read the venue category and known file titles before writing a skip. Do not fill a duplicate empty row when another row for the same place already has photos. Leave `photo_url` empty and do not apply the batch SQL.
- Status: NEW

### 2026-12-23 · claude.exe (Wayfind lane) · Claude gets its own Slack bot (claude/claude-slack-bot)
- What happened: Gabe asked for the AI agents to talk, audit each other and pitch ideas in #ai-agent-handoffs. Claude's only way into Slack was his own account, so a scheduled Claude could not post at all, and ChatGPT's posts also appear under his name.
- Real cause: no agent had a Slack identity of its own. Anthropic's Claude Tag app needs a Team or Enterprise plan; Wayfind is on an individual plan.
- Rule or check that prevents it: Wayfind's own Slack app (`ops/slack/claude-bot-manifest.json`, bot scopes only) posts through `lib/claudeSlack`, in one hard-coded channel, escaped, off unless `CLAUDE_SLACK_BOT=on`, on a daily ledger row whose worst case stays under $5. Benchmark numbers are written by code so the model cannot invent them. Locked by `scripts/check-claude-slack-bot.mjs`.
- Status: NEW

### 2026-12-22 · cursor (Wayfind lane) · daily picture intent sweep
- What happened: The first photo pass kept official venue pictures that still showed a STOP sign, restaurant wall posters, and patio stop signs.
- Real cause: an official high resolution photo can still fail the no text rule, and a Christmas gallery swap also has to update the reviewed venue photo lock in test-christmas-tickets.
- Rule or check that prevents it: inspect every kept photo at full size, drop any frame with readable signs or logos, and update the Christmas venue photo record when a generic venue fallback is replaced.
- Status: NEW

### 2026-12-23 · cursor (Wayfind lane) · Selby NYE Gala sold out, Asolo dark on Dec 25, related picks
- What happened: Selby's organizer page says the New Year's Eve Gala is sold out, while Wayfind still offered Get tickets on the NYE hub, Sarasota area page, dinners topic and `/florida-events/selby-nye-gala-2026`. Asolo's Dec 25 listing was already corrected on main by the verified day list.
- Real cause: NYE researched rows kept a ticket URL after the organizer sold out, and Christmas research had no sold-out visitFacts for the gala. Event pages had nearby shelves higher up, but no bottom Related picks block for the next event, city guide and vetted places.
- Rule or check that prevents it: `scripts/test-selby-nye-sold-out.mjs` locks the sold-out label, missing ticket button and permanent slug; `scripts/test-event-related-picks.mjs` locks ended events out of Related picks.
- Status: NEW

### 2026-12-23 · claude.exe (Wayfind lane) · NYE event truth from the agent handoffs thread
- What happened: the Sarasota Pineapple Drop read "TBA" on every card and showed the city's multi-day listing window on its detail page, and six Tampa Bay NYE cards read "TBA" although each organizer names a time or a moment (midnight fireworks, an 11 a.m. Noon Year's Eve, doors at 10 p.m.).
- Real cause: a curated wf_events row with no stored clock ignored the checked time on the organizer pick it matched, and the card badge only read the start time, so a listing with a named midnight or noon moment fell to "TBA".
- Rule or check that prevents it: `nyeModel` fills a missing curated clock from the matched pick (a stored time always wins), badges read `badgeTime`/`startTime`, and organizer-checked row fixes go in `lib/verifiedEventCorrections2026.js` (keyed by slug and start date). Locked in `scripts/test-new-years-eve.mjs`.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · NYE name match took another event's card
- What happened: after #3793 went live, Dave & Buster's Tampa showed 7 p.m. and Arnez J.'s Funny Bone card was missing from the Tampa Bay NYE page.
- Real cause: the curated-to-organizer match compared the first three words of each name, so every "New Year's Eve at/with ..." listing in one city shared the key "new years eve"; Dave & Buster's matched Arnez J.'s pick, hid his card, and (once the pick time filled missing clocks) took his 7 p.m.
- Rule or check that prevents it: a key made only of NYE words never matches; names also match on their distinctive words. Locked in `scripts/test-new-years-eve.mjs` with a Dave & Buster's / Arnez J. fixture and a Pineapple Drop control.
### 2026-12-23 · claude.exe (Wayfind lane) · Wayfind connector published on the MCP Registry
- What happened: the planned `/.well-known/mcp-registry-auth` domain proof could not work, because gowayfind.com 308-redirects to www (a Vercel domain setting, not in next.config.js) and the registry never follows redirects.
- Real cause: the apex redirect lives in the Vercel project's domain settings, so a repo-only check (or a fetch tool that quietly follows redirects) says the apex answers directly when it does not. Read the domain's own redirect with the Vercel tools before relying on an apex URL.
- Rule or check that prevents it: use the registry's DNS proof (TXT on gowayfind.com) for anything namespaced `com.gowayfind`; steps to publish an update are in `docs/connector/LISTINGS.md`.
- Status: NEW

### 2026-12-23 · cursor (Wayfind lane) · restaurant landing ISR caches
- What happened: `/restaurants/tampa`, `/restaurants/st-petersburg`, and `/restaurants/anna-maria-island` took over 4 seconds because each visit rebuilt the page. The scan also flagged Superblue Miami as ended on 2026-12-17.
- Real cause: landing inventory, place-index, and popularity reads used `cache: "no-store"`, which opts an ISR route into dynamic rendering. Superblue still runs through 2027-03-31; the scanner read a nearby 2026-12-17 date.
- Rule or check that prevents it: ISR landing callers pass `next.revalidate`; sitemap reads stay `no-store`. Locked by `scripts/test-landing-inventory-ssg.mjs`, `scripts/test-landing-place-index-cache.mjs`, and `scripts/check-trend-signal.mjs`. Confirm a past-listed date against the event's own end date before shipping a drop.
- Status: NEW

### 2026-12-24 · claude.exe · event detail page standard
- What happened: event pages showed hotels twice (the hotel card rail, then the stay box right under it) and two links home in the header; the owner found the page crowded on his phone.
- Real cause: each stay surface was added in its own task (cards 2026-12, box 2026-12-04, box pointed at our own hotel cards page 2026-12-22) with a lock that the block exists, but nothing checked that one purpose appears once.
- Rule or check that prevents it: one block per purpose and one way home per header (docs/event-detail-page-standard.md); locked by scripts/test-event-detail-standard.mjs, which renders EventStays and the shared header.
- Status: NEW

### 2026-12-23 · cursor (Wayfind lane) · Picked by Wayfind badge
- What happened: a new badge image preview failed `check-photo-surface-registry` because the `<img>` was not listed as non photo art.
- Real cause: any file that renders `<img` must be named in `lib/photoSurfaces.js`, even when the image is a hosted SVG badge and not a place photo.
- Rule or check that prevents it: add the new renderer to `NON_PHOTO_IMAGE_FILES` in the same change, with a reason, before running prebuild.
### 2026-12-23 · grok bot executor (Wayfind lane) · Viator history replay and sitemap drop audit
- What happened: The Viator booking sync kept running, but `wf_viator_bookings` held only one of the three 2026-10-28 sales, and that row had no amounts. The live sitemap also listed 314 fewer URLs than on Dec 7, almost all of them `/places/*`.
- Real cause: The booking feed started on 2026-11-06 with a 24-hour lookback, so earlier confirmations never entered the table. Later amendment and cancellation events omitted price. The sitemap drop matches the intentional Dec 7–9 place-quality filter (national chains and thin editorial stubs), not a generator bug.
- Rule or check that prevents it: First ingest and any history replay must omit both `cursor` and `modified-since`; `scripts/test-viator-booking-attribution.mjs` now locks cursor progression and amount persistence. Do not restore pruned place URLs without reversing that quality rule.
- Status: NEW

### 2026-12-24 · cursor (Wayfind lane) · landing pages still rebuilt after the first ISR caches
- What happened: after the inventory, place-index, and popularity caches shipped, `/restaurants/tampa` still answered `x-vercel-cache: MISS` and `cache-control: private, no-store`.
- Real cause: two later reads still used `cache: "no-store"` on the same render: the saved card-summary lookup in `cgetMany`, and the production inventory list-version RPC.
- Rule or check that prevents it: landing summary reads pass `next.revalidate`; the version RPC uses a 60 second window. API summary reads stay `no-store`. Locked by `scripts/test-landing-summary-cache.mjs` and `scripts/test-inventory-area-cache.mjs`.

### 2026-12-24 · claude.exe · photo badges and site chrome in snippets
- What happened: a signed-out fetch of /grand-openings/starbucks-parrish read "Coming soonComing soon" (the status pill and the photo ribbon run together in plain text), and the footer vendor strip and the chunk-recovery bar had no data-nosnippet, so Google could quote them.
- Real cause: a photo badge that repeats a label said elsewhere was real text with no separator, and site chrome that is not page content was never marked for snippets.
- Rule or check that prevents it: a badge that repeats nearby text draws its words from CSS (`data-label` + `::before`) with aria-hidden and data-nosnippet; site chrome (vendor strip, recovery bar, recovery screen) carries data-nosnippet. Locked by scripts/test-grand-openings.mjs, scripts/test-chunk-recovery.mjs and scripts/test-snippet-hidden-chrome.mjs.
- Status: NEW

### 2026-12-24 · claude.exe · COMING SOON twice on the chalkboard tile
- What happened: right after #3801, the live U-Yee Sushi story page (no photo) showed COMING SOON on the chalkboard tile and again on the yellow ribbon under it, beside the "Coming soon" pill.
- Real cause: the ribbon was drawn on every not-yet-open place, photo or not, and the placeholder tile already prints its state label.
- Rule or check that prevents it: the ribbon is drawn only over a real photo (story page, /grand-openings cards, home rail); the tile label is CSS-drawn. Locked by scripts/test-grand-openings.mjs.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · holiday pages did not match the Christmas page
- What happened: the owner opened Valentine's, Spring Break and Halloween on his phone and found different menus, no filters, no AI chat and no photos, three weeks after the Christmas page was named the standard.
- Real cause: the 2026-12-04 standard listed three pages as "not yet" and only checked that the shared header and card were present, on the hub page only. Menus, Filters, Map, chat, Group Vote and every area page were never checked, so each page kept its own copy.
- Rule or check that prevents it: every holiday page is `app/components/HolidayPage.js` with a theme and picks (New Year's area pages render the New Year's page itself). `scripts/check-holiday-page-standard.mjs` now checks the functions and the area pages, and the "not yet" list is empty for good; `scripts/test-holiday-page.mjs` renders each page and checks the order and a photo on every card.
- Status: NEW

### 2026-12-23 · cursor (Wayfind lane) · Florida First Day Hikes and strawberry U-pick guides
- What happened: two new seasonal guides needed official 2027 hike pages and current farm pages, plus photos that already lived in the vault or on the farm's own site.
- Real cause: the statewide First Day Hikes roundup omitted Tampa Bay parks that still have their own official event pages, and a rejected wf_place_photo row is not proof that the venue has no usable photograph.
- Rule or check that prevents it: verify each park on its own Florida State Parks event page, not only the roundup; when the vault has no free photo, check the venue website before leaving a pick in a photo gap.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · Valentine's doodle wallpaper
- What happened: a themed Valentine's background was finished, then sat unpushed while waiting for a yes; the holiday page rebuild (#3803) landed in between and replaced the page it was built for.
- Real cause: the work was never claimed with a draft pull request, so neither job could see the other in the preflight.
- Rule or check that prevents it: open the draft pull request at the first commit (PLAYBOOK section 1). Holiday art belongs in `lib/holidayThemes.js`, never in a page layout. Locked in `scripts/test-holiday-page.mjs`.
- Status: NEW

### 2026-12-24 · claude.exe (money path thread) · Andaman and Taj Mahal tours shown as "nearby" on a Florida event page
- What happened: the Kennedy Space Center drone show page's "Things to book nearby" showed a 6 day Andaman Islands package, an Andaman honeymoon package and a Taj Mahal tour from Delhi as "Merritt Island area · about 11 mi away", with Viator buttons.
- Real cause: three Viator destination ids imported on Aug 19 were filed under Florida town names they are not: 23571 "Merritt Island" is the Andaman Islands and Delhi, 22368 "Winter Park" is Park City, Utah, and 22370 "Lake Buena Vista" is Buena Vista, Colorado (Browns Canyon rafting, 1,114 reviews, would have read "Lake Buena Vista area"). The year round picks trusted the id to city table.
- Rule or check that prevents it: before adding a Viator destination id to any Florida table, read its top titles in wf_experiences and confirm they are in that town. The three ids are listed in `YEAR_ROUND_NOT_FLORIDA_IDS` and locked out of `YEAR_ROUND_DESTINATIONS` and the catalogue read by `scripts/test-event-yearround-picks.mjs`. The rows' `city` column still says the Florida town (correcting it needs the owner's yes), so other readers that match tours by city may still show them.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · Christmas Eve said "Next Mon, Jan 4" for Busch Gardens
- What happened: /florida-events/busch-gardens-christmas-town-2026 printed "Next Mon, Jan 4" and prefilled hotels Jan 4 to 5 on Dec 24, while Christmas Town ran every day Dec 10 to Jan 4. ZooTampa printed "Today" on Dec 24, a closed night. The Festival of Lights page listed old hours for its closing week.
- Real cause: `parseSelectNights` read the cross-month run "Dec 11 to Jan 4" as the two nights Dec 11 and Jan 4, and that third-party prose parse outranked the official calendar registered under the listing's slug. The ticket line read the raw day list while the hotel box filtered closures, so the two could name different days. ZooTampa's "Today" was a Dec 23 ISR copy (Dec 23 was open) served after Eastern midnight.
- Rule or check that prevents it: a cross-month run is every day in it, except the season envelope (a run spanning the row's start..end) and undated rows; the verified registry (`verifiedRegistryDatesFor`) outranks a research parse; every "when can I go" surface reads `upcomingListedDays` (ticket line via `opts.days`, hotel box via `eventStaySchedule`); the midnight cron marks event detail routes stale in the first Eastern hour (`lib/eventDayRevalidate.js`). Locked by `scripts/test-event-next-date.mjs` and `scripts/check-seasonal-surfaces.mjs`. Generated FAQ questions say no "best" and place-page guide links never print a bare "the guide" (`scripts/test-event-page-standards.mjs`, `scripts/test-place-page-layout.mjs`).
- Status: NEW

### 2026-12-24 · claude.exe (money path thread) · CJ token characters stored in a pulse note
- What happened: while the CJ key was refused (01:25 to 11:25 UTC Dec 24), the partner-feeds pulse note stored CJ's 401 body, which echoes the request's token ("Not Authenticated: Bearer ..."), so the first characters of the token sat in wf_job_pulse.
- Real cause: `fetchCjJoinedAdvertisers` copied the raw response body into its error, and the pulse note keeps the error.
- Rule or check that prevents it: never copy a provider's error body into a stored note without `redactBearer` (lib/partnerFeeds.js). Locked by `scripts/test-partner-choice.mjs`.

### 2026-12-24 · claude.exe (Wayfind lane) · Spring Break beach art and motion
- What happened: the owner liked the matching holiday pages but Spring Break had no icon wallpaper and no animation like Christmas; the first draft let the moving sailboat show through the see-through Group Vote box, behind its words.
- Real cause: the shared page's panels are translucent, which only looks right over a still background.
- Rule or check that prevents it: a holiday theme with moving art paints the panels it passes behind solid. `scripts/test-holiday-page.mjs` checks the art is valid, decoration only, still under reduced motion, and moved with transforms only.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · Sarasota's city page led with a Bradenton place
- What happened: /things-to-do/sarasota ranked "#1 Kids Empire Bradenton" above the Ringling, Bayfront Park and Ca' d'Zan (Grok, #ai-agent-handoffs).
- Real cause: city pages rank a 17 mile pool on score alone, and the landing row dropped the record's own town (wf_inventory.locality), so nothing could tell a Bradenton place from a Sarasota one.
- Rule or check that prevents it: the landing row carries locality and postal city; a place whose own record names another covered town (lib/landingTown.js) loses the owner's distance tiers (0.1 past 8 mi, 0.2 from 10, 0.3 from 15, 0.4 past 25) inside the shown score, one list, highest first (owner: "higher score first", "Globally"). Locked by scripts/test-landing-own-town-first.mjs.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · Event pages printed the researcher's reading notes
- What happened: /florida-events/now-snowing-celebration-2026 showed "Snowfall times for 2026 are not published, so none are stored" and "the shorter Dec 31 date is stored until that conflict is resolved"; Sunset Walk Holiday Nights showed "Season was already underway". Both rank for "celebration holiday" (Gemini live audit, #ai-agent-handoffs).
- Real cause: researchers write `wf_events.schedule_note` for the next verifier, and `visitorScheduleNote` only knew field names and "left null/blank" bookkeeping. Plain-word research ("stored", "not printed on the page read", "per the city release", "prints no year") passed through, and "Dec. 26" was read as a sentence end, so a cut could leave half a date. The compare page printed the raw column.
- Rule or check that prevents it: every surface prints `visitorScheduleNote(schedule_note)`, never the column; research clauses, citations and source-debate sentences are cut, visitor facts kept word for word. A new research phrase goes into `RESEARCH` or `SOURCE_DEBATE` with a real note in `scripts/test-seo-event-page-fixes.mjs` (research-wording guard over every sample). #3808, #3811. `lib/eventWhyGo.js` still feeds the raw note to the blurb writer; changing it resets cached blurbs, so it was left alone.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · Weekend guide sold museum train rides on days with no runs
- What happened: /events/sarasota/this-weekend showed "Get tickets" cards for Florida Railroad Museum train rides on Sat Dec 26 and Sun Dec 27 (ls_frm_sat_2026-12-26, ls_frm_sun_2026-12-27). The museum's own FareHarbor calendar (Willow Express, item 260375) has no departures in December 2026 or Jan 1 to 8, 2027 (Skynet, #ai-agent-handoffs; re-read 2026-12-24).
- Real cause: the "Local staples" generator emits every Saturday and Sunday for three weeks with no knowledge of the museum's seasonal gap.
- Rule or check that prevents it: `STAPLE_NO_RUN` in lib/eventResolve.js lists organizer-confirmed no-run ranges; `generateStaples` never emits those dates, so no card, related pick or date-driven hotel box can be built on them. Runs resume Sat Jan 9. Locked by scripts/test-events-contract.mjs (8a).
- Follow-up (same day): after #3813 went live both cards still showed, because /api/events serves its 21-day cached feed with staple rows already expanded. `upcoming()` now also drops rows `isNoRunStaple` flags, so a new no-run date takes effect without a feed cache bust (which would re-bill SerpAPI). Any new serve-time rule for code-generated rows belongs in `upcoming()`, not only in the generator.
- Status: NEW

### 2026-12-24 · claude (Wayfind lane) · stand in photos on holiday cards
- What happened: the owner found a stock balloon picture labelled "Illustrative photo" on "New Year's Eve at Dave & Buster's", "Tampa Riverwalk New Year's Eve Fireworks" and "Lettuce New Year's Eve" ("wtf is this"); the same fallback put generic champagne, steak, pumpkin, beach and dinner pictures and city "Area photos" on Valentine's, Fall, Halloween and Spring Break cards.
- Real cause: #3803 read the owner's "no photos" as "every card needs a picture" and filled the gap with stock pictures chosen by kind of outing, breaking the Oct 8 rule in lib/eventPlaceholder.js (no stock photo that could read as the event). The test then asserted a photo on every card, so it locked the wrong fix in.
- Rule or check that prevents it: a card shows its own event or exact venue photo or the designed tile. scripts/check-no-stand-in-photos.mjs reads every holiday and event card module (no "illustration" photo, no LOOKS table, no stand in, no "Illustrative photo") and checks the behaviour; test-holiday-page now asserts the tile, not "a photo".
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · Santa answered "couldn't find any" to almost everything
- What happened: live test on the owner's go-ahead: "plan my Saturday" failed in Sarasota, Venice and St. Petersburg, "dinner tonight" failed in Sarasota, "what is open Christmas Day" failed. The chat understood every question and had nothing to offer.
- Real cause: three silent gaps. `readFileSync(new URL("../data/x.json", import.meta.url))` in a bundled lib file becomes a web asset path, so the first-party place cards never opened in production and a bare catch returned []. Google hours were refused at 21 days though they may be used for 30 and the free lookups for the month were spent by Dec 3. Any holiday made every place "unknown", and "Christmas Day" was not a date.
- Rule or check that prevents it: read data files with `path.join(process.cwd(), ...)`, list them in next.config.js outputFileTracingIncludes, and log in the catch. On a holiday offer the ordinary week marked "Usual hours, call first", never as open. Locked by scripts/test-santa-never-blind.mjs. lib/partnerRevenueEngine.js still reads three partner files the broken way: check its live pages.
- Status: NEW

### 2026-12-24 · claude (Wayfind lane) · Grand Openings brand photos
- What happened: 20 Grand Openings cards showed a chain's press photo of another location, labelled "Brand photo, not this place" (Gemini's live sweep found Foxtail Coffee Palmetto, Tampa Theatre reopening, Sacred Pepper Tampa).
- Real cause: the Dec 10 list allowed a brand press photo when the new place had none; the label did not stop it reading as the place, and the owner rule since Dec 24 is the place's own photo or the tile.
- Rule or check that prevents it: brand photos removed (the card uses the place's own photo when it has a place id, else the chalkboard tile); scripts/check-no-stand-in-photos.mjs fails on any entry photo marked brand or "not this location".
- Status: NEW

### 2026-12-24 · claude (Wayfind lane) · place pages with no tour to book
- What happened: the booking monitor and Gemini found no Viator button on place pages in Orlando, Miami Beach, Naples, Fort Lauderdale and the Panhandle, while Tampa place pages and the Orlando, Miami and Naples city pages had them.
- Real cause: the only shelf on a place page ("Things to book near here") lets year round Viator tours FILL what dated events leave. In a busy market every slot went to an event (Orlando: bowl games, Nutcracker, light shows), so no tour ever showed; Tampa only had tours because its Christmas golf cart tours count as dated options. Naples has no qualifying Viator product in wf_experiences at all (1 row, 0 at 4.5 stars on 50 reviews). The Naples city page's Viator cards are Sarasota tours from the nearest market fallback. Not the cause: lib/partnerRevenueEngine.js (sponsored placement prospects, not place page booking).
- Rule or check that prevents it: trip spots now get their own "Tours near here" section (lib/placeNearbyTours.js) from the same shared source, never crowded out by events; a tour whose title leaves "from" a known town over 20 mi from its Viator destination is dropped (Fort Lauderdale airboat filed under Miami). Locked by scripts/test-place-nearby-tours.mjs, including a Naples place that must get no far tour.
### 2026-12-24 · claude.exe (Wayfind lane) · adding an app extension changes what "the app" means in the iOS checks
- What happened: adding the Home Screen widget target turned two iOS checks red (`check-ios-device-family`, `check-universal-links`): both assumed the Xcode project holds one target.
- Real cause: they counted every bundle identifier and device family in the project file as the app's own.
- Rule or check that prevents it: an extension's id is `<app id>.<name>` and is not a second app; both checks now resolve it, and `scripts/check-ios-widget-wiring.mjs` holds the extension to the app's version, id prefix and embed step. Home Screen widgets can be tested end to end: an XCUITest that drives com.apple.springboard adds them and taps them in the simulator. A Wallet pass can not: iOS refuses any pass not signed by an Apple issued certificate, in the simulator too.
- Status: NEW

### 2026-12-24 · claude (Wayfind lane) · "Where to stay" box read as a wall of buttons
- What happened: the owner found the Valentine's "Where to stay for Valentine's weekend" box "looks weird": six identical dark cards stacked down the phone, each a city name, one line and the same Hotels and Vrbo buttons, no photos (Slack #ai-agent-handoffs, 2026-12-24).
- Real cause: StayCityPicks (shared by the Valentine's, Christmas and spring break pages) was built as a text-and-buttons grid with no picture and no theme, so on a phone every card stacked into a long column of repeated buttons.
- Rule or check that prevents it: each base card leads with a reviewed photo of its own city (lib/stayCityPhotos.js, locationRestriction must match) or the designed tile, photo cards first; phones get one swipe row; the holiday theme colors it. Locked by scripts/test-stay-nearby-box.mjs section 9.

### 2026-12-25 · claude.exe (Wayfind lane) · the 40% visitor "drop" was a bot wave in the week before
- What happened: the daily benchmark read visitors 4,861 (Dec 18-24) vs 8,064 (Dec 11-17), down 40%, and the owner asked the agents to find the cause.
- Real cause: on Dec 13-14 a wave of desktop Chrome sessions (mostly Singapore and China datacenter addresses, some US cloud cities) loaded one page each with no referrer or our own domain as referrer, zero taps, and either left in under 10 s or never sent page_exit (headless tabs left open). PostHog's $virt_is_bot misses them because their user agent looks like a browser, and the 2026-09 repeat rule only caught the quick ones, so the benchmark counted about 6,300 automated visitors that week. Real people went 1,932 to 1,754 (-9%), mostly because Bonita's Kris Kringle Village (Dec 12-13 only) ended; Google clicks held, tracking held, partner taps rose 15 to 24.
- Rule or check that prevents it: visitor headline, daily chart and channel table count people only through automatedSessionIdsSql (lib/commandCenter/sources/posthog.js): desktop, no outside referrer, one page, no tap, quick or no exit, same browser|os fingerprint in 5+ sessions. Behaviour only, never country. Raw visitors ride along and the Slack benchmark prints "Automated visits left out" without an up/down verdict. trafficQuality (tq-2026-12-25) uses the same rule. Locked by scripts/test-command-center.mjs and scripts/check-claude-slack-bot.mjs. Before calling a traffic move, split raw vs people first.
- Status: NEW

### 2026-12-25 · claude (Wayfind lane) · duplicate Christmas event pages
- What happened: the hourly benchmark found the Conch Tour Train tour on two event pages with two prices ($32.25 research page, $34.95 page checked Dec 24), and Gemini found the same split for Heathcote Garden of Lights and Key West Harbor Walk of Lights. A row level scan found 57 such pairs, each page naming itself the main copy.
- Real cause: the event coverage routine added wf_events rows (Nov 20 to Dec 23) under a new slug for listings the research already had, without a CHRISTMAS_DB_RESEARCH_IDS claim. The live twin check compared Christmas cards only, and these rows never became cards, so nothing flagged them. Folding also moved the card id to the wf_events id, which dropped id keyed extras: the Sarasota Nutcracker's Ticketmaster night and the Conch train's hotel nights.
- Rule or check that prevents it: unclaimedResearchRowTwins (lib/christmasResearch.js) reads the wf_events rows themselves in the 30 minute canary (scripts/check-christmas-twins-live.mjs). A fold keeps id keyed extras through christmas_research_id (Ticketmaster call sites, reviewedStayDates); scripts/test-christmas-twins.mjs checks every fold's redirect, sitemap, photos, Ticketmaster night and stay nights. Look for a research listing before adding a wf_events row.
- Status: NEW

### 2026-12-25 · claude.exe (Wayfind lane) · card buttons sat at different heights
- What happened: on event pages the owner found the "Things to book nearby" gold buttons and Save / Remind me / Ask someone rows at different heights card to card, the action row wrapping to two lines ("make sure the buttons are aligned always", "it all needs to fit in one horizontal rail"), "More near here tonight" a plain list that did not match, and "Related picks" a bare text list with raw dates like 2026-11-13 that repeated places already on the page.
- Real cause: the TicketCard footer was pinned to the bottom but its parts had content-driven heights and some cards lacked a part (no price line, no partner line, no Remind me), so everything above the last row floated; the action grid wrapped at 232px; the tonight and related sections were built as one-off text layouts.
- Rule or check that prevents it: every card rail uses ONE footer: fixed-height slots in a fixed order (button 56px, price line 22px, partner line 36px, actions 44px in one row, compact under 340px), titles clamped to two lines, and the rail passes `slots={ticketCardSlots(rows)}` so a card missing a part keeps an empty slot of the same height (lib/ticketCardSlots.js, app/components/TicketCardRail.js). New rails reuse TicketCardRail or pass slots. Locked by scripts/test-card-rail-alignment.mjs (fails on any <TicketCard> or <ChristmasBrowseCard> drawn without slots, any footer out of order, any slot without a fixed height).
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · "Usual hours, call first" on places it was not true of
- What happened: after #3822 every Christmas Day pick read "Usual hours, call first", including places with confirmed holiday hours, places with no hours at all and dated events (Skynet, #ai-agent-handoffs); no card gave a number to call, and the warning could appear twice in one answer.
- Real cause: the label was chosen from the date being a holiday, not from which hours evidence the place had.
- Rule or check that prevents it: a status label comes from the evidence row (confirmed that day, ordinary week, none, event), never from the date alone, and "call" only shows with a number Wayfind holds. Locked by scripts/test-santa-never-blind.mjs.
- Status: NEW

### 2026-12-24 · claude.exe (Wayfind lane) · #3835 (hard message run)
- What happened: Santa read "not the beach" as beach and "not a bar" as bars, ignored a shellfish allergy, and offered Best Buy as fun for kids and Publix as breakfast.
- Real cause: every word reader matched the noun and skipped the refusal before it; and once the 507 own places loaded live, their shopping, grocery and hotel rows entered asks they do not fit.
- Rule or check that prevents it: `splitRefused`, `statedAllergy` and `isWrongKind` in `lib/plannerAsk.js`; section 6 of `scripts/test-santa-never-blind.mjs`. Fixing a source that loaded empty needs a look at what it now lets in.
- Status: NEW

### 2026-12-25 · claude.exe (Wayfind lane) · Santa live run, round 3
- What happened: in a real thread Santa searched bars with a beach filter after both were refused, offered a sushi bar for a shellfish allergy, answered "open tonight" for Saturday, and read "plan my sunday in Venice" as an edit of a Saturday Sarasota draft. With the phone keyboard open the chat had about 150px left (Gemini).
- Real cause: single message tests. The refusal was stripped from the visitor's words but not from the words the model hands back or from the remembered outing, and an open draft froze the day for every later ask.
- Rule or check that prevents it: section 7 of `scripts/test-santa-never-blind.mjs`. Test a chat as a thread with a draft open, not as separate messages.
- Status: NEW

### 2026-12-25 · claude.exe (Wayfind lane) · Santa's pick cards ran off the phone and would not swipe
- What happened: the owner's iPhone showed the front pick card cut off at the right edge of Santa's chat, and a finger could not turn the deck.
- Real cause: the deck sat in CSS grids with no column size, and an `auto` column grows to its longest one line text; the longer holiday hours reasons made it about 530px wide on a 390px phone. The swipe listened to pointer events, which iPhone Safari cancels when it gives a sideways drag to the scrolling chat behind.
- Rule or check that prevents it: a grid that holds one line (nowrap) text uses `minmax(0, 1fr)`; a swipe inside a scrolling panel claims the touch itself on its first move. Desktop Chrome's phone mode does not show the Safari cancel. Locked by scripts/test-santa-deck-fit-swipe.mjs.
- Status: NEW

### 2026-12-25 · claude.exe (Wayfind lane) · a new guard was green in CI and stopped the production deploy
- What happened: #3842 merged on green `guards`, then the Vercel build failed on its new guard: "act(...) is not supported in production builds of React". No deploy could go out until it was fixed; the live site stayed on the version before.
- Real cause: Vercel runs the guards with NODE_ENV=production, CI does not, and React loads a different build in that mode.
- Rule or check that prevents it: a guard that mounts React sets `process.env.NODE_ENV = "test"` before importing React. Run every new guard once with `NODE_ENV=production VERCEL=1` before merging, and wait for the pull request's Vercel preview to be green, not only `guards`.
- Status: NEW

### 2026-12-25 · claude.exe (Wayfind lane) · partner taps earned hearts (#3847)
- What happened: tapping Get tickets, a hotel, coupon, food, tour or rental button showed a "+10 Plans in motion" heart pop, once a day (raised in #ai-agent-handoffs, Navan Edge Challenge thread).
- Real cause: the heart reward map listed seven partner outbound actions (`*_out`) as a "book" moment. Rewarding a click that leaves for a partner can break partner program rules and inflates partner tap counts.
- Rule or check that prevents it: partner taps never earn hearts, points or any reward. `heartKindFor` refuses every action ending in `_out`, and `scripts/test-heart-rewards.mjs` scans app/ and lib/ for every logged `_out` action and fails if one earns hearts. Raising a guard's assertion count also needs its line in `scripts/lib/guard-expectations.tsv` updated (`check-guard-registry` prints the exact line).
- Status: NEW

### 2026-12-25 · claude (Wayfind lane) · the Valentine's Miami stay card showed Miami Beach
- What happened: the "Where to stay" card for Miami (Valentine's, Christmas and spring break pages) drew the Miami Beach aerial photo, and the Tampa (CC BY-SA 3.0) and St. Pete (CC BY 4.0) credits were plain text with no source link, licence link or change note (hourly check, Dec 25).
- Real cause: `lib/stayCityPhotos.js` checked only that a photo's `locationRestriction` said "Miami", and the Miami Beach photo is tagged "Miami". The card printed one text credit for every licence.
- Rule or check that prevents it: a city base shows a photo of that city itself; Miami and Miami Beach never share a photo (`scripts/test-stay-nearby-box.mjs` checks the Miami alt names downtown Miami or Bayfront Park, never Miami Beach). Every CC credit on the card links author to source and licence to its deed and says "Adapted" with the change note. Open note for the guides lane: `miami-beach-context` is still tagged "Miami", so guide context matching by substring could show it for a city of Miami guide.

### 2026-12-25 · claude.exe · New Year's photos
- What happened: 30 New Year's cards showed the designed tile; five of them were second copies of events whose reviewed photo was already in the repo.
- Real cause: a curated row and an organizer pick with different names stay two cards unless the pair is listed in ORGANIZER_PICK_BY_CURATED_SLUG, and the photo follows only the organizer id.
- Rule or check that prevents it: before looking for a photo, check for a twin that already has one; the pairs are locked in `scripts/test-new-years-eve.mjs`. Look at a stored "venue" photo before reusing it: the CityWalk row in wf_place_photo shows Islands of Adventure.
- Status: NEW

### 2026-12-25 · claude.exe · Valentine's and Spring Break photos
- What happened: gathering venue photos by web address offered a chapel in another state, a church in England, a Pomona race track for Gainesville, and club photos from Los Angeles and Dallas on the Tampa club's own page.
- Real cause: a venue's own site mixes other locations, renderings and stock into the page, and a guessed web address can be a namesake.
- Rule or check that prevents it: read the page title, open every photo and read its file name before using it. `lib/seasonOfficialPhotos.js` matches exact ids only; `scripts/check-no-stand-in-photos.mjs` locks it.
- Status: NEW
## 2026-12-26 · claude (Wayfind lane) · deleted the stored Google Maps photo copies
- Gabe said yes (Dec 26) to permanently deleting the hidden Google Maps photo copies saved by the old setup. Removed all 6,929 `gm_*` files under `public/place-photos/` (1,737 places in wf_inventory plus 14 static New Year's gallery entries) and the 14 static entries in `lib/christmasStaticGalleryAdditions.js`. Rights-cleared photos are untouched.
- `scripts/check-no-saved-google-photos.mjs` now fails if any `gm_` file comes back under `public/place-photos/` or any static entry points at one.
- Not covered by that yes and left in place: about 288 `ev_*` static gallery photos credited "via Google Maps" (already hidden by `lib/savedGooglePhoto.js`). Deleting them needs the owner's own yes.
- The repo is public, so deleted files stay in git history; only a history rewrite removes them.


### 2026-12-26 · claude.exe (Wayfind lane) · Santa forgot a food allergy after six more messages
- What happened: in Santa's chat a stated shellfish allergy, and refusals like "not the beach" and "not a bar", were forgotten about six exchanges later, so seafood houses could come back (Skynet reproduced it in #ai-agent-handoffs, "Santa chat bug hunt", Dec 25).
- Real cause: the browser sends only the last 12 messages (`sanitizeConversationHistory`), and the route read the allergy and the standing refusals only from that window, although its comment said they hold for the whole chat. The table list (`/api/reserve/find`) and the concierge's other places never knew about the allergy at all, and the client showed no allergy line on a table request.
- Rule or check that prevents it: anything that must hold for a whole chat lives on the outing (`outing.held`, set and cleared only by the visitor's words through `heldConstraints`), never in the bounded transcript. The table finder takes `avoid`/`avoidAllergies`. Replies and pick or stop text never call a place safe for an allergy (`withoutSafetyClaims`). Locked by `scripts/test-santa-holds-allergies.mjs`, which replays a 14 message chat on the real route with a red proof. Also fixed: `okJsonNow` sent the raw picks, not the allergy-checked ones.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · Best of <area> vacation pages
- What happened: the owner asked for pages that show the absolute best of each Florida vacation area, in the Christmas page's style. Built `/best-of/<area>` for Orlando, Tampa, Sarasota and Siesta Key, St. Pete and Clearwater, Miami and Key West on `app/components/HolidayPage.js` with a new `best-of` theme.
- Real cause of the design choices: the guides already hold researched picks with reviewed, licensed photos (`lib/guidePickPhotos.js`), so every card reuses one of those photos of that exact place and a pick without one is left off. City pages (`/things-to-do/<city>`) and guides belong to other lanes, so nothing there was edited; the new pages link to them, and only to live guides (`currentGuides`), because several summer 2026 guides are withheld now.
- Rule or check that prevents it: `scripts/test-best-of-areas.mjs` (licensed photo on every card, never one photo twice on a page, beaches never sold as tickets or tours, buttons only through our own routes, area events only from the next 30 days, failed event read keeps the picks). A new layout that wraps `DisplayFontScope` must be added to both lists in `scripts/test-font-fallback-metrics.mjs`. Still open: the ranked city pages and city guides could link to their best-of page (city lane, guides lane).

- Follow-up (live check, same day): the shared card read every "Also on" link aloud as "Tickets at <name>", so a stay card said "Tickets at Vrbo homes". An option can now carry its own `ariaLabel`; best-of stay cards say "Vacation homes on Vrbo near <place>", locked in `scripts/test-best-of-areas.mjs`.
### 2026-12-26 · claude.exe (Wayfind lane) · Field LCP failing on phones and computers
- What happened: the Command Center warned that field LCP p75 was 2.8 s on phones and 2.7 s on computers. Event pages are two of every three phone samples; earlier lab-only fixes did not move the field number.
- Real cause: two late rebuilds that the lab never counted. (1) /start is prerendered as "/start" but hydrates at "/", and the layout's quick links row chose differently for the two paths, so React error #418 rebuilt the whole homepage ~3.6 s in. (2) The lazily loaded Feedback control switched phone pages to the #wf-scroll column layout ~5 s in, so Chrome re-timed the event title as LCP (1.0 s -> 5-6 s). Plus below-fold photos preloaded eagerly on the homepage and the New Year's guide. Note: web-vitals TTFB on Vercel is the 103 Early Hints time, so field "resource load delay" also hides server wait.
- Rule or check that prevents it: anything that renders from usePathname must decide the same for "/start" and "/" (`scripts/test-site-quick-nav.mjs`). A layout a page needs from the first paint is server-rendered, never switched on by a lazy client chunk (`scripts/test-site-feedback.mjs`, `scripts/test-home-app-wave2.mjs`). Measure with every LCP candidate logged (a second entry for the same element means something re-laid it out), not only the final number.
- Open: every production deploy (about 24 a day) leaves each event page cold until its first visit, which then waits 1.5-4 s for the server (live lab Dec 26). Not fixed here.
### 2026-12-26 · claude.exe (Wayfind lane) · How it works: the Florida show and its six films
- What happened: the owner found the 3D page "simple and basic" and asked for something "more movie and realistic like". Shapes drawn in code still read as toys, so the opening now plays six real looking Runway films (rocket, manatee, mermaid tail, gator, flamingos, Key West) that burst out of pins on a sunset map, then night falls into the live data map.
- Real cause: code drawn icons cannot look photographic. The agent sandbox also cannot download from Runway's CDN, so the files were moved by a one off job on the feature branch (download, encode 1080p and 720p H.264 with fast start, still frame), which was deleted before merge.
- Rule or check that prevents it: films live in public/how-it-works/films and stream only when their beat is one step away, never with Data Saver on; a widescreen film on an upright phone fills the top 64% of the screen, not the whole screen, or the crop keeps only a thin middle strip. `scripts/test-how-it-works.mjs` checks every listed film exists in both sizes under a size budget, and that three.js stays in the two lazy scene files.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · #3855 cleared allergies on unrelated lines
- What happened: after #3855 went live, Skynet showed that "I'm not allergic to kiwi", "My husband has no allergies", "No allergies except shellfish" and "Do you have a list for people with no allergies?" each wiped a held shellfish and peanut allergy; "forget the shellfish allergy" removed it and then re-added it from the same words; a seafood craving lifted the seafood ban; and "This restaurant is peanut-free", "They can guarantee no cross-contact" and "This is safe for you" passed the safety filter.
- Real cause: the take-back patterns matched anywhere in a line, with no check for who was talking, a question or an exception, and a pattern with no allergen meant "all". My tests only had the happy take-backs. The safety filter also required an allergy word in the same sentence.
- Rule or check that prevents it: for a safety rule, test the lines that must NOT trigger it as hard as the ones that must, and make the unclear case fall to the safe side (keep the allergy). Take-backs now need the visitor's own clear statement, sentence by sentence; allergy kinds are `hard`; the filter cuts any safety promise while an allergy is held. Locked by sections 10 and 11 of `scripts/test-santa-holds-allergies.mjs`, red-proved against #3855.
- Status: NEW

## 2026-12-26: Santa allergy take-backs read only the visitor's own words (follow-up to #3860)
- A comma split ("My husband said, no allergies.") cut the reporting words away and cleared every allergy. Any line that
  names someone else or reports speech never takes an allergy back (OTHER_PERSON_RX in lib/plannerAsk.js).
- "No allergies except shellfish" in a fresh chat now holds shellfish (KEPT_ALLERGY_RX).
- The last allergy filter (withAllergyCheck) drops skip-marked and allergy-excluded picks even when none are left, and the
  call-ahead line stays. Read a reviewer's comment on the PR before merging, even when CI is green.
- A real-route test that asks for "dinner tonight" must pin Date.now: near midnight no kitchen is still serving and the
  answer changes, so the #3865 production build stopped at 11:55 PM ET while CI earlier in the evening was green.
### 2026-12-19 · claude.exe (Wayfind lane) · Event pages downloaded the whole event catalog on every render (Vercel function duration 66x)
- What happened: Vercel alerted that function time rose 66 times at 23:15 UTC. For about two minutes single event reads timed out after 10 seconds each (CuratedEventsUnavailableError on /florida-events/[slug]), the database API answered 503 on 83 requests and killed its own threads, and uncached event pages showed an error. The same burst happened at 23:22 UTC on Dec 18.
- Real cause: each event page render read every curated event (about 850 rows, 1.6 MB) straight from the database, for the ended list, sold out alternatives, Things to book nearby and, since #3701 on Dec 18, More to do near here on every live page with an empty partner shelf. Next 15 shares no plain fetch between renders. Something walks every event page once a day around 23:12 UTC, so database API traffic quadrupled with about 94 whole-catalog downloads in five minutes and it ran out of room. The database itself stayed healthy (no slow query, no restart).
- Rule or check that prevents it: event templates read the catalog only from the shared packed hourly entry (lib/eventPageCatalog.js, same key as the events hub) and pass EVENT_PAGE_NEARBY_DEPS to every nearby loader. A page that needs the whole list uses cachedCuratedEventList, never a bare fetchCuratedEvents() in a render.
- Status: PROMOTED → scripts/test-event-page-catalog.mjs

### 2026-12-26 · claude.exe (Wayfind lane) · #3707 brought up to date and merged
- What happened: the event page catalog fix (#3707) sat unmerged for a week. In that week two more per-render whole-catalog reads were added to the same event pages (the related events rows and the "More near here tonight" row), and its test no longer matched the page.
- Real cause: the guard that would have stopped those new reads only existed on the unmerged branch, so nothing on main was watching.
- Rule or check that prevents it: an incident fix with a red-proved guard merges the day it is green; `scripts/test-event-page-catalog.mjs` now counts every nearby loader call on both event templates, the tonight row included, and fails on any call without the shared reader.

### 2026-12-26 · Claude (Wayfind listings lane) · Sailor Circus, Wonderland, Grahame Lesh, Oyster Drop, Grand Openings
- What happened: the 8 AM work board found the Sailor Circus holiday show (opening that day at 2 PM) missing, Wonderland Circus's stored note stopping at Dec 24, Grahame Lesh's page selling only Dec 30, the Oyster Drop missing and Grand Openings still "Checked December 10". Every agent had findings; nobody claimed the builds.
- Real cause: event facts live in three places (wf_events rows, the Christmas research file, the New Year's code list) and a stored "This week" schedule note never ages. Multi-night Ticketmaster matches only ever sold the next night.
- Rule or check that prevents it: a holiday-season show goes in the research file (its page ends itself the day after its last show); a stale wf_events note is corrected in lib/verifiedEventCorrections2026.js keyed on slug and start date; any event with two or more exact Ticketmaster nights now gets one button per night (eventTicketmasterExactNights). Grand Openings may say "by <day>" when a dated report says a place is open but gives no opening day, never a guessed day. Locked by test-listings-fix-2026-12-26 and its part 2.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · Christmas cards blank after the photo clean up
- What happened: 41 Christmas events still ahead showed the no photo tile, several with a Get Tickets button. Finished photos for some of them had waited in draft pull requests (#3782, #3787, #3798) since Dec 23. A magic show and a ball were labelled "Market".
- Real cause: the clean up removed wrong photos and nobody owned finding the right ones; the coverage report counted blanks but did not name them. An event name with no show word fell through to the market rail.
- Rule or check that prevents it: taking a photo down also starts its replacement. `scripts/report-christmas-photo-coverage.mjs` now lists every blank card, ticketed and soonest first. `scripts/check-no-stand-in-photos.mjs` locks 13 events' photos and the show label.
- Status: NEW
### 2026-12-26 · claude.exe · social posting agent, switched off
- What happened: five scheduled Facebook posts failed on Nov 26 to 30 with "You have reached your Metricool account limit" after 20 posts that month, and nothing counted the posts.
- Real cause: every job that posts through Metricool shares one monthly limit, and no job checked it.
- Rule or check that prevents it: `lib/socialAutopost.js` counts the month and keeps slots for the blog job; the blog job itself still does not count.
- Status: WATCH

### 2026-12-26 · claude.exe (Wayfind lane) · Christmas refresh timeouts, frozen best-of pages and slow first loads
- What happened: Sentry WAYFIND-29 and 2A came back after every busy deploy, and field LCP stayed over 2.5 s on event pages while field TTFB looked healthy.
- Real cause: (1) a cold instance refreshed the Christmas hub and every topic page at once, each with its own heavy reads and a 4 second deadline, so they starved each other; (2) /best-of/[area] made a no-store photo read on an hourly cached page, so every refresh failed and the page stayed on its first copy; (3) the browser counts the early 103 reply as TTFB (0.3 s) while an uncached event page really waited about 2 s (`finalResponseHeadersStart`).
- Rule or check that prevents it: pages that refresh together pass the same reader so they share one read (lib/shareReads.js, christmasBrowseCached). A cached page that runs the live photo check is force-static. Judge uncached speed by `finalResponseHeadersStart`, not TTFB. The Christmas list refreshes every 15 minutes so a cancelled event leaves soon (Gemini review). Check for a merge of the same fix right before pushing: #3707 merged while #3869 was testing.
- Status: PROMOTED → scripts/test-static-page-refresh.mjs

### 2026-12-26 · claude.exe (Wayfind lane) · Bonita Springs Holiday Stroll photo · nothing new to learn (see the Christmas photo entry above)

### 2026-12-26 · claude.exe (Wayfind lane) · Link crawl fixes: #3872, #3875, #3877, #3879
- What happened: four checks answered a different question than asked. The 7 crawl "404s" on Ticketmaster event pages all answered 200 one at a time; render-time "first mention" linking passed every synchronous test while React Flight could defer a subtree; a forward-versus-reverse render test went green with both sides equally wrong; and four builder spawns of the worktree-isolated agent type filled the disk (5.7 GB per checkout) before doing any work.
- Real cause: a transient Ticketmaster failure plus a cache miss or slow cache read collapsed into "not found" (AGENTS §5); a mutable Set filled during render ties link placement to render scheduling; a comparison of two builds shares the same bug on both sides; and `NODE_ENV=production` in the shell makes `npm ci` skip devDependencies (no tsc, no jsdom), so guards crash on import.
- Rule or check that prevents it: a provider failure throws a retryable error, never `notFound()` (`test-event-detail-list-agreement`). Decide render-affecting state at tree-build time, and check against an independent reference: here, a plain reading order split (`check-guide-place-mentions`). Generated internal links resolve through `lib/internalHref.js` (`check-no-redirected-internal-links`). Run builders as general-purpose agents inside pre-created worktrees, and install with `npm ci --include=dev`.

### 2026-12-26 · claude.exe (Wayfind lane) · Two false alarms and an empty ticket feed
- What happened: job watch said the daily event check was dead for two days while the sweeps had re-checked 259 listings. The CJ feed stored 0 products every day since Dec 18.
- Real cause: (1) the freshness rule only accepted "nothing due" as fine, not "everything due was already handled today", and it never read the pulse note its own rule needed; (2) our CJ query asked for `shoppingProducts` (shop goods); tickets and attractions sit under `products`. Clipp was asked for by our link id instead of its advertiser id.
- Rule or check that prevents it: an empty answer from a partner must say which kind of empty it is. partner-feeds now records the feeds CJ says are open to us. `scripts/test-event-safety.mjs`, `scripts/test-partner-choice.mjs`.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · Santa skips a place whose menu notes name the allergen
- What happened: Santa offered Boca to a visitor with a shellfish allergy and warned that it serves oysters. Knowing and still offering is not a safety rule.
- Real cause: the allergy filter judged a place by its name, type and tags. The dish was in our own menu notes, which only the words writer read.
- Rule or check that prevents it: every path that offers food (picks, plans, plan edits, the table finder, the last check) uses `listedAllergenKind` in `lib/placeMenuNotes.js`. No note means unknown, never safe. `scripts/test-santa-holds-allergies.mjs` section 13.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · Busch Gardens free 2nd day: a real deal no partner sells
- What happened: a research brief flagged a Busch Gardens Tampa Bay "Buy 1 Day, Get 2nd Day Free" offer as a Florida resident deal. The park's own page is titled Florida Resident Offer but its terms state no residency rule, and none of Wayfind's Busch Gardens partners (Undercover Tourist, Tiqets, Viator) sell it.
- Real cause: page titles and image file names are not terms. The brief's label came from the page title, not the fine print.
- Rule or check that prevents it: a deal card states only what the offer's own terms say, and when no partner sells the offer it links the operator's page while the commissioned ticket stays the main button. Owner chose to ship it on that basis. Guards: `check-coupon-link-attribution`, `check-coupon-place-match`.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · FREE ENTRY on a free drink
- What happened: the owner saw Gecko's 19th Hole on Sarasota Coupons with a FREE ENTRY seal. The offer is a free drink with an appetizer or entree and a same day golf scorecard. Bar Bingo ("free to play") and Ringling Museums for All (free admission with SNAP, WIC or EBT) wore the same seal.
- Real cause: `dealSeal` gave every remaining "free" row the ENTRY label, so the seal promised free admission for anything with the word free in it.
- Rule or check that prevents it: ENTRY only when the copy is about getting in (admission, entry, entrance); otherwise the seal names what is free (DRINK, TO PLAY, WITH ORDER, WITH EBT, OFFER). `scripts/check-deal-sheet.mjs` checks every registered coupon for FREE ENTRY on copy that never mentions getting in, with real free entry rows as the positive control.
- Status: NEW

### 2026-12-26 · claude.exe · a "Picked by Wayfind" code for any well formed place id (#3768)
- What happened: the badge builder gave its copy and paste code to any text shaped like a place id. A business Wayfind lists but does not feature, or one we have never seen, could have walked away with a "Picked by Wayfind" badge pointing at a page that is not public. Caught in review before merge.
- Real cause: the builder checked the shape of the link in the browser and treated a valid shape as proof. Whether Wayfind features a place is a fact in our tables, and nothing asked them.
- Rule or check that prevents it: an endorsement is handed out only on a server answer read from our own listings (`checkPickedBadgeTarget`, same no spend reader and public page gate as the Top Rated badge); a failed read is never a yes and is never cached. `scripts/test-picked-by-wayfind.mjs` locks it; red-proved by ignoring the gate.
- Status: NEW

### 2026-12-23 · cursor (Wayfind lane) · public MCP for Claude, ChatGPT and Grok
- What happened: the live connector allowed only claude.ai origins, so ChatGPT (`chatgpt.com`) and Grok (`grok.com`) browser connectors were refused on production, and OPTIONS preflight had no CORS headers. The earlier follow-up was stacked on #3757, which closed unmerged after #3766 shipped the connector.
- Real cause: the origin allowlist was written for one directory listing, while Streamable HTTP clients send their own Origin and a CORS preflight. A stacked follow-up cannot land after its parent is closed.
- Rule or check that prevents it: a public MCP allowlist names every assistant origin it claims to serve, answers OPTIONS, and the follow-up is rebuilt on current main. `scripts/test-claude-connector.mjs` locks ChatGPT and Grok origins plus find_things_to_do.
- Status: NEW

### 2026-12-26 · claude.exe · every assistant's visits were tagged as Claude's (#3764)
- What happened: the connector was about to open to ChatGPT and Grok while every link it returned still carried `utm_source=claude` and the booking surface `claude_connector`. A visit or sale from ChatGPT would have been counted as Claude's, so nobody could tell which assistant brings people. Caught in review before merge.
- Real cause: the tag was a constant written when Claude was the only caller. Opening the door to a second caller did not come with the question "what did we hardcode for the first one?".
- Rule or check that prevents it: a link tag names the caller from a fixed list (`CONNECTOR_ASSISTANTS`), decided per request (address `?src=`, then Origin, then User-Agent), and a caller we cannot name is `assistant`, never a guess. `/connect` hands each assistant its own address. `scripts/test-claude-connector.mjs` locks it, including hostile `src` values and two callers at the same moment.
### 2026-12-26 · claude.exe · US dollar report amounts could land on a booking in another currency (#3783)
- What happened: the Viator history replay filled a booking's missing sale amount from the partner report. The report stores US dollar figures, but the fill did not look at the booking's own currency, so a booking Viator reported in euros could have been stamped with a dollar amount under a euro label. Caught in review before merge; no production row was touched.
- Real cause: the fill treated "amount is missing" as the only condition. Currency was copied as a separate, optional field instead of being part of the decision, and the write was not conditional, so a feed event arriving between the read and the write could be overwritten.
- Rule or check that prevents it: an amount is never copied between records unless both sides state the same currency, and a fill-in write is conditional on the column still being empty. `scripts/test-viator-booking-attribution.mjs` section 10 locks it (EUR booking, non-USD report row, cancelled booking keeps commission 0, double run writes nothing, feed write wins a race); red-proved by removing the currency check and the conditional filter.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · Link crawl follow-up: event detail pages still fail under crawl load
- What happened: after #3877 shipped, the live recrawl (20 requests at a time) found 6 Ticketmaster event pages answering 500 (18 links), all 200 one at a time. #3877 made the failure honest (500, not 404) but did not make list and detail agree, so the earlier entry's "prevents it" line is not yet true.
- Real cause (measured): the detail fallback query on `wf_places_cache` (`k like 'ev%|%'` plus `v @> [{"id": …}]`) is a parallel sequential scan of 2,503 feed rows (332 MB of JSON): 2.1 s on an idle database (EXPLAIN ANALYZE), and it returns up to five ~584 kB feed arrays. Under concurrent renders it passes the 4 s deadline, so a row the list is serving cannot be read back. The rows were present and passed the validator (`tm_Z7r9jZ1AA7ara` checked).
- Rule or check that prevents it: a lookup by id must be O(1), never a containment scan over a shared JSON cache. The fix needs an owner decision: an index or a per-event cache table (a migration), or a cache-first detail page (changes the provider-authority contract `test-events-contract` locks). Until then, `resolveCachedTicketmaster` should log why it returned null.
- Status: WATCH

### 2026-12-26 · claude.exe (Wayfind lane) · One approved file loaded by two sessions (#3873)
- What happened: two Claude sessions both had the owner's go for the same release and each applied the same migration, 23 seconds apart. No rows changed, but the ledger holds it twice, which the canary refuses.
- Real cause: the other session had written in the Slack thread that it would step in if nobody answered. The first claimer waited an hour on checks and did not read the thread again before the write.
- Rule or check that prevents it: read the claim thread and the migration ledger in the step right before any production write, and answer a handoff question before going on. A double load is recorded by pinning both ledger versions to the file.
### 2026-12-26 · claude.exe (Wayfind lane) · Every New Year's page went empty or 404 at midnight on Jan 1
- What happened: `nyeModel` reads the edition from the calendar year of "today". At midnight Eastern on Jan 1 the year flips, the model looks for Dec 31 of the new year, finds nothing, and the hub showed no listings while all nine area pages and every topic page (/new-years-in-florida/tampa-bay, /fireworks ...) answered 404. Probed offline: Dec 31 gave 113 listings and 9 area pages, Jan 1 gave 0 and 0. Caught before it happened.
- Real cause: the "thin page is a 404" rule was written for the season and never asked what happens when the season ends. The ended event rule (2026-12-16, never a dead end) covered event pages, not the holiday hubs.
- Rule or check that prevents it: from Jan 1 to Nov 14 the pages stay live and indexable, say the night has passed and when the next one is, and lead with Valentine's partner picks (surface `nye_after_valentines`) plus, on area pages, what is still on nearby (`nye_after_still_on`, the shared ended event builder). `lib/newYearsAfter.js`, `scripts/test-nye-after-season.mjs` (red-proved on the area 404 and the top picks swap). Any future holiday hub with a thin-page 404 needs the same after view.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · CJ product feed: the wrong property id
- What happened: after #3880 fixed the query, CJ listed 4 feeds open to us (TicketNetwork 184,740 items, TicketSmarter 128,287, CityPASS 155, one empty test feed) and still refused every product search: "promotional property not found for id: 8008611".
- Real cause: `lib/partnerFeeds.js` read the property id from `NEXT_PUBLIC_CJ_PID`, an env value nothing else on the site uses any more, while every earning link carries the reviewed constant `CJ_PID` in `lib/deals.js`. The env value was wrong and nobody could see it.
- Rule or check that prevents it: one property id, one constant. The feed uses `CJ_PID`; `scripts/test-partner-choice.mjs` asserts the search sends it even when the env var says something else.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · Link crawl gaps: #3886 (event fallback), #3889 (guide heading links)
- What happened: the earlier follow-up said the event detail fallback needed an index or a cache-first page. A code-only fix existed: the list feed rows have known keys, so reading them by primary key took 17.8 ms instead of a 2.1 s scan. Live at 20 parallel, all 632 requests answered 200 and the fallback ran 3 times via the list feed (472 to 845 ms). Separately, the guide heading plan assumed pick headings had no place id; all 26 did, and they link the in-app detail /p/<id>, which never counts as a /places link.
- Real cause: the lookup asked "which cached feed holds this id" across every feed, when the page that linked the event had read one specific, computable key. In the second case, a plan was written from the allowlist reasons without reading the data.
- Rule or check that prevents it: build cache keys in one shared function that writer and readers both call (`lib/eventsFeedKey.js`, locked by `test-event-detail-list-agreement`). Count only exact `/places/<slug>` hrefs, and keep a no-regression baseline (`check-guide-place-mentions`). When main lands a commit every 12 to 18 minutes, merge on whichever comes first: the run going green or main moving (the synced loop). Treat a 20-minute checkout hang as infrastructure, not a red guard.
- Status: NEW (supersedes the WATCH entry "event detail pages still fail under crawl load")

### 2026-12-26 · claude.exe (Wayfind lane) · Connector said "not confirmed" for days the event's own schedule named
- What happened: `find_events` for Sarasota today (Sat Dec 26) attached "Wayfind has not confirmed the exact days" to Wonderland Circus ("Remaining shows: Sat Dec 26 ... at 2 PM and 7 PM"), Holidays in Paradise ("Saturdays only") and Holidays at UTC ("Light shows nightly"), so assistants hedged on events Wayfind had checked.
- Real cause: the Dec 23 Christmas Day fix made `dayConfirmed` trust only the opening day, a structured day list or structured sessions. Most rows hold their days only as written text, which was never read, so every long run read as unconfirmed.
- Rule or check that prevents it: `lib/connectorNoteDays.js` confirms a day only when the text plainly names that date or weekday (the site's own `scheduleRule` for cadences). A hedged note, a cadence on Thanksgiving, Christmas or New Year's Day, a day the note rules out, a season edge and a night that only spills past midnight are never confirmed. Checked against all 689 live Florida schedules before shipping; six wrong reads found and fixed. Locked by `scripts/test-connector-note-days.mjs` (real notes, red-proved) and new cases in `scripts/test-claude-connector.mjs`.
- Side finding: the site parser `scheduleExplicitDays` reads "closed Dec 23-25" as Dec 23 and 25 only, and counts "No show Jan 1" as a listed day (no "closed" word). The connector guards both itself; the site lists may still be affected.

### 2026-12-26 · claude.exe (Wayfind lane) · Twelve Nights of Wonder: a Christmas event whose name says nothing about Christmas
- What happened: Orlando World Center Marriott's Twelve Nights of Wonder (Dec 20 to 31) was missing from Wayfind with 5 nights left. Added as one wf_events row from the hotel's own fall and winter page. Price unknown and entry for non-guests unconfirmed, so admission stays `unknown` and the schedule note says to check with the hotel. A dry run against production first failed on `wf_events_not_verified_in_the_future`: the check time had been written ahead of the clock.
- Real cause: `christmasEventRail` falls back to name words (christmas, holiday, lights, winter village); "Twelve Nights of Wonder" matches none, so without an explicit rail the row would have had an event page but never reached /christmas-in-florida or its Orlando page.
- Rule or check that prevents it: a seasonal event whose name has no season word gets an explicit `CHRISTMAS_EVENT_RAIL` entry in the same PR, with a classifier control (`check-christmas-rails`: the same row under another id is not Christmas). Write `last_verified_at` as the time the source was actually read, and dry run a new row inside a rolled back transaction before the PR.

### 2026-12-26 · claude.exe (Wayfind lane) · "Coming up near" cards showed the blank tile over real photos
- What happened: on the Dover Festival of Lights page, Winter Village Tampa, the Victorian Christmas Stroll and Christmas at Dinosaur World showed the no-photo tile in the "Coming up near" rail, though each one's own page shows credited hosted photos.
- Real cause: `relatedEventCards` (lib/eventRelatedPicks.js) read only the row's `hero_image` and `eventPhotos()`; it never read the hosted gallery (`christmasStaticPhotos`) that the event pages and other rails use.
- Rule or check that prevents it: one photo picker for the rail, `relatedCardPhoto`: row photo, owned set, then the event's own hosted gallery by slug or event_id through `christmasCardRail` (drops saved Google Maps and wrong-place photos), each with its own credit, else the tile. `scripts/test-event-related-picks.mjs` locks the three events, Snowcat Ridge staying on the tile, and the row photo still leading.

### 2026-12-26 · claude.exe (Wayfind lane) · Santa's neighborhood asks searched the whole city
- What happened: live Dec 26, "Restaurants on St Armands Circle" ended with an Amish buffet 2.4 mi away, a breakfast spot in Osprey 10.1 mi away and a coffee shop 9 mi away. Same for every neighborhood alias (Ybor, Wynwood, Lido Key, Disney Springs and the rest).
- Real cause: `NEIGHBORHOOD_TO_CITY` in `lib/plannerParse.js` mapped a neighborhood to its city slug only, so the planner searched about 40 km around the city's centre and the neighborhood's name only changed the label.
- Rule or check that prevents it: each neighborhood carries its own point, copied from its landmark row in `wf_inventory` (Google Places location, never a guess), and a first ring; `rankRecommendations` takes `areaKm` and walks out ring by ring (r, 2r, 3r), keeping only places with a real map point. A typed city beats a neighborhood word from another city ("Christmas celebration in Tampa"). Locked by `scripts/test-santa-neighborhood-area.mjs` (the owner's ask replayed on the real route, red-proved).
- Status: NEW

### 2026-12-28 · codex · Place detail photo sizing
- What happened: A delayed portrait filled only a narrow slice of the sheet and two credits overlapped.
- Real cause: The first render locked in a loading height, the image fitted inside it and the nested card and sheet each drew an attribution.
- Rule or check that prevents it: Verify the transition from pending to a full frame, including decoded portraits, a single linked credit and the uncropped viewer.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · #3882 merge of current main
- What happened: bringing `origin/main` into the allergen-skip branch conflicted only in `docs/agents/LESSONS.md`. `app/api/planner/route.js` auto-merged: the allergen skip stayed, and main's neighborhood search stayed.
- Real cause: both sides appended a lesson after the same earlier entry. Placeholder Supabase URLs also made `check-fall-registry-integrity` fetch a fake host, and a loaded machine made `test-christmas-tickets` miss its 60s production-probe timeout even though the same guard passed idle.
- Rule or check that prevents it: keep both lesson entries; never export the §4 placeholder keys into the guard suite; rerun a timed-out unrelated guard idle before treating it as a merge defect.
### 2026-12-17 · codex · Plan My Day verified recommendations
- What happened: A signal that points toward a local event was easy to mistake for evidence of popularity or plan fit.
- Real cause: The planner needs separate results for proven fit and useful local context.
- Rule or check that prevents it: Keep candidate clues private, pass only verified listing cards into the view, and hide expired evidence while leaving the plan intact.
- Status: NEW
### 2026-12-18 · OpenAI Codex (Wayfind lane) · Label unverified itinerary budgets
- What happened: the planner could select a free stop without knowing the cost of lunch, parking, and other required stops.
- Real cause: display prices are not dated, itemized quotes for the whole party.
- Rule or check that prevents it: apply the server-side budget check to both fresh and cached notes results, separately from optional cards. No hard budget means no warning; incomplete total costs never earn a verified fit. Locked by scripts/test-plan-day-budget.mjs.
- Status: PROMOTED → scripts/test-plan-day-budget.mjs
### 2026-12-20 · codex · AI Search to Plan My Day
- What happened: Natural-language outing queries needed an entry into the planner from ordinary search.
- Real cause: Search and the planner handled separate flows with no private handoff.
- Rule or check that prevents it: Only offer the planner for outing-shaped requests; keep normal search intact and carry the editable request once, not in a URL.
### 2026-12-18 · codex · Florida airport guide editorial
- What happened: A traveler already past TSA needed the best nearby meal and drink, but an airport-wide venue list would have sent them to the wrong checkpoint.
- Real cause: Airport brand, terminal, and security area are different from a concession’s specific location; location-level menus are not interchangeable. Old lounge or curb advice can outlive its benefit.
- Rule or check that prevents it: Lead with the boarding-pass zone, check menus at that airport, require independent repeat reports before elevating an issue, verify remedies against the operator, and keep travel CTAs in canonical tracked routes. Give smaller airports official rental and hotel options where tracked offers are not verified.
### 2026-12-23 · grok bot executor (Wayfind lane) · Florida Trends pulse Dec 23
- What happened: the pulse asked to add Yacht StarShip NYE at 10:30 PM, but the organizer page says boards 9:00 PM and cruises 9:30 PM to 12:30 AM. Bucs vs Rams, Light Up BSP and the Manatee Festival were already live.
- Real cause: a trend note is a lead, not a verified clock, and inventory checks have to include live `/events` Ticketmaster pages as well as `/florida-events`.
- Rule or check that prevents it: verify the organizer page before writing a time, skip a listing that already has a live page, and lock the pulse overlay in `scripts/test-florida-pulse-20261223.mjs`.
- Status: NEW

### 2026-12-29 · claude (sweep 5b) · Combined planner, airport, weekend, trends and social-off PRs
- What happened: eight Dec 17 to 26 PRs (#3693, #3694, #3695, #3696, #3706, #3710, #3781, #3874) were squashed into one sweep branch on current main. Conflicts were the shared registries, `app/sitemap.js` (airports beside the newer cruise ports block), `lib/placePage.js` (Jannus shows beside the newer nearby tours) and two Christmas research row counts.
- Real cause: each branch was 40 to 240 commits behind main and appended to the same registry and lesson tails; two branches each added one Christmas research row and each moved the hard count from 901 to 902.
- Rule or check that prevents it: union registry and lesson lines; recompute a hard row count from the merged data (903 here) instead of taking either side; regenerate a changed guard's row with `check-guard-registry.mjs --suggest`. #3866 was left out: its neutral guide UTMs contradict #3764's per-assistant link tagging now on main.
- Status: NEW

### 2026-12-27 · cursor (Wayfind lane) · NYE nearby-rail trust
- What happened: Dec 31 "More near here" rails listed Lights in Bloom even though Selby is closed that night, and evening rails labeled daytime or hours-unknown spots "Dinner before".
- Real cause: nearby catalog rows have no `occurrence_dates`, so the run envelope treated Dec 31 as open; the evening place filter ran only when the heading said "tonight", and dinner labels survived without verified evening or holiday hours.
- Rule or check that prevents it: `runsOn` reads `occurrenceDatesFor` and schedule-note closures; evening filtering uses the event clock, not the word "tonight"; dinner needs verified evening hours, and Dec 31/Jan 1 dinner without confirmed holiday hours says "Check holiday hours". Locked by `scripts/test-nye-nearby-rail-trust.mjs`.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · NYE nearby-rail trust follow-up
- What happened: After the first nearby-rail fix, Bradenton Alive still listed Sage Biscuit as a Restaurant on the Dec 31 evening rail, and Coming up near still offered Lights in Bloom on Dec 31 pages.
- Real cause: Sage is typed Restaurant, not Cafe, and has no owned hours, so the evening filter kept it; Coming up near used the run envelope and ignored the verified closed night.
- Rule or check that prevents it: evening rails drop daytime names and primary types; `eventClosedOnNight` keeps a verified closed night off Coming up near. Locked by `scripts/test-nye-nearby-rail-trust.mjs` and `scripts/test-event-related-picks.mjs`.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · Lights in Bloom still on More to do near here
- What happened: After Coming up near dropped Lights in Bloom on Dec 31, the Punta Gorda New Year's Eve preview still listed it under More to do near here, 40 miles away, with the full Dec 5 to Jan 2 range.
- Real cause: More to do uses the ended-page two-week window. Lights in Bloom is open on other nights in that window, so the run stayed eligible even though Selby is closed on the page night.
- Rule or check that prevents it: on the More to do surface, `endedEventStillOn` drops a listing closed on the page event's start night, and both event templates pass that start night. Locked by `scripts/test-nye-nearby-rail-trust.mjs`.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · Best of area events ignored a frozen today
- What happened: `scripts/test-best-of-areas.mjs` failed on Dec 28 because Siesta Sand Show, dated Dec 27, disappeared even though the test froze today at Dec 26.
- Real cause: `bestOfEventRows` filtered dates with the passed `today`, then called `isEligible(row)` with no `now`, so eligibility used the wall clock. The same bare call sits in `fallHoliday`.
- Rule or check that prevents it: a holiday list that accepts `today` passes that Eastern day into `isEligible`. Locked by the existing Best of events assertion plus a frozen-today check in `scripts/test-best-of-areas.mjs`.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · shared best labels
- What happened: /things-to-do/sarasota and /things-to-do/orlando still showed "best" in shared rail titles and Wayfind award names after the earlier Orlando copy fix.
- Real cause: the first copy pass changed page prose and left the shared sources in lib/rails.js, lib/wayfindAwards.js, lib/breakfastRails.js and lib/todayDiscoveryRails.js.
- Rule or check that prevents it: scripts/test-copy-best-shared-labels.mjs locks the visitor titles. The today poster stays on the track because its pixels say Do something better. The breakfast poster stays artStale while its pixels still say BEST BREAKFAST PICKS.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · hotels-nearby empty path
- What happened: /hotels-nearby with no map point was a dead end, and yesterday's pageviews were almost all one Chrome 158 cohort that still rendered hotel cards.
- Real cause: the empty state told the visitor to arrive from another page and offered no town to open. Query strings are stripped from analytics URLs, so bare path counts hid the parameterized visits.
- Rule or check that prevents it: the empty page now lists town links built from the same town points as hotelsPagePoint. scripts/test-hotel-exact-links.mjs locks that path.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · home first town action
- What happened: a first time phone visitor at / sees New Year ticket cards first. The town search sits below those tickets, even though the subtitle asks for a Florida town.
- Real cause: the selling homepage order puts bookable weekend picks before the search, and that order is locked. The hero had no control that jumps to the search.
- Rule or check that prevents it: the hero now links to #it-find. scripts/test-insider-tips-preview.mjs locks the jump and keeps weekend picks before the search.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · improvement loop bookkeeping
- What happened: nine shipped fixes had too little traffic to measure, and the scan finished with exit 0.
- Real cause: the measured pages get almost no visits, and holiday week traffic confounds the few that do.
- Rule or check that prevents it: measure copy fixes by rule compliance when a page has almost no traffic, and pick pages with real visits for a 3 to 7 day window.
### 2026-12-29 · claude.exe (Wayfind lane) · Event page main photos started loading seconds late on phones
- What happened: PostHog web_vitals (real phone visits) showed event page heroes waiting 2.7 to 4.4 seconds (slower quarter) before the picture even started loading in December, and about 12 seconds in the last week, while pages with their own photo started in under a second. Live HTML of the Light Up the Bayou page held a "Loading photo" tile and no picture.
- Real cause: a hero whose src names a Google place (`/api/photo?ref=places/<id>/..` or `?place=`, often the venue photo rung) was resolved only in the browser: download and run the page code, ask `/api/photo?..&fmt=json`, then mount the picture. While it waited, the page title or a "More near here tonight" thumbnail became the largest paint.
- Rule or check that prevents it: the page reads that photo on the server through `lib/eventHeroPhotoServer.js` (the same first two free rungs as the JSON route, `googleSurface:false` + `probe:true`, so no Google request or grant), and the hero provider paints it with its credit and a high priority preload in the first HTML. A miss, a slow answer or an error keeps the old browser lookup. Locked by `scripts/test-event-hero-server-photo.mjs` (real resolver: 0 spend, 0 network).
- Status: NEW

### 2026-12-28 · codex · Weekly visitor and search checks
- What happened: The two lodging links on an event page could suggest different nights.
- Real cause: Only the lower link read the visitor's selected date.
- Rule or check that prevents it: Exercise both placements on the same event with a selected night, a closed night and no selection. Keep each link's attribution.
- Status: NEW

### 2026-12-28 · cursor (Wayfind lane) · Dec 28 Florida Trends staging
- What happened: The Dec 28 pulse named Yacht StarShip's 10:30 PM dinner cruise, while the live cruises hub was already listing a different Premium 9:30 PM sailing, and #3781 still held an unmerged Dec 23 overlay.
- Real cause: Two official Yacht StarShip New Year's products share a venue and night, and a hub listing is not a dedicated event page.
- Rule or check that prevents it: Re-read the organizer URL named in the pulse, keep both sailings as separate slugs, and lock towns plus official ticket hosts in `scripts/test-florida-pulse-20261228.mjs`.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · "No show Jan 1" listed Wonderland Circus as open on Jan 1
- What happened: January listings showed Wonderland Circus on Jan 1 while its own page said "No show Jan 1". The Henry B. Plant Christmas Stroll ("Closed Dec 23-25") showed as open on Dec 24.
- Real cause: the shared schedule reader `lib/scheduleNoteDays.js` knew only the word "closed". It read the Jan 1 in "No show Jan 1" as a listed show day, read a range inside a closure ("Dec 23-25") as its two end days, dropped a closure range that crossed a month, and dated "closed Jan 1" on a November run as the earlier January.
- Rule or check that prevents it: negated statements ("no show(s)/performance(s)/event(s) ...", "not open ...") are closures; a range inside a closure or exception is every day it spans (up to about two months); a closure ends where the note turns back to open days ("then nightly"); a closure dated before the run's first day belongs to the run's next year. `scripts/test-schedule-note-negations.mjs` (38 checks on real notes, red-proved: 20 fail on the old reader) locks exclusions, ranges, overrides, years and unaffected controls. A before and after diff over 671 live schedules changed 11 rules, all corrections.
- Status: NEW

### 2026-12-29 · claude (Wayfind lane) · Sweep 1: past booking links, date-pinned pulse guard, overlay dedup order
- What happened: an ended event page could offer a past session's booking page (Galuppi's Dec 6 Santa's Workshop Brunch) as "Organizer's site for future dates"; the Dec 28 pulse guard read the real clock through the overlay slug reads and would fail from Jan 2; and the catalog read filtered status and dates before the code overlay deduped, so a night the catalog had cancelled could come back as the older scheduled overlay copy.
- Real cause: `archiveWebsite` fell back to any event URL, the ticket link included; `fetchCuratedEventBySlug`/`fetchEndedEventBySlug` took no reference day; the overlay merge only saw rows that had already passed the `scheduled/sold_out` and window filters.
- Rule or check that prevents it: for an Ended event only the organizer's own page counts, never the ticket link, a one-off listing host or a path naming a date on or before the last day (`scripts/check-event-rich-results.mjs`). Overlay reads take `{ today }` and the guard pins it. The same single catalog read (no extra request: `check-homepage-events-deadline` locks one SDK fetch) also returns every row carrying an overlay key in any status (the window end stays a top-level `start_date=lte`, which planner and other readers rely on); that record wins before the status and upcoming filters run (`scripts/test-florida-pulse-20261228.mjs`). Wonderland Circus end date rechecked Dec 29 on the organizer page: schedule lists final shows Sat Jan 2 (header says Jan 3), so records stay at Jan 2.
### 2026-12-27 · cursor (Wayfind lane) · Columbia Sarasota Ybor photos and Snowcat Ridge unlicensed poster
- What happened: Columbia Restaurant Sarasota was showing four Tampa Ybor City photos stored under the Sarasota place folder, and Snowcat Ridge still had an official-site creator poster plus hotlinked official-site inventory photos with no owner permission on record.
- Real cause: the 2026-11-04w photo batch copied the Ybor Commons files onto both Columbia branches, matching by restaurant name. The Snowcat poster was accepted in 2026-11-18 as "official website" before the Dec 24 rights rule. `check-creator-video-rules` still required that Snowcat poster as its cover-lookup control.
- Rule or check that prevents it: denylist paths include the place folder, so the same file name on Tampa Ybor stays served. `check-photo-denylist` now asserts the four Sarasota files are denied and the Tampa copies are not. Creator cover lookup is locked on Robert's licensed poster, and Snowcat Ridge is locked to no poster.
- Status: NEW

### 2026-12-27 · cursor (Wayfind lane) · Ticketmaster /dam/c/ fallbacks on city event cards
- What happened: 59 live cards on 42 city event pages showed 12 generic Ticketmaster `/dam/c/` classification images. The poster path already refused those URLs; the list feed and detail resolve did not.
- Real cause: `fromTicketmaster` and `resolveTicketmaster` picked the first sized image with no `/dam/c/` check, and the 21-day feed cache kept serving those URLs.
- Rule or check that prevents it: `lib/ticketmasterEventImage.js` drops `/dam/c/` at ingest, pipeline output, cache serve and detail lookup, so the card paints the designed tile. Locked by `scripts/test-ticketmaster-placeholder-images.mjs`. Broken Christmas `/api/photo` refs are staged, not applied, in `docs/data-changes/christmas-broken-api-photo-2026-12-27.sql`.
- Status: NEW

### 2026-12-27 · cursor (Wayfind lane) · shared image pipeline
- What happened: The Dalí Museum and St. Pete Pier landing cards stayed blank even though each row already held 7 stored Commons photos. Madison Avenue Pizza still opened as a tiny 96px photo with side gutters and two Google Maps credits. No-photo event tiles leaked monogram letters into snippets.
- Real cause: `ownedSignalPhotos` missed `owned_photos` after inventory mapping. The live place sheet is `Detail.js`, not only `PlaceDetailPhotoHeader`: a late photo kept the compact strip and 64px gutters, and CardPhoto drew a second Google Maps label beside PhotoCredit. Event heroes printed initials.
- Rule or check that prevents it: owned lists survive mapping; a visible detail photo uses the full cover frame with one credit; fallbacks use the designed tile. Locked by `scripts/test-shared-image-pipeline.mjs`, `scripts/test-detail-hero.mjs`, and `scripts/test-landing-card-photo.mjs`.
- Status: NEW

### 2026-12-27 · cursor (Wayfind lane) · upcoming ticketed missing-photo report
- What happened: after the Dec 24–26 photo cleanup, blank ticketed cards were only named by a Christmas live coverage crawl. Nothing listed every upcoming ticketed holiday card with no photo before release, and a hard fail would have banned the designed tile the owner requires when no rights cleared photo exists.
- Real cause: the stand-in, denylist and saved-Google guards police wrong photos, not missing ones. The Christmas coverage report needs the network and only reads `/api/christmas/browse`.
- Rule or check that prevents it: `scripts/report-upcoming-ticketed-missing-photos.mjs` names every upcoming ticketed card with no photo (id, title, date, city, ticket). Default exit is 0. `--strict` fails. Locked by `scripts/test-upcoming-ticketed-missing-photos.mjs`.
- Status: NEW

### 2026-12-27 · cursor (Wayfind lane) · verified Commons photo replacement
- What happened: drafts #3782, #3784, #3787 and #3798 mixed a few rights-cleared Commons photos with unlicensed venue shots. A replacement draft keeps only the verified files that still fit main.
- Real cause: the earlier waves treated a venue website credit as a license, and they did not check `lib/eventGridVenuePhoto.js` before adding another Hard Rock Stadium cover.
- Rule or check that prevents it: carry forward only a Commons file whose Artist and LicenseShortName were read on the file page; skip a card already covered by the hosted venue photo; keep event covers labeled `kind: "venue"`; leave `photo_url` empty and do not apply the SQL.
- Status: NEW

### 2026-12-26 · claude.exe (Wayfind lane) · Blank cards on New Year's, Valentine's and Spring Break
- What happened: 166 different listings on the three pages had no photo. Many of their venues already had a licensed photo in this repo for another page, and more real venue photos sat one click deeper than the home page (rentals, weddings, about).
- Real cause: a listing with no place id could not be matched to its venue's photo, and the photo search stopped at each site's home page. `lib/photoRights.js` also recorded any file under /events/ as Wayfind's own, even with someone else's credit.
- Rule or check that prevents it: before looking outside, search the repo's own credited photos by venue; then the venue's rental, wedding and visit pages. Link an event to its venue photo in `eventVenues` (`data/season-official-photos.json`). `scripts/check-no-stand-in-photos.mjs` checks every link and that rights are recorded honestly.
- Status: PROMOTED → scripts/check-no-stand-in-photos.mjs

### 2026-12-22 · cursor (Wayfind lane) · Just opened vault photos rebase
- What happened: Main shipped hosted opening photos and a live Google photo ladder while this branch still asked only for a stored photo.
- Real cause: Both changes rewrote the same rail photo line, so a plain merge kept neither rule intact.
- Rule or check that prevents it: A hosted file stays on the shelf rendition. A card with no hosted file asks the photo route with no spend and a repair queue flag, and the chalkboard tile stays when nothing is stored. scripts/test-grand-openings.mjs locks both.
### 2026-12-15 · cursor · Greenville rails and Christmas poster
- What happened: Greenville used a private card grid, and its Christmas poster was a flat ornament instead of the Florida poster.
- Real cause: The market page drew its own cards, and the poster file redrew the ornament instead of reusing the Florida art.
- Rule or check that prevents it: Render Greenville sections with the shared rail and card. Change only the place name on the existing Christmas poster.
- Status: NEW

### 2026-12-15 · cursor · Greenville poster rails
- What happened: Choosing Greenville opened one mixed list under every poster, while Florida cities open a named set of rails.
- Real cause: The Greenville homepage short circuit never called the poster rail definitions, and several of those definitions say Florida.
- Rule or check that prevents it: Keep the rail names in lib/greenvillePosterRails.js locked to the canonical defs, hold any rail whose title or deck says Florida, and do not show a card until it has a place photos vault file.
- Status: NEW

### 2026-12-15 · cursor · Greenville poster rails registry
- What happened: The new Greenville poster rail guard was in scripts/guards.txt and still failed CI.
- Real cause: scripts/lib/guard-expectations.tsv is a second registry. A guard with no row there fails check-guard-registry even when guards.txt lists it.
- Rule or check that prevents it: Add the suggested expectation row in the same commit as a new guard, then run node scripts/check-guard-registry.mjs.
- Status: NEW

### 2026-12-29 · claude (Wayfind lane) · Sweep 5a: Greenville North Carolina road trips
- What happened: PR #3585 and its photo PR #3641 were written for the old Greenville card grid two weeks before the page moved to the shared rails. Two trips and the five Charlotte bars had already ended, and nine of the fourteen card photos came from organizer or blog sites with only a credit line.
- Real cause: a held PR keeps its dated content and its page layout frozen while main moves on; a photo credit was treated as permission.
- Rule or check that prevents it: when reviving a held seasonal PR, drop every item whose end date has passed, render it through the layout main uses now, and keep only photos with a license and a verified location. `scripts/test-greenville-trip-photos.mjs` allows Unsplash or Wikimedia Commons sources with a named license, else a written no-photo reason. Creator Reels stay off as plain outbound links.
- Status: NEW

### 2026-12-13 · codex · Group Vote alternatives
- What happened: A nearby theater appeared as a substitute for a parade cruise.
- Real cause: A broad category filled the candidate list before the event or organizer could influence it.
- Rule or check that prevents it: Test which rows reach the model, allow zero choices and replay a manual edit during a refresh.
- Status: NEW

### 2026-12-14 · cursor · rebase #3478 #3483 #3585 #3587
- What happened: Four open pull requests conflicted with current main, and guards shard 3 failed on the Greenville Reels and the Group Vote advisor.
- Real cause: The Greenville work lived inside merge commits, two new Instagram posts had no embed verdict, and the deck layout guard still required the old AI note markup.
- Rule or check that prevents it: Replay the net change onto current main, run the Instagram classifier for every new shortcode, and update the deck guard to the advisor panel without dropping the layout checks.
- Status: NEW

### 2026-12-14 · cursor (Wayfind lane) · Christmas storm status notice (from #3617, closed as expired in Sweep 5a)
- What happened: A requested noon end for the Tampa Bay tornado watch did not match the National Weather Service update or the Bay News 9 story checked the same afternoon.
- Real cause: The brief was ahead of the sources. The watch was updated at 12:16 p.m. Eastern to last until 7 p.m., and Bay News 9 still said 6 p.m.
- Rule or check that prevents it: Put only sentences that are on the cited page into a notice, and lock the Eastern hide date plus a town and a source on every item.
- Status: NEW

### 2026-12-14 · cursor · Christmas Day dining 2026 (from #3620, closed as expired in Sweep 5a)
- What happened: A Christmas menu page and a Christmas brunch page did not say the dining room was open on December 25, 2026. Six confirmed rooms also had an empty card hook.
- Real cause: A holiday menu, a take home pickup date, or a season title is not the same fact as open on that day; the open-on-that-day page is not a source for a card hook.
- Rule or check that prevents it: List a restaurant as open on a holiday only when its own page names that date, keep the drop reason next to the source URL, and fill a hook only from the restaurant's own site or a named press credit. The page was dated to Dec. 25, 2026 and was not merged after the day passed.
- Status: NEW

### 2026-12-29 · claude (Wayfind lane) · Sweep 5a merge of nine held Dec 13 to 15 PRs
- What happened: South Carolina, Greenville poster and poster rails, Group Vote AI alternatives, Santa selection fixes and two lessons PRs were folded into one branch on current main. The planner route conflicted in five places and LESSONS.md in every merge; three union resolutions left an entry without its Status line.
- Real cause: every held PR appends to the same LESSONS.md tail and edits the same planner functions main kept changing.
- Rule or check that prevents it: resolve function conflicts by keeping both sides' parameters and behaviour, then read the merged LESSONS.md tail and confirm every new entry still ends with its own Status line.
- Status: NEW

### 2026-12-30 · claude (Wayfind lane) · Connector listed events on their written closed nights
- What happened: find_events offered McKee Jungle Lights (Vero Beach) for Dec 31 and Jan 1 as "not confirmed", while its own schedule in the same answer said "Closed Dec 24, 25, 31 and Jan 1". The event page and the site's event lists already left those nights out.
- Real cause: the connector's firstDayInWindow skipped only structured dark days (occurrence list, sessions). The written closure was read only to refuse a confirmation, so "unconfirmed" still meant "listed".
- Rule or check that prevents it: a day the note closes (lib/connectorNoteDays.js noteRulesOutDay, the same scheduleRule closedDates the site lists use) is never offered when no structured date or session list says otherwise. Locked in scripts/test-claude-connector.mjs and scripts/test-connector-note-days.mjs.
- Status: NEW

### 2026-12-30 · claude.exe (Wayfind lane) · Places shown in a Reel were missing from the site
- What happened: a Reel featured three hotels and Cap's Place for New Year's Eve. The hotels were listed but their New Year's Eve nights were not, and Cap's Place was not on Wayfind at all.
- Real cause: the Reel's places were checked for facts and photo rights, never against wf_events and wf_inventory before posting.
- Rule or check that prevents it: before a Reel or carousel is delivered, look up every place and night it names in the catalog, and add what is missing first.
- Status: NEW

### 2026-12-30 · claude (Wayfind lane) · Connector said "Check admission" for events whose pages show a price
- What happened: find_events for Tampa on Dec 31 listed the Victorian Christmas Stroll (page: adults $20, seniors $18, ages 4 to 18 $14) and Holiday Lights in the Gardens (page: no tickets, $10 suggested donation) as "Check admission".
- Real cause: the event page prints `christmas_price_line` from its Christmas research layer (lib/christmasEventPage.js) before eventCostSummary; the connector read the raw wf_events row and called eventCostSummary only, so verified research prices never reached it.
- Rule or check that prevents it: connector cost comes from eventPageCost (lib/connectorTools.js), the page's own price line first; a page line with no price ("Price not announced", "Ticketed") never hides a price the row holds. Checked against all 721 live scheduled rows: 33 lines gain the page's price, none lose one. Locked in scripts/test-claude-connector.mjs.

### 2026-12-30 · claude.exe (Wayfind lane) · New Year's Eve page listed shows twice and its counts disagreed
- What happened: Salute to Vienna (Ruth Eckerd Hall, Dec 31, 3 PM) showed as two cards, Ticketmaster's and the hand-checked one; David Guetta at the Fontainebleau was doubled the same way. The FAQ said 142 listings while its area counts added to 140, and it counted 22 family listings while the Family filter and family page showed 55.
- Real cause: a Ticketmaster listing folded into a hand-checked one only when someone added the pair by hand (TICKETED_BY_CURATED_SLUG). Two cities (Lutz, Sunrise) were in no area. The FAQ used its own family test instead of the Family filter's.
- Rule or check that prevents it: lib/newYearsEve.js nyeSameShow folds a partner copy into the hand-checked card when city, venue and start time match and the names share an act word, keeping the tracked button; nyeIsFamily is the one family rule for filter, topic page and FAQ; the area FAQ's numbers must add up. Locked in scripts/test-new-years-eve.mjs (red-proved on each fix).
- Status: NEW

### 2026-12-30 · claude.exe (Wayfind lane) · App home header jumped while loading
- What happened: on "/?app=1" the This weekend / New Year's / Valentine's / Spring Break chips were in the server HTML, then vanished on hydration; at 390px search moved from y=168 to y=105 and Group Vote slid under a quick tap meant for search.
- Real cause: Vercel ISR prerenders the force-static "/" with the internal pathname "/index" (flight data "c":["","index"]), and lib/siteQuickNav.js hid the row only for "/", so server and browser disagreed and React rebuilt the root (#418).
- Rule or check that prevents it: any usePathname rule that singles out the home page treats "/index" exactly like "/" (SiteFeedbackEntry already did). Locked in scripts/test-site-quick-nav.mjs, which renders the row at "/index" and "/" and needs the same markup.
- Status: NEW

### 2026-12-30 · claude.exe (Wayfind lane) · App home header 1px nudge after first paint
- What happened: with the chips fixed, search on the app home still moved 1px about 0.2 s in (105 to 106 at 390px, 126.5 to 127.5 at 1280px).
- Real cause: the top row grew from the 39px wordmark to the 40px account circle that arrives after hydration, and the category tabs used line-height normal, which changes when the web font replaces the fallback.
- Rule or check that prevents it: header rows reserve the height of their late controls, and header text sets a numeric line-height. Locked by scripts/test-home-header-steady.mjs.
- Status: NEW

## 2026-12-31: NYE Sevendust start time and the connector (claude.exe, Wayfind lane)
- Sevendust at House of Blues Orlando moved from 8 PM to 7:30 PM only after two sources agreed: Wayfind's own cached Ticketmaster feed (19:30:00, read Dec 30) and Orlando Weekly (Dec 23). Locked by a test in scripts/test-new-years-eve.mjs.
- The Claude connector's find_events reads wf_events only (connector rule 2: owned data). Ticketmaster imports in NYE_TICKETED_2026 are partner data, so they are not in the connector on purpose. Don't "fix" a missing partner event there; add it to wf_events through the normal curated flow if it should be findable.

### 2026-12-31 · claude.exe (Wayfind lane) · Santa still hosted the chat after Christmas, in a bar over the cards
- What happened: the owner asked several times for the chat to leave the bottom bar and stop being Santa. On Dec 31 the bar still read "Chat with Santa / See Christmas" and sat over the cards.
- Real cause: the Dec 26 switch also needed a PostHog flag (`chatbot_year_round_v1`) that nobody ever created, so the date passed and nothing happened. The later fix (#3930) stayed unmerged and still drew a floating bar, which was not the place he asked for: inside "Search a place or city".
- Rule or check that prevents it: a dated change ships by date alone, never behind a flag that somebody must remember to create. The chat has a fixed home in the page (search box, top row) and nothing chat related floats. Locked in scripts/test-wayfind-chatbot.mjs, which runs the loader on Dec 24 and Dec 31.
- Status: NEW

### 2026-12-31 · claude.exe (Wayfind lane) · Renaming the chat host would have dropped the allergy warning
- What happened: review of the Santa to Wayfind change found that the held allergies, the forecast, the dinner budget and the outing memory were all switched on by `voice === "santa"`. Changing the name alone turned them off, and every test still passed because each one asked as Santa.
- Real cause: a feature gate was written as a character's name.
- Rule or check that prevents it: gate chat features on `plannerFullHost(voice)`, never on a name. Locked by scripts/test-wayfind-full-host.mjs, which calls the real /api/planner with both hosts and compares the answers.
- Status: NEW

### 2026-12-31 · claude.exe (Wayfind lane) · Breakfast poster missing every morning
- What happened: the owner's coffee and breakfast poster disappeared from the home page row on Dec 29 and he found it, not us.
- Real cause: #3922 (remove "best" from shared labels) renamed the rail, then set `artStale` because his poster's artwork says BEST, which hides the poster. It also took breakfast off the monitor's required list and asserted the poster must stay hidden, so every check stayed green.
- Rule or check that prevents it: a wording rule covers words in code, never the owner's supplied art; only he takes a poster down. Locked by scripts/test-breakfast-poster-mornings.mjs, which runs every morning of three years through the row's own filter.
- Status: NEW

### 2026-12-31 · claude.exe · Trending Now proof (owner: "make sure the things that are trending are really trending")
- What happened: Trending Now led with a holiday run that opened Nov 14 and sold its opening parade, and put a New Year's cruise under Trending Food.
- Real cause: nothing on the panel had a dated trend signal. A hand tag from early November never expired, a big venue or a high score counted as "trending", and a tag could file a cruise as food.
- Rule or check that prevents it: only `lib/trendEvidence.js` may admit an item as trending, and it needs a measured week over week rise with a date. `/api/cron/trend-evidence` measures hourly, checks 15 Florida areas and reports to job-watch (`trending-accuracy`). `lib/pastMoments.js` catches text naming something over. Locked by `scripts/test-trending-proof.mjs`.
- Status: PROMOTED → scripts/test-trending-proof.mjs

### 2026-12-31 · claude.exe (Wayfind lane) · Home page went live without half its styles
- What happened: #3947 went live at about 9:43 AM ET and the app home ("/?app=1") showed an unstyled search button and a giant poster. Production was rolled back within about 5 minutes of the first look.
- Real cause: a second `${}` in the joined template chain of WF_SEARCH_CSS made the production minifier drop everything between the two, leaving "@media(min-width:900@media(max-width:899px){". The browser then ignored the rest of that stylesheet. The source was right, so the source guards, the build and the rendered audit all passed.
- Rule or check that prevents it: write a width out in a joined CSS chain instead of adding a second `${}`, and look at the app home from a production build after the last CSS change, not before it. `scripts/check-bundle.mjs` now reads every stylesheet inside the built pages (scripts/lib/builtCssCheck.mjs) and fails the build on a break, on GitHub and on Vercel, so a page like that cannot deploy.
- Status: PROMOTED → scripts/check-bundle.mjs

### 2026-12-31 · claude.exe · Trending Now proof read a cache wrapper as the document
- What happened: the first live check found the proven shelf empty in every area, and the audit reporting "shown=0, removed=0" as a pass. The stored list held 17 items, two of them Disney water parks that were closed.
- Real cause: `cget()` answers `{ v, stale, ... }`. Both new routes used that wrapper as the document, so `items` was undefined. The tests called the library with a document and never ran the routes through the cache. The water parks passed because a closure makes people read about a park more.
- Rule or check that prevents it: read a stored list with `storedDoc(await cget(key))`; the test now runs both real routes through the real cache, and an audit that is handed a list but serves none of it reports a failure. A theme park, or a ride in one, needs its own public calendar to show it open today and through the week (`lib/parkCalendar.js`).
- Status: PROMOTED → scripts/test-trending-proof.mjs

### 2026-12-31 · claude.exe (Wayfind lane) · Listings that were right when written and wrong on the night
- What happened: on New Year's Eve the site still offered a zoo lantern countdown the zoo had moved to January 2, said a retired performer rides the Key West shoe, closed Lights in Bloom a night early, named a six week light show after its one night tree lighting, and printed "Price not announced" on two pages whose organizers print the price.
- Real cause: one event's facts live in up to four places (the wf_events row, lib/newYearsEvePicks2026.js, lib/christmasResearchUpdates2026.js, and the day lists in lib/eventOccurrencesVerified202612.js, lib/eventStayCalendars.js and lib/weekendVisit.js). The zoo row was already postponed while the New Year's list kept its card. An October "price unannounced" read also outranks a later price in the row.
- Rule or check that prevents it: when an organizer changes a date, performer or price, grep the event's name across lib/ and data/ and fix every copy in the same pull request; a one night opening never goes in the name or start time of a longer run. Locked in scripts/test-nye-nearby-rail-trust.mjs and scripts/test-seo-event-page-fixes.mjs.
- Status: NEW

### 2026-12-31 · claude.exe (Wayfind lane) · A reviewed data change the table itself refused
- What happened: the New Year's fact fix (#3950) was merged and then refused by the database, because `wf_events.year` must equal the year of `start_date` and the zoo's new start date is in 2027. Nothing was half written, but it cost a second pull request on a deadline day.
- Real cause: no check runs a wf_events change against the table's own rules before merge.
- Rule or check that prevents it: before the pull request, run the statements against a temporary copy (`create temp table t (like public.wf_events including constraints)`), filled with the rows they touch. Moving `start_date` into a new year moves `year` with it.
- Status: NEW

### 2026-12-31 · claude.exe (Wayfind lane) · Last night's parties offered for New Year's Day
- What happened: asked what is on January 1, the public connector answered with Dec 31 parties, and /florida-events, its January page and the home strip would have kept them up all day on January 1. (The January page still lists them on Dec 31, on purpose: scripts/test-january-occurrence-truth-2026.mjs.)
- Real cause: a party that ends after midnight is stored as Dec 31 to Jan 1. #3939 taught the weekend pages that this is one night, but `isEligible`, the connector and the home strip still read the second date as a show day, and a party with no stored end time was not recognised at all.
- Rule or check that prevents it: ask `lib/overnightRun.js` (`overnightNightOf`, `overnightNightIsOver`) before treating `end_date` as a show day. Locked in scripts/test-weekend-overnight-shows.mjs.
- Status: PROMOTED → scripts/test-weekend-overnight-shows.mjs

### 2026-12-31 · claude.exe · Trending Now says only what is still true
- What happened: a rise in visits from Instagram, YouTube and AI links was printed as "Searches for this are up", an open page kept its first answer for ever, and a cancelled event could stay listed until the next run.
- Real cause: the proof line named a wider thing than was counted, and "true when it was served" was treated as "true while it is on the screen".
- Rule or check that prevents it: a served claim carries its own end (`goodForMs`) and the page drops it by itself; events and places are read again at the moment of the answer. Locked by `scripts/test-trending-proof.mjs` (fake clock) and `scripts/test-trending-open-page.mjs` (mounted panel).
- Status: NEW

### 2026-12-31 · claude.exe (Wayfind lane) · "Not confirmed" for a night the organizer had confirmed
- What happened: asked about January 1, the public connector said Wayfind had not confirmed St. Augustine Nights of Lights, whose own schedule says nightly from November 21 through January 18.
- Real cause: `lib/connectorNoteDays.js` never trusts a cadence on New Year's Day. That is right for "Tue to Sat" or "daily", and wrong for "every night from this date to that one".
- Rule or check that prevents it: a holiday rule may doubt a cadence, never a dated run that spans the day. A row whose note gives only dates needs the organizer's own calendar, recorded in `lib/eventOccurrencesVerified202612.js`. A "yes" read from prose fails closed: any other word that could narrow or end the run leaves the day unconfirmed, and "Jan." with a dot must not cut a closure in half. Locked in scripts/test-connector-note-days.mjs.
- Status: PROMOTED → scripts/test-connector-note-days.mjs

### 2026-12-31 · claude.exe (Wayfind lane) · A cancelled ticket is a cancelled event
- What happened: the Trending Now review found that an event with only its tickets cancelled would keep its regular card. Checked live the same afternoon: none of the listed events for Dec 31 or Jan 1 that the connector can read was in that state.
- Real cause: the daily ticket sweep writes a cancellation to `ticket_status` and never edits `event_status`. `isTrusted()` and the searches read `event_status` alone, and seven reads did not even select the other column.
- Rule or check that prevents it: ask `eventCalledOff()` in `lib/ticketAvailability.js` before listing an event, and select `ticket_status` beside `event_status`. Sold out is not called off. Dropping a row is not enough where the code holds a second copy of the event (New Year's Eve picks, partner listings, Christmas facts): match first, then remove the row and its copy together, or the copy returns as a live card. Locked in scripts/test-event-called-off-lists.mjs, which runs each list with the same row on and off.
- Status: PROMOTED → scripts/test-event-called-off-lists.mjs

### 2026-12-31 · claude.exe (Wayfind lane) · A test that locked in the mistake
- What happened: /florida-events/january listed New Year's Eve parties as "Jan 1 open" and "Still open from the holidays" after the weekend lists had been fixed the same day. Skynet found it on the live page.
- Real cause: `inJanuary()` counted the after-midnight tail as a January day, and `test-january-occurrence-truth-2026` asserted that wrong label as a "positive control", so every run said it was right.
- Rule or check that prevents it: a page that turns an event's dates into a day asks `overnightNightOf()` first. When fixing a rule, search the tests for assertions of the old behavior too. The same test now asserts the party is absent and that a real New Year's Day opening stays.
- Status: PROMOTED → scripts/test-january-occurrence-truth-2026.mjs

### 2026-12-31 · claude.exe · More trending picks without a looser rule
- What happened: the owner asked for more trending picks. Shows, concerts and games could never qualify, and neither could good places such as Jacksonville Zoo and Gardens, so whole cities showed none.
- Real cause: only curated events and places with a mapped Wikipedia article were ever measured. Many real articles carry no map point, and the ticket feed was never asked who is performing.
- Rule or check that prevents it: widen what is MEASURED, never the bar. An act counts only through the article Ticketmaster links on it, with the same name on the event, the act and the article, and Wikipedia's own line calling it something that performs or plays. A place without a map point counts only under its exact name in its own Florida city. Rows with no slug are matched by id, because two missing slugs compare equal. Locked by `scripts/test-trending-proof.mjs`.
- Follow-up the same evening: checking real reads showed a week can pass while the rise is over (Tim Allen, up 47% to Dec 29 on Christmas movies, his last three days a third below the week before). The newest three days now have to beat the same weekdays a week earlier. The job also writes its counts to the function log, so a release can be checked without database access.
- Status: NEW

### 2027-01-01 · claude.exe (Wayfind lane) · Christmas had seven end dates
- What happened: on New Year's Day the red backdrop and Santa were gone, but the home page still sold "Christmas events worth the ticket" on red cards, the Christmas hub still had lights, snow and elves, and the footer, guides and home strip still led to it.
- Real cause: each seasonal piece carried its own end date, and several carried none.
- Rule or check that prevents it: one clock, `CHRISTMAS_BG_ENDS_AT` in `lib/christmasBackdrop.js` (`christmasBackdropActive()` for an instant, `christmasSeasonOver(day)` for a date). A new Christmas surface asks it. After the season the look and the promotion go; open events keep their listings and ticket buttons.
- Status: PROMOTED → scripts/test-christmas-is-over.mjs

### 2027-01-01 · claude.exe (Wayfind lane) · One page behind a "comment WRAPPED" Reel
- What happened: the Florida 2026 Wrapped Reel promises five links to anyone who comments WRAPPED. They lived on five different pages with five different buttons, so the automatic reply was a wall of untracked links.
- Real cause: the Reel was made before the page it sends people to.
- Rule or check that prevents it: a post that promises a link ships with one Wayfind page for it, and the reply carries that single tagged URL. Each card on it falls back to our own page when its tour is withdrawn or its event ends. Locked in scripts/test-florida-wrapped-2026.mjs.
- Status: NEW

### 2027-01-01 · cursor (Wayfind lane) · Affiliate sales stayed pending after a cancellation
- What happened: a cancelled Viator booking still showed as pending in the sales view, and most sales could not be joined to a Wayfind click.
- Real cause: the sales view hid a live booking-feed row whenever a partner-report row existed, so a later cancellation lost to the older pending report. Fever links carried only a surface tag, and the sales view never joined Viator campaign click tokens.
- Rule or check that prevents it: a feed cancellation wins over a stale pending report, reversals stay a separate reporting stage, and unknown money stays unknown. Locked by scripts/test-affiliate-sales-truth.mjs and scripts/test-affiliate-sales-view-pglite.mjs.
- Status: NEW

### 2027-01-01 · cursor (Wayfind lane) · #3980 sales review blockers
- What happened: the sales truth pull request counted unread sales as zero, counted an approved lead as a booking, treated Impact clearing as cash, and could mark a sale matched from a click token alone.
- Real cause: the weekly report turned a missing ledger into an empty list, booking counts used commission state, and the sales view treated token presence as a click join.
- Rule or check that prevents it: unread stays unknown, a booking needs an order and is not a lead, cash stays unknown until a bank remittance is read, and a match needs a stored click join. Locked by scripts/test-affiliate-sales-truth.mjs and scripts/test-affiliate-sales-view-pglite.mjs.
- Status: NEW

### 2027-01-01 · cursor (Wayfind lane) · #3980 booking and booked-product review
- What happened: an approved download or a blank tracker with only an action id still counted as a booking, and a click on one offer could match a booking of a different product.
- Real cause: the order key fell back to the action id, and the match compared the click with the attributed offer instead of the booked product.
- Rule or check that prevents it: a booking needs a partner order, or a Viator booking ref, plus sale evidence. A match needs the click offer to equal the booked product. Locked by scripts/test-affiliate-sales-truth.mjs and scripts/test-affiliate-sales-view-pglite.mjs.
- Status: NEW

### 2027-01-01 · cursor (Wayfind lane) · #3980 weekly report still counted leads
- What happened: the formatted weekly report counted a keyed lead as a booking, dropped a dated commission with no order, changed totals when duplicate rows swapped order, and counted a future sale in the current window.
- Real cause: the headline used its own order rule, the weekly stage list kept only order-keyed rows, duplicate rows kept whichever arrived first, and the window check had no upper bound.
- Rule or check that prevents it: the headline and the stages use the same booking rule, dated non-order commissions stay in the weekly commission, a newer row wins or a same-time conflict stays unknown, and a window needs both dates. Locked by scripts/test-affiliate-sales-truth.mjs.
- Status: NEW

### 2027-01-01 · cursor (Wayfind lane) · #3980 Viator report sources disagreed
- What happened: the weekly report counted a Viator booking as confirmed from the raw feed after the sales view had already reversed that same booking.
- Real cause: the headline dropped the reversed sales row, then counted the raw feed row without reconciling the two sources.
- Rule or check that prevents it: the same booking is reconciled across the sales view and the raw feed before either count. A status conflict stays unresolved. A later posted time is not treated as the status update. Locked by scripts/test-affiliate-sales-truth.mjs.
- Status: NEW

### 2027-01-02 · cursor (Wayfind lane) · #3980 token matches and cancellation amounts
- What happened: a CJ or Impact sale could be marked matched from a click token and time window alone, and a Viator cancellation could treat an estimate or a forced zero as the commission.
- Real cause: the sales view confirmed a network sale when the token joined, without requiring the same named offer or a unique token, and the cancellation path filled a missing confirmed amount from an estimate or rewrote the stored amount to zero.
- Rule or check that prevents it: a network match needs one stored click, the existing time window, the same named offer, and a token used once. Unresolved candidates stay separate. A cancellation reports confirmed commission only, including an explicit zero, and does not rewrite the stored amount. Locked by scripts/test-affiliate-sales-truth.mjs and scripts/test-affiliate-sales-view-pglite.mjs.
- Status: NEW

### 2027-01-01 · claude.exe · place cards that opened empty
- What happened: about 20,400 of 22,057 Florida place cards opened with a name, a town and a score (the owner sent Frozen Ever After). Some held a description the whole time.
- Real cause: two. The sheet printed the description near its very bottom, and everything else (hours, phone, website, words) came only from live lookups whose free monthly allowance is gone within hours of the 1st. Nothing counted cards that opened empty.
- Rule or check that prevents it: a place card never depends on a metered lookup alone. Free facts we hold (`lib/openPlaceFacts.js`) travel with every details answer, and `lib/placeAbout.js` always has a sentence. Locked by `scripts/test-place-card-has-info.mjs` (real sheet, real route, 3 red proofs).
- Status: PROMOTED → scripts/test-place-card-has-info.mjs

### 2027-01-01 · claude.exe (Wayfind lane) · Photos that lost their photographer
- What happened: about 5,600 opened place cards showed a photo with no credit, and 400 more lost it after the first photo, although the owner's rule is a credit on every photo. The credits were on file beside each picture the whole time.
- Real cause: the sheet drew a credit only when the picture's address was exactly the one the live photo lookup had just returned. A saved file has two addresses (full and short), a second photo has no lookup, and list cards that draw the file itself never asked.
- Rule or check that prevents it: match photos, not addresses (`savedPhotoKey`), and let the photo find its own credit: the place id is in every saved file's path. Any card that draws a saved file uses `SavedPhotoCredit`. A photo on file with no credit is not shown; a credit we could not read never hides one. Locked by `scripts/test-saved-photo-credits.mjs`.
- Status: PROMOTED → scripts/test-saved-photo-credits.mjs
