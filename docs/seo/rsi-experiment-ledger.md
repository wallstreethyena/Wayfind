# SEO RSI experiment ledger

One row of evidence per experiment. Numbers come from Search Console exports, never from memory. Search Console counts here are tiny (0 to 3 clicks per URL), so impressions, average position and CTR are the primary read and clicks are directional only.

## SEO-RSI-2026-12-14-ITER1

| Field | Value |
|---|---|
| Experiment ID | `SEO-RSI-2026-12-14-ITER1` |
| Branch | `feat/seo-rsi-iter1` |
| Base SHA | `cfd938905` (v8.66.11) |
| Merged SHA | _fill at release_ (release v8.66.12) |
| Deploy UTC (Vercel production READY) | _fill at release_ |
| Deploy day, Pacific (omit from every window) | _fill at release_ |
| Baseline source | Search Console, Web search type, US, 28 days Nov 14 to Dec 11, 2026 vs Oct 17 to Nov 13 (scout pull, Dec 14). Page 2 only was pulled for 7 days (Dec 5 to 11 vs Nov 28 to Dec 4). |

### What changed

Copy, internal links and one redirect rule. No noindex change. The verified `address` and `is_free` facts also feed the Event JSON-LD (`streetAddress` and `offers`) on four treated pages (Fellsmere, Oven Park, Clewiston and Plantation's address), so a rich result change is possible besides the snippet change.

1. `lib/eventVisitAnswers.js`: new or sharpened answer (title, search description, hook, reason, verified facts) for five event pages.
2. Sibling work in this release, owned elsewhere: `retiredChristmasEventTarget` now sends any `X-christmas` to `X` when `X` is a self claimed research id (`CHRISTMAS_DB_RESEARCH_IDS[X] === X`). This newly 308s **42** twins that had no redirect and returned a soft 404. Only two have Search Console history (28 days to Dec 11): `venice-holiday-parade-2026-christmas` (0 clicks / 55 impressions) and `siesta-key-holiday-parade-2026-christmas` (0 / 106). The other 40 are absent from the 1,550 row page export, so they had no measurable impressions. The other 19 of the 21 GSC twins in the table below already redirected. Plus crawlable hub links on `/christmas-in-florida` (Plantation, WEC, Oven Park via the Dorothy slug) and `/florida-events` (Fellsmere, Clewiston), each dropping out after its last night.
   - Control note: `king-fisher-christmas-light-canal-cruise-2026-christmas` is one of the 42 and now 308s into the King Fisher control. It is absent from the page export (0 measurable impressions), so the control is not contaminated. Re-check it at +7 days. If the twin shows impressions, drop King Fisher from the control set.
   - Full list of the 42 newly redirecting twins: ripleys-christmas-park-hialeah, utc-santas-grand-arrival-parade, siesta-key-holiday-parade, a-christmas-carol-orlando-shakes, miami-city-ballet-nutcracker, florida-ballet-nutcracker-orange-park, arts-ballet-nutcracker-parker, celtic-angels-christmas-parker, christmas-on-las-olas, christmas-on-third-naples, deck-the-chairs, dickens-on-centre, epcot-festival-holidays, glowing-gardens, holiday-fantasy-of-lights, jollywood-nights, key-west-hometown-holiday-parade, kissimmee-festival-of-lights-parade, light-up-eustis, magic-of-lights-daytona, mvmcp, ocala-christmas-parade, sarasota-holiday-parade, selby-lights-in-bloom, stuart-christmas-parade, treasure-island-holiday-lighted-boat-parade, vero-beach-christmas-parade, winter-on-the-avenue, winter-park-christmas-parade, winterfest-boat-parade, winterfest-family-fun-day, zoo-lights-miami, roberts-christmas-wonderland, utc-holidays, lwr-christmas-on-main, wellen-wonderland, frrm-north-pole-express, king-fisher-christmas-light-canal-cruise, palma-sola-winter-nights, bradenton-winter-wonderland, venice-holiday-parade, tampa-bay-festival-of-lights-dover (each with the `-2026-christmas` suffix).
3. `scripts/test-event-seo-title.mjs` pins every treated title, description and fact, and pins every control.

Answer entries only apply while the row's city, start, end and status still match (`withEventVisitAnswer`). If a row changes, the page falls back to the generic copy and the test row for that slug no longer measures the treatment.

### Treatment URLs and baseline

Format: clicks / impressions / average position. Current = Nov 14 to Dec 11. Previous = Oct 17 to Nov 13.

| URL (`/florida-events/...` unless noted) | Current | Previous | CTR now | Note |
|---|---|---|---|---|
| `fellsmere-frog-leg-festival-2027` | 0 / 233 / 11.31 | 0 / 14 / 21.29 | 0% | Top query `frog leg festival 2027`. Jan 21 to 24, 2027. |
| `plantation-baptist-christmas-lights-acres-2026` | 10 / 3,154 / 10.71 | 3 / 151 / 10.99 | 0.32% | Mobile 1,754 imp at 11.35. US Web only: 1,811 imp, pos 11.43, 0.17% CTR. Top queries: `christmas lights in the acres` 736 imp, 0 clicks; `plantation acres christmas lights` 153; `christmas in the acres` 109; `plantation christmas lights` 107; `christmas in the acres plantation` 97; `lights in the acres` 44. |
| `holiday-light-display-dorothy-b-oven-park-2026` (canonical Oven Park URL, live 200, self canonical) | 1 / 270 / 11.93 | n/a | 0.37% | `tallahassee-oven-park-lights-2026` (3 / 657 / 10.99, previous pos 7.14, 0.46%) answers 308 to this URL, so its impressions consolidate here. Measure the pair as one: 4 clicks / 927 impressions combined. The answer entry is keyed on the Dorothy slug (live row: Tallahassee, 2026-11-26 to 2027-01-01). |
| `wec-winter-wonderland-2026` | 1 / 1,122 / 9.30 | n/a / n/a / 8.26 | 0.09% | Search lead query `wec christmas lights 2026`. |
| `clewiston-sugar-festival-2027` | 2 / 440 / 8.80 | n/a | 0.45% | Mar 12 to 13, 2027. |
| `/christmas-in-florida` (hub, links only) | 2 / 547 / 12.09 | n/a / n/a / 13.0 | 0.37% | Hub. Sub pages `/parades` (10 / 741) and `/panhandle` (10 / 152) are not treated. |

Canonical consolidation (the `-christmas` twin goes to the base slug). Twin first, then base, as clicks / impressions / position.

| Twin slug (`...-2026-christmas`) | Twin | Base |
|---|---|---|
| `riverside-avondale-luminaria` | 5 / 1,005 / 8.71 | 1 / 114 / 7.65 |
| `charlotte-county-chamber-christmas-parade` | 4 / 196 / 8.72 | 10 / 1,019 / 7.76 |
| `key-largo-boat-parade` | 3 / 504 / 7.65 | 3 / 273 / 7.93 |
| `crestview-christmas-parade` | 3 / 333 / 8.33 | 1 / 91 / 8.40 |
| `mount-dora-christmas-walk` | 3 / 111 / 8.34 | 0 / 40 / 8.12 |
| `pinellas-park-holiday-christmas-parade` | 2 / 711 / 8.48 | 24 / 5,292 / 8.11 |
| `palm-bay-holiday-light-parade` | 1 / 859 / 9.92 | 0 / 194 / 9.68 |
| `light-up-clermont` | 1 / 660 / 10.46 | 1 / 753 / 9.29 |
| `light-up-longboat` | 1 / 172 / 8.10 | 1 / 69 / 8.96 |
| `light-up-rockledge` | 1 / 135 / 6.43 | 1 / 77 / 7.58 |
| `sarasota-ballet-nutcracker-venice` | 1 / 67 | 0 / 52 |
| `dunedin-holiday-parade-old-fashioned-christmas` | 1 / 47 / 13.45 | 0 / 493 / 10.92 |
| `merritt-island-holiday-parade` | 0 / 1,278 / 9.00 | 0 / 119 / 8.48 |
| `blackhawk-bluff-christmas-lights` | 0 / 506 / 10.23 | 1 / 489 / 9.84 |
| `lakeland-christmas-parade` | 0 / 383 / 10.85 | 1 / 80 / 13.53 |
| `titusville-christmas-parade` | 0 / 238 | 1 / 166 |
| `venice-christmas-boat-parade` | 0 / 152 | 6 / 929 |
| `palm-coast-starlight-parade` | 0 / 122 | 1 / 26 |
| `christmas-lane-plant-city` | 0 / 121 | 1 / 259 |
| `siesta-key-holiday-parade` | 0 / 106 | 2 / 274 |
| `venice-holiday-parade` | 0 / 55 / 17.75 | 6 / 1,092 / 9.66 |

Live checks on Dec 14, before this release: `merritt-island-holiday-parade-2026-christmas` answered 308 to its base. `venice-holiday-parade-2026-christmas` answered 404 (soft, homepage title, no canonical). Root cause (canonical-links-builder, board #21): a self claim in `CHRISTMAS_DB_RESEARCH_IDS` and no suffix alias, so `retiredChristmasEventTarget` returned null. `siesta-key-holiday-parade-2026-christmas` had the same gap. Both should read 308 to the base after deploy; confirm with `curl -sI` at +1 day. The success measure for this group is the twin's impressions falling to near 0 while the base keeps or gains impressions and clicks. The sum of twin plus base is the number to protect.

### Untouched sibling controls (no edit, no new internal link)

| URL | Current clicks / imp / pos | Why this control |
|---|---|---|
| `suwannee-lights-2026` | 0 / 999 / 9.88 | December lights with an existing answer entry. Entry hash pinned in the test. |
| `zoolights-jacksonville-zoo-2026` | 3 / 347 / 9.08 | December lights. No answer entry. |
| `jacksonville-zoolights-2026` | 0 / 13 | Duplicate of the zoo page. Left alone. |
| `king-fisher-christmas-light-canal-cruise-2026` | 3 / 307 / 8.97 | December lights, bookable. |
| `nye-on-the-pier-st-petersburg-2026` | 2 / 362 / 8.71 | Ends Dec 31, so its late window is short. Existing answer entry pinned. |
| `seminole-tribal-fair-and-pow-wow-2027` | 3 / 538 / 9.27 | Q1 2027 control for Fellsmere and Clewiston. Entry pinned. |
| `sanford-porchfest-2027` | 2 / 269 / 9.77 | Q1 2027 control. No answer entry. |

Excluded from both groups: Bonita Springs Kris Kringle Village (198 clicks, position 3.2, saturated) and most parades, which end before the +14 day read.

Pairing: Dec treatment (Plantation, WEC, Oven Park) against Dec controls (Suwannee, ZooLights, King Fisher, NYE on the Pier). Q1 treatment (Fellsmere, Clewiston) against Q1 controls (Seminole, Sanford Porchfest).

### Attribution limit

Iteration 1 bundles answer copy and hub inbound links on the same treated pages (Plantation, WEC, Oven Park, Fellsmere, Clewiston), so a lift cannot be split between the two. This is intentional, to maximize the chance of a visible effect on tiny counts. Iteration 2 must isolate one lever.

### Hypotheses

Each hypothesis is falsifiable and names the metric.

| Target | Change | Hypothesis | Primary metric |
|---|---|---|---|
| Fellsmere | Snippet now carries free entry and parking, $18 dinners, $20 combo, food close times. On page: festival hours, address, menu and armband prices. | The page already ranks on page 2 for `frog leg festival 2027`. A snippet with the price and closing time answers the question inside the result and lifts CTR above 0.5% once position reaches the top 10. | Impressions and position first, then CTR. |
| Plantation Baptist | Title adds `Plantation Dec 16–27`. Snippet lists exact nights, the address and the new parking lot. The On page "When" row drops the Dec 3 to 13 nights that have passed. | The query is brand-like (`christmas lights in the acres`). The page sits at 10 to 12 with 736 impressions and 0 clicks. Naming exact nights and the parking lot gives a person a reason to click that the old title lacked. CTR rises above 0.5% at constant position. | CTR on US Web, `christmas lights in the acres` and `plantation` variants. |
| Oven Park (Dorothy slug) | New answer: Free to Jan 1, nightly hours, address, Elf Night move and church parking. | A page with no answer entry gets a dated, free, hours-first snippet. CTR rises above 0.6% at position near 11. | CTR and clicks on the combined pair (Dorothy slug plus the 308 slug). |
| WEC Winter Wonderland | Title `Tickets from $8`. Snippet: through Dec 23, 3 p.m. admission, lights at 5, under 5 free, parking free. | At position 9.3 with 1,122 impressions, the 0.09% CTR is a snippet problem, not a ranking problem. A price and a time lift CTR above 0.4%. | CTR at constant position. |
| Clewiston | Title adds `Free Mar 12–13, Diamond Rio`. Snippet: Civic Park address, headliners, no tickets. On page: address, Kids Carnival hours, Sugar Express. | Headliner and free in the title lifts CTR from 0.45% to above 0.8% at constant position 8.8. | CTR; clicks directional. |
| `-christmas` twins | Twin 308 to the base slug (sibling work). | Consolidating the duplicate returns the twin's impressions to the base without a net loss of combined impressions. | Twin plus base combined impressions. |
| `/christmas-in-florida` | Crawlable links to Plantation, WEC and Oven Park (sibling work). | Internal links raise the treated pages' crawl and ranking position by at least one place. | Position of the three linked pages. |

### Measurement rules

Copied from `docs/seo/december-2026-search-review.md`, unchanged.

- Start each test at the actual deployment time of that change. The Dec 8 release (`b4667708d`) covers different work. Do not reuse its window.
- Search Console, US Web, Pacific dates. Omit the deploy day.
- Wait for final data through each end date. Allow the 3 day settlement buffer.
- Use the domain property first, then the www property if needed.
- Keep exports of pages, queries, dates and filters separate. Use property totals, since anonymized queries can be omitted.
- Keep Search Console data private.
- Compare the same weekday count: windows are exact multiples of 7 days.

| Read | Window (after the deploy day) | Use |
|---|---|---|
| +7 days | Days 2 to 8 vs the 7 days before the deploy day | Directional only. Confirm the page is still indexed and the title in the result matches. |
| +14 days | Days 2 to 15 vs the 14 days before the deploy day | Decision read for the December group (Plantation ends Dec 27, WEC Dec 23, Oven Park Jan 1). |
| +28 days | Days 2 to 29 vs the 28 days before the deploy day | Final read for the Q1 group (Fellsmere Jan 21 to 24, Clewiston Mar 12 to 13). |

Late window caveat: WEC ends Dec 23 and Plantation Dec 27, so their +14 day windows contain the closing nights, where demand falls. Read each against the controls over the same days, not against its own pre-deploy trend. `nye-on-the-pier-st-petersburg-2026` ends Dec 31, so it is a weak control for the final week.

Normalize before reading a lift: a treated URL's change in CTR or position minus the mean change of its paired controls over the same days. A lift that the controls share is seasonality, not the treatment.

### Pass, Iterate, Rollback

Thresholds apply per URL on the decision read, after the control adjustment. Minimum 100 impressions in the window, otherwise the verdict is "inconclusive, extend to +28".

| Verdict | Condition |
|---|---|
| Pass | CTR (control adjusted) up by at least 0.25 points, or relative CTR up by 50% or more, with position no worse than 1.0 place and impressions not down by more than 25%. For a twin group: combined impressions down by no more than 10%. |
| Iterate | CTR up less than the Pass bar but not down, or position worse by 1 to 2 places. Change one element (title first, then snippet) and log a new iteration. Never change title and snippet together. |
| Rollback | Control adjusted CTR down by 0.2 points or more, or position worse by more than 2 places, or impressions down by more than 40%, or any treated page drops out of the index or shows a different canonical than itself. For a twin group: combined impressions down by more than 25%, or the base slug returns a non 200 status. Roll back by reverting that entry in `lib/eventVisitAnswers.js` (the page falls back to the generic copy). |

Hard stops, checked at +7 days, regardless of CTR: a wrong date or price on a live page, a treated page returning a non 200 status, or a conflict between the visible schedule and the JSON-LD. Fix first.

### Facts verified (organizer pages read Dec 14, 2026)

- Fellsmere: `https://www.froglegfestival.com/`. 36th annual. Thu Jan 21 to Sun Jan 24, 2027. Free admission and free parking. 22 South Orange St, Fellsmere, FL 32948. Frog leg dinner $18, gator tail dinner $18, combo $20. Drive-through at 21 S Cypress St, cash only. Ride armbands $25 Thu and Sun, $30 Fri and Sat. Not used: the Mesa Park shuttle and the one block south lot (search snippet only), any booth count (the site says "hundreds").
- Plantation Baptist: `https://www.plantationbaptist.org/events/237949931` and `/events/237950105`. Nights Dec 16 to 23 and Dec 26 to 27, 6 to 10 p.m. Nothing on Dec 24 or 25. 11700 NW 28th Ct, Plantation, FL 33323. Use the new church parking lot. Check the church's Christmas Lights Facebook page for changes. Not used: free, tickets, `$10`, "final season". The church pages say nothing about admission, and one third party site's claim of "$10 per vehicle" is unverified.
- Oven Park (page `holiday-light-display-dorothy-b-oven-park-2026`): `https://www.talgov.com/parks/centers-oven`. Nightly Nov 26 to Jan 1, 2027, weather permitting. Weekdays 6 to 10 p.m., weekends 5:30 to 11 p.m. "Both Elf Night and our holiday light display are free and open to the public." 3205 Thomasville Road, Tallahassee, FL 32308. Elf Night moved to Thu Dec 17, 5:30 to 8 p.m., with free parking at Thomasville Road Baptist Church. Not used: drive-through or walk-through (the page implies one and says neither). **Follow up after Dec 17:** reword the Elf Night sentence in the `reason`.
- WEC Winter Wonderland: no new fetch (the site returned 403). Only facts already in `data/christmas-2026-research.json` (`ocala-wec-winter-wonderland-2026`, last checked Oct 13): Nov 27 to Dec 23; admission 3 to 9 p.m., lights on at 5; $8 / $11 Wed, Thu, Sun; $14 / $16 Fri, Sat, Dec 20 to 23; under 5 free; free general parking; some experiences sold separately. Not used: VIP parking price, street address, nightly list, final sale. Re-check in a browser before the +7 day read.
- Clewiston: `https://www.clewistonsugarfestival.com/`, `/attractions`, `/faq`. Fri Mar 12 kickoff and Sat Mar 13, 2027. Free and family friendly. Concerts free, no tickets required. Civic Park, 162 Royal Palm Avenue, Clewiston, FL 33440. Diamond Rio and Ashley Cooke on Mar 13. Kids Carnival free with a waiver: Fri 5:30 to 9:30 p.m., Sat 10 a.m. to 5:30 p.m. Sugar Express train rides Mar 12 and 13. Not used: parking (its page 404s) and the general FAQ hours, which look carried over from 2026.

### Results

_Empty until the first read._

| Read | Date | Treated vs control | Verdict |
|---|---|---|---|
| +7 | | | |
| +14 | | | |
| +28 | | | |

### Next iteration candidates

Dec 14 scout list of live December pages with at least 200 impressions at positions 4 to 15: `leesburg-light-up-venetian-gardens-2026` (7 / 2,004 / 7.26), `marianna-christmas-in-wonder-land-2026` (5 / 904 / 6.28), `lakeland-snowfest-2026` (10 / 699), `winter-springs-winter-wonderland-drive-thru-2026` (17 / 686), `bradenton-holiday-lights-festival-2026` (9 / 519 / 7.66), `light-up-ocala-2026` (6 / 519), `camellia-christmas-maclay-gardens-2026` (5 / 507 / 5.81), `fantasy-lights-festival-palm-coast-2026` (8 / 318 / 6.74), `orlando-whiskey-festival-2027` (6 / 462 / 8.14). Check dates before use: several are ended parades. Do not change a page while it serves as a control.

## SEO-ENGINE-2026-12-16

Separate from ITER1. No ITER1 treatment or control entry was edited. Two site-wide changes do reach those pages: the footer gains two links on every page, and the FAQ wording changes on event pages with no start time (Fellsmere and King Fisher among them). Treated and control pages get the footer links alike.

| Field | Value |
|---|---|
| Branch | `seo/engine-1216` |
| Baseline (Search Console, Nov 18 to Dec 15) | `gasparilla-pirate-fest-2027`: 0 clicks, every query at position 29 to 83. `tampa-gasparilla-parades-2027`: URL is unknown to Google. `river-of-lights-tampa-2026`: URL is unknown to Google. |
| Last Google crawl | Pirate Fest Nov 14, Children's Gasparilla Oct 22 |
| Change 1 | Both guides lead the sitewide footer while current (`lib/footerGuides.js`). |
| Change 2 | Pirate Fest and Children's Gasparilla pages answer start time, route, length and cost from gasparillapiratefest.com. |
| Change 3 | The event FAQ asks "what time" only when the answer has a time, and uses the page's schedule note for the hours. |
| Read | Dec 23 and Jan 6: URL Inspection on the four URLs, then position for `gasparilla` queries. |
| Pass | Both guides indexed by Dec 30, and the Pirate Fest page at 20 or better for at least three `gasparilla` queries by Jan 13. |
