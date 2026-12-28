## v8.66.22: Grahame Lesh & Friends is on the New Year's pages, with the Dec 31 start and ticket

Gemini's signed-out check on 2026-12-26 found the show missing from all 18 `/new-years-in-florida` pages, four days before it plays.

- **Root cause.** A curated row counts as a New Year's Eve event only when its stored name or subcategory says so. This run is titled with the act's name and filed as a concert, so it was skipped, even though the venue sells its Dec 31 performance as a New Year's celebration.
- **Fix.** `NYE_VERIFIED_SHOWS_2026` in `lib/newYearsEve.js` lists organizer-billed New Year's shows whose title does not say so, each checked on the organizer's own page (browardcenter.org, Dec 26). The row must still be displayable and run on Dec 31. A bowl game or light show that merely happens that day is still refused.
- **Right night.** The card shows the Dec 31 start, 9 PM, not the first night's 8 PM, and its button goes to the exact Dec 31 Ticketmaster performance through `/api/ticketmaster/go`, never Dec 30.
- **Wonderland Circus map point: not added.** The organizer's pages give the street address only (191 University Town Center Dr), no coordinates. A pin is not invented from an address; nearby cards keep showing no distance.
- Locked by `test-new-years-eve` (12 new assertions, 143 total): the show is kept, the same row under another slug is refused, a run with no Dec 31 night is refused, and the card's clock and ticket night are checked. It fails on the old code.

## v8.66.21: visit plan stop headings link their place cards

Follow up to v8.66.19. This changes the mention linker only, at the owner's request: heading text is unchanged and the link uses the pick heading's existing anchor and style.

- **Stop headings.** A visit plan stop heading whose name is exactly a verified venue in `lib/guidePlaceMentions.js` now links to `/places/<slug>`, using the same anchor as a linked pick heading. The same rule is ready for a pick heading that has no place id (none today). Links are still decided in reading order while the page builds its tree, and each venue gets one place card link per page.
- **Counts: 103 of 131 pairs** now render exactly one `/places/<slug>` link (82 before). All 82 earlier links still render, and the guard checks that.
- **28 cannot link without a decision or a copy edit**, each listed with its reason in the guard:
  - 18 sit only in a pick heading that already links the in-app detail `/p/<id>`. That route is pinned by `test-shell-key-guide-deeplinks`.
  - 6 names never appear in the guide's copy.
  - 1 heading names an event, not the venue.
  - 1 is a FAQ question.
  - 2 appear only in a search query, source label or ticket card.
- Locked by `check-guide-place-mentions`. It now counts only exact `/places/<slug>` links, so a `/p/<id>` link never counts. It includes stop headings in the reading order reference and has a no-regression check against the prose-only build.

## v8.66.20: a listed event's page reads its saved copy in about 18 ms instead of a 2 second scan

Follow up to v8.66.18. The live recrawl found 6 Ticketmaster event pages answering 500 under load (18 list links), each 200 one at a time.

- **Root cause.** When Ticketmaster fails briefly, the page falls back to the saved feed copy. That lookup (`k like 'ev%|%'` plus a JSON containment check) was a full scan of 2,503 feed rows, 332 MB, and took 2.1 seconds on an idle database. Under 20 parallel requests it passed its 4 second limit. The 6 rows were present, current and valid, in the city list feeds that had just shown them.
- **Fix.** The fallback first reads only the city list feed rows, by their exact cache keys: 22 rows by primary key, measured at 17.8 ms. The keys come from one new function, `lib/eventsFeedKey.js`, which the events API uses to write them and the list page and the fallback use to read them, so they cannot drift. An event in no list feed (a home app link, say) still gets the old lookup. Ticketmaster stays first, a definite Ticketmaster 404 or 410 is still a real 404, and past or called off events stay out. One `event_cache_fallback` log line (via, ms) shows when the fallback runs.
- The quoted key list was checked against the real database API: it matches a value with a comma and a space exactly, and the unquoted form does not.
- Locked by `test-event-detail-list-agreement`, which reproduces the miss: Ticketmaster answers 429 and the broad scan hangs, while the list feed row is there. It failed on the old code (9 failures). It also pins the Tampa key to the string stored in production, and checks that the API, the list page and the fallback all build keys through the shared function.

## v8.66.19: guide visit plans and quick answers link the venues they name

The live crawl of 2026-12-26 found 62 of the 131 venue pairs in `lib/guidePlaceMentions.js` not linked on their guide pages, because the mention linker skipped the visit plan and some other prose blocks. This changes the mention linker only (owner request; the guides area is otherwise untouched, with no restyle and no copy edits).

- **More prose links.** The first mention of a listed venue now links its place card in the visit plan (stop arrival, why and tip, section paragraphs, nearby stops), the quick answer, the teaser and the dek, sharing one per page set with the intro, pick blurbs, tips and FAQ answers. Each venue still links once per page, at its first mention in reading order: the page decides every link while it builds its tree (`splitMentions` at call time, visit plan prose pre-linked with `prelinkTexts`), never during render, because the server renderer can defer a subtree. `GuideVisitPlan` takes a `renderText` prop; headings, addresses and link labels stay plain.
- **Rendered coverage: 82 of 131 pairs** render exactly one link, measured by rendering the real blocks with each guide's data. The other 49 cannot link without a heading or copy change, and are listed with a reason in the guard. 25 appear only in a pick heading, 8 only in a visit plan stop heading, 6 never appear in the guide's copy, 4 only in a search query field, 3 only in a quick facts cell, 2 only in a map label, and 1 only in a FAQ question.
- `orlando-christmas-concerts-and-santa-2026` keeps its pairs. The guide ended on 2026-12-24 and left the sitemap, but its page still renders (archived, noindex), and 3 of its 4 venues link.
- Locked by `check-guide-place-mentions`, which now asserts rendered output. Every pair must render exactly one link or sit in the allowlist with a reason, and a pair on the allowlist that renders fails as stale. Each block must carry exactly the links a plain reading order split assigns it, and a reverse order render must match. Turning visit plan linking back to render time fails 27 checks.

## v8.66.18: a brief Ticketmaster failure no longer turns a listed event into a 404, and the JAX airport page loses a dead link

The live crawl of 2026-12-26 (20 requests at a time) recorded 404 on 7 Ticketmaster event pages linked from the Miami, Orlando and Tampa tonight, this weekend and this month lists. Requested one at a time about 2.5 hours later, all 7 answered 200. So the pages existed, and the 404 was made at request time.

- **Root cause.** The detail page asks Ticketmaster for the event on every request. When that call fails briefly (429, timeout, 5xx), it falls back to the event feed cache. Before this change, a miss there, or a failed or slow read (4 second limit), came back as "no such event", so the page answered 404 for a row the list had just shown. The page logs nothing on that path, so production logs cannot say which step failed during the crawl.
- **Fix** (`lib/eventResolve.js`). A brief failure with no cached copy now throws `EventSourceUnavailableError`, which the page answers with HTTP 500, never a 404. This was checked on a production build with Ticketmaster stubbed to 429: 500 for a phone browser and for Googlebot. A definite removal at Ticketmaster (404 or 410) still answers 404, also checked. The cache fallback now accepts the same rows the list reader can serve: fresh, or written in the last 30 days (its stale window). The still running check uses the list's `lastEventDay` rule; Ticketmaster rows carry one date today, so that changes nothing for them.
- **JAX airport page.** "Things to do in St. Augustine" pointed at `/things-to-do/st-augustine`, which is not published. It now links "Restaurants in St. Augustine" (`/restaurants/st-augustine`, a published page) in `lib/airports.js`.
- Locked by `test-event-detail-list-agreement`: stubbed fetch, pinned clock, env cleared by name. It failed on the old code (7 failures), and it checks every airport town link against `landingCityParams`, the param set the routes serve.

## v8.66.17: internal links point at the final address, never at a redirect

The live crawl of 2026-12-26 found 23 internal targets that answer with a 308 redirect, linked 186 times. Each link now goes straight to the page that answers. No redirect was added or removed.

- **One resolver.** `lib/internalHref.js` `resolveInternalHref` follows the SEO consolidation map (`lib/seoRedirects.js`, with a cycle guard) and turns `/places/<Google place id>` into the place's slug path. It never builds a URL of its own: every output is the input, a destination from the redirect map, or `placePath(id)`.
- **Event pages** link `/things-to-do/<town>` instead of the retired `things-to-do-in-<town>-florida` guides (`lib/eventRelatedPicks.js`).
- **Place pages** link the Christmas and New Year's hubs instead of the retired 2026 holiday guides, and drop an "Also featured in" link that would repeat another (`placeGuideLinks` in `lib/placeUsefulness.js`).
- **Guide "Next" cards** skip retired guides. Alphabetical order picked the boat parade guide for every Florida region guide (`lib/guideCta.js`, `lib/guideNow.js`).
- **/beaches nearby lists** only name published city pages, so Parrish, Ellenton, Lakewood Ranch and Orlando are gone from them (`landingNearbyCityLinks` in `lib/landing.js`).
- **Field articles** render the two raw place id links at the place's slug path (`lib/fieldArticleLinks.js`). The article data is unchanged.
- Locked by `check-no-redirected-internal-links`. It calls every one of these producers, for all 1122 places, 14 towns, 101 landing pages, every field article and every live guide, and fails on any href the redirect map, the place id redirects or `next.config.js` would 308.

## v8.66.16: four trip links the owner asked for, and compare pages list each comparison once

From the live link crawl of 2026-12-26 (`scripts/audit-site-structure.mjs`).

- **Trip links.** "Plan the rest of the trip" now links the Tampa Riverwalk guide to The Tampa Riverwalk place card, Disney World vs Universal Orlando to Universal Epic Universe, The Dalí Museum to The Ringling in Sarasota, and the Sarasota rainy day guide to Mote SEA (`lib/tripCrossLinks.js`). Every target is an existing place card. Locked by `check-trip-cross-links`, which now calls `tripCrossLinksFor` for each of the four and checks the Dalí place page carries its link.
- **Compare lists.** "More Florida comparisons" listed a link twice on 5 compare pages when a page's related links repeated another comparison. `moreComparisonLinks(page)` in `lib/comparePages.js` keeps the first entry per href, and the page renders it. Locked in `test-compare-pages`: unique hrefs, nothing dropped, and the page renders the helper.

## v8.66.0: FareHarbor (FHDN) commerce provider and booking webhook, shipping dark

Adds the plumbing for FareHarbor's affiliate network. It is switched off until two Vercel variables exist, and nothing on the site shows a FareHarbor card or button yet.

- **Redirect only.** `fareharbor` is a new provider behind `/api/commerce/go` (`lib/fareharborOffers.js`, 19 operator tours). It builds `https://fareharbor.com/embeds/book/<shortname>/items/<item>/?full-items=yes` (company level rows have no item), and adds `asn`, `asn-ref` (the click id), `ref` (the surface), `fallback=simple` and `full-items=yes`. With no `FAREHARBOR_ASN` set there is no link at all: the click lands on Wayfind, never on an untracked fareharbor.com page.
- **Each row was checked against FareHarbor's own public JSON** on 2026-12-11 and carries FareHarbor's item or company name. Four companies whose only known item id was a Gift Card are company level rows. The four Viator pairings kept in the file are unverified candidates and nothing renders from them.
- **Booking webhook** at `POST /api/commerce/postback/fareharbor?key=...`. 503 until `FAREHARBOR_WEBHOOK_SECRET` is set, 401 on a wrong key (constant time compare). It keeps no raw PII: contact, customers, note and waivers are never copied, only booleans for "a name, phone, email was saved". It emits `provider_postback_received` plus `booking_confirmed` (booked) or `booking_cancelled` (cancelled, or rebooked, which marks the replaced old booking). Each event carries a deterministic uuid so FareHarbor's re-sends collapse; amounts must be whole cents in range or they count as 0. The commission figure is an estimate of 15% of (pre-tax subtotal minus refunds), a planning number pending the FareHarbor affiliate agreement, for internal analytics only.
- **Migration not applied.** `20261211120000_fhdn_booking_integration.sql` (three RLS-locked tables, 19 inactive seed rows, public read without the commission columns) is declared pending in `scripts/migration-pending-apply.json`. Nothing reads or writes those tables yet.
- Locked by `check-fareharbor-commerce` (calls the code; no network).

## v8.65.2: place card trip links are full size tap targets

Measured live at a real 390 by 844 viewport after v8.65.0 shipped: the "Plan the rest of the trip" links on place cards (Busch Gardens, Adventure Island, SeaWorld) were 15px tall. They are now at least 44px, matching the guide, compare and events sections, which measured 44px or more.

## v8.65.1: unblock production builds (inventory cache test no longer reads the real service key)

Every production build since #3394 failed at `test-inventory-area-cache`: the reader falls back to `SUPABASE_SERVICE_ROLE_KEY`, production builds have that key set, and six cases expected the fake caller key. The test now clears that variable first, so it gives the same answer on a laptop, in CI and on the production build machine. Test only, no behavior change. Proved red with the variable set, green after.

## v8.65.0: guides link the places they name, and every upcoming event has a door

A crawl of all 2,251 sitemap URLs (`scripts/audit-site-structure.mjs`, report in `docs/site-structure-audit.md`) found guides that named venues without linking their place cards, compare pages that linked neither park they compared, 8 dead event links in the fall guide, and 173 event pages linked from nowhere but the sitemap.

- **Venue links in guide copy.** The first mention of a verified venue in a guide's intro, pick blurbs, tips and FAQ answers links to that venue's place card: 71 links on 25 guides, measured on the production build, from 131 linkable pairs in `lib/guidePlaceMentions.js`. The other 60 sit in headings, ticket offer titles and visit plan blocks, listed in the report as a follow up. Wrong-city cards, chains and generic names are excluded. Locked by `check-guide-place-mentions`.
- **Trip cross links.** A "Plan the rest of the trip" list on the Busch Gardens, Adventure Island and SeaWorld cards, both Busch Gardens vs SeaWorld comparisons, and the SeaWorld Christmas, Plant City Christmas, theme park Christmas and rainy day guides (`lib/tripCrossLinks.js`, 22 links). These are editorial only and never affect rankings. Locked by `check-trip-cross-links`.
- **Every upcoming event.** `/florida-events` now lists every eligible event by month below the rails, so no upcoming event page depends on the sitemap alone. Locked by `check-florida-events-directory`.
- **Fall guide.** 7 links to event pages that never existed now fall back to the official event URL, or to plain text when there is none (never a self link); Gatorland links its place card.
- **Tap targets.** The new trip links and directory links are at least 44px tall on phones.
- **Report lock.** `check-site-structure-copy` holds the report to its layout, impact order, real pages only, and the copy rules (no "best", no dashes, no real time claims) on every anchor and title.

## v8.64.1: keep city tour results out of the place offer ledger

City searches can show local tours without attaching them to a specific Wayfind place. Only offers tied to a verified place belong in the ledger. The offer verification job now distinguishes database write failures from successful rechecks.

## v8.64.0: a missing script is not a crash; one slow query is not a failing source; the family-day audit is current

Three Command Center emails from 2026-10-24, each traced to its cause and closed. Ledger: #1981 (this entry) and #1978.

- **"Build v8.63.0 is crashing for real users" (critical) → not a crash.** Every `app_error` on v8.63.0 was webpack `Loading chunk 7601 failed (timeout)`: the CommunityFooter chunk (the creator strip under the home feed) never arrived on datacenter Chrome for Windows sessions. Two real defects, both in `app/home.js`: the root ErrorBoundary replaced the WHOLE page for a failed footer, and it sent an untagged `app_error` the per-build crash rule counted. CommunityFooter and PoweredByStrip now load through `optionalChunk` (retry once, then render nothing and record `chunk_load_failed`); the boundary applies the reload-once chunk rule and tags `chunk`; `boundaryErrorsByBuild` excludes chunk rows; a new warn-only `chunk_failures_<build>` rule (6 failures / 4 people) counts delivery problems apart from crashes. Field evidence after deploy: `app_error` rows carry `build: v8.64.0` and, for chunk failures, `chunk: true`; `chunk_load_failed` appears for optional chrome. (#1981)
- **"A connected data source is failing: PostHog: This operation was aborted" (warn) → one 15s timeout.** `hogql()` retries a timed-out query once at 30s; only a second timeout (or a real HTTP error, never retried) is reported, as "timed out". `test-posthog-timeout-retry` (new). (#1981)
- **"Family-day verified filter facts lapsed" (warn, every 6h for 15 days) → re-audited.** Every operator page re-read (MODS and Orlando Science Center in a real browser); 19/20 entries renewed to 2026-11-27 with unstated facts withdrawn; PopStroke ("Opening Q4 2026") stays pending. The fuse now follows the live audit batch and counts pending entries instead of re-announcing a deliberately expired one. (#1981)
- **"INP is failing on mobile" (warn, field p75 532ms) → taps paint first.** PostHog attribution: nav tabs, search typing and sub-filter taps on `/` did 300ms to 2100ms of synchronous render before repainting. Cheap state stays synchronous; the feed swap, suggestion list and sub-filter batch run in `startTransition`. Lab shows the tap repainting immediately; the acceptance signal is FIELD INP p75 on mobile over the next 7 days (31 samples a fortnight, so one week is the earliest honest read). Field p75 also now ignores samples over 60s (a backgrounded tab's 153s "tap" was moving it alone). (#1978)
- **Build id** bumped to v8.64.0 so post-fix field rows are separable from the paged build.

## v8.56.34: dead cached Google photo links are found and removed before a reader sees a blank

A real-browser check found Universal Orlando Resort blank in Florida's Biggest Parks. `/api/photo` answered 302 "cache" to a Google photo link that Google now refuses with 403. Opening all 1,993 image links the site served that morning found 55 dead (79 cache rows). Their median age was 21 hours, and some had passed validation only 7 hours earlier. The coverage crawl had counted them as real because it never opened the image. The 79 rows were deleted in production on 2026-09-17, and Universal now serves a real photo.

- **Sweep.** New `lib/photoLivenessSweep.js`, run first by the `photo-warm` cron every 15 minutes for up to 45 seconds and 300 rows. It checks cached Google photo links, least recently validated first, with a HEAD request to the photo host (not a billable Places call).
  - A dead link's row is deleted, so the same run can refill it through the normal gated path.
  - A live link has its validation time updated in place, without restarting the 30-day clock.
  - The pulse note starts with `live <checked>/<dead> dead`.
- **Request path.** Revalidation now happens after 1 hour instead of 6, and every 3 hours instead of 24. A Google photo redirect is cached downstream for 3 hours instead of 1 day. The warm "served" marker lasts 2 hours instead of 12.
- **Tests.** New `test-photo-liveness-sweep` (13 assertions). `check-photo-cache-liveness` now requires the 3-hour bound.

## v8.56.33: hotel cards join the photo audit and the repair cron

`lib/photoSurfaces.js` registers a crawlable `hotel-stays` surface covering Stay Tonight (`/api/hotels`) and Stay Near the Action (`/api/trip-connections?mode=stays`). The new `hotelCardsForAudit()` counts every hotel card, including owned hotels with no Google place id and no photo, which show the branded fallback by design and are now reported as unsourceable instead of silently skipped. `photo-warm` uses the same card key.

- **Test.** `test-photo-warm` case n (90 assertions in total).

## v8.56.32: the photo repair cron reaches every surface

The 09:27 and 09:42 UTC `photo-warm` runs saw about 620 cards, all already served, while the 09:30 crawl still found 389 blank places, mostly on Date Night (268 cards) and Today Discovery (336 cards). A run reads roughly a quarter of the 360 work units before its collection budget ends, and the starting unit moved by only one per run, so every run re-read the same head of the list. Each run now starts a sixth of the list further on, so the whole list is covered about every six runs (90 minutes).

- **Test.** `test-photo-warm` case m (85 assertions in total) checks the stride and full coverage.

## v8.56.31: one exact-property image resolver for every hotel card

New `lib/hotelImage.js`, used by Stay Tonight (`lib/hotels.js`) and by Event Stays and Destination Stays (`lib/eventStays.js`, which also feeds the stays mode of `/api/trip-connections`).

- **Identity first.** A card gets a photo only when it names its property by a Google place id. There is no name guessing: an owned slug with no id gets the branded fallback, even when it has a photo reference.
- **Partner images.** Only providers in `HOTEL_IMAGE_PROVIDERS` count, and only when their media terms allow independent use, a written terms reference exists, the image names the same place id, carries attribution, uses https and is not stock, a refused host or a Commons hotlink. The widest image wins, whichever partner gets the click, and vaulting needs the provider's `vaultAllowed`. The registry ships empty: Stay22, the Vrbo template and the retired Booking.com link are search redirects with no property media, and Travelpayouts retired Hotellook.
- **Fallbacks.** Next come the owned or licensed copy, then the property's own Google photo reference (a reference naming another hotel is refused), then `/api/photo?place=<id>`, which serves the vault first and spends only through the ledger gate. Anything else gets the branded fallback.
- **Tests.** New `test-hotel-image-resolver` (22 assertions) covers identity, the terms gate, exact property matching, width choice, refused hosts, fallbacks and wiring. `test-event-stays` adds a check that another property's reference is refused.
- **Measured.** Of 452 owned hotels, 77 have a place-bound photo reference and 375 have no Google place id, so they keep the branded fallback. Only 3 of those 375 match an inventory hotel exactly by name within 150 m.

## v8.56.30: stale photo redirects stop living in browsers for a year

A real-browser check of the home page after v8.56.29 showed EPCOT still rendering a 6240×4160, 16 MB image, served from the browser's own cache with 0 bytes transferred. The live `/api/photo` answer was already the 640 px vault copy. The cause: `owned-free` redirects were sent with `max-age` of one year and `immutable`, so a browser that saw the free lane point at a giant Commons original, or at a Commons photo later rejected as the wrong place (39 rows), kept that answer for a year.

- **Redirect lifetime.** `owned-free` redirects now revalidate daily (`max-age=86400, s-maxage=86400`, no `immutable`), like Google redirects.
- **Cache generation.** Every card photo URL builder (41 lines in 32 files) adds `g=2`, so browsers request a fresh redirect instead of the pinned one. `/api/photo` ignores the parameter. The audit and warm helper and the server-side image scorer are exempt.
- **Test.** `test-free-source-hotlink` section F fails on any card builder without `g=2`, with a positive control. `test-free-photo-serving` B2 now requires the daily, non-immutable header.

## v8.56.29: EPCOT and every place card serve the vaulted photo, not a Commons hotlink

A live check found EPCOT in Florida's Biggest Parks loading a 1,280 px, 367 KB image straight from Wikimedia Commons. Its `wf_inventory.signals.photo_url` held that Commons rendition, and both the theme park rail and `/api/photo`'s inventory lane served it directly, so the resized copy in the `place-photos` vault was never used.

- **Policy.** New `isFreeSourceHotlink()` in `lib/imageHostPolicy.js` (upload.wikimedia.org, commons.wikimedia.org).
- **Readers.** `isPlaceOwnedPhotoUrl` and `/api/photo`'s inventory lane skip such URLs, and the theme park rail routes the card through `/api/photo` (by ref, or `?place=` when there is none). There the free lane serves the vault copy and refuses Google spend while a free photo exists. The free lane's own unvaulted rendition fallback is unchanged. The original URL stays on the row for provenance.
- **Warm coverage.** The first v8.56.28 run (08:25 UTC) filled 32 cards, up from 4, but saw only 541 cards because endpoint collection shared the 650 ms probe gate. Collection now uses its own gate at 80% of that spacing (520 ms, at most about 115 starts a minute, under the middleware's 120-per-minute per-IP limit), and the quarter-hour rotation covers the remaining surfaces on the next run.
- **Test.** New `test-free-source-hotlink` (22 assertions) covers host policy, readers, resolver, the EPCOT rail card (never admitted without an image source) and a mutation red-proof.

## v8.56.28: the photo repair cron keeps up with the backlog

The 07:14 UTC `photo-warm` run filled only 14 cards and left 758 unchecked, stopping at its collection deadline. Three causes, three fixes:

- **Parallel collection.** Surface endpoints were fetched one at a time. They now run four at a time behind one shared start-spacing gate (650 ms), which keeps every self-request under `lib/apiGuard.js`'s 120-per-minute window. Results are merged in the rotated job order, so counts are identical to a serial run.
- **Warm markers.** Only fresh `photo|<ref>|640` rows were settled in bulk, so cards served by same-place recovery, the free licensed lane or place-only discovery were re-probed every run. A short hashed marker (`photowarm|ok|<sha1>`, 12 hours) now records a served card, and `photowarm|miss|<sha1>` (6 hours) records a definitive `no-photo`, `negative-cached` or `owned-miss` answer. Both are batch-read before any probe. Pauses and transient failures are never marked, so those places retry. Markers only skip warm work; they never change what a user sees.
- **Cadence.** The cron runs at :10, :25, :40 and :55, and the starting surface rotates every quarter hour. The note now reports `known=` (settled blanks).
- **Test.** `test-photo-warm` (82 assertions) adds cases k, k2 and l, with red-proofs. Every older case runs with stubbed markers so no build can write to a real cache table.

## v8.56.27: place-only cards find their photo, and partner cards never show a broken image

A full production verification (06:41 to 07:20 UTC) checked 9,984 cards across 19 surfaces: 8,606 real images, 1,366 placeholders and 12 failed images. Two of those groups are closed here.

- **Place-only discovery.** 211 unique places were served as `/api/photo?place=<id>` with no stored photo name (most are not in `wf_inventory`), and every one resolved to `no-photo` without asking Google. `/api/photo` now passes `discoverPlace: true`. Such a request takes the ordinary gated path under a fixed discovery key (`places/<id>/photos/wfplacediscovery`): cache, probe, breaker, negative cache, one ledger grant, the free IDs-only lookup, then one media call on the name Google returns.
  - If the place has no photo, no media call runs, the grant is refunded and the key is negative-cached.
  - If the lookup fails, the discovery key is never sent to the media endpoint.
  - Test: `test-photo-spend-efficiency` case 7 (104 assertions). It fails when the stop is removed.
- **Broken partner images.**
  - **Blocked host.** `assets.usghostadventures.com` answers a gowayfind.com Referer with 403, so the Tampa Ghost Tour card rendered a broken image on 12 menu surfaces, and so would the St. Augustine and Key West ghost tour picks. The host is listed in the new client-safe `lib/imageHostPolicy.js`. The three menu offers move to `DELIBERATELY_UNPLACED`, and the intent pick accessors skip refused-host picks while keeping the data for when a licensed creative arrives. The referer is never stripped to get around the partner's hotlink protection.
  - **Oversized renditions.** Eight Commons renditions served to partner cards were 3,840 px wide and are now 1,280 px.
  - **Test.** `check-photo-surface-registry` covers both, with controls and red-proofs.

## v8.56.26: the photo surface registry counts place cards, not section headers

The first live `photo-warm` run reported 379 unsourceable cards, and a full extraction of every registered surface found 1,590 of 11,675 "cards" with no photo field. None were blank place cards:

- **Section headers.** Rail section headers (`{id:"upscale", name:"Upscale Birthday Dinner", places:[...]}`) were counted as places. `looksLikePlace` now requires a name plus either a real Google place id or a card photo field.
- **Escaped URLs.** React Server Components payloads carry card URLs JSON-escaped (`\u0026w=640`), and the HTML scan captured that tail into the place id, which accounts for the 35 false cards on `/florida-events`. The scan now stops at a backslash.
- **Test.** `check-photo-surface-registry` covers both, with red-proofs that re-run the old heuristics.

## v8.56.25: resized vault photos keep their shape

The vault resizer (v8.56.23) called Supabase Storage image transformation with only a width. That endpoint defaults to `cover`, which keeps the original height and returns a centre crop. Measured live: a 5,184×3,456 vault copy came back 640×3,456, and EPCOT's 1,280×853 came back 640×853.

- **Fix.** Every resized URL now adds `resize=contain`, which scales proportionally (the same photo comes back 640×427).
- **Test.** `test-photo-vault-rendition` section K requires `resize=contain` on every resized URL, and fails when it is removed.

## v8.56.24: photo-warm's cache check actually reads the cache

The first production run of `/api/cron/photo-warm` (05:13 UTC) paused correctly on the open daily quota breaker. But it reported 2,033 of 2,107 visible places as empty when most were served. Each Google photo name is about 700 characters, and the batched cache check sent 150 of them in one PostgREST `in.(...)` URL (over 100 KB). Every read was refused, and the check silently settled nothing.

- **URL-sized batches.** `chunkKeysForUrl` now sizes batches by encoded URL length (6,000 characters) instead of key count, and runs 6 reads in parallel.
- **Honest pulse note.** The note now reports `served`, `filled`, `free`, `empty` (attempted and still empty, plus unsourceable) and `unchecked` (not reached before a pause or the time budget), so a paused run no longer reads as thousands of empty cards.
- **Test.** `test-photo-warm.mjs` case (j) runs the real default path (`lib/serverCache.js` cgetMany) against a trapped PostgREST with real-length names. It has a red-proof: the unbounded budget that shipped fails it.

## v8.56.23: Oversized Commons originals no longer hotlink to phones, and 23 wrong place photo matches are corrected

Two separate audits of the free permanent photo lane, both closed in one release.

**Oversized Wikimedia originals.** 13 active `wf_place_photo` rows sat with `storage_path` NULL, every one a Commons ORIGINAL 3,000 to 9,000 pixels wide (Spaceship Earth, EPCOT, at 6240px). The vault refuses a download over its 15MB ceiling or slower than its 8 second timeout, so these never got a permanent copy, and the serving side then hotlinked the raw multi megabyte original straight to a phone.

- **New pure helper** `lib/photoVault.js#commonsRenditionUrl(url, width)`: turns a Commons original or existing thumbnail URL into the standard Commons thumbnail URL at the requested width, following Commons' own naming convention per file type (a plain raster keeps its extension, an `.svg` gets a rasterised `.png` rendition, a multipage `.tif`/`.tiff`/`.pdf` gets a `lossy page1` `.jpg` rendition). A non Commons URL, a malformed one, or an unconfirmed extension returns null rather than guessing.
- **`storePhotoPermanently` now prefers the 1280px rendition** (`VAULT_RENDITION_WIDTH`) over the raw original whenever a row's width is unknown or already known to be over 1600px, and retries once with the rendition when an attempted original comes back `too_large` or times out. Licence gating, the zero network refusal behaviour, and the Wikimedia identification header are all unchanged.
- **`lib/freePhoto.js#selectFreePhotoRow` never serves a raw original over 1600px** as its fallback. When there is no vault copy yet, an unknown or oversized width row is served through the same 1280px rendition instead; a small, known width row still serves its original unchanged.
- **The scheduled photo cron now re attempts vaulting** for a small, bounded page (10 per run) of ACTIVE rows still missing a vault copy, in addition to its ordinary candidate work, so a row whose one vault attempt failed transiently is no longer stuck forever.
- New guard `scripts/test-photo-vault-rendition.mjs`: the URL rewrite table, the vault's rendition preference and retry behaviour, the small original control, `selectFreePhotoRow`'s guarantee, `isOwnedPhotoUrl` accepting both shapes, and the cron's bounded retry pass, each with a red proof.

**Wrong place photo matches.** A hand audit of production found 23 named ACTIVE free photos that were clearly a different place, a different city, or not a picture of the place at all: a Blue Ridge Parkway road shield attached to Blue Ridge Park, a Château Frontenac photo attached to a restaurant named Château 13, a Congo river aerial attached to Congo River Rapids, a person's category photo attached to Panther Park, a county locator map attached to Holmes Beach, and eighteen more of the same shape.

The general failure mode in `lib/commonsPhotos.js`'s identity check had four parts: the full name token match read an overly broad haystack (title, description, object name, and every Commons category together), so a file merely CATEGORISED under a conflicting place name could complete an otherwise unmet name token; there was no check at all for a conflicting location word (another city, another country, another US state) appearing in the file's own title; a short or generic brand name got an unwarranted geo gate exemption whenever the title merely named the correct city, even a city three miles from the actual venue; and there was no check ruling out a file that was never a photo of a place at all (a road shield, a logo, a locator map, a person's own category).

- All four are closed with a minimal, additive `guardAgainstWrongEntity` check placed immediately before the two existing accept points, so no pre-existing rejection's reason changes: the name token haystack is narrowed to title and object name only, a new conflicting location token list (US states plus the other real false positive cities and countries) is checked against the file's own title, a new conflicting venue type check catches a place and a file naming two different kinds of venue at the same address (a Park versus a Field), and a new non place media and person category check rules out a shield, logo, map, or person's own category before it is ever trusted.
- Every one of the 23 audited false positives is now rejected, and every audited correct match (Epcot, Siesta Key Beach, Caspersen Beach, the Ringling Museum, and Busch Gardens Tampa Bay, the last accepted only through the place's own Wikipedia lead image, never through Commons direct) still accepts, with a positive control proving a place is never penalised for its own name.
- New guard `scripts/test-commons-identity.mjs`, with 3 red proofs confirming the haystack narrowing, the wrong entity guard, and the tightened short brand geo radius are all load bearing.

### Also in v8.56.23: every place card surface is registered, measured and self healing

- **One canonical registry of photo surfaces.** `lib/photoSurfaces.js` lists 24 place card surfaces with the components that render them and the endpoints that feed them. The home rails, theme parks (the EPCOT hole), family, today, night out, date night, birthday, lunch, fall, summer, extra miles, deals, experiences, partner menu offers, landing and category pages, beaches, Florida towns, paid landings, guides, the events index, coupons, discovery and detail surfaces, and event pages are all listed. `scripts/check-photo-surface-registry.mjs` fails when any app file that renders a place photo is missing from the registry. Removing theme parks makes it fail, which is its red-proof.
- **A production crawler.** `scripts/photo-coverage-crawl.mjs` walks every registered surface for every landing city and probes each card photo with the no-spend probe header. It prints totals only.
- **Production finishes the job itself.** New hourly cron `/api/cron/photo-warm` (minute 10) collects the visible places from the registry. It settles fresh canonical cache rows in one batched read and probes the rest at a paced rate. For each true miss it makes one real `/api/photo` request, so the existing gated path does the work: ledger, daily breaker, refunds, negative cache, fresh name, free lane. The run is bounded by `PHOTO_WARM_MAX` (default 150) and a time budget. It pauses on quota-open, spend-denied, gate-shut or unconfigured, and resumes on the next hourly run after Google's reset. Non-production runs make zero requests. It never imports the spend gate and never names a Google endpoint. `scripts/test-photo-warm.mjs` covers it (54 assertions, red-proofs included).
- **Vault copies are served resized.** 109 of 159 vaulted free photos were over 1 MB (max 14.7 MB). `vaultPublicUrl` now serves them through Supabase Storage image transformation at 640 or 1280.
- **Wrong place photos removed in production.** 39 active free photos that showed another place, or no place at all, were set to `rejected` on 2026-09-17.
- **Security policy.** The report-only `img-src` now lists `upload.wikimedia.org` and `*.supabase.co`, the two free lane hosts, so real card images stop producing reports.

## v8.56.22 - Red Bull Dance Your Style Tampa weekend guide, with the event map inside the article

Owner request, 2026-09-16: a blog guide for the Red Bull Dance Your Style USA National Final in Tampa (Sat Sept 19, Tampa Convention Center) on the new guide standard, with Unsplash photography, SEO for a trending search, the event map with nearby recommendations like the events page, and place card rails around the venues.

- **New dated guide** `/guides/red-bull-dance-your-style-tampa-2026` (`lib/guidesRedBullTampa2026.js`): facts box, six sections (Saturday final, Friday Battle Day at The RITZ Ybor, the crowd vote format, the Top 16, Florida's stake, eat and drink), FAQ, and a sources list. Every fact was checked 2026-09-16 against the City of Tampa, both Eventbrite listings, The RITZ Ybor, Creative Loafing Tampa, Visit Tampa Bay and Red Bull. Keep the URL permanently; expire promotion after the event.
- **Event map inside a guide.** A guide can now name a curated event (`eventMap: <wf_events slug>`); the article renders the same shared `<EventWhere>` block `/florida-events/[slug]` uses (Apple map, route, numbered nearby picks) from the same `fetchCuratedEventBySlug` row and `cachedEventPairings`. A failed read or missing row renders no map and logs `[guide-event-map]`; the article never fails. Only this guide opts in.
- **Place rail** `red-bull-dance-your-style-tampa-2026` in `lib/guidePlaceRails.js`: five exact place IDs near the Convention Center and four in Ybor City, through the existing exact-ID, operational, photo-gated resolver.
- **Hero photo**: `public/guides/unsplash/dance-battle-ilja-tulit.webp` (Ilja Tulit, Unsplash License, free download, 1600x1068), labeled illustrative; recorded in `lib/guideHero.js` and `public/guides/CREDITS.md`.
- Related links, three quick choices, guide counts 43 to 44, and the regenerated SEO audit.
- The two nights already exist as curated `wf_events` rows published 2026-09-16 (`red-bull-dys-national-final-usa-2026`, `red-bull-dys-battle-day-tampa-2026`).

## v8.56.21 - Ask Google for the current photo name first, then pay once

The first five visible empty cards filled after v8.56.20 shipped all carried expired stored photo names. Each one paid a billed dead-name media call, then a Place Details lookup, then the real media call: two billed Place Details Photos events per picture (ledger +10 for 5 photos). With about 2,959 visible cards still empty, that would have doubled the repair cost and overrun the monthly cap.

- **Fresh name first.** `/api/photo` now passes `freshFirst: true`. For a cold miss, the resolver first asks Place Details for the place's current photo name (`fields=photos`, billed as Place Details Essentials (IDs Only), listed by Google with unlimited free usage on 2026-09-17), then makes exactly one media call on that name. The stored name is never tried first.
- **No photo means no paid call.** If Google reports the place has no photo, no media call runs, the resolver's photos grant is refunded (it was never billed), and the ref is negative-cached for 24 hours (`fresh-nophoto`).
- **Fallback.** If the lookup itself fails, the stored name is tried once and the stored-name heal does not repeat the lookup. A quota rejection on the fresh name (`fresh-failed:quota`) trips the daily breaker like any other quota answer.
- **Unused grants.** `defaultFetchOwnedUri` now refunds a photos grant the resolver took but no media call used.
- **Scope.** The flag is opt-in, so direct resolver callers and every existing hermetic guard keep the stored-name order. Both Place Details requests share one URL builder, so `test-photo-upstream-truth` still counts three endpoint literals.
- **Tests.** `test-photo-spend-efficiency.mjs` gains case 6 (fresh found, no photo with refund and negative cache, lookup failure fallback without a repeat lookup, quota trip, a no-flag control, and a route wiring check), for 85 assertions. Disabling the flag or the unused-grant refund turns it red. 654/654 guards green.

## v8.56.20 - One photo, one paid call, no matter how many widths asked for it

Google Cloud metrics, checked 2026-09-16: every billed photo call traces to `defaultFetchOwnedUri` inside `lib/placePhotoServe.js`, one ledger grant per outbound request. With v8.56.19's classifier now telling billed and non billed apart correctly, the next question was how many of the billed calls were actually necessary. Five sources of waste were still spending real money on photos Wayfind had already paid for once.

- **Every card width now folds onto one canonical fetch.** Cards were asking Google for the same photo at eight different widths (240, 280, 400, 480, 600, 640, 720, 800, plus 1200 for heroes), each width its own cache key and, cold, its own paid call. `lib/photoCacheRecovery.js` exports a new `canonicalPhotoWidth(w)`, folding every request at 800px or under to 640 (a hero width over 800 keeps its own exact size, since a hero genuinely needs the bigger asset). `resolvePlacePhoto` fetches Google at the canonical width and writes the cache row at that width, so 240, 400, 480, 600, 640, 720 and 800 all land on the same 640 row. `photoCacheCandidateWidths` is widened to match on the read side, so the thousands of rows already cached at the old per width keys are still harvested for free instead of thrown away.
- **A stale or 400 skip response no longer spends a second grant proving the same answer twice.** `tryName()`'s follow request used to run after any skip class, including `stale` (404) and `client` (400) — but Google's follow URL for an expired or malformed name returns the identical rejection, so that second media grant bought nothing before the resolver moved on to its Place Details self-heal anyway. Follow now runs only when the skip class is `unowned`, the one case where the redirect genuinely differs from the skip.
- **Concurrent requests for the same photo now share one paid attempt.** A module-level in-process singleflight in `resolvePlacePhoto`, keyed by ref and canonical width, holds every concurrent caller on the first one's in-flight promise instead of each racing Google (and the ledger) separately. Probe requests are never held — they still resolve independently and never enter the paid section at all.
- **A ref that is proven to have no good photo stops being re-asked forever.** An owned-miss whose upstream can never change on a plain retry (a self-heal that found no photo, found the same dead name again, or itself failed on the healed name; a ref that resolved unowned; a redirect Google itself sent to a place we did not ask about; or an unparsable photo response) is now negative-cached for 24 hours (`photoNegativeKey`, `NEGATIVE_CACHEABLE_UPSTREAM`). A cached negative miss returns before `authorizeSpend` is ever called — zero ledger grants, zero Google calls. Never cached: `quota`, `key-denied`, `server`, `network`, a plain ledger `denied`, or a stale-heal that was itself denied — those are transient or Wayfind-side, not a fact about the photo. `/api/photo`'s free-recovery path (the same list `quota-open` joined last release) now also recovers a `negative-cached` miss for free, and `recordPhotoOutcome` and the `x-wayfind-photo-upstream` header both carry it.
- **A non-production deployment can no longer spend the production photos ledger.** `spendAllowPhotos()` in `lib/spendGate.js` now refuses to spend at all unless `VERCEL_ENV === "production"`, with a single explicit escape hatch (`WAYFIND_ALLOW_NONPROD_PHOTO_SPEND=1`) for the rare case that needs it. A Preview deployment or a local `next dev` pointed at production environment variables previously had no barrier stopping it from billing the same ledger as production traffic.
- **CSP audited, not widened.** `next.config.js`'s `img-src` no longer lists `*.googleapis.com`: grepping the app confirms `isOwnedPhotoUrl` explicitly rejects a googleapis.com hostname, there is no Google Maps JS SDK image embed anywhere in the codebase, and the only other googleapis.com use is the server-side Geocoding JSON fetch, which never touches an `img` tag or the browser at all. `lh3.googleusercontent.com` and the ggpht hosts, the actual owned-photo redirect targets, are unchanged.
- **New guard `scripts/test-photo-spend-efficiency.mjs`**, registered right after `test-photo-quota-truth.mjs`: width dedup across the full card width set with a hero control that still spends its own grant, an in-process concurrency control proving two simultaneous requests for the same ref share one grant and one Google call, a stale and a 400 heal control proving no follow request runs, a positive control proving an `unowned` skip still follows, a negative cache control proving zero grants and zero fetches on a repeat request against a proven miss (with a control proving a quota rejection is never cached and a stale negative-cache row is correctly ignored, not treated as a hit), and a `spendAllowPhotos` control across every `VERCEL_ENV` value. Three red-proofs cover re-enabling the follow-on-stale request, removing the singleflight, and removing width canonicalization.
- **Existing guards updated to the new rule, none weakened.** `test-photo-upstream-truth.mjs`, `test-photo-quota-truth.mjs`, `test-photo-cache-width-reuse.mjs` and `test-photos-paid-cap.mjs` all had their scripted Google interactions and grant counts re-derived by hand for the follow-only-on-unowned rule; `test-photo-cache-width-reuse.mjs` additionally gained new negative controls (an off-list width that must never substitute) to keep its coverage meaningful now that the harvest list is wider. `test-photos-paid-cap.mjs` and `test-free-photo-serving.mjs` now run with `VERCEL_ENV=production` set, matching the new nonprod spend block.
- **Not changed:** the Google-status classifier, the refund and daily-breaker logic, `wf_photo_outcome_daily`, the Wikimedia lane, the stock-photo fallback, and the 30-day cache clock. The same-place recovery in `lib/photoCacheRecovery.js` stays read-only and stays SAME Place ID / FRESH rows only; canonicalization only changes which widths it is willing to match, never what it is willing to serve.

- **Hermetic breaker in tests.** A caller that injects its own fake Google (`deps.fetchOwnedUri` or `deps.fetchImpl`) no longer reads or trips the live `google-photos-quota` breaker. The first Vercel preview build of this release ran the suite with production Supabase env present while the real breaker was still open from the 2026-09-16 quota day, and `check-no-imageless-card` failed on an unrelated quota-open. Production never injects a fetcher, so its breaker behavior is unchanged. Locked by a new hermetic case in `test-photo-spend-efficiency.mjs`, which fails when the change is reverted.

## v8.56.19 - Google's own console said 32 a day, not 175,000

Google Cloud console, checked 2026-09-16: Places API (New) quota `GetPhotoMediaRequest per day` carries a MANUAL OVERRIDE of **32** (Google's own default is 175,000), and September's usage was already **34** — over 100% before the month was half over. Wayfind's own `photos` ledger told a completely different story: **1,170** counted spent in September, against a real serve rate of roughly 32 a day. The ledger was not lying about attempts — it was counting every attempt as if it were billed, and most of them were not.

Google's own billing table for this endpoint: OK, 404, and INVALID_REQUEST-with-a-bad-parameter are billed. INVALID_REQUEST-with-a-missing-parameter, REQUEST_DENIED, OVER_QUERY_LIMIT, RESOURCE_EXHAUSTED, a 403/429 rate limit, and a 500/503 UNKNOWN_ERROR are **not** billed. Wayfind's classifier never read Google's error body at all — every non-2xx became the same generic miss, spent the same ledger grant, and (worse) the same expired-ref self-heal ran against a quota rejection exactly as it would against a stale photo reference, burning a second, unrelated ledger grant on a call that was never going to succeed.

- **`lib/placePhotoServe.js` now reads Google's own error body** (`error.status`, never `error.message` — that text is never logged or returned) and classifies by it: `RESOURCE_EXHAUSTED`/429 is `quota`; 403 `PERMISSION_DENIED` (or an unparsable 403) is `key-denied`; 5xx/`UNAVAILABLE`/`INTERNAL` is `server`; `NOT_FOUND`/404 is `stale`; everything else 4xx is `client`. The expired-ref self-heal (a Place Details lookup) now runs **only** for `stale` and a 400 `client` — never again for `quota`, `key-denied`, `server`, or a thrown `network` error. The one bounded retry is unchanged: server/network only, never quota or any 4xx.
- **A non-billable attempt is refunded to the ledger.** New `refundToLedger()` in `lib/spendGate.js` and a new RPC, `wf_spend_refund` (migration `20260916120000_wf_spend_refund_and_photo_outcomes.sql`, SECURITY DEFINER, same monthly ledger row `wf_spend_take` writes). Every `photos` or `details_ids_only` grant whose call resolves to `quota`, `key-denied`, or `server` is refunded exactly once — including the first, pre-paid grant of a request. `network` and `stale` are never refunded (a stale ref genuinely bought a look at a real photo; a thrown error never reached Google at all, so there is nothing Google billed to give back).
- **A daily breaker stops asking Google at all once today's quota is gone.** Reuses the existing provider-health breaker (`lib/providerHealth.js`) under `"google-photos-quota"`: a `quota` outcome trips it for the time remaining until Google's own reset — Pacific midnight, DST-safe, plus a 60s buffer, floor 60s / ceiling 25h. While it's open, the resolver returns a `quota-open` miss before `authorizeSpend` is ever called — zero ledger grants, zero Google calls, zero cost. `key-denied` and `server` do not trip it: those are Wayfind's key or Google's own outage, not the daily photo quota.
- **`GET /api/health/photos` gets a `photoAllowance` block**: `{month, cap, used, remaining, controllingCap: "wayfind-ledger", today: {ok, quota, server, network, keyDenied, ledgerDenied, quotaOpen, refunded, other}, breaker: {open, until}}`, fed by a new `wf_photo_outcome_daily` table and `recordPhotoOutcome()` telemetry call from `/api/photo` (400ms-bounded, fire-and-forget, never throws, never runs for a probe request). A missing `wf_photo_outcome_daily` table (not yet migrated) reads as `today: null`, never a 503 — this endpoint still answers every other question it always answered.
- **New guard `scripts/test-photo-quota-truth.mjs`**, registered right after `test-photo-upstream-truth.mjs`: positive and negative controls for every classification (including the Google-status-driven ones a bare HTTP code can't distinguish, like 403 PERMISSION_DENIED vs. an unparsable 403), a breaker-open control that proves zero `authorizeSpend`/fetch calls happen, a probe control that proves a probe request never even asks the breaker, invariants (refunds never exceed grants, `stale` never refunds), and 3 red-proofs against the exact defect this ships: healing a quota rejection, refunding a stale hit, and skipping the breaker check.
- **The controlling cap is still the Wayfind ledger** (`wayfind-ledger` — the `GOOGLE_PHOTOS_MONTH_CAP` ceiling when paid photos are on, the 950 free-tier fallback when they're off; `CAPS.photos` is untouched). Google's own daily ceiling is a separate console setting this code does not read live; it shows up here only indirectly, through `today.quota` and `breaker.open`. **Owner-approved console change, 2026-09-16:** project `project-2ec3573d-0da1-4836-853` ("My First Project", number 699204040305, the only project in the account carrying Places API traffic), Places API (New) `GetPhotoMediaRequest per day` raised from the manual override of **32** to **100** (Google confirmed: "Change GetPhotoMediaRequest per day from 32 to 100"). 100/day x 31 days = 3,100, so the Wayfind ledger's 3,000/month stays the controlling budget boundary. A single live request on v8.56.18 right after the change served Pomegranate Frozen Yogurt (previously a repeatable owned-miss) as a real 93 KB photo.
- **Not changed:** `lib/serverCache.js`'s cache clocks (20–27 day jitter, 25-day cron), `lib/stockPhoto.js`, the shuffle, `wf_photo_repair_queue`'s own logic, the Wikimedia lane, any `CAPS` value, and the `degraded !== false` guard. The migration (`wf_spend_refund`, `wf_photo_outcome_daily`, `wf_photo_outcome_bump`) was applied to production with owner approval on 2026-09-16 before this release shipped, and verified there: SECURITY DEFINER, no anon/authenticated execute or select, service_role only, and a rolled-back probe showed a refund taking a row from 3 to 2 and a refund of 5 flooring at 0.
- **Sibling search:** the same "silently collapse any non-2xx into null/empty with no billing distinction and no refund" shape also exists in `app/api/cron/hero-images/route.js` (`photosOf()`, a `details_ids_only` fields=photos call) and `lib/placeDetails.js` (`details_enterprise`), plus softer variants (fallback-to-inventory or fallback-to-stale, no refund path) in `app/api/places/details/route.js`, `app/api/places/search/route.js`, `app/api/places/refresh/route.js`, `app/api/places/autocomplete/route.js`, and `app/api/city/unlock/route.js`. None of these charge against the `photos` SKU this release fixes, and none are touched here — reported for a future pass.

## v8.56.18 - One place card everywhere, and no Directions button on any card

Owner direction, 2026-09-16, with three screenshots: every place card must look like the horizontal rail card (Kids Empire Bradenton), with no Directions button. Tapping the card opens the detail page, and Directions lives there. This was first decided in v8.11 (2026-08-18) for IconicPlaceCard, but it kept coming back because eleven rails each passed their own `cta={{ label: "Directions ↗" }}` into `RailCard`.

- **Directions removed from every rail card:** Night Out, Worth Eating, Lunch Break, Summer Picks, Date Night, Today, Creator Picks, Breakfast, Birthday, Exploding Near You and the place cards in the Fall rails. Fall event cards keep their ticket button; booking and affiliate buttons are untouched.
- **Protected at the component, not only at the callers.** `RailCard` now drops any CTA labelled Directions, or any CTA that points at Google Maps or Apple Maps under another label (`isDirectionsCta`). A new rail that passes one gets the standard card, not a different one.
- **One photo size.** The stacked home and Food lists used a 36% photo column, so their photo was far bigger than the rail card's. Every card now uses the same 96px column (108px on desktop) from `lib/placeCardStandard.js`.
- **Stacked lists fill the phone.** Below 900px a stacked list card fills its column instead of stopping at the 440px cap, which left an empty strip on the right while the rail above filled the screen.
- **New guard `check-place-card-no-directions`:** fails if any card-rendering file builds a Directions CTA, proves `RailCard` drops a labelled or relabelled maps CTA, proves a real booking CTA still renders, and checks the four standard actions. It goes red when the old NightOutRails code is restored. `check-place-card-standard` and `test-home-first-paint` now assert the single photo column and the full-width phone list.
- **Unchanged on purpose:** the Fall seasonal skin, the detail sheet's Directions button, and the "Directions" link inside the paid sponsor attachment under a sponsored card (a sponsor contract surface, not the card face).

## v8.56.17 - The Hilton giveaway prompt now uses the owner's card design

Owner-supplied design, 2026-09-15. The giveaway popup in `app/home.js` is rebuilt to match it: a resort photo hero (`public/brand/giveaway-hilton-orlando-hero.jpg`, cropped from the owner's artwork with its baked-in close button removed), a gold-rimmed dark card, the "WAYFIND GIVEAWAY" eyebrow, a two-line headline with "Hilton Orlando" in the gold gradient, a two-step "Share 3 → You're entered" strip and one full-width gold CTA, with "How it works" underneath.

- **Mechanics unchanged.** Same timer, same once-a-day and 3-day snooze rules, same `wf_gw_pop` / `wf_gw26` keys, same focus trap (`gwPopDlgRef`), same rules sheet.
- **The CTA follows state:** signed out reads "Sign in to enter" (or "Sign in to lock your entry" once they have shared); signed in reads "Find a place to share" / "Share N more to enter" and opens food results; entered reads "Keep exploring". The step strip shows "N of 3 shared" in progress and fills the check once entered.
- **Copy says "by Oct 31", not the artwork's "by Nov 1".** The official rules close entries October 31, 11:59 pm ET and draw on or about November 1, so "by Nov 1" would promise a day that does not count.
- New events: `giveaway_pop_signin`, `giveaway_pop_rules`. Existing `giveaway_pop` and `giveaway_pop_browse` unchanged. The old "Keep exploring" text link is gone; the close button, backdrop tap and Esc still dismiss with the snooze.
- Close target is 44px, the dialog is labelled by its heading, and the card scrolls inside `100dvh` on short screens.

## v8.56.16 - The first real hourly drain returned 504 and wrote nothing at all

v8.56.14 moved the at-risk photo drain to hourly and called it 600 decisions a day. The first scheduled run under that schedule, 2026-09-09 18:35Z, returned **504** and wrote **nothing** — no pulse, no decisions, no trace but a Vercel status code. The real rate was zero an hour, invisibly, while the schedule looked healthy.

`maxDuration` on `/api/cron/place-photos` was **60s**. Twenty-five candidates — each up to four Wikimedia calls at `POOL_SIZE` 2, plus a full-resolution Commons download and upload for every hit, on top of an at-risk view read measured at 4.7s warm and 12.4s cold — does not fit in sixty seconds. The platform killed the function mid-flight, and because the route does not call `recordPulse` until `runBackfill` **returns**, the job could not report that it had been killed. `app/api/cron/job-watch` cannot see a job that never reported: this is the failure class `scripts/check-cron-honesty.mjs` exists to prevent, one layer up from where that guard looks.

**Raising the ceiling alone would only buy the same silence a bigger clock.** What ships is the pair.

- **`maxDuration = 300`, and a `WORK_BUDGET_MS = 255_000` the worker is actually held to.** The gap is deliberate: 45s of headroom for the at most `POOL_SIZE` candidates still in flight when the budget expires, their upserts, and the pulse write.
- **`runBackfill` takes `deadlineAt`** — an absolute epoch-ms after which no NEW candidate is started. It is not a timeout on work in flight: a candidate that has begun finishes, its row lands, and it is counted. Candidates never started are recorded as `outcome:"unstarted", reason:"deadline"`, counted in `deadlineStopped`, excluded from `attempted`, and — because nothing is written for them — left exactly where they were in the worklist for the next hourly run. The run reports `partial: true`, and callers must not read it as a complete drain.
- **The pulse is always written**, and on a short run its note says `PARTIAL: stopped on its own 255s budget with N candidate(s) unstarted`. A run that ends by choosing to stop can say so; one that is killed cannot.
- **The CLI is unchanged** (`deadlineAt` defaults to `null`) — it has no platform ceiling to sit inside.

Guarded by Section J in `scripts/test-photo-vault-wiring.mjs`: an already-spent budget starts zero candidates by call count (J1); a budget expiring mid-run keeps every started candidate's row and writes none for the unstarted ones (J2); a two-run resumability proof where the second run picks up exactly what the first left and re-decides none of what it finished (J3); the route's ceiling/budget pair, the `deadlineAt` it passes down asserted **on the call**, and the pulse still filed on a partial run with `PARTIAL` in the note (J4); and a no-budget run behaving exactly as before, as the positive control (J5). Red-proved: removing the deadline check (9 red), setting the budget equal to the ceiling (3 red), and raising `maxDuration` **without** passing the budget down — the tempting half-fix — (3 red).

Also in this release: `supabase/migrations/20260909_wf_photo_at_risk_undecided.sql` is **removed**. It was a draft for the follow-up worklist-view change and reached `main` only by accident, swept into #1222 by a worktree collision. It was never applied, which left `check-migration-reconciliation` failing on `main`. It returns with its apply, not before.

## v8.56.15 - A Wikimedia 429 was being filed, permanently, as "this place has no photo"

`lib/placePhotoBackfill.js` writes a permanent `status:"rejected"` row for every null `findCommonsPhoto` returns, and its own header states the rule: *"EVERY WRITE IS EFFECTIVELY ONE-SHOT ... this worker never re-decides a place it has already decided."* That is the right property for a decision and the wrong one for a guess — and until this release, every failure mode in `lib/commonsPhotos.js` collapsed into the same null with the same honest-sounding reason. A Wikimedia 429 at step 1 was recorded, forever, as `no_wiki_candidate` ("Wikipedia has no article for this place"); a timeout at step 3 as `no_lead_image`. Neither is distinguishable afterwards from a real miss, and neither is recoverable.

`lib/wikimediaFetchPolicy.js` makes it a cascade on purpose: it answers a **synthetic 429** to every request queued during a Retry-After window, so ONE real 429 from Wikimedia could permanently and wrongly reject every remaining place in that run. This repo already recorded the shape once — `http_429 x52` in a single 100-candidate popularity run on 2026-09-07 — and #1214 exists because Wikimedia 429'd this very lane for not identifying itself. **v8.56.14 raised the lane from 25 decisions/day to 600, multiplying both the Wikimedia traffic and this failure mode by the same 24x.** This is the correction.

- **The rule, and the only one decidable from inside a fetch wrapper:** an outcome is DEFINITIVE only when a response arrived, was 2xx, parsed, and the answer was empty. A non-2xx (the policy's synthetic 429 included), a network throw, an abort/timeout, or a parse failure is not evidence that Commons lacks a photo — it is evidence we did not get to look.
- **`lib/commonsPhotos.js`** wraps the caller's fetch in `observeFetch` and snapshots a failure counter around each of the four steps, so a failure at step 1 can never be blamed on step 3. Reasons split into `unavailable_opensearch | unavailable_pageinfo | unavailable_lead_image | unavailable_imageinfo`, with `error:*` from the outer catch; the existing `no_*` / `identity_*` / `license_*` reasons are now emitted **only** on the 2xx-and-empty path. Implemented as a wrapper rather than by editing the helpers because steps 1 and 2 run through `lib/popularity.js`'s `wikiOpensearch`/`wikiPageInfo` — a sibling lane's file this lane must not reach into. The never-throws contract and the `photo | null` return shape are unchanged, so no caller moves.
- **New exported pure `isUnavailableReason()`** — the worker branches on it and the guard asserts on it, so there is one predicate rather than a copy.
- **`lib/placePhotoBackfill.js`**: an `unavailable_*` outcome writes **no row at all** and counts as `deferred`; the place keeps no `wf_place_photo` row, stays in the worklist, and is retried next run. `deferred` is deliberately **not** `failed` — the cron route pages the owner on `failed === attempted`, and a Retry-After window is normal operation. It also now holds the controller `installWikimediaFetchPolicy()` returns and asks `canRequest()` before starting each candidate — the exact use that module's own header specifies — so a candidate whose turn arrives during an open backoff window is never started and never enters `attempted`.
- **Guarded.** `scripts/test-commons-photos.mjs` Section C: a 429, a 500 and a thrown fetch at each of the four steps all report `unavailable_*` (C1), while a 2xx carrying an empty answer keeps its original definitive reason (C2, the positive control); the real `createWikimediaFetchPolicy` synthetic-429 path (C3); and the predicate's own truth table (C4). `scripts/test-photo-vault-wiring.mjs` Section I: zero rows written for an unavailable outcome proven by call count, with a definitive miss writing exactly one row as the positive control (I1/I1b); zero candidates started through the real controller with a Retry-After window open (I2); and a fully-deferred run not paging while a fully-failed run still does (I3). Red-proved: collapsing step 1 back to `no_wiki_candidate` (7 red), `isUnavailableReason` always false (19 red), removing the `canRequest()` check (6 red), counting a deferral as a failure (3 red) — each restored byte-identical and re-green.

**Known and deliberately not fixed here:** the ~1,378 rejections already on `wf_place_photo` are ambiguous by construction — a lost request and a real miss wrote the same string — so none are re-opened. Under the vault's design, re-opening a place is simply deleting its rejected row. A counted breakdown by reason and at-risk status is in the session doc for the owner's call once the backlog drains.

## v8.56.14 - The photo drain was scheduled to finish 162 days after the cliff it exists to beat

Measured against production, 2026-09-09. `wf_photo_at_risk` holds **4,967** places that still have a live Google photo cached in `wf_places_cache` and no active `wf_place_photo` row; **4,448** have never been decided at all. The earliest cached-photo expiry is **2026-09-25** — sixteen days out. `/api/cron/place-photos` ran **once a day at `limit=25`**: 25 decisions a day, 178 days to work through 4,448 places. Every place the drain does not reach before its cache row expires goes back to serving the compass on a card that had a real photo the day before. No Google spend is involved anywhere in this lane — it is Wikimedia-only by construction, and this changes only how often a free worklist is walked.

- **`vercel.json` splits the one cron into two.** The urgent at-risk drain runs **hourly** (`35 * * * *`, `?source=at-risk&limit=25`) — 600 decisions a day, so 4,448 places clear in ~7.4 days against a 16-day cliff. The general beach/attractions fill keeps its own daily slot (`50 4 * * *`, `?source=all&limit=25`) rather than being crowded out of the shared budget by the drain. Both point at the same unchanged route; nothing about candidate selection, the licence gate, the identity check, or the vault upload path moves.
- **`at-risk 0/0` stopped being three different sentences.** A run that skipped the worklist on purpose (`source=all`), a run that found it empty (the good end state), and a run whose worklist read **threw and was silently downgraded to general-only** all rendered the byte-identical pulse note. The third is an outage wearing the first one's clothes: the view joins ~10k live `photo|places/%` cache rows against `wf_inventory` through `split_part()` with no supporting index, and a cold read of it measured **7.3s** on 2026-09-09 — inside timeout range. New pure `describeAtRisk()` in `lib/placePhotoBackfill.js` names which of the three happened, `atRiskUnavailable` outranks `source=`, and both the cron route and `scripts/backfill-place-photos.mjs` build their pulse note through it. `runBackfill` now also carries `atRiskStatus` on its normal return, not just the `source=at-risk` early return.
- **Guarded** by a new Section H in `scripts/test-photo-vault-wiring.mjs` (the existing wiring guard, extended rather than a new overlapping one): the three note states, the route proven to build its note *through* `describeAtRisk` by executing the real route source with doubles, and the schedule capacity pinned as **arithmetic** — runs-per-day x the entry's own `limit=`, floor 500/day — so any future schedule that still clears the bar is free to land, and an unscoreable schedule shape fails loudly instead of being assumed adequate. Red-proved: reverting the schedule to `50 4 * * *` fails H9 alone; collapsing `describeAtRisk` back to `taken/scanned` fails H2/H3/H5/H6 while H4 (the positive control) stays green.

**Not a bug, for the record.** Eleven consecutive `at-risk 0/0` pulses on 2026-09-09 were read as a broken drain. They were `scripts/backfill-place-photos.mjs --source=all` by hand, which is *supposed* to skip the worklist, and the scheduled cron had not yet fired once since the vault landed. The at-risk path itself verified clean against production (`atRiskScanned: 1000`, `atRiskUnavailable: false`). What was actually wrong was the capacity, and the fact that the pulse could not have told the difference.

## v8.56.13 - A photo-only paid ceiling, metered per outbound Google request

OFF by default — merging this changes nothing in production until `WAYFIND_PHOTOS_PAID=1` and `GOOGLE_PHOTOS_MONTH_CAP` are set in Vercel. Layers onto the free-tier recovery and probe work shipped in v8.56.12 (#1182 / #1184) rather than replacing it.

- `lib/spendGate.js` gains `photosPaidCap()` (`GOOGLE_PHOTOS_MONTH_CAP`, positive integer only), `photosPaidEnabled()` (gate not shut AND `WAYFIND_PHOTOS_PAID === "1"` AND a cap is set), `photosCeiling()` (the cap when enabled, else the existing free tier, `null` when the gate is shut), and `spendAllowPhotos()` — one atomic `wf_spend_take` grant on the same `photos` ledger row. Every other SKU, cap, and `spendAllow`/`spendAllowCapped`/`effectiveCap` is untouched.
- **Metered per outbound request, not per decision.** `lib/placePhotoServe.js`'s `defaultFetchOwnedUri(ref, w, key, authorize)` now asks the authorizer before EVERY additional outbound Google call — skip-redirect, follow, the Place Details self-heal, healed skip, healed follow — instead of letting one grant cover up to four billable media requests plus a Details call. A refusal ends the attempt as an honest miss; it never retries without a grant.
- `app/api/photo/route.js` carries a per-SKU authorizer: `photos` requests go through `spendAllowPhotos()`, every other SKU (e.g. the self-heal's `details_ids_only` Place Details lookup) goes through the ordinary `spendAllow(sku)`. This sits on top of v8.56.12's structure unchanged — the probe short-circuit (`x-wayfind-photo-probe: 1` → `type:"miss", reason:"probe-no-spend"` before any ledger call, below the `!serverKey` check so a config outage still reports `unconfigured`), the same-place cache recovery (`lib/photoCacheRecovery.js`) ahead of any spend, the recovery-eligible reason list (`spend-denied`, `gate-shut`, `unconfigured`, `probe-no-spend`), and #1182's denied/shut → `type:"miss"` (never a redirect to the shared fallback SVG) all still hold.
- New guard `scripts/test-photos-paid-cap.mjs`: switch off/half-configured/garbage caps → free-tier 950; switch on + a cap → the ledger is asked for `photos` only while every other SKU ask stays byte-identical on/off; shut/unset/typo gate → no ceiling, zero ledger calls; fan-out scenarios where outbound Google requests equal grants handed out; a denied second grant → exactly one request and an honest miss. `check-spend-guard`, `test-spend-bypass-regression`, `test-house-card-photo`, and `check-photos` are updated for the per-SKU authorizer shape.

## v8.56.12 - The compass had no witness, and this lane builds on top of the recovery that shipped underneath it

Measured against production, 2026-09-08 (scratchpad/facts.md): the `photos` Google Places ledger exhausted 950/950 on 2026-09-01 19:43Z and stays exhausted through September. Every uncached `/api/photo` request has served a placeholder since then, and nothing measured what a reader actually saw. This lane shipped alongside two concurrent PRs that landed the recovery itself — #1184 ("Fix photo cache recovery without new spend") and #1182 ("Harden gated photo fallbacks") — and this entry is the reconciliation: their recovery, plus the instrumentation, queue, worker, and health surface built on top of it.

- **#1184 ships the free recovery, in the route.** `lib/photoCacheRecovery.js`'s `findSamePlaceCachedPhoto` reads `wf_places_cache` with a bounded PRIMARY-KEY range query (`k gte 'photo|places/<id>/photos/'` / `lt '...photos0'`) — deliberately shaped so the table's existing pkey btree serves it, no new index needed. A hit is served at the source row's own remaining TTL, never a fresh 30 days, and `app/api/photo/route.js` checks it lazily, immediately before any ledger grant, so a place already recoverable for free never reaches `spendAllow("photos")`. This lane's own resolver-level same-place path (`lib/placePhotoServe.js`'s `defaultSamePlaceCacheGet`, and `lib/photoCoverage.js`'s `samePlaceCacheFilter` / `pickSamePlaceRow` / `findExactRefRow`) is now a duplicate and is deleted, along with the partial index its migration would have added — `lib/photoCacheRecovery.js`'s query needs none.
- **#1182 turns a denied or gated ref into an honest 404, not a shared SVG.** `spend-denied` and `gate-shut` are now `type:"miss"` — the card's own `<img>` error path renders a per-title monogram instead of one branded compass painted on every unrelated card. This lane's probe short-circuit now matches: a probe (`x-wayfind-photo-probe: 1`) that hits an uncached ref returns `type:"miss", reason:"probe-no-spend"` — never `"spend-denied"`, because a probe never asks the ledger at all (`lib/placePhotoServe.js`'s resolver skips `authorizeSpend` entirely while probing, provable by call count: 0, not "asked and denied"). `probe-no-spend` is added to the route's recovery-eligible reasons alongside `#1184`'s `spend-denied` / `gate-shut` / `unconfigured`, so a probe still sees a free same-place recovery exactly like a real reader would.
- **This lane is the instrumentation, queue, worker, health surface, and the numbers.** `scripts/photo-monitor.mjs` probes real card shapes (`?ref=` and `?place=`) against the live site every 30 minutes (`.github/workflows/canary.yml`), sampled deterministically by `(metro, category)` cell. `classifyProbe` (`lib/photoCoverage.js`) now reads: a 302 to a `googleusercontent.com` host is `real`; a 302 to the branded SVG is `compass`; a 404 carrying `spend-denied` / `gate-shut` / `probe-no-spend` / `owned-miss` / `unconfigured` is `miss`; anything else is `error`. `placeholderRate = (compass + miss) / probes`. The queue maps `no-photo` to `no-source`, `probe-no-spend`/`spend-denied` to `source-unavailable` (the worker, which actually reads `wf_spend_ledger`, decides `spend-restricted` from there), `owned-miss` to `owned-miss`, and never queues `unconfigured` (a config outage, not a place defect — counted separately) or `gate-shut` (a global switch).
- **`supabase/migrations/20260908_wf_photo_repair_queue.sql`** now adds only `wf_photo_repair_queue` (RLS, grants, comments) — the partial index it used to add for this lane's own same-place query is gone along with that query.
- **`lib/photoRepair.js`'s worker** asks the identical `findSamePlaceCachedPhoto` lookup (injected as `findSamePlace`, defaulting to the real one) instead of running its own cache query — a hit whose ref equals the place's current inventory `photo_ref` is an exact-ref recovery, any other hit is a same-place recovery. It never takes a ledger grant itself.
- **Both the monitor and the worker are fail-soft if `wf_photo_repair_queue` does not exist yet on an environment** — a missing table is logged (`queue: unavailable (<status>)`), counted, and the run still files its pulse and exits 0, so the monitor and the daily repair cron (`app/api/cron/photo-repair`, `20 4 * * *`) can both run before the migration lands.
- **Guarded.** `scripts/test-photo-protection.mjs` executes the probe short-circuit, the classifier, the queue mapping, the alert-dedup verdict, and the worker's recovery decision with injected deps — no network, no `lib/spendGate.js` import anywhere in this lane, no occurrence of `places.googleapis.com`. `scripts/check-photos.mjs` (rewritten by #1184) locks the recovery's own identity guard, spend-boundary ordering, and TTL-honesty.

## v8.56.6 - A Book button needs somebody selling entry

Measured against production `wf_inventory` on 2026-09-04: **2,263 places passed `isTicketyPlace` and would render a Book CTA, and 829 of them were free public land.** Shamrock Park. Indian Mound Park. Deer Prairie Creek Preserve. Osprey Junction Trailhead. Sarasota National Cemetery. Epiphany Cathedral. A third of every Book button on the site pointed at ground you walk onto for nothing.

- **The leak is one Google type.** `tourist_attraction` does not mean "you buy a ticket", it means "tourists go here", and Google hangs it on trailheads and cathedrals. v6.53 already fixed one instance of this exact shape (beaches carry `tourist_attraction` too). This is the same bug, one type family over.
- **A SOLD type beats a ground type, and the order is the whole fix.** Universal Studios is `[amusement_park, park]`; Myakka Canopy Walkway is `[observation_deck, hiking_area, park]`; USF Botanical Gardens is `[botanical_garden, hiking_area]`. Checking free-land first would have killed all three, which is why the guard asserts the ordering directly.
- **A VERIFIED product beats both.** `bookingResolve` gated its verified-product path on `isTicketyPlace`, a guess about whether anyone sells admission. `topItem` is not a guess: it is a Viator product that resolved for this place. Myakka River State Park types as `[park, hiking_area]` and its airboat tour is genuine inventory, so the verified path now gates on `isNeverBookable` alone. The unverified **search** fallback still requires the full type gate, because a search link with nothing behind it is the Coquina→Mumbai failure v6.60 fixed.
- **`ticketsUrl` had silently drifted.** It tested `TICKETY` raw rather than calling `isTicketyPlace`, so a beach reached it and got a Viator search link while every other surface refused one. One predicate now.
- **A name rule was tried and rejected by measurement.** Matching "park"/"preserve" in the NAME looked like another 8% and killed Sky Zone Trampoline Park, Urban Air, Xtreme Action Park, Hollywild Animal Preserve (a zoo) and Hatcher Garden and Woodland Preserve (a botanical garden). Types are evidence, names are vibes.
- **Net: 739 false Book buttons removed, 33% of the bookable set**, with every genuinely ticketed venue in the Suncoast set kept.
- **Guarded.** `check-book-cta-needs-a-seller` (52 assertions) uses the real leaking rows as fixtures on both sides. Red-proved with six mutations, including flipping the sold/free ordering and putting the verified product back behind the type gate.

## v8.56.5 - The Instagram lead reader, and why it cannot invent a date

The scout finds leads. Reading them was still a human job, and that step is what stands between the Suncoast venues that announce on Instagram first (Hunsader, Fruitville Grove, Selby, The Bay) and the fall shelves.

Two owner laws pull in opposite directions: "i cannot have someone be interested and not know when they will be able to go to the event" wants dates on cards, and "i cannot afford to have a person click on it and have false information" forbids guessing one.

- **`lib/socialExtract.js` makes a guess unprovable rather than discouraged.** Every extracted fact must arrive with the exact substring it was read from, and `normalizeExtraction()` **deletes any fact whose quote is not literally in the caption**. The prompt also says not to guess; that is useful and it is not the guarantee. A prompt can be talked out of a rule, a string comparison cannot.
- **The post's timestamp is never sent to the model.** Handing it a "today" is handing it the tools to resolve "this weekend". The module reads no clock, no environment and makes no network call of its own, so it ships dark and the contract is testable offline.
- **A year is never manufactured.** "October 12" states a month and a day, so `MM-DD` is the honest shape.
- **Drops are recorded, not swallowed** — each rejected fact carries its reason, so a drifting extractor is visible.
- **Measured against the live API on 2026-09-04**, `claude-haiku-4-5`, six real Suncoast caption shapes: "Fall Festival is BACK this weekend" kept the title and produced **no date**; "PUMPKIN PATCH OPENS FRIDAY" produced **no date**; a throwback post produced **nothing at all**; and the fully dated Selby caption produced title, both dates, time, venue and price. ~1,650 tokens per caption, about a fifth of a cent.
- **Guarded by execution.** `check-social-extract-cannot-invent` (46 assertions), red-proved with six mutations.

## v8.56.4 - A monetization tag cannot throw into the page, and a vendor's crash stops filing as ours

Sentry, 2026-09-03: two issues, `TypeError: Cannot read properties of null (reading 'parentNode')` on `/events`, both stamped 18:21:43 UTC. The same second is the signature of one first-interaction moment, which is exactly when both interaction-gated tags load.

- **What actually throws is Stay22's bundle.** `scripts.stay22.com/letmeallez.js` ships Mozilla's Readability and runs it over the live page. Readability walks the DOM holding node references across iterations and dereferences `node.parentNode` unguarded in several places. On a route that is still streaming, a held node is unmounted mid-walk and `parentNode` is null. Two unguarded sites in one pass is two issues in one second.
- **Vendor frames now go in `DENY_URLS`, by URL and never by message** — same rule the Vercel Toolbar got in v8.29.7. A `parentNode` TypeError thrown by Wayfind's code must still page us.
- **Our own loaders could have thrown the identical error, and no longer can.** Both inline tags used `getElementsByTagName('script')[0].parentNode.insertBefore(s, f)`, the only `.parentNode` dereference in Wayfind's client source. They now append to `document.head` (documentElement fallback) inside a `try/catch`, with an `onerror` no-op. Both stay gated on the first interaction.
- **Guarded by execution.** `check-vendor-tag-cannot-throw` (37 assertions) runs both loaders in a VM against a DOM with no `<script>` element, a head that refuses `appendChild`, and no head at all. Red-proved with six mutations.

## v8.56.3 - The desktop card stops getting worse as the screen gets bigger

Owner, 2026-09-03, with a 2000px screenshot of "Best bookable activities": "the place card r best bookable experiences are not optimal for a desktop." Measured in Chromium against the shipped stylesheet:

```
viewport 1280 -> card 510px, title column 262px, 2 lines, nothing clipped
viewport 1512 -> card 357px, title column 109px, needs 4 lines, clamped to 2
```

- **A card got 30% narrower as the screen got wider.** `--wf-rail-vis` steps to 3.4 at 1400px, but the rail itself is capped at ~1270px and every piece of furniture inside the card is fixed pixels — a 108px photo column, 24px of padding, and a 104px score badge whose gutter the heading must clear. At 357px that leaves **109px of title**, so "Clear Kayak Glass Bottom Guided Tour" rendered as "Cle… K…" and the facts row cut mid-price. On the rail that carries every Viator booking link, an unreadable title is a lost commission.
- **A width floor, not a fourth ladder value.** `min-width:min(440px,100%)` above 1100px. The constraint is a fact about the card — its furniture needs ~440px — not about any one viewport, so it holds for every rail on the site. `min()` keeps it honest inside a narrower column: there the card is full width, never wider than its own scroller.
- **The floor had to land on both halves of the drop.** The trending drop renders trend cards through `.wf-rail` and place cards through `.wf8-pcrail` off one ladder, and `test-drop-rail-parity` holds them to the same measured width. Flooring only one broke that parity at 1440 — caught by the existing guard, fixed by flooring both.
- **A tour name gets a third line.** Two lines of a 192px column is about 46 characters; a real Viator title is longer. `min-height` is unchanged, so a short-title card is exactly as tall as it was.
- **A read-only card is no longer held at an action card's height.** The card height was sized for a card that carries the Save / Like / Dislike row. The Viator rails pass `actionsReadOnly` (v8.29.2 — a tour has no place row, so those controls would be live buttons over no-ops) and kept the height anyway: with the CTA bottom-pinned, the missing row became ~70px of empty panel in the middle of the money card. `:not(:has(.wf-place-card-actions))` asks the real question instead of hard-coding which rails are read-only.
- **Below 560px the badge gutter shrinks to 88px.** Reserving 114px of a 240px content column was half the phone card's text width.
- **Guarded by measurement.** `check-rail-card-fits-its-content` (51 assertions) renders the REAL rail with the REAL stylesheet in Chromium at 390–2000px and asserts no title or price is clipped above 900px, that the floor is what carries the width (the ladder still asks for ~357px there), and that a read-only card is shorter than the same card with an action row. Red-proved with six mutations, including two that fail by measurement rather than by grep.

## v8.56.2 - Two dead event providers stop being paid for

The health block learned to say why in v8.56.1, and it immediately answered a question that had been guessed at for weeks. In Sarasota, Tampa, Orlando and Naples, in the same second: Google (SerpAPI) `status: 400`, Google (OpenWebNinja) `status: 429`.

- **SerpAPI's events engine is retired upstream and is now parked.** Google retired the Events experience that `engine=google_events` scraped, so the call cannot succeed. SerpApi bills per search, so every uncached `/api/events` request was buying a guaranteed 400 plus a round trip of the reader's latency. `fromSerpEvents` now returns before it reads the key or opens a socket. A kill switch, not a deletion — one line reverts it when a replacement source lands.
- **A parked provider returns `configured: false`, so it leaves the health block entirely.** A deliberately parked provider logged as a *failing* one is exactly how a team learns to ignore the health block — which is how OpenWebNinja stayed broken long enough that the fall shelves were hand-curated around it.
- **OpenWebNinja's 429 is a spent quota, not a bad key.** Four cities, one second, rules out a per-second rate limit; and an invalid key answers 401, verified against the live endpoint. No retry inside the window can succeed, so a deterministic refusal (401/402/403/429) now trips the **existing** `lib/providerHealth` breaker — the one written for the Anthropic billing incident, shared-cache backed so one instance's discovery is honoured by every warm lambda. A 500 or a timeout stays retryable.
- **The hand-rolled breaker this replaced was already broken.** It read `cget()`'s return value as the stored object when `cget` actually returns `{ v }`, so it would never have blocked a single call. A breaker that silently never trips is worse than no breaker.
- **Guarded.** `check-dead-provider-parked` (20 assertions) executes the breaker in a child process with an explicit env, proves it is per-provider and that a plain 429 is not miscalled a quota, and pins that the park check precedes both the key read and the fetch. Red-proved with seven mutations — unparking, logging parked as failing, dropping the pre-call check, never tripping, widening the trip set to transient codes, removing the trip guard, and swapping the shared breaker back out.

## v8.56.1 - A failing event provider now says why

`/api/events` aggregates nine providers and every one collapsed its failure to `ok: false`. In Sarasota, Google (SerpAPI) and Google (OpenWebNinja) had both been answering `configured: true, ok: false, received: 0` — and that single bit cannot tell a bad key from a spent quota from a moved endpoint from a quiet night. OpenWebNinja sat broken long enough that the fall shelves were being hand-curated around a local-events firehose nobody knew was off.

- **Every failure path now carries a status and/or a reason** — 6 `!r.ok` paths report `r.status`, 9 `catch` blocks report the thrown message, the deadline branch names the timeout, and `processEvents` passes them into the health block that is logged on every request.
- **A healthy entry is byte-for-byte unchanged** — the same six keys, no new fields on success, so nothing downstream sees a different shape.
- **Guarded by call.** `check-provider-health-says-why` runs real result shapes through `processEvents` and asserts a bare `ok:false` exists nowhere in the route; red-proved by removing the pass-through and watching three assertions go red.

## v8.56 - Instagram the sanctioned way, and the database stops eating itself

Owner, 2026-09-03: get around Instagram's blocks on automated reads, find more local events and fall festivities, surface the popular videos — and use everything the new Supabase Pro plan makes available.

- **There is no loophole worth taking, and there is a free official API.** Scraping instagram.com fails three ways — robots.txt refuses it before a request is made, the `?__a=1` JSON shapes were removed in 2021-22, and scraping the HTML violates Meta's Platform Terms with an account ban as the enforcement. `lib/instagramGraph.js` uses the two sanctioned Graph endpoints instead: **Hashtag Search** (`top_media` is ranked by Meta on engagement — literally "the popular posts") and **Business Discovery** (any public business/creator account's recent media with like and comment counts). Both free.
- **Why Business Discovery is the real unlock.** Hunsader, Fruitville Grove, Sir Henry's, The Bay, Selby and Mote announce fall programming on their own grid days before it reaches a calendar or a ticketing API. That is exactly the inventory the fall shelves were missing from Parrish.
- **One honest limit.** The Graph API does not expose share counts for anyone else's media — shares and saves exist only in `/insights` on media we own. Ranking uses likes + 3x comments, follower-normalised so a 400-follower farm is not buried by a 90k venue. Nothing pretends to a share count.
- **A caption is a lead, not an event.** The scout writes `wf_social_candidates` and never `wf_events`. A viral post with no seasonal substance is refused however many likes it has; a dated video outranks an undated one. Leads become cards only after a human verifies the date against the organiser — the rule that de-dated HorsePower for Kids.
- **Ships dark** (`{ configured: false }`, zero network calls) until `IG_GRAPH_TOKEN` and `IG_BUSINESS_ACCOUNT_ID` exist. `docs/INSTAGRAM_SETUP.md` is the 15-minute, free, one-time setup.
- **Supabase: one function was 80.6% of all database execution time.** `wf_verify_affiliate_links()` looped 18 deals plus **3,392 experiences** making a synchronous blocking HTTP GET for each — 3,410 serial calls inside one transaction, every 3 hours, averaging 120s on a Nano instance. Measured at 17,303 seconds of DB CPU. It is now bounded to the stalest 250 experiences per run (deals still run every time), with a covering index and a statement timeout. The cron's own call went **120s to 19.4s**, heading to ~6s at steady state.
- **The overload trap that would have made that fix do nothing:** `CREATE OR REPLACE` with new defaulted arguments creates an overload, and Postgres prefers the exact zero-arg match — so `select wf_verify_affiliate_links()` would have kept running the old unbounded body. The old signature is dropped and the bare call is verified to resolve to the bounded one.
- **Guarded.** `check-instagram-scout` (39 assertions) executes the dark path, proves every URL is graph.facebook.com, and refuses a non-seasonal viral post — red-proved by inserting a real scraping call and a publish-anything mutation. Its first version blanked string literals and could not see the scrape URL; that is fixed and the control asserts it.

## v8.55.2 - Retire the fall keys that were computed from the stale read

v8.55.1 stopped the fall rail reading an ISR page's hour-old rows, but it could not un-write the answers already cached under `fall-intents:v8`. Those entries were computed from the stale read, so they hold a de-dated event and none of the 21 seeded that day, and the rail cache keeps a good answer for an hour — the owner's own Parrish cell would have served the wrong set until it aged out.

- **Epoch v8 → v9.** Every key computed before the fix is abandoned; the first request per cell recomputes from a live read. Verified on production: an untouched cell already returned the correct set (87 sources, Oktoberfest 6, Kids 5, Day Trips 2) while a previously-probed cell still served the poisoned one.

## v8.55.1 - The fall rail was being served an ISR page's hour-old events

Found while verifying v8.55 on production: the AUGTOBER rail showed HorsePower for Kids — a row de-dated to `unannounced` two hours earlier — and hid all 21 events seeded in the same window, while `/api/events` showed the correct set. The code was right; the read was stale.

- **Root cause, one layer below the rail's own cache.** In the App Router `fetch` is cached by default and the Data Cache is keyed by REQUEST URL, shared across routes, and retained across deployments. `fetchCuratedEvents()` issues one PostgREST URL that three routes want: `/florida-events` and `/florida-events/[slug]` (both `revalidate = 3600`, which populate the entry) and `/api/events/fall`. `export const dynamic = "force-dynamic"` makes the ROUTE dynamic — it does not stop that route from being handed an entry another route already cached. The rail's `fall-intents:v8` epoch bump could not help, because the staleness was in the HTTP read beneath it. `/api/events` was accidentally immune: it passes `limit=200`, a different URL, so a different entry.
- **A live surface reads live.** `lib/supabase.js` gains `supabaseLive`, a second client whose every request carries `cache: "no-store"`; `fetchCuratedEvents({ fresh: true })` selects it. The fall rail and the events feed pass it. The two ISR pages deliberately do not — they revalidate hourly by design and their job is to be cheap.
- **Why it matters beyond this rail.** A retired event that keeps showing for an hour is exactly the false information the date discipline exists to prevent, and any newly seeded event was invisible for the same window.
- **Guarded by CALL, not by regex.** `scripts/check-live-reads.mjs` invokes `liveFetch` against a stub and asserts it sets `no-store` while preserving method, headers, signal and URL; red-proved by removing the option and watching it go red.

## v8.55 - Fall in Florida audit: every card says when, every eligible ticket earns, and the Suncoast fills in

Owner, 2026-09-03: "more places like it closer to Sarasota … every one of these must have all of the detail, I cannot afford to have a person click on it and have false information … I cannot have someone be interested and not know when they will be able to go … every single event that is eligible for affiliation needs to be deep linked globally."

- **Three new Undercover Tourist event tickets, deep linked.** UT now sells the single-night tickets for Halloween Horror Nights, Howl-O-Scream Tampa and Howl-O-Scream Orlando (page bodies read 2026-09-03). `scripts/seed-fall-ticket-deals-2026.mjs` inserted wf_deals 19/20/21 only after each CJ deep link 302'd through cj.dotomi.com, and gave row 8 (Not-So-Scary) the `ends_at` the expiry sweep needs. The product-integrity rule is unchanged: a separately-ticketed night never maps to a park day ticket — `lib/deals.js UT_EVENT_DEAL_IDS` pins each event-ticket row to the event it sells.
- **One event-affiliate registry, read everywhere.** `lib/eventTicketDeals.js` replaces the fall-only map. The fall rail, the Events feed (`curatedToFeedEvent`), the home rail card and `/florida-events/<slug>` all resolve the same answer, and every href is `/api/commerce/go` — the CJ URL left the DOM (it was rendered raw on the fall rail, the crawler-click risk lib/commerceProviders.js documents). Included-with-admission events are labelled "Park tickets" so the reader knows what they are buying.
- **The card says when.** A schedule chip ("Weekends · 10am–5pm", "Select nights · 7pm", "Saturday · 5pm–7:45pm") leads every fall event card, built from the row's clock columns and verified note (`fallScheduleChip`); the WHEN badge carries the run's other end ("Opens Sep 11 / thru Oct 31") or the weekday of a one-day event. The card body opens the event's own page (dates, hours, parking, why-go) with the venue sheet on a chip; the page gains the clock and the ticket pill.
- **An open run is a claim the row has to make.** Three one-day events (Wellen Oktoberfest, Boo at The Bay, Florida Coffee Festival) were stored with a null end and would have worn "Open now" for 90 days after their single afternoon. `isOpenRun` requires the note to declare the close unpublished; any other null end is a one-day event, live through its day and gone the morning after.
- **26 rows corrected against primary sources** (`scripts/seed-fall-sarasota-2026.mjs` PATCHES): published closing dates (Great Scott Nov 15, Haunted Mangoni Oct 31), clocks (HHN 6:30pm, Howl-O-Scream 7pm, ZooTampa 4pm, Candlelight 6pm), prices, day-by-day schedules (Sweetfields, Southern Hill, Amber Brooke, LEGOLAND, Fruitville, Green Meadows), 2026 URLs, and HorsePower for Kids de-dated to unannounced because the sanctuary has published nothing for 2026.
- **21 Suncoast rows added** for the shelves that were thin or empty from Parrish: Sir Henry's Haunted Trail and FEARville (Haunts 3 → 5); Lights at Spooky Point, Selby Spooktacular and the Island Trunk or Treat (Kids 2 → 5); five Oktoberfests from Pinellas Park to The Bay (1 → 6); Sharktoberfest, the Haunted Sarasota trolley, Candlelight on Siesta Key and two Halloween bar crawls (Date Night); AMI BayFest, Ruskin Seafood Festival and the Halloween Tour of Destruction (Festivals); Cedar Key, Mount Dora and manatee-season-opens for Day Trips (0 → 3). Every date read on a 2026-dated organiser page; "not yet announced" events (Dakin Dairy, BooFest, Bigtoberfest) are deliberately absent.
- **Guarded.** `check-event-ticket-deals` (69 assertions, red-proved) executes the registry pairing, the commerce-go shape, dead-row hiding and every render site; `check-augtober-rail` gains the one-day/open-run laws and the schedule chip; the fall cache epoch advances to v7.

## v8.54 - Fall leads all day, Night Out gets the full shelf, and the open backlog lands

Owner, 2026-09-02: put Fall in Florida first in every daypart and finish the useful work still stranded across the older open pull requests.

- **Fall stays first.** Morning, lunch, afternoon and night now open with Fall in Florida. The active daypart remains second, so the seasonal feature leads without flattening the rest of the day.
- **Night Out reads the full inventory.** The dedicated endpoint now composes food, nightlife and attraction inventory, deduplicates it and advances its cache key. Thin rails no longer inherit the limits of one nightlife category.
- **The backlog is recovered.** Credential safety, community feedback, menu landing, richer event cards, nearby pairings, exact Clipp offer matching and inventory fed Night Out intent rails are integrated on the current production base.
- **Guarded.** Daypart, seasonal, Night Out, inventory merge and credential discipline suites prove the new ordering and data path.

## v8.53 - Eleven owner discovered Fall in Florida experiences, one intent each

Owner, 2026-09-02: add the 11 restaurants, cafes, creative dates and farm festivals collected in the Fall in Florida research, and make sure each goes to the right place in Wayfind.

- **All 11 discoveries are owned data.** `lib/fallDiscoveries2026.js` records the venue, verified location, 2026 season window, first party destination, editorial reason and evidence for every card. The six farm programs use their published 2026 dates. Open runs keep a null closing date instead of inventing one.
- **One card, one intent.** Mangoni, Nueva Cantina and You Do the Dishes enter Spooky Date Night. Rosallie and Perfect Press enter Fall Drinks and Seasonal Bites. Showcase of Citrus, Amber Brooke, Green Meadows, Great Scott, Southern Hill and Hastings enter Pumpkin Patches and Fall Farms. An explicit registry prevents the same farm from leaking into family or photo rails.
- **Zero Google spend.** Existing Wayfind place ids provide venue photos where owned inventory already has them. The remaining cards use the new Fall in Florida poster. Coordinates were verified from existing inventory or open map data, and the seed path never calls a paid provider.
- **Reproducible production data.** `scripts/seed-fall-discoveries-2026.mjs` performs one idempotent upsert on `event_id`, returns every written row and fails if any of the 11 is missing. Dry mode prepares the exact payload without requiring credentials or writing data.
- **Guarded.** The Fall intent suite now proves all 11 ids are unique, all have evidence, dates and coordinates, and every card resolves to its approved rail. The fall cache key advances to v4 so the additions cannot hide behind stale v3 data.

## v8.52 - Seven more birthday gifts, the card says how to get them, and the rail stops paying two hops per photo

Owner, 2026-09-01, from his own phone: a $15 Cooper's Hawk reward, a Wahlburgers free-shake email, and five Toast-app "Happy Birthday" credits (Turmeric $10, Wheat + Water $10, Riviera French Café $8, K-Bob $5, Melao Bakery $5). Plus: "make sure the place card explains how to get the free gift" and "the load time on these place cards is very long."

- **Rewards registry (lib/birthdayRewards.js): 18 → 25.** Each new row keyed to the exact place id already in inventory and brand-guarded (a look-alike name at the same pin gets nothing). The owner-received cohort carries its own `verifiedAt` (2026-09-01) so the 30-day fail-closed rule ages it independently of the 08-19 chain review.
- **`claim` on every reward.** One plain sentence in the order a person does it: sign up, where it appears, how to redeem. The Birthday Free Gifts card now reads "Free: {gift}. How: {claim}." instead of gift + eligibility jargon.
- **Guide "23 Birthday Freebies" → 26.** Cooper's Hawk, Wahlburgers, and Toast (one entry, five restaurants named) appended; title, date, description, intro, and a Toast FAQ updated. `check-guides` confirms the number matches the pick count; `test-place-card-hook` confirms none of the new article prose can leak onto a card.
- **Speed.** Measured from Parrish: the rail JSON is cached (150ms warm) but every card image paid two round trips: `/api/photo` on a cold function (~700ms) that only reads the 30-day photo cache and 302s, then the Google bytes. `attachCachedPhotos()` in `/api/birthday` now does one batched `cgetMany` over the same cache inside the hour-cached rail computation and puts the final googleusercontent URL on the place. One hop per image. Never spends: a ref not in cache falls back to `/api/photo` exactly as before; only owned URLs are attached.
- **Heads-up:** the 18 chain rewards were verified 2026-08-19 and fail closed on 2026-09-18 unless re-verified. That is the registry working as designed, not a bug, but it needs a re-verification pass before then or the rail drops to the seven new ones.

## v8.51.1 - The stars are the exception, and the exception has its own allowance

First live batch of v8.51 (22:25Z): 50 promoted, 8 with a rating. The index carries a rating for ~88% of the queue (6,022 of 6,882 measured), not 100% — the earlier count tested for the KEY, and `{rating:null, reviews:0}` has the key. A card with no stars is a card the score cannot rank.

- **Per-place mask.** `hasIndexRating(signals)` decides: index has the stars → CORE (Pro, as before); index does not → `RATING_DETAILS_MASK` = CORE + rating + userRatingCount, which bills at Enterprise — 1,000 free a month, `details_enterprise` ledger row, 39 used — and comfortably covers the ~860 such rows. Still no editorialSummary: that is the Atmosphere field that pushed the old mask off the Enterprise allowance.
- **Exactly one grant per call, for the SKU the call bills at.** Enterprise grant for the rating buy; Pro grant otherwise. If the Enterprise ledger refuses, the place falls back to CORE + Pro (a card without stars beats no card; the rating is enrichable later). A Pro refusal is still the month's budget ending: release the rest of the batch.
- Guard: `RATING_DETAILS_MASK` may add only `rating,userRatingCount` to CORE; both write paths must decide with `hasIndexRating()` and pass the chosen mask into `details()`. Tests: 61 checks.
- The 42 no-star cards written by the first three v8.51 runs are re-queued after this deploys and get their stars from the same path.

## v8.51 - The drain had no bill in front of it, and was buying the wrong thing

Live, 2026-09-01: 13,230 places on the shelf, 7,346 known places still in the back room. #1054 (merged 20:12Z) fixed the metro drift and raised the drain's ceiling to ~600/hour, then the whole queue was parked to Sept 8 seventeen minutes later — because the cron asked lib/spendGate ONE question per run ("is the gate shut?") and never the per-place ledger question every other metered path asks. At 600/hour that was an unbounded Google bill.

- **The mask was the cost.** Promotion bought `editorialSummary` (Atmosphere) and `rating/userRatingCount/priceLevel` (Enterprise) for every place, so every promotion billed at Enterprise+Atmosphere: 1,000 free a month, 333 of them gone by the afternoon of the 1st. `lib/promoteDetails.js` now defines the CORE mask a card actually needs — id, displayName, location, types, primaryType, businessStatus, photos — which bills at Pro (5,000 free a month, none used). Rating and review count come from `wf_place_ids.signals`, which every one of the 7,346 queued places already carries (measured); `withIndexSignals()` hydrates the Details resource so `buildInventoryRow` sees the same shape it always did. Price and editorial are on-demand enrichment via lib/placeDetails.js and never gate a card's existence.
- **One atomic ledger grant per Google call, in every gate mode.** `spendAllowCapped(sku, cap)` in lib/spendGate.js: shut → false; free → min(cap, free tier); open → cap, exactly. A missing or zero cap fails closed, never "unlimited". The cap is `wf_promote_config.month_cap` (migration `20260901_wf_promote_spend_cap_and_release.sql`, default 4,800 = the free tier = $0). Both the cron and `scripts/promote-worker.mjs` draw from the same `wf_spend_ledger` row.
- **A budget refusal is not a fact about the place.** New RPC `wf_promotion_release`: back to pending, the attempt the claim charged refunded, parked one hour. `wf_promotion_complete(p_ok=false)` would have burned one of three attempts and rejected a good place after three empty months. Refusals feed `nextBatchLimit` as `ledgerDenials` (the throttle's own documented input, previously unused), so an exhausted month costs a few claim/release round trips an hour, not fifty.
- **Guard `check-promote-spend-gate`**: every `app/api/cron/**/route.js` that reaches places.googleapis.com must call the ledger in the same file; the promotion mask must bill at Pro; refusals must release. It caught two more on first run — `hero-images` (six free IDs-only calls a day, now metered under `details_ids_only`) and `atlas-build` (recorded as a documented exception because it already refuses to run at all unless the owner sets the gate to open; per-call metering there is a follow-up).
- `test-promote-details` (52 checks) executes the real `buildInventoryRow` on a hydrated core resource and the real `spendAllowCapped` with the ledger stubbed.

## v8.50 - The home menu still never asked the library (Cafés = 1, Lunch led with breakfast)

Owner, 2026-08-25, Parrish, live screenshots: Food → Cafés printed **"That's all 1 food spot near Parrish"** (Keke's only) and Food → Lunch served two cards with **Keke's Breakfast Cafe tagged BREAKFAST at #1**. The Viator rail above the list was healthy. `test-sparse-category` was green — honesty about a 1-card list is how a pool-cap hides the library and still looks finished.

- **v8.49 was a real fix to the wrong call site.** `serveFromInventory` now filters before the cap, and `_invAll` already sent `&sub=`. Cafés and Lunch never called `_invAll`. `_fetchAt` returned `searchPlaces()` alone for every specific chip — Google Text Search, max 20, or a cache hit of one renderable café. The inventory identity sat behind `sub === "all"`.
- **The pool is now the identity over owned inventory**, the same class of cure as breakfast v8.18's `buildIdentityPool`. A chip with a `SUB_ALLOW` contract unions `_invAll` (n = 400, the nearbyPool cost bound, not a shelf size) with the Google rows. Ranking is still the score, highest → lowest. No card cap.
- **Lunch is a midday meal, not any food and not Breakfast.** `isLunchPlace` = `isMealPlace` minus a `breakfast_restaurant` / `brunch_restaurant` primary. Keke's stays a meal (the eat rail is right to keep it) and cannot lead Food → Lunch. Dessert counters and coffee shops stay out.
- **`MEAL_GATE_RE` is keyed `cafes` now.** It had been `coffee` since the chip was renamed, so the gate written to protect Cafés pointed at a chip that does not exist.
- Guard `test-browse-library` executes the retrieval against a fixture built to reproduce the live shape (60 famous restaurants, 12 cafés that lose any food top-20, Keke's with the highest score, 8 lunch rooms). It fails if browse returns fewer cards than the identity, and fails if Lunch #1 is a breakfast-only primary while lunch library exists.

## v8.49 - Cafés was never a data problem: the chip filtered a shelf it was never on

Owner, repeatedly and for a long time: *"the cafes are still not working... i
asked this to be fixed a long time ago now."* Food > Cafés in Parrish rendered
**"Nothing here right now"** under a healthy Viator rail.

- **THE DATA WAS ALWAYS THERE.** Measured against production inventory: **652
  food rows within 17mi of Parrish**, of which `placeAllowed("food","cafes")`
  admits **111**. The contract works; the rows exist; the chip returned nothing.
- **IT IS AN ORDERING BUG, and this is the whole of it:**
  1. free mode (v8.48) cannot render an unowned Google row — no rating under
     `TEXT_PRO_MASK` — so a café query correctly falls back to owned inventory.
  2. that fallback asked for the whole CATEGORY: `serveFromInventory("food")`.
  3. `rankInventory` scores `rating*20 + reviews/100` and returns the **top 50**.
     Across all food near Parrish those slots go to big-review restaurants —
     measured, **0 of the top 50 are cafés**.
  4. only THEN did the chip filter run, on a list with no cafés in it.
- **The counterfactual is why the obvious fix was the wrong one.** The
  documented `limit=1000`-with-no-geo-bound truncation is real and costs **81%**
  of nearby cafés (111 -> 21) — but fixing it ALONE still yields zero cards,
  because the cap-before-filter happens either way. Both are fixed; only one of
  them was the bug.
- `serveFromInventory` now takes `sub`, applies `placeAllowed` **before**
  `rankInventory`, and geo-bounds its read with a bounding box sized to the
  radius plus rankInventory's own 1.15 gate. The route forwards `params.sub` at
  all six call sites; the browse feed sends `&sub=` on its `inv=1` serve.
  Fail-open by design: a sub with no `SUB_ALLOW` contract falls through, so an
  unrecognised chip can never empty a tab.
- **VERIFIED against the real Parrish inventory**, not a fixture:

  | chip | cards before | cards after |
  |---|---|---|
  | Cafés | 0 | **40** (Keke's, The Sage Biscuit Café, …) |
  | Breakfast | unfiltered top-40 | 40, breakfast-typed |
  | (no sub) | 40 | 40, unchanged |

- Guards 410 -> 411: `check-narrow-chip-inventory` REPRODUCES the defect
  (rank-50-then-filter on a synthetic pool yields 0 cafés) and proves the fix
  (filter-then-rank yields all 6), then pins the wire — `placeAllowed` before
  `rankInventory` by source position, the geo bound, all six route call sites,
  and the client actually sending the chip.

### Found while fixing, NOT fixed here

**Only 2 of the 7 Food chips have a `SUB_ALLOW` contract** — `breakfast` and
`cafes`. `lunch`, `dinner`, `quickbites`, `delivery` and `dessert` fall straight
through to `CAT_ALLOW.food`, so picking Desserts applies the same filter as
picking All (verified: Desserts near Parrish returns Shake Station, *Publix* and
Anna Maria Oyster Bar). This is the exact defect v8.29.10 fixed for Night out,
still live on Food. It is a content decision — writing five contracts — not a
mechanical one, so it is named here rather than guessed at.

`MEAL_GATE_RE` in `app/home.js` is also keyed `coffee`, and no chip has that id
(the chip is `cafes`). The gate written to protect Cafés has been pointing at a
chip that does not exist since the rename.

## v8.47.1 - ERRATA: the shelves were never short, and the pool could silently truncate

**Correcting v8.47.** That entry published a table claiming Pumpkin Season held
one row and Fall Date Night two, both under buildRail's three-card floor. That
was wrong. A read of `wf_events` during the work returned 40 rows when the table
held 80 displayable, and I computed and shipped shelf counts from the short read
without checking the count against the table. The real numbers at the time were
Pumpkin Season 4, Halloween Nights 6, Family Fall 14, Fall Date Night 5 - all
four shipping. **There was no seeding gap.** The five rows below were added
because they are real and verified, not because anything needed rescuing.

- **The wrong answer looked exactly like a right one**, which is the same defect
  class as the terminal skeleton v8.46 was written for and the reason this entry
  exists instead of a quiet amend.
- **`fetchCuratedEvents` is now PAGINATED**, which is the durable half of the
  fix. It is the ONLY source every rail in `RAIL_LIBRARY` is built from, and it
  ordered by `start_date` ascending and stopped at a bare `.limit(200)`. The
  table is at 98 rows. The first time it crossed 200, the events furthest out
  would have dropped off every shelf in the product with no error, no warning
  and nothing to distinguish it from "we do not have any of those". 200 was not
  a ceiling, it was a deadline. It now reads in pages of 500 and stops on a
  short page. An explicit `limit` from a caller is still honoured.
- Guard extended 29 -> 32 assertions: the paging is asserted on the real source,
  and a bare `.limit()` as the function's only bound fails the build.

### The five rows added, every date off a primary source on 2026-08-25

| event | where | dates |
|---|---|---|
| Candlelight: A Haunted Evening of Halloween Classics | The Abbey, Orlando | Oct 22-23 |
| SeaWorld Orlando Halloween Spooktacular | SeaWorld Orlando | Aug 29 - Nov 1, 26 select dates |
| Gators, Ghosts & Goblins at Gatorland | Gatorland, Orlando | Oct 10-11, 17-18, 24-25 |
| Fox Squirrel Corn Maze & Pumpkin Patch | Plant City | Sept 26 - Oct 25, weekends |
| Sweetfields Farm Corn Maze & Pumpkin Patch | Masaryktown | Oct 3 - Nov 8 |

Live after seeding: Pumpkin Season **6**, Halloween Nights **6**, Family Fall
**18**, Fall Date Night **6**.

- **THREE ROWS WERE DROPPED FROM THE SEED BECAUSE THEY ALREADY EXISTED** under
  different `event_id`s - Keel Farms Harvest Days, LEGOLAND Brick-or-Treat and
  Howl-O-Scream SeaWorld Orlando. A unique index on `slug` caught it. Minting a
  second card for one real event is worse than adding nothing, and the near-miss
  is the argument for the slug index rather than against it.
- **NOT SEEDED, deliberately:** Southern Hill Farms (Clermont) and Scott's Maze
  Adventures (Mount Dora) are both real and both still showing 2021 events on
  their own sites - they have not published 2026 dates. A card with a guessed
  date is worse than no card.
- `scripts/seed-fall-2026.mjs` resolves `place_id` and coordinates through
  Google Places rather than from memory, and **exits on a refusal instead of
  writing nulls**: the browser key is HTTP-referrer restricted and answered 403,
  which the first draft silently read as "venue not found" and would have
  written as null coordinates on eight real venues. A refusal is not an absence.

## v8.47 - FALL IS CALLING, and the shelf a parent can actually open

- Owner, 2026-08-23: "this should absolutely become a dedicated Wayfind fall
  collection, not just random places" - Pumpkin Season, Halloween Nights,
  Family Fall, Fall Date Night, Worth the Drive.
- MEASURED FIRST, against the 40 displayable rows already in wf_events rather
  than against a plan. Two shelves clear buildRail's three-card floor TODAY and
  two do not, and knowing which is the whole point of measuring:

  | shelf | live rows | ships |
  |---|---|---|
  | Halloween Nights | 3 (Fantasy Fest, Howl-O-Scream Tampa, HHN Orlando) | yes |
  | Family Fall | 4 (Hunsader Farms, Not-So-Scary, Crystal Classic, Food & Wine) | yes |
  | Pumpkin Season | 1 (Hunsader Farms) | not yet |
  | Fall Date Night | 2 (Crystal Classic, Food & Wine) | not yet |

- WHY FIVE SHELVES AND NOT ONE TAG. `spooky-season` already exists and is
  deliberately broad (`tags.includes("halloween")`) - it answers "is it
  Halloween season". It cannot answer the question a reader actually arrives
  with, which is never "show me Halloween" but "what do I do with the kids on
  Saturday" or "where do we go without them".
- AUDIENCE IS THE SPLIT, NOT SCARINESS, and the reason is a real pair already in
  the table: Fantasy Fest and Mickey's Not-So-Scary Halloween Party BOTH carry
  the `halloween` tag. One is a Key West costume street party; the other is a
  six-year-old's night. A single rail holding both is a rail nobody can act on,
  and a Family Fall shelf that stopped reading `audience` would put the first
  one in front of the second one's reader. check-fall-is-calling asserts that
  pair by name.
- AN OMISSION IS NOT A LICENCE TO GUESS. A row with no `audience` appears on
  NEITHER audience shelf rather than on both. Guessing who a night is for is the
  same class of invention as a fabricated startTime, which this module already
  refuses.
- SEASONAL BY CONSTRUCTION. Every filter is a tag test and reads only the event
  - no date argument, asserted - so the shelves empty themselves in December
  with no calendar rule to maintain and no new way to be wrong in November.
- `worth-the-drive` is the fifth shelf and is deliberately NOT redefined: it
  already exists as the >60mi rail and applies to fall rows unchanged. Two rails
  answering "worth the drive" would drift apart.
- Guards 404 -> 405: check-fall-is-calling (29 assertions) EXECUTES the real
  RAIL_LIBRARY predicates against wf_events-shaped fixtures - the Fantasy Fest /
  Not-So-Scary split by name, the no-audience abstention, `fall` alone not
  making a pumpkin patch, a couples row out of season not making Date Night, and
  a Christmas row rejected by all four.
- DATES VERIFIED against primary sources this session, not carried over from
  last year: HHN Aug 28-Nov 1 (35th anniversary year), Mickey's Not-So-Scary
  from Aug 7, EPCOT Food & Wine Aug 27-Nov 21, SeaWorld Spooktacular Aug 29-Nov
  1, Howl-O-Scream Sept 11-Oct 31, LEGOLAND Brick-or-Treat Sept 5-Oct 31. The
  four already in wf_events matched. The rest are the seeding gap below.
- STILL TO SEED, and named so it is not forgotten: SeaWorld Orlando
  Howl-O-Scream and Spooktacular, LEGOLAND Brick-or-Treat, Crayola Screamin'
  Green Hauntoween, Gatorland Gators/Ghosts & Goblins, A Petrified Forest
  (Altamonte Springs), Scream-A-Geddon (Dade City, $2.5M rebuild, "Bonzo's
  Bizarre" new for 2026), the Orlando Dragon Boat Festival, Candlelight: A
  Haunted Evening (the natural Fall Date Night third card), and a real pumpkin
  patch or two beyond Hunsader. Those fill both shelves that are short.

## v8.46.1 - The pairing law reaches the pre-hydration primer

- The last reader of wf_center that v8.46 could not cover: the /api/events
  primer inlined in app/layout.js. It runs before React exists, so it cannot
  import lib/locationHonesty.js, and it read the stored pair raw.
- It matters more than a speculative prefetch sounds. `city` on that request is
  not decoration: it is part of the server's events cache key AND the literal
  text query two providers run ("events in " + city). So the owner's corrupt
  pair asked Google for "events in Parrish, FL" while the geo providers searched
  North Carolina, blended the two into one payload, and cached that blend for
  the cell. The homepage consumer already value-matches the primed lat/lng
  against the live center and discards a mismatch, so nobody SAW the wrong
  events - the damage was a poisoned shared cache entry and two wasted provider
  calls, which is exactly the kind of quiet wrong the location-honesty contract
  exists to stop.
- `cityOriginsWire()` emits the city pins slug-keyed and rounded to 3 decimals
  (~100m, far finer than a 40-mile test needs) and `PAIRING_MAX_MI` states the
  threshold. Both are INTERPOLATED into the inline script, never retyped - the
  same rule the rail-collapse script beside it has followed since v7.29, so the
  inline copy cannot drift from the law it is a copy of. 662 bytes of HTML.
- An incoherent record is now ignored whole rather than half-trusted; the
  default seed answers instead, exactly as it does when nothing is stored.
- check-location-honesty 97 -> 100 assertions. The inline script's OWN
  arithmetic is executed against the real corrupt record (rejected), a real
  Parrish pin (kept), and a town we hold no pin for (kept - the law never
  discards on a hunch), so the copy and the module cannot disagree about the
  case that actually broke.

## v8.46 - The grey box in Parrish, and the pin that was in North Carolina

- Owner, with two screenshots of gowayfind.com: "this is not workign for parrish
  fl why please fix this". The "What Should We Do Today?" drop was three grey
  place-card skeletons that never resolved. Parrish is the flagship town. It is
  covered. /api/rails answers it with 13 ranked places in 8.3s, measured.
- ROOT CAUSE, read off his own browser rather than guessed at.
  localStorage.wf_center held
  `{ lat: 35.2619678, lng: -81.126481, loc: "Parrish, FL", manual: true }`
  - a pin outside Gastonia, NORTH CAROLINA wearing the name of a Florida town
  570 miles away. /api/geo said Parrish, FL (27.5875,-82.4251). Device GPS said
  27.620,-82.411. Both right. The stored pin was 500+ miles from any
  LANDING_CITIES entry, so /api/rails answered covered:false, and the page
  emptied every rail under a confident "Parrish" heading.
- WHY THE HALVES COULD DISAGREE. `center` and `locName` are two independent
  useState values written from thirteen call sites, several across an `await`,
  and nothing tied them together. ipFallback was the clearest case: the center
  moved only when it was still the seed (`isSeedCenter(prev) ? c : prev`) while
  the NAME moved whenever it happened to be blank (`prev || d.name`) - two
  different guards on two halves of one fact. recenterToMe committed the point
  and then awaited the reverse geocode inside a catch-all, so a slow or thrown
  geocode stranded the old city's name on the new city's pin. And the writer
  effect persisted whatever the two happened to hold, so the mismatch outlived
  the session that made it.
- lib/locationHonesty.js gains the PAIRING LAW: `centerAgreesWithLabel`. True
  when the two agree and true when we cannot tell - a town we hold no pin for
  (Gulfport) is not evidence of corruption. False only when we hold the city's
  origin and the coordinates are more than 40 miles from it, which holds a whole
  metro (Parrish to Sarasota is 19mi) while a cross-state pin cannot survive. It
  runs at the WRITER (wf_center and wf_recent_locs are never persisted
  incoherent) and at every READER: home.js hydration, the recents list - which
  rewrites itself, so a corrupt row already on a device disappears rather than
  waiting for a tap - plus OrderInClient (it prints metroCity from saved.loc)
  and shareIntentSheet (those coordinates get baked into a link a friend opens,
  with no session of their own to self-correct from).
- WHY IT WAS INVISIBLE INSTEAD OF LOUD, which is the second defect and the worse
  one. DaypartRail's render chain ended with the skeleton as the FINAL else, so
  "still fetching", "the fetch failed", "the fetch never settled" and "we do not
  cover this town" were one indistinguishable grey box with no timeout, no error
  branch and no way out. lib/loadState.js was written for exactly this on
  2026-08-12 - after this SAME rail was reported stuck once before - and
  BestNearby/TodaysBest were moved onto it. DaypartRail never was. It is now:
  settleLoad arms its 12s timer before the request, so a black-holed connection
  reaches LOAD_FAILED instead of sitting there for the life of the tab.
- The drop now says which thing actually happened, and gives the reader
  something to press: an uncovered town gets "Wayfind isn't live in {city} yet"
  plus the one-tap location fix (which is also the self-heal for a corrupt pin);
  a failed load gets an honest sentence and a Try again that really re-runs the
  request; an unresolved location gets a bounded wait, then a sentence.
- dd783d8 had also made `places` and `thin` DEAD PROPS while over-correcting a
  real leftover-Sarasota bug. That guaranteed an empty first paint and broke /v8
  outright - it passes real per-city places and never passes `center`, so it was
  permanently skeletons. Restored safely: the ISR homepage asks
  railMenuData(null), which returns places:{} and every list rail in `thin` by
  design, so there is no flagship left to leak.
- Guards 403 -> 404: check-no-terminal-loading scans every component in app/ and
  lib/ for a loading state as the final arm of a ternary - check-no-stuck-loading
  only ever executed loadState's own contract and never asked whether anything
  used it, which is how DaypartRail opted out in silence. Run against the
  pre-fix file it names app/components/DaypartRail.js:817. The pairing law is
  EXECUTED in check-location-honesty (93 assertions) against the real corrupt
  record, the Sarasota-under-a-Parrish-label near miss that must still pass, and
  the unknown town that must not be discarded.
- Verified live against a production build, four ways: the owner's exact corrupt
  record self-heals to his real GPS point and renders 13 ranked cards; Charlotte
  gets the honest uncovered panel; an /api/rails that never settles shows a
  bounded skeleton for 12s then an honest failure and a Try again that recovers
  to 436 Tampa cards; /v8 renders its server-ranked places instead of skeletons.

## v8.41.0 - The menu takes you to the place cards

- Owner, on a screenshot of the homepage with Stays underlined and the amazon
  rail still filling the screen: "when i click on stays the page does not go to
  the area where the place cards are displayed below the amazon rail card - this
  is something that was happening in other areas of the menu."
- MEASURED FIRST, on production. Instrumenting Element.prototype.scrollTo on
  gowayfind.com and tapping a sub-chip logged exactly ONE call - scrollTo({top:0})
  - and nothing else. So BOTH halves of the nav were dead, not just the tabs:
  - The six category TABS had no landing at all. v8.11 gave the sub-chips a
    jump-to-results and never gave the tabs one, so the tap that actually chooses
    the category answered with a tray of chips and a page that had not moved.
  - The SUB-CHIPS had one that could not fire. It measured the anchor in a single
    requestAnimationFrame, and the effect that zeroes the scroller on every
    [cat, sub, vibe, ...] change ran after it and cancelled the smooth scroll it
    had just started. Even when it survived, one frame is earlier than the blocks
    above it unmounting and the picks arriving, so it aimed at a stale offset.
- lib/landOnResults.js is now the ONE landing, extracted from the rail drop's own
  v8.27.2 settlement (the same complaint, reported 2026-08-20) and shared with it:
  scrollIntoView because the shell scrolls .wf-scrollarea and window.scrollTo is a
  no-op inside it; a ResizeObserver that re-lands until the results are on screen;
  abandonment on any wheel/touch/keypress; a hard ceiling. Three near-copies of
  this is how one bug got reported three times.
- The reset effect now stands down while a landing is in flight (landingRef), so
  the two mechanisms cannot cancel each other any more.
- THE LANDING REVEALS A REAL CARD, not just the top of the block. Measured at
  390x844 on a production build: landing the block at the top puts the first
  Stays card at 354px of a 590px scrollport, but the first FOOD card at 599px -
  one pixel under the fold, because Food's block carries the local read AND the
  bookable rail above its cards. When the head is too tall for both, the landing
  aligns the first card's bottom to the fold instead: the card is on screen and
  the bookable rail stays directly above it. After: 322px. Skeletons are excluded
  from the probe - landing on a grey placeholder is landing on nothing - and the
  landing stays awake until a real card exists, because the picks arrive from a
  live Places search seconds after the tap.
- OTHER AREAS OF THE MENU, found by the new guard rather than by guessing:
  - Itinerary's category row called setScreen("home"). There is no "home" screen
    - the feed is "suggested" - so a category tap there left the reader on an
    empty scroller with no itinerary, no feed and nothing selected in the nav.
  - The giveaway prompt's "Find a place to share" called pickBrowse, which
    TOGGLES: for a reader already browsing food it cleared the category instead
    of showing one.
  Both now go through openBrowse, the single entry point that pops to the feed,
  sets the category without toggling, and lands.
- Guards 400 -> 401: check-lands-on-results (63 assertions) pins the settlement's
  four parts, both nav handlers, the reveal's scrollport measurement, the probe's
  cross-file class contract, the reset's stand-down, and - derived from the
  shell's own dispatch, not from a hand-written list - that no setScreen("...")
  anywhere in app/ names a screen that does not render. check-shell-scroll,
  check-collection-look and test-session-map-parity follow the extraction instead
  of assuming the code is still inline; none of the three is weakened.

## v8.42.0 - Thirteen more Clipp certificates, and the coupons finally find their own place cards

- Owner, 2026-08-23: "i went to clipp and they had tons of great coupons make sure
  to bring in 100 of them and make sure to place them in the place cards for the
  actual business when the business has a place card showing on wayfind."
- THE HARVEST NUMBER IS NOT 100, and the measurement is the point. Every Clipp
  city page in our three metros was enumerated in a real browser (Clipp sits
  behind Akamai; bare fetchers get 403, which is why this has always been
  browser-gated) - 59 pages across Tampa Bay, Sarasota/Manatee and Orlando. They
  are not 59 catalogues: each page is the same regional pool re-sorted by
  distance, so 1,269 tiles collapse to 89 DISTINCT offers. We already carried 40.
  Of the 49 new ones, 7 were Sold Out and ~25 were car washes, Botox/TRT clinics,
  oil changes and gyms - which the 2026-07-29 directive keeps off the tab. 13 were
  real Wayfind inventory, and all 13 shipped. Getting to 100 means opening Miami /
  Fort Lauderdale / West Palm / Naples / Fort Myers / Jacksonville, which carry
  30-36 each - a metro decision, taken next, not a harvesting problem.
- Coupons live today 58 -> 71. Orlando 3 -> 14, which is where the new inventory
  is. Every one of the 13 was opened on its own Clipp page and confirmed live with
  Buy Now on 2026-08-23; none is carried on a list-tile alone.
- THE SECOND HALF OF THE ASK WAS ALREADY HALF-BROKEN. `couponForPlace` resolves a
  card by Google Place ID first and name second, but its index only ever read
  `placeId` - the Clipp-harvest field. The static cards store the same identifier
  as `venuePlaceId` (added v8.19 for artwork), so ELEVEN live coupons knew exactly
  which venue they belonged to and were still matched by name. Measured against
  the live Google names:
  - Mote's pill was DEAD. Google renamed the venue "Mote Science Education
    Aquarium"; the coupon says "Mote Marine Laboratory & Aquarium", so the name
    index missed and the card showed no offer at all.
  - The three Gecko's coupons all key on one Google name, and a name map keeps
    whichever it indexed first - so the Hillview bar-bingo certificate could be
    served on the all-locations card. That is the wrong-branch failure
    check-coupon-place-match exists to stop, arriving through the one door it did
    not cover.
  The index now reads `placeId || venuePlaceId`. Coupons reachable by exact Place
  ID: 39 -> 64 of 71. Pie on Main got its real id too (one venue, address already
  in the row). Marco's Pizza - Bradenton deliberately did NOT: Google has no
  Marco's in Bradenton proper, only Palmetto and Lakewood Ranch, and guessing
  which is exactly the wrong-branch sale this file refuses to make.
- NEW ROWS SHIP A PLACE ID, NOT A PHOTO REF. Thirteen ~600-character photo
  references put the route at 500.9KB gz against a 500KB budget - and that budget
  is a ratchet, not a number to raise. CouponCard's own note already says a stored
  ref EXPIRES while a place id does not, and its thumbnail already falls back to
  /api/photo?place=<id> for the venue's CURRENT first photo. So the smaller row is
  also the fresher one: 496.3KB gz, below where main sits.
- Six new METRO_TOWNS entries (Zellwood, Casselberry, Ocoee, Oviedo, Winter
  Garden, Lake Mary -> orlando), each checked against the real nearestMetro()
  before it was written, so the deal side and the viewer side of the geo-gate
  agree and no coupon is hidden from the people nearest it. Zero unplaced rows.
- Both QDOBA rows and both Little Greek rows resolve to the same Google name as
  each other, so every new row ships an EMPTY `match` and rides its Place ID -
  the Pacific Counter precedent. Duck Donuts Fort Myers and Sea Serpent Tours
  (St. Augustine) were left out: no covered metro, so they would be `unplaced`.
  McDonald's Lake County was left out because a McDonald's card is one this
  product is right not to rank.
- check-coupon-place-match 30 -> 108 assertions: hand the resolver a bare place id
  with no name and the coupon for that venue must come back, for every row that
  states one; and the Hillview Gecko's card must resolve to the Hillview coupon.
  Red-proofed by reverting the index to `placeId` only and watching it go red.

## v8.33.1 - One copy of each place on the wire
- Measured in PRODUCTION right after v8.33 shipped, not assumed: one Sarasota
  /api/rails response was 1,885 rows, 1,691KB raw, and Vercel served it at
  524KB - more than double the 220KB my local brotli test predicted, because
  Vercel compresses dynamic responses at a lower level than brotli -11.
- The rows are not the problem. The owner asked for them and every one is a real
  place that earned a card. The DUPLICATION is: about 450 distinct places sit
  behind those 1,885 rows, because `eat`, `best`, `today` and `datenight`
  legitimately share the same restaurants and each rail was shipping a full copy
  of every one - 180-character photo reference and four-element type array
  included.
- A payload problem gets a payload fix. Trimming rails to shrink the response
  would be the ceiling coming back through the back door
  (scripts/check-no-card-cap.mjs), so it is explicitly not what happened here.
- lib/railsWire.js `dedupeWire` sends every place ONCE in `placeIndex` and each
  rail as a list of ids; lib/locationHonesty.js `liveFromRailsResponse` - the
  single adapter every live rail response already passes through - rebuilds the
  exact arrays, in the exact order. On a four-rail fixture: 471KB -> 148KB.
- It is OPT-IN (`?v=2`) rather than a straight shape change, and that is the
  part worth keeping: a tab opened before the deploy is still running the old
  client, which reads `places[railId]` as an array of place objects. Hand it ids
  and every rail renders empty until VersionWatch reloads it. The CDN keys on
  the query string, so v1 and v2 cache independently and each client keeps
  getting the shape it understands. A safe rollout in both directions.
- Guards 395 -> 396: check-rails-wire (23 assertions) round-trips the transform
  and pins that it is lossless AND order-preserving, that it actually shrinks,
  that v1 still works, that a missing index entry is dropped rather than passed
  on as undefined, and that the client actually asks for v=2 - without which the
  whole thing is dead code and production keeps paying for the duplicates.
- Six mutations run; two slipped and both were fixture blindness. The fixture
  rails were in descending-review order, which is also what a naive `.sort()`
  produces, so a rehydration that REORDERED round-tripped unchanged; and no rail
  contained a repeated id, so a transform that silently collapsed rows looked
  lossless. A deliberately scrambled rail and a rail with repeats now catch both.

## v8.33.0 - There is no max
- Owner: "fuck the 12 max, removed the 12 max and lets have no max" ... "no more
  max on anything."
- Four ceilings removed, and every one of them had been described in the source
  as reasonable:
  - `MAX_CARDS = 12` (lib/railSelect.js) - the cards a rail may show. Its own
    comment called it "cosmetic", which is exactly the problem: it was never a
    quality rule. The identity decides membership and the score decides order,
    so by the time a row reached it, it had already earned a card. It also
    silently decided how much of the owner's own curation the product would
    show - the batch-2 brief said "10-12 per slot" for no reason but this
    constant. It had already crept back once (8, then 12).
  - `NEARBY_POOL_CAP = 60` (lib/nearbyPool.js) - the candidates a pool hands on.
    Justified as "several rails deep"; with no card ceiling there was nothing
    left for it to be deep enough FOR. It was the fifteen-row cap that module
    exists to delete, wearing a bigger number.
  - two `out.slice(0, 40)` trims on the identity pools in lib/railsData.js.
  - `RAIL_EXPOSURE_CAP = 2` - how many rails one place could ride. It shipped in
    v8.19 against a real complaint ("the cards are very repetitive") and was
    right for a codebase where rails had no identities and several drew the
    unfiltered top of the same pool. Both halves of that changed: the rails got
    identities this month, and with the ceiling gone the cap stopped buying
    variety and started deleting inventory. Measured on a 40-restaurant fixture
    it removed EIGHT of them from `eat` - not from the visible top, from the rail
    entirely - because they also led best/today/datenight.
- What survives, deliberately, and is now asserted so it is not deleted in the
  name of the same instruction:
  - `MIN_CARDS = 3`. The FLOOR is a promise about honesty - a rail that cannot
    fill ships empty rather than borrowing another rail's places. It is the
    opposite kind of rule from a ceiling.
  - `NEARBY_TARGET_ROWS = 45`. It stops the 6-mile ring widening to 17 when it
    is already full, which is the whole mechanism that keeps retrieval local.
    It bounds RADIUS, never inventory.
- Live effect, measured: Sarasota `eat` 12 -> 235 cards, `best` 12 -> 557,
  `today` 12 -> 503, `datenight` 12 -> 150. Parrish `eat` 12 -> 40, `best` 166,
  `tonight` 37. Total rows in one /api/rails response: 192 -> 1,727.
- Payload: 1.5MB raw, 220KB brotli on the wire (unchanged from before the
  removal - the extra rows are duplicates across rails and compress away),
  715KB gzip. Safe to RENDER because only the selected rail's cards mount
  (DaypartRail selPlaces) and every card image is lazy. The remaining cost is
  JSON.parse of 1.5MB on a phone; a follow-up will dedupe the wire format
  (~450 unique places behind 1,727 references) through the single adapter
  lib/locationHonesty.js liveFromRailsResponse.
- Guards 393 -> 395: check-no-card-cap (33 assertions) fails the build on any
  ceiling returning under any name, proves by EXECUTION that 40 qualifying
  restaurants produce a 40-card rail, and asserts the floor and the ladder
  survive. test-rail-select, check-nearby-pool and test-dynamic-daily were each
  followed to the new contract - test-rail-select now asserts the stronger
  property that every row an axis selects REACHES its rail, and that no rail is
  reordered.

## v8.31.3 - An outing, not merely an attractions-gated row
- Found by checking PRODUCTION after v8.31.2 shipped, not by assuming the fix
  was done. "Places You'd Never Find" near Parrish came back: Elite Medical Spa
  of Parrish at 1, Bakers Ranch Wedding Venue at 3, MassageLuXe at 4, Blue Door
  Spa at 5. Near Lakewood Ranch NINE of the things-to-do pool's top fifteen were
  spas, med spas, gyms, yoga studios and a chiropractor; Sarasota's top
  twenty-six carried seven spas. Every rail reading that pool - gems, best,
  today, drive, season, trending, family - was drawing from it.
- The pool is not wrong to contain them. lib/placeFilter.js's `attractions` gate
  admits /\bspa\b|wellness/ deliberately, because /things-to-do has a Spa
  SUBCATEGORY - a browsable tab and the right home for a day spa. Changing that
  gate would delete a real section of the site.
- What was missing is the RAIL-side question, which is a different one: a
  homepage discovery rail answers "what should I go and DO near me", and a med
  spa, a gym, a chiropractor and a wedding venue are not answers to it. The
  Wayfind Score cannot tell them apart - a med spa with a 4.9 from 300 clients
  scores exactly like a museum with a 4.9 from 300 visitors, because the score
  measures how well a place is REGARDED, never what KIND of thing it is.
- lib/outing.js is that question, wired as the `things-to-do` pool identity
  alongside the beach one. It is a VETO, never an allowlist: the pool has already
  passed the attractions gate, and an allowlist would silently delete the one odd
  local attraction that makes a town worth visiting, which is the opposite of
  what a discovery product is for.
- What Parrish serves now, in order: Premier Escape Adventures, Poseidon Fishing
  Charters, Bradenton Motorsports Park, Tom Bennett Park, Reel Escapes, Little
  Manatee River State Park, Manatee Village Historical Park, the Florida
  Railroad Museum, Gamble Creek Farms, Rye Preserve, a dog sanctuary and a
  treehouse. Sarasota leads with kayak tours, escape rooms, the Ringling, Selby
  Gardens, Ca' d'Zan and the Opera House.
- Measured against every attractions row within 17 miles of the three pins, the
  veto refuses 25 places and all 25 are RV resorts, campgrounds, gyms or a
  church. No genuine attraction was lost.
- Deliberate calls, documented in the module so nobody "fixes" them: campgrounds
  and RV parks are lodging; marinas, farms and golf courses stay in; a spa inside
  a resort is still a spa.
- Guards 392 -> 393: check-outing-identity (71 assertions, 28 businesses refused,
  28 real outings kept). Eight mutations run; the one that slipped - an escape
  hatch letting a secondary `tourist_attraction` token overrule the primary type
  - went unnoticed by all 25 measured rows because each is refused by two rules
  at once, so three rule-isolation shapes were added and it is now caught.

## v8.31.2 - Every rail must say what its places are
- Owner: "did you fix it? i said to fix it" - then: "understand what you did
  that lead to make those mistakes ... prevent from that happening in the
  future ... address other similar issues that are on the site now and create a
  guardrail to prevent them going forward."
- The mistake was not a wrong predicate. It was that a rail with NO identity
  looks exactly like a rail with a correct one: the board fills, the cards are
  pretty, the Wayfind Score descends. The score measures QUALITY, so where an
  identity is missing the score silently answers a different question - "what is
  best near you" instead of "what is this rail about" - and nothing in a
  392-guard suite could see it, because nothing ever asked.
- Four live rails were doing exactly that. Measured 2026-08-22 against live
  inventory near Parrish, Sarasota and Lakewood Ranch:
  - "Actually Worth Eating" (`eat`) led with Pomegranate Frozen Yogurt, with a
    coffee house at 3, a creamery at 6 and shaved ice at 8. Lakewood Ranch
    served a cookie shop, a juice bar, a sports bar and a brewpub; Sarasota
    served a coffee shop and a gelateria. Its pick asked only whether the row
    was summer-sourced. Now: lib/mealPlace.js - is it a meal.
  - "Tonight's Move" (`tonight`) had a pick that filtered NOTHING - 54 of 54
    rows eligible in Sarasota - and served six bar-and-grill restaurants
    including Jaxx Wing Co., a family restaurant. isNightlifeVenue() already
    existed in lib/nightlifeRail.js and had simply never been wired to the rail.
  - "Date Night" (`datenight`) asked only for price >= $$ or a room word in the
    name, so Jersey Girl Bagels, Culver's, Crumbl, a juice bar and The Breakfast
    Company all qualified. Now: a meal, in a room, that is open at night.
  - "Places You'd Never Find" (`gems`) ranked Papa Johns 7th near Parrish.
    isChainBrand() existed too - and could never have matched, because
    `papa john` inside a `)\b` alternation cannot match "Papa Johns". Curly
    apostrophes broke Fleming's, Denny's, Keke's and Jeremiah's the same way.
- THE GUARDRAIL, which is the actual deliverable: RAIL_SELECT entries now must
  declare `identity` - a predicate saying what the place IS, enforced in
  selectFor() BEFORE the pick - or `identity: null` WITH a written `waiver`
  arguing why cross-category is the promise ("Any category. No paid placement.").
  scripts/check-rail-identity.mjs fails the build on silence, on a placeholder
  waiver, on a waiver that also has an identity, and on any change to the set of
  waived rails. It also proves each identity is LOAD-BEARING: every leak row is
  asserted to still pass its rail's `pick`, so deleting the identity brings the
  leak straight back and the guard goes red.
- Six rails are deliberately cross-category and now say so in prose: best,
  drive, locals, season, today, trending.
- SAME ROOT CAUSE, DIFFERENT SURFACE: the AI was off site-wide because
  ANTHROPIC_API_KEY was set to the literal string "[SENSITIVE]" - a redaction
  pass had replaced 39 of 68 variables in .env.local with it. Every presence
  check in lib/envAudit.js reported green, Anthropic 401'd every call, and the
  fail-soft UI rendered nothing. Presence is not validity - the same lesson the
  disabled legacy Supabase JWT taught in #440, never generalised past that one
  key. lib/envAudit.js now detects placeholder values across every classified
  variable and checks the Anthropic key's SHAPE, both LOUD at boot, and a
  placeholder makes auditEnv().ok false. scripts/check-env-placeholders.mjs
  pins 19 placeholder shapes refused and 7 real values kept.
- Guards: 389 -> 392. check-meal-identity (78), check-rail-identity (118),
  check-env-placeholders (39). test-beach-geo, check-breakfast-identity and
  check-meal-identity were each FOLLOWED to the new contract and strengthened -
  each now also pins which half, identity or pick, does the refusing.

## v8.31.0 - Retrieval follows the reader
- Owner, standing in Sarasota: "the results seem like it is the same [as
  Parrish] ... why are we not finding the best places around me, this needs to
  be a local discovery place and it is not doing that."
- He was right, and it was never a ranking problem. Every rail's candidates came
  from rankedFor(category, CITY) - a Google "best X" search around a centroid,
  `pool.slice(0, 15)` rows per category per town. A metro reads four towns, so
  every rail on the homepage chose from about 150 places. Measured against owned
  inventory: 432 places within 3mi of that Sarasota pin, 691 within 5, 2,319
  within 17 - 960 of them food, against a food rail choosing from ~60.
- And rankedFor's second round drops the city name and searches 30 miles,
  accepting results out to 39. Sarasota and Parrish centroids are 18.5 miles
  apart and both metros include Bradenton, so the two towns retrieved from what
  is effectively one circle; marketReviewFloor then stripped the small local
  rooms out of both. Identical answers, by construction. Distance was only ever
  a FILTER APPLIED AFTER RETRIEVAL - it re-sorted the same regional list.
- lib/nearbyPool.js is the cure the codebase has already applied five times to
  one rail at a time (locals v8.7, trending v8.9, summer v8.13, breakfast and
  break v8.18, family and events v8.19), finally applied to the ANCHOR POOLS: a
  ladder of rings from the reader's own point - 6mi, then 10, then 17, widening
  only when a ring cannot fill - over owned wf_inventory, through the same
  discovery gate the city path uses, stamped with the one score and ordered by
  the one comparator. Beaches keep the owner's 23-mile rule, imported.
- REPLACE, NOT UNION. The score's distance term costs a place 0.2 past 17 miles,
  so a famous room fifteen miles out still buries an excellent cafe one mile
  away: near-first has to be a retrieval property. Only a row carrying a live
  `trending` flag rejoins - that is demand, not proximity. A thin area keeps its
  city pools in full (Parrish: 106 places within 5mi against Sarasota's 691).
- MEASURED AFTER: from Sarasota the food pool fills at the 6-mile ring, median
  2.3mi, led by a place 0.5mi away. From Parrish it fills at 6mi with a
  sandwich shop 0.1mi away, activities widen to 10mi, nightlife to 17. Overlap
  between the two towns' lists: restaurants 0%, things-to-do 0%, nightlife 15%,
  beaches 56% - they share a coast.
- BEACHES: a radius is not an identity ("beaches are not working"). The rail
  asked only the 23-mile rule, and placeFilter's beach gate admits on the NAME,
  so within 23 miles of Parrish the candidates included two sets of tennis
  courts, a pickleball court, a playground, four numbered beach accesses, a car
  park, a lifeguard tower, a wedding venue, a fishing pier and an Asian massage
  parlour. lib/beaches.js isBeachPlace() asks whether a reader can sit on it -
  same primary-type discipline breakfast got in v8.30.1, verified against 27
  real rows. Sarasota's beach pool: 52 rows -> 39, led by Lido at 3.3mi.
- A failed inventory read is now LOUD. The identity pools read the same table
  inside a bare `if (r.ok)`, so a rotated key would send every rail back to the
  anchor top-N with nothing in the logs - and this project's legacy anon JWT is
  already disabled and answers 401.
- New guard check-nearby-pool (54 assertions, eight mutations red-proved);
  test-beach-geo followed to the new contract. 389/389 green.

## v8.30.1 - Two live defects the owner found in one sitting
- **A pizzeria on the breakfast rail.** "Best Breakfast Picks near Parrish"
  served Pizza Haven - NY Style at #8. Its Google types are
  ["pizza_restaurant", "diner", "meal_takeaway", ...] and `diner` is a
  BREAKFAST_TYPE, so lib/breakfast.js admitted it.
- Root cause is not the token. Google's `types` array is unordered EVIDENCE and
  the primary type is the CLAIM; this file weighed every token equally, and
  existingTypeSignals() returns `types` INSTEAD of the primary type whenever it
  is present - so nothing here could tell a pizzeria that serves eggs from a
  room whose identity is breakfast. Same disease as v8.19's events rail, where a
  pub rode a secondary `event_venue` token onto a ticketed-rooms list.
- Three rules now, in order: a breakfast PRIMARY admits; a primary that names
  another cuisine refuses (ahead of the name rule, so a "Pizza Cafe" cannot talk
  its way back in on the word "cafe"); a LONE SECONDARY `diner` is not evidence.
  Measured across the whole inventory: every place whose only breakfast token is
  a secondary `diner` is something else (Pizza Haven, Skyline Chili, Graze South
  Tampa, Mrs. Potato), and every genuine institution that carries `diner` -
  Cracker Barrel, IHOP, Keke's, Waffle House, Denny's - carries
  `breakfast_restaurant` beside it. `italian_restaurant` is deliberately NOT a
  vetoed cuisine: Bradenton's Arte Caffe is a real Italian bakery-cafe, and
  vetoing the cuisine to kill one pizzeria would have taken it too.
- **The Share button on every rail place card did nothing.** app/home.js passes
  `onShareRail` to <DaypartRail> (the tile's share, working since v8.23) and
  never passed `onShare` (the card's). IconicPlaceCard's `if (onShare)` was
  false, so the button was a live-looking no-op; on iOS the second, harder tap
  produced the text-selection callout over the word "Share".
- Why v8.29 missed it: that pass made like/dislike/save self-sufficient through
  lib/cardActions.js, but the share implementation is a closure inside
  app/home.js's 10,000-line component and nothing outside can import it. Share
  was the only control in the row still reading its raw prop.
- Fixed at four levels: home.js wires `onShare` (through the same shareLink that
  owns the iOS sheet-before-clipboard ordering, and now carrying the reader's
  city and the card's sourced hook - the share audit's S2); lib/cardActions.js
  gains `shareCard`, built on lib/shareOut.js rather than a fourth copy of it;
  IconicPlaceCard resolves `doShare` like the other three and `needsFallback`
  finally counts share (three of four is not wired); DaypartRail's adapter used
  an (e, place) shape the card never calls it with.
- The action row is no longer selectable text - a tap that finds nothing can
  never again become an iOS Copy / Look Up callout.
- check-card-actions now reads the action list off the ROW the card renders
  instead of off `actionHref` anchors, which is why share - the one control with
  no no-JS anchor - was invisible to every rule in it. New guard
  check-breakfast-identity (71 assertions, 28 measured rows). Six mutations
  red-proved across the two. 388/388 green.

## v8.30.1 - A pizzeria was a breakfast pick
- Live on gowayfind.com, screenshotted by the owner: "Best Breakfast Picks near
  Parrish" served **Pizza Haven - NY Style** at position 8.
- Root cause, and it is not the `diner` token. Google's `types` array is
  unordered EVIDENCE; the primary type is the CLAIM. lib/breakfast.js weighed
  every token equally, so `diner` - which Google hangs on counter-service rooms
  of any cuisine - outvoted `pizza_restaurant`. Worse, existingTypeSignals()
  returns `types` INSTEAD of the primary type whenever `types` is non-empty,
  which is always on a ranked row, so nothing in that file could see what the
  place actually was. Same disease as v8.19's events rail, where a pub rode a
  secondary `event_venue` token onto a list of ticketed rooms.
- The cure, in the order it runs: a breakfast PRIMARY admits; a primary naming
  another cuisine refuses, ahead of the name rule so a "Pizza Cafe" cannot talk
  its way back in on the word cafe; the name rule still rescues the counters
  Google mistypes; a LONE SECONDARY `diner` is not evidence; secondary
  breakfast tokens count last.
- `italian_restaurant` is deliberately NOT a vetoed cuisine - an Italian
  bakery-cafe is a real breakfast format and Bradenton's Arte Caffe is one.
  Drawing the veto one cuisine wider would have taken a genuine answer with it,
  and check-breakfast-identity fails if someone does.
- MEASURED, not assumed: across the entire inventory, every place whose only
  breakfast token is a secondary `diner` is something else (Pizza Haven,
  Skyline Chili, Graze South Tampa, Mrs. Potato, Pickford's Sundries), and
  every genuine institution that carries `diner` carries `breakfast_restaurant`
  beside it (Cracker Barrel, IHOP, Keke's, Waffle House, Denny's).
- Also cleared from the Parrish rail by the same rule: a Vietnamese food hall,
  a Mexican kitchen and a sub shop, each riding one secondary token.
- New guard scripts/check-breakfast-identity.mjs - 71 assertions over 28 rows
  measured from live inventory, six mutations red-proved. Suite 387 -> 388.

## v8.30.0 - The owner's handpicked board, for one card and one hour
- 225 slots handed over: 15 picks each for morning, afternoon and night across
  Parrish, Bradenton, Lakewood Ranch, Palmetto and Ellenton. Then, on a
  screenshot of the homepage tile: "Its for this card btw" - What Should We Do
  Today? / Your best day, sorted / Handpicked, ranked and ready for right now.
- lib/localPicks.js is that board: 77 venues, 212 placements, 201 serving,
  place IDs resolved from the permanent index, fail-closed like summerUniverse
  and birthdayUniverse. 70 of the 72 resolved venues are already OPERATIONAL
  rows in wf_inventory, so the pool costs nothing on the hot path.
- ONE CARD. The registry feeds `today` and nothing else; check-local-picks
  asserts that in both directions, because letting the dinner picks also feed
  Tonight's Move is a change to six other rails nobody decided to make.
- THE BOARD IS THE CARD. Same shape as v8.13's summer rule - if the reader's
  town has a board for this hour, `today` serves that board and not the ranked
  pool. Merging a handpicked list into the pool and taking the top twelve by
  score is how "only what's actually worth it" quietly becomes a directory.
  Outside the five towns there is no board and the rail is untouched.
- ONE HOUR. The band FILTERS: the morning board at 8am, the night board at 8pm.
  It cannot reorder - display order is the governed score on every rail - so
  membership is the only lever the hour has.
- That filter needed the band to reach the server, or the CDN would freeze
  whichever board it warmed in. /api/rails?band= is that parameter: four keys
  per location on paper, roughly zero extra misses in practice because the
  bands are disjoint in time. DaypartRail sends it and refetches when the clock
  crosses a band edge, not only when the reader moves.
- ONE TOWN. Every centroid here sits within ~11 miles of every other, so a
  radius wide enough for one swallows all five - the first cut served a Parrish
  reader all 70 places at once. The nearest market serves, and only that one.
- localpicks is read FIRST on the today rail: with a board active only
  handpicked rows pass, so an organic row seen first would consume the id and
  the owner's own #1 would vanish from his own card.
- Nine of the 225 slots named a place that does not exist or has permanently
  closed - Hickory Hollow Farm, The Strawberry Shack, Birdrock Taco Shack,
  Caddy's Bradenton, Paris Baguette UTC, Caffe Italia, Topgolf
  Sarasota-Bradenton, The Chateau Sarasota, Masa Asian Bistro. Dropped, with
  two honest substitutions. Three more renamed rather than dropped (Andersen
  RacePark -> T4 KartPlex, ArtCenter Manatee -> Herrig Center for the Arts,
  Popi's Place Lakewood Ranch -> the nearest confirmed-open branch).
- Motorworks Brewing is held unresolved on purpose: closed for remodel until
  about 1 Feb 2027, and the resolver refuses anything Google does not report
  OPERATIONAL, so it comes back by itself the day it reopens.
- New guard scripts/check-local-picks.mjs (2,224 assertions, eight mutations
  red-proved); test-rail-select and test-beach-geo followed to the new
  contract. 387/387 green, next build green.

## v8.29.18 - The cap was eating the schedule
- Shipped v8.29.17, opened the events screen on production, and the "Worth
  planning for" shelf rendered ONE card out of seven. Nothing said why.
- processEvents sorts by date and cuts at 250 — right for aggregator listings,
  where a metro returns thousands and the near-term ones are the useful ones.
  The curated schedule is deliberately months out (that is the whole point of
  it), so six of seven curated events sat past position 250 and the cap ate them
  in silence.
- There are at most a couple of dozen curated rows in existence, each checked by
  a person, so they are now lifted out before the cut and merged back. The cap
  still governs everything an aggregator sends.
- check-curated-events-surface gains the red-green pair for it: a curated event
  dated past a cap of 10 survives, and the ten filler listings still get cut.

## v8.29.17 - Worth planning for
- The schedule was wired into the feed in v8.29.16 and a reader still could not
  see it. Measured on production: the curated events are in the /api/events
  payload (7 near Parrish, every one with a scene photo and an internal
  destination) and NOT on screen — because the events tab is built around an
  eight-day date strip and a category dropdown, and Halloween Horror Nights is
  in September, Gasparilla in January. The reader would have to guess a
  category AND widen the date to find something we hand-verified for them.
- WORTH PLANNING FOR. A shelf at the top of the events screen, above the
  controls and outside both filters, carrying the curated rows nearest-date
  first: the scene photo, the month and day, the venue and price, and the
  editorial hook. Every card opens our own /florida-events page.
- check-curated-events-surface.mjs (new, 28 assertions) EXECUTES the chain
  rather than matching text on it — a row goes in and the mapped event, its
  destination, the proximity decision, its rank and the render all come out and
  are asserted. It pins the four bugs found while building this: a photo filter
  that emptied the whole rail when Pexels was down, a destination that sent the
  reader to the partner instead of our page, a proximity guard that dropped a
  32-mile Tampa event, and a ticketed event ranked as if nobody sells a ticket
  to it. Guard count 385 -> 386.

## v8.29.16 - The events card, wired to the schedule behind it
- Owner, handing over the new tile: "wire this card into the events we have
  from the schedule."
- THE TILE IS HIS ARTWORK, byte-derived. scripts/make-rail-art.mjs (new) turns a
  941x1672 poster into the five-file cards-v8 ladder with a 1px edge trim and a
  cover-fit resample — no redraw, which is the v8.16 standing instruction ("use
  it EXACTLY as I provided it"). It replaces the purple "YOUR NIGHT STARTS HERE"
  art, which was off-brand and promised nothing about what was behind it.
  RAIL_ART_V 9 -> 10, or every phone that has seen the home page in the last 30
  days keeps the old one.
- AND THE COPY MOVED TO MEET IT. RAILS.events now reads what the pixels read:
  "What's Happening Near You / We already picked the good stuff / Concerts,
  festivals, shows and pop-ups / See what's on". check-rail-art-matches-copy is
  re-pinned, with the image read at 760px first — the bar that file sets.
- THE AXIS WIDENED ON PURPOSE, from "ticketed and dated — it sells out" to THE
  DATE. The curated schedule this tile now opens includes free events (both
  Gasparillas, St. Augustine's Nights of Lights) and pop-ups sell nothing at
  all, so the old axis had become false. It still collides with no other rail:
  tonight owns hours, datenight owns the room, best owns score.

### The schedule was full and the rail could not see it
- wf_events holds 18 servable, hand-verified, Tier-1 events, each with a checked
  date and an editorial hook — two of them Disney parties with live ticket URLs.
  Until now the only surface that could see any of them was /florida-events.
- lib/curatedEvents.js gains curatedToFeedEvent() / curatedFeedEvents(): one
  curated row mapped to the shape every event surface already speaks. Pure, no
  clock, no network.
- app/api/events joins it AS ONE MORE PROVIDER, exactly as creator picks did in
  v6.96d, so it inherits the route's validation, cross-provider dedup, proximity
  guard, destination check and cap. Nothing bypasses a rule; it supplies rows to
  the rules. Verified at Parrish: 7 curated events reach the feed —
  Howl-O-Scream (32mi), Hunsader Pumpkin Fest (9mi), Clearwater Jazz (35mi),
  Crystal Classic (22mi), both Gasparillas (24mi), Strawberry Festival (37mi).
- A CURATED CARD OPENS OUR PAGE, NOT THE PARTNER'S. resolveDestination now
  returns /florida-events/<slug> for a curated row — the page with the why-go,
  the parking, the insider tip and the JSON-LD. The ticket URL is not lost: the
  card keeps it as the CTA, so the reader gets our page AND one tap to buy.
- PER-EVENT REACH. The feed's radius is tuned for "what's on near me tonight",
  where 25 miles is generous. Gasparilla happens once a year and a Parrish
  reader wants to know. A provider may now declare an honest reach on the row
  (CURATED_REACH_MI = 60); the guard takes the larger of the two, can only ever
  widen, and the card still prints the city and the distance.
- CURATION IS A RANKING SIGNAL. eventStature scores a curated row +3 — the only
  signal here that required a person. And `ticketed === true` now earns the same
  +2 the ticketed BUCKETS get, because Halloween Horror Nights is a ticketed
  event that buckets as community and should not rank as if nobody sells a
  ticket to it. Balanced so curation leads the local field without displacing a
  real concert, which is the category this app converts on.
- THE PHOTO, HONESTLY. hero_image is NULL on all 20 rows. Rather than invent
  per-event photography the route reuses the ladder's own rung 3 — a cached
  Pexels SCENE keyed to what the event IS and where ("haunted house Tampa",
  "farm festival Bradenton", "parade Tampa"). Same honesty line as every other
  card that uses it: the query is the category and the city, never the event's
  or the venue's name.
- AND THE SCENE IS AN UPGRADE, NOT A GATE. The first cut dropped any row whose
  photo lookup came back empty — then a stubbed PEXELS_API_KEY made the whole
  curated rail vanish in silence, which is the exact failure shape this work
  exists to end. lib/eventCategoryArt.js already gives every bucket real art, so
  the v8.13.3 "no card without an image" law holds either way.
- THE TILE NOW GOES WHERE IT SAYS. Every other tile opens a drop of place cards;
  the events tile was opening a drop of ticketed VENUES — the arena, the
  playhouse — under a headline promising concerts, festivals, shows and pop-ups.
  It hands off to the events screen instead, where the real feed lives.

## v8.29.15 - The tap that arrived before the page did
- Owner, for the fourth time: "I click the like button and nothing happens." It
  was still true after v8.29 wired every card's hands, because v8.29 fixed what
  the control DOES once it is alive, not the window in which it is not.
- MEASURED, NOT GUESSED. Production, Playwright with the connection throttled to
  a normal 1.5 Mbps phone, /guides/things-to-do-sarasota:
      Like button PAINTED at 1,186 ms      React handler ATTACHED at 7,572 ms
  For 6.4 seconds the Like / Not-for-me / Save controls on a guide page are real,
  visible, tappable HTML wired to nothing, and every tap in that window was
  discarded in silence. Guide pages are prerendered, so their cards ship in the
  HTML; the homepage renders its rail client-side, which is the only reason it
  never showed this.
- THE FIX IS TO CATCH THE TAP, NOT TO HIDE THE BUTTON. lib/cardActionAttrs.js
  ships an 857-byte inline script parsed with the document — listening before any
  bundle exists. It takes those clicks in the CAPTURE phase (so nothing
  downstream can navigate on them), paints the pressed state immediately because
  the reader has to see the tap land, and queues the intent. useActionBridge in
  lib/cardActions.js replays the queue into the REAL handler in the same commit
  that attaches React's onClick — the caller's when one is wired, the shared
  store's otherwise. Same localStorage maps, same Supabase rows, same taste
  signal as a live tap.
- AND IT HANDS THE DOM BACK. The bridge paints straight onto the node; React
  diffs against its OWN last value, so a control whose post-replay state equals
  its pre-tap state would never be rewritten — like-then-dislike left both thumbs
  lit. The pre-paint value is stashed in data-wf-was and restored before replay,
  so React and the DOM start level. Proven: liked={} disliked={id:true},
  likePressed=false, dislikePressed=true.
- Verified end to end against a production build: tapped at 1,226 ms on a
  throttled phone, acknowledged on the tick, recorded at 5,362 ms, queue drained,
  no navigation. Tapping twice before hydration nets out to nothing stored. The
  card body still opens the place.

### The blank screen, root-caused
- FIVE COMPONENTS CALLED HOOKS AFTER AN EARLY RETURN. IconicPlaceCard — the card
  on every surface — called useCardActions, returned on `!place`, then called
  useMarketPhotoFallback, useRef, useState and useEffect. home.js's PlaceCard did
  it under `!cardComplete(p)`, a gate the photo-heal effect below it can FLIP by
  mutating p. home.js's PageInner did it under `keyMissing`. BookingCTA had one
  behind `!detail` and another inside `if (variant === "list")`. BookItLink had
  one behind three consecutive returns.
- React counts hooks by CALL ORDER. The first render where such a gate flips
  throws "Rendered fewer hooks than expected", which does not render an error
  message — it unmounts the tree. That is the white page the owner photographed.
- 420 guards were green through all of it because this repo has no ESLint, so
  react-hooks/rules-of-hooks was enforced by NOTHING. scripts/check-hook-order.mjs
  is now that enforcement: it parses every file in app/ and lib/ with the
  TypeScript compiler and fails the build on a hook below a component's early
  exit. It found all five on its first run.
- THREE GUARDS WERE PART OF THE PROBLEM. test-card-gate, test-image-score and
  check-market-photo-honesty each pinned the exact run of statements above
  PlaceCard's gate. That pin is why the photo-heal hooks STAYED below the gate —
  moving them up would have gone red. All three now assert the rule (the gate is
  the first return; the picker is called before it) instead of the punctuation,
  test-card-gate through the TypeScript parser so a `return` inside a callback is
  not mistaken for the component's.
- The e2e like contract was rewritten to tap the button the instant it paints —
  the earlier version slept 600 ms and then 2,500 ms, waiting out the exact
  interval the bug lived in. It is red against production and green against this
  build, plus a throttled-phone regression test alongside it.

## v8.29.14 - The alarm was pointed at the only working source
- Owner: "why are we working on that we need to work on something else like for
  example 19,997 failed upstream calls in seven days, zero successes." Correct.
- GROUND TRUTH FIRST. wf_place_popularity holds 268 rows and every one is
  WIKIPEDIA — 115 written in the last seven days, newest that morning. yelp,
  foursquare and tripadvisor have written ZERO rows EVER. The 2026-08-08 comment
  in this file already said the table was "fed by wikipedia ALONE"; three months
  later it still is.
- WIKIPEDIA WAS NEVER BROKEN. fetchWikipedia was the one fetcher that never called
  notePop, so the cron pulsed it as attempted=2400 succeeded=0 and job-watch read
  the only working source as dead. Both endpoints verified by call: opensearch and
  the pageviews REST API each return HTTP 200 with real data. Instrumented now
  (no_match / no_views / ok), so its successes count.
- YELP IS A MALFORMED KEY, NOT AN EXPIRED ONE. Proven by call: Yelp answers a
  bad-shaped key with `400 VALIDATION_ERROR — 'Bearer …' does not match
  '^Bearer [A-Za-z0-9\-\_]{128}$'`. Production gets the same 400, so YELP_API_KEY
  is the wrong LENGTH/FORMAT. An expired-but-well-formed key returns 401. Owner
  action: replace the key.
- FOURSQUARE'S KEY IS FINE, THE VOLUME IS NOT. A bad token answers 401 here
  (verified by call); production gets 429. Foursquare was the only uncapped paid
  source AND sourcesFor() returns it for every category, so it consumed the whole
  100-place batch on all 12 daily runs — ~1,200 calls/day. Capped at 30/run.
- AND IT CALLED A DEAD HOST FIRST, EVERY TIME. The legacy v3 probe fired ahead of
  the real request on every place despite v3 being SUNSET 2026-05-15 — ~1,200
  guaranteed-dead round trips a day. It now runs only for a legacy `fsq3…` key,
  for which it is the only endpoint that ever worked.
- TRIPADVISOR returns 403, byte-identical to what a dummy key returns
  ("explicit deny in an identity-based policy"). Invalid key, or the Content API's
  IP allowlist does not include Vercel's egress. Owner action.
- TRIPADVISOR WAS A MISSING HEADER, NOT ONLY A KEY. Their Content API requires
  every key to be restricted to an IP allowlist OR a DOMAIN, and their docs say
  that for callers whose IPs are not published — "these services don't publish the
  IPs of the machines issuing requests" — you must use domain restriction, where
  "all API requests must include the HTTP Referer Header with an URL containing a
  restricted domain name." Vercel's egress is exactly that case, and both calls
  sent NO headers at all. They now send Referer/Origin built from SITE_URL, the
  same constant canonical URLs use, so the header cannot disagree with the domain
  the key is registered against. The owner must still set the key to domain
  restriction `gowayfind.com` in the developer portal — the header is half the
  contract, and an IP-restricted key will keep returning 403 regardless.
- NET: one real source restored to visibility, ~2,400 wasted upstream calls a day
  removed, and the two genuine credential faults named precisely instead of
  guessed at.
- 384/384 guards green.

## v8.29.13 - The watcher must be watched
- Chased the last thread: why job-watch stayed silent through 19,997 failed calls.
- DETECTION WAS NEVER BROKEN. Called wf_job_health(48) directly against production:
  it returns SIX incidents, correctly — atlas-build and atlas-retry at 48
  consecutive dead runs, popularity:wikipedia/yelp/foursquare/tripadvisor at 24
  each, every one with attempted > 0 and succeeded = 0. classifyHealth would put
  all six in `incidents`. The RPC, the classifier and the thresholds all work.
- DELIVERY was the failure. Without RESEND_API_KEY or DIGEST_EMAIL the route
  returns `{ sent: false, reason: "..." }` and HTTP 200. That was written as the
  honest path — "say why it could not send" — but nobody reads a cron's response
  body, so the honesty landed in a void. A monitor reporting its own delivery
  failure to no one is the precise failure it exists to prevent, one level up.
- job-watch now files its own pulse on BOTH paths: succeeded = 0 when it cannot
  send or the send fails, succeeded = n when it delivers. It becomes an incident
  in the same feed it reads, so "job-watch never ran" and "job-watch ran and
  everything was fine" stop looking identical from outside.
- check-job-pulse-contract.mjs extended to require both self-pulses and the
  succeeded: 0 on the cannot-send path.
- STILL NEEDS THE OWNER, and cannot be fixed in code: RESEND_API_KEY /
  DIGEST_EMAIL must be set in Vercel or no alert can ever leave the building; and
  the four popularity providers are credential failures, not logic — http_429
  (quota), http_400 (malformed/expired key), http_403 (auth). They burn ~2,850
  wasted upstream calls a day until someone touches those accounts.
- 384/384 guards green.

## v8.29.12 - The job that filed under "[object Object]", and 19,997 silent failures
- Owner asked to fix the 915 imageless cards permanently. The mechanism to fix them
  ALREADY EXISTS — inventory-refresh runs hourly, calls getPlaceDetails (which has
  requested `photos` since v8.7) and writes photo_ref. So the question was why it
  never reached those metros, and the answer was not about photos at all.
- recordPulse's signature is (job, opts). inventory-refresh called
  `recordPulse(db, "inventory-refresh", {...})` — the Supabase CLIENT as the job
  name. String(db) is "[object Object]", and that is verbatim what production's
  wf_job_pulse table contained. The opts were wrong too: {refreshed, failed,
  scanned} against a contract of {attempted, succeeded, failed, note}, so attempted
  and succeeded were pinned at 0 forever.
- THE COST WAS NOT A BAD ROW. app/api/cron/job-watch exists specifically to email
  when a metered job succeeds at nothing, and classifyHealth treats attempted === 0
  as "idle — nothing to do, not a failure". So the hourly job that keeps 7,800
  inventory rows fresh was structurally invisible to the one monitor built to
  notice it dying. Two wrong arguments bought five weeks of silence.
- WHAT THE PULSE TABLE ACTUALLY SHOWS, once read: 19,997 failed upstream calls in
  seven days with ZERO successes — popularity:foursquare 8,400 (http_429),
  popularity:yelp 5,279 (http_400), popularity:wikipedia 4,638,
  popularity:tripadvisor 1,680 (http_403). atlas-build 11/501, atlas-retry 5/504.
  Those four have non-zero `attempted`, so job-watch SHOULD be emailing about them
  — it is not, and job-watch records no pulse of its own, so there is no evidence
  it runs at all. A monitor that cannot be monitored is the same blindness one
  level up. Flagged, not guessed at.
- PREVENTION: scripts/check-job-pulse-contract.mjs. recordPulse's first argument
  must be a NAME you can read in the file, and every option key must be one the
  function actually destructures — read from the function signature, so renaming a
  field extends the guard instead of escaping it. Depth-aware rather than regex:
  the first cut split inside `String(e).slice(0, 200)` and produced six false
  positives against correct code. Red-and-green proven by reintroducing the exact
  inventory-refresh bug (3 failures) and restoring it (120 assertions green).
- 384/384 guards green.

## v8.29.11 - Shopping had one contract out of five chips, and Stays sold trailer parks
- The guard added in v8.29.10 did its job immediately: forcing every chip to be
  DECLARED surfaced four more that were lying the same way Night out > Clubs was.
  Malls, Boutiques, Markets and Outlets all fell through to CAT_ALLOW.shopping,
  so all four returned exactly what "All" returned.
- FOUR CONTRACTS, counted live before writing: shopping_mall 116, clothing_store
  67, department_store 36, womens_clothing_store 32, market 19, farmers_market 17.
  Malls / Boutiques / Markets are NARROW (primary identity only). Outlets has no
  `outlet_mall` type in the inventory at all, so it rides the NAME fallback —
  "Ellenton Premium Outlets" is how an outlet identifies itself, and that chip now
  returns exactly two real outlet centres instead of the entire Shopping tab.
- STAYS SOLD TRAILER PARKS. hotels held 11 `mobile_home_park` rows. A residential
  trailer park is not a holiday and is not bookable. Added to CAT_EXCLUDE.hotels.
  campground and rv_park deliberately NOT excluded — CAT_ALLOW.hotels admits those
  on purpose and a state-park campground is a real stay. Verified: 0 remain.
- A BUG I INTRODUCED AND CAUGHT. The first cut added a SECOND `hotels:` key to
  CAT_EXCLUDE. A duplicate key silently overrides the first, which would have
  dropped the existing office / recycling / apartment_complex vetoes. Merged into
  the existing key instead, and asserted by call that all four still veto.
- HONEST LIMIT, WRITTEN DOWN: shopping:boutiques still admits Ross, Old Navy and
  Burlington, because Google types them `clothing_store` and nothing in the data
  separates an independent boutique from a national discount chain. The chip no
  longer lies — it returns clothing retail — but "Boutiques" implies independent.
  That needs a chain veto shaped like NATIONAL_QUICK_RX, as its own change.
- 383/383 guards green.

## v8.29.10 - Night out had six chips and zero contracts
- Owner, 2026-08-21, screenshot of Night out > CLUBS with "Keke's Breakfast Cafe"
  at #1 and "S.O.B. Burgers" at #2: "how is keke a fucking club".
- ROOT CAUSE, one line. placeAllowed resolves `SUB_ALLOW[cat:sub] || CAT_ALLOW[cat]`,
  and there was not a single `nightlife:*` key in SUB_ALLOW. So Bars, Clubs,
  Speakeasy, Karaoke, Sports Bars and Live Music ALL fell through to
  CAT_ALLOW.nightlife — picking "Clubs" filtered identically to picking "All".
  CAT_ALLOW.nightlife ends in `|restaurant|`, so every restaurant on the coast was
  an admissible nightclub and Keke's simply won on its 9.6. Measured: the old
  filter admitted 353 Sarasota-Manatee places, including four with "Breakfast" in
  the name.
- SIX CONTRACTS ADDED, grounded in types Google actually emits (counted live, not
  invented) and every token \b-anchored, because the bare substrings are a
  minefield: oyster_bar_restaurant/snack_bar/barbecue_restaurant contain "bar",
  sports_club (105 rows) is a GYM, public_bath contains "pub", discount_store
  contains "disco". `_` is a word character, so \bbar\b cannot match inside
  oyster_bar_restaurant.
- A NARROW CHIP MATCHES PRIMARY IDENTITY. Anchoring alone still admitted McCurdy's
  Comedy Theatre, SEAHORSE LIQUOR STORE and BLAZED CITY VAPES to Clubs, because
  Google hangs a secondary `night_club` tag on all three. NARROW_SUBS
  (clubs/bars/sports/karaoke/speakeasy) now match `primary_type` only. Live Music
  stays broad on purpose — a restaurant that hosts bands genuinely is one.
- RESULT, proven by call against the live pool: Keke's, S.O.B. Burgers, BLAZED
  CITY VAPES, SEAHORSE LIQUOR STORE, McCurdy's and Treasure Lanes are all now
  false for Clubs. Bars went 129 -> 62 (Outback Steakhouse and a stadium dropped).
  Clubs returns The Gator Club. Bradenton HAS two nightclubs; showing two is the
  honest answer and showing a breakfast cafe to fill a row was the bug.
- PREVENTION: scripts/check-sub-contracts.mjs. Every chip in lib/google.js either
  has a SUB_ALLOW contract or is declared category-wide WITH A REASON — silence is
  not an option, because silence is what shipped. It also pins the six nightlife
  contracts as a floor and forbids unanchored bare tokens. Declaring the rest
  surfaced 13 more chips with no contract (all of shopping, all of hotels, four of
  food) — now visible as written debt instead of invisible.
- 383/383 guards green.

## v8.29.9 - The events cache key was spending the SerpApi budget
- Owner upgraded SerpApi to Starter: 1,000 google_events searches per MONTH.
- The aggregation cache key was `ev1|lat.toFixed(2)|lng.toFixed(2)|radius|city|keyword`.
  Two decimals of latitude is ~1.1km, so two visitors a kilometre apart missed each
  other's cache entry and each triggered a fresh aggregation — including a fresh
  BILLABLE SerpApi search. Production has 2,051 devices. At 1.1km cells a
  1,000/month budget is days, not a month.
- AND NOTHING WOULD HAVE TOLD US. fromSerpEvents is fail-soft by design: over quota
  it returns `{ events: [] }`, not an error. The symptom is events quietly thinning
  out — the same silence that made this worth finding before the money was spent
  rather than after.
- One decimal is ~11km. The aggregation's own radius is 25 MILES, so every visitor
  inside one cell was always going to receive substantially the same event set; the
  finer key bought nothing and billed for it. ~100x fewer distinct keys.
- Same bug shape as v8.29.8's city-unlock metro fallback, a different meter. Both
  were coordinate-precision keys quietly multiplying paid upstream calls.
- 382/382 guards green.

## v8.29.8 - The apostrophe, and the city that was a dozen cities
- GUIDE CARDS: THE APOSTROPHE (owner, twice: "another blog that does not have the
  place cards", with Gecko's Grill & Pub rendering as a bare "Open in Wayfind").
  Google writes venue names with a CURLY apostrophe; our editors type a STRAIGHT
  one. The inventory holds 107 names with U+2019 and 638 with U+0027, and
  `ilike '%Gecko's Grill%'` cannot match "Gecko's Grill & Pub" (curly). Measured
  against production: the straight-quote pattern returns 0 rows, the fixed one
  returns 6 — for a restaurant with 3,078 reviews that six guides could name and
  none could resolve. Yoder's went 3 -> 5.
  The stem now maps every apostrophe variant to `_`, LIKE's single-character
  wildcard, so one pattern matches both forms with no extra round trip. It widens
  the net by exactly one character; the >=15-review floor and the 80-mile geo gate
  are untouched and are what keep that safe.
- CITY FRAGMENTATION. app/api/city/unlock's nameless fallback was
  `city-<lat.toFixed(2)>-<lng.toFixed(2)>`. Two decimals is ~1.1km, so every
  unnamed location a kilometre apart minted its own metro AND paid for its own
  six-query Google crawl of the same city. Production already held three:
  city-47.61--122.33 (Seattle), city-39.74--104.99 (Denver), and
  city-37.75--97.82 — the well-known IP-geolocation fallback coordinate for
  "somewhere in the United States", against which 87 places had been crawled for
  a phantom location in Kansas nobody lives in.
  Now one decimal (~11km, a metro-sized cell), and before minting anything the
  route adopts a metro we ALREADY hold within ~24mi. A city covered under its real
  name can no longer be re-crawled under a coordinate.
  The three existing coordinate metros are deliberately NOT renamed: the slug is a
  runtime lookup key, so renaming the rows would orphan them. Code fix only.
- TASTE: A CHANGE MADE AND REVERTED, ON PURPOSE. The open signal (weight 0.5 since
  the taste model shipped) reaches recordTaste but stops at
  `if (user || action !== "open")`, and production holds three users with likes
  against 2,051 devices — so 1,211 detail opens from 206 devices are learned from
  by almost nobody. Widening that gate to already-consented visitors was written,
  and test-taste.mjs rejected it: "explicit reactions learn on-device before
  sign-in; passive opens remain anonymous-neutral" is a documented privacy
  commitment, not an oversight. Reverted. Whether to trade it is the owner's call.
- 382/382 guards green.

## v8.29.7 - A third-party crash is not a Wayfind error
- Owner, 2026-08-20, forwarding a Sentry alert (WAYFIND-9): "InvalidNodeTypeError:
  Failed to execute 'selectNode' on 'Range': the given Node has no parent",
  environment production, level error.
- NOT OUR CODE. Every frame in that stack is
  app:///_next-live/feedback/913.<hash>.js — Vercel's comment/feedback widget,
  injected for signed-in Vercel team members. The throw is inside its own
  text-selection handling and there is no Wayfind frame in the trace at all.
- It still filed as a production error at level=error, which is worse than useless:
  a third-party crash sitting at the top of the inbox is how a real one gets
  scrolled past. DENY_URLS now covers /_next-live// and /vercel.live/.
- DENIED BY URL, NEVER BY MESSAGE. Adding "InvalidNodeTypeError" to IGNORE_ERRORS
  would also silence the same error thrown by our own code. test-sentry-lazy.mjs
  asserts both halves: the toolbar's frames are filtered, an app:///_next/static
  chunk of ours is NOT, and that string stays out of IGNORE_ERRORS.
- 382/382 guards green.

## v8.29.6 - Two fixes for one bug, merged so neither undoes the other
- main's PR #888 ("Keep rail Like/Dislike on the rail", lib/railReaction.js) and this
  branch's v8.29-v8.29.5 were written in parallel against the same tap. They chose
  differently, and each one's guard failed the other's code.
- #888 DELETES the <a href="/p/{id}?action=like"> outright and routes every reaction
  through one click contract that cannot navigate. v8.29 KEPT the anchor as no-JS
  progressive enhancement and made it unreachable after hydration, and gave the card
  a working fallback handler so an unwired surface still registers a real like.
- MERGED, NOT PICKED. #888's rule wins on the markup: the anchor is gone for like and
  dislike, and both controls are always <button>s calling stayOnRailReaction. This
  branch's rule wins on the handler: stayOnRailReaction receives `doLike`, which is
  the caller's handler when one was wired and lib/cardActions.js's shared store
  otherwise. #888 alone guaranteed the tap never leaves the rail while leaving every
  unwired card a live button over a no-op — stayOnRailReaction returns silently when
  the handler is missing. Together the tap neither navigates nor does nothing.
- THE MERGE ITSELF SHIPPED TWO BUGS THAT LOOK LIKE NOTHING IN A DIFF. <DaypartRail>
  ended up carrying onLike and onDislike TWICE, and the IconicPlaceCard render inside
  it carried liked/onLike twice; JSX silently takes the last, which is how a working
  handler gets replaced without a line that looks wrong. tsc caught the first
  (TS17001); the second was found by reading. Both deduped, and the rail now reads
  whichever shape the parent supplies — #888's `liked`/`disliked` maps or this
  branch's isLiked/isDisliked predicates.
- RailCard gains a WRITTEN opt-out (actionsReadOnly) instead of hiding its action row
  whenever nothing was wired. The first version was too clever: it also hid the
  control on a card that simply had not hydrated, which is the state
  test-rail-like-stays probes. The Viator tour rail — a product, not a place — says
  so in writing; every other card renders its thumbs, disabled while they have no
  hands.
- Two of #888's assertions were RE-POINTED, not relaxed: they pinned
  stayOnRailReaction(e, onLike, place) — the raw prop, which is null on exactly the
  surfaces the bug lived on. They now pin the resolved handler AND that it resolves
  from the prop with a hydrated fallback, so both halves of the contract are asserted.
- 382/382 guards green.

## v8.29.5 - The next step names the place, and a hero stops holding a gap open
- Owner, 2026-08-20: "these next steps are really not very clear we need to make it
  clear for the user and make sure that we have deep links for those and we are
  going to get paid" - on a guide CTA reading "Get the deal" with, directly beneath
  it, "4.4 - 573 reviews - The Ringling Grillroom".
- THE PAGE KNEW THE PLACE AND THE BUTTON DID NOT. Every rung of lib/guideCta.js
  returns a bare verb, while `place` has been on the returned object all along.
  namedStepLabel() spends it: "Get the deal at The Ringling Grillroom",
  "Book tickets - Marie Selby Botanical Gardens", "Check rates - The Ritz-Carlton,
  Sarasota", "Directions to Siesta Key". A registry CTA that already names its
  venue ("Save $10 at Yoder's") is left alone.
- LENGTH IS A CONSTRAINT, NOT A PREFERENCE: the button is one centred line in an
  18px-padded card at 390px. Names trim at 30 characters on a word boundary, and a
  composed label over 44 falls back to the bare verb rather than wrapping. The
  hotel verb shortens to "Check rates" so the hotel's NAME survives - the name is
  the information. No href, rel, provider or event changes: the deep links and
  their tracking are exactly as the rungs built them.
- THE /worth-the-drive HERO (owner: "there is nothing there"). The panel drew a
  headline, a deck, a rule, then a hand-sized void, then Share. Two empty slots
  made it. IntentPageClient passed trustLines={[]}, which BLANKED the shield line
  the hero reserves room for - RankedExperiencePage already ships the right default
  copy, so the override was deleting content rather than choosing it. The other
  half is the quick-answer grid, which intent pages have no server data for; the
  hero now tightens from 620px to 462px when that block is genuinely absent
  instead of holding the gap open for something that is never coming.
- 378/378 guards green.

## v8.29.4 - Every bookable card states what is true about it
- Owner, 2026-08-20, on the Bookable-highlights rail: "these places still don't have
  the wayfind score."
- THE ROW WAS SUPPRESSED, NOT JUST EMPTY. The metadata line rendered only when a
  card had a price, a duration OR a score. An Undercover Tourist row carries none
  of the three, so LEGOLAND and Busch Gardens drew a title and then nothing at all,
  next to Viator cards reading "9.3 - from $90 - 2h". The two biggest attractions in
  the state looked less trustworthy than a kayak tour.
- Both venues ARE in wf_inventory with real numbers (LEGOLAND Florida Resort
  4.5/19,000; Busch Gardens Tampa Bay 4.4/98,062). The deal rows simply never
  looked them up. serveDeals() now resolves each deal's `maps_to` against
  wf_inventory and stamps the venue's own rating/reviews onto the row, so a partner
  card shows the SAME Wayfind chip every place card on the site shows.
- THE MATCH IS DELIBERATELY CONSERVATIVE. ilike on the stem returns near-misses:
  "legoland florida" also surfaces LEGOLAND Discovery Center Arizona, and "busch
  gardens tampa bay" also surfaces its Howl-O-Scream event and a Red Roof Inn named
  after it. A row is accepted only when the venue name contains EVERY word of the
  stem; an exact name match wins outright, otherwise the most-reviewed survivor
  does, and the >=15-review floor still applies. No confirmed venue -> no score, and
  the card says "Bookable" rather than borrowing a number that is not about it.
- One Supabase read per distinct maps_to per category, behind the route's existing
  300s s-maxage. No Google Places call is added.
- 378/378 guards green.

## v8.29.3 - The card and the sheet name the same product, and a guide's art is chosen by slug
- Owner, 2026-08-20, on a kayak tour whose CARD showed "TICKETS - Viator" and whose
  DETAIL SHEET showed Directions and nothing else: "where the fuck is the viator
  link ... i need this to be fixed globally".
- TWO RESOLVERS, ONE PLACE. The card reads lib/placePartnerPicks.js - the
  hand-verified exact-name registry, one venue to one product code. The sheet ran
  lib/detailCta.js's ladder, which resolves tickets through bookingTargets and
  Travelpayouts probes and knew nothing about that registry. Any place in the
  registry the probes missed advertised a purchase on the card and dropped it on
  the next screen. That is worse than no card: it spends the click and loses it.
- The registry is now rung 1.5 of the ladder, ahead of every probe, for every place
  type - it is the most specific thing we know about a venue. The sheet links THAT
  product (`exact: true`) instead of handing the place back to <BookingCTA>, which
  re-resolves from scratch and would throw the verified match away. Same
  commerceHref / mintClickId / emitCommerce shape, same rel="sponsored noopener"
  and the same aria/title disclosure as the card's chip.
- GUIDE HERO ART IS CHOSEN BY SLUG. guideHero() matched on KEYWORDS, so
  /dining|brunch|date/ handed one laid-table photograph to the brunch guide, the
  Orlando magical-dining guide and every date-night guide at once - which is why
  the owner asked six times for six different images. GUIDE_HERO_ART maps slug to
  art and is consulted first; the keyword branches remain the fallback. Art is
  self-hosted under /public/guides with its licence recorded in
  public/guides/CREDITS.md, never hotlinked.
- GUIDE PLACE CARDS: THE STEM SEARCH ONLY EVER TRIMMED FROM THE RIGHT. v8.14 added
  right-trimming because authors suffix regions; they also prefix articles and
  verbs. things-to-do-sarasota's pick is name "Ride the Legacy Trail" / appQuery
  "The Legacy Trail", the inventory row is "Legacy Trail" - so both stems missed and
  a place with 257 reviews and a photo rendered as a bare "Open in Wayfind" button.
  Every contiguous word window is tried now, longest and leftmost first, capped at
  8. The >=15-review floor and the 80-mile geo gate are untouched: they are what
  keeps a wider net from catching the wrong place.
- Eight guards walked .vercel/output as if it were source, so any checkout that had
  run a Vercel build failed check-editorial-template's "exactly one implementation"
  by counting the compiled copies. .vercel joins .next in every skip list.
- 378/378 guards green.

## v8.29.2 - A thumb that does nothing is worse than one that navigates
- Owner, 2026-08-20, after v8.29 shipped: "this button for the likes still not
  working under the exploding trends near you."
- A DIFFERENT FAILURE FROM v8.29, on a different card. IconicPlaceCard's bug was a
  LINK dressed as a button. RailCard's was a live <button> over a NO-OP:
  `onClick={... if (onLike) onLike(e)}` renders and presses perfectly when the
  caller passed no handler, and simply swallows the tap. DaypartRail renders
  <ExplodingNearby> - the trending drop - with isSaved and onSave and nothing
  else, so every thumb in it was dead.
- IT COULD NOT EVEN BE DETECTED. Four callers wrapped their own optional prop as
  `onLike={(e) => { if (onLike) onLike(e, place); }}`, which is ALWAYS a function.
  The card could not tell a wired caller from an unwired one. Those wrappers are
  now conditional - `onLike={onLike ? (e) => onLike(e, place) : undefined}` -
  because undefined is the honest value and it is what lets a fallback run.
- RailCard now carries the same hands IconicPlaceCard grew in v8.29: give it the
  `place` row and an unwired thumb still registers a real like through
  lib/cardActions. Where there is neither a handler nor a row - a Viator tour
  card - the action row does not render at all instead of drawing four buttons
  that do nothing.
- DaypartRail also wires the trending drop properly (isLiked / isDisliked /
  onLike / onDislike), so those cards use the home shell's own state like every
  other card in the drop.
- GUARD. check-card-actions.mjs gains three rules: RailCard must import the
  fallback and resolve doSave/doLike/doDislike; no card-action wrapper anywhere
  may swallow; and the action row must be gated on having a usable control. It
  also had a real bug of its own - it sliced each element at the first "/>",
  so a card whose `badge` prop contained `<TrendReason r={p} />` hid every prop
  after it. Four correctly-wired sites were invisible to it. Depth-counted now.
- 378/378 guards green.

## v8.29.1 - The ticket is a ticket, and the share chip stops borrowing its contrast from the artwork
- Owner, 2026-08-20: "i asked multiple times so change the typography and display
  the tickets from viator on the place cards we need to make it look premium and
  fancy not ghetto like this."
- THE TICKET. The one element on a place card that earns revenue shipped as a bare
  <a> with a single inline colour, sitting in a lane of designed chips - so the eye
  read it as leftover text. It is a ticket now, by TYPOGRAPHY rather than
  decoration: a stamped 9.5px/800 letterspaced "TICKETS" against the merchant at
  11px/700 in the reading colour, split by a perforated rule, on an amber glass
  chip with a lit top edge. The emoji is gone - a drawn glyph, because the one
  monetised control on the card should not be the one whose artwork the platform
  picks. Href, click-id mint, commerce event, aria/title disclosure and
  rel="sponsored noopener" are untouched; this is styling only.
- THE SHARE CHIP (owner: "the share button on the white background cannot be seen
  ... for a white background the share button has to stand out"). It was
  rgba(8,11,18,.52) with a .24 white hairline - fine over a dark photo, but the
  editorial art includes cream tiles, where that fill composites to about #838589
  and a white glyph on it is roughly 2.9:1, under the 4.5 it needs. It no longer
  depends on what is behind it: .86 fill, a brighter .38 white ring for dark art,
  and a 1px black outer ring so it still has an edge on cream. Same size, position,
  blur and hover.
- check-intent-partner-picks.mjs pinned the literal "TICKETS · {merchant} ↗" string;
  it now asserts the disclosure CONTRACT (visible label names the merchant, full
  aria/title disclosure, sponsored rel) instead of the punctuation.
- 378/378 guards green, build clean at 871/871.

## v8.29 - A like is a like, on every surface, and the shell always opens on a whole page
- Owner, 2026-08-20, three times and the last one plainly: "no matter where i go
  now everything i click the like button the same issue happens this is almost
  everywhere on the site and it needs to be fixed globally i am very annoyed" —
  with a screenshot of gowayfind.com/p/<id>?action=like showing a homepage
  containing a header, one promo card, and nothing else.
- ONE CHAIN, THREE SYMPTOMS. Tap Like on a card whose caller wired no handler ->
  IconicPlaceCard falls back to <a href="/p/<id>?action=like"> -> the browser
  NAVIGATES -> app/p/[id]/page.js renders the app shell -> that route never
  passed railMenu, so the shell drew no rails at all -> and because Home/Events/
  Coupons/Map are state INSIDE the shell rather than routes, tapping Home from
  there kept the URL at /p/<id> and the rails never came back. "The amazon rail
  cards are gone", "the main screen stuck with nothing on it" and "the like
  button opens the place card details" were the same bug seen from three angles.
- FIX 1 - THE CARD CARRIES ITS OWN HANDS (lib/cardActions.js). v8.28 fixed the
  one surface that had forgotten to wire a handler. That is a fix shaped like a
  list, and the list goes stale. The card no longer depends on its caller: one
  process-wide store, backed by the SAME four localStorage maps and the SAME
  Supabase likes/saved_places writes app/home.js's toggleLike owns (through
  lib/likeSignal.js), read by every card through useSyncExternalStore. A wired
  caller still wins; an unwired one now registers a real like in place.
  Supabase is import()ed lazily so no prerendered guide page pays for the auth
  client to render a button most readers never press.
- The <a> stays, and is now unreachable after hydration: it renders only while
  fb.hydrated is false, which is the server render and the hydrating render —
  exactly the window where JavaScript could not have handled the tap anyway.
  Server HTML and client hydration still agree byte for byte.
- GUIDE PAGES GET REAL LIKES. v8.28's cardActionsReadOnly existed because a
  prerendered guide had no likes pipeline. It has one now, so guides render Like
  and Dislike again instead of nothing.
- FIX 2 - EVERY DOOR OPENS ON A WHOLE PAGE (lib/homeShellData.js). /p/<id> now
  resolves the same railMenu + localEditGuides app/page.js does, through one
  shared function with a one-hour in-process memo matching app/page.js's
  revalidate. A share link lands on the real homepage with the detail over it,
  and closing the detail leaves a populated page instead of a void. Only a real
  result is memoised; a failed read is never cached.
- GUARDS. check-card-actions.mjs was rewritten from "every render site must wire
  every action" (a list) to four rules that cannot be satisfied by adding a
  surface to a list: the fallback exists and persists through likeSignal; every
  actionHref anchor is chosen by the RESOLVED handler, not the raw prop; nothing
  else in app/ or lib/ builds a ?action= href behind a control; and a card told
  what its state IS must be told how to CHANGE it. New check-shell-routes.mjs
  finds every route that imports the shell and fails the build if it renders it
  without railMenu.

## v8.28 - A place card's actions are wired or absent, never a link dressed as a button
- Owner, 2026-08-20: "when I click the like button in those place cards that are
  shown by the rails, it opens up the page instead of just registering the like."
- ROOT CAUSE. IconicPlaceCard renders each action two ways on purpose:
  `{onLike ? <button onClick=.../> : <a href={actionHref("like")}/>}`. The anchor
  is real progressive enhancement and it stays. But a caller that omits the
  handler gets a NAVIGATION wearing a button's clothes. Ten surfaces wired these
  correctly; DaypartRail — the newest, and now the homepage's main card surface —
  passed only onSave and did not even accept onLike/onDislike. So every Like in
  the rail drop was a jump to /p/<id>?action=like.
- THE GOD BUMP HAD A SECOND, SEPARATE CAUSE. The curator gold is driven by
  place._members.ownerPick, aggregated server-side (ownerId is server env only,
  by design). app/home.js applies that decoration to every pool it owns and it
  was never applied to the rail pool — so even a landed owner like could not
  mark a rail card. DaypartRail now takes the parent's OWN fetcher and decorator
  (memberSignalsFor / applyMemberSignal) rather than re-deriving either: one
  signal source, one aggregation, fetched per open drop, fail-soft.
- GUIDES OPT OUT IN WRITING. The guard found a second broken surface:
  GuidePlaceCard rendered the same dead links. toggleLike owns liked/disliked/
  likedItems, the Supabase upsert and refreshOwnerPick, and re-implementing it
  on a prerendered guide would fork the one mechanism. Those two controls now
  render NOTHING there via cardActionsReadOnly — the honest state. Save and
  Itinerary are untouched and still work.
- NEW GUARD scripts/check-card-actions.mjs. Keyed on the actionHref fallback
  itself, not on the shape of the ternary around it: the first cut matched
  `{onLike ? ... actionHref(` and went silently green the moment that ternary
  grew a branch — a guard describing punctuation instead of a rule. A MUST_COVER
  floor closes the other hole, where renaming the fallback shrank the checked set
  and still passed. Both failure modes are red-proven.
- test-first-screen was RIGHT to reject liked={liked}: a rail prop must be server
  data or a callable. Fixed by matching the existing isSaved/isOnTrip convention
  (isLiked/isDisliked predicates) rather than weakening the rule — the check still
  catches a real content prop.
- v8.27.2 rides along: the drop landing is a settlement, not a moment. Picks
  arrive from /api/rails AFTER the drop opens, so v8.26's single 620ms re-check
  fired before the page had grown. A ResizeObserver now re-lands on every height
  change until the picks are on screen, the reader touches the page, or 4s.
- VERIFIED ON A REAL-CREDENTIAL BUILD, headless at 390x844, geolocated to Parrish:
  scroller 0 -> 536 with 3 real cards and picks 37% down; 9 like controls in the
  drop, ALL <button>, zero href, zero ?action= anchors anywhere; tapping Like does
  not navigate and toggles is-liked on and off; 12 curator-signal calls; an owner
  like paints is-curator-pick with the "Wayfind curator's pick" award; a guide page
  renders 0 like controls and keeps its Save. 0 page errors.
- 377/377 guards green. Build clean, 871/871 static pages.

## v8.27 - The main page stops fighting the reader
- Owner, 2026-08-20: "the main page now feels jumpy and glitchy ... everything is
  jittery"; "when I am trying to scroll through the rail it keeps catching the
  edge of the screen on my mobile phone and going back to the previous page";
  "these pills are too long, also we need to add more experience pills that match
  the vibe."
- THE JITTER WAS A RE-RENDER STORM, and it is measured, not inferred.
  useScrollEnds runs on every `scroll` event of a rail under the reader's thumb.
  It handed setEnds a FRESH OBJECT each time, so the state identity always
  differed, React never bailed out, and dragging a rail re-rendered the whole of
  DaypartRail — tile track, open drop, every place card — at frame rate. Worse,
  `selPlaces` was rebuilt as a new array on each of those renders, and it is a
  dependency of both useEditorialHooks and the beach-conditions effect, so those
  re-entered their resolve and fetch-guard loops on every frame too.
  MEASURED in headless Chromium, 80 scroll events on the rail track:
  82 re-renders before, 3 after — a 96% reduction. The state is two booleans;
  it now returns the same object when they have not changed, and selPlaces is
  memoised on [selected, shown].
- THE BACK-SWIPE HAD THE SAME SHAPE AS THE v8.26 SCROLL BUG: a declaration on an
  element that cannot honour it. app/layout.js sets overscroll-behavior-x:none on
  <body>, but overscroll-behavior only applies to a SCROLL CONTAINER and neither
  <html> nor <body> is one here — both carry overflow-x:clip and the feed scrolls
  inside div.wf-scrollarea. So the property has never done anything, a rail that
  ran out of runway chained its leftover delta to the viewport, and iOS Safari
  claimed it as the interactive back gesture mid-swipe. Containment now sits
  where scrolling happens: on .wf-scrollarea, on all 21 inline horizontal
  scrollers, and on the 9 rail classes, as 'contain' so each rail keeps its own
  rubber-band and simply stops handing the gesture on.
- THE LEAD PILL was 39 characters ("One of the best nearby places to try it") and
  wrapped to two lines on a 390px phone. Now "Best nearby pick". The claim and
  its gates (LAUNCH_LEAD_MIN_REVIEWS / LAUNCH_LEAD_MIN_SCORE) are unchanged; it
  reads under a trend heading that already names the thing.
- SIX MORE EXPERIENCE PILLS, and none of them is a new claim: lib/tags.js has
  sanctioned livemusic / cocktails / wine / sports / breakfast / dog for their
  identities since v2.0, and IconicPlaceCard simply never produced them — which
  is why every bar in town wore the same three pills. Each is grounded exactly
  like the existing ones, on a Google type or an explicit word in the venue's own
  name, and the v2.0 identity gate still has the final say.
- NEW GUARD scripts/check-overscroll-containment.mjs, proven red and green:
  every horizontal scroller declares containment, and the shell's real scroller
  does too.
- GUARD REPAIRED, sixth time for this pattern: test-first-screen asserted
  /\}, \[selected\]\);\n  const selPlaces/ — it pinned an effect's dependency array
  to whatever text happened to follow it in the file, so adding a comment above
  the next statement failed a check about a dependency. It now scopes to the
  effect containing the centering arithmetic and reads ITS dependency list.
- 367/367 guards green.

## v8.26 - Clicking a rail card takes you to the picks (it never could before)
- Owner, 2026-08-20, for at least the fourth time: "when I click on any of the
  amazon rail cards the place cards expand but the view remains on the amazon
  rail cards ... if the user does not know about the place cards showing up at
  the bottom the user might think that nothing happened. I need that fixed, I
  asked you multiple times."
- ROOT CAUSE, and why three previous fixes all "shipped" without ever working:
  the homepage does not scroll the document. app/home.js renders the feed inside
  `<div className="wf-scrollarea" style={{flex:1,minHeight:0,overflowY:"auto"}}>`,
  so that div is the scrolling box. On this page `window.scrollY` is permanently
  0 and `window.scrollTo(...)` moves nothing. DaypartRail computed
  `window.scrollY + rect.top - 78` and handed it to `window.scrollTo` — measured
  live, that call resolves to `window.scrollTo(-78)` and the scroller does not
  move a pixel. The code read as correct, rendered fine, and was a no-op.
- THE FIX is scrollIntoView, not a different offset. scrollIntoView walks the
  ancestor chain and scrolls every scrollable box on it, so it is right whether
  the scroller is .wf-scrollarea today or the document tomorrow. The header
  offset moved to `scroll-margin-top` on .wf8-menusec in railMenuCss.js, beside
  the layout that causes it, instead of a magic 78 buried in arithmetic.
- Two rAFs before landing: the drop flips display:none -> block in the same
  commit and wf8MenuIn starts at translateY(-30px), so a same-frame landing aims
  at geometry that is one frame stale.
- AND IT VERIFIES ITSELF. A smooth scroll can be cancelled — by place-card
  images reflowing under it, by a competing programmatic scroll, by a thumb — and
  a cancelled scroll used to fail silently, which is the whole bug. 620ms after
  the landing (the 460ms drop animation plus a beat) the effect re-checks that
  the picks are actually on screen and lands them plainly if they are not. A
  reader who scrolled themselves in the meantime is left alone: taking someone's
  scroll position away is the other half of this complaint.
- MEASURED, headless Chromium at 390x844, geolocated to Parrish: the scroller
  moves 140 -> 524px, the drop lands 42px inside the scrollport (12px with
  reduced motion, exactly the scroll-margin), the picks sit 32% down the screen,
  0 page errors. Negative control in the same session: the shipped arithmetic
  resolves to window.scrollTo(-78) and leaves both scrollTop values at 0.
- NEW GUARD scripts/check-shell-scroll.mjs, proven red and green. It enforces the
  RULE, not a snapshot: nothing under app/ may steer the viewport through
  window.scroll* beyond a dated, shrink-only debt list, and the rail drop must
  land with scrollIntoView after a frame, with its offset in CSS.
- THE DEBT THE GUARD EXPOSED: 12 further window.scroll* call sites in the shell
  (9 in app/home.js, 1 each in Experience.js, Itinerary.js, Surprise.js) are the
  same no-op. Every "jump back to the top" they implement has never fired.
  app/home.js:8575 is the one that does it correctly — it scrolls scrollRef AND
  the window. Capped and listed; not fixed in this release.

## v8.23 - The share button that was missing everywhere, and the deal registry 37 guides were never wired to
- Owner, on the rail cards: "add a share button to these amazon rail cards ... when
  it goes as a text message are we able to optimize the image to make it look like
  the actual card? then whoever clicks on will go on the page and see all of the
  items based on their current location?" Then, on a live guide: "why is it that
  none of these blog has a share button ... i want a share button on all of them."
  Then, on the same guide: "we definitely have an opportunity to add clipp coupons
  in an article like this."
- THE SHARE IMAGE IS AN EXCEPTION TO THE SHARE-CARD STANDARD, NARROWED RATHER THAN
  DELETED. docs/share-card-standard.md has banned photography since v7.26, after a
  "deleted" stock sunset photo turned out to be base64 inside lib/ogbg.js and after
  two routes built "SITE_URL + null" — a fetch that dies AFTER the 200 headers are
  streaming, yielding a zero-byte image the CDN then pins for a year. The rail
  posters are not stock: the owner drew them, their headline is baked into their own
  pixels, and a preview that redraws that headline in Archivo previews a DIFFERENT
  object than the one the sender tapped. So exactly one image is now permitted, from
  /cards-v8, resolved through lib/rails.js, and it reaches Satori as BYTES THE ROUTE
  ALREADY FETCHED AND SNIFFED (FF D8 FF) rather than a URL Satori resolves
  mid-render. That last clause is the entire safety argument, and it is asserted:
  check-rail-share proves the fetch is awaited before any response is constructed
  and that a miss falls back to the typographic card. Clause 8 of the standard now
  states the exception; check-share-card still bans an <img> everywhere else and
  permits exactly one, in one file, whose src is the model field.
- 1200x630 WITH THE POSTER WHOLE. The posters are 760x1350 and every platform except
  iMessage centre-crops a preview to about 1.91:1, which would cut the illustration
  in half. The type beside it never repeats the artwork (the v8.1 rule): the picture
  says what the collection is, and the one thing it cannot say — "Ranked from where
  you are." — is the headline. /r/<rail> is what makes that true, handing the reader
  to /?rail=<id> where the homepage's existing geolocation path re-ranks every card.
- THE TILE SPLIT, AND THE SILENT FAILURE IT ALMOST CAUSED. A <button> inside an <a>
  is a nested interactive, so .wf8-tile became the box and the crawlable link moved
  inside as .wf8-tlink. .wf8-tile keeps its reserved geometry, touch-action, snap
  point, data-id, .is-sel — and its offsetLeft, which the v8.22 centering effect does
  arithmetic on. Had the link become the flex item instead, offsetLeft would read 0
  and every selected card would centre itself on the track's left edge.
- THE HOVER AND THE BIGGER CARD NEEDED THE TRACK FIXED FIRST. .wf8-track is
  overflow-x:auto, which makes overflow-y compute to auto: anything that lifts or
  scales past the padding box is CLIPPED, and 2px of top padding could not hold even
  the 4px lift that was already there. Now 30/42, preserving the same 6px optical
  centre the nav buttons are tuned to. The chosen card grows by SCALE, never width —
  a width change reflows the track and moves every snap point under a scrolling thumb.
- THE GUIDES HAD NO SHARE CONTROL AT ALL. 39 pages, ~46% of external entries (AUDIT
  F2), every one a terminal page: a reader who wanted to send "23 Birthday Freebies
  in Bradenton" to the person whose birthday it is had to select the address bar.
  Two controls now, on every guide, unconditionally — the hero catches a reader who
  already knew, the end-of-article one catches the far larger group who only know
  after reading, and it sits after GuideConversion so the monetized CTA keeps first
  position. lib/shareOut.js is the behaviour for pages outside the app shell, which
  cannot reach app/home.js's shareLink(); check-guide-share pins the one thing the
  two copies must agree on — the native sheet is attempted BEFORE the clipboard,
  because on iOS a clipboard write consumes the tap's activation and the sheet is
  then refused (the v4.06 bug).
- THE CLIPP GAP WAS A WIRING GAP, NOT A MISSING FEATURE. app/guides/[slug]/page.js
  rendered deal cards from g.dealCards — a hand-typed array of registry ids. Two
  guides out of thirty-nine had one. So thirty-seven pages showed no local offers
  over a registry holding twenty-one live rows in the Bradenton market alone,
  including the Clipp half-price dining certificates for that exact city. An
  editorial step was standing where a resolver belonged. lib/guideDeals.js resolves
  a guide's own market and classified intent against the registry: 24 guides now
  resolve 65 cards with no hand-typed ids, hand-declared lists are returned verbatim
  and never reordered, an unmapped market (Key West) resolves NOTHING rather than the
  nearest city's offers, one card per merchant, and expired rows are dropped — most
  of the Bradenton Clipp certificates lapsed on 2026-08-17, so a stale week renders
  fewer cards rather than a dead one.
- ROOT-CAUSE FIX FOUND ON THE WAY: ctaFrom() sized the share-card CTA pill by a
  22-CHARACTER SLICE with no width awareness. "Show me what's worth it" is 23
  characters, so the drive rail's pill rendered "SHOW ME WHAT'S WORTH I" — a word cut
  mid-letter, past a green build. That is the same mistake lib/shareCard.js's own
  header rails against, never applied to the pill. fitCta() now measures against the
  real Archivo advances and drops whole words, never an ellipsis (the Latin subset
  already gave us one tofu box, for U+2605), and check-share-card asserts that no
  first-party CTA is trimmed at all.
- AND ONE THE NEW GUARD FOUND: railPosterUrl() checked its directory prefix BEFORE
  URL normalisation, so "/cards-v8/../../etc/passwd" passed the test and then
  resolved outside it. Not reachable — every basename comes from RAILS, in this repo
  — but "the input is trusted" is a property of today's callers, not of the function.
  It now re-checks the resolved pathname.
- Guards: check-rail-share (786 assertions), check-guide-share (30), and
  check-guide-deal-cards extended to the auto-resolved set (617). 362/362 green.

## v6.66 - The perfect-score flame reaches the surfaces that print a bare number
- Owner, on seeing the 10.0 chip on a tour card: "i like this, can you find more
  places to put this in the website?"
- WHY MOST SURFACES ALREADY HAD IT. v6.63 put the flame inside the two shared
  score components — PlaceScoreChip and WayfindScoreBadge — so the home feed,
  every ranked list, the intent pages, ThingsToDoList, the detail sheet and the
  place cards all inherited it the moment it shipped. That is the whole return
  on those components existing.
- WHAT DID NOT INHERIT IT, and now does: two surfaces that print the score as a
  bare number rather than through either component — the /best-beaches/[metro]
  beach cards and the TourStrip tour cards.
- AUDITED AND DELIBERATELY LEFT ALONE: lib/beaches.js's beachWhy() renders the
  score inside a SENTENCE ("10.0/10 — the strongest rating-to-depth ratio…"),
  where a flame reads as decoration rather than as a mark on a number. The OG
  share-card route (app/api/og) prints "10.0 / 10" in a pill and is the highest-
  leverage place of all for this — a perfect score on a shared link — but it
  renders through Satori, which needs an emoji font registered or the glyph
  comes out as tofu on every share image. Worth doing, needs the font work
  first, and is not worth risking a broken share card to rush.

## v6.65 - The discovery rail moves to the top and takes the mood row's styling
- POSITION (owner: "the menu did not go to the top like i asked you to"). v6.62
  moved the six-category icon row to the top, which answered an earlier
  clarifying question; the EIGHT-TILE discovery rail stayed at the bottom of the
  feed — rendering at character offset ~1736 of the page text while the category
  row sat at ~104. Asked twice for "the menu at the top", the honest reading is
  both, so the discovery rail now renders above the ranked list too.
- ONE RENDER SITE, not three. The rail used to render inside three mutually
  exclusive branches (events-loading, events-empty, events-present), which is
  precisely why it could only ever appear BELOW the events rail in every state.
  It is hoisted to a single unconditional site, so it renders exactly once, in
  the same place, whatever the events state.
- THE RANKED LIST IS UNCHANGED and still leads every CONTENT surface (events,
  hero rail, guides). What moved above it is navigation — two skimmable rows of
  controls — not another surface competing to be the answer. The v6.58
  measurement was about leading with taxonomy INSTEAD of results; results are
  still there, one flick down. check-home-answer-first.mjs's ordering assertion
  was inverted and extended rather than deleted, and now also pins the
  single-render-site rule.
- STYLE (owner: "i asked for image one menu to be combined with image 2 — i want
  it to be the same style as image 2"). Image 2 is BestNearby's mood row, so the
  discovery tiles now use that row's exact pill treatment: same #121A23 fill,
  same hairline border, same radius and weight, sized to their own label instead
  of a fixed 176px card. The icon chip added in v6.62 is GONE — that pass read
  "incorporate this rail with the mood rail" as "borrow its colour" and added a
  gradient chip behind each glyph, which was the wrong read: the mood pills carry
  no icon at all, and a chip is the same "button feel" the owner rejected on the
  category row the same day. The gradient stays reserved for SELECTED state,
  which is the one thing that must not become ambient — eight tiles wearing the
  active treatment would read as eight things switched on.

## v6.64 - 12 new creator spots from @manateelittlelocals and @parrishfloridahomes
- THE PROVENANCE, because it is unusual and load-bearing. The owner supplied
  ~106 TikTok and Instagram links. Both platforms refuse automated fetching
  (robots.txt ROBOTS_DISALLOWED), so the captions behind these entries were
  read through the owner's OWN logged-in browser, and every placeId below was
  then resolved by CALLING this app's own /api/places/search against the venue
  the caption names. Nothing is inferred from a URL: a shortcode like
  `DbtqB6zJ0RG` carries no venue, and a video pinned to the wrong business
  would hand that business an unearned +0.7 on its Wayfind Score.
- ADDED (12, all placeId-resolved, all PASS 1 exact-match): Gamble Creek Farms
  (Parrish), Mote Science Education Aquarium (Sarasota), The Bishop Museum of
  Science and Nature (Bradenton), Eleanors Coffee & Cakes (Palmetto), Heritage
  Harbour Park (Bradenton), Northeast Venice Park (Nokomis), Lakewood Ranch
  Library (Bradenton), ALEUR-Event Collective (Sarasota), JJ Fox's Treehouse
  (Bradenton), Capybara Cafe (St. Petersburg), Hogan's Place (Gibsonton),
  PopStroke (Sarasota). Three new CITY_COORDS centroids (Palmetto, Nokomis,
  Gibsonton) — sorting only, never displayed, per that table's own contract.
- DELIBERATELY NOT ADDED, and why, so the gaps are legible rather than silent:
  a product/restock post with no venue; Pass-a-Grille Beach (resolves to a
  NEIGHBORHOOD with no rating, so there is no Wayfind Score for the boost to
  attach to); "Frankie's, an Italian deli in Southwest Florida" (resolves to
  Riverview, which is Tampa — plausible is not verified); and Wildcore Club,
  Whitney's and SkyBeach Resort (no unambiguous Google match). Each needs one
  line from the owner naming the venue, then it lands.
- RIGHTS: both creators added to CREATOR_CONSENT on the owner's attestation
  ("i have agreement on all of them", 2026-08-08). The standing to-do in
  lib/creatorRights.js is now three sessions old and is restated at the new
  row: none of these attestations has an artefact behind it, and
  @manateelittlelocals alone carries eleven places on one sentence, which is
  the largest single-creator exposure in the file.
- ARCHETYPES: @manateelittlelocals assigned family_creator, non-provisional —
  every one of its spots is chosen through the same lens (does this work with
  young kids, and what does it cost), including the two day-trip entries.
  @parrishfloridahomes left provisional at one spot, with the note that a
  realtor's incentive to feature a place is not a guide's.
- The ~88 Instagram links are NOT in this release. They resolve to a different
  set of creators than expected — @mayitakeabite (Miami), @estefani.ruizruiz
  (Tampa/Orlando, Spanish-language) and @thefloridatribe — most of them
  outside the Manatee/Sarasota footprint, and many are multi-venue round-ups
  where one post names five restaurants. Both facts are product decisions
  rather than data-entry ones, so they are the owner's to make.

## v6.63 - THE GOVERNING LAW, enforced everywhere: shown == sorted
- THE BUG (owner screenshot, 2026-08-08): on a Parrish café list, American
  Honey Creamery rendered at rank 1 showing a chip of 9.3, and Ryan's Coffee
  House rendered at rank 2 showing 10.0. Both numbers were correct. The order
  was not. "i need that to be fixed globally on the entire website so that
  when a place is ranked higher it will always be displayed on the top not
  below."
- ROOT CAUSE: the app carried TWO numbers per place. A DISPLAY score (the
  governed Wayfind Score: base +0.7 creator video, −0.2 past 17 miles, +0.6
  trending) and a separate, richer RANK score (weather fit, daypart, open-now,
  per-mile drive decay, curated bonuses, personal affinity, commercial tier).
  lib/rankPlaces.js stated the split in its own header — "ORDER-ONLY. The
  Wayfind Score a reader SEES is never this number." That contract IS the bug:
  a reader compares the two numbers printed on two cards, so a list ordered by
  anything else is wrong on its face no matter how good the hidden model is.
  An audit found the same defect on roughly forty surfaces.
- THE FIX: a new lib/lawfulOrder.js establishes one rule — the governed score
  is the PRIMARY key everywhere, and every contextual term (weather, daypart,
  open-now, proximity, tier, affinity) survives ONLY as a tie-breaker between
  rows showing the SAME number. Filters are untouched: the outdoor weather
  gate still SUPPRESSES rows outright on a storm day, because removing a row
  is not reordering it. Ties are the common case rather than the edge case on
  a one-decimal scale, so context still decides a great deal of the order — it
  just can never contradict the number on screen. The sort key is literally
  the chip's own function (displayedWfScore / governed_score), so shown ==
  sorted is true by construction rather than by two implementations agreeing.
- SURFACES BROUGHT UNDER THE LAW: rankRows (every intent page — /best-of,
  /hidden-gems, /tonight, /worth-the-drive, /budget, /nearby, /seasonal,
  /family, /date-night — this is the page in the screenshot) and its client
  re-sort in IntentPageClient, which was independently re-breaking the order
  on every render; byTopRated (every "Top rated" sort in the app);
  rankByConditions and rankForNow (the shared weather/daypart rankers behind
  the hooks, curated tiles, cuisine and rainy-day sheets, the hero, and
  ThingsToDoList); byPlaceScore (the personalised home feed and the holiday,
  vibe and experience sheets); and the retrieval-layer pools in lib/google.js
  and lib/sources.js, which are the DEFAULT order of the browse feed and the
  home feed.
- RETIRED, BY NAME: the 1.3-points-per-mile drive decay (capped at 30 on a
  0–100 scale — more than four times the entire creator-video bonus, against a
  chip that admits 0.2) in both lib/google.js and lib/sources.js; the v4.24
  "near-first" reshuffle that pushed anything past 20 miles below everything
  closer regardless of score; and the banded per-mile decay in rankRows.
  Distance is now priced exactly once, visibly, at −0.2 past 17 miles.
- PERFECT SCORE FLAME (owner: "when something is a 10 make sure to add the
  fire emoji on it"): a governed 10.0 now renders 🔥 inside the score chip on
  both chip components. It sits welded to the number so it stays distinct from
  the trending 🔥, which renders as its own separate reason line beside the
  chip; the accessible name says which is which.
- GUARDS: check-score-law grew from 79 to 102 assertions. The gap that let
  this ship was that it EXECUTED rankRows but only ever tested the trending
  term — never creator-video, never distance, never monotonicity — so a guard
  checking one of three terms blessed the other two. It now runs the owner's
  own screenshot as a fixture, asserts rankRows stamps governed_score and
  emits a non-increasing list, and executes all four shared comparators
  against inversions that would previously have passed. Two older guards were
  updated rather than defeated, and both are stated in full at the site:
  test-top-rated's fixtures were on the /10 scale (harmless under a bare
  subtraction, wrong once the 0–100 governed terms apply) and its
  "distance never matters" premise predates the law that put a visible −0.2
  inside the number; test-intent-pages asserted that the banded family decay
  REORDERS, which on its own fixture is the exact inversion the owner
  photographed — a guard pinning a 9.2 above a 9.4.

## v6.62 - Category row moved to the top, button-fill reverted, ranked-list row jump fixed
- CATEGORY ROW BACK TO THE TOP (owner: "add this to the top of the page"):
  reverses v6.97's "categories move below the answer" call. The category row
  (Food/Night out/Activities/Family/Stays/Shopping) is now the first thing on
  the page again, same as before 2026-08-06. The ranked list (BestNearby)
  is UNCHANGED and still leads over the events rail, hero card and discovery
  grid — that ordering has real PostHog bounce-rate data behind it and the
  owner explicitly chose to keep it when asked. Only the category row's
  position relative to BestNearby/CreatorFinds changed. Updated
  scripts/check-home-answer-first.mjs's ordering assertion to match
  (iCats < iBestNearby < iFinds) rather than defeating or deleting it.
- CATEGORY TILE BUTTON-FILL REVERTED (owner: "remove the button feel because
  it does not look good"): the v6.60 resting-state background fill on each
  category tile is gone — back to the original transparent/flat tiles. The
  v6.90 halo + underline remain the only idle/active affordance.
- RANKED-LIST ROW JUMP FIXED (owner: "this area jumps... like there is
  something underneath and it has the old description"): BestNearby's Row
  "why" line starts as the generic engine reasonLine() (up to 2 lines) before
  /api/known-for resolves, then swaps to the shorter editorial hook (1 line,
  nowrap). Both states show real text, but the swap SHRANK the block's actual
  height, visibly resettling the row (and everything below it) once the
  fetch landed. Fixed with a fixed minHeight reserving 2 lines' worth of
  space in either state, so the swap is now a text change, not a layout
  change. Also bumped the why-line's font size 12.5px -> 13.5px per the same
  review ("the text bigger").
- DISCOVERY RAIL ICON CHIPS (owner: "incorporate [the discovery rail] with
  [the mood-pill rail], make it the best style for engagement"): each
  discovery-rail tile's icon now sits in a small rounded chip with a subtle
  warm gradient tint borrowed from BestNearby's "Right now" mood pill
  (linear-gradient(160deg,#FDA60A,#FB3502)), at low opacity as a tint rather
  than a solid fill — a full-strength fill on all 8 tiles would read as "all
  8 are selected," which is what that gradient means everywhere else it
  appears. Keeps the bordered-card rail identity while giving the icons some
  of that same color warmth.

## v6.61 - Desktop footer disclosure was hidden behind the floating bottom nav
- THE BUG: at desktop widths the "Wayfind may earn a commission..." footer
  disclosure sat partly behind the floating bottom nav. The 96px bottom
  padding reserved for it (app/home.js's scrollRef container) was sized for
  the mobile nav (flush to the screen edge, ~66px tall); the desktop nav is
  a floating pill offset 18px off the bottom AND taller (72px min-height
  items + 9px top/bottom padding on the bar itself, ~90px total), so 96px of
  clearance ran ~12-20px short. Found by scrolling the live site to the
  bottom at a 1440px viewport during the v6.60 desktop review.
- THE FIX: gave the scroll container a `wf-scrollarea` class and a
  desktop-only `padding-bottom` bump (126px) in css.js, rather than raising
  the flat mobile value — phones don't need the extra clearance and
  shouldn't get extra dead space at the bottom of the feed.

## v6.60 - Ranked-list text truncation fix, Ryan's Coffee video fix, discovery rail + button polish
- THE BUG (text): ranked-list "known for" lines were silently truncating mid-
  sentence for any place whose Google Places `name` uses a typographic
  apostrophe (U+2019, e.g. "Mio's Grill & Cafe") while its wf_editorial hook
  text was written with a plain ASCII apostrophe (U+0027) or vice versa.
  BestNearby.js's toHookLine() name-prefix strip only matched one glyph, so a
  mismatch meant the strip silently failed, the redundant "<Name> is a"
  prefix survived into the card text, and the 40-char cap then cut the line
  mid-word instead of at a clean boundary — reads as a broken card, not a
  business decision. Root-caused via live Supabase + /api/known-for + DOM
  codepoint inspection (not simulated locally with hand-typed straight
  apostrophes, which never reproduced it). Affects up to ~33% of hooks
  site-wide (224 of 668 sampled contain an apostrophe). Fixed: the
  name-prefix regex now matches either glyph.
- THE BUG (missing creator video): Ryan's Coffee House (Parrish, FL) has a
  real creator video in lib/creatorVideos.js but was relying on PASS 2's
  fragile name+city substring match, which only fires when the place happens
  to already be in the visitor's loaded Google Places pool. Verified the
  business via a live Google Places search (real, open, correctly typed) and
  added its real placeId, moving it onto the robust PASS 1 exact-match path
  — the same path its working sibling entry ("P J's Sandwich Shop") already
  uses.
- DISCOVERY GRID -> RAIL: the 8-tile discovery grid (Best of your area,
  Hidden gems, etc.) is now a horizontal scrollable rail instead of a
  2-column grid, matching HeroRail/CreatorFinds conventions. Position is
  UNCHANGED (still below the ranked list + creators row — see the v6.58
  measured-bounce-rate comment in app/home.js); only the shape moved. The
  old wide-desktop rule that stripped tile borders and drew list dividers is
  gone — tiles now keep their card look at every width.
- CATEGORY ROW BUTTON POLISH: the 6-category row gets a subtle resting-state
  fill (rgba(255,255,255,.035), 14px radius) so each tile reads as a
  tappable button instead of a bare icon floating on the page background.
  Still no border, so it does not reproduce the retired chip-bubble shape
  check-ux.mjs bans (`borderRadius: 22, border: \`1.5px solid...\``) — see
  the code comment at the CategoryMenu call site for the exact reasoning.

## v6.59 - Coupons: a real photo for market-level cards (Clipp city, CityPASS)
- THE GAP: lib/coupons.js's market-level rows (CLIPP_COUPONS — city-market
  Clipp cards, ~36 merchants behind one card — and CITYPASS_COUPONS) have no
  single venue to photograph, so they carry neither venuePhotoRef nor icon.
  app/components/screens/Coupons.js's CouponCard rendered NO identity tile at
  all for them — the 52px picture-or-icon slot every other card has was
  empty.
- THE FIX: a same-origin proxy chain reusing lib/stockPhoto.js (the same
  Pexels-backed pool the v6.57 landing-page fix uses) — app/api/market-photo
  (server-only, calls stockPhotoPool with a city+category query) ->
  app/api/stock-photo (SSRF-guarded byte proxy, images.pexels.com only). The
  browser never sees a raw Pexels URL or key. CouponCard fetches this only
  when a row has neither a venue photo nor an icon, caches per-query
  client-side, and fails soft to no tile on any error — exactly today's
  behavior when nothing is available.
- EXPLICITLY UNCHANGED: lib/coupons.js's `image` field and lib/dealSheet.js's
  dealArtwork() — a separate, already-guarded (check-clipp-deals.mjs),
  local-asset-only contract for the "poster band" system, which the live
  v6.90 Coupons redesign deliberately does not render (see that file's own
  comment: "the coupon wallet renders no images at all... the strongest
  possible paid/free parity"). This fix targets only the small identity tile
  that IS on screen today, not that system.
- Per-merchant cards (CLIPP_MERCHANT_COUPONS) are untouched and unaffected —
  they stay on the venue's own Google photo_ref or nothing, never a generic
  photo; scripts/check-market-photo.mjs asserts marketPhotoQuery never leaks
  onto a merchant row.

## v6.58 - Landing-page photo pool: fix the wrap-around repeat past card 10
- FOLLOW-UP to v6.57. Post-ship audit (live DOM check on /things-to-do/sarasota
  and /things-to-do/kihei) found the stock photo pool wrapping and repeating
  once a page went past its 10th card: lib/landing.js's rankedFor() renders up
  to 15 ranked cards plus a hero (16 image slots), but lib/stockPhoto.js's
  POOL_SIZE was 10 — cards #11-15 reused an earlier card's photo on the same
  page. A milder rerun of the exact bug v6.57 fixed.
- lib/stockPhoto.js: POOL_SIZE 10 -> 24 (covers the 16-slot max with headroom);
  cache-key prefix bumped wfstock1| -> wfstock2| so already-cached 10-item
  pools are treated as a miss and re-fetched immediately, instead of serving
  the undersized pool for up to the existing 21-day TTL.
- lib/landing.js: separately, the hero and card #1 both read pool index 0, so
  they showed the identical photo back-to-back at the top of every page. Hero
  now reads index -1 (the pool's last entry) instead.
- scripts/check-landing-photos.mjs: guard now also asserts POOL_SIZE >= 16 and
  the hero's -1 index, so both regress loudly instead of silently.

## v6.57 - Landing pages: every city, every card, the same four stock photos
- THE BUG (owner-reported on /things-to-do/sarasota; source-read confirmed
  site-wide): the SSR city landing pages (/things-to-do, /restaurants,
  /beaches, /nightlife x [city] — all ~20 towns in LANDING_CITIES) never
  fetch a Google Places photo (withPhotos is deliberately paid-route-only,
  a cost decision — see lib/landing.js). With photoRef always null on these
  routes, landingPhoto() fell back to ONE static image PER CATEGORY (4 files
  total), rendered for the hero AND every place card. A visitor on any city's
  page saw the same photo repeated 10-15 times down the list — and it's the
  identical file every other city's page for that category also shows.
- THE FIX: lib/stockPhoto.js — a free Pexels-backed photo pool, queried per
  city + state + category ("Sarasota, FL beach coastline"), cached 21 days in
  the shared server cache. lib/landing.js now cycles that pool by card index
  for both the hero and every place card, so a page's cards differ from each
  other AND from every other city's page. No PEXELS_API_KEY set, or a fetch
  failure -> unchanged fail-soft fallback to the original single static image
  (never a broken <img>, never a build failure).
- SETUP: set PEXELS_API_KEY in Vercel (free, no cost ceiling, from
  pexels.com/api) to turn this on in production. See .env.local.example.
- LOCKED: scripts/check-landing-photos.mjs (in guards.txt) fails the build if
  the dynamic photo pool is ever removed and the pages regress to one shared
  static image.

## v6.41 - The map bill: paid Google loads now track intent, not page views
- THE COST INCIDENT (owner-flagged; Google attributed charges to the Maps
  JavaScript API): the desktop sidebar mounted the REAL Google Map on every
  home visit — one billed Dynamic Maps load per visitor, map tab or not — and
  reverse geocoding paid a fresh call each visit for a city name that never
  changes.
- SIDEBAR MAP -> FREE PREVIEW: app/components/MapPreview.js draws the same
  panel with plain DOM — the 5/10/15/20-mile rings, the you-are-here dot, the
  same tap-a-pin -> place detail — from rows already loaded. Zero Google SDK,
  zero billed loads. "Full map" still opens the real Map screen, so Dynamic
  Maps spend now scales with people actually using the map.
- GEOCODING CACHED: reverseGeocode memoizes by ~1.1km coordinate cell in
  localStorage for 30 days; repeat visitors and same-session re-locates no
  longer bill.
- LOCKED: scripts/test-map-cost.mjs fails any build that re-mounts a billed
  map surface without user intent or drops the geocode cache.

## v6.40 - Card integrity: every card has a name AND a Wayfind Score, everywhere
- THE INCIDENT (owner-reported, July 16): cards rendered nameless on category
  "All" tabs and Score-less under Things to do / across menus. Three data paths
  each leaked rows that were not card-complete: the v6.38 inventory union
  (Google-shaped rows, fixed in v6.39), the Google-outage inventory fallback,
  and skeleton place-ID rows — any row without rating signals rendered a card
  with no Score, which makes users second-guess the whole ranking promise.
- THE FIX CLASS (global, three layers):
  1. SERVE GATE — rankInventory never emits a row without real rating signals;
     unenriched (promoted-but-not-enriched) rows stay server-side until
     enrichment writes their signals.
  2. RENDER CONTRACT — lib/score.js cardComplete now requires id + name +
     rating/review signals (a photo alone no longer qualifies). PlaceCard
     renders NOTHING for a non-conforming row; the home Food and Things-to-do
     top-10 rows are gated the same way.
  3. SCORE SELF-HEAL — PlaceCard and PlaceScoreChip compute a missing wfScore
     from rating signals with the same Bayesian formula the ranking uses, so a
     gate-passing card ALWAYS shows a real Score (never "Score pending", never
     a bare star).
- THE LESSON, ENCODED: scripts/test-card-gate.mjs locks all three layers in
  prebuild — a future data source that tries to ship a nameless or Score-less
  card fails the build, not the user's trust.

## v6.39 - Delivery is a first-class Food tab (real cards), the caps audit lands
- DELIVERY IN THE MAIN MENU (owner directive): Food gains a "Delivery" subfilter
  beside Quick bites — delivery spots now render as REAL Wayfind PlaceCards
  (Score badge, pills, Save/Like, blurbs) inside the site's browse system and
  its database, not a bespoke page. The Order In home tile opens this tab
  in-app; /order-in remains as the standalone URL. Every food detail sheet
  gains an "Order on Uber Eats" action that 302s into the restaurant's exact
  store page via /api/eats/go.
- CAPS AUDIT (owner directive — "expand the All search everywhere"): the audit
  found a constraint CHAIN throttling the inventory union: the search route
  clamped n to 20 (trimming the v6.38 inventory request), serveFromInventory
  sliced to 30, and the Stay Tonight fetch asked for only 20 owned hotels.
  Fixed end-to-end: the free inv=1 serve now allows up to 50 rows, the
  inventory slice cap is 50, the "All" union requests 40, and Stay Tonight
  pulls 40 owned hotels. Google per-query page stays 20 (API page max) — the
  owned-inventory union is the lever that widens results at zero spend.
- GLOBAL CARD GUARDRAIL (owner directive): a new cardComplete() gate in
  lib/score.js — PlaceCard's first act is to render NOTHING for any card that
  cannot say what it is (no name, or a name with zero substance: no rating, no
  reviews, no photo). Locked by scripts/test-card-gate.mjs in prebuild so no
  future data source can leak ghost cards like the Family/Activities "All" bug.

## v6.38 - "All" is a true superset everywhere, exact Uber Eats store pages, one card system
- STAYS "ALL" = 3 BUG (universal fix): the v6.15 cost optimization made every
  category's "All" fire only two Google queries, so "All" could show FEWER
  places than a single subfilter tap in small markets (Parrish: 3 hotels).
  Every "All" now ALSO unions the owned inventory — hotels from the owned
  hotel library, every other category straight from wf_inventory via the new
  free inv=1 serve — so "All" is a true superset of its subfilters at zero
  extra Google spend.
- ORDER IN v2 (owner directive: one mechanism everywhere): the page now uses
  lib/sources.searchPlaces — the app's real pipeline (Google+FSQ twin-merge,
  junk gate, quality floor, real wfScore) — and renders the app's card anatomy
  with PlaceScoreChip. A restaurant scores identically on Order In, Eat Well,
  and its detail sheet. Verified deals still float first within ranked order.
- EXACT UBER EATS STORE PAGES: "Order on Uber Eats" now routes through
  /api/eats/go (the /api/viator/go integrity pattern) — resolves the
  restaurant's actual store page server-side, caches it 30 days, 302s the
  user INSIDE the restaurant; any failure falls back to the tracked search,
  never worse than before.
- LOOSE FOOTER: app/layout.js main was minHeight:"100%" of an unsized parent —
  it collapsed to content height and the SEO footer floated mid-viewport.
  minHeight:"100vh" pins the footer below the first screen on every route.
- EDITORIAL, ENHANCED: lib/editorial.js regenerated with the owner's
  publish-ready Atlas cards — Known For / Food Move / Drink Move / Insider
  Move / Verified Story now render on the detail sheet when present (Asolo,
  Selby, Lido Beach, Agave Bandido, Anna Maria Oyster Bar, Art Ovation, 1592,
  Epiphany Cathedral, Barnes & Noble Sarasota).

## v6.37 - Order In (Uber Eats), the Wayfind take on every card, honest Tours/water tabs
- NEW "Order In" home tile replaces the retired Shop Local: a dedicated /order-in
  page of delivery-worthy restaurants near you, ranked by the Wayfind Score with
  verified deals floating first — plus per-place "Order on Uber Eats" deep links,
  an Uber Eats app-download block for new users, and the honest pitch for why you
  pick the restaurant here (merit) and let the delivery app do the driving.
  Affiliate ships dark-but-functional: plain deep links today; set
  NEXT_PUBLIC_UBEREATS_TEMPLATE ({url} placeholder) when the application clears
  and every click earns with no code change. Same contract for VRBO:
  NEXT_PUBLIC_VRBO_TEMPLATE lights up the new "Vacation rentals on VRBO" link on
  lodging detail sheets.
- THE WAYFIND TAKE: 288 owner-written editorial reviews (Vibe Check / Why Go /
  Best Move — Central Florida, Sarasota, Tampa, St. Pete, Clearwater, Naples) now
  render on the place detail sheet. The ~160 KB data module is SERVER-ONLY behind
  /api/editorial (lib/editorial.js is generated; the sheet fetches one tiny JSON
  per place), so the client bundle gains zero bytes. scripts/test-editorial.mjs
  (1,200+ assertions) guards data integrity + name resolution.
- TOURS BUG (the "Florida Railroad" leak): the attractions:tours contract began
  /\btour|…/ which matches "tourist_attraction" — the type on nearly EVERY
  attraction — so the Tours tab admitted railroad museums and worse. The contract
  now requires real operator signals (tour_agency, boat_tour, "Boat Tours",
  trolley, sightseeing, jet ski…), and the Tours/On-the-water queries ask Google
  for guided tours, jet skis, paddleboards and sunset cruises instead of
  "sightseeing" and "marinas". scripts/test-subfilters.mjs locks the regression.

## v6.36 - Cache refresh-ahead: every card stays hot, no user ever hits day 31
- The 30-day cache cliff is gone. A fresh entry becomes "due" at a per-key JITTERED
  age of 20-27 days (deterministic hash — no clock, unit-tested); the search route
  serves the still-fresh copy INSTANTLY and fire-and-forgets a poke to a new
  /api/places/refresh worker that re-fetches Google and resets the 30-day clock.
- Self-healing + safe: the poke runs in its OWN serverless invocation (full exec
  time — Next 14.2 has no reliable post-response hook); a dropped poke is retried by
  the next request; worst case degrades to today's behavior, never worse. The worker
  only refreshes EXISTING cache entries (can't be weaponized to fetch arbitrary
  queries) and de-dupes (<=1 Google call per key per 12h) so there's no herd and no
  spend spike; the jitter spreads refreshes so there's no synchronized day-30 stampede.
- Read-side completion of "own the candidate set": with the inventory fallback, cards
  stay hot whether Google is slow, capped, or a cache entry is aging out.
- lib/serverCache: refreshAgeFor/refreshDue (pure, jittered) + cget surfaces {ageMs,due}.
  New scripts/test-cache-refresh.mjs (22 offline assertions).


## v6.34 - Hours honesty: "Open now" can no longer contradict an empty hours panel
- ROOT CAUSE (Escape Reality, July 2026): app/api/fsq/search captures Foursquare's
  fetch-time open_now boolean with NO structured hours behind it, and the shared cache
  serves that row for weeks. lib/businessStatus.js trusted any boolean snapshot as a
  "last resort", so the sheet asserted a green "Open now" while the hours panel said
  "Hours not listed for this place."
- THE RULE: a snapshot only asserts while DEMONSTRABLY FRESH — place.hoursAsOf stamped
  within SNAPSHOT_TRUST_MS (90 min). Unstamped or aged booleans degrade to the honest
  "unknown" -> "Hours unavailable", exactly like missing hours. fsq capture now stamps
  hoursAsOf, so fresh results keep their honest pill.
- lib/sources.js twin-merge: hours evidence travels TOGETHER (oh + utcOffset + the
  hoursAsOf stamp with the boolean), never a bare openNow onto a hourless twin.
- Detail sheet: "Hours from Google." attribution renders only under real hours lines,
  no longer beneath "Hours not listed".
- PlaceCard: the Wayfind Score badge moved IN-FLOW into the title row (flex) — the
  old absolute overlay cleared titles with an 88px magic pad ~17px narrower than
  the badge itself, so long names and wrapped meta chips rendered under it ("the
  score sits on top of letters"). In-flow, overlap is impossible by construction.
- GLOBAL: sources._rank normalizes every merged row's openNow through isOpenNow
  (stale/unverifiable -> null) and the dayFit open-now nudge decides via isOpenNow —
  every direct p.openNow reader (filters, sorts, hero logic, map marker colors, LLM
  payloads) inherits the freshness rule; photo-twin merges and the Maps-JS place
  mapper now carry/stamp hoursAsOf so fresh signals stay usable.
- Food > Cafés (owner ask): new sub next to Breakfast — EXCLUSIVELY cafés. The
  food:cafes SUB_ALLOW contract admits coffee-forward identities only (café/
  coffee_shop/espresso/roastery/tea room); breakfast diners and plain
  restaurants fail even when the query returns them. Gate assertions in
  check-meals lock the promise.
- Zero-score honesty: an unrated place never renders a red "0.0/10" badge —
  isValidScore rejects 0 (the Bayesian floor is ~3.5, so 0 only ever means
  unrated) and sources no longer manufacture a 0 for rating-less rows.
- Detail sheet keeps the Deal pill's promise: the owner-curated coupon
  (lib/coupons) renders on the place page with ends-label, details, code and
  redeem link — Supabase offers still win the slot when present.
- Desktop sidebar map (owner ask): follows the ACTIVE list (open sheet,
  in-place category browse, else home feed), frames the ~20mi radius with the
  main Map's expanding distance rings, and pins only already-loaded
  cache-served rows — zero extra Google calls.
- Things-to-do > Beaches (owner ask): dedicated sub chip returns, with the
  beaches-only contract (attractions:beaches) — a marina is still not a beach.
- Tours integrity (the Hanoi-rail fix): city rails now declare mode=city with the
  market's VERIFIED Viator destination id (lib/destinations) + region — a product
  needs positive regional evidence (destination ref or region in the title) to
  appear. A Florida feed can never show Hanoi/Naxos/Antigua tours again; per-place
  attach keeps the v5.83 entity resolver unchanged.
- Events > Local tours (owner ask): affiliate inventory is a selectable category —
  the full bookable list owns the main area; the pinned rail hides to avoid doubles.
- Family browse gets the bookable-tours rail (owner ask), same source and gates.
- Gates: test-business-status section 8 rewritten to the freshness contract (43
  assertions, incl. the exact-boundary case); check-hours gains rules 7-9 locking the
  freshness gate, the fsq stamp, and the twin-merge bundle.

## v6.33 - "Book it" affiliate link on the place detail sheet (ships dark)
- Turns the v6.28 Travelpayouts engine into a real, enable-with-one-flag revenue surface.
  New app/components/BookItLink.js renders a labeled "Book it · <brand>" link in the detail
  sheet's booking area for bookable attractions/tours — the Travelpayouts complement to the
  Viator BookingCTA, which it never duplicates (viator/gyg are excluded).
- Ships DARK by four gates, all of which must pass to render: NEXT_PUBLIC_BOOK_IT="on"
  (owner master switch, off by default), a live Travelpayouts program (promo_id/campaign_id
  set), a bookable-place match, and a valid tracked deep link. In production today it renders
  nothing — there are no live program ids yet.
- Decision logic is the pure lib/monetize.js bookItTarget() (lib decides, component draws —
  same split as lib/score.js → the Wayfind Score badge); unit-tested by scripts/test-book-it.mjs
  (dark contract, right-provider-when-live, never wraps restaurants/lodging/free places, never
  duplicates Viator). Every rendered link carries the required "Partner — Wayfind may earn a
  commission" disclosure and rel="sponsored".
- Owner activation: paste a program's promo_id/campaign_id into lib/travelpayouts.js, set a
  payout method, then set NEXT_PUBLIC_BOOK_IT="on" in Vercel.

## v6.28 - Travelpayouts affiliate engine + national destination map (infra, ships dark)
- lib/travelpayouts.js: outbound deep-link engine for the Travelpayouts network (one
  account, marker 550160, fronts many travel brands). Every builder returns null until a
  program's tracking IDs are set, so nothing renders until it's real — same ships-dark
  discipline as lib/affiliates.js.
- lib/destinations.js: Wayfind market → affiliate destination map across Viator/Tiqets/Klook
  with verified destination ids (Orlando/Tampa/St-Pete + home markets, plus a national
  top-tourism set). Missing ids degrade to a tracked search URL, never a broken link;
  coordinate-snapping picks the nearest supported market.
- lib/monetize.js: bookability + best-expected-value picker + a BOUNDED (cap 8), SORT-ONLY
  ranking nudge. Hard integrity contract, now test-enforced: the boost is never added to the
  displayed Wayfind Score/badge; any monetization-influenced placement must carry the
  "Book it — Partner, Wayfind may earn a commission" label; a capped boost can never lift a
  lower-merit place past a clearly-better one. Free/non-bookable places get 0.
- Tests added to prebuild: test-travelpayouts.mjs, test-destinations.mjs (the latter now also
  asserts the cap ceiling + merit-dominance ordering — the contract was documented but untested).
- Nothing is wired into the UI yet (no component imports these). The destination-map surface
  and the sponsored-labeled nudge are a follow-up product decision; this ships only the
  reviewed, inert engine.

## v6.17 - Deals live everywhere + per-tab discovery share cards
- DEALS. lib/coupons.js loads its first 8 verified offers (Discover Sarasota Tours 20% code
  LOCAL thru 7/31, ZooTampa heroes summer, Ringling Free Mondays + Blue Star military, Mote
  military free, Marauders Thirsty Thursday, Agave Taco Tuesday, Sarasota Art Museum Free
  Second Sundays). Every dated deal has a scheduled deletion robot + weekly Monday audit
  (registry: project doc wayfind-deals-registry.md). Coupons gain optional `intents` (which
  moment tabs surface them) and `match` (place-name attach). Expired deals still auto-hide.
- Moment/experience pages get a deals strip (live, verified, soonest-ending first; taps into
  the Coupons tab), and place cards show a Deal pill when a curated coupon matches the place
  by name (same slot as Supabase offer pills; placeholder chip until the badge logo lands).
- ROOT CAUSE FIX: Supabase `offers` rows could NEVER render — offers.sql speaks
  offer_title/coupon_code/affiliate_url/expiration_date/city while both consumers in home.js
  read title/code/url/expires/area. One shared normalizer (normalizeOfferRow in lib/coupons.js)
  now feeds BOTH the place-card offer map and the Coupons tab merge. Dashboard-entered deals
  work without a deploy, as originally documented.
- SHARE CARDS. Each "right place, right moment" tab now shares with its own discovery card:
  lib/shareCards.js (datenight / nightout / eatnow / hiddengems / outdoors / familyfun) maps
  each tab to its artwork (public/cards/*.jpg) + eyebrow/title/desc/CTA copy. /api/og lays the
  LIVE copy over the art (nothing baked into images; gradient keeps the right side text-safe;
  any art failure falls back to the standard pin-and-road card). /l/[key] passes &card= and
  card copy; Experience share text uses the card share line. Counts in previews only ever come
  from the real list length (n param) - no invented claims.
- Assets: public/cards/ artwork (6 images, ~1.9:1). Config-only extensibility: new category =
  one row in shareCards.js + one image.

## v6.16 - One classifier: primaryType decides, and the junk stops being served
- ROOT CAUSE: there were TWO classifiers. lib/placeTaxonomy.js wrote every stored
  wf_inventory.category (via the seeder), while lib/placeCategory.js decided what the LIVE gate
  showed. They disagreed on 66 of 1,027 real rows. That divergence IS the "wrong list" bug class
  v6.15 set out to kill — v6.15 fixed the live path and left the stored data speaking the old
  vocabulary, which is what the Google-429 fallback serves.
- lib/placeCategory.js is now the ONE classifier. lib/placeTaxonomy.js is a thin adapter that
  keeps its API (classifyPlace -> {category, tags, via}) and its two load-bearing rules: the
  sub-filter TAG vocabulary, and `via` PROVENANCE (a category recovered from the NAME is flagged
  needs_review, never silently trusted).
- THE RULE: primaryType decides. Google's `types` array order is not meaning — v6.15 resolved by
  "first type with a strong identity", so EVEN Hotel Sarasota (types start wellness_center/spa/gym)
  classified as an Activity. primaryType is Google's own answer and it resolves each place
  correctly: Seasons 52 (has wine_bar) -> american_restaurant -> Food; The End Zone (has restaurant)
  -> sports_bar -> Nightlife; MarineMax (has marina) -> supplier -> excluded boat dealer;
  Venice Yacht Club (has storage) -> marina -> kept. primaryType is OPTIONAL: the live Google path
  never requests it, so live behaviour does not regress.
- THE GATE WAS ADMITTING THE JUNK. placeAllowed() early-returned true on a CAT_ALLOW type match
  BEFORE the service veto ran, and "home_goods_store" contains the substring "store" — so a
  general_contractor matched the Shopping allowlist. Measured against the live inventory: 44 of 48
  service-typed rows and 18 of 18 residential rows were ADMITTED. A PARKING LOT ("Park Store Go")
  was being served in Hotels; a car dealership in Things-To-Do. isExcluded() now runs first.
- A marina is not a beach. The old mapper sent Google's `marina` type straight to the beach
  category: 79 of the 100 stored "beach" rows were marinas, yacht clubs and a boat DEALERSHIP, and
  only 21 were beaches. Marinas are now Activities with an "On the water" chip (moved from beach).
- Owner decisions, encoded: grocery keeps its Food identity but lives in Shopping > Markets, never
  in "best places to eat" (Publix x20, Wawa x7); a campground is BOTH an outdoor experience and a
  real place to stay tonight (new secondary_categories column); junk is EXCLUDED, never deleted.
- Hotels was 35% junk (66 of 191): 50 rows carrying generic `lodging` only (scraped short-term
  rentals -- "BEAUTIFUL HOUSE NEAR BEACH w/ Private Heated Pool" appears twice, 39 of the 50 have
  ZERO reviews) plus 16 residences. Stay Tonight was renting them out.
- TESTED AGAINST REALITY, NOT ASSUMPTIONS (scripts/test-classify.mjs, 56 cases, pinned to REAL rows
  frozen from production in data/atlas/fixtures-real-types.json). Half are NEGATIVE CONTROLS, and
  they caught two rules that would have deleted real places: a name-based rental rule flagged
  Island Sun Inn & Suites; a secondary-type trade veto excluded Hudson's Furniture (994 reviews),
  DICK'S (291) and Casa Del Mar Beach Resort (465) -- Google tags big-box retailers
  `manufacturer`/`supplier` and condo-resorts `condominium_complex`. Hudson's type signature is
  INDISTINGUISHABLE from the contractor it was meant to catch; only primaryType separates them.
- RESULT: beach 100 -> 46 (beaches only). nightlife 18 -> 37 (bars recovered). hotels 191 -> 133
  + 40 campgrounds via secondary. 75 excluded (never deleted), 7 ambiguous rentals kept VISIBLE and
  flagged for a human.
- OWNER ACTIONS: (1) run supabase/inventory-repair.sql (adds excluded/exclusion_reason/
  secondary_categories + the wf_inventory_backup_2026_07_14 rollback snapshot); (2) then
  `node scripts/repair-inventory.mjs --apply` (dry-run by default; refuses to write without the
  backup; idempotent). (3) SEPARATE, not blocking: anchors=0 and Mote is ABSENT from the inventory
  entirely -- data/anchors.json already lists it, the anchor-resolution step just never ran.
- Audit: data/atlas/AUDIT.md. The 590 Atlas cards were extracted programmatically from the session
  transcript (scripts/atlas-extract.mjs) -- 590/590 Place IDs valid, all 590 join to wf_inventory,
  so they are a labelled SUBSET, not new places. Per-row, the card is likely wrong 70 times vs 25
  where it corroborates the classifier: a useful second opinion, not ground truth.

## v6.12 - Stay Tonight list-view audit fixes (sort, photos, styling, sheet scroll)
- Audit-driven fixes for the "Explore near you -> Stay Tonight -> Hotels & Stays" list. Four of
  the five audit items shipped; two scroll/lazy pieces are honestly deferred (see the note).
- P4 STYLING (app/home.js): the "Explore near you" eyebrow is now C.accent orange (was muted
  40% white) to match the other section labels ("Best move right now"), and the row icons are
  size 26 (was 20) to match the top category-nav icons.
- P3 SORT (app/home.js + HookDetail.js): "Stay Tonight" opened with presetSort "curated" — not
  one of the SortControl's three options — so the list rendered unsorted AND the pill mislabeled
  as "Closest first". Now any non-option preset is coerced to "rated", and "Top rated" sorts by
  pure star rating desc (tie-break reviews) instead of the old Bayesian-quality-minus-distance
  blend that stranded a 4.9 at position 9. The distance slider was already wired
  (RadiusSlider -> onMi -> hkMi -> the mileage filter); it re-filters once the list actually
  re-derives from the corrected sort.
- P2b IMAGES on Stay Tonight (lib/hotels.js + lib/ownedHotels.json): owned hotels were created
  with photo:null, so every card fell back to the pin. Enriched the 77 owned hotels that carry a
  Google place ID with the photo resource name ALREADY stored in wf_inventory (150/191 hotels
  have one), and toPlace now builds the photo URL from it (same construction as restToPlace) — no
  new Google SEARCH call, only the browser <img> fetches the photo. The remaining ~375 unrated
  owned hotels (no ref) keep the pin, but ranking puts the rated ones on top.
- P1 GHOST SCROLL — the reproduced Stay-Tonight SHEET (HookDetail.js) is collapsed to a SINGLE
  scroll: the sheet root scrolls as one unit (overflowY auto + overscroll-behavior:contain so it
  never chains to the shell behind) and the inner results list no longer has its own overflow:auto
  — so dragging the header/description now scrolls the whole sheet, not a nested region.
- DEFERRED, honestly (NOT shipped): (a) the GLOBAL app-shell single-document-scroll — the app has
  a Map screen that needs a fixed viewport (scrollRef uses overflowY:hidden for screen==="map"),
  so a blanket single-body-scroll would break the map; the inner-scroll shell is actually correct
  for a map+list app. Cleaning up the residual body-scroll (the SEO footer below the app) + a
  sticky category nav is a careful pass to do WITH device verification, not blind. (b) The
  category/Events lazy-load stall (native loading="lazy" not firing below the inner-scroll fold)
  is tied to that same architecture; kept lazy to avoid eager-loading billed Google hotel photos.
- Not verified on a real iPhone (CLI can't reproduce iOS scroll/lazy behavior); build + all 67
  guardrails pass. Owner to confirm on-device.

## v6.11 - Mobile experience fixes + version catch-up for the owned-hotels work
- The mobile PR (was staged as v6.08) rebased onto main and rolled to v6.11. Four fixes:
  - (1) iOS ZOOM ON INPUT FOCUS — a global `input,select,textarea{font-size:16px}` rule
    (app/layout.js) PLUS bumping all 10 inline field font-sizes that were below 16 (search bar,
    both list-name inputs, the four Auth fields, the Community-takes composer, both Itinerary
    fields). Pinch-zoom stays enabled (user-scalable=no is NOT re-added). Deterministic.
  - (2) BOTTOM NAV PINNED — the nav is now position:fixed to the viewport bottom, centered to
    the app column (an earlier body-lock attempt was REVERTED; it floated the nav to the middle).
    The scroll container reserves matching bottom padding. Needs an on-device check.
  - (3) BACK RESTORES SCROLL — capture the inner scroller's scrollTop on place-open (keyed by
    list identity), restore on close via double rAF + sessionStorage; next.config scrollRestoration.
  - (4) HOME MENU premium treatment — edges + type, killed card fill/shadow, 1px hairlines,
    uniform quiet icon, 17px titles, near-invisible chevron; the aspirational sublines removed
    (live-fact sublines deferred to real inventory). Also 100vh -> 100dvh site-wide; footer reads
    "Wayfind beta · vX.Y" (check-ux updated).
- VERSION CATCH-UP: the "Stay Tonight" owned-hotels work (lib/hotels.js, lib/ownedHotels.json,
  app/api/hotels, the app/layout.js body overflowX ghost-scroll fix, and the BookingCTA hover)
  was pushed straight to main labeled v6.11 but never bumped VERSION/BUILD_ID or added a changelog
  entry. This bump makes the version marker reflect what is live: Stay Tonight now serves Wayfind's
  own lodging-only list (residential/55+/mobile-home stripped), distance-ranked with a 45km metro
  coverage guard, enriched with ratings from wf_inventory + hand-written Wayfind copy, monetized
  via the existing Stay22 CTA — no live hotel API (Travelpayouts/Hotellook retired).

## v6.10 - Serve the OWNED inventory when Google 429s (fixes "1 hotel of 191")
- When the live Google search 429s (quota) or errors on a CATEGORY list, the app now serves
  the list from Wayfind's owned wf_inventory (the 1,027 places already seeded) instead of the
  thin/near-empty stale query cache. That is the direct fix for "Stay shows one hotel when we
  have 191": on a Google outage, Stays now serves ~20 quality-ranked real hotels from the table.
- lib/inventoryServe.js: invRowToPlace() maps a wf_inventory row into the Google Places (New)
  shape the client already renders (restToPlace/normalize), so an inventory-served place looks
  identical to a live result. rankInventory() filters to operational places within the search
  radius and ranks by quality + a light proximity nudge; the client re-ranks anyway. serverCache
  is lazy-loaded so the pure logic stays unit-testable.
- app/api/places/search: on a Google !ok/exception, if the request carries a `cat` (category)
  it serves the inventory FIRST (the complete owned set), then the stale cache, then errors.
  Free-text searches (no cat) are unaffected and fall through to the stale cache as before.
- lib/google.js: proxySearch()/_searchPlaces() now pass the categoryId through to the proxy as
  `cat`, so the server knows which inventory to serve. Category IDs already match wf_inventory's
  (food|nightlife|attractions|beach|hotels|shopping), so no mapping is needed.
- VERIFIED against the real wf_inventory: near Sarasota the fallback returns 20 hotels
  (Kompose 4.7/9249, Carlisle Inn 4.9, Ritz-Carlton, Lido Beach Resort...), attractions
  (Ringling, Bayfront, Marie Selby, Van Wezel), and beaches (Siesta, Coquina, Turtle). Ranking
  buries the low-review vacation-rental/mobile-home rows, so the served top-20 is clean.
- scripts/test-inventory-serve.mjs (23 assertions, wired into prebuild): row->Google-shape
  mapping, geo gate, closed-place drop, quality rank, n-cap.
- NOTE: this fires on a 429/error. Reading inventory ALWAYS (so quality lists never depend on
  a live text search even when Google is up) is the fuller strategy the owner will direct next.

## v6.09 - Cache place content for the ToS-max 30 days (Places cost fix)
- Direct response to the July Places bill. Google's ToS allows caching place CONTENT for up
  to 30 days (Place IDs indefinitely). The three Places caches were refreshing well before
  that, so every refresh was a paid Text Search Enterprise call. Bumped all three fresh TTLs
  to the 30-day maximum:
  - app/api/places/search/route.js: FRESH_TTL_MS 10d -> 30d (user searches)
  - lib/placeDetails.js: FRESH_MS 14d -> 30d (the /places detail pages)
  - lib/landing.js: the SEO landing-page cache 5d -> 30d
- The 30-day stale-serve age cap (STALE_MAX_MS) is unchanged — it was already the ToS ceiling.
  With fresh == cap, MORE rows are served from cache (including during a 429), so this both
  cuts cost and improves resilience. Trade-off: served content can be up to 30 days stale
  (hours/prices), which is the deliberate ToS-max choice.
- NOTE: the real cost exposure is separate — /api/places/search is a public, unauthenticated
  proxy to paid Google, so novel queries / scrapers bill regardless of TTL. The durable fix
  (per-IP throttle) and the owner actions (Places daily quota cap, key restriction) are tracked
  separately; this change reduces legitimate refresh spend.

## v6.07 - Own the candidate set, slice 2: the seeder (by-hand local script)
- The piece that finally makes Marie Selby and Mote ELIGIBLE: scripts/seed-places.mjs seeds
  Wayfind's own inventory (wf_inventory) by GEOGRAPHY + TYPE via Google searchNearby, instead
  of letting a live text search decide which places exist. Verified live (v6.06 probe) that the
  attractions net returns Selby, Ringling, the Jungle Gardens, Van Wezel — the very places text
  search dropped.
- By-hand local script, NOT a cron and NOT a Vercel route (owner's decision): a cron is a
  self-refilling wrong-data machine (Google still lists closed places as open), Vercel would
  time out on thousands of calls, and a public write endpoint is needless attack surface while
  the Google key is being locked down. Run it, read the output, decide.
- searchNearby (New) returns <=20 with NO pagination (confirmed by the probe), so the seeder
  TILES each metro into a grid of overlapping circles x six includedTypes discovery nets. The
  includedTypes group is ONLY a discovery net: every place is RE-CLASSIFIED by lib/placeTaxonomy
  into the category its own types say (a Walmart found under "food" -> shopping), never the group
  it was fetched under.
- Honors the owner's constraints exactly: idempotent (upsert by Google Place ID) and resumable
  (a checkpoint is written after every cell; --resume continues a crashed run without re-fetching);
  a category recovered from the NAME rather than a real type lands with needs_review=true and
  last_verified_at=null (it flags, it never silently decides); a non-operational businessStatus is
  NEVER committed, only surfaced; and the reconciliation failures, the review queue, and the
  closed-skipped list all print IN FULL, not as counts. Prints per-category coverage counts and a
  full add/update/unchanged DIFF, and writes nothing unless --commit is passed.
- NEW data/anchors.json: marquee places (Selby, Mote, Ringling, Siesta/Lido/Coquina beaches, ...)
  carry an EXPLICIT category the mapper never overrides — the only way Mote (Google-typed
  research_institute -> classifier null) and Siesta Beach (no beach type) land correctly. Owner-
  verifiable and extensible; flagged that Google can resolve an anchor to a closed listing.
- classifyPlace now returns `via` ("primaryType"|"types"|"name"|null) so the seeder can tell a
  type-decided row from a name-recovered one. wf_inventory gains needs_review + last_verified_at
  (idempotent ALTER in supabase/places-inventory.sql). New scripts/test-seed.mjs (23 assertions,
  wired into prebuild) covers re-classification, name-flagging, anchor override, the non-operational
  gate, dedup, diff, and grid; test-taxonomy grows to 48 with the `via` assertions.
- Foursquare discovery (reconciled to Google Place ID) is deferred to a follow-up — the per-category
  coverage counts from the first Google-only dry run will show whether it is even needed.

## v6.06 - searchNearby probe fix: drop nextPageToken, make the field mask configurable
- The v6.05 probe 400'd every call ("Request contains an invalid argument"), even for a valid
  types list — so the fault was the REQUEST, not the includedTypes. Cause: `nextPageToken` was
  in the field mask, but Nearby Search (New) does NOT paginate, so it is an invalid field. That
  incidentally answers the pagination question — there is none, so the seeder's grid tiling is
  mandatory.
- Fix: drop `nextPageToken` from the default mask; add a `fields` URL override so any further
  field-mask question is answerable without another redeploy; and return Google's FULL error
  object (not a truncated message) so the next issue names itself. This is the "verify the
  primitive before building on it" loop working exactly as intended — the bug surfaced in a
  10-line diagnostic instead of in a 400-line seeder handed to the owner.

## v6.05 - Own the candidate set, slice 1.5: searchNearby probe (verify before build)
- The seeder (slice 2) will be built on Google's `places:searchNearby` — a DIFFERENT endpoint
  from the `searchText` proxy the rest of the app uses (different body: locationRestriction not
  locationBias; plus rankPreference and includedTypes validity rules). Rather than wrap 400
  lines around an assumed request shape and discover it 400s on the owner's first run (the same
  "assume the API" mistake the taxonomy mapper nearly made), this ships a diagnostic to verify
  the primitive against reality first.
- NEW `/api/places/search?probe=nearby` (server-side, reuses the proven GOOGLE_MAPS_SERVER_KEY
  path, so no key is ever exposed). Confirms: the request body is accepted; `primaryType` comes
  back in the field mask (the mapper's primaryType path has never run in prod — this is its
  first real exercise); the includedTypes list is valid (an invalid Table-A type 400s the WHOLE
  call, silently zeroing a category, so the type list is validated here not on the owner's run);
  and whether searchNearby paginates (no nextPageToken => the grid tiling is mandatory).
- Flexible by URL — `?probe=nearby&types=museum,art_gallery,aquarium,...&lat=&lng=&radius=&rank=`
  — so any includedTypes list can be validated without a redeploy. Returns count, hasPrimaryType,
  hasNextPageToken, and a {name, primaryType, types} sample.
- No behavior change to the live search path; the probe is a GET-only branch gated on
  `probe=nearby`, like the existing `probe=1`/`debug=1` diagnostics.

## v6.04 - Own the candidate set, slice 1: inventory schema + taxonomy mapper
- Groundwork for the real fix to the root-cause bug: today every category list is built
  from a LIVE third-party text search on a hardcoded string ("top tourist attractions",
  "best hotels"), so Foursquare/Google TEXT RELEVANCE decides which places are even
  eligible. That is why Marie Selby (a paid botanical garden) and Mote are never candidates,
  why raising the radius does nothing (the cap is limit=30, not distance), and why "Stay"
  shows three hotels. This slice adds the schema + classifier; slices 2-4 add the seeder,
  the read path, and the anchor coverage test.
- NEW TABLE public.wf_inventory (supabase/places-inventory.sql, apply in Supabase): the OWNED
  candidate set, seeded by GEOGRAPHY + TYPE rather than search relevance. Distinct from the
  two existing tables (wf_places_cache = KV response cache; wf_place_ids = a SEARCH LOG shaped
  by traffic). Reconciliation key is the Google Place ID; RLS is service-role-write /
  anon-read, same posture as wf_place_ids.
- NEW lib/placeTaxonomy.js — classifyPlace(types, primaryType, name) -> { category, tags },
  deterministic and pure. Category is one of food|nightlife|attractions|beach|hotels|shopping.
  The load-bearing rule: bare `tourist_attraction` is a WEAK signal (famous diners and
  shopping circles carry it), so STRONG attraction types (museum/aquarium/botanical_garden/
  zoo/state_park/...) win BEFORE food/hotels/shopping, while tourist_attraction/park/garden/
  historical_landmark only decide a place nothing stronger claimed. That is what lands Selby,
  Ringling and Myakka in attractions without dragging in restaurants.
- Grounded in REAL Google output, not assumptions. Verified live: Mote returns
  `research_institute` (NO aquarium type) and Siesta Beach returns NO `beach` type at all — a
  mapper tested on guessed types would pass while the seeder still misclassified them. So the
  mapper adds a NAME safety net (recovers "Siesta Beach" -> beach) and, when even types+name
  fail (Mote), returns null on purpose — the honest signal that a marquee place must be an
  anchor with an explicit category (slice 4).
- NEW scripts/test-taxonomy.mjs (wired into prebuild): 44 assertions pinned to the REAL types,
  asserting every emitted tag is a genuine sub-filter id from SUBFILTERS (so the read path can
  match by equality), and covering the primaryType path, the name net, and the guard that a
  restaurant named "Beach Bistro" stays food.
- Non-breaking: nothing reads wf_inventory or classifyPlace yet, and catFromTypes is untouched
  (the /places pages keep their coarse category); the two converge when slice 3 reads inventory.

## v6.03 - Events timezone fix: no more "10 PM library events"
- The events list showed Manatee County Library programs at impossible hours — an ESL class
  and Trivia Night at 10 PM, "Mana-Tween: DIY Dreams" at 9 PM. Confirmed against the live feed.
- Root cause: the LibCal iCal feed stamps DTSTART in UTC (trailing Z, e.g. 20260713T220000Z).
  parseICSDate (lib/eventResolve.js) copied the raw UTC clock straight into the displayed
  `time`, so a 6 PM program (22:00Z) rendered as "22:00". Off by the UTC offset (4h in EDT,
  5h in EST) for every library event.
- Fix: when the stamp is UTC, derive BOTH the displayed date and time from the Gulf-Coast
  local (America/New_York) wall time of that instant — which also corrects the date when the
  instant crosses local midnight (00:30Z on the 14th is 8:30 PM on the 13th). DST-aware via
  Intl, so EDT and EST both resolve correctly. The sort/window key `dt` is unchanged (it was
  always the correct UTC instant). Floating (no-Z) and date-only stamps pass through untouched.
- Single-point fix: parseICSDate feeds both the list path (fromLibCal) and the by-id resolve
  path (resolveLibCal), so both are corrected at once. Verified: 22:00Z->18:00, midnight
  rollover, and a winter EST year-boundary case all resolve correctly; both event test suites
  still pass.

## v6.02 - Insider card kill-switch: stop fabricated "local intel" in prod
- A live-site investigation found the "Insider Intel" card stating things that are not
  true: it told users Marie Selby Botanical Gardens has "cruise-ship crowds." Selby is an
  inland botanical garden with no cruise traffic. This is not a one-off — it is fabrication
  BY CONSTRUCTION.
- lib/insiderServer.js generates the card from only the place's name, type, star rating,
  review COUNT, and price band. It is fed NO evidence source — no review text, no editorial
  summary, no curated fact. The prompt then instructs the model, when it does not
  independently know the place, to "write genuinely useful general-but-true guidance" from
  those five fields. With nothing real to ground on, "a sharp local friend" voice invents
  plausible-sounding local color (crowds, best times, what to order) that no one verified.
  That directly contradicts Wayfind's brand promise ("ranked honestly, no fabrication").
- Fix: the module is now OFF by default behind INSIDER_ENABLED (unset = off). getInsider()
  returns null on its FIRST line, BEFORE the cache read — so the fabrications already cached
  in wf_places_cache (30-day TTL) also stop being served, not just newly generated ones.
  The card simply does not render (the UI already fail-soft-hides it on null).
- Scope is deliberately narrow: only getInsider() is gated. claudeJson()/logLlmCall() (the
  shared helpers used by /api/moment/picks and /api/list/generate) are untouched, so the
  moment picks and List Engine are unaffected.
- NOTE for follow-up: already-rendered SSR/ISR landing pages have the old insider text baked
  into their static HTML until they revalidate. A redeploy (fresh ISR) clears them. And the
  stale rows still sit in wf_places_cache — harmless once unread, purge-able later.
- This is a stop-the-harm hotfix, NOT a rebuild. Re-enabling requires giving the card a real
  evidence source first (the same evidence-first pattern v6.01 gave /api/blurbs).

## v6.01 - Place descriptions, phase 1: evidence-first blurbs, no more metadata filler
- Fixes the "Keke's wins: closest quality breakfast spot, 4.8 from 3725 reviews, sunny Monday
  morning perfection" problem. The user can already SEE the rating and distance on the card;
  the description must say WHY the place is good, using facts they can't see. Two changes:
- (1) A hand-written Wayfind hook already exists for 75 places (lib/curated.js) — a real,
  substantive, no-metadata line ("Romantic waterfront seafood with bay views and
  special-occasion energy"). The list card now PREFERS that hook over the LLM blurb (which
  drifts to filler), falling back to the LLM line, then a clean local template. 75 places get
  a real description immediately, zero LLM cost, zero risk.
- (2) The LLM blurb generator (/api/blurbs) is rewritten EVIDENCE-FIRST: it is no longer fed
  rating, reviews, price, or distance at all (so it structurally cannot restate them), and the
  prompt explicitly bans restating or implying them ('closest', 'shortest drive', 'trusted
  by', star/review/mile counts), bans the time/weather + hype filler the OLD prompt actively
  encouraged ('perfect for your Monday', 'sunny morning', 'hidden gem'), and applies the SWAP
  TEST: a line that could sit under a different business of the same type is worthless. It now
  grounds each line in real evidence (curated funFact, then recurring review specifics restated
  in Wayfind's words, then editorialSummary) and REFUSES to write a line when it has no
  place-specific fact — the card then shows a clean template, not filler. Curated places (which
  already show their hook) are skipped in the generator so no tokens are wasted.
- This is phase 1 (the visible fix). Phase 2 = the "generate once, store in a place_descriptions
  table, read everywhere" architecture + an evidence-extraction pass + a grader, which also
  guarantees the home tile and detail page can never contradict each other and drops the
  render-time cost. Scoped separately because it needs a new table (owner SQL) + a generation job.

## v6.00 - Creator-video boost now reaches ALL feed rankings (not just browse/search)
- v5.99 applied VIDEO_BOOST at ONE ranking site (the browse/search viewBase). This wires the
  same boost into the other 6 feed-ranking sums so video places also rank up in the home feed,
  the Food/Things-to-do rails, holiday picks, and the vibe/experience sheets — everywhere a
  place is ranked, not just when browsing a category.
- Applied by the same rule as before: wherever `featuredBoost(x.name)` appears inside a ranking
  SUM, the sibling `+ (hasCreatorVideo(x) ? VIDEO_BOOST : 0)` now sits alongside it. Sites:
  the home-feed `_ps` (home.js:271), holiday `rankScore` (2868), both `boostBase` definitions
  (2928 + 6136), and the two experience `sortFit` comparators (4402, 4753). viewBase (5462,
  done in v5.99) and the `PlaceCard` badge (6677) are unchanged.
- The video boost now MIRRORS featuredBoost exactly, INCLUDING featuredBoost's pre-existing
  intentional double-count (it lives in `_ps` AND is re-added in the `boostBase` sums that use
  `_ps` as their base) — deliberately not "corrected," so video-boost behaves identically to
  the mechanism it sits beside rather than being a special case.
- Untouched on purpose: the `featured` menu FILTER (936) and the FeaturedTag component (147)
  are not ranking sums. VIDEO_BOOST (45) + hasCreatorVideo remain defined once (~home.js:830).
  The badge is still global on PlaceCard, so boosted still implies badged on every surface.
- Build green; VIDEO_BOOST left at 45 (clears the distance penalty, lifts video places near the
  top without always pinning #1 over a stellar non-video place — a one-const dial if we want
  video to dominate harder).

## v5.99 - Rank places with a creator video substantially higher (labeled, one surface, verified by order)
- A place with a REAL creator video now ranks near the top of the main ranked browse/search
  feed and shows a visible "🎬 Creator video" badge. VIDEO_BOOST (45) is a single named const
  (dial-back point); it clears the 30-pt max distance penalty so a featured place surfaces even
  from a distance. Displayed wfScore is UNCHANGED — the honest quality number stays; only the
  hidden sort moves.
- Labeled, never silent: the badge shows on the SAME predicate as the boost (hasCreatorVideo),
  so boosted <=> badged. The codebase promises "no paid placement, ranked on real reviews" — an
  unlabeled thumb-on-the-scale would break it; a labeled one is a feature the user can see.
- Only REAL videos boost: hasCreatorVideo reuses creatorVideosFor(), which (v5.98) excludes
  STAGED url:"" entries — so a place never gets a phantom boost for an invisible video.
- Scoped deliberately to ONE surface (the default rankByConditions "for you" browse/search feed,
  where featuredBoost already lives) to avoid the compounding bug: the app has THREE ranking
  layers (google.js _sortScore, home.js _ps, rankByConditions) and stacking the boost across
  layers built from different bases would double-count inconsistently. Extending to the
  home-landing tiles/hero is a clean follow-up (the badge is already global on PlaceCard, so
  there is never a boost-without-badge). Explicit sorts (Nearest / Top rated / Price) are left
  pure — the boost is only on the "for you" ranking.
- Verified by OBSERVED ORDER (not "the edit is in"): the real rankByConditions run shows a video
  place with the LOWEST quality score jump from last to #1 once boosted, and stays last without
  it. Build green (check-cards + check-copy pass the badge; check-version v5.99).

## v5.98 - Seed the creator-video feature with the July-2026 research (data only; ranking boost is a separate PR)
- Appends the researched creator videos to CURATED in lib/creatorVideos.js in the exact
  existing (Cindy/Spinning Coffee) shape — matched to VERIFIED venues by name+city, NEVER
  the aggregator slug (those are wrong: Juicy's/Sweet Krunch mis-mapped to a "jiggs-landing"
  fishing camp, the drag strip to "lecom-park" baseball). 28 entries total.
- RENDER-SAFETY is the load-bearing change: most researched entries are STAGED with
  url:"" + evidenceUrl + needsNativeUrl:true (a curator opens evidenceUrl, finds the
  creator's real post, fills url + confirms platform). New renderable() filter drops any
  video without a real, non-empty url from BOTH creatorVideosFor() and videosByKey(), so a
  staged entry (a) never renders a broken link-out to "" and (b) never counts as "has a
  video" for the upcoming ranking boost — an invisible-video boost would break the "no paid
  placement, ranked on real reviews" promise. A staged entry auto-renders + auto-boosts the
  moment its url is filled; no other code change needed.
- Renders NOW (real native urls, 5): Spinning Coffee (already there), Mai-Kai (already
  there), Marie Selby Botanical Gardens (@thefloridaqueenie_), Perspire Sauna Studio
  (@theerynlalonde), Aqua Tequila (@juliefranklinteam — flagged: PHOTO post + inferred
  match; confirm or stage). Captions are ALWAYS Wayfind's own words. Excluded: Caddy's
  (permanently closed), the unresolved @terranandcassie clip (no venue).
- Link-out only via the noindex detail sheet (no embed/re-host); creator credited by
  handle; no JSON-LD (v5.95 deferred VideoObject). Per-video address/category/note/warning
  fields are curator metadata (ignored by rendering).
- SPLIT from the ranking work by design: the VIDEO_BOOST + list-card "Featured creator
  video" marker touch the app-wide ranking (3 layers: google.js _sortScore, home.js _ps,
  Ranking.rankByConditions) and ship as their own PR so this data change stays zero-risk.

## v5.97 - Booking + affiliate integrity: Viator recall (a GENERAL rule) + Ticketmaster earns on the right links only
- **Viator "Book" CTA was silently dark** — the key works (upstream 200) but even flagship
  products returned 0 live offers. Diagnosed locally against the real scorer (no deploys):
  genuine matches whose Viator product title is a SHORTER form of a long place name were
  wrongly suppressed. "Mote Aquarium" for "Mote Marine Laboratory & Aquarium" matched 2 of
  4 distinctive tokens, so the old entity score `hits/total = 0.50` dragged confidence to
  0.675, under the 0.72 bar. Same for "Selby Gardens" ↔ "Marie Selby Botanical Gardens".
- **Fixed as a GENERAL SCORING RULE, not a per-place list.** The threshold (0.72) is left
  ALONE — it's load-bearing for precision (the B2 region gate leans on it). Instead the
  entity-match ALGORITHM changed: `em = hits / min(total, hits+1)` — a diminishing penalty
  for unmatched tokens. A FULL match still scores 1; ZERO matched distinctive tokens still
  scores 0 (so every false positive still suppresses); but matching k of many tokens now
  scores k/(k+1) (0.5, 0.67, 0.75, …) instead of k/total. This applies to EVERY place and
  EVERY product title, now and future — no place is named in the production code. Precision
  is still held globally by the entity FLOOR, specificity (fan-out), and the
  foreign-destination gate. All golden fixtures stay green; added recall fixtures (Mote,
  Selby) + a precision guard (a one-weak-token generic tour still suppresses).
- **Ticketmaster: the affiliate param now earns on the right links only.** `ticketOutUrl`
  appended TICKETMASTER_PARAM to ANY ticket URL — SeatGeek, Eventbrite, AXS, DICE included —
  which, once the param is set, would fail to attribute AND pollute a competitor's link with
  a foreign param. Now guarded to the Ticketmaster FAMILY (ticketmaster.*, livenation.*,
  ticketweb.* — the same TM/Impact program), a clean pass-through everywhere else. Verified
  against a spoofed `ticketmaster.com.evil.com` host too. (Still blank until you paste the
  Impact tracking value; this just makes it correct the moment you do.)

## v5.96 - Durable, indexable place pages: /places/[id] (the foundation)
- Until now a place had no durable, indexable URL — /p/[id] is a noindex share-redirect
  fed by query params, so a place "loses context" on reload and earns no search traffic.
  This adds server-rendered, indexable /places/[id] pages (+ a /places directory hub):
  name, category, rating/reviews, address, hours, an honest description, a map/directions
  link, and an "Open in Wayfind" deep link. The full interactive sheet stays one tap away.
- ALLOWLIST is the linchpin (anti-abuse + anti-thin-content): the page renders ONLY for a
  place_id already in wf_place_ids (the permanent index written by every successful
  server-proxy search). loadPlace() checks the index FIRST and calls notFound() (a real
  404) for any unknown id BEFORE any Google call — so a crawler enumerating Place-ID space
  costs one cheap Supabase read, never Google quota. generateStaticParams, the sitemap, and
  the /places hub all derive from the SAME listIndexed* source so they can't drift.
- NEW data path (there was no server-side "fetch place by id" before — places only came
  from text search): lib/placeIndex.js (reads wf_place_ids), lib/placeDetails.js (Google
  Place Details New by id, cache-first via the shared cache key "pd1|{id}", fresh 14d,
  ToS-capped stale 30d, stale-serve on 429), lib/placeData.js (JSX-free: allowlist gate +
  details/skeleton merge + metadata + content-gated indexability — unit-testable),
  lib/placePage.js (the JSX renderers).
- Honest indexability: a page is indexed ONLY when it carries real detail content
  (address or description); a skeleton-only page (Google down / cold cache) still renders
  for users but stays noindex, so we never mint thin/doorway pages. NULL category is
  tolerated everywhere. LocalBusiness + BreadcrumbList JSON-LD; canonical per page.
- /p/[id] is left ALONE (still the noindex share/OG-card surface — no redirect).
- HONEST framing: wf_place_ids currently holds ~225 places (a one-time seed fill, not yet
  organic demand), so the surface is real but its SEO payoff is latent on real search
  traffic — it grows automatically as people search. Env (Supabase + Google server key)
  only exists on Vercel, so generateStaticParams prerenders 0 pages locally and the full
  set on deploy; the pure logic (allowlist gate, merge, indexability, normalize) is
  unit-tested (18/18) and the allowlist "no Google call for unknown ids" firewall verified.

## v5.95 - Creator-video: DEFER VideoObject (compliance) + treat non-embeddable posts as plain social links
- Owner decision: do NOT self-host/re-host a creator's video frame just to force a
  durable thumbnailUrl for VideoObject rich results. Rationale: video indexing must not
  depend on a user click (our facade is tap-to-load), a valid VideoObject needs a real
  self-served representative thumbnail (an oEmbed thumbnail is a signed/expiring CDN URL
  = invalid when crawled; a Wayfind-branded card isn't the actual frame), re-hosting
  collides with "never re-host" + platform embed terms, and with one eligible video the
  SEO upside is ~zero. The clean route later is creator WRITTEN PERMISSION or a
  creator-SUPPLIED original — not scraping the platform's media.
- No VideoObject, og:video, or video-sitemap markup is emitted (confirmed). ItemList +
  BreadcrumbList + place schema stay.
- NEW lib/videoObjectGate.js (server-only): the eligibility CONTRACT + per-video
  provenance store (sourceUrl, creatorHandle, permissionStatus, permissionRecord,
  thumbnailRights, thumbnailUrl, thumbnailRefresh, renderedWithoutClick, verified,
  lastVerified). videoObjectEligible(key) returns false for every video today; a future
  2b emitter MUST gate on it. check-seo now enforces "no VideoObject/og:video in
  lib/trending.js" so it can't be re-added without deliberately wiring the gate.
- Facebook /share/r/ reels (Mai-Kai) are now a NORMAL external social link, not a
  video-styled facade tile — they carry no video id and no on-page player, so framing
  them as video would misrepresent them. VideoFacade now renders ONLY for embeddable
  platforms (TikTok/YouTube/Instagram, via the extracted lib/videoEmbed.js) and returns
  null otherwise; the trending card shows the plain external link instead.
- The TikTok (Spinning Coffee) card keeps its tap-to-load official player + an
  always-visible "Watch on TikTok ↗" fallback link (survives player failure / removed post).

## v5.94 - Creator-video engine, Phase 2a: indexable /trending/[city] pages (the SEO surface)
- The place sheet (Phase 1) is noindex, so it can't earn search traffic. This adds the
  real discoverability surface: NEW server-rendered, INDEXABLE /trending/[city] pages
  (plus a /trending index) that aggregate the video-tagged places in a city — Wayfind's
  own content + the creator's video + a followed backlink to that creator.
- Scoped deliberately as "2a": ItemList + BreadcrumbList JSON-LD (valid with data we
  already have), click-to-load video FACADES, followed creator backlinks, sitemap
  entries, CSP, and internal links. VideoObject schema is DEFERRED to Phase 2b — a
  valid VideoObject needs a durable thumbnailUrl + uploadDate, and a TikTok oEmbed
  thumbnail is a signed/expiring CDN URL that would be dead (= invalid, penalized
  schema) by the time Googlebot crawls. Ship the honest list now; add video schema
  when thumbnails are self-hosted.
- lib/trending.js (SERVER-ONLY, so the place blurbs never bloat the client bundle):
  the city registry + metadata (canonical per page) + the SSR renderer. Blurbs are
  ALWAYS Wayfind's own words; where we lack grounded facts (Spinning Coffee) we stay
  honest and lean on the creator feature rather than fabricate specifics.
- app/components/VideoFacade.js: a lightweight branded tile that loads ZERO third-party
  JS until tapped (Core Web Vitals safe), then swaps in the platform's official embed
  iframe by id (TikTok player / YouTube-nocookie / Instagram). Platforms with no
  embeddable-by-id URL (Facebook /share/r/ reels) degrade to a FOLLOWED link-out.
- Creator benefit (the backlink): every card carries a real FOLLOWED <a> to the
  creator's video — deliberately NO rel="noreferrer"/"nofollow" (rel="noopener" only,
  which doesn't mute the link). This is the durable, indexable creator win Phase 1
  couldn't give (the sheet being noindex).
- Wired: sitemap lists /trending + each city; next.config.js CSP frame-src gains the
  embed origins (CSP is Report-Only, so a missing origin fails SILENTLY today — the
  future enforce-flip depends on this list being right, so it's set now); check-seo
  registers the trending metadata delegators + asserts trending.js keeps its canonical.
- Seeded thin (2 cities, 1 place each): Bradenton (Spinning Coffee / TikTok) and Fort
  Lauderdale (Mai-Kai / Facebook). HONEST framing: the machine is built; the SEO payoff
  is latent until more seeds land. Phase 2b = VideoObject (self-hosted thumbnails +
  ID-derived uploadDate); the reshare loop + a Supabase-backed video store come later.

## v5.93 - Creator-video engine, Phase 1: a featured-creator hero on the place sheet (evolve, don't duplicate)
- First slice of the creator-video discoverability engine (full plan in
  CREATOR_VIDEO_SPEC.md). Turns real creator videos tagged to a place into UGC social
  proof AND a creator-referral surface, without duplicating what already exists.
- The place detail sheet ALREADY had an auto "Video reviews · Creators who covered
  this place on YouTube" strip (Detail.js, fed by /api/youtube). Rather than add a
  second competing card, this EVOLVES the surface into two tiers:
  * NEW curated HERO — a prominent, full-width, tappable card (colored per platform,
    play affordance, "Featured on {platform}", "Watch @creator's visit to {place}",
    "Watch Video ↗"). Placed UNGATED below the action row and above "Why Wayfind
    picked this" — deliberately, because the existing strip sits inside the "show
    more" expander, where a curated video (the whole point for a seeded place) would
    otherwise never show. Renders only when a place has a curated video.
  * The existing auto-YouTube list stays untouched below as secondary content.
- Creator benefit is built in: the hero credits the creator by name/handle and links
  out to their REAL video with rel="noopener" (deliberately NOT "noreferrer") so the
  visit attributes to Wayfind in the creator's analytics — the sheet is noindex, so
  the creator's value here is traffic, not SEO. No JSON-LD here; VideoObject/ItemList
  schema is reserved for the indexable /trending/[city] pages (Phase 2/3).
- New lib/creatorVideos.js: curated map keyed by the app's own place id (Google
  place_id, "fsq:…", or synthetic — stored verbatim) with a name+city match fallback
  for hand-curation. Captions are ALWAYS Wayfind's own words, never the creator's
  verbatim caption (copyright + duplicate content). Supports multiple videos per
  place and TikTok / Instagram / YouTube / Facebook from day one.
- Seeded: Spinning Coffee (Bradenton) → @cindy.selects TikTok; Mai-Kai (Fort
  Lauderdale) → a Facebook reel (seeds the multi-city flow). NOTE: the Facebook share
  link carries no handle — the creator's name/handle must be supplied to complete the
  credit (not fabricated). Both seed places verified findable via live Google Places,
  so the name+city match resolves them; upserting their Google Place IDs into
  wf_place_ids is a Phase 3 item (the match makes the hero work without it).
- Phase 1 is client-only (BUILD_ID bump only in home.js). Phases 2-3 (indexable
  /trending/[city] with facades + VideoObject/ItemList, the followed-link backlink to
  each creator, and the reshare loop) are specced but NOT in this PR.

## v5.92 - Reconcile the API/env surface: .env.local.example is the single source of truth
- The API wiring was already complete (every key read via process.env, some via
  deliberate bracket notation for reliable runtime reads — left untouched). The real
  gaps were DRIFT and two inconsistencies. Fixed all three:
- **.env.local.example is now the single source of truth.** Cross-checked by grepping
  both process.env.X and process.env["X"] so nothing was missed, then grouped +
  commented (REQUIRED vs OPTIONAL, the feature each powers, "Sensitive in Vercel",
  never NEXT_PUBLIC for secrets — placeholders only, no real values). Env vars ADDED
  to the example that the code reads but the file omitted:
  - Supabase (REQUIRED): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
  - AI fallback: LLM_API_KEY (documented as the ANTHROPIC_API_KEY fallback)
  - Ops/cron: CRON_SECRET, METRICS_SECRET, SIGNUP_WEBHOOK_URL
  - Email/analytics: RESEND_API_KEY, DIGEST_EMAIL, NEXT_PUBLIC_POSTHOG_KEY
  - Misc referenced: NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_VIATOR_PID, SEATGEEK_CLIENT_SECRET
  - Also caught by the grep (not in the original ask): PAGESPEED_API_KEY, and
    TRIPADVISOR_API_KEY (canonical) with TA_API_KEY / TRIPADVISOR_KEY documented as
    its accepted fallbacks (the || order in app/api/ta/place/route.js).
- **Standardized the AI key.** New lib/aiKey.js routes it through ONE helper that
  accepts ANTHROPIC_API_KEY || LLM_API_KEY (the pattern lib/insiderServer.js already
  used). Wired into app/api/insight, app/api/blurbs, app/api/hooks — which previously
  read ANTHROPIC_API_KEY only and silently ignored LLM_API_KEY, so all AI endpoints
  now degrade identically. (insiderServer already had the correct fallback — left as-is.)
- **Fail loud on required, quiet on optional.** New lib/envAudit.js classifies the
  surface and logs ONCE per server process: an error line per missing REQUIRED key, an
  AI-key-off warning (app still runs), and ONE line naming which OPTIONAL integrations
  are OFF — so an empty section reads as "no key," not "broken feature." It LOGS, never
  throws (the app stays fail-soft; no graceful 200s were turned into hard 500s). Invoked
  from request-time code (aiKey() + cget()), never module scope, so it produces ZERO
  noise during `next build`.
- **Feature-gate callout** in the example: GOOGLE_MAPS_SERVER_KEY enables the server
  Places proxy + shared cache (absent = direct browser calls = Places 429 exposure);
  YOUTUBE_API_KEY enables the video-reviews block. Both must be set in Vercel Production
  for those features to light up.

## v5.90 - Harden the SHARED cache across all three sources — stay live when Google 429s, Foursquare limits, or SerpApi caps
- Reliability is not cosmetic: every bug lands at the moment of decision. This
  makes ONE Supabase-backed pool (new lib/serverCache.js) that all three place/event
  sources share, so the first user's search pays and everyone after reads the cache —
  and the site degrades to "slightly stale" instead of blank when an upstream limits.
- **Google Places (/api/places/search)** now runs on the shared cache: fresh TTL
  10 days (accuracy), and on a 429/error it serves the last cached result — but
  hard-capped at 30 days so we never violate Google's ToS on cached place content.
  Place IDs (which the ToS lets us keep indefinitely) go into a new PERMANENT
  wf_place_ids index with our derived category + ranking signals + a minimal
  name/coords skeleton, so tiles can show known places when detail caches are cold.
- **Foursquare (/api/fsq/search)** — previously an in-memory-only cache that died
  with the lambda — now shares the same Supabase pool (30-day TTL) and serves stale
  on a rate-limit/error, so it can backfill the pool when Google is capped AND
  survive its own limit.
- **Events (/api/events)** — was uncached, so when the SerpApi search cap was hit
  the feed went blank. Now events are cached WITH their dates (21-day TTL); on any
  serve from cache we FILTER OUT past events (the date is the freshness guard), and
  when the live providers come back empty/limited we serve the cached STILL-UPCOMING
  events instead of nothing.
- Accuracy first: a fresh live result always wins; the cache is only a degradation
  path, every stale serve is flagged `stale:true`, and callers de-emphasize volatile
  fields (hours/price) rather than assert them. Cache is shared + owner-owned:
  writes are service-role-only (RLS), anon may read the non-sensitive skeleton index.
- Deploy-window safe: this ships BEFORE the migration runs, so the reader selects
  `*` (never an explicit wrote_at column) and the writer retries without wrote_at on
  a 400 — the existing cached lists stay readable and shared writes still land on the
  un-migrated table, so merging does NOT blank the cache. When wrote_at is absent the
  age cap is approximated from exp; it becomes exact once the migration runs.
- OWNER TODO (no longer a hard blocker, but do it soon): apply
  supabase/cache-hardening.sql in the Supabase SQL editor (adds wf_places_cache.wrote_at
  + the wf_place_ids table; non-destructive) to enable exact age-capping and the
  permanent place-ID index, confirm SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set
  in Vercel, and (still) raise the Google Places quota so fresh serves resume.

## v5.89 - Menu tiles curate from the ALREADY-LOADED feed pool (no new fetch) — survive the Places 429
- The menu tiles (Today's Best / Eat Well / Shop Local / Stay Tonight / Night Out)
  fired fresh Google Places searches on every open, so when the Places quota is
  exhausted (429) they went blank — even though the homepage feed already has a
  pool of real places on screen (which is why the home "Best places to eat" cards
  still work). Now openCurated builds each tile from that loaded pool FIRST:
  dedupe(suggested + places + homeTodo), filter by the tile's coarse category
  (Food/Nightlife/Shopping/Hotels/Activities), rank by the app's conditions-aware
  ranking (same as the homepage Top-10 cards), and open the sheet — no network
  call, so no 429. A live search only runs as a fallback when the pool has < 3
  for that category, and even then, if the search comes back empty (429) the tile
  falls back to whatever pool picks it has instead of a "nothing found" toast.
- Net: the tiles work from data already loaded (and cheaper — far fewer API
  calls), and degrade gracefully when Google is capped instead of going blank.
  Categories the feed carries well (food/things-to-do/nightlife) fill immediately;
  sparse ones (shopping/stays) still lean on a search when the pool is thin.

## v5.88 - Serve cached lists when Google 429s (quota resilience) — bring back the good lists
- The real cause of thin "Explore near you" lists is the Google Places API quota
  (the proxy gets HTTP 429). The proxy already caches every search 3 ways (warm
  lambda mem -> Supabase wf_places_cache 10-day -> Vercel edge 10-day), but it had
  two gaps that made the cache useless exactly when it's needed most:
  - cacheGet returned null for EXPIRED rows, and
  - on a Google error (429) the route returned an empty error instead of falling
    back to the cache.
  Now: on any upstream failure (esp. 429), /api/places/search serves the LAST
  cached result for that exact query — even if expired — as a normal 200. So when
  the daily quota runs out, the lists degrade to "slightly stale" (the great lists
  already built before) instead of collapsing to nothing. The client gets places
  and never makes a second Google call that would also 429.
- Deliberately did NOT change the menu's search queries or radius (that would mint
  new cache keys and MISS the lists already cached at the old params). Superseded
  the abandoned v5.87 radius/slot experiment for that reason.
- Owner: still worth raising the Places quota (C3) so fresh searches work; but the
  app no longer goes blank while it's capped.

## v5.86 - Revert v5.85 (ranking-page maps) at owner request
- Reverted the entire v5.85 change: the map on the 5 ranking sheets, the medal
  pins / category icons / name·score labels, the desktop-map rings/nearZoom, and
  the water-color change. `git revert -m 1` of the v5.85 merge — MapView.js,
  HookDetail.js, kit.js, and app/home.js are back to their v5.84 state; the UI is
  exactly the pre-map v5.84. No history rewrite. (The v5.85 entry below is kept
  for the record.)

## v5.85 - Ranking-page maps + desktop map legibility (reuses the Map-tab map)
- Every ranking detail page (the 5 category sheets: Today's Best, Night Out, Eat
  Well, Shop Local, Stay Tonight) now leads with the LIST ON A MAP — the same
  MapView (dark tiles, concentric mile rings, zoom/compass) reused, not a new map.
  The lead blurb text is replaced by the map; the ranked list stays below it.
- MapView gains three reused capabilities (one component, both maps inherit):
  - Medal pins: rank 1/2/3 read as gold/silver/bronze, 4+ stay blue, closed-now
    recedes to gray (extended the existing #1-gold fill).
  - Per-place category icons + name·score labels via a new PlaceLabel OverlayView
    (same pattern as the ring labels). Shared catKeyOf(place) -> CAT_ICONS
    (fork&knife/martini/ferris-wheel/sun/building/bag) in kit.js. Score = the real
    0-10 Wayfind score (wfScore/10; hidden when a place has no rating, never faked).
    Labels are bounded to the top pins so a dense map stays readable; name·score
    labels show only on the ranking map (labels prop) — the main maps stay clean.
  - fitBounds now caps at maxZoom ~14 (spec) so a tight cluster never slams to
    street level; a nearZoom prop centers on the user at a fixed closer zoom.
- Desktop home/sidebar map: added the distance rings + nearZoom=13 (it was
  fitBounds-ing to ~20 spread pins and read as far too zoomed out), and pushed the
  water color clearly bluer/lighter than the teal-green land (was #101C28, nearly
  the same dark tone — water and land were hard to tell apart).
- LIVE-TUNING NOTE: zoom levels, the water/land colors, and label density are
  first-pass values only verifiable with a real browser (MapView is ssr:false, so
  check:jsx+build is the CI bar; the visual is a smoke-test). Category icons on the
  MAIN maps' pins were deferred — labels focus on the ranking pages for now.

## v5.84 - Homepage: menu redesign, kill misleading sublines, consolidate "Today's Best", price honesty, Waterside window (Phase 1)
- New Explore-near-you menu (lib/exploreMenu.js): 5 tiles (Today's Best, Eat Well,
  Shop Local, Stay Tonight, Night Out) with fixed BENEFIT copy — no live claims.
  Reorders at 3:33 PM local (inclusive) via a pure, injectable orderExploreMenu()
  (device tz; a nearby place's utcOffsetMinutes refines it — the app stores no
  location IANA tz). New prebuild gate scripts/test-explore-menu.mjs locks the
  exact 15:32/15:33:00/15:33+ boundary + no-dup/no-drop + benefit-only copy.
- Removed the misleading-subline pipeline entirely: tileData + /api/home/tiles +
  lib/homeTiles.js (computeTileSubline) + scripts/test-home-tiles.mjs. It produced
  exactly the forbidden claims ("17 open right now", "4.9 stars", "6,109 reviews",
  "22.9 miles out"). Nothing renders a live stat in the menu anymore.
- Removed the two non-working Family/Budget filter chips (UI, state, chipFilter +
  its openCurated call sites, ?exp=family/budget restores). No chip row replaces
  them. The LEGACY family/budget experience system (EXPERIENCES/REVENUE_EXP_KEYS,
  guarded by check-cards) is untouched.
- Consolidated "Today's Best" -> a new openCurated("today") = "Best things to do
  today" (attractions/tours/shows/top-rated local, DEFAULT_RANK), dropping the
  broken Sarasota-only isBestOf gate so it works in any market (Parrish). Repointed
  every dangling link in the SAME change: ?exp=experiences|bestof|gem|entertainment|
  shows, the two openExpSheet("bestof") stragglers, and the "best of {city}" search.
  Gems lens preserved (?exp=gem -> today+gems). Experiences/Best-of tiles removed.
- Food module heading "Best places to eat right now" -> "Best places to eat nearby"
  (the list is ranked, NOT gated on open-now, so "right now" over-claimed). Price
  estimate (lib/dining.js avgCostForTwo) now counts ONLY observed Google priceRange
  dollars, never the coarse tier heuristic; hidden unless >=2 real prices; clearer
  copy ("Typical dinner for two: about $X") + an accessible tooltip/aria explanation.
- Waterside card: NOT broken on a fresh click (confirmed 200). The only failure was
  a forward/back window asymmetry — the feed emits Sunday staples ~20 days forward
  but resolveStaple looked only 2 weeks back, so a stale/shared link >14 days out
  404'd. Fixed lib/eventResolve.js back:2 -> back:4 (covers the horizon) + an e2e
  regression test for a ~3-week-stale id.
- Phase 2 (deferred): deep Experience-screen parity (Viator rail, moment picks) +
  wiring TOWN_PROFILES["parrish"] real institutions into the consolidated destination.

## v5.83 - B2: Viator region gate (kills the "Key West tour on a Siesta Key place" leak)
- Root cause: the booking resolver never scored geography (geoMatch was a
  hardcoded 0.5) and the v4.94 region-token filter was silently dropped in the
  v5.52 resolver rewrite (regionTokens computed in the tours route but only
  logged, never used to gate). So when the region string absorbs a place's own
  name — e.g. a place whose Google locality is "Siesta Key", region
  "Siesta Key,Sarasota" — the only distinctive name token left is the generic
  "key", which a "Key West" product matches, buying false place-specific credit.
  Reproduced at confidence 0.80 (well over the 0.72 bar) for Siesta Key and
  Longboat Key beaches.
- Fix (region gate): lib/bookingResolver.js now detects when a product title
  names a well-known FOREIGN destination (high-precision, multi-word list — key
  west, key largo, florida keys, miami, orlando, ...) that is absent from the
  place's region, and does NOT also name the local region (so a legit
  "Siesta Key to Key West day trip" departing locally is kept). scoreCandidate
  sets evidence.geoMismatch; lib/verifiedOffers.js isLiveEligible HARD-rejects on
  it — same class of floor as the entity-evidence floor, not a soft weight.
  pickBest also skips geo-mismatched candidates so a foreign leak can't out-rank
  and null out a genuine local product.
- Deliberately NOT touched: the 0.72 threshold (it was correctly blocking the
  partial-match case) and the entity scoring (blunting "key" would also kill the
  legit "Siesta Key Kayak Tour" — lost local revenue). Fix targets false
  geographic evidence, not score height.
- Golden fixture #7 added (leak gated + genuine Siesta Key product kept +
  local-origin trip kept); the 6 existing fixtures stay green.
- Note: B2 is independent of C1 (verified-offers.sql) — the resolver works
  without the store. But until C1 is applied, specificity is always 1, so the
  high-fan-out bundle suppression (fixtures 4 & 6) does not yet fire in
  production. The region gate stands on its own.

## v5.82 - B7 dead-code removal + reclaim the hand-written curated fun facts
- Removed three genuinely-dead items (verified 0 reads across app/lib/scripts/tests):
  eventCounts (write-only React state — set from the events API, never rendered),
  and decisionReason / decisionLine (two ~40-line functions defined but never
  called). 84 lines out of home.js.
- funFact was NOT dead — it was authored content defeated by a wiring gap. ~90
  hand-written, vetted fun facts live in lib/curated.js, the place-detail "Fun
  fact" line exists (Detail.js), but the wire ran only to the AI insider
  generator — so curated places showed an AI-improvised fact instead of the real
  one. Fixed by wiring curatedFor(detail).funFact into that line (reusing the same
  name matcher behind the "Wayfind pick" badge): curated places now show YOUR fact,
  everywhere else keeps the AI fallback. Hand-vetted beats improvised, especially
  in the launch market.
- SEO addendum (no version bump): app/layout.js — openGraph + twitter titles now
  carry the full "Wayfind — Find the Best Things to Do Near You, Right Now" headline
  (shared links show the real headline instead of bare "Wayfind"), and the homepage
  JSON-LD moved from next/script (beforeInteractive) to a plain server-rendered
  <script type="application/ld+json"> so Google reads identity data on first load —
  matching the pattern the guide/culture pages already use. SEO only, no visual change.

## v5.81 - Ticketmaster affiliate: update Impact verification token (3rd reissue) + coordinate the crawl
- Impact mints a fresh site-verification token every time the verify flow is
  restarted (3eaf7df8 -> 960c2f71 -> b13f8126), which is the race that kept
  beating us: each deployed token was already stale by the time the crawl ran.
  Swapped app/layout.js to the current token. The fix isn't just the value — it's
  the sequence: deploy, confirm live, then click Add Website WITHOUT refreshing
  Impact's page (a refresh rotates the token). If this coordinated attempt still
  fails, the next step is DNS TXT verification (no token-in-page, no redirect).

## v5.80 - Ticketmaster affiliate: update Impact verification token (reissued)
- Impact reissued the site-verification token on the "Add Website" retry (each
  attempt mints a fresh token and invalidates the prior one). Swapped the meta
  value in app/layout.js from the v5.79 token to the current one. Replace, not
  append — two impact-site-verification metas would leave the crawler guessing
  which token to read. First "verification failed" was expected: Impact was
  looking for the new token while only the old one was live.

## v5.79 - Ticketmaster affiliate: site verification + remove the dead duplicate route
- Impact.com publisher site-ownership verification. Signing up as a PUBLISHER for
  the Ticketmaster affiliate program (Ticketmaster runs it through Impact) requires
  proving we own gowayfind.com. Added Impact's <meta name="impact-site-verification"
  value="..."> to the homepage <head> (app/layout.js). Impact reads the `value`
  attribute (NOT the usual `content`) — preserved exactly; Next hoists the raw
  <meta> into <head> alongside the existing preconnect <link>s. Harmless to keep
  permanently once verified.
- Removed the dead duplicate route app/api/ticketmaster/route.js. This was the
  ORIGINAL events fetcher, superseded when the pipeline was rebuilt into the richer
  /api/events (multi-segment + caching + LibCal + local staples). Nothing anywhere
  referenced /api/ticketmaster (verified: zero references in app/lib/scripts/tests) —
  it was orphaned dead code. This does NOT touch the live Ticketmaster data feed
  (/api/events, lib/eventResolve.js) or the affiliate money path (lib/affiliates.js
  ticketOutUrl / TICKETMASTER_PARAM), both untouched and still in place.
- Money switch still pending: lib/affiliates.js TICKETMASTER_PARAM stays blank until
  the Impact signup completes and a real tracking link is generated — then it's a
  one-line fill and every ticket link earns.

## v5.78 - remediation B1: every standalone tab is a real, shareable URL (Map/Coupons/Favorites/Itinerary — not just Events)
- Deep-link lockstep, generalized. Only /events kept its view in the address bar;
  opening Map, Coupons, Favorites, or Itinerary silently stripped the URL back to
  "/", so a refresh or a shared link dropped the user on the generic homepage
  instead of the screen they were looking at. Now every standalone screen restores
  its OWN path — the view survives refresh, Back/Forward, and sharing.
  - SCREEN_PATH / PATH_SCREEN: one map from screen name to public path
    (events->/events, map->/map, coupons->/coupons, saved->/favorites,
    itinerary->/itinerary) and its reverse, replacing the events-only special case.
  - /?go=<screen> handoff (from the SEO bridge pages) now replaceState()s the
    screen's own path instead of stripping to "/", so /map, /coupons, /favorites,
    /itinerary settle on their real URL just like /events already did.
  - screen<->URL sync effect: a NEW screen pushes a history entry, refining the
    same screen (events date/cat filter) replaces in place (no dead Back step),
    and leaving a standalone screen restores "/". Events keeps its date/cat query
    params exactly as before.
  - popstate reconciler drives setScreen() from the pathname for any mapped path,
    so Back/Forward onto /map, /coupons, /favorites, /itinerary shows the right
    screen; popping back to "/" returns to the feed.
  - deeplinks.spec.js now asserts each bridge settles on its screen's path (was:
    stripped to "/"), locking the corrected behavior.

## v5.77 - remediation B (part 2): centralize + validate every outbound link (kills the Safari-can't-open / Expedia class)
- ROOT CAUSE fixed once, in one place. Link handling was scattered across three
  mechanisms with zero validation (openExternal, direct window.open in 4 files,
  raw <a href> anchors), so a missing/malformed URL became a broken button
  ("Safari can't open the page"), a dead link, or a wrong affiliate default.
  New lib/links.js is the SINGLE validated source of truth:
  - safeUrl(url) -> a string safe for an href/window.open, or null. Rejects
    empty, junk sentinels (N/A/TBD/null), javascript:/data:/mailto:, protocol-
    relative (//evil), bare words, and anything URL() can't parse; accepts
    http(s) with a real host and app-relative redirect routes (/api/viator/go).
  - openExternal(url) -> validate, open in a NEW tab (never same-tab), no-op on
    an invalid URL.
  - ticketHref(event) -> the real validated ticket URL or null, NEVER an
    affiliate-search default.
- GRACEFUL DEGRADATION (the rule that would have prevented Symptoms 1 & 2):
  home.js ticketUrl() now validates through safeUrl and returns null for a bad
  URL, so the existing conditional "Get tickets" anchors (Events grid, the home
  CTA) HIDE instead of rendering href="null" -> the exact Safari-can't-open bug.
  home.js openExternal() delegates to the central validated opener. The direct
  window.open sites in Menu/Surprise/Itinerary now route through openExternal;
  TicketButton keeps its DIRECT window.open (anti-Stay22 from #69 — openExternal's
  popup-blocked <a> fallback could be re-rewritten) but validates via safeUrl and
  hides when the URL is bad.
- REGRESSION NET: scripts/test-links.mjs (safeUrl rejects junk/malformed/js/
  protocol-relative, accepts http(s)+internal; ticketHref null on a bad URL) and
  scripts/check-links.mjs (lib/links is the single source of truth; ticketUrl/
  openExternal + the migrated openers all route through it). Both wired into
  prebuild so the consolidation can't silently rot back.
- The BookingCTA "Find tours & experiences" fallback is a deliberate tracked
  SEARCH page (not a broken button); it already routes through the now-validated
  openExternal, and with Viator returning 200 again the search yields real
  results rather than the down-state Expedia rewrite. Left intact by design.
- Still to pair: wiring check-ux (it guards the BookingCTA experienceGoUrl path)
  once the resolver work lands; B1 (tab deep-links) next.

## v5.76 - remediation B (part 1): wire the unenforced guardrails + fix a dead-end event card + hard 404
- THE PREVENTION (B5): 12 content guardrails weren't in prebuild/audit — which is
  exactly why the false-water copy shipped unchecked. Wired the 9 that pass clean
  into prebuild (was 0): check-auth, check-canon, check-cards, check-copy,
  check-cwv, check-family, check-lodging, check-radius, check-meals. These now run
  on every build, local and Vercel.
- check-meals had rotted because the v5.74 home-tiles work wrapped the meal gate
  in mealOk() (skip for stays/bestof); updated the check to the new call site so
  it re-enforces that food/nightlife slots + backfill both gate through
  mealEligible. Real contract, restored.
- Retired scripts/check-cta.mjs — superseded by check-booking-cta.mjs (already
  wired) for the booking-CTA contract.
- Design note: B5's instruction to add BookingCTA.js to shellSrc.mjs was NOT
  applied — it breaks check-booking-cta, which relies on shellSrc meaning "the
  shell EXCLUDING the sanctioned CTA component" to assert the raw construction
  never leaks back into the shell. Documented that invariant in shellSrc.mjs;
  the deferred check-ux will read BookingCTA.js directly instead.
- B3: the "Happening near you" community-event cards in the menu sheet were the
  last event surface still dead-ending via openVenue() (a "Could not find this
  venue" toast). Now each is a real <a href={e.dest}> link to the event's
  resolved destination, and an event with no working destination is dropped
  rather than rendering a card that goes nowhere — the same contract every other
  event surface already uses.
- B4: app/florida/[town] now hard-404s an unknown town (notFound()) instead of a
  200-status empty body. (The category landing pages — restaurants/beaches/
  nightlife/things-to-do/[city] — already 404 unknown slugs via
  dynamicParams=false + generateStaticParams, so no change needed there.)
- DEFERRED (with reasons): check-moment + check-ux carry multiple redesign/
  decomposition-era stale assertions (a changed gradient spec; the collage +
  booking-CTA moved) that each need individual reconciliation — and check-ux is
  actually catching a REAL bug (the BookingCTA experienceGoUrl -> /api/viator/go
  fallback = the "Get tickets -> Expedia" symptom), so it belongs with the
  link-centralization PR that removes that fallback, where it will guard the fix.
  B1 (tab deep-links), B2 (Viator resolver, blocked on verified-offers.sql), and
  B6 (Stay22, needs a prod click-test) are the remaining B items.

## v5.75 - accuracy remediation A: kill the "false water view" lie at all sources + a real 404 for unknown slugs
- The app was confidently telling users things that were not true at the exact
  moment of decision — the trust-killer. The "water view" lie was never one bug;
  it was minted independently at four places, so it's fixed at each:
  - placeKind() (app/home.js): dining venues are typed by their Google TYPE
    before any name-based "waterfront" read, so a restaurant/bar/cafe is never
    asserted to have a water view because its NAME contains bay/pier/marina/river
    (The Oar & Iron, Pieroguys Pierogies). " pier" dropped (it matched
    "pierogies"). A genuinely-waterfront place is pinned via an override.
  - venueLean() (lib/ranking.js): an indoor TYPE (theater, church, museum, gym...)
    now beats a water word in the name — no more false "Prime beach weather"
    hero copy or hot-day water ranking boost on "Bay Street Players Theater" /
    "Lake Wales Community Church". KW.indoor expanded accordingly. Genuine
    beaches (Siesta Key) preserved.
  - experienceBadges() (app/home.js): the waterfront badge is override-gated and
    dropped its loosest tokens (" pier", bare "fish house"). templateBlurb's
    seafood line "close to the water" -> "cooked with care" (seafood is a
    cuisine, not a location).
  - isBeach() (app/home.js): a food/bar/retail venue named "Beach ___" no longer
    triggers the surf/wind conditions panel; a real beach TYPE still does.
- lib/placeOverrides.js gains two owner knobs: `kind` (pins placeKind) and
  `noWater` (forces every water/beach assertion off for a place, across
  placeKind/venueLean/experienceBadges/isBeach). The Oar & Iron is seeded. Any
  future false-water place is now a one-line entry.
- app/api/insight/route.js: scrubUngroundedGeo() strips any water/waterfront/
  water-view sentence from the AI "why we picked this" blurb UNLESS the input
  facts actually mention water — independent of the prompt (which silently
  failed). The exact Oar & Iron hallucination is stripped; a grounded water
  claim is kept.
- app/culture/[metro]/page.js: /culture/{unknown} returned HTTP 500 (the
  not-found branch dereferenced c.title on an undefined c). Now notFound() -> a
  real 404. app/guides/[slug]/page.js: unknown slug now 404s instead of a
  200-status "not found" body (stops Google indexing infinite junk URLs).
- NEW prebuild guardrail scripts/check-water.mjs — the check that would have
  caught this class before it shipped (venueLean never calls a dining/indoor
  venue "water"; genuine beaches preserved; noWater override enforced). Wiring
  the rest of the unwired content guardrails is the next PR.

## v5.74 - home: consolidate the "Explore near you" menu 13 tiles -> 6, live honest sublines
- The 13-tile menu fired FOUR different actions (openCurated / setScreen /
  openExpSheet / setMenuSheet) — a junk drawer. Now SIX tiles, ONE action:
  openCurated(kind) for food | nightlife | experiences | shopping | stays |
  bestof. stays + bestof moved off openExpSheet onto curated lists with their
  OWN ranking (hotels can't rank by open-status): stays by rating, bestof by
  rating x review-volume; the "Hidden gems" inverse (high rating, low reviews)
  is a lens/toggle inside Best of, not its own tile. Attractions + Shows fold
  into Experiences. Family + Budget are real filter chips above the rows.
  Take-a-chance is now a Shuffle icon button beside the search. Events tile
  removed (the Events tab already covers it).
- Nothing underneath deleted: every retired ?exp= key still resolves at the
  deep-link resolver (gem->bestof/gems, entertainment/shows->experiences,
  stays/bestof->curated, family/budget->chip active, events->Events tab).
- LIVE SUBLINES (lib/homeTiles.js, honest by construction): one server-batched
  digest (/api/home/tiles, self-fetches /api/places/search, warm-mem cache ~10min,
  geo-bucketed) gives each tile the top result's real stats. Each tile renders
  the first template whose data is satisfied, else the static fallback — never a
  guess. Straight-line MILES (never minutes), review-average STARS (never a hotel
  "N-star" class), server-computed ABSOLUTE closing time (never a client
  countdown), radius-bounded counts, and the #1 place is never named.
- HYDRATION-SAFE: tileData starts {} so SSR + first client render show the static
  fallback identically; the digest is fetched only in a post-mount effect and
  swapped in — no 418/423. tests/e2e/hydration.spec.js stays green.
- VISUAL: killed the emoji + rainbow chevrons. Six NavIcon line icons (added
  award + shuffle to kit.js), one muted color; identical 40x40 tinted icon
  squares; one chevron color; live subline values in the single accent orange;
  one "EXPLORE NEAR YOU" eyebrow (dropped the redundant mood line); trust line
  moved below the rows; no fixed height / nested scroll.
- Analytics: all six -> curated_open{kind}; the two chips -> intent_chip
  {src:home_menu}; the shuffle button -> dice_card{src:home_menu}.
- New prebuild gate scripts/test-home-tiles.mjs locks the honesty contract.
- Note: NavIcon line icons (not lucide-react) — same outcome, no new dependency,
  already governed by check-design.

## v5.73 - fix: share-card Cache-Control was doubled (froze the "live" card)
- next/og's ImageResponse sets its OWN default Cache-Control (public, immutable,
  no-transform, max-age=31536000). Passing `headers` in the ImageResponse options
  APPENDS rather than replaces, so /api/og/list and /api/og/<slug> shipped a
  comma-joined pair: the unversioned "live" card came out as
  "...immutable, max-age=31536000, public, max-age=600". A cache honoring the
  first directive would freeze the live card for a YEAR — directly contradicting
  the snapshot architecture (only a versioned ?v URL may be immutable; the live
  URL must stay refetchable). Confirmed against production before fixing.
- Fix: build the ImageResponse, then res.headers.set("Cache-Control", ...), which
  REPLACES. Now the versioned card is a single immutable directive, the live card
  a single max-age=600, and the error fallback a short max-age=60. app/api/og/list/card.jsx.

## v5.72 - List Engine, PR D (final): share measurement (share_rate / open_rate / return_rate)
- Part 4: instrument the one number that matters. If share_rate is under 2% of
  sessions the content is not shareable and no menu change fixes it; that number,
  not traffic, is the target. The three ratios: share_rate = shares / sessions,
  open_rate = share_opens / shares, return_rate = returns / shared-card visitors.
- Two of the four events already existed (`share` at every share action,
  `share_open` when the app boots from a shared link), so open_rate was already
  computable. This PR adds the two missing pieces in lib/shareMetrics.js:
  a `session` event fired once per tab session (sessionStorage-guarded; the
  share_rate denominator, tagged ref: share|direct), and `share_return`, fired
  once when a device that opened a shared card returns in a later session more
  than 6h later and within 7 days (localStorage-guarded). Wired into the two
  existing app-boot effects in app/home.js; both helpers are no-op-safe.
- app/api/metrics/share: GET ?days=30 aggregates the events table into the three
  ratios + meets_benchmark, read-only and aggregate-only (no PII). Gated by
  METRICS_SECRET or CRON_SECRET when either is set (?key=), open otherwise. Uses
  content-range exact counts (no rows transferred) and dedupes device_ids for
  the shared-card-visitor denominator.
- computeShareMetrics is pure and covered by scripts/test-share-metrics.mjs (ratio
  definitions, the 2% bar as >=, and no NaN/Infinity on empty or garbage input).
- SHARE_METRICS.md documents the ratios, the events, and how to read the endpoint.
- Closes the List Engine build (PRs A-D: generation -> Satori share card ->
  snapshot architecture -> measurement).

## v5.71 - List Engine, PR C: snapshot architecture (immutable store + versioned card + /l live page + staleness banner)
- THE SNAPSHOT RULE, wired end to end: an image someone already shared must never
  change. A list is identified by a slug; every snapshot is keyed by (slug, v)
  where v = generated_at epoch seconds and is written once, never rewritten. A
  re-rank writes a NEW v under the same slug. Three URLs, three jobs:
  /l/<slug> (permanent, always the live list), /api/og/<slug>?v=<epoch> (the
  versioned image, cached immutably), and the stored snapshot JSON keyed by v.
- lib/listStore.js: slugify/listSlug/versionOf/isStale/buildSnapshot (pure) +
  getLatestSnapshot/getSnapshot/putSnapshot backed by Supabase `wf_lists`
  (supabase/lists.sql — OWNER must apply it), fail-soft everywhere (no Supabase
  -> null and callers degrade). getSnapshot caches immutably; reads normalize the
  jsonb payload to a flat {card, list} shape.
- app/api/og/[slug]/route.js: the versioned card. A specific ?v renders the
  frozen snapshot with `Cache-Control: public, immutable, ... max-age=31536000`;
  no v (or a missing v) serves the current list under a short cache; nothing
  stored -> the branded sample, so a share never breaks. The 1200x630 layout was
  extracted into app/api/og/list/card.jsx and is shared with the preview route.
- app/l/[key]/page.js: when the slug has a stored snapshot it now renders a real
  server-rendered list page (headline, ranked 1-10 with verdicts, the method
  line, a CTA) with og:image pointing at the versioned card; otherwise it keeps
  its original share-redirect behavior unchanged (backward compatible). THE
  STALENESS BANNER: a visitor arriving from an older ?v than the live list sees
  "This list changed <ago> ago. The #1 is different now." — turning staleness
  into proof the product is alive. Stays noindex (the /l space is noindex by
  policy; the value here is the share, not SEO).
- app/api/list/generate/route.js now stamps generated_at (authoritative, not
  trusted from the model), builds the card via buildCardFromList (ratings joined
  from the input places by name), writes the snapshot, and returns slug + v +
  share_url + image_url.
- test-list-engine extended: slugify/version/staleness/snapshot shape and the
  list->card mapping (ticker is ranks 2-5 with joined ratings; strip reflects
  city/weather/open-count).

## v5.70 - List Engine, PR B: the 1200x630 share card (Satori/next-og) + hook amendment
- The share card that turns a list into a link preview a person forwards. A
  1200x630 PNG rendered on the Edge from a list's hook, matching the reference
  exactly: condition strip, a big condensed hook with one accent phrase, the
  off-axis overhanging orange redaction bar ("See which one ->"), a one-line
  runners-up ticker (ranks 2-5), and the Wayfind foot. Route: app/api/og/list.
- THE SATORI TRAP handled: next/og renders through Satori, not a browser, so the
  condensed look comes from a STATIC condensed face (Anton) instead of a variable
  width axis (Satori ignores those silently). Fonts are Latin-subset .ttf files
  (Anton 19KB + Archivo 600/700/900 ~32KB each, 116KB total) loaded as
  ArrayBuffers from the bundle via import.meta.url, never fetched from Google at
  request time. Uppercase is applied in JS; every box is display:flex (no grid);
  no blur/shadow/gradient; the bar keeps rotate(-0.55deg) + negative-margin
  overhang. Verified: renders a valid 1200x630 PNG in ~150ms cold (budget 800ms),
  ~50ms warm; visually confirmed against the reference for both a surprise hook
  and a scarcity hook with long (truncated) ticker names.
- Auto-fit (Part 3): headlineSize() steps 101/88/74/62 by the longest line, never
  a third line. Ticker (Part 4): fitTickerItems() truncates names to 18 chars and
  drops position 5 then 4 rather than wrapping.
- PART 2 prompt amendment: the engine prompt + validator now require hook{lines[2]
  <=24 chars each, accent verbatim in a line}, bar_label (<=16 chars), and
  hook_type on the surprise/scarcity/constraint/value ladder (never invent a
  surprise). New card helpers (headlineSize/truncName/fitTickerItems/splitAccent)
  and every new rule are covered by test-list-engine, plus a guard that the
  subset fonts exist.
- This PR renders from a base64url `d` param (or the reference sample) so the card
  is verifiable now. The versioned immutable snapshot route (/api/og/<slug>?v=),
  the permanent /l/<slug> live page, and its "this list changed" staleness banner
  (Part 0) are the next PR.

## v5.69 - List Engine, PR A: generation core (prompt + rotation library + validator + route)
- First slice of the Wayfind List Engine (v5.68 is the concurrent map-rings PR).
  A backend-only, flag-free-but-unwired generation pipeline that turns ranked
  places into a screenshot-and-send list. Nothing in the UI calls it yet — the
  engine is proven in isolation first, wired into a surface in a later PR.
- lib/listEngine.js (pure, testable): the PART 1 system prompt; the PART 2
  rotation library as data with each list's real data condition; input builder;
  and the hard-rule output validator. The rotation library only marks a list
  `available: true` when every claim its headline makes is computable from the
  Google-Places fields we actually have: The Underexposed (rating>=4.7 &&
  reviews<150), Value Shock (rating>=4.6 && $), Still Open (after 22:00 && open),
  Closing Soon (closes within 90m), Heat List (>=90F, indoor/water tags), Rain
  List (storm, indoor tags), Consensus vs Contrarian (>1000 vs <100 reviews).
  The five that need data we do NOT have — Price Gradient, Hundred Dollar
  Saturday, Three Hours (all need per-place coords / real price estimates the
  input lacks), Locals vs Tourists (reviewer segmentation), Most Divisive (full
  star histogram) — are present but `available: false` with a reason, never
  faked (the spec's own rule: "do not attempt a list whose condition you cannot
  satisfy from real fields").
- The validator enforces the machine-checkable hard rules: no dashes in GENERATED
  copy (never in place names), no exclamation points, no "hidden gem" unless
  category is gems, exactly one contrarian item, ranks 1..N sequential, exactly
  10 items max, share_card_headline <= 60 chars, og_description <= 155.
- app/api/list/generate/route.js: loud contract mirrored on /api/moment/picks —
  400 on malformed input, 200 { ok:false, reason } when no list type is
  satisfiable (or an unbuildable type is requested), 503 when ANTHROPIC_API_KEY
  is absent (no silent empty list), 200 { ok:true, list } otherwise. Reuses the
  existing Claude Haiku backend (lib/insiderServer.js claudeJson + logLlmCall);
  one automatic rewrite pass hands the model its own rule violations before
  giving up. Returns { ok:false, reason:"validation_failed", violations } if the
  model still can't comply (caller must not ship it).
- New prebuild gate scripts/test-list-engine.mjs: condition predicates, gates,
  unbuildable-type refusal, and every validator rule with negative controls.

## v5.68 - map: Tripsy-style distance rings + Apple-Maps-dark palette (main Map only)
- The main Map tab now draws adaptive concentric distance rings centered on the
  search origin (deviceLoc when present, else the geocoded city center), Tripsy-
  style. Three rings at 1x/2x/3x an interval that adapts to zoom: candidates
  [0.25,0.5,1,2,5,10,25,50]mi, largest where 3x fits within ~85% of the origin-
  to-nearest-viewport-edge span. Zoomed way in -> single 0.25mi ring; way out
  (interval would exceed 50mi) -> rings hidden. Innermost ring is the emphasized
  "close to you" zone (strokeWeight 1.5, opacity .85, faint white fill); outer
  two are quieter. One 12px label per ring at its 12 o'clock (labelLat = center +
  r/111320), trimmed miles ("0.5mi"/"1mi"/"2mi"), text-shadow for legibility, no
  pill. Interval changes crossfade old/new over ~200ms (instant under
  prefers-reduced-motion).
- Implemented with native google.maps.Circle + a lightweight OverlayView label
  (no new deps). Rings/labels are purely decorative: Circle clickable:false,
  labels pointer-events:none, both on the overlay pane BELOW every marker, so a
  tap on a pin sitting on a ring stroke always hits the pin. Recompute is
  debounced ~150ms off the map's own `idle` event (never per-frame during a
  gesture); anchored to the origin (pan moves them with the map, they do not
  re-center); re-anchors on a new search / locate-me.
- Gated behind a new `rings` prop passed ONLY by the main Map (screens/Map.js).
  The small home-screen map card (home.js) is unchanged and keeps its single
  orange boundary ring.
- Palette refined to the muted Apple-Maps-dark reference: water #101C28 (deep
  navy), land #1B3A33 (desaturated teal-green), parks #1E463C, roads #2A3B44 /
  arterials #2F424C / highways #334754 (no casings or shields), label fill
  #AEBFC7 with #0C151C halo, business POI + POI labels + street-level labels +
  transit hidden. Nothing on the base map competes with the pins or rings.
- Untouched: pins, numbered markers, marker click behavior, clustering, search,
  bottom nav, Events Nearby.

## v5.67 - hotfix: unblock Vercel deploy (noindex the /events/[city] redirect) + close the audit gap
- PRODUCTION DEPLOY WAS FAILING. `app/events/[city]/page.js` (added in v5.63) is a
  redirect-only stub (-> /events/[city]/this-weekend, else 404) that declared no
  canonical and no robots directive, so check-seo.mjs failed it: it inherited the
  root layout's canonical "/" and read as a homepage duplicate. Every `npm run
  build` (what Vercel runs) has failed since v5.63 — the site kept serving the
  last good deploy, which is why the live site stayed up (HTTP 200) while the
  Vercel dashboard showed "error deploying". Fix: `export const metadata =
  { robots: { index: false, follow: true } }` on the redirect route.
- ROOT CAUSE of why the audits never caught it: `audit:regression` -> `test:e2e`
  calls `next build` DIRECTLY, and the `prebuild` npm lifecycle hook only fires
  for `npm run build`, not for a direct `next build`. So all ~18 prebuild
  guardrails (check-seo included) were never exercised by the regression audit,
  even though Vercel runs them. Fix: `audit:regression` now runs `npm run
  prebuild` first, so the audit validates exactly what Vercel validates.

## v5.66 - home menu: fold the category cards into one iOS-style list
- The homepage "More ways to explore" image cards (Best of, Hidden gems,
  Attractions, Families, Shows, Budget, Hotels) and the Take-a-chance card
  were photo-backed HookSolo cards. The photos intermittently failed to load,
  ate vertical space, and were hard to read. They are now folded into ONE
  iOS-Settings-style list, together with the Top 10 rows (Food, Nightlife,
  Experiences, Shopping) and Events tonight: squircle gradient icon tiles
  (emoji glyphs, no network images), title + subtitle, hairline separators,
  chevron, 56px min touch target, and :active/:hover press states.
- Every row navigates to the EXACT destination its old card CTA pointed to,
  and preserves analytics parity: Top 10 rows -> openCurated() (curated_open);
  category rows -> openExpSheet() with logEvent("intent_chip",{src:"home_menu"});
  Events -> setScreen("events"); Take-a-chance -> setMenuSheet("pick") with
  logEvent("dice_card",{src:"home_menu"}). "Best of {city}" stays dynamic.
- The menu was previously gated behind heroPlace (a photo-backed hero), so it
  vanished in sparse areas with no photo hero. It now renders whenever the
  home feed has data (suggested.length > 0), independent of any image loading.
- Untouched: the hero/holiday/giveaway cards, search bar, weather chip, map,
  Events Nearby, coupons, bottom nav, and every destination route.

## v5.65 - v5.50 audit remediation, performance: wordmark (Phase 6)
- The header wordmark was a 2172x724 / 657KB PNG rendered at 34px tall.
  Resized to 255x85 (2.5x retina) and re-exported -> 14KB, a 98% cut, still
  crisp. Cache-buster bumped (?v=2 -> ?v=3) so browsers refetch.
  scripts/check-design.mjs now fails if public/wordmark.png exceeds 25KB.
- Bundle: the route chunk is already gated at 144KB gz (budget 175) and the
  total at 293KB gz (budget 325) by check-bundle's ratchet — under the
  spec's <200KB initial-load target for the route chunk. No dependency
  removal pursued (home.js already lazy-loads every non-home screen; the
  risk/payoff didn't justify it against a passing budget). The large
  card-art/share-card PNGs are OG/share images (loaded by social crawlers,
  not on-page) and were left as-is to preserve share-card quality.
- Remaining audit items are all OWNER-ONLY: CSP report-only -> enforce flip
  (after 7 clean days), Google Search Console reindex, counsel review of
  Privacy, and Lighthouse/Core-Web-Vitals verification against production.

## v5.64 - v5.50 audit remediation, search combobox a11y (Phase 3/4)
- The search autocomplete is now a real WAI-ARIA combobox: the input carries
  role="combobox" + aria-autocomplete="list" + aria-controls +
  aria-expanded + aria-activedescendant; the suggestion dropdown is a
  <ul role="listbox"> of <li role="option" aria-selected>; a visually-hidden
  aria-live region announces the highlighted option. Full keyboard nav:
  ArrowDown/ArrowUp move the highlight (with a visible background), Enter
  selects the highlighted (or first) option, Escape closes without
  selecting. (Selection already cleared the list immediately — v5.x.)
- Guarded by scripts/check-design.mjs (static: the combobox/listbox/option
  roles + key handlers must stay in home.js) + a screens.spec.js e2e
  asserting the input's combobox attributes. Full audit green.

## v5.63 - v5.50 audit remediation, durable event LIST URLs (Phase 5)
- /events/[city]/this-weekend | tonight | this-month are server-rendered,
  shareable event listings (the [slug] route branches: a window slug renders
  the LIST, anything else stays the event-detail id from #67). Each list
  page SSRs the event cards (visible before hydration), carries ItemList +
  per-item Event JSON-LD, OpenGraph tags, a window-nav, and an honest empty
  state stating the range searched. /events/[city] 307-redirects to
  this-weekend; an unknown city 404s. lib/eventsList.js holds the pure
  window date-math (this-weekend = nearest Fri-Sun, inclusive).
- Kept noindex (dated inventory, matching the #67 detail-page decision), so
  they stay OUT of the sitemap and check-seo stays green — flipping them
  indexable + adding to the sitemap is an owner crawl-budget call.
- Tests: scripts/test-events-list.mjs (prebuild, window boundary math) +
  tests/e2e/events.spec.js (SSR H1 + ItemList + window nav + redirect + bad
  city 404). Note: /?events=orlando 301 not added — no such deep link
  exists in the app, so a redirect for it would be dead weight.

## v5.62 - v5.50 audit remediation, classification quality (Phase 2)
- Recommendation misclassifications fixed at the source with a manual
  override table (lib/placeOverrides.js) that ALWAYS wins over Google's
  noisy Places types. Google auto-tags a full-service American seafood
  grill "vegan_restaurant" and a Latin grill "breakfast_restaurant" — that's
  how the audit saw Seasons 52 as "Vegan" and Bocas Grill as "Breakfast".
  Overrides (keyed by normalized name): Seasons 52 -> American (suppress
  Vegan/Vegetarian), Bocas Grill -> Latin (suppress Breakfast), Mochiry ->
  Food (Ramen/Café both fine, suppress Breakfast). cuisineLabel (dining.js)
  and coarseCat (ranking.js) both consult the override first; cuisineLabel
  also skips any suppressed label.
- scripts/test-classification.mjs (prebuild) validates the table shape +
  ALLOWED_CUISINES vocabulary, asserts the seeded misfires now classify
  correctly (Seasons 52 not Vegan, Bocas not Breakfast, Mochiry not
  Breakfast), and enforces the category whitelist (a pure bar must coarse to
  Nightlife, not Food). Build fails on a violation. The 67-test tag/dining
  suite still passes (no regression to existing classification).

## v5.61 - v5.50 audit remediation, P0s + sign-in a11y (Phase 0 diagnosis + Phase 1/2/4 fixes)
- P0 screen-level auth gate: Favorites (Saved) and Itinerary no longer
  RENDER for a signed-out visitor (nav tap, ?go= deep link, or restore) —
  an AuthWall prompts sign-in and the dialog auto-opens; the screen content
  is withheld. Reuses the one auth source of truth (setAuthOpen), no second
  system. Coupons stays public (deal browse; only its save action is gated,
  per v5.49) — documented decision, not an oversight.
- P0 price: PriceMeter now renders the ACTUAL $ count (lib/dining.js
  priceGlyphs) instead of a fixed 4-glyph meter with the tier hidden in
  color — a card labeled "Moderate" showed "$$$$" to a black-box reviewer.
- Anonymous-persistence copy removed: /favorites + /itinerary bridge pages
  and the Saved-screen prompt no longer say "live on this device / only on
  this phone" -> "sign in to save ... sync across all your devices."
- Sign-in a11y (Phase 4): email/password inputs get visible <label> +
  id/name/autocomplete (email / current-password|new-password); "Create
  one" and "Forgot password?" are semantic <button>s (were <span onClick>);
  a visible 44px close button added; dialog gets aria-labelledby/describedby.
- Tests: scripts/test-price.mjs (prebuild) + tests/e2e/auth-screens.spec.js
  (audit:regression). AUDIT_AUTH_REMEDIATION_DIAGNOSIS.md has the full
  entry-path matrix + what's done/open/owner-only. Remaining fixable items
  (classification override, event list pages, autocomplete ARIA, perf) come
  as follow-up PRs; CSP-enforce/GSC/counsel/Lighthouse are owner-sequenced.
- AUDIT_AUTH_REMEDIATION_DIAGNOSIS.md maps the auth flows + P0/P1 state,
  cross-referenced against work already merged this session. Confirmed-OPEN
  P0s: (1) Saved/Itinerary/Coupons screens RENDER signed-out (bottom nav
  setScreen with no auth gate) — PR #63 gated write actions but not screen
  rendering; the Saved screen still reads+displays anonymously-stored items
  under "these live only on this phone" copy, and the legacy wf_liked/
  wf_shared_items/etc. keys are still live. (2) PriceMeter always paints 4
  $ glyphs (level encoded in color only) so every card reads "$$$$" next to
  "Moderate" despite priceNum being correct. Open P1s: classification has
  no override/whitelist/confidence; sign-in inputs lack <label>/autocomplete
  and use <span> controls + no close button; event time-window LIST pages
  (/events/[city]/this-weekend) don't exist (detail pages DONE #67);
  autocomplete lacks combobox/listbox ARIA. Owner-only/done: CSP headers
  (#61) + enforce-flip, GSC reindex, counsel review, Lighthouse/perf. STOP
  and report before fixing.

## v5.60 - moment/experience picks integrity, Phases 0-5 (same intent = same results)
- THE FIX for "chip shows nothing within 60 miles, mood modal shows 21":
  moment/experience views fetched to 60mi but clamped the visible list to
  the app's 17mi default while the empty copy hardcoded "60 miles". New
  lib/momentIntents.js declares each intent's real radius in ONE place
  (imported by client + server); openExperience now opens at the intent's
  scope (cozyindoor/gems/family 45mi, nightout/date/outdoors 30mi, food
  20mi) so the fetched-wide museums/cafes actually show. No more 17mi clamp.
- Loud API (/api/moment/picks): malformed/unknown-intent input returns 400
  with a machine-readable error (validated against the shared intent-id
  module, so cozy-indoor-day vs cozyindoor drift is caught) instead of
  200 {picks:[]}. Genuine no-match returns a 200 reason envelope; every
  zero-pick logs moment_picks_zero; client treats 400 as error, not empty.
- Honest empty/loading: the empty state states the scope ACTUALLY searched
  ("No indoor spots within 45 miles of Parrish yet"), never a fixed 60; the
  "Tap any" line is gone at zero; a "Search within 60 miles" action offered.
- Tests: scripts/test-moment-contract.mjs (prebuild) + tests/e2e/moment.spec.js
  (audit:regression). MOMENT_PICKS_DIAGNOSIS.md has the entry-path matrix +
  fix writeup. Follow-ups noted (per-view shareable URL). Secondary items
  (city-as-venue toast, price, CSP) filed to the audit prompt per scope.
- MOMENT_PICKS_DIAGNOSIS.md: entry-path matrix + root cause of the
  "chip shows nothing, modal shows 21" divergence. Corrected the assumed
  model: chips AND the mood modal both call openExperience into the SAME
  Experience screen (not two paths). Systematic bug: the screen fetches to
  60mi into expPlaces but Experience.js clamps the visible list to expMi
  (17mi default) while the empty copy hardcodes "Nothing matched within 60
  miles" -- so an indoor intent at Parrish fetches museums 25-35mi out,
  clamps them all away, and prints a false scope. "0 curated picks · Tap
  any" instructs tapping at zero. HookDetail has the identical 17mi clamp.
- Confirmed live: /api/moment/picks has no input validation -- POST {} and
  POST a wrong intent id both return 200 {picks:[]}, indistinguishable from
  a real no-match. The 21-vs-0 split is a stale/adopted-expPlaces timing
  artifact on top of the clamp+copy bug.
- Added one inert telemetry line (moment_open_diag: fetched/kept/radiusMi/
  clampMi/within17) so the exact trigger is measurable on the owner's
  device. Triaged: dinner-near-small-town = same root cause (fixed by
  Phase 1/3); city-as-venue toast + price + CSP = audit prompt's scope,
  filed not fixed. Also filed (separate track, from #67/#68): event-detail
  "Open in Wayfind", Get-tickets→Expedia, Market-at-Waterside broken page.

## v5.59 - event-detail regression fixes (owner-reported, from #67/#68)
- "Open in Wayfind ›" on the event detail page (which only went back to
  /events and confused the owner) is now "‹ Back to all events" -> /events.
- Get-tickets -> Expedia on the Florida Railroad train ride: the page's
  href is correctly the event's own site (frrm.org), but the Stay22
  LinkSwap script rewrites outbound <a> hrefs after load, redirecting it to
  a hotel OTA. New TicketButton client component opens the ORIGINAL url
  captured in a JS closure on click (+ data-s22-autopilot="false"), so an
  event's own ticket/official site can never be affiliate-swapped. NOTE for
  owner: if Expedia still appears from the venue path, it's Stay22 autopilot
  wrapping non-hotel links -- a Stay22-dashboard setting.
- "The Market at Waterside" -> "Safari can't open the page": the staple id
  embeds a date and the resolver only searched a forward-only window, so a
  tap a day+ after the feed loaded fell outside it. resolveEventById now
  resolves against a 2-week-back window (the feed still emits future-only).
  Two new e2e regression tests (Back-to-all-events label present /
  Open-in-Wayfind gone; just-passed staple id still 200s).
- Green theme on tapping the venue is the event's category color
  (Family/Community), expected -- not changed.

## v5.58 - premium redesign, Phases 4-6 (calm onboarding, a11y polish, crawlable homepage)
- Onboarding de-arcaded (Intro.js): the pulsing halo + layered orange glow
  bloom are gone -> a quiet elevated dialog with a single subtle scale-in;
  the emoji mood grid is now line-icon tiles; the CTA is solid accent with
  dark text; the greeting wave emoji is gone. Skip is a real 44px button.
- Focus: global :focus-visible ring, and tabindex="-1" dialog containers
  no longer show a ring around the whole panel (interactive children keep
  theirs). Dialog semantics + one-interruption coordinator verified, not
  re-forked (prior G4/audit work); a11y/screens/modals e2e all pass.
- Search submit de-glowed (gradient+shadow -> solid accent, dark glyph) and
  relabeled aria-label "Search"; header icon buttons 36/34 -> 40 toward the
  44px target; intro controls 40/44/48.
- Phase 6: the shared footer now carries crawlable category-landing links
  (/restaurants/sarasota, /things-to-do/orlando, /beaches/sarasota,
  /nightlife/tampa — all verified 200), closing the one gap in the
  server-rendered homepage's no-JS crawlable contract (single descriptive
  H1, explanatory copy, 9 guides, 7 cities, map CTA, canonical, OG, JSON-LD
  all already present). No indexed URL changed. check-seo still passes.
- Full wrap-up (before/afters, emoji->icon inventory, image-test results,
  width/zoom matrix, owner-review flags incl. the orange/champagne accent
  pairing) in REDESIGN.md.

## v5.57 - premium redesign, Phase 3 (images that always work)
- The image fallback chain (skeleton -> image -> branded artwork) as PURE
  logic in lib/imageState.js, unit-tested exhaustively by
  scripts/test-image-fallback.mjs (prebuild): every (src, errored, loaded)
  combination maps to one of three states, and a dead/absent URL can never
  resolve to "image" -- so a card is never a blank rectangle or a
  broken-image glyph. FallbackImg (home.js) now shows a shimmer skeleton
  while loading and BrandedImageFallback (kit.js) on failure.
- Real image-pipeline bug fixed: event card images come from s1.ticketm.net
  and Viator's CDNs, which were absent from the CSP img-src allowlist —
  they load today only because the CSP is Report-Only and would break the
  moment it flips to enforcing. Added the live host (Ticketmaster, proven)
  and the Viator partner image CDNs to next.config img-src; check-design
  guards the Ticketmaster host so it can't regress.
- Verified: a fixture event with a dead image URL renders the branded tile,
  no broken <img> (design-after-p3/events-deadimg-390.png).

## v5.56 - premium redesign, Phase 2 (homepage restructure, no dead zones, map fallback)
- Desktop grid widened 1040 -> 1280 (spec's ~1280 target) and the home
  two-column layout to 1240 (left feed 780, sticky sidebar 400). Root
  cause of the ~400px side dead zones: the two-column row was a flex ITEM
  in a flex parent, so it shrank to content width (840px) and floated
  left-of-center instead of filling 1240 — fixed with width:100%.
- Map slot no longer shows Google's raw "Oops! Something went wrong" gray
  box on a load/auth failure (MapView.js): catches both the loader
  rejection (missing key/network) AND gm_authFailure (invalid key) and
  renders an intentional branded preview — the Wayfind pin on the map
  tone, honest copy, with the "Full map" action still on top. Never a
  half-loaded placeholder.
- Fixed CSS-grid track overflow on every card grid (discovery tiles,
  sidebar events, events screen): "1fr 1fr" lets tracks grow past the
  container to fit min-content, which clipped the sidebar event cards at
  the viewport edge on desktop -> "repeat(2, minmax(0, 1fr))".
- Verified: width matrix 320/390/768/1024/1440 + zoom200/400 all clean, no
  horizontal document scroll; mobile unchanged; before/after in
  design-after-p2/.

## v5.55 - premium redesign, Phases 0-1 (baseline + design system)
- REDESIGN_BASELINE.md: full shared-layer inventory + screenshot matrix
  (320/390/768/1024/1440 + zoom equivalents, dark-only). Findings: no
  token scale (only colors), emoji-as-chrome everywhere, ~13 competing
  CTAs and ~400px of dead side-margin on desktop 1440, arcade motion
  (bob/pulse/spin/fireworks) with zero prefers-reduced-motion, Google
  Maps raw error box as the map "fallback", and a literal em-dash copy
  bug rendering in the discovery grid.
- Phase 1 tokens in components/kit.js: TYPE (eyebrow/display/title/body>=16/
  meta>=14), SPACE, RADII, SHADOW, MOTION (150-220ms one curve, no loops),
  RATIO, FOCUS, TARGET (44px), CHAMPAGNE (reserved for giveaway/premium --
  the orange+champagne pairing is FLAGGED FOR OWNER REVIEW, not decided).
- One icon language: new Icon() line-icon set + NavIcon (moved from home.js
  to kit.js so nav, CategoryMenu, and the community sheet all draw from it).
  Emoji-as-chrome replaced on the discovery grid, "Find my vibe" button,
  event category badges + section headers + hero badges + EventArt tiles,
  community-sheet category grid, and the empty-state category glyph. Emoji
  kept only as content (weather, place pins, the user's list-icon picker,
  Critter mascot).
- GlowPin de-arcaded (halo rings + radial bloom + drop shadow removed --
  now a quiet mark). Global prefers-reduced-motion guard + consistent
  focus-visible ring added in layout.js. Fixed the em-dash JSX-text bug.
  New scripts/check-design.mjs (prebuild) locks tokens+icons imported,
  reduced-motion present, and no unicode-escape leaks into JSX text.

## v5.54 - events pipeline integrity, Phases 1-4 (default-deny: no destination, no card)
- lib/eventsPipeline.js: one normalized contract enforced at the API
  boundary -- validation (past/cancelled/malformed/unsafe-URL/fabricated
  search-URL excluded), cross-provider dedup on title+venue+start (was
  name+date only, which merged different venues and double-counted
  matinees), geo guard, then a DESTINATION CHECK: every returned event
  carries dest/destKind (internal /events/[city]/[slug] page preferred,
  validated external URL otherwise) or is excluded. The returned list IS
  the usable list; usableCount ships in the response.
- app/api/events/route.js: every provider now runs behind its own 6s
  deadline (one hung provider can no longer stall or erase the others),
  reports health (ok/timeout/latency/received) into an
  events_provider_health log line, passes Ticketmaster's
  dates.status.code through (cancelled/postponed events were previously
  never checked), and PredictHQ's fabricated google.com/search
  destinations are gone -- URL-less events are excluded, not faked. The
  response counts field is now post-validation per-source (was raw
  pre-dedup provider totals, 346 vs 222 in the Phase 0 probe).
- app/events/[city]/[slug]/page.js: internal event detail page,
  server-rendered from a fresh by-id provider lookup (lib/eventResolve.js:
  Ticketmaster by-id API, LibCal iCal UID scan, staples recompute) with
  Event JSON-LD, venue/Directions, source attribution, explicit
  cancelled/postponed state, and a branded 404 via notFound() for ids
  that no longer resolve -- never a silent redirect to /. Implements the
  /events/[city]/[event-slug] leg of the audit prompt's URL scheme.
- Phase 2 card semantics on every surface (Events grid, For You hero +
  rail, Community grid, Map preview, Detail venue-events): the title/
  image/body are ONE semantic <a> to the resolved destination; venue
  lookup, tickets, and dismiss are separate controls outside that link.
  The Events-screen card's natural tap target was previously wired to
  NOTHING; homepage/map cards routed through a fallible Google venue
  lookup. Destination-less events are also filtered at client state entry
  (belt-and-braces), and the Detail sheet's venue-events card no longer
  pads "at this venue" with unrelated nearby events when the venue match
  is empty.
- Phase 3 routing: /events (+ ?date=&cat= filter params) stays in the
  address bar while the Events view is open -- shareable, reload-safe,
  Back/Forward work, aria-current already on the nav. GoScreen forwards
  query params through the ?go= handoff.
- Counts equal cards: the date chips and "All" chip count the SAME
  collapsed, category-filtered list the grid renders (was pre-collapse).
- Ticketmaster affiliate param moved to lib/affiliates.js ticketOutUrl()
  (single source; the server detail page appends the identical value).
- Tests: scripts/test-events-contract.mjs (prebuild) covers every
  exclusion rule, dedup, provider-timeout isolation, count integrity on a
  mixed fixture, DST/timezone pass-through, and the by-id round trip;
  tests/e2e/events.spec.js (audit:regression) fixture-injects /api/events
  and locks in: destination-less event never renders/counts, count equals
  cards, one-semantic-link card with controls outside, keyboard Enter
  navigation, /events URL survival + refresh + Back/Forward + filtered
  share, detail-page 200 and invalid-id 404.

## v5.53 - events pipeline integrity, Phase 0 (diagnosis only, no product change)
- EVENTS_PIPELINE_DIAGNOSIS.md maps the full pipeline: 9 providers in one
  aggregator route (only Ticketmaster + Manatee LibCal + curated staples
  configured in prod today), 4 render surfaces (Events screen, For You
  hero/rail/community grid, Map events mode, Detail venue-events), plus a
  dead zero-caller /api/ticketmaster route and dead eventCounts state.
- Live measurement (Parrish + Orlando probes): today's DATA is clean --
  every displayed event has a real URL, future date, no cross-provider
  dupes (250/250 usable by those measures in both probes). The damage is
  in the interaction layer: the Events-screen card's natural tap target
  (title/image/body) is wired to NOTHING, and every other surface routes
  the primary tap through a fallible runtime Google venue lookup
  (openVenue -> "Could not find this venue" toast) instead of the
  validated URL the event already carries.
- Counts don't match cards: date-chip/"All" counts are computed on the
  pre-recurrence-collapse list while the grid renders the collapsed one;
  the API's counts field is raw pre-dedup provider totals (346 vs 222
  actually served in the Parrish probe).
- Five latent default-allow failures, each one env var away from live:
  no cancelled-status handling (TM dates.status.code never read),
  PredictHQ destinations fabricated as google.com/search URLs, empty-URL
  providers unguarded (renders href=""), no per-provider timeout, dedup
  key ignores venue.
- Routing confirmed broken for sharing: /events redirects to /?go=events
  and history.replaceState strips it -- address bar shows "/" while the
  Events view displays; refresh loses the view; no shareable event URLs;
  the audit prompt's /events/[city] URL scheme is not built (Phase 3 here
  will implement it, not fork one).

## v5.52 - booking-CTA integrity, Phases 1-5 (default-deny resolver + persisted offers + single render contract + self-healing cron + golden tests)
- Re-checked the Viator key before starting (`?probe=1`): still 401,
  unchanged since Phase 0. Rather than block indefinitely on owner action,
  built and unit-tested the whole architecture against fixtures -- the
  spec's own Phase 5 acceptance criteria are written as fixtures anyway
  (Riverwalk -> no button, a genuine venue-specific product -> button, a
  delisted product -> suppressed, a generic high-fan-out product -> never
  primary). The one thing still genuinely blocked is calibrating the
  confidence threshold against real Viator response data.
- lib/verifiedOffers.js: the hard invariant (isLiveEligible) and the one
  constructor (buildVerifiedOffer) that can produce a VerifiedOffer --
  commissionable && bookableNow && confidence >= 0.72 && entityMatch >=
  0.4. supabase/verified-offers.sql persists these (service-role write
  only, public read of status='live' rows only).
- lib/bookingResolver.js: scores every candidate on entity match (place
  name tokens minus region tokens -- a product that only repeats the city
  gets zero credit, the literal Bradenton Riverwalk fix), category match,
  specificity (1/fan-out, sourced from verified_offers' own history), and
  geo (not scored -- Viator's freetext response doesn't carry
  coordinates in the fields this codebase parses; neutral 0.5 rather than
  a guessed field name).
- app/components/BookingCTA.js: the one component every booking-CTA
  surface renders through (Detail sheet's primary button, commission
  disclosure, tours card list) -- extracted verbatim from the previous
  inline JSX, UI unchanged. /api/viator/tours and /api/viator/go now call
  the scored resolver instead of a city-substring filter.
  scripts/check-booking-cta.mjs (wired into prebuild, verified with a
  negative-control test) enforces nothing else may construct a booking
  href from raw Viator data or duplicate the confidence threshold.
  Supersedes the pre-existing, never-wired-in scripts/check-cta.mjs.
- app/api/cron/verify-offers/route.js: previously-live offers expire
  after 7 days and get re-checked; no-longer-valid ones are suppressed
  proactively instead of waiting for a visitor to revisit that exact
  place. CRON_SECRET-gated, fail-closed. This is a THIRD Vercel cron job
  -- confirm your plan's cron limits before this deploys.
- scripts/test-booking-resolver.mjs (wired into prebuild): golden tests
  for all four acceptance fixtures above, including a controlled fan-out
  A/B where the identical product/place pair flips from live to
  suppressed purely on fan-out count.
- Full writeup: BOOKING_INTEGRITY_DIAGNOSIS.md, "Phase 1-4 implementation"
  section. Still blocked on the owner: the Viator key, and (new) threshold
  recalibration against real traffic once it works.

## v5.51 - booking-CTA integrity, Phase 0 (diagnosis only, no render change)
- No product/UI logic changed. This is the diagnose-before-building phase
  of a default-deny rework for the "Tickets & tours" booking CTA (today's
  free-text-search + city-substring-match model can surface a generic
  regional tour as if it were venue-specific — the "Bradenton Riverwalk"
  failure mode).
- Full diagnosis in BOOKING_INTEGRITY_DIAGNOSIS.md: the exact code path
  (app/home.js's viaTours effect -> /api/viator/tours ->
  app/components/sheets/Detail.js's card list, plus the sibling
  /api/viator/go resolver), and the honest finding that there is currently
  no confidence threshold at all -- only a place-type/category gate and a
  boolean city-name substring match.
- Bigger finding, not anticipated by the brief: VIATOR_API_KEY in Vercel
  production is rejected by Viator's own API with 401 on every request
  (confirmed via the existing /api/viator/go?probe=1 diagnostic, 3x
  consistent). The booking-CTA feature is currently dark site-wide --
  every visitor sees a generic search link, never a specific product,
  correct or incorrect. This blocks measuring real match-quality numbers
  and must be fixed (owner: Viator partner console) before Phase 1 can be
  built against real data instead of guesses.
- Temporary structured logging added to both Viator routes
  (booking_integrity_diag lines in Vercel function logs: query, region
  tokens, raw/kept/rejected product titles, final decision) so real
  numbers are available the moment the key works, without another deploy.
- Also noted, connected but out of scope here: scripts/check-cta.mjs (a
  pre-existing, already-failing guardrail) only inspects the "shell"
  concat (home.js + kit + screens/sheets) and never looks at
  lib/affiliates.js, where the resolver call it's checking for actually
  lives now -- relevant to Phase 3's CI-enforcement requirement, not
  fixed in this commit.
- Per the brief's own instruction: stopping here to report before Phase 1
  (the persisted VerifiedOffer schema) gets built.

## v5.50 - PostHog now initializes on every route, not just the homepage
- Root cause of "zero events ever captured": PostHog's init lived inside
  app/home.js's PageInner, which is rendered ONLY by app/page.js ("/").
  22 of the app's 23 page.js routes — every guide, city/culture page,
  /florida hub, /privacy, /terms, /about, and the /events, /map, /coupons
  bridge pages — never mounted it, so they generated zero events by
  construction, independent of CSP or key validity.
- CSP was already correctly configured and was NOT the blocker: script-src
  had us-assets.i.posthog.com, connect-src had both us.i.posthog.com and
  us-assets.i.posthog.com, worker-src had blob: — verified directly
  against next.config.js before touching anything. No CSP changes in this
  commit.
- New app/components/PostHogProvider.js, mounted in the root layout
  (app/layout.js) so it wraps every route by construction. Init uses
  PostHog's current dated-defaults API: `defaults: "2026-05-30"` (handles
  SPA pageview capture on history change — no hand-rolled
  usePathname/useSearchParams $pageview component, that's the older
  pattern) and `person_profiles: "identified_only"` (Wayfind traffic is
  mostly anonymous; only real sign-ins should create a billed person
  profile). api_host is hardcoded to https://us.i.posthog.com since
  NEXT_PUBLIC_POSTHOG_HOST doesn't exist in Vercel and isn't read anymore.
  The old home.js-only init (capture_pageview/autocapture flags, the
  NEXT_PUBLIC_POSTHOG_HOST fallback) is removed — one init site, not two
  with different configs.
- The existing in-app `screen_view` custom event (home.js, fires when the
  SPA's internal `screen` state changes without a URL change) is untouched
  — it's a real gap `defaults`-based $pageview capture can't fill, not a
  competing pageview mechanism.
- No @vercel/analytics present (confirmed, nothing to flag). Reverse proxy
  (/ingest rewrite) deliberately NOT built yet — shipping the simple
  version first per explicit instruction, to change one variable at a time.
- Verified via a real `next build` + `next start` (production mode, not
  dev): the compiled root-layout chunk containing the init code is
  referenced identically across /, a /florida hub, a Sarasota
  things-to-do page, /privacy, a guide page, and /about.
- NOT yet verified: a real event landing in the PostHog dashboard from the
  actual deployed production site. posthog-js does not reliably send from
  localhost/dev, and a local production build isn't the live deployment —
  only the owner can confirm real capture, by deploying this and checking
  PostHog's Activity/Live Events view.

## v5.49 - sign-in is required before any favorite/save/like can persist
- Site-wide behavior change: a signed-out tap on any favorite/save/like/
  dislike/bookmark/list/trip control no longer writes anything — not to
  React state, not to localStorage, not to Supabase. It opens the sign-in
  sheet instead. Previously these actions succeeded locally for everyone
  and only the cloud (Supabase) mirror was sign-in-gated; local-only
  favoriting for anonymous visitors is now gone entirely.
- One new gate, `requireAuth()` in PageInner (app/home.js), is the single
  source of truth — every write path calls it first, before any state
  mutation: quickSaveFavorite, toggleLike, toggleDislike, toggleHookLike,
  saveHookList, onHookHeart, addShared, toggleSaveCoupon, createList,
  saveToList, deleteList, renameList, plus the itinerary/trip mutations
  (note/move/reorder/mark-visited/remove) and the "+ New list" trigger,
  both wired through `ctx.requireAuth` into the extracted Itinerary.js and
  Saved.js components. Reuses the existing `user`/`setAuthOpen` convention
  already used by the community-comment flow — no second auth mechanism.
- Race-condition fix included: session restore is async, so a new
  `authReady` flag (true once the initial `getSession()` check resolves,
  success or failure) means a returning signed-in user's very first tap
  can't be wrongly told to sign in before their session has loaded.
- Server-side layer: there is no Next.js API route for these writes (they
  go straight from the client to Supabase), so Postgres RLS is the real
  server boundary — and it was already correctly configured in both
  supabase/schema.sql and the older supabase-schema.sql (`auth.uid() =
  user_id` on every insert/update/delete for saved_places and likes, in
  both schema variants). No SQL changes were needed; this is now enforced
  by scripts/check-favorites-auth.mjs instead of just asserted.
- New scripts/check-favorites-auth.mjs (in prebuild): a static contract
  check asserting requireAuth() gates all 12 core write paths, the
  itinerary/list ctx wiring, and the RLS policies — fails the build if
  the gate is ever stripped from any of them. Verified against a live
  negative control (temporarily removed one gate, confirmed the check
  caught it) before shipping.
- New tests/e2e/favorites-auth.spec.js: the one favoriting surface
  reachable without live place/coupon data in this suite (custom-list
  creation via "+ New list") is exercised end-to-end signed-out — auth
  modal opens, create-list sheet never appears, no localStorage write,
  state survives a refresh unchanged. Full cross-surface coverage is the
  static check's job (see its own header comment for why).
- Custom lists (createList/saveToList/deleteList/renameList) and trips
  have no Supabase table at all — always local-only regardless of sign-in
  — so for those, the client-side gate is the sole protection; there is no
  server round-trip to add a check to.

## v5.48 - map, experience picks, and the welcome intro leave the monolith (G4, decomposition complete)
- The map shell (screen === "map"), the experience-badge picks screen
  (screen === "experience"), and the welcome intro overlay (introOpen)
  now live in app/components/screens/Map.js, Experience.js, and
  app/components/sheets/Intro.js, loading as their own chunks via
  next/dynamic({ ssr:false }). `screen` always initializes to the literal
  "suggested" (deep links flip it in a useEffect, never synchronously),
  and `introOpen` starts false, so this is the same safe pattern as every
  earlier phase.
- Two more exclusive helpers moved with their screens: `tasteBoost`
  (map's default ranking blend) and `IntroIcon` + its `INTRO_PATHS` icon
  data table (the intro overlay's only consumer).
- Every boundary was independently re-verified against the file (not just
  taken from the inventory agent's report) before any code moved, given
  the off-by-one lesson from G3 — zero syntax errors on the first
  check:jsx run this time.
- This closes the home.js decomposition (G0-G4): home.js started this
  project at 8,559 lines and one 1,133-line render function; it now sits
  at roughly 6,400 lines with 15 focused screen/sheet components extracted
  behind lazy, idle-prefetched dynamic imports and a single ctx prop
  carrying state/callbacks down from PageInner. All content guardrails
  (cards/copy/cta/ux/moment/auth/meals/lodging/radius/canon) keep passing
  unmodified throughout, because G0 pointed them at the concatenated shell
  instead of home.js alone.

## v5.47 - the detail sheet leaves the monolith (G3)
- The place-detail bottom sheet — Wayfind's core, most-used UI surface,
  ~630 lines — now lives in app/components/sheets/Detail.js and loads as
  its own chunk via next/dynamic({ ssr:false }). `detail` starts null, so
  this is the same safe pattern as every other extraction.
- Five helpers used exclusively by the detail sheet moved with it:
  galleryBtn, InfoChip, WorthTheDriveWidget, compass, insightSane.
  betterAlternatives/similarPlaces/relatedPicks stayed in home.js instead
  (they close over the module-scope EXPERIENCES table) and flow through
  ctx like everything else, avoiding an entanglement that would have
  forced EXPERIENCES itself into kit.js for no real benefit.
- This extraction got extra scrutiny beyond the ctx pattern: the free-identifier
  list was built three independent ways (an inventory agent, a manual
  line-by-line read that caught one gap the agent missed —
  `insightFullLoading` — and a script-based token diff against every
  declared/imported/ctx name) before touching home.js. Caught and fixed
  two off-by-one extraction bugs (InfoChip and insightSane were both
  missing their closing braces after the initial cut) via check:jsx
  before they ever reached a commit.
- Known gap, documented rather than papered over: test:e2e builds with
  placeholder Maps/Supabase keys, so no place data loads and `detail`
  never actually opens during automated tests — same limitation already
  noted in tests/e2e/deeplinks.spec.js for search results. The static
  verification above is what stands in for runtime coverage here.
- home.js: ~7,510 -> ~6,820 lines.

## v5.46 - four sheets leave the monolith (G2)
- hookDetail (the themed Best-of/Top-5/Skip list sheet), the account sheet,
  the app-tile menu sheet (6 sub-states: menu/community/explore/pick/
  experiences/weather), and the auth sheet (sign in/up + the separate
  password-recovery-link sheet) now live in app/components/sheets/* and
  load as their own chunks via next/dynamic({ ssr:false }). All four are
  user-triggered only (dice/avatar/hamburger/sign-in taps) so SSR never
  paints them.
- Same ctx pattern as G1: sheets are render-only, every hook (including
  the useDialogFocus calls for account/auth/recovery) stays in PageInner.
  sheetBg/sheet (the shared sheet style objects) moved into kit.js since
  every sheet needs them; sheetDragStart/Move/End stay PageInner-local
  (they close over a ref) and pass through ctx.
- All 4 sheet chunks join the existing G1 idle-prefetch list, so the first
  tap on any sheet trigger never waits on the network.
- home.js: ~7,950 -> ~7,510 lines. check-auth (the auth flow's own
  guardrail) still passes untouched, proving the extraction preserved the
  forgot-password link, recovery handler, and new-password sheet contract.

## v5.45 - six screens leave the monolith (G1)
- Surprise, Coupons, Saved (all three branches), Itinerary (both branches),
  Shared, and Events (+EventArt/EventCard, its only consumers) now live in
  app/components/screens/* and load as their own chunks via
  next/dynamic({ ssr:false }). Safe by construction: `screen` initializes
  to "suggested" and these render only on user action, so SSR never paints
  them and hydration cannot mismatch.
- Screens are render-only. Every hook stays in PageInner; state, callbacks,
  and the module-scope helpers the screens render with (PlaceCard,
  CategoryMenu, StateBadge, Loader, FallbackImg, AreaInsight, event
  helpers...) arrive through one `ctx` prop. Zero hook-order risk.
- All six chunks are prefetched at first idle (requestIdleCallback, 2.5s
  fallback), so the first tap on the dice, Favorites, or Events never
  waits on the network; until then each shows the standard Loader.
- New tests/e2e/screens.spec.js: drives every extracted screen through the
  real bottom nav in one page (a broken dynamic import can never ship),
  the empty-search -> Surprise route, and axe on the extracted surfaces.
- home.js: 8,559 -> ~7,950 lines. The content guardrails keep passing
  untouched because they grep the shell concat (that was G0's point).

## v5.44 - decomposition enablers: the home shell, a bundle budget, and the shared kit (G0)
- First step of the home.js decomposition (owner-roadmap item 6; lifts the
  Lighthouse ceiling). Zero behavior change by design - this phase only
  builds the rails the extractions (G1-G4) run on.
- scripts/lib/shellSrc.mjs: the 9 content guardrails (cards/copy/cta/ux/
  moment/auth/meals/lodging/radius) now grep the concatenated "home shell"
  (home.js + kit + future screens/sheets), so moving code between shell
  files never breaks a contract while deleting it still fails the build.
  check-version/canon/seo/gate stay pinned to home.js on purpose (BUILD_ID,
  CANON_ORIGIN, loader copy, data-fetch wiring must not migrate out).
- scripts/check-bundle.mjs (in audit:regression): gzipped JS budget for the
  "/" route from the real build manifest - route chunk 175KB, total 325KB,
  measured baseline 172.4/321.1KB. Ratchets DOWN each extraction phase.
  (Note: the earlier "241KB route chunk" figure came from the next build
  table; this gate measures gzip of the emitted assets directly.)
- app/components/kit.js: first tranche of shared stateless helpers out of
  home.js (C tokens, CAT_* maps, SHEET_EASE, EMOJIS, GlowPin, Grabber,
  KB_CLICK, useDialogFocus, directionsUrl, offerLabel, scoreLabel, stars,
  moonPhase, weatherFromCode, hourIcon) - eager import, so no bundle or
  behavior delta; screens/sheets extracted later import these directly.
- check:jsx and check-dupes now cover the new shell files (check-dupes via
  shellFiles(), so future screens/sheets are covered automatically).

## v5.43 - fail-closed crons + RLS hardening draft (static security review)
- /api/cron ran fully PUBLIC whenever CRON_SECRET was unset (the guard was
  inside `if (secret)`), leaking signup stats and letting anyone trigger
  the fan-out work; /api/cron/cwv had no guard at all (PageSpeed quota
  burn). Both now fail closed. OWNER ACTION: set CRON_SECRET in Vercel or
  Vercel's own cron pings will 401.
- supabase/DRAFT-rls-fixes.sql (OWNER REVIEW + dashboard apply): findings
  from the static review - (H1) the older root supabase-schema.sql makes
  saved_places/likes world-readable via the anon key while the newer
  supabase/schema.sql is owner-only; verification queries included to see
  which is live. (H2) events inserts never bind user_id to the caller, so
  giveaway entries (counted from action='share' rows) are forgeable and
  attributable to other users - draft policies bind anon inserts to NULL
  user_id and authed inserts to auth.uid(). (M2/M3/L2) size/content
  constraints for events, comments, shared_lists. The giveaway draw
  should long-term not trust a client-writable table at all.
- Guide picks 7-10 (Sarasota) and 7-12 (Orlando) are owner-approved as of
  2026-07-11; DRAFT markers replaced accordingly.

## v5.42 - the CSP flip is measurable, and HSTS covers subdomains
- New /api/csp-report endpoint: browsers POST report-only CSP violations
  (both legacy report-uri and Reporting-API shapes); each becomes one
  structured "csp-violation" line in the Vercel function logs. report-uri
  added to the CSP. Flip criterion now written down: 7 days of production
  traffic with zero same-origin violations -> rename the header to
  Content-Security-Policy.
- Strict-Transport-Security: max-age=63072000; includeSubDomains. The
  subdomain HTTPS audit (2026-07-11) cleared it: wildcard DNS routes every
  *.gowayfind.com name to Vercel with valid TLS (verified against random
  names), and mail is external iCloud MX. Same max-age Vercel already sent,
  now with subdomain coverage. No preload yet - that is a deliberate
  owner commitment.
- E2E_BASE_URL env: point the Playwright suite at a deployed site (no local
  server) for post-deploy live smoke verification.
- check-headers.mjs asserts the HSTS header and the report-uri.

## v5.41 - one command guards the whole audit: npm run audit:regression
- audit:regression = the placeholder-key production build (whose prebuild
  now runs 11 gates: version, jsx, dupes, env, tags, libs, gate, seo,
  guide-counts, affiliate-URL hygiene, legal), then the full Playwright
  suite (hydration/console incl. clock-skew and returning-visitor, deep
  links, prompt coordinator + dialog semantics, axe with zero
  critical-or-serious), then scripts/check-headers.mjs (boots the build,
  asserts the enforced header set + report-only CSP + no x-powered-by).
- This is the July 2026 audit's definition of done, executable locally
  before every deploy.

## v5.40 - privacy notice rebuilt (DRAFT FOR COUNSEL) + affiliate URL hygiene
- /privacy now has the full disclosure structure: retention by data class,
  legal bases, user rights (access/copy/deletion workflow via
  privacy@gowayfind.com), international transfers, location-data-and-
  analytics statement, consent & opt-out posture, children's policy,
  security practices, and WAYFIND LLC as named controller. Every fact that
  needs an owner or counsel decision is an explicit [OWNER/COUNSEL: ...]
  placeholder — nothing invented. The false "encrypted password" claim is
  replaced with the exact Supabase statement (salted hashes, Wayfind never
  receives plaintext). OWNER ACTION: create the privacy@gowayfind.com
  alias — the page now points there instead of the personal @me.com.
- Affiliate URL hygiene: withViatorTracking() builds outbound Viator URLs
  once via new URL() + URLSearchParams.set(), so pid/mcid/medium appear
  exactly once with consistent values even when the source URL (e.g. an
  API productUrl) already carries tracking — string concatenation used to
  double them. All four call sites (ticketsUrl, experienceSearchUrl,
  viatorDirectUrl, viatorServer product resolution) go through it.
- New scripts/test-affiliates.mjs unit gate (5 cases incl. the
  double-append bug and no-PID passthrough) and check-legal.mjs both now
  run in prebuild.

## v5.39 - performance: local mobile Lighthouse 31 -> 72-74, CLS 0.20 -> 0.004
- THE finding: Stay22's LinkSwap script cost ~3.0s of mobile main-thread —
  the entire TBT problem (2,880ms). It now loads on first user interaction
  only (pointer/key/scroll; a visitor who never interacts can never click a
  booking link). TBT: 2,880ms -> 10-30ms.
- CLS 0.249 -> 0.004: the approximate-location banner became a fixed,
  auto-dismissing toast (it inserted into the feed 2.5s after paint and
  pushed everything); the boot loader reserves the feed's space (62vh); the
  events strip renders atomically with the resolved feed instead of
  inserting above the loader.
- MapView is dynamically imported — the Maps rendering bundle leaves the
  first paint entirely (map screen shows a loading placeholder for a beat).
- The intro card's infinite box-shadow/border keyframe animation (paint
  on every frame) is gone; entrance animation + static glow + the existing
  opacity-animated halo remain (compositor-only).
- public/ images (icons, weather art, wordmark — all query-versioned) get
  Cache-Control: 30 days + stale-while-revalidate. Hashed /_next/static
  was already immutable.
- The featured event hero (the LCP image) fetches at high priority;
  everything else stays lazy.
- Field Core Web Vitals now flow to PostHog (web-vitals lib, dynamic
  import): LCP/CLS/INP/TTFB/FCP tagged by route, device, location-permission
  outcome, signed-in state, and build — complementing the lab-only
  /api/cron/cwv PageSpeed job. Nothing duplicated.
- Honest gap: score 72-74 vs the >=75 target. The remaining LCP (~10s lab)
  is structural — 241KB of route JS from the app/home.js monolith plus a
  data-dependent hero. Decomposing home.js is owner-roadmap work.

## v5.38 - accessibility sweep: landmarks, contrast, keyboard, axe gate
- Every route gets a <main id="wf-main"> landmark and a keyboard-visible
  "Skip to main content" link (layout.js); the homepage gets a descriptive
  server-rendered H1 (visually hidden — the conditional proof block stays
  an h2 under it); /privacy's heading is a real <h1> and its links are
  underlined (link-in-text-block fix).
- Contrast: white-on-#FF8A3D CTAs (2.34:1) — the event hero's date chip and
  "Get tickets" — now use dark ink on the bright accent (>7:1); the footer's
  #64748B text/links (3.97:1) are #94A3B8 (~7:1) and the #475569 affiliate
  line is #8B98A9.
- Keyboard: all nine role="button" divs got tabIndex + Enter/Space
  activation (shared KB_CLICK); the horizontal events strip is a named,
  focusable region (scrollable-region-focusable fix); search input has a
  persistent accessible name with the placeholder demoted to hint.
- Map pins now pass title (Maps' supported accessible-name API) — every
  pin was an unnamed role="button" to screen readers; zoom is the only
  Google control (defaultUI already disabled) and the drawer list remains
  the keyboard path. Lightbox photos describe their place.
- New axe e2e gate: /, /privacy, and a guide page must have ZERO critical
  or serious violations; plus a keyboard-journey test (skip link → search →
  landmarks). Full suite 24/24.

## v5.37 - one interruption per session + real dialog semantics
- Prompt coordinator: at most ONE interruptive surface per session
  (sessionStorage wf_interrupted). The intro claims it or nothing does; the
  giveaway popup only fires after the visitor has actually received value
  (results rendered or a place opened — wf_value_seen), never alongside
  onboarding, and queues politely (20s retries) while any dialog is open.
  Existing giveaway frequency rules (entered/3-day snooze/once daily) kept.
- Deep links now ALL own their visit: ?q, ?go, ?place, ?list, and ?exp each
  suppress the intro (previously only ?q did — arriving at /?go=map got a
  greeting stacked on the map).
- Install nudge is rate-limited to once every 3 days (was: every visit from
  the 2nd on, until dismissed). It and the location notice remain
  non-blocking inline banners.
- Dialog semantics: intro, giveaway, giveaway rules, auth, account, and
  recovery all have role="dialog", aria-modal, an accessible label, initial
  focus, a trapped Tab loop, Escape-to-close, and focus restoration
  (shared useDialogFocus hook). Every other sheet (lightbox, cuisine,
  experiences, dice, hook detail, lists, radius, menu, weather) closes on
  Escape via a z-ordered chain.
- New e2e gates: first visit shows the intro and NOTHING else for 33s+
  (the audit's stacking bug, replayed); ?go visits get no greeting; Escape
  closes and restores focus; Tab can't leave the dialog; auth modal has
  full semantics.

## v5.36 - numbered guide titles deliver their count, enforced at build
- DRAFT FOR OWNER REVIEW: 4 new Sarasota picks (Myakka River State Park,
  Sarasota Jungle Gardens, the Legacy Trail, the Celery Fields) and 6 new
  Orlando picks (Kennedy Space Center, Blue Spring in manatee season,
  Wekiwa Springs, Leu Gardens, Mount Dora, East End Market) bring
  "10 Best Things to Do in Sarasota" and "12 Things to Do in Orlando That
  Aren't Theme Parks" up to their promised counts. Same structure and
  voice as the existing entries; every place is real, established, and
  operating. Review before treating as published editorial.
- check-guides.mjs now fails the build when any guide title starting with
  a number doesn't deliver exactly that many picks (year-leading titles
  like "2026 Guide" can't be misread — counts are 1–2 digits). Verified:
  breaking a count breaks the build.
- check-guides.mjs is now actually part of prebuild — it existed but
  nothing ran it.

## v5.35 - deep links finish the job, and the loader mismatch is dead
- THE live hydration bug, found and fixed: the v5.32 contextual loader
  computed "Friday evening" from new Date() during render. The ISR shell
  can be an hour stale, so server and client disagreed → React 418/423 and
  a full client re-render on real visits. The moment phrase now arrives
  from post-mount state; both sides render the generic line first. Caught
  by the clock-skew e2e test once the app rendered fully under test.
- /?go=favorites now lands on Saved (alias added — bridge pages sent
  go=saved, but the natural URL form 404'd to the generic feed).
- app/p/[id]/page.js share metadata: stale wayfind-xi.vercel.app replaced
  with the shared SITE_URL constant. check-canon.mjs now scans ALL of app/
  and lib/ for the stale domain — it lived in p/[id] for months because
  the gate only read home.js and layout.js.
- New deep-link e2e suite: every bridge page (/events /map /coupons
  /favorites /itinerary) must show its promised screen, /?q= must fire a
  real Places search with the query and consume the param, two guide CTAs
  must hand off to a search for the promised place, and /p/<id> must
  resolve the place through the app (not just echo metadata).
- test:e2e builds with a placeholder Maps key so the UI renders under
  test; remote calls 403 and the tests assert outbound requests, not data.

## v5.34 - security headers: A-grade set enforced, CSP in report-only
- next.config.js now sends X-Content-Type-Options: nosniff, X-Frame-Options:
  SAMEORIGIN, Referrer-Policy: strict-origin-when-cross-origin, and a
  Permissions-Policy locking camera/microphone/payment (geolocation stays
  self — core feature) on every route; X-Powered-By is gone.
- Content-Security-Policy ships as Report-Only first. Allowlist built from
  the code's real browser-side origins: Maps/Places JS + tiles + Roboto
  fonts, Places photos (googleusercontent/ggpht), PostHog + asset host,
  Supabase (https + wss), open-meteo weather, Stay22 LinkSwap. Includes
  frame-ancestors 'self'. TODO(csp-enforce) marks the flip to enforcing
  after a clean report-only period in production.
- Deliberately NO HSTS includeSubDomains — subdomain HTTPS audit is an
  owner task first. The PROTECTED vercel.app→gowayfind.com redirect is
  untouched (check-canon still green).

## v5.33 - hydration is deterministic: storage-backed state loads after mount
- Root cause of the live React errors 418/423/425 (July 2026 audit, Phase 1):
  thirteen useState initializers in app/home.js read localStorage (and
  window.location.search) during render. The server rendered the empty
  fallback, a returning visitor's first client render produced real data,
  and React discarded the whole SSR tree. All of them (liked, disliked,
  likedItems, dislikedItems, sharedItems, savedCoupons, hookLikes,
  placeComments, signals, myVotes, signupDone, debugOn) now start at the
  same deterministic fallback on both sides and hydrate from storage in one
  post-mount effect. No persistence path clobbers stored data (verified:
  every setItem site is an event handler or read-modify-write merge).
- New e2e gate (Playwright + npm run test:e2e): loads the production build
  and fails on ANY hydration warning or console error. Covers fresh visitor,
  returning visitor with populated localStorage, ?debug=1 URL params, a
  +6h clock-skew run that simulates a stale ISR shell, and /privacy.
  Environment-only noise (keyless Maps/PostHog/Supabase, degraded /api
  routes) is filtered by origin, never by our own page's errors.

## v4.06 - fix crashing Share button on Top 10 list cards
- PlaceCard share button called addShared() and referenced giveawayMark from
  a scope where neither existed, throwing ReferenceError on every tap: no
  copy, no toast, no giveaway credit. This is why sharing did nothing.
- Share now uses module-level shareLink with a real "Link copied" toast, and
  giveaway credit + shared-list add are passed in via a new onShareCard prop
  from the parent scope where those functions live. Fixes giveaway entry.

## v4.05 - collapsed pill label fix
- CATEGORIES entries carry the emoji inside label with no icon field; the
  collapsed map pill concatenated the missing field as "undefined". Label
  renders alone now.

## v4.04 - version and diagnostics on the public footer
- The build version now shows at the bottom of home next to Privacy/Terms,
  visible signed out. Five taps on it opens the auth diagnostic (session
  state, URL params, event log) with the build id in the readout.
- Account-sheet version line reuses the same shared diagnostic.
- Lesson encoded: deploy verification must never require being signed in.

## v4.03 - honest duplicate-signup message
- Signup against an existing email no longer shows the fake "check your
  email" message. Supabase returns a user with empty identities in that
  case; the app now detects it, says the email already has an account,
  and flips the form to sign-in.

## v4.02 - collapsible map menu
- Chevron under the map menu collapses it to a slim pill showing the active
  category; tapping the pill expands it back. Session-local (always starts
  expanded for discoverability). map_menu telemetry tracks usage.

## v4.01 - dice hero card opens the roll
- The dice hero card routed to the old Surprise flow, so the rolling-die
  experience never fired from it. It now opens the Pick for me sheet: big
  die, purple spin, saved roll history. dice_card telemetry added.

## v4.00 - refresh signout fix + on-device auth diagnostics
- Root mechanism: a burned one-time auth code left in the URL (from the
  email confirmation opening in Safari) replays on every refresh; the failed
  exchange tears down the valid stored session. Boot now strips auth params
  from the URL after they are consumed, killing the class permanently.
- Auth event ring buffer (last 12, timestamped, on-device) + 5 taps on the
  version line shows live session state, URL params, and the log.

## v3.99 - Viator env unification + privacy page
- Legacy AFFIL.viatorPid now reads NEXT_PUBLIC_VIATOR_PID: one Vercel paste
  lights the Tickets button AND the Find tours & experiences row, tracked.
- /privacy page: honest data practices + FTC affiliate disclosure + rank
  independence statement. Linked from the auth modal and account sheet.
  Affiliate network reviewers check for this; it was a decline risk.

## v3.98 - email typo autofix at sign-in
- Unambiguous email typos (.con/.cmo/.ocm/.comm, gmial/gamil/gnail,
  hotmial, iclod/icoud, yahooo) auto-correct on submit with a "fixed a
  typo, tap again" toast. Five-second-test polish: tourists fat-finger
  on phone keyboards; the app absorbs it instead of erroring.

## v3.97 - signup counts in the daily digest
- Digest now leads with signups: confirmed of total (+new in 24h), via a
  service-role-only user_stats SQL function (auth.users is not reachable
  through the REST API otherwise). Fail-soft: without the function or key
  the digest still sends and says what is missing.

## v3.96 - dual-session signout fix (auth flow)
- Root theory: signup confirmation links open in Safari and sign in THERE,
  seeding a second live session beside the PWA; refresh-token rotation then
  makes the two sessions invalidate each other = random signouts.
- Standalone-aware signup copy: installed-app users are told the email link
  opens Safari and to return and sign in with password here.
- Removed unreachable sendMagicLink (no UI caller; same stranding hazard).

## v3.95 - premium GlowPin app icon
- New launcher icon from the GlowPin artwork: pin body measured and centered
  at 62% fill, black full-bleed (iOS rounds corners), subtle saturation and
  contrast lift. Overwrites icon-192/icon-512 in place (zero wiring changes)
  plus a proper multi-size app/favicon.ico that Next auto-serves.

## v3.94 - owner-only curation signal
- communityBoost is now owner-only: places liked by the owner account get
  +4 globally; community likes carry zero rank weight by design. The
  place_signals view shrinks to just owner-liked place_ids.

## v3.93 - curator likes rank globally + telemetry identity
- place_signals view (counts + curator flag, no user data) feeds a
  communityBoost at four rank sites: curator-liked +4 (below FEATURED tiers),
  community likes up to +2. Dark until the view is created in Supabase.
- Your like still demotes in your own map Top 10 for variety while boosting
  for everyone else.
- posthog.identify on sign-in so founder testing can be filtered from real
  user metrics before launch.

## v3.92 - player art returns + Disney family fallback for fireworks notes
- WC card: illustrated player cutout back (speck-cleaned, single component,
  feathered edges); ball rests on his head between bounces, geometry computed
  from the cutout pixels; bounce tightened to a header rhythm (-26px).
- wayfindNotes family fallback: any name containing disney/universal that
  lacks its own entry inherits the resort-level schedule note, so every
  variant, water park, hotel, and Disney Springs answers the fireworks
  question instead of showing nothing.
- Animal Kingdom explicit note: the one Disney park with no fireworks.

## v3.91 - resort umbrella pages route to park fireworks
- Walt Disney World Resort and Universal Orlando Resort pages (the entities
  tourists actually land on) now carry Insider Notes naming each park
  nighttime show and linking the official calendar for today's times.

## v3.90 - SeaWorld notes fix + player art removed
- Fixed duplicate "seaworld orlando" key in WAYFIND_NOTES: the later key was
  silently overriding the Ignite fireworks entry. Merged into one array, so
  the fireworks link AND the six insider tips all render.
- World Cup card reverted to the gold stick-figure juggler per founder call;
  wf-player.png removed from the bundle. One-line change to bring it back.

## v3.89 - map menu unified with home + player art on WC card
- Map now shows the same CategoryMenu as home (home untouched), always
  visible, neutral until a tile is tapped; a Search tile in the row drops the
  search field down. Floating loupe removed; top card spans full width.
- FIFA/Events toggle stacked vertically; Top 10 label chip removed (pins
  still load silently); pin legend moved to the bottom-right corner; compass
  nudged to 292 to close the gap.
- World Cup card: illustrated player cutout (white background removed via
  border flood fill, feathered edges) replaces the stick figure; ball keeps
  the keepy-uppy loop.

## v3.88 - CRITICAL: fix boot crash + diagnostic error boundary
- Fixed app-wide crash on load: the v3.80 mapPool effect referenced keyMissing
  in its dependency array ~625 lines before the const was declared. React
  evaluates deps in source order on first render, so every boot threw a
  temporal-dead-zone ReferenceError into the error boundary. The env check is
  now inlined and the dep removed (env is a build-time constant).
- Error boundary upgraded: crash screen now shows the build id and the actual
  error message under the Reload button, and reports app_error (message +
  top of stack + build) to PostHog. Runtime failures are no longer invisible.

## v3.87 - Parc Soleil owner photos + specific fireworks rooms
- New WAYFIND_PHOTOS layer: owner-shot photos prepend to the Google gallery
  for matched venues, with honest attribution (lightbox says Photo: Wayfind,
  never falsely credits Google). Seeded with three Parc Soleil shots (garden
  walk, tennis/pickleball court, basketball court), compressed to ~200-440KB.
- Fireworks tip upgraded with owner rooms: Tower 100 rooms 11423/11424/11425
  face Disney directly; Tower 200 NW high floors also carry the line.

## v3.86 - affiliate ticketing layer (dark launch)
- lib/affiliates.js: Viator/GetYourGuide deep links keyed off env partner IDs
  (NEXT_PUBLIC_VIATOR_PID / NEXT_PUBLIC_GYG_PID). Returns null without an ID,
  so nothing renders until approval lands: paste ID in Vercel, redeploy, live.
- Detail action dock: "Tickets & tours" button beside Directions on ticketable
  attraction types only (attractions, theme/water parks, aquariums, zoos,
  museums; never restaurants or green parks), with built-in FTC commission
  disclosure and tickets_out telemetry.

## v3.85 - auth diagnostics + PWA session hardening
- Every auth state change (SIGNED_IN/OUT, TOKEN_REFRESHED) now lands in PostHog
  as auth_event, making the ~30-minute signout cadence measurable data.
- Foreground re-sync: when the home-screen app wakes from iOS suspension, the
  session is checked immediately so expired tokens refresh instead of drifting
  to a signout.
- Google-in-PWA remains hidden by design (v3.65): iOS strands the OAuth session
  in Safari. First-party email accounts are the path; delivery fix is Supabase
  SMTP config (Resend), not code.

## v3.84 - like = minus for you, plus for others (phase 1)
- Liked places take a -8 demotion in the personalized map Top 10: discovery
  leads for the user who already experienced them, while the taste profile
  still boosts the TYPE (more like this, minus this exact one). Demote, never
  hide: favorites resurface when nothing better is nearby, and explicit
  category browsing is untouched.
- Plus-for-others half queued: likes are private by RLS design, so community
  like-counts need a counts-only SQL view + rank hook; ships with the
  tracking-verified batch alongside the comments-based member signal.

## v3.83 - Discovery Cove curated note
- Discovery Cove joins the gems rail with a hand-written note (all-inclusive
  capped swim day, the opposite of a rides park), fixing its type-driven
  high-energy miscopy at the source. Dice FAB queued next.

## v3.82 - card variety, white ranked box, dice effect, park fireworks, boost rebalance
- Ranked-box text is now white on every themed list (single shared renderer =
  global rule); orange stays as the tint and border only.
- pickReason rotates three sentence skeletons seeded by place + rank, and the
  theme-park bank doubled to four verdicts: adjacent cards no longer mirror.
- SeaWorld featured boost 14 -> 6: the old thumb-on-scale that ranked SeaWorld
  properties above Disney and Universal in Top experiences.
- Purple dice special effect: while a roll animates, a spinning purple die
  floats in the lower corner.
- Fireworks/nighttime-show notes with official schedule links added for Magic
  Kingdom, Epcot, Hollywood Studios, SeaWorld, Universal Studios, and Epic
  Universe: show names stated, times deferred to todays official schedule so
  nothing goes stale.

## v3.81 - FIFA map chip + Top 10 copy fixes
- FIFA chip beside Events on the map (only during the tournament, auto-removes
  after the July 19 final): shows watch-party-fit venues only, ranked by the
  same worldcup fit + curated boosts the hero card uses, from already-loaded
  pools (zero new searches). Pin previews now work in FIFA mode.
- The #1 "Ranked" box no longer repeats open-now/distance from the body line:
  it carries judgment + review depth only. Intra-card duplication gone.
- Theme parks (amusement/theme_park types) get their own verdict pairs instead
  of indoor-entertainment copy: no more "rainy-day activity" on outdoor parks.
- Top 10 Experiences header no longer claims a fixed composition (two parks,
  one theater); now honest and dynamic-safe.

## v3.80 - map compass + neutral all-category pool
- Compass button on the map (below Events): tap requests iOS Motion permission,
  needle counter-rotates so N stays true as the phone turns; tap off. Heading
  writes straight to the element (no re-renders, no battery tax). Denied or
  unsupported devices get a clear toast. Auto-stops when leaving the map.
- Neutral map now fetches an all-category pool on cold open (6 searches, 3-day
  cache, per approved trade-off) so the Top 10 mixes every category instead of
  leaning on whatever Home loaded. Fires only with a location, only in neutral
  mode, merges progressively.

## v3.79 - map: neutral Top 10 default, collapsed menu, Events toggle, taste profile
- Map now opens neutral: no category selected, submenu collapsed. Slim category
  chips (none active) expand into the full shared menu on tap. Home unchanged.
- Neutral pins show a personalized Top 10 across everything loaded, ranked by
  Wayfind Score + featured/gem boost + the new on-device taste profile.
- Taste profile v1: every place interaction routed through logEvent bumps that
  place type in localStorage (per user, per device); tasteBoost is capped at +3
  so taste tailors, never hijacks. Applied only to the map Top 10 for now.
- Places/Events pair replaced by a single Events toggle (tap on, tap off).
  "Top 10 near you" pill labels the neutral mode.
- Parc Soleil owner tip added: Tower 200 northwest-facing for the direct Disney
  fireworks line; ask for a high floor.

## v3.78 - ranking trust fix, share removed from cards, Eggs Up Grill featured
- Fixed the v3.74 regression Gabe caught: the flat +6 gem boost let Helena (a
  nightlife gem whose own note says the kitchen is not the star) outrank Kekes
  in Breakfast. Gem boost is now a +2 nudge with per-gem override; Helena is 0.
  Two fixtures lock it (68 total).
- Share button removed from feed cards and map-pin cards per decision; sharing
  remains on the place detail page (deterministic copy-first) and hero cards.
- Eggs Up Grill added to WAYFIND_FEATURED (+8): rides near the top of breakfast
  wherever Google returns it.

## v3.77 - WC card: juggling player replaces the rolling ball
- Right side of the World Cup hero now shows a gold pictogram-style player
  (Olympic-pictogram aesthetic, matches the theme) doing keepy-uppies: ball
  kicks up fast, falls with gravity easing, body dips on foot contact, loops.
  Rolling-ball animation removed. Link row gains wrap + right padding so text
  never underlaps the figure on small screens. Pitch stripes and gold pulse kept.

## v3.76 - session-fresh community posts
- Comment Save now refreshes the auth session at post time and writes with the
  fresh identity, eliminating the stale-token/RLS failure class. If the session
  is truly gone, it opens the sign-in modal with a clear message ("Session
  expired - sign in and tap Save again") instead of failing cryptically. The
  local device copy still saves first, so nothing is ever lost.
- Verified lib/supabase.js already sets persistSession + autoRefreshToken;
  remaining re-login causes are environmental (private tabs, Safari vs PWA
  storage split, multi-device refresh-token rotation, dashboard session limits).

## v3.75 - deterministic share (copy-first, sheet as bonus)
- shareLink no longer depends on navigator.share behaving: every tap copies the
  link inside the gesture (visible "Copied" confirmation, cannot silently fail)
  while the native sheet fires in parallel when iOS shows it. Credit fires once;
  a copied link is a legitimate share regardless of the sheet. Rescue/watchdog
  removed as obsolete; share_path telemetry kept (copied, native_called/ok/
  cancel/reject/throw).

## v3.74 - three verified gems: Se7en Bites, Hen & Hog, Deli Desires
- Se7en Bites (Milk District): MICHELIN Guide chip (verified on guide.michelin.com),
  Triple D tournament champion note. Invisible before: Thu-Sun only, closes 3pm,
  radius edge.
- The Hen & Hog (Winter Park): chef-driven Southern comfort, the mac and cheese
  note. Invisible: ~170 reviews + distance.
- Deli Desires (Mills 50): hidden takeout-window Jewish deli, Michelin-trained
  chef, NYT 36 Hours nod in the note (chip withheld: primary source not fetched).
- gemFor gains a contains rule (8+ chars) so "The Hen & Hog" and "Hen & Hog"
  both resolve. 3 new fixtures (65 total).

## v3.73 - unique finds, verified awards, daily digest cron
- New Unique finds rail (mid-feed): 14 curated gems Google prominence buries
  (Twenty Pho Hour, Domu, Bayridge Sushi, Ceiba, Museum of Illusions, Mathers,
  Yalaha Bakery and more), each with a hand-written note and area. Zero passive
  cost: static render; tapping a gem runs ONE cached findPlace and opens detail.
- Awards seeded verified-only (Twenty Pho Hour MICHELIN Guide 2026, Domu Bib
  Gourmand 2025) as gold chips on gem cards; expansion via the quarterly refresh.
- Curated gems now get a featuredBoost (+6) wherever Google returns them.
- Sports & Social WC note gains the smoke cannons + Pointe Orlando freebies.
- /api/cron dispatcher + vercel.json (daily 7am ET): health canaries (homepage,
  OG, weather), 24h Supabase counts, Nov 1 draw + quarterly awards reminders,
  digest emailed via Resend to gabrielpereira@me.com when RESEND_API_KEY is set;
  degrades to JSON logs without keys. CRON_SECRET guards the endpoint.
- 5 gems fixtures (61 total).

## v3.72 - every place share gets its unique card + hook
- Feed-card and map-pin shares pointed at the homepage URL, so recipients saw the
  generic site card instead of the per-place card built in v3.60. All place
  shares now use the per-place link.
- New hook line: the place AI decision blurb travels with the share (hk param,
  capped 110 chars), renders as a quote on the OG card under the name, and leads
  the link-preview description, so the recipient sees what it is and why to go.
  Name font steps down when a hook is present so both fit the right column.

## v3.71 - WC card identity + placement, copy de-repetition, park fix
- World Cup card animation is now soccer-specific: faint pitch stripes and a
  small ball rolling along the card bottom; the July4-style rings and sweep are
  gone. Gold pulse kept, motion stays restrained.
- Placement follows the fixed knockout calendar (dates locked even though teams
  are not): match days (Jul 4-7, 9-11, 14-15, 18-19) render the card on top;
  off days (Jul 8, 12-13, 16-17) move it mid-feed after the first three results.
  Three fixtures lock the calendar (56 total).
- placeKind bug: venues typed plain "park" matched no nature check (the list only
  had underscore variants) and fell through to the waterfront NAME match, giving
  parks restaurant copy ("relaxed meal..."). Plain park type now maps to nature.
- pickReason de-repetition: verdicts, review-strength phrases, and the weather
  prefix now come from variant banks seeded by place + rank, so same-kind cards
  on one list read differently. "close by" replaced with the actual distance.
  whyFirst no longer shares "big review strength" wording with the body line.

## v3.70 - share diagnostics + rescue
- Every share attempt now reports its branch to PostHog as a share_path event:
  native_called, native_ok, native_cancel, native_pending (sheet never settled),
  copy_reject/throw/nonative/rescue. A silent failure is now diagnosable.
- If the native sheet hangs without appearing, a small note offers "tap share
  again to copy" and the next tap within 15s copies directly. Deliberately NO
  auto-fallback timer: an open sheet and a hung sheet look identical from code,
  and auto-copying would re-create the cancel-counts-as-entry bug.
- Feed-card copy fallback now also shows the "Link copied" toast (label flip
  alone was easy to miss).

## v3.69 - World Cup card copy: curated + differentiated
- New lib/wc.js powers the World Cup list. Hand-curated copy and badges for the
  confirmed venues (Sports & Social, Toms Watch Bar, Stadium Club/Caribe Royale,
  American Social, The Wharf at Sunset Walk, Yard House, Divina Carne, Eskina,
  Adega Gaucha), each answering "why watch here instead of elsewhere."
- Everything else gets a signal-driven generator (sports bar / pub / bar /
  Brazilian / Latin / steakhouse / food-first / cafe archetypes) with guaranteed
  in-list uniqueness: no two cards share body copy until a bank is exhausted.
- Evidence rules enforced by 8 new gate fixtures (53 total): the generator never
  claims "watch party" (curated evidence only), banned generic phrases are dead,
  brazil venues get Brazil framing, badges are selective (one max: Best for
  Brazil fans, Big screen energy, Sports bar vibe, Upscale watch dinner,
  Family-friendly, Best food-first pick, Closest strong option).
- Fixed a name-normalization bug the new fixtures caught pre-ship: "&" now maps
  to "and" so curated names like Sports & Social match.
- Rest of the app (feed, other lists) unchanged; WC list only.

## v3.68 - share integrity + community sign-in flow
- Giveaway/share credit no longer fires on tap. shareLink gained an onShared
  callback that fires only when the native sheet completes or the link is
  actually copied; cancelling counts nothing. All 10 share buttons (app, lists,
  hooks, holiday + World Cup cards, place cards, detail, map pins) moved their
  logEvent/giveawayMark/addShared into it. Tap-and-cancel can no longer farm
  sweepstakes entries.
- Community takes: Save while signed out now opens the sign-in modal (text kept,
  private copy still saved) instead of silently saving device-only.
- Post failures now show the real error reason in the toast instead of a generic
  message, so RLS/auth/network causes are visible on-device.

## v3.67 - honest naming + decision copy
- Renamed the localfav experience: page title Local Favorites -> Top Rated Near You,
  badge Local favorite -> Crowd favorite, subtitle now "Highly rated nearby spots
  with strong review volume, ranked by fit." Stops overstating what the data proves.
- Rewrote pickReason and whyFirst into decision copy: best-for verdict + a real
  "skip it if" per kind, and a judgment lead on the #1 line ("the safest
  crowd-pleaser here ... Not the move if you want ...") instead of a number dump.
- Removed filler phrases: one to keep on the list, dependable table, worth a closer
  look, more reviews behind it, rated a notch above.

## v3.66 - World Cup watch-party hero card
- New hero card on the home page, live June 11 through the July 19 final (auto
  clears after). Gold/green championship theme, restrained ring motion mirroring
  the July 4th card render so it cannot break. "See the watch parties" opens a
  ranked list that favors sports bars / watch-party venues (soccer-bar fit
  scoring) with any featured spots boosted; runs on-demand, cached 3 days.
  Links out to the FIFA schedule/tickets and to watchWC for per-game lookups.
- Note: list ranking now also honors featuredBoost, so curated venues rank up.

## v3.65 - fix sweepstakes sign-in in the home-screen (PWA) app
- Google sign-in uses an OAuth redirect that iOS runs in Safari, so in the
  home-screen/standalone app the session never returns and sign-in appears to do
  nothing. In standalone the modal now hides the Google button and leads with
  email/password (no redirect, works in the PWA), with a note that Google needs
  Safari. Non-standalone (Safari) is unchanged.

## v3.64 - two-search feed + debounce
- Feed now runs at most TWO Google searches per screen (broad + one context
  subfilter: meal-by-time for food, first subfilter otherwise), merged. ~67% fewer
  searches than the old 6-search fan-out, with the variety back. Specific subfilter
  taps stay a single search.
- Added a 300ms debounce so rapid category/filter switching no longer fires (and
  bills) searches you immediately abandon - a real driver of the spike during
  testing. Only the final selection searches.

## v3.63 - major cost cut: kill the search fan-out
- The feed fired 6+ Google Text Searches per screen load (one broad + one per
  subcategory), the dominant cost driver. Now it does ONE search per load.
  searchPlaces already returns up to 20 places, so the feed stays full; each
  subfilter still runs its own single search when tapped. ~80% fewer searches
  per load. Combined with the 3-day search cache and hooks cache, this is the
  real reduction.
- Trade-off: the "All" view shows ~20 top places per category instead of ~40
  blended across subcategories. Sub-filters unchanged.

## v3.62 - fix share button doing nothing
- shareLink was async and, when the native share sheet failed, returned before
  the copy fallback, so a failed share did nothing. Rewrote it: fire the native
  sheet synchronously (iOS requires this inside the tap), and on any failure or
  when unavailable, fall back to clipboard (with legacy execCommand fallback) so
  the button always responds. AbortError (user cancels the sheet) is respected.

## v3.61 - hooks cross-session cache
- The AI hooks (Claude) re-billed on every place-set change with no persistence.
  Added a localStorage cache keyed on place set + time-of-day, 3h TTL, so returning
  users and repeat locations reuse hooks instead of re-generating. Keeps context
  fresh (refreshes across morning/afternoon/evening/night), cuts repeat AI spend.

## v3.60 - dynamic share cards use the pin/road art
- Place, list, and weather share cards (/api/og) now use the pin+road artwork as
  a full-bleed background with text on the right, refined type. Background is
  embedded (no runtime fetch). Robust fallback on any render error is intact.
  System font used; exact logo typeface deferred until the edge render is
  confirmed (font embedding failing would break all cards to fallback).
- Logo: image 1 exported as RGB (no transparency), so kept the transparent logo
  already in v3.59, which is the same mark. Real-alpha export can swap it.

## v3.59 - native share card + updated logo
- Replaced the share/OG card with the native landscape artwork (1200x630, no
  compositing). Replaced wordmark.png with the updated logo, background made
  transparent so it sits clean on any surface. Cache-busters: OG v11, wordmark v2.

## v3.58 - search cache extended to 3 days
- QCACHE_TTL_MS 4h -> 3 days. Cuts repeat Google search billing across the main
  feed, the suggested feed (its searches ride the same cache), and named
  searches. Cache size kept at 80 to avoid phone-storage overflow. Within
  Google terms (30-day cache allowance); open-now still computed live.

## v3.57 - share card lockup rebuilt from brand assets
- Wordmark lockup redone using the real brand assets: wayfind from wordmark.png
  (carries the orange i-dot), LET set in Poppins beside it on one line, IT below,
  iconic pin.png beside IT, road under. Pin and tagline unchanged. OG v10.

## v3.56 - share card: sharp landscape, fixed crops
- Rebuilt the landscape card so it stops clipping. Pin cropped at the glow fade
  (no cut rings), radiating, on the left. Tagline and LET wayfind (orange i-dot
  intact) on the right. IT on the road across the bottom. OG cache-buster v9.

## v3.55 - share card: whole uncut poster
- Reverted the recomposition. The card is now the full poster placed uncut on a
  1200x630 black canvas, so no clipped glow rings, no dropped LET/IT, correct
  i-dot. Cost is black side bars (portrait source in a landscape slot). OG
  cache-buster v8. Full-width requires a natively landscape render.

## v3.54 - share card cleanup
- Rebuilt the 1200x630 share card: pin cropped above the LET line (removes the
  stray letter-tops artifact) and the road restored beneath the wordmark.
  Clean band-based crops on pure black, no bleed. OG cache-buster bumped to v7.

## v3.53 - new social share card
- Replaced the site share/OG card with a landscape 1200x630 recomposition of the
  new "Not sure what to do? Let wayfind it" poster: pin left, tagline and
  wordmark right, on black, using the original rendered elements (no font
  substitution, nothing cropped). Bumped the OG cache-buster to v6 so platforms
  refetch. Portrait original kept for vertical placements.
- Note: per-place/list shares still use the dynamic /api/og card; unchanged.

## v3.52 - category-aware AI copy + flatter comment section
- Fixed the food-framed copy on non-food places (e.g. a fireworks viewing area
  told to "skip this for food"). The insight prompt hardcoded food nouns and a
  food skip example regardless of category; the kind flag only changed one minor
  field. Voice, skip example, and the signature reference now follow the
  category, so attractions read as attractions.
- Flattened the Community Takes section from three nested bordered boxes to one
  clean card by removing the outer wrapper card and the inner "Add yours" box.

## v3.51 - loader hang, Featured pill, decision-framed card copy
- Home "Reading the moment" could hang: openSuggested() nulled the feed on every
  Home tap, forcing the spinner even with cached data, and the blend is slow on a
  cache miss. Switched to stale-while-revalidate: the last feed stays visible
  while it refreshes; spinner only on a true first load.
- Featured pill: icon was the same star as Local favorite. Changed Featured to a
  distinct medal icon in both the card badge and the FeaturedTag.
- Featured tap did nothing because no "featured" experience existed, so the
  handler no-opped. Added a Featured experience so the tap opens a real list of
  the highlighted spots near you.
- AI card copy: sharpened the /api/blurbs prompt to your voice - each line is now
  framed as a decision ("Best move if you want ...") rather than a description.
  Detail page already carries the full brief incl. "Skip it if ..." from
  /api/insight, so the decision lives on the card and completes on detail.
- Still open: card_impression. It needs a per-card viewport observer in PlaceCard
  firing to PostHog. Not rushing it into this batch; it is the next focused edit.

## v3.50 - PostHog analytics + decision-funnel events
- Installed PostHog (posthog-js dep + init in the app), gated on
  NEXT_PUBLIC_POSTHOG_KEY so it no-ops until you set the key. Autocapture and
  session replay on. Set NEXT_PUBLIC_POSTHOG_KEY (and optionally
  NEXT_PUBLIC_POSTHOG_HOST) in Vercel to turn it on.
- Routed every existing logEvent through PostHog too, so all current events
  (search, detail_open, share, save, directions, etc.) flow to both Supabase
  and PostHog. Supabase events kept as-is.
- Added the missing decision-funnel events: screen_view (on every screen change,
  which also covers events/favorites/itinerary tab opens and page-drop-off),
  map_pin_selected, result_count_shown, filter_changed.
- Not added this build: card_impression. It needs viewport observation per card,
  and it touches the same card render as the AI Decision Cards, so it is bundled
  into that next build rather than editing the cards twice.
- Correction on record: the earlier "giveaway user_id is null" claim was wrong.
  In-app shares use the component logEvent, which sets user_id when signed in, so
  the draw works once the events table exists.

## v3.49 - honest comment save (reviews persistence)
- The comment save claimed "posted" instantly, before the server write
  resolved, and the Supabase upsert had no error branch, so a failed write
  silently pretended to succeed. That is why a review looked saved but was gone
  on return. Now it says "Saving..." then confirms only on success; on failure
  it says it saved on-device only and logs the real Supabase error to the
  console, so the actual cause is visible.
- This surfaces the failure honestly but does NOT itself make reviews persist.
  The real fix is provisioning the comments table: run comments.sql AND
  schema.sql in the Supabase SQL editor. Until the table exists, server writes
  fail and reviews only live on the device that wrote them.

## v3.48 - "Why ranked #1" on Top 10 pages
- The featured (#1) card on every Top 10 / holiday list now shows an explicit,
  honest "Ranked #1" callout computed against the whole list: rating lead,
  review-count lead, open-now, and distance. Only facts already in the place
  data, no invented claims. First concrete piece of the trust/ranking work.
- Not yet built, pending your call: the full card copy engine (why go / best
  for / skip if / timing / confidence) and intent-specific labels. Flagged that
  the reasoning-copy quality hinges on a template-vs-AI decision, and that some
  requested labels (Official show, Parking nearby, Crowd warning) are not in
  Google data and would be fabricated -- those need an editorial layer, not a
  generator.

## v3.47 - itinerary menu cleanup + map search on the map
- Itinerary showed two menus: the old category pills and the newer tile menu.
  Hid the old pills on the itinerary (and its trip detail), leaving only the new
  CategoryMenu.
- Map search: moved the magnifier out of the header and onto the map as a
  floating top-right button, and narrowed the map menu to give it a corner to
  sit in. Reclaims the header row so the map is taller. Placement is an
  estimate; confirm after deploy and I will nudge if it overlaps the menu.
- Not done: restyling the itinerary trip detail (image 2) to the Top 10 card
  style (image 3). Trips are user-ordered lists with manage actions (visited,
  move, remove, notes) that the Top 10 list does not have, so it is a real
  redesign, not a swap. Scoped for next, pending one decision below.

## v3.46 - weather moved server-side + resilient chip
- Root fix attempt for missing weather. The browser called Open-Meteo directly;
  a network filter or content blocker can silently block that one call while
  Google and the rest still work, which fits the symptom. Added /api/weather so
  the server fetches it and the browser only talks to your own domain, removing
  that failure mode. Matches how events and AI already route.
- Header weather chip was gated strictly on apparent_temperature (feels-like)
  and showed only that. It now shows whenever any temperature is present and
  falls back to the real temp if feels-like is absent, so a partial response no
  longer hides the chip.
- Added a fallback that derives current conditions from the first hourly reading
  if the response lacks a current block.
- Honest limit: I cannot reach Open-Meteo from my environment to confirm this
  resolves your specific case. If weather is still blank on v3.46, the cause is
  outside the app (Open-Meteo down, or blocked upstream), and the definitive
  check is loading the site on a desktop browser, DevTools > Network, filter
  open-meteo or /api/weather, and seeing whether it returns 200 or fails.

## v3.45 - hide Your Next Move, compact nav, map cleanup
- Hid the "Your Next Move" hero card behind a flag (one line to restore) so the
  Top 10 near you leads. Not deleted.
- Bottom nav made shorter (less padding, smaller icons/labels) to reclaim
  height, and every tab tap now scrolls to the top of the page, so Home lands
  at the top instead of wherever you last were.
- Map: menu overlay got a solid background (it was unreadable over the map
  after the v3.44 transparency change), and the Places/Events toggle and the
  legend were moved below the now-open sub-menu so it stops covering them.
  Offsets are estimates; confirm after deploy and I will nudge.
- Map now centers on your location at a moderate zoom instead of fitting all 85
  pins, which is what made it feel uncentered and overwhelming. Trade-off:
  distant pins sit off-screen until you zoom out. Zoom level needs your eyes.
- Not done this build: the Top 10 Events page. Events are not places and cannot
  reuse the Top 10 card layout, so that is a real build coming next, not a
  rushed patch.

## v3.44 - menu bubble removed
- CategoryMenu (home mood menu) no longer sits in a rounded, blurred floating
  card. Container is now transparent with square edges and flush padding, so it
  reads as part of the header instead of a bubble. Tile size left as-is: with 6
  tiles pinned to one line with no scroll, there is no room to enlarge them on a
  phone without forcing a scroll or a second row, which you said to avoid.

# Wayfind Changelog

Versioning starts at 1.0. Each shipped build gets the next number (1.1, 1.2, ...).
The running app shows the version in the footer ("Wayfind v1.0") so you can confirm
which build is live on Vercel. This file is the record so nothing gets lost.

## v3.43 - sweepstakes live now, holiday card 4-week lead
- Sweepstakes is live now instead of a teaser. Moved the start from July 4 to
  July 3 and aligned all three places that state the window so they stay
  consistent: the card's live gate, the Official Rules text, and the draw query
  (giveaway-draw.sql now counts from 2026-07-03). URGENT caveat unchanged: the
  draw still cannot pick a winner while share events log user_id = null, so the
  user_id fix must land before any real promotion of this live promo.
- Holiday card lead widened from 3 weeks to 4 weeks (28 days). A card now
  appears 28 days before each holiday and clears at midnight ending the holiday
  day (so it stays up through the holiday itself). Open question flagged: it
  currently triggers for all 11 federal holidays; if you want only "major" ones,
  tell me which and I'll filter.

## v3.42 - stuck-home bug, one-line menu, food subfilters, sweepstakes teaser
- Fixed the blank/stuck home screen that needed a refresh. The feed-load effect
  bails early when searchMode is on, but searchMode was not in its dependency
  list, so exiting search never re-fired the load and the feed stayed empty
  until a hard remount. Added searchMode to the deps; the effect is guarded and
  idempotent so it only ever re-fetches at most once more. Root cause, not a
  band-aid.
- CategoryMenu (the home mood menu) now fits on one line: the six tiles share
  the width and let two-word labels wrap under the icon instead of horizontal
  scroll, and the "›" scroll fade is gone. Selecting a category now auto-drops
  the sub-menu (it used to close it and require a "Filters:" tap); the "Filters:"
  label and toggle are removed. It just drops down, as asked.
- Food sub-menu: removed Brunch (it was redundant, breakfast already covers it),
  added Desserts.
- Sweepstakes card is now visible before it opens. It was gated behind
  giveawayLive(), which is false until July 4, which is why nothing showed.
  Added a 21-day pre-launch window; the card now appears in an "Opens July 4"
  teaser state and flips to live entry on the 4th automatically.

## v3.41 - code audit + missing Supabase schema
- Audit (static review; no live smoke test possible from here). Clean: tsc 0
  errors across all of app/, deploy gate passes, no TODO/dead-code markers.
- Found and provisioned FIVE Supabase tables the app reads/writes that no SQL
  ever created: events, likes, offers, saved_places, shared_lists. Only
  comments existed. Result was silent failure of cloud saves, likes, shared
  links, offers, and the giveaway's event log. New supabase/schema.sql creates
  all five with exact column shapes and RLS, idempotent, run once in Supabase.
- Found a second giveaway bug the table alone does not fix: every share logs
  the event with user_id = null, and giveawayMark only writes localStorage, so
  no share is tied to an account in the DB. The Nov 1 draw filters on user_id
  is not null, so the entrant pool is always empty. Needs a code fix (set
  user_id on share events); flagged, not yet changed.
- App code is byte-identical to v3.40; this build adds the DB schema file and
  the version bump. Required env for a working deploy, for the record:
  NEXT_PUBLIC_GOOGLE_MAPS_KEY (all place data), ANTHROPIC_API_KEY (AI copy),
  and the two NEXT_PUBLIC_SUPABASE_* keys (accounts/comments/saves). Minor: the
  SEATGEEK_CLIENT_SECRET and SIGNUP_WEBHOOK_URL env vars are read in code but
  missing from .env.local.example; signup/vote API routes log full entries
  (emails) to server logs.

## v3.40 - name-overlap fix, July 4 fit-ranking, varied card glow
- Fixed the save/share buttons covering long place names in list rows. The name
  and buttons shared the same space with nothing reserved; the name now keeps a
  right gutter so it wraps clean instead of running under the icons. No
  truncation, so full names like "V Pizza & Tap Room - Lake Buena Vista" stay
  whole. Same gutter applied to the featured card's top meta row.
- Holiday cards now rank by base quality + a bounded holiday-fit score +
  editorial pins, instead of raw wfScore. For July 4 the fit score rewards open
  water / lakefront / elevated open-sky spots (from name, Google types, and
  labels) and penalizes indoor/retail, and Lake Eola Park is pinned for the
  downtown Orlando show. Framework is in holidays.js (fitFor + pinFor); other
  holidays fall through to base ranking until their signals are added.
  Limitation on record: Google data can't confirm which park hosts a show, so
  fit ranks plausibility and pins carry the ground truth. Per-card taglines are
  still generic conditions copy, not fireworks-specific (separate change).
- Home-feed hero cards no longer share one identical bottom-right accent glow.
  Each card's glow corner is now chosen deterministically from its id, so a card
  is stable across renders but the feed reads as varied and intentional.

## v3.39 - K-Bob (Korean spot near Parc Soleil) insider tips
- Added K-Bob as owner-curated with an insider tip: corn dogs (get the full
  cheese, not the half-and-half "Original"), get the chicken sauced (Korean
  butter is what carries it), the vanilla tea with tapioca and brown sugar, and
  kid logistics (high chairs, toys, backpacks, kiosk ordering; tenders are the
  kid pick). No hard prices, per the durable-tip rule.
- Name is short, so tip is keyed across likely spellings (kbob, k-bob, k bob,
  kbop, k-bop) to attach regardless of Google's exact rendering. Featured boost
  added as exact-match keys (kbob, kbop): fires only if the full Google name is
  the bare "K-Bob"; a suffix like "K-Bob Chicken" will not trigger the boost
  until the exact name is confirmed and pinned. Name-matched, no coord gate, but
  "K-Bob" is distinctive so cross-location leak is not a real risk here.

## v3.38 - Disney Springs features + featured-boost key fix
- Added three Disney Springs spots as owner-curated: Cityworks (busy-table
  wait tip), AMC Disney Springs (dine-in / reserved-recliner tip, points to
  the AMC app for showtimes, cross-refs Everglazed), and Everglazed Donuts &
  Cold Brew. Each gets a featured ranking boost and a "Curated by Wayfind"
  insider tip. AMC keyed under two name variants ("amc disney springs" and
  "amc dine-in disney springs") to hedge Google's naming.
- BUG FIX: WAYFIND_FEATURED keys were written with spaces ("hilton orlando",
  "t-rex cafe", "seaworld orlando"), but featuredBoost normalizes names by
  stripping spaces/punctuation, so none of those keys ever matched, i.e. those
  three were getting no boost. Rekeyed to normalized form (trexcafe,
  hiltonorlando, seaworldorlando). Their boost now actually applies, which will
  nudge their ranking up where they appear.
- Deliberately did NOT hardcode "Supergirl now playing" on AMC. First-run films
  rotate every few weeks; a named movie in a static note rots fast and there's
  no live showtime feed wired in. The note points to the AMC app instead.
- KNOWN LIMITATION: Cityworks and AMC are chains. The name matchers have no
  coordinate gate, so these tips/boosts also apply to those brands' other-city
  locations. Low impact during the Orlando/Sarasota launch (users only see
  places near them), but the clean fix is a coordinate-gated note like Hilton
  Orlando uses, which needs the exact Google names. Verify on-device that each
  attaches; if AMC's tip does not show, send the exact place-header name.

## v3.37 - Top 10 categories lifted into their own explainer card
- The time-aware Top 10 category row (Food / Nightlife / Events from 2pm, Food
  / Experiences / Shopping before) was crammed as overlay text inside the 163px
  hero photo card, fighting the image for space, which is why it read weak.
  Pulled it out into a dedicated card under the hero pick: three tappable rows,
  each with an icon chip, title, and one-line descriptor, styled to match the
  curated Top 10 sheets they open. Behavior unchanged: each row still opens that
  category's ranked Top 10 (Events jumps to the tab).
- Added the explanation: a lead line telling people to pick by where they want
  to go, each opening the ranked Top 10 for that category, no ads or paid
  placement.
- Holiday gradient kept (carries the card's patriotic identity); the stacked
  fireworks motion left as-is pending a call on dialing it back.
- OPEN, not guessed: the general "best move / Top 10 near you" hero pick was
  left in place. If "no need for the c top 10" meant remove that and lead with
  the category card, it is a one-line change. And the "icon that goes to the
  right" note was cut off mid-sentence, so nothing was done there yet.

## v3.36 - provenance record maintained (doc-only, no app change)
- Appended a dated maintenance entry to PROVENANCE.md confirming the record is
  current as of the app state, now v3.36. Appended rather than editing the
  original v3.33 line on purpose: the record's evidentiary value rests on it
  being a contemporaneous, append-only log, so rewriting past entries would
  weaken it. The app is byte-identical to v3.35; only the footer/VERSION bump
  distinguishes the deploy, which lets you confirm the push actually landed on
  Vercel even though nothing visible changed.

## v3.35 - one comment room + working edit/delete + fireworks encore
- Community takes and the composer are now ONE card: an inset "Add yours"
  panel on top (visibly a write zone: darker background, its own border),
  everyone's posts flowing directly below it, yours where you just typed.
  Empty state invites the first tip.
- Edit fixed: the old handler filled a textarea in a different card below the
  fold, so nothing appeared to happen; the composer now sits above and Edit
  focuses it with the post loaded. Delete added with a two-tap confirm; it
  clears the server row, the local copy, and the composer. REQUIRES one SQL
  line (appended to supabase/comments.sql): the delete RLS policy; without it
  server deletes silently fail while local clears.
- Holiday card encore, additive: five twinkling sparks in gold, white, and
  red plus a slow diagonal light sweep, layered over the existing rings and
  glow.

## v3.34 - landing fix, hero-integrated Top 10s, holiday upgrades, row actions
- Landing bug fixed: ?place= share links opened the place but never cleaned
  the URL, so a shared link stuck in history reopened that place on every
  launch. The param is now stripped after consumption, same as ?exp=.
- Curated Top 10s moved INSIDE the hero card as a flat text row (no pill
  bubbles), time-aware: before 2pm Food / Experiences / Shopping; from 2pm
  until early morning Food / Nightlife / Events (Events jumps to the tab).
  The 2pm threshold is one constant if the founder meant a later hour. New
  Top 10 Nightlife composite: 5 bars and lounges, 3 live music, 2 late-night
  eats.
- Holiday cards now show 3 WEEKS before each holiday (fixtures updated;
  overlapping windows resolve to the nearest upcoming holiday by list order),
  and the card gained a house-style share button top-right, themed unfurl and
  giveaway credit included.
- Every list row (Top 10s, holiday, badge lists) now carries Save + Share
  icons top-right in the house circle style; shares credit the giveaway.

## v3.33 - provenance record (doc-only)
- PROVENANCE.md added: dated, factual record of creation timeline, sole
  authorship on personal resources, and the ownership chain into Wayfind LLC
  upon formation, expressly reserving the Work as a prior invention relative
  to any subsequent employment. Supporting evidence by design; the
  load-bearing items are the pre-start LLC + IP assignment, the copyright
  registration, and the prior-inventions schedule at onboarding.

## v3.32 - legal hygiene (notice layer)
- Proprietary LICENSE added (all rights reserved) and a copyright line in the
  footer. Copyright exists automatically on creation; these establish notice.
  The load-bearing moves live outside the repo: private GitHub visibility,
  the LLC + IP assignment, trademark knockout search, and ToS/Privacy/DMCA
  docs now that accounts, UGC, and a giveaway are live.

## v3.31 - the Annual Giveaway (Nov 1 draw) + chair-timing addendum
- Gold giveaway card on home, live Jul 4 through Oct 31 by date gate: win a
  3-night Hilton Orlando stay by sharing any 3 places or lists while signed
  in. Progress pill (X of 3 shared / entered), sign-in gated so it feeds the
  account loop, and a full Official Rules sheet behind "How it works":
  no-purchase, window, random draw ~Nov 1, ARV $600-900 with winner-pays-tax,
  18+ US, void-where-prohibited, and NOT-affiliated-with-Hilton/Apple
  disclaimers. Have counsel skim before the fall push; if ARV crosses $600
  the winner gets a 1099.
- Entry engine: every share surface now logs AND marks (the card-row share
  button was not logging at all; fixed). App-shares excluded. Server events
  are the source of truth; the on-device progress meter can undercount for
  multi-device users, disclosed in the rules. supabase/giveaway-draw.sql is
  the one-query Nov 1 draw (entrant pool + random winner).
- Phase 2 flagged for pre-October: referral-coded share links counting opens
  on distinct devices, the fraud-resistant "3 different people" version.
- Parc Soleil note gains the pattern: chairs book ~3 days out (matching
  3-night owner stays), so reserve the day before check-in.

## v3.30 - linked Insider notes + the Parc Soleil chair hack (verified)
- Insider notes can now carry a tappable link pill (owner-vouched links only;
  community Tips remain plain text by design, auto-linking stranger URLs is an
  attack surface). Link taps log as note_link.
- First linked gem: Hilton Grand Vacations Parc Soleil. The welcome-letter
  chair instructions are often broken; the working system is the resort's own
  Recreation Team ORGANIZER page on Eventbrite, verified live today. We
  publish the organizer page, not a ticket URL, because ticket IDs rotate and
  the organizer page is the permanent front door where each drop appears; the
  note explains the morning-of drop behavior so an empty page reads correctly.
  Framed as a guest-service tip for people staying there, deliberately not as
  a way around owner gating.
- Research verdict on record: no Eventbrite siblings found; these are
  property-level staff systems, unindexed between drops. Scaling path: gems
  get added one map entry at a time as discovered, community Tips will
  collect them organically from guests, and the monetizable version of this
  feature is ResortPass (cabanas/day passes at hundreds of hotels, real
  affiliate program) — founder application recommended.

## v3.29 - the FINAL menu (founder-declared) + map decluttering
- Menu freeze acknowledged and enforced by architecture: CategoryMenu is one
  component rendering home, map, and itinerary, so this final version and any
  future tweak propagate site-wide by construction. A do-not-fork banner now
  tops the component.
- The final form: glass panel (translucent with backdrop blur) so the map
  stays visible beneath it; tighter padding; subfilters COLLAPSED by default
  behind a "Filters: <current> ▼" toggle that shows the active pick,
  expands on tap, and re-collapses on selection; a right-edge fade plus
  chevron announces that the tile row slides.
- Map decluttered: the duplicate bottom subfilter strip is gone (the menu owns
  filtering), the sign-in/account button no longer renders on the map, and
  the search bar collapses to a magnifier that slides the field down on tap
  and tucks away again on blur. Collapsing the filters also ends the menu's
  collision with the rank legend.

## v3.28 - navigation audit fixes + curated composite top 10s
- Navigation audit verdict: two real traps. The browse takeover had no visible
  exit (toggling the tile off was the only way back, undiscoverable), and
  tapping the already-active Home tab did nothing. Fixed both: a Back pill now
  tops every browse takeover, and tapping active Home resets to the default
  feed, the standard mobile convention.
- Curated composite lists, reachable from three chips under the hero: Top 10
  Food (3 breakfast, 3 lunch, 3 dinner, 1 quick bite, deduped, ranked inside
  each slot), Top 10 Experiences (2 theme parks, 1 movie theater, 7 top
  attractions whose detail pages carry the Viator tour links), Top 10
  Shopping. Each opens the standard experience screen with visible SECTION
  LABELS between slots and a plain-language lead explaining what the list is
  and how it was picked. Share and deep links work (cur- keys). The 3-events
  slot is deferred one build: event objects have a different shape than
  places and faking them as places would violate the trust rules; it needs a
  proper event-row renderer.
- Latent bug found and fixed: the experience screen titles read themeTitle
  and themeBody, so the holiday list has been opening with an EMPTY header
  since v3.22; holiday and composites now populate the correct fields.

## v3.27 - the map list locates instead of leaving
- Tapping a row in the map drawer no longer jumps to the detail page: the
  drawer collapses, the map pans and zooms to that pin, and the preview card
  pops with See details as the tap-through. A map list should find things on
  the map; details are one tap further.
- Preview card shows an honest drive estimate beside distance: straight-line
  miles x 1.3 route factor at 28 mph urban average plus 3 minutes to get
  rolling, floored at 4, displayed with an approximate mark. Real Directions
  timing costs per call; this is the correct trade until traffic-aware ETAs
  earn their bill.
- Drawer thumbnails without photos now use the smart icon brain instead of a
  generic pin.
- MapView gained a focus prop with a fly-to effect; the map instance was
  already ref-held, so this was an addition, not surgery.

## v3.26 - one map menu, holiday fix, fireworks polish
- Holiday bug owned and fixed: openHoliday called searchNearbyPlaces through a
  G. namespace that never existed (imports are named), the ReferenceError fell
  into the catch, and the catch surfaced as "Could not load 4th of July
  picks." One-line fix; the picks now actually fetch.
- Map has ONE menu: the old Food/Night Out chip row above the map is deleted;
  the shared CategoryMenu overlay is the menu, now on a solid panel with a
  border so it stops ghosting over the map. Places/Events toggle and the rank
  legend moved below it (they briefly sit under an open subfilter row, which
  is acceptable while actively filtering).
- Home: "what are you in the mood for" heading removed; the menu leads with
  the tiles.
- Tiles enlarged into one horizontally scrolling row: 24px icons, 11px labels
  that never wrap, so Things to do stops breaking onto two lines.
- Search dropdown now uses the smart icon brain (Burger King reads as a
  burger); the hardcoded fork is gone.
- July 4th card got the premium treatment: three staggered firework burst
  rings, a glowing stripe, and a glowing emoji, all CSS, no cost.

## v3.25 - the score becomes ours (member signal plumbing)
- New pure Ranking.memberDelta: community takes now feed the Wayfind Score,
  silent below 3 distinct authors per place so one person can never move a
  number, capped at +/-0.75 so Google-scale evidence still anchors it;
  Warnings pull down, Tips/Best dish/Reviews push up. Three fixtures lock the
  threshold and caps (44 total).
- Wired non-blocking into all three list pipelines (category browse,
  experience pages, holiday lists) via one batched comments query per fetch;
  lists paint instantly and adjust silently if signal exists. Inert today by
  design: nothing visible changes until real takes accumulate.
- Detail page shows "N member takes" beside the score, with "in score" once
  the threshold is met, so collection is visible before it is influential.
- Methodology copy updated to disclose the new input. A score that quietly
  changed its inputs would break the trust layer; this one says so on screen.

## v3.24 - honest medals + one list language
- Ranking: the category browse defaulted to a pure distance sort while
  stamping ranked medals on the result, which is how a 3.8 outranked a 4.8.
  Default is now "best" (the conditions ranker: rating, review volume,
  distance, weather/time fit). Closest remains one tap away. Correction on
  record: the earlier "Google raw order" theory was wrong; the sort existed,
  the default pointed at the wrong one.
- Detail sheet floating Back moved top-left and slightly higher, clear of the
  photo carousel arrow.
- Explore (badge) pages now speak the Top-10 page's language: open typography
  header (eyebrow, big title, lead, methodology, "N curated picks" divider)
  replacing the boxed card, and the same share / open-in-Maps / heart trio
  top right, with share deep-linking back into the same list. Back now
  returns HOME instead of dumping people on the explore hub, which was the
  "different landing page" mystery.
- Remaining deliberate delta, decision pending: explore uses standard
  PlaceCards while the Top-10 page uses its own medal cards; the medal cards
  are the outlier and should eventually converge on PlaceCard.

## v3.23 - community takes (the differentiator groundwork)
- Takes are no longer private notes: signed-in saves now POST to a Supabase
  comments table (one per person per place, editable), and every detail page
  fetches and renders "Community takes" with author, type chip, and body.
  Signed-out saves stay device-local with an honest toast. REQUIRES a one-time
  2-minute setup: run supabase/comments.sql in the Supabase SQL editor; until
  then the feature degrades silently to local-only.
- New taxonomy, each type a distinct engine signal: Tip (logistics and how to
  do the place right), Best dish (feeds what-to-order identity), Warning (the
  negative signal the app was missing), Review (overall verdict; schema has a
  rating column so stars can land later without a migration). Legacy Insider
  tips migrate to Tip, Recommendations to Review.
- Strategy note on record: community signal BLENDS with the review-grounded
  AI, it does not replace it; user data starts modifying scores only once a
  place has real density. Collected from day one so the data exists.
- "See photos, tips & details" accordion removed; the full insight and videos
  now render on every detail open. Cost note: those loads used to be tap-gated
  and now fire per open; the per-place insight cache keeps it bounded.

## v3.22 - holiday system (calendar, themed hero, curated lists, themed unfurls)
- lib/holidays.js: all 11 federal holidays computed per year in pure date
  math, so recurrence is automatic forever. Window: 3 days before the holiday
  through the holiday itself. Seven fixtures lock the date logic (41 total).
- Themed hero card renders above the normal hero only inside the window;
  July 4th ships fully curated (fireworks viewing queries with a retail
  filter, because a naive fireworks search ranks fireworks STORES first).
  The other ten holidays get honest generic weekend picks until each is
  themed; no invented holiday claims.
- Tapping the card fetches on demand (rides the query cache, cost-bounded)
  and opens the standard experience screen via a places override, which means
  share, open-in-Maps route, and save-to-lists all work on holiday lists for
  free. Location follows the app center: current GPS or any searched city.
- Shared holiday lists unfurl as THEMED cards: the OG generator gained a
  holiday layer (July 4th: navy field, red stripe, fireworks tag) with full
  fallbacks so every existing card is pixel-identical. Deep links route
  hol- keys back into the holiday list on open.
- Deploying today lands inside the live July 4th window: instant proof, and
  the card should vanish on its own July 5th, which is the real trigger test.

## v3.21 - shared menu everywhere, smart icons, pill backs
- CategoryMenu extracted as one component; home, Map (as a floating overlay
  above the map), and Itinerary (as a launcher that jumps into browsing) now
  render the identical menu system. Mood title reduced to 20px inside it.
- Map note: the map already had its own small chip row; if the overlay
  duplicates it visually, say so and the old row goes next pass.
- Weather chip verdict: it was never removed; code intact since v3.15. If it
  is missing live after this deploy, the wheel will be too, and the cause is
  a failed weather fetch, not a missing feature.
- Smart per-place icons: photo-less cards now show a fitting icon (burger
  joints get a burger, cafes coffee, hotels a hotel, 24-rule table with
  honest category fallbacks) instead of a generic plate.
- "Customize me" default list removed from Favorites and resurrection-proofed
  on load (an empty stored copy is deleted; one with saved places survives so
  nothing of yours is destroyed).
- Back buttons are now bordered pills with accent text everywhere, not just
  bigger: visible and unmistakable as a global rule.
- Share icon beside the map button on hero pages: already shipped in v3.20.

## v3.20 - the traffic build: labeled Featured + shareable lists
- Featured placements are now LABELED: a gold "Featured" tag renders beside
  the badges anywhere a boosted place appears (feed cards and detail).
  Featured set: T-Rex Cafe, Hilton Orlando, SeaWorld Orlando. Caveat: the
  matcher is prefix-based, so "hilton orlando" may also catch sister Hiltons
  whose names start the same; tighten if seen live.
- SeaWorld Insider notes gained fireworks timing and the annual-pass math,
  phrased durable (no prices, no show names that rot).
- Shareable lists, end to end: every experience/Top-10 page has a share
  button; links land on a new /l/[key] route whose OG metadata renders the
  existing list-style card (title, count, city), so group-chat unfurls are
  branded; tapping deep-links into /?exp=<key>, which the app now reads once
  on load and opens THAT exact list, then cleans the URL. The tap no longer
  dumps people on home.
- Gates extended: the compile and duplicate checks now cover the new route.

## v3.19 - the leverage build (install nudge; share billboards verified)
- Add-to-home-screen nudge: slim dismissible banner on a visitor's SECOND
  visit, never shown when already installed. Android gets a real one-tap
  Install (beforeinstallprompt); iOS gets the Share -> Add to Home Screen
  instruction since Apple exposes no prompt. Impressions, installs, and
  dismissals log to analytics (a2hs_*), so install conversion is measurable.
  appleWebApp metadata added so the installed app runs full-screen on iOS.
- Finding, not a build: the share-link billboard was ALREADY fully built
  (dynamic OG cards on /p/[id] with name, rating, category, score). Every
  shared place unfurls branded in iMessage/WhatsApp today. Verify by texting
  yourself one link.
- Standing founder moves, no code: Viator affiliate application (commission
  on tour clicks already flowing), Google billing credit request, Vercel
  Analytics toggles. And label the featured boost or keep it to entries you
  personally vouch for; undisclosed placement is the one loophole that
  costs more than it pays.

## v3.18 - Places query cache (the Google-bill fix)
- Mental-model correction, stated plainly: nothing persisted before this.
  Results lived in React state, which dies on reload, so every app open
  re-billed the full Text Search volley. Only AI insights were cached.
- New session cache in lib/google.js wrapping all three search chokepoints
  (searchPlaces, searchNearbyPlaces, findPlace): localStorage, 4-hour TTL,
  ~2km location grid so GPS jitter cannot defeat it, 80-entry cap with
  oldest-first eviction, plus an in-flight map so simultaneous identical
  queries share one request instead of double-billing.
- Effect: repeat loads within 4 hours cost near zero Text Search; first loads
  unchanged. Trade-off: "Open now" on cached lists can go stale near an
  open/close boundary; TTL is one constant if that ever matters.
- ToS posture: hours-scale session caching, deliberately not days; place IDs
  are the only content Google permits storing indefinitely.
- Scope: this fixes cost from YOUR usage. If the billing SKU report shows
  key theft, the restriction + rotation fixes that, not this. Do both.
- Verify live: open the site, then reload; in devtools Network, the second
  load should show zero searchByText traffic. That is the cache working.

## v3.17 - interactivity, identity, and the take system (founder batch)
- Detail metadata is now interactive with affordances: distance is a directions
  link (accent + arrow), cuisine is a tappable link opening the ranked
  same-cuisine sheet (Brazilian -> other churrascarias), Open now carries a
  rotating caret, reviews count links to the Google listing when anchored.
- "Why Wayfind picked this" prompt upgraded: 5-8 sentences that open with what
  the place IS, make the case, name specifics, and close decisively; compact
  budget raised to 900 tokens. Cached insights upgrade as they refresh.
- "More details" header removed. "Your note" replaced by "Your take": pick a
  type (Insider tip, Best dish, Recommendation, Review), write, save; stored
  per-place on-device, legacy notes migrate as Insider tips, saves log to
  analytics with type.
- Mood menu: no orange border, square edges, flush to the block above, title
  set in logo-style lowercase at logo scale (exact typeface needs the font
  file; closest system weight until then). New GlowPin (white-dot pin with
  radar rings) replaces the mood pin and overlays the wordmark's i, anchored
  proportionally via LOGO_PIN constants (one-line nudge from a screenshot if
  the dot sits off).
- Experience pages: Back enlarged (globally, including the detail sheet's
  floating back 38->44), Save-to-lists is now a big heart icon, and a new
  map button opens the list in Google Maps as a multi-stop route (top picks
  as waypoints, capped at 9 by Google; a true "saved list" via URL does not
  exist, the route is the honest equivalent). Badge chips gain a caret; they
  were already links to their top-10 pages.
- Verify live: cuisine sheet stacking over an open detail, and the logo pin
  alignment.

## v3.16 - owner-curated Insider notes (editorial layer)
- New WAYFIND_NOTES layer beside the featured-boost system: name-keyed
  editorial tips rendering on the detail page as an "Insider notes" card with
  an explicit "Curated by Wayfind" label, so provenance is honest and this
  never impersonates review-derived data. This is the compliant version of
  the request to bake advice into place cards, and the honest slice of the
  reviewer's "Learning/Content" bucket.
- First entry: SeaWorld Orlando, four durable tips (Sharks Underwater Grill
  planning, All-Day Dining Deal trade-off, quick-service ranking, heat-timing
  strategy). Dollar figures deliberately omitted: hardcoded prices go stale
  and stale prices are lies. Maintenance rule: keep the set small and owner-
  verified; a wrong tip erodes trust exactly like wrong tags did.
- Adding places later is one map entry; long-term this field migrates to the
  scoped Supabase editorial layer keyed by placeId.

## v3.15 - header grouping + sign-in clarity + footer spacing
- Weather chip moved from the header's left group into the right group, sitting
  directly beside sign-in. The awkward mid-header gap was structural: with
  space-between, all leftover width landed between the two groups.
- Signed-out state is now a labeled pill (person icon + "Sign in"); signed-in
  keeps the compact initial circle, which explains itself.
- Footer dead band fixed: the 72px pre-footer spacer (old bottom-nav clearance)
  was stacking with the footer's own margins; reduced to 24.

## v3.14 - make the moat visible (Grok review reconciliation)
- Review triage: "beta tag" was already removed in v3.13 (reviewer graded an
  older deploy). "No differentiation" is wrong about the engine, right about
  the screen: the weather/time ranking exists but was invisible on hot days
  because heroReason had no hot-weather branch, so a 101-degree afternoon
  showed generic copy. Fixed: hot regime + indoor venue now reads "A cool
  escape from the heat right now." Fixtures added (hot day surfaces the line;
  hot day never says get outside).
- Hero photo sharpness: hero cards now use the 1000px photo instead of the
  480px thumbnail already being fetched. Free quality, zero new API calls.
- Rejected from the review, with reasons: AI-generated place photos (violates
  the no-fabrication trust rules this app is built on); itinerary drag-drop,
  social layer, AR (pre-validation bets; the review's own "show it to 20
  tourists" comes first and decides which of these earns investment);
  crowd-aware ranking (no honest crowd data source exists in the stack).
- Converged verdict: two independent reviews plus this advisor now all say
  the same next step is real users watching the screen. That is the roadmap.

## v3.13 (header label removed) - weather truly in the header
- The forecast wheel now renders directly under the header row, above the
  search bar, so tapping the chip drops it from the header and pushes the page
  down. This was a DOM relocation, not a styling trick.
- Orange border around the wheel removed; gradient and shadow kept; corners
  rounded only at the bottom so it reads as part of the header.
- "beta" removed from the header. Deploy verification now lives only in the
  footer ("Wayfind beta · v3.13"); check there after each deploy.
- Header chip now shows the condition word under the feels-like temp; wheel
  cells now show time / icon / feels-like / condition, completing the original
  spec (forecast word was missing from cells).
- Note: the chip shows the current feels-like; the "Now" cell shows this
  hour's value from the hourly series. They can differ by a degree or two;
  both are real readings, not a bug.

## v3.12 (header: beta) - founder batch + env advisor gate
- Submenu typography harmonized with the menu tiles: same font, colors, and
  weight system, one scrolling row. Size is 11px, not the tiles' 9.5px, the
  one deliberate deviation: text-only items at 9.5px fall below a comfortable
  tap target; 11px is the floor that keeps touch reliable.
- Weather is now visually part of the header: the feels-like chip carries a
  small rotating indicator showing it expands, and the forecast wheel hangs
  from the header (squared top, attached) instead of floating as a card.
- Beach day subfilters: Waterfront dining and Parks removed; Parking ("beach
  parking lots and garages") and Gift shops ("beach shops and souvenir gift
  stores") added; Marinas kept.
- Night out subfilters: Cocktails removed; Wine bars replaced by Speakeasy
  ("speakeasy bars and hidden lounges"). All new queries are real and
  well-indexed; nothing fake enters the menu.
- New fourth gate layer: scripts/check-env.mjs prints clear build-log warnings
  when Supabase or Google keys are missing/malformed. Non-fatal by design
  (hardened client degrades gracefully); it exists to turn silent config
  failures into one readable line.

## v3.11 (header: beta) - dead-code sweep + config re-coupled
- Removed, grep-proven dead: moodOpen/moodAll state, tagsFor (old colored-tag
  system, zero callers since the v2.0 trust layer), and the three sheet
  handlers orphaned by the v3.5 menu (openWorthDrive, openMustDos,
  openOpenNow). openRainy stays (events empty-state uses it). Dormant-feature
  ledger: Worth the drive / Must-dos / Open now are unreachable by design
  until the menu regains entries; openRainy is the 5-line template if revived.
- lib/categories.js is source of truth again: the six home tiles now render
  from CATEGORY_TILES (zero visual change), and new fixtures pin the tile set,
  so the regression lock guards the live UI instead of a shadow config.
- Prod console.log dev-gated; one unused variable removed after a scoped
  inertness check.

## v3.10 (header: beta) - submenu, final form
- Subfilters now render as ONE horizontally scrolling row that can never wrap
  to a second line; nothing was removed to force the fit, the row scrolls.
- Visual treatment mirrors the category tiles exactly: muted words at rest,
  accent text + dim fill + accent border when active, same weight system. No
  pill bubbles, no underlines. Slide-down animation on category tap retained,
  container height tightened for the single row.
- Icons on subfilters deliberately omitted (founder delegated the call):
  12px glyphs for Brunch/Quick bites read as clutter, and the earlier spec was
  "just the words, like the row above." Additive later if wanted.

## v3.9 (header: beta) - duplicate moonPhase fixed, gate gains semantic layer
- Root cause of the failed deploy: v3.7 added a second moonPhase for the
  weather wheel, unaware the codebase already had one (richer: name, emoji,
  illumination) powering the existing moon-image system. ES modules forbid
  duplicate top-level declarations, so Vercel's compiler rejected it, while
  the local gate (tsc, syntax-only under allowJs) passed it. Both statements
  in the prior changelog claiming "gate clean" were technically true and
  practically wrong; this entry corrects the record.
- Fix: the duplicate is deleted; hourIcon now uses the original moonPhase
  (icon from emoji, label from name). One lunar algorithm remains.
- New permanent gate layer: scripts/check-dupes.mjs scans all first-party
  files for duplicate top-level declarations and blocks the build. Wired into
  prebuild between the JSX parse and the fixtures, locally and on Vercel.
  Verified: it fails on the pre-fix file, passes after.
- Cleanup: removed an orphaned comment left from the deleted placeVibe fn.

## v3.8 (header: beta) - verification, hardening audit, speed pass
- Header now displays "beta" per founder request. The numeric build (v3.8)
  moved to the footer ("Wayfind beta · v3.8") so deploys stay verifiable at a
  glance without a version number in the header.
- Supabase crash audit CLOSED: the codebase has exactly one client, the
  hardened wrapper in lib/supabase.js (cleans values, normalizes http->https,
  validates shape, try/catches createClient, falls back to null); every auth
  and analytics call is null-guarded. Zero other createClient sites exist
  (verified by repo-wide grep). The dead deploys ran an older unhardened
  client on a fresh project before env vars existed; that failure class
  cannot recur on this code.
- Speed: feed thumbnails now lazy-load with async decode (offscreen images no
  longer block first paint); preconnect hints added for Google Places, Google
  Maps, and Open-Meteo so first API round-trips start earlier.
- Cleanup notes: moodOpen/moodAll state is inert (zero callers) and retained
  harmlessly after an over-strict removal guard tripped. Feed thumbnails
  already had lazy loading from an earlier pass; this build adds async decode.
- Full gate at build time: JSX compile clean, all modules parse, 30 fixtures.

## v3.7 - header weather + hourly forecast wheel, logo, flat submenu words
- Header now shows current condition icon + FEELS-LIKE temp (not actual temp)
  left of the sign-in. Tapping it opens a horizontally scrolling forecast
  strip: next 18 hours in 3-hour steps, feels-like per cell, snap-scrolling.
  Data is real (Open-Meteo hourly, newly requested; forecast_days=2 so late
  hours resolve). At night, clear/partly cells show the actual MOON PHASE
  (computed from date); precip keeps its own icon.
- Honest limit: iOS Safari ignores the web Vibration API, so there is no
  physical haptic "clack" on iPhone. The strip snap-scrolls and reads tactile
  but the phone will not buzz; that is a browser constraint, not a bug.
- Logo enlarged (30->34px).
- Submenu subfilters flattened: when a category expands, subfilters render as
  clean underlined words (active = accent + underline), not outlined bubble
  chips, matching the tile row above.
- Pin note: the header wordmark is a baked PNG, so its i-dot pixels cannot be
  restyled in code; the mood-card pin remains the accent teardrop. If you want
  the header pin changed, that is a logo-file swap, not a code change.

## v3.6 - trim Food subfilters
- Removed Coffee, Dessert, and Drinks from the Food subfilter row per request.
  Food is now: All, Breakfast, Brunch, Lunch, Dinner, Quick bites. Those
  removed queries still exist elsewhere (Coffee has its own signals; Drinks
  overlaps Night out), just not as Food chips. Reversible if wanted back.

## v3.5 (beta) - one-box exposed menu, expanded subcategories
- Single rounded panel. Six icon tiles (Food, Night out, Things to do, Beach
  day, Stays, Shopping) exposed at the top, always visible. "What are you in
  the mood for?" folded in as a soft one-line header inside the same box.
- Tapping a category slides its subfilters down INSIDE the box, above a divider,
  in the same visual language as the tiles; tapping the category again
  collapses. Inline in normal flow: no sticky, no negative-margin bleed, so the
  page stays square (the v3.2 sideways bug stays fixed).
- Subcategories expanded to real, queryable sets across all six:
  Food: All/Breakfast/Brunch/Lunch/Dinner/Quick bites/Coffee/Dessert/Drinks.
  Night out: All/Bars/Clubs/Cocktails/Wine bars/Karaoke/Sports bars/Live music.
  Things to do: All/Outdoors/Museums/Family/Tours/Landmarks/Arts.
  Beach day: All/Beaches/Waterfront dining/Parks/Marinas (new set).
  Stays: All/Luxury/Budget/Beach/Boutique.
  Shopping: All/Malls/Boutiques/Markets/Outlets.
  Every subfilter maps to a real Google Places query, none padded with tags
  that would return junk.

## v3.4 - Option B: premium mood card + icon tiles, slide-down chip subfilters
- Restored the "What are you in the mood for?" card and the six icon tiles
  (Food, Night out, Things to do, Beach day, Stays, Shopping) as two stacked
  rounded panels, matching the founder's reference screenshot.
- Rendered INLINE in normal flow: no sticky positioning, no negative-margin
  edge bleed. This is the correct fix for the v3.2 sideways-shift bug, which
  was caused by a -16px margin with no matching container padding.
- Card is the visual anchor (decorative); the six tiles are the controls.
  Tapping a category slides its subfilters down as rounded chip-bubble pills
  (styled like the Top-10 expandable cards); tapping the same category again
  collapses them. Animated max-height, no pop.
- Two separate boxes as in the reference, not merged. Category taps log
  intent_chip so analytics continue.

## v3.3 - revert to plain category chips, fix sideways layout
- Removed the sticky pinned menu that shifted the page off-axis. Root cause:
  the bar used a -16px bleed margin with no matching container padding, so it
  pushed the column sideways and caused horizontal scroll. Gone.
- Removed the "What are you in the mood for?" header line entirely.
- Removed the six icon/sticker tiles. Categories are now a plain horizontal
  row of text chips (Food, Night out, Things to do, Beach day, Stays,
  Shopping) that scrolls sideways; tap one to browse and reveal its subfilters,
  tap again to clear. Nothing sticky, nothing bleeding to the edges.

## v3.2 - the original menu, pinned (founder direction)
- The original "What are you in the mood for?" card and six-tile grid (Food,
  Night out, Things to do, Beach day, Stays, Shopping) are restored verbatim
  and now render ALWAYS EXPANDED, pinned sticky at the top of home like the
  bottom nav; the feed scrolls underneath a soft gradient fade.
- Tapping a category slides its submenu down (animated max-height, no pop);
  tapping it again clears. Selected sub pill gets the accent fill.
- Premium shell: gradient grid background, soft shadow, the card keeps its
  glow. Category taps now log intent_chip so the analytics stream continues.
- v3.0/v3.1 mood-menu variants superseded, never deployed. lib/categories.js
  and its regression fixtures remain in the repo for future surfaces.
- Assumption to verify live: the sticky bar bleeds edge-to-edge assuming the
  screen's 16px gutter; if your device shows misaligned edges, it is a one
  line margin fix, send a screenshot.

## v3.1 - full discovery restored, two-layer, regression-locked
- The categories removed from home in v2.6 (Nightlife, Beach, Stays, Shopping)
  are back, plus the full second layer the advisor specified: Breakfast,
  Brunch (new subfilter), Coffee, Dinner, Dessert, Drinks, Cheap eats,
  Nightlife, Clubs, Live music, Beach, Outdoors, Museums, Tours, Tourist
  must-dos, Shopping, Stays, Events, Family-friendly, Romantic.
- Two-layer model inside the one mood card: expanded it shows the eight
  intents, then an "All categories" toggle revealing the complete set. No chip
  row, no grid, no stacked systems; premium top, complete discovery.
- Nothing hardcoded: lib/categories.js is the single source of truth with
  declarative actions (browse, subfilter, experience, sheet, screen) run by
  one dispatcher, ready to be reused by Map/Events/other surfaces.
- Regression protection: fixtures now assert every core category id exists in
  the config with a valid action. A redesign that drops one fails the build.
- Analytics: every tap logs intent_chip with layer 1 or 2, so the data will
  show which layer carries discovery.

## v3.0 - the mood card is the menu (v2.6 overcorrection fixed)
- v2.6 consolidated by deletion; the intent was consolidation by promotion.
  The "What are you in the mood for?" card is back as the single premium
  decision controller and the horizontal chip row above it is gone.
- Collapsed, the card asks the question; with an intent active it shows the
  choice ("Food near Orlando · Breakfast") with the subfilter list as its
  subtitle. Tapping expands one panel with the eight intents: Tonight, Food,
  Things to do, With kids, Date night, Rainy day, Hidden gems, Worth the
  drive. Food and Things to do stay stateful, take over the feed, and reveal
  their subfilters inside the same panel; tapping the active intent clears it.
  Tonight, kids, date night and gems route to their surfaces; Rainy day and
  Worth the drive open their ranked sheets.
- One system: no chip row, no six-icon grid, no always-visible meal pills.
  Model is mood selector, intent, subfilters, results.
- Carries the v2.9 detail rebuild and everything prior. Deploy this; header
  reads v3.0.

## v2.9 - detail page rebuild (structure, not polish)
- The detail sheet is restructured to the required order: hero image with the
  name in the image area, address directly under it, ONE metadata row (score,
  rating and reviews, open status or event timing, distance, cuisine or
  category, cost for two), park-admission cue, one action dock (Directions or
  Get tickets as the single orange primary; Save, Like, Not for me, Share as
  quiet icons in the same row), then "Why Wayfind picked this" near the top,
  then What to order / Don't miss, a neutral "More details" card (the old
  expandable), tours, and only then Your note and the tag chips. More like
  this and comparisons stay lower. Debug audit unchanged.
- "Why Wayfind picked this" is now the soul of the page: a new grounded `why`
  field in /api/insight returns one flowing 4-6 sentence paragraph (why picked,
  what reviewers praise by name, what to order, when to go, who it is for,
  when to skip, caveats), evidence-only, empty when thin. Until a fresh
  insight carries `why` (cached ones will not), the section composes honestly
  from the existing grounded fields; the plain-rating fallback remains the
  floor. Never faked.
- Deleted as repeated or generic content: the separate Wayfind verdict block,
  the standalone Insider tip line, the whyPicked box, the cuisine/cost chip
  row (absorbed into the metadata row), the second thumbs row, and the
  placeVibe template card (the last template-copy generator on the page).
- Acceptance mapping: premium top matching the cards (hero+identity), name and
  address grouped, metadata grouped in one row, one action area, verdict and
  tip merged into Why Wayfind picked this, no chip stacks as primary content,
  note and More like this demoted. Verify live; JSX order is covered by the
  compile gate, feel is covered by your eyes.

## v2.8 - permanent two-layer deploy gate
- prebuild now runs check:jsx (real TypeScript/JSX parse of app/page.js, the
  share landing page, and MapView with allowJs, the same parser class Vercel
  uses) AND the 27 trust fixtures. Either failure kills the build before next
  build starts, locally and on Vercel. No manual validation step remains.
- typescript pinned as a devDependency so the gate runs identically on Vercel.
- App code identical to v2.7 (the menu consolidation + JSX structure fix).
  Deploy this instead of v2.7; the 14-point live checklist applies with the
  header reading v2.8.

## v2.7 - v2.6 build fix + validator hardening
- v2.6 never reached production: Vercel's compiler rejected it (the prebuild
  fixture gate passed, compile failed after, prod stayed safely on v2.5). Root
  cause: the consolidation splice removed the mood block's outer wrapper open,
  but that wrapper enclosed the weather card and browse results too, so its
  close 250 lines later became an orphan. Fixed by restoring the single
  wrapper open after the new unified control; structure re-pairs identically
  to the proven v2.5 layout.
- Local validator was silently broken: tsc refused .jsx without allowJs
  (TS6504) and the error filter hid the refusal, so "syntax clean" was a no-op
  and Vercel was the only real JSX parser. Validator now runs with allowJs and
  reads all compiler errors; it reproduced Vercel's exact failure, then
  confirmed the fix.
- lib/package.json declares "type": "module", removing the MODULE_TYPELESS
  warning from every build log (root next.config.js remains CJS, unaffected).
- Carries the full v2.6 menu consolidation unchanged; acceptance mapping in
  the v2.6 entry applies to this build.

## v2.6 - menu consolidation (the actual one)
- Home now has ONE decision system. The v2.1 chips row, the "What are you in
  the mood for?" card, the six-icon category grid, and the always-visible meal
  pills are all removed and replaced by a single primary intent row: Tonight,
  With kids, Date night, Rainy day, Food, Things to do, Hidden gems, Worth the
  drive. Contextual subfilters appear ONLY after Food (All/Breakfast/Lunch/
  Dinner/Coffee/Dessert/Drinks) or Things to do (All/Outdoors/Museums/Family/
  Tours) is selected; tapping the active pill again clears it.
- Acceptance test mapping: initial load shows search, one primary row, weather
  intelligence, Best move hero, feed. No meal pills before Food. No duplicate
  Food control anywhere on home. Selecting Food or Things to do visibly takes
  over the feed (hero and Top 10 modules yield to the intent's results) and
  clears back with one tap.
- Worth the drive is now honest and live: quality-ranked picks 8+ miles out
  from the loaded pool, no distance penalty, labeled as such.
- Staged, not faked: deep per-intent submenus (Toddler friendly, Animals,
  Shows, Date-night facets) wait until each has a real data mapping; inventing
  those filters would put unjustified controls on screen, against the trust
  layer. They will land inside the With kids and Date night screens.
- Night out / Beach / Stays / Shopping remain reachable on the Explore and Map
  screens; home is intents, not a category directory.

## v2.5 - photo compliance + cost guardrail
- Photo author attributions are now captured from Google (normalize keeps
  photoAttrs/photoAttr) and displayed on large-photo surfaces: a caption in the
  detail lightbox and a small badge on the event hero when a venue photo is
  used. Feed thumbnails documented as the remaining gap (docs/GOOGLE_POLICY.md).
- Budget guardrail on venue-photo lookups: max 12 per device per day, cached
  "none" past the cap, and every real lookup logs venue_photo_lookup (with hit
  flag) to the analytics table so cost is visible.
- docs/GOOGLE_POLICY.md records the storage posture: place IDs indefinitely,
  photo URL references (never bytes) for 7 days, no server-side Google content,
  all within Places API (New) temporary caching allowances. Verify wording
  against live policy pages before any audit response.

## v2.4 - event hero: real image, correct size
- The featured "Happening near you" hero now borrows the venue's own Google
  photo when the event has no usable image (one findPlace call per unique
  venue, cached 7 days on-device). Gradient is the last resort, not the look.
  This closes the long-deferred venue-photo item; repeated requests = cost
  approved.
- Hero height restored to 176 so a two-line title, venue line and CTA no longer
  collide with the TONIGHT pill.

## v2.3 - surface consistency (from the v1.8-screenshot review)
- Context: the review graded a stale v1.8 deploy; four of its seven issues were
  already fixed in v1.9-v2.2 (Picks-page tags, detail header dead space, Save as
  primary, event chip). Two were real in current code and are fixed here.
- cuisineLabel identity rule (lib/dining): real *_restaurant cuisines always
  win, and cafe/bakery/dessert labels apply only when that is plausibly the
  identity (name, leading types, or no restaurant/bar identity). Bocas can
  never read as "Café" on any surface; true cafes keep their label. This was
  the one genuine cross-surface identity gap the v2.0 gate did not cover.
- heroReason (lib/ranking): paid theme/water parks are never framed as
  "Great weather to get outside" or beach moves; the hero also carries a
  "May require park admission" pill when its pick is a paid park.
- Event details: when the event has a ticket URL, Get tickets is the primary
  CTA with Directions secondary; the venue-hours toggle now reads neutral
  "Venue hours" instead of "Venue closed"; the AI receives an event context so
  tips help someone attending (arrival, parking) and never warn that the venue
  is "currently closed."
- Map/list sort labels use Wayfind language: "ranked by fit" / "nearest first".
- Fixtures extended to 27 (cuisine identity + hero copy) and still gate every
  deploy via prebuild. Deferred with reason: map pin clustering (MapView needs
  runtime testing; a dedicated map pass).

## v2.2 - instrumentation, CI gate, empty states
- Analytics completed across the funnel (Supabase "events" table, fails soft,
  anonymous device id): intent_chip taps (incl. empty-state fallbacks),
  detail_open with resolved identity and blocked-tag count, directions, ticket
  taps, tour taps, dice, and search, joining the existing save, like, dislike,
  share, share_open, offer_impression, events_none and places_none events.
- CI deploy gate with zero infrastructure: "prebuild" runs
  scripts/test-tags.mjs before every next build, so Vercel deploys fail if any
  trust fixture regresses. Trust bugs now block shipping.
- Events empty state: when tonight has nothing, the section says so and offers
  Date night, Rainy day and Hidden gems instead of leaving dead air.
- docs/COVERAGE.md: the weekly Orlando coverage ritual with a decision rule, so
  adapters are only built for repeated meaningful misses.
- Already covered, no build needed: subtle trust cues (v2.0) and the composed
  "why this pick" (hero heroWhy + grounded whyPicked on detail).
- Sequencing confirmed: no Supabase inventory work until v2.1/v2.2 metrics show
  which intents carry the product.

## v2.1 - intent-first homepage
- Intent chips now sit at the top of the home feed: Tonight, With kids, Date
  night, Rainy day, Cheap eats, Hidden gems, Must-dos, Open now. Each opens an
  existing surface (events, family, romantic, value, gem experiences) or a
  ranked quick list built from already-loaded data. Zero new fetching.
- Decision before lists: the "Best move right now" hero and experiences now
  render ABOVE the two ranked list cards instead of below them.
- Renames: "Your next move" is now "Best move right now"; "Top 10 food near
  Orlando" is "Best places to eat right now"; "Top 10 things to do near
  Orlando" is "Best things to do today". Repeated city dropped (header has it).
- Weather is now intelligence, not a widget: smaller, with a "Good for indoor
  dining and covered patios" style line derived from the real numbers.
- Bottom spacer so the last card never hides under the nav.
- Residual for v2.2 (logged, not forgotten): the mood card still renders above
  the hero, and lifting the hero above weather needs block-boundary refactoring
  in the 6k-line home render that I will not do blind. Worth the drive and
  Food + experience chips wait on farther-radius fetch and the destinations
  feature respectively.

## v2.0 - global trust layer
- New lib/tags.js: one primary identity per place (dining, theme park,
  attraction, museum, park, hotel, shopping, event) resolved from Google types
  with restaurant-beats-tourist_attraction precedence, plus a category
  compatibility allowlist. Badges must now pass BOTH the v1.9 evidence gates
  and the compatibility gate.
- Regression tests: scripts/test-tags.mjs runs the acceptance fixture list
  (Diagon, Bocas, cafe, bakery, park, theme park, T-Rex, SeaWorld, Disney
  Springs, event labels, missing price). 20/20 passing at build time; run
  "node scripts/test-tags.mjs" after any tag/identity change.
- Trust audit mode: add ?debug=1 to the URL (or set localStorage wf_debug=1)
  and every place detail shows identity, Google types, candidate badges, shown,
  blocked with deterministic reasons, park-admission flag, and which AI fields
  returned vs hidden.
- "May require park admission." cue on true theme/water/amusement parks only.
- Venue-appropriate section labels: What to order (dining), Don't miss
  (attractions/theme parks/museums), What to see (parks), Know before you go
  (events). The AI must-try prompt now matches the venue kind.
- Freshness cues where the source is truly known: "Hours from Google." in the
  hours panel and "Event time from the venue listing." on event details.
- Verdict prompt now attributes taste/service claims to reviewers while
  staying decisive.
- Deferred with reasons: numeric confidence scores, multi-source arbitration,
  and a review-clustering pipeline. Single structured source today (Google
  Places + event APIs); the gates provide the trust, the floats would be
  ceremony. Revisit when a second data source lands.

## v1.9 - trust and hierarchy pass
- Fixed wrong tags at the definition level. "Nature & trails" matched theme
  parks via an "_park" substring; nature and outdoor now use exact Google type
  tokens. Cuisine badges (Steakhouse, Bakery & sweets, Coffee) now require the
  place's real cuisine identity or a name-evident match; noisy secondary type
  tokens on a full restaurant no longer mint them.
- One global CTA order on the detail sheet: Directions is always the primary
  orange action, Save is secondary with saved state, share third. No more
  swapping based on open status.
- Removed the dead header zone: the back button now floats over the hero photo
  instead of occupying its own empty bar.
- Core UI emojis replaced: like/dislike are SVG icons on cards and detail,
  medals are clean rank chips, sparkles and section-header emojis removed.
  Category tab icons and weather art left for the homepage pass.
- Share landing pages now state "Wayfind is an independent guide, not
  affiliated with the venues listed" (GetYourGuide-style compliance hygiene).

## v1.8 - credibility pass (P0 from product review)
- Event vs venue status separated. An event detail now leads with event timing
  (Tonight / Tomorrow / date / Ended) instead of "Venue closed"; venue hours are
  a small secondary tap. Filler evidence line replaced with the actual rating.
- Events with no image get a designed fallback hero, never a blank media area.
- Category gating: Breakfast and Coffee searches only surface places with real
  breakfast/cafe evidence in their Google types or name. Falls back to the full
  list only when an area is too sparse (under 5 gated results).
- Hidden gem is now earned, not decorative: rating 4.6+, 40 to 600 reviews,
  applied consistently in all three places the badge is computed.
- List average costs are labeled "Est. avg" since they mix real and estimated
  price tiers.
- Deferred deliberately: central typed engine rewrite, page-level exposure
  registry, per-card evidence insights (AI cost per card), and debug payloads.
  Sequenced next; not jammed into one untestable pass.

## v1.7 - intent-aware ranking + open status
- Fixed the core ranking bug: search results now run through the conditions
  engine, which demotes closed places and rewards open + meal-time relevance.
  Closed spots no longer rank above open ones for a "now" search like breakfast.
  (The open-now logic already existed in dayFit; the search feed just never used
  it.) The featured boost also now applies in search results.
- Added Se7en Bites and White Wolf Cafe as local favorites (bounded lift).
- Added a "Featured" chip on boosted places so promotion is transparent, not a
  silent algorithm change.
- Note: per-card grounded copy (Best for / Go when / Skip if on feed cards, not
  just the detail sheet) is a later pass; it carries an AI call per card.

## v1.6 - version in header, save state, featured boost
- Build version now shows in the header next to the location, so it is obvious
  which build is live on Vercel.
- The detail Save button now reflects saved state (filled heart, "Saved") so a
  favorited place reads as saved.
- Added an owner "featured" boost (WAYFIND_FEATURED): listed places get a
  ranking lift and surface higher in the feed and Top 10. Seeded with T-Rex Cafe.
  Bounded on purpose (a lift, not an absolute pin) to protect ranking trust.
- Reminder: like/dislike were added in v1.2, "known for coffee" removed in v1.4.
  If you still see them, you are on an old deploy.

## v1.5 - your own notes/reviews on any place
- Added a "Your note" field to every place detail. Write your own review or
  notes; it saves on your device and reappears whenever you open that place.
- This is the global mechanism for keeping your reviews. It does not change the
  AI recommendation and is not a public review (both separate if wanted).
- Saved on this device only for now (localStorage). Cross-device sync would need
  Supabase, which is a follow-up.

## v1.4 - detail sheet uses grounded intelligence (pass 1 of 2)
- The top of the place detail now uses the review-grounded /api/insight, not the
  decisionReason template. Shows: Wayfind verdict, Best for, Go when, Skip if.
- "Why Wayfind picked it" now shows the grounded whyPicked and hides entirely
  when reviews do not support it. The template body (source of "known for
  coffee") is removed from the detail experience.
- Extended /api/insight compact mode to return bestFor, goWhen, skipIf, whyPicked
  (grounded in reviews, empty when unclear, never fabricated).
- Safe fallback for API miss/loading: a plain "A highly reviewed nearby option
  with a strong rating." No "known for X" clause.
- Layout kept minimal this pass on purpose. Pass 2 is the visual redesign:
  hierarchy, border reduction, orange cleanup, comparison-card polish.

## v1.3 — detail sheet: save fix, back button, what to order
- Fixed the save bug. Save now saves in one tap and stays on the place with a
  toast, instead of closing the sheet and dumping you to home.
- Back button. The X is now a back arrow, and the phone/Safari back button (and
  swipe-back) closes the sheet instead of leaving the app.
- "What to order" up top. The review-grounded top dishes/drinks (mustTry) now
  load on open and show prominently, not only after expanding. Added a review-
  grounded "pairs well" line (needs deploy to populate).
- These read from the existing AI insight route, which is grounded in real
  reviews, so no invented dishes.

## v1.2 — detail sheet: clarity and feedback
- Added the missing like and dislike buttons to the place detail sheet. Save,
  directions and share were already there; the thumbs were not.
- Stopped wrong "known for" descriptors (e.g. "known for coffee" on T-Rex). The
  deeper fix, real decision reasoning read from reviews, is the AI pass.
- Detail hero is now a clean full-width photo/carousel, no partial side sliver.
- Renamed for confidence and value: "Could be a better fit" to "Worth comparing
  nearby" (calmer subtitle, no "beats this one" framing), "More tips, videos &
  details" to "See photos, tips & details", "Events near here" to "What's
  happening nearby".
- Toned down the orange in comparison cards (orange reserved for brand and
  primary actions).

## v1.1 — real "things to do" on home
- Fixed the repetitive home cards. The two cards were both drawing from the
  food-only home feed, so "Top 10 near you" and "Top 10 food" were nearly
  identical. Home now shows two distinct cards: Top 10 food and Top 10 things
  to do.
- Top 10 things to do pulls a real attractions set for the area (theme parks,
  aquariums, zoos, landmarks, districts), fetched once and cached ~24h per area
  to keep Google costs low. Big attractions like SeaWorld and Disney Springs
  surface here from the attractions search, not from the restaurant feed.
- Note: T-Rex Cafe and Amazonia are themed restaurants, so they correctly stay
  under Food. Cross-listing themed dining as an "experience" is the separate
  destinations feature.

## v1.0 — consolidated baseline
Everything built to date, rolled into one version.

- Itinerary trip planner. Saving a place auto-files it into a city trip. Reorder
  stops, add notes, mark visited, and open a Google Maps route for the trip.
- Conditions-aware ranking. Recommendations factor weather, day, and time of day.
  The "Your next move" hero is the single best move for right now, not a rotation.
- Cuisine as the card label. Instead of a generic "Food" tag, the card names the
  cuisine when Google has it, and tapping it opens a Top 10 of that cuisine nearby.
- Two ranked home cards: "Top 10 near you" and "Top 10 food near you." Both are
  collapsible and show the average cost for two.
- Experiences. The featured place is deduped across cards so none repeats. The
  stack is ordered by the experiences this user saves most. Each card shows the
  spot count and average cost and opens the full ranked list.
- Hero cards. Solid readable fill instead of a see-through gradient, tighter text
  layout so nothing overlaps, reduced height.
- "More like this" on a place. Surfaces nearby spots that share its experience,
  matched on category, experience tags, cuisine, price, and feel.
- Cost-for-two and cuisine come from real Google data. No invented prices.

## Pending (not in 1.0)
- Grounded AI copy: real insider tips and specific "better fit" reasons read from
  each place's actual reviews. Needs deploy and testing (no API access in build).
- Deep "More like this": read candidate reviews and search broadly to find the
  same experience anywhere. Real API cost per tap; needs your go and testing.
- Global demand ordering across all users (needs a shared Supabase table).
- Destinations/districts as their own type (see Disney Springs discussion).
