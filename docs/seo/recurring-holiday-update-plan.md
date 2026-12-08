# Recurring Florida Holiday & Event Freshness Rollover Plan (2026-12-07)

**Owner Contract (Req 5):** Visitors and Google must never encounter stale dates, phantom buy buttons, mismatched prices/statuses, or fabricated `"Verified recently"` stamps on Wayfind event or holiday pages.  
**Code Enforcement:** `lib/curatedEvents.js`, `lib/eventFreshness.js`, `app/florida-events/[slug]/EndedEvent.js`, `app/florida-events/[slug]/page.js`, and `scripts/test-seo-20261207-places-quality.mjs`.

---

## 1. Five Enforced Event Freshness Invariants

| # | Rule | Runtime & Schema Implementation | Regression Guard |
|---|---|---|---|
| **1** | **Finished events stop appearing as upcoming** | `isEligible(e, { now })` (ET calendar day via `siteTodayStr`), `upcomingFilter(day)`, `curatedFeedEvents()`, `floridaEventSitemapRows()`, and `eventDetailTicketAction()` drop any row whose `end_date || start_date < today` from upcoming rails, feeds, sitemap, and buy buttons. When `event_status === "completed"`, `/florida-events/[slug]` renders `<EndedEvent>` with **zero upcoming `Event` JSON-LD**, keeps the URL live (no 404), links nearby upcoming events, and automatically **308 permanent-redirects** to the next year's edition via `fetchNextEditionSlug()` once scheduled. | `scripts/test-seo-20261207-places-quality.mjs` + `scripts/test-christmas-topic-pages.mjs` |
| **2** | **Canceled, postponed & rescheduled statuses match JSON-LD and visible UI** | `CALLED_OFF_STATUS` (`lib/curatedEvents.js`) includes `cancelled`, `canceled`, `postponed`, and `rescheduled`. `EndedEvent.js` renders matching visible status pills (`"This event was cancelled"`, `"This event was postponed"`, `"This event was rescheduled"`) and emits matching `calledOffEventJsonLd` `eventStatus`: `https://schema.org/EventCancelled`, `https://schema.org/EventPostponed`, or `https://schema.org/EventRescheduled` — with **zero active `offers`**. | `scripts/test-seo-20261207-places-quality.mjs` + `lib/jsonLdCheck.js` |
| **3** | **Dates, prices & ticket availability match between visible HTML and `Event` JSON-LD** | `eventJsonLd()` and `app/florida-events/[slug]/page.js` share `eventJsonLdDates`, `eventCostSummary`, `ticketsUnavailable`, `ticketIsLottery`, and `price_kind === "unannounced"`: free events emit `price: "0"`; unannounced Christmas prices omit `offers.price`; paid events emit `String(price_min)`; `sold_out` suppresses buy buttons and emits `https://schema.org/SoldOut`; `lottery` omits `offers`; `not_yet_on_sale` never emits `InStock`. Validated by `eventSchemaParityProblems(row, ld)`. | `scripts/test-seo-20261207-places-quality.mjs` + `lib/eventFreshness.js` |
| **4** | **`"Last verified"` dates reflect a real verification check (never auto-fabricated)** | `verifiedCheckDate(e.last_verified_at, siteTodayStr())` in `lib/eventFreshness.js` returns `YYYY-MM-DD` **only** for a real, valid, non-future timestamp (`>= 2024-01-01` and `<= today`). Missing, malformed, or future timestamps return `null` — `app/florida-events/[slug]/page.js` NEVER prints `"Verified recently"` or `new Date()`, instead showing an honest prompt to confirm on the organizer's official site. | `scripts/test-seo-20261207-places-quality.mjs` |
| **5** | **Deliberate annual rollover for recurring holiday & flagship hubs** | Evergreen hubs keep **year-free canonical URLs** that compound backlinks year over year; dated single-year event instances roll over via `event_series_id` -> `fetchNextEditionSlug()` permanent redirects on a fixed annual calendar (Section 2 below). | Documented SOP + calendar checkpoints below |

---

## 2. Annual Rollover Calendar for Recurring Florida Holiday & Seasonal Pages

### URL Architecture Rule
- **Evergreen Seasonal Hubs (NEVER change URL slug):** `/christmas-in-florida` (and all topic/region sub-hubs), `/new-years-in-florida`, `/valentines-day-in-florida`, `/spring-break-in-florida`, `/halloween-in-florida`. Update `<title>` year, H1 copy, and live listings in place so backlinks and historical authority compound every year.
- **Annual Event Detail Pages (`/florida-events/{event}-{year}`):** Never delete or 404 after the event ends. Flip `event_status` to `"completed"` the morning after `end_date` -> page serves `<EndedEvent>` -> as soon as the organizer publishes next year's verified dates (`{event}-{year+1}` under the same `event_series_id`), `fetchNextEditionSlug()` automatically 308-redirects the prior year's URL to the new edition.
- **Annual Data Reports (`/reports/{study}-{year}`):** Keep each year's edition permanently archived with its CSV; link prominently from the prior year's banner to the new year's study once published.

### Annual Rollover Checkpoints (ET)

| Recurring Hub / Franchise | Season End / Archive Checkpoint | Next-Year Research & Update Window (60–90 Days Early) | Exact Rollover Actions |
|---|---|---|---|
| **Christmas in Florida (`/christmas-in-florida/*` + Lights/Events Reports)** | **Jan 7** (day after `CHRISTMAS_SEASON_END = Jan 6`) | **Sep 15 – Oct 15** (publish updated year hub by Oct 20; publish annual Lights Index report by Nov 10) | 1. Flip all ended Dec/Jan rows to `event_status = 'completed'` so zero past displays show as upcoming.<br>2. Stop seasonal daily hub `lastmod` bump automatically (`christmasDay > CHRISTMAS_SEASON_END`).<br>3. In Sep/Oct, verify each organizer's official page for new dates/prices, stamp real `last_verified_at` per checked row, update hub `<title>`/`H1` year, and link previous year's `/florida-events/*-2026` slugs to `*-2027` via `event_series_id`. |
| **New Year's Eve (`/new-years-in-florida/*`)** | **Jan 2** | **Oct 25 – Nov 15** | Mark Dec 31–Jan 1 listings `completed` on Jan 2; keep hub evergreen with next-season watch state; populate verified new-year fireworks/galas in Nov with real `last_verified_at`. |
| **Gasparilla, State Fair, Strawberry Festival & Spring Training** | **Day after each event's `end_date`** (Feb 1 / Feb 16 / Mar 15 / Apr 1) | **Nov 15 – Dec 15** (90 days early) | Keep annual guides & weekend itineraries updated with verified next-year dates/ticket sales (e.g., Strawberry Festival Dec 10 concert on-sale); rely on `event_series_id` to 308-redirect ended `*-2026` event pages to `*-2027`. |
| **Valentine's Day (`/valentines-day-in-florida/*`)** | **Feb 16** | **Dec 20 – Jan 10** | Flip Feb 12–15 listings to `completed` on Feb 16; refresh evergreen hub year and verified dining/events in early Jan. |
| **Spring Break (`/spring-break-in-florida/*`)** | **Apr 15** | **Jan 5 – Jan 25** | Retire dated March/April listings after `end_date`; refresh peak-week calendar & regional tables in Jan. |
| **July 4th Fireworks & Summer Springs** | **Jul 6** | **May 1 – May 20** | Flip July 3–4 fireworks rows to `completed` on Jul 6; verify municipal fireworks dates & rain-delay policies each May. |
| **Halloween & Fall Festivals (`/halloween-in-florida`, `/guides/florida-fall-festivals-*`)** | **Nov 3** | **Jul 20 – Aug 15** (before MNSSHP / HHN / Howl-O-Scream Aug openings) | Flip Oct/Nov 1–2 haunts & pumpkin patches to `completed` by Nov 3; verify next-season opening nights & ticket tiers in late July with explicit `last_verified_at` dates. |

---

## 3. Operational Verification Rule Before Any Seasonal Update

1. **Never bulk-stamp `last_verified_at` across unchecked rows.** Only rows whose official organizer URL was actually re-checked receive an updated `last_verified_at`.
2. **Never roll forward last year's dates by +365 days.** Unconfirmed next-year editions stay `unannounced` or watchlist (`season_undated: true`, emitting **zero** `Event` JSON-LD until the organizer publishes confirmed dates).
3. **Run `npm run prebuild`** (including `scripts/test-seo-20261207-places-quality.mjs`, `scripts/test-christmas-topic-pages.mjs`, and `scripts/check-events.mjs`) after every seasonal rollover batch.
