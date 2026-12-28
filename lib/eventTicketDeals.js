// lib/eventTicketDeals.js — ONE registry answering "which affiliate product
// sells the way into this event", read by every surface that renders a
// curated event (the Fall in Florida rails, the Events feed, the
// /florida-events/<slug> page). Before 2026-09-03 the mapping lived inside
// lib/fallPool.js and only the fall rail read it, so the same HHN row was a
// commissioned ticket on one shelf and a plain official link everywhere else.
//
// PRODUCT INTEGRITY is the membership rule (same law as booking integrity):
// the deal must sell THE THING the tile promises —
//   "event-ticket"    the event's own ticket (HHN single night, Not-So-Scary)
//   "park-admission"  park tickets, ONLY when the event is included with
//                     admission (Spooktacular, Brick-or-Treat, Gators Ghosts &
//                     Goblins, EPCOT Food & Wine)
// A separately-ticketed night event must NEVER map to a park-admission deal:
// the reader lands on a day ticket for a night they cannot use, which is a
// trust bug wearing a commission. SEPARATELY_TICKETED below is the pin and
// scripts/check-augtober-rail.mjs executes it.
//
// The deal ids are wf_deals rows that the deals-health cron keeps alive
// (active=true, link_ok=true, CJ-attributed). Event-ticket ids are ALSO pinned
// in lib/deals.js UT_EVENT_DEAL_IDS to the event they sell, so a guard can
// prove the pair without a build-time DB read. Every click goes through
// /api/commerce/go (lib/commerce.js commerceHref): the partner URL never
// appears in the DOM, crawlers are refused before a CJ click can happen, and
// the click is attributable in PostHog.
import { partnerTicketLabel } from "./partnerCopy.js";
import { commerceHref } from "./commerce.js";
import { CJ_PID } from "./deals.js";
import { isBlockedPartnerOffer } from "./partnerOfferHolds.js";
import { siteTodayStr } from "./siteTime.js";

export const UT_VIA = "Undercover Tourist";

// Every provider this registry may name, and the merchant name the CTA label
// prints. Undercover Tourist is a wf_deals row (health-checked, tri-state
// link_ok); Tiqets and Klook are lib/partnerOfferRegistry.js entries — static,
// hand-verified, resolved at redirect time by lib/commerceProviders.js. There
// is no live-health read for those two, which is why liveDeal gating below
// applies ONLY to undercover_tourist.
export const VIA_BY_PROVIDER = Object.freeze({
  undercover_tourist: UT_VIA,
  tiqets: "Tiqets",
  klook: "Klook",
  ticketnetwork: "TicketNetwork",
  viator: "Viator",
});

// 2026-09-15 affiliate coverage audit (owner: "we need to make sure we always
// earn the affiliate commission on all of the programs"). Nine merchants in
// lib/affiliateLibrary.js sell only through Tiqets/Klook — no Undercover
// Tourist admission row exists — so an event included with admission at one of
// them had NO way to carry a commissioned CTA: this registry only ever named a
// wf_deals int. Entries now come in TWO shapes:
//   { deal: <wf_deals int>, product }              — Undercover Tourist (legacy)
//   { provider, offerId: <registry key>, product }  — Tiqets / Klook
// eventTicketDeal() normalizes both to the same descriptor. `deal` survives as
// a numeric alias ONLY on Undercover Tourist rows (deal === offerId) so
// lib/fallPool.js's FALL_EVENT_TICKET_DEALS (a plain event_id -> int map read
// by scripts/check-augtober-rail.mjs and the fall route's bulk wf_deals read)
// keeps working unmodified for the rows it was ever right for.
export const EVENT_TICKET_DEALS = Object.freeze({
  // ── the event's OWN ticket ─────────────────────────────────────────────
  // "mnsshp-2026" (deal 8) REMOVED 2026-10-28: Undercover Tourist's party
  // ticket page now redirects to its general Walt Disney World page, so the
  // Get Tickets button no longer sold the party. See the decision in
  // NO_EXACT_AFFILIATE_PRODUCT below. Re-add only after the exact UT party
  // ticket page is live again (a 2027 season row will need a new event id).
  // 2026-09-03: UT sells HHN's single-night ticket (page H1 "Halloween Horror
  // Nights Single Night Ticket (Universal Orlando)", select nights Aug 28 –
  // Nov 1 2026). The old refusal was about deal 6 (a 3-day park ticket); the
  // rule that produced it is unchanged, the inventory is not.
  "hhn-orlando-2026": { deal: 19, product: "event-ticket" },
  "howl-o-scream-tampa-2026": { deal: 20, product: "event-ticket" },
  "howl-o-scream-seaworld-2026": { deal: 21, product: "event-ticket" },
  // 2026-12-04 owner: fall back to Undercover Tourist deal 38. Viator 3805P5
  // was the exact party ticket (7pm to 12am) under the 2026-11-13 rule, but
  // wf_experiences has had it link_ok=false since 2026-11-27. Deal 38 stays
  // the exact Mickey's Very Merry Christmas Party ticket page, pinned in
  // lib/deals.js UT_EVENT_DEAL_IDS, and is the documented fallback. The
  // event itself remains ticket_status sold_out in wf_events (Disney: all
  // 2026 dates sold out, last verified 2026-12-04), so /api/commerce/go still
  // hands a click with content=mvmcp-2026 to the event page instead of
  // checkout. This mapping only changes the href the homepage and guide
  // cards emit.
  "mvmcp-2026": { deal: 38, product: "event-ticket" },
  "jollywood-nights-2026": { deal: 39, product: "event-ticket" },
  // 2026-11-06: Viator 28841P3 explicitly includes Christmas in the Wild.
  // Browser availability check: Dec 4, 2026, 4 PM, two adults, $69.90 total,
  // Book Now enabled. This is the evening event, not daytime zoo admission.
  "zootampa-christmas-wild-2026": { provider: "viator", offerId: "28841P3", product: "event-ticket" },
  // Same Viator product for the research id. The database row uses the
  // shorter id. Both pages sell Christmas in the Wild, not daytime admission.
  "zootampa-christmas-in-the-wild-2026": { provider: "viator", offerId: "28841P3", product: "event-ticket" },
  // 2026-12-16: Viator 5502830P10 "Enchant Christmas St. Petersburg" is
  // supplied by Enchant Christmas LLC (the organizer itself): admission to the
  // Enchant Christmas Experience at Tropicana Field (light maze, Santa,
  // entertainment; parking, skating and Ferris wheel not included), the same
  // dated general admission ticket the organizer sells. Read that day: Check
  // Availability live, from $30.26, free cancellation up to 24 hours. The run
  // ends Dec 27, 2026. All three ids are the same event card.
  "enchant-stpete-2026": { provider: "viator", offerId: "5502830P10", product: "event-ticket" },
  "enchant-christmas-st-petersburg-2026": { provider: "viator", offerId: "5502830P10", product: "event-ticket" },
  "enchant-st-petersburg-2026": { provider: "viator", offerId: "5502830P10", product: "event-ticket" },
  // ── included with park admission → park tickets ARE the way in ─────────
  "seaworld-spooktacular-2026": { deal: 7, product: "park-admission" },
  "brick-or-treat-2026": { deal: 16, product: "park-admission" },
  "gatorland-ghosts-goblins-2026": { deal: 13, product: "park-admission" },
  "epcot-food-wine-2026": { deal: 5, product: "park-admission" },
  // 2026-09-15 affiliate coverage audit: three holiday runs at parks UT already
  // sells, each confirmed on the organizer's own page as included with regular
  // admission (the same rule Spooktacular and Brick-or-Treat pass):
  //   Busch Gardens: "Christmas Town is included with your Busch Gardens admission"
  //   SeaWorld: "SeaWorld's Christmas Celebration is included with theme park admission"
  //   LEGOLAND: "Christmas Bricktacular is included in General Park Admission"
  // Additional 2026 holiday mappings below were reverified on 2026-09-21.
  // 2026-11-09: these three sell the park's exact one-day ticket (wf_deals
  // 65, 62, 64), not the resort landing page (15, 7, 16). Halloween rows
  // above stay on the resort pages. 65 is the Busch Gardens single-day page
  // from the approved URL list. Row 63 is an earlier wrong destination.
  "christmas-town-2026": { deal: 65, product: "park-admission" },
  // Research and guide ids for the same included holiday runs. The ticket
  // follows the card the page actually renders.
  "busch-gardens-christmas-town-2026": { deal: 65, product: "park-admission" },
  "christmastown-buschgardens-2026": { deal: 65, product: "park-admission" },
  "seaworld-orlando-christmas-2026": { deal: 62, product: "park-admission" },
  "seaworld-christmas-celebration-2026": { deal: 62, product: "park-admission" },
  "seaworld-christmas-2026": { deal: 62, product: "park-admission" },
  "legoland-fl-holidays-2026": { deal: 64, product: "park-admission" },
  "legoland-christmas-bricktacular-2026": { deal: 64, product: "park-admission" },
  "holidays-at-legoland-florida-2026": { deal: 64, product: "park-admission" },
  // New Year's Eve 2026 (owner 2026-12-16, maximize New Year's partner sales):
  // each park's own page says its Dec 31 celebration and fireworks are
  // included with park admission (lib/newYearsEve.js, lib/newYearsEvePicks2026.js),
  // so the park's admission ticket is the exact product. Same deals as the
  // parks' Christmas rows above.
  "seaworld-orlando-nye-2026": { deal: 62, product: "park-admission" },
  "legoland-florida-kids-nye-2026": { deal: 64, product: "park-admission" },
  "busch-gardens-tampa-nye-2026": { deal: 65, product: "park-admission" },
  // 2026-12-21: kennedyspacecenter.com/event/holidays-in-space-drone-show-spectacular
  // reads "Included with Admission" (nightly Dec 20 to 30, 6:50 PM, not Dec
  // 25); only a rooftop VIP viewing spot is sold separately. Visitor complex
  // admission is the way in, and deal 17 is Undercover Tourist's Kennedy Space
  // Center ticket (lib/deals.js UT_PLACE_DEAL_IDS). affiliate-coverage had
  // paged this row as a sellable event with no button since Dec 19.
  "holidays-in-space-drone-show-kennedy-space-center-2026": { deal: 17, product: "park-admission" },
  // 2026-09-21 current organizer evidence:
  // Disney labels EPCOT Festival of the Holidays "included with admission".
  // Universal's 2026 holiday release says in-park holiday experiences are
  // included with regular theme-park admission.
  // Sideshow Obscura is the HHN tribute store inside Universal Studios
  // Florida, a themed gift shop and not an event product. Its old mapping sold
  // Universal's 3 day pass (deal 6) and was removed 2026-10-29: see
  // NO_EXACT_AFFILIATE_PRODUCT below.
  // 2026-11-09: EPCOT's own one-day base ticket (wf_deals 61), not the
  // Walt Disney World resort page (deal 5). The two WDW season cards stay
  // on deal 5 because they are not an EPCOT-only ticket.
  "epcot-festival-holidays-2026": { deal: 61, product: "park-admission" },
  // 2026-11-10: the Universal Christmas cards sell the one-day, one-park base
  // ticket (wf_deals 66, migration 20261110140000), not the 3-day ticket
  // (deal 6). Row 6 stays the Universal ticket for every other surface.
  "universal-orlando-holidays-2026": { deal: 66, product: "park-admission" },
  "universal-holidays-2026": { deal: 66, product: "park-admission" },
  // 2026-11-06: these independently published research cards were omitted
  // from the DB-only coverage watch. They are INCLUDED experiences, never
  // dining packages, Holiday Tours, or Disney's separately ticketed parties.
  "epcot-candlelight-2026": { deal: 61, product: "park-admission" },
  "wdw-holiday-season-2026": { deal: 5, product: "park-admission" },
  "wdw-holidays-2026": { deal: 5, product: "park-admission" },
  "universal-studios-holiday-parade-2026": { deal: 66, product: "park-admission" },
  "islands-adventure-grinchmas-2026": { deal: 66, product: "park-admission" },
  // gatorland.com/holiday-hohoho-down-2026/: all holiday entertainment is
  // included with regular admission on Dec 5, 6, 12, 13, 19 and 20.
  // 2026-12-07: Undercover Tourist's public 1-day page
  // /orlando/1-day-gatorland-ticket/ says this event is included in park
  // admission on those dates. The kept database page uses the longer slug
  // and was still sending people to the events listing. Same admission row,
  // not a second event.
  "gatorland-holiday-ho-down-2026": { deal: 13, product: "park-admission" },
  "gatorland-holiday-ho-ho-ho-down-2026": { deal: 13, product: "park-admission" },
  // 2026-12-07: Tiqets "Zoo Lights at Zoo Miami" (p1080713) is the evening
  // ticket. The page read that day said open 6:30 to 10:00 p.m., from $25,
  // evening admission only, daytime admission not included. Viator 53846P6
  // is the same kind of ticket and was unavailable ("this product is
  // unavailable"), so it is not mapped.
  "zoo-lights-miami-2026": { provider: "tiqets", offerId: "miami-event-zoo-lights", product: "event-ticket" },
  // mosi.org/event/santa-in-space/: Dec 12, included with general admission.
  "mosi-santa-in-space-2026": { provider: "tiqets", offerId: "tampa-hook-mosi", product: "park-admission" },
  // 2026-10-25 affiliate-coverage leak fix: peppapigthemepark.com/florida/
  // things-to-do/special-events/peppa-s-halloween-party/ states "Included in
  // General Admission" (select dates Oct 3–31, 2026). lib/affiliateLibrary.js
  // peppa-pig-theme-park carries admission: ut(18) (wf_deals row 18).
  "peppas-halloween-party-2026": { deal: 18, product: "park-admission" },
  // ── Tiqets-only merchant, included with admission on the organizer's OWN
  // page (2026-09-15 affiliate coverage audit; owner directive above) ────────
  // zoomiami.org/zoo-boo, read 2026-09-15, states as a page heading:
  //   "Included with Zoo Miami Admission"
  // lib/affiliateLibrary.js's zoo-miami merchant carries no Undercover Tourist
  // admission row (Zoo Miami is Tiqets-only), so the way in is Tiqets' Zoo
  // Miami ticket — the same product rule as every UT park-admission row above,
  // on a different partner.
  "zoo-boo-zoo-miami-2026": { provider: "tiqets", offerId: "miami-hook-zoo-miami", product: "park-admission" },
  // 2026-10-13 revenue-integrity pass. EXACT event product on Tiqets, real-browser
  // verified live that day (see lib/partnerOfferRegistry.js): the event's own
  // ticket, so product "event-ticket" (separately ticketed; never admission).
  "zootampa-creatures-2026": { provider: "tiqets", offerId: "tampa-event-zootampa-creatures-of-the-night", product: "event-ticket" },
  // Disney's own pages, read through search results 2026-10-13 (no Disney fetch,
  // AGENTS.md section 8): "This festival is included with your valid EPCOT
  // admission." Same rule and deal as epcot-festival-holidays-2026 above.
  "epcot-festival-arts-2027": { deal: 5, product: "park-admission" },
  "epcot-flower-garden-2027": { deal: 5, product: "park-admission" },
  // cmaquarium.org/event/halloween-spookquarium-2026/ (updated 2026-10-13):
  // "Trick-or-treat stations included with Clearwater Marine Aquarium general
  // admission from 3:00pm-7:00pm." Tiqets "Clearwater Marine Aquarium: Entry
  // Ticket" was "Available today" the same day.
  "hw26-halloween-spookquarium-clearwater-2026": { provider: "tiqets", offerId: "tampa-drive-clearwater-aquarium", product: "park-admission" },
  // 2026-11-27 (owner: "Yes, find them"). flaquarium.org/events/christmas-tidings/
  // reads "Christmas Tidings is included in general admission", Nov 27, 2026 to
  // Jan 3, 2027. Tiqets "The Florida Aquarium: Entry Ticket" (p975440) read the
  // same day: bookable ("Select a date", from $39.95) and it lists "Christmas
  // Tidings, Until 2 January 2027" under Current exhibitions. The ticketed
  // Member Nights (Nov 27, Dec 11) are not this product and are not claimed.
  "christmas-tidings-florida-aquarium-2026": { provider: "tiqets", offerId: "tampa-deal-florida-aquarium", product: "park-admission" },
  // 2026-10-28 Halloween affiliate pass, organizer pages read in a real browser:
  //   visitsealife.com/orlando/.../pirates-of-the-haunted-seas/: "Weekends Now -
  //   November 1st" / "Included with Admission"
  //   madametussauds.com/orlando/.../the-great-wax-heist/: "October 1–31, 2026" /
  //   "Included with admission | During daily operation"
  // Tiqets "SEA LIFE Orlando: Entry Ticket" (p976215) and "Madame Tussauds
  // Orlando: Entry Ticket" were both bookable ("Open today" / "Available today")
  // the same day. Same park-admission rule as Spookquarium above.
  // Crayola Experience's Screamin' Green Hauntoween is NOT mapped: its page
  // never states the event is included with admission.
  "hw26-pirates-of-the-haunted-seas-at-sea-life-orlando-2026": { provider: "tiqets", offerId: "orlando-tonight-sealife", product: "park-admission" },
  "hw26-the-great-wax-heist-at-madame-tussauds-orlando-2026": { provider: "tiqets", offerId: "orlando-hook-madame-tussauds", product: "park-admission" },
  // 2026-10-29 Halloween affiliate pass: the show's OWN TicketNetwork event
  // page (event id 8233860, content-checked on the arena's TicketNetwork
  // listing; see lib/partnerOfferRegistry.js). After Oct 31 ET the registry
  // falls back to the arena page, one hop.
  "nightmare-on-channelside-2026": { provider: "ticketnetwork", offerId: "tampa-event-nightmare-on-channelside-2026", product: "event-ticket" },
});

// Events sold on their own ticket. A park-admission deal is the WRONG product
// for every one of these, whether or not a mapping exists yet.
export const SEPARATELY_TICKETED = Object.freeze([
  "mosi-holiday-laser-2026",
  "mnsshp-2026", "hhn-orlando-2026", "howl-o-scream-tampa-2026", "howl-o-scream-seaworld-2026",
  "mvmcp-2026", "jollywood-nights-2026",
  "zootampa-creatures-2026",
  "asian-lantern-festival-central-florida-zoo-2026",
  "cf-zoo-lantern-festival-2026",
  "zootampa-christmas-in-the-wild-2026",
  "zootampa-christmas-wild-2026",
  "screamageddon-2026",
  "candlelight-haunted-orlando-2026",
  "roars-smores-snores-spooktacular-campout-zoo-miami-2026",
  "zoo-miami-monster-masquerade-2026",
  "zoo-lights-miami-2026",
  "rock-the-universe-2027",
  "nightmare-on-channelside-2026",
  "christmas-at-gaylord-palms-2026",
]);

// A separate ticket by itself is NOT permission to suppress revenue coverage.
// Affiliate catalogs change. Every reviewed "no exact product" decision expires
// quickly so the nightly coverage job turns red again and forces a re-check.
// Mapped products always win before this registry is consulted.
export const NO_EXACT_AFFILIATE_PRODUCT = Object.freeze({
  // 2026-11-16 re-check (the 11-13 reviewBy lapsed and affiliate-coverage
  // paged "leak"): mosi.org/event/laser-light-shows lists "Laser Light Show:
  // Holiday" Dec 26, 2026 8:15 pm, "Separate tickets are required for each
  // showtime", sold on shop.mosi.org only ($10 members, $13 nonmembers). No
  // partner product for the show turned up. Decision unchanged.
  // 2026-12-22 re-check (reviewBy 12-21 lapsed): web search with the partner
  // names and wf_experiences found no partner product for it. Unchanged.
  "mosi-holiday-laser-2026": Object.freeze({
    reviewedAt: "2026-12-22", eventEndsOn: "2026-12-26", reviewBy: "2026-12-26",
    reason: "Rechecked 2026-12-07. MOSI still sells the Dec 26 8:15 p.m. Holiday laser show on its own site ($10 members, $13 others). No Tiqets, Viator, Klook, Ticketmaster, or TicketNetwork product for that showtime. The Tiqets MOSI admission page is daytime entry, not this show.",
  }),
  // 2026-10-28 owner approved fix (FIX MICKEY). Real browser, same evening:
  // undercovertourist.com/orlando/mickeys-not-so-scary-halloween-party-ticket/
  // redirects to /orlando/walt-disney-world-resort/ (party ticket gone), and
  // Viator 3805P8 lists the party "from $0" with nothing bookable (denylisted in
  // lib/viatorDenylist.js). Disney itself was NOT checked (owner ban on any
  // automated access to disneyworld.disney.go.com), so this says only that our
  // partners have no tickets, never that the party is sold out.
  "mnsshp-2026": Object.freeze({
    reviewedAt: "2026-10-28",
    eventEndsOn: "2026-10-31",
    reviewBy: "2026-10-31",
    reason: "Undercover Tourist party ticket page redirects to the general Disney World page and Viator 3805P8 has no bookable inventory (2026-10-28); Disney availability not checked (no automated Disney access)",
    visitorNote: "Party tickets are currently unavailable through our booking partners. Check Disney for any remaining nights, or pick a family Halloween event below that you can still book.",
    alternatives: Object.freeze([
      Object.freeze({ href: "/florida-events/seaworld-orlando-halloween-spooktacular-2026", label: "SeaWorld Halloween Spooktacular, Oct 30, 31 and Nov 1, included with SeaWorld admission" }),
      Object.freeze({ href: "/florida-events/legoland-florida-brick-or-treat-2026", label: "LEGOLAND Brick or Treat, Oct 30 and 31, included with LEGOLAND admission" }),
      Object.freeze({ href: "/florida-events/pirates-of-the-haunted-seas-at-sea-life-orlando-2026", label: "Pirates of the Haunted Seas at SEA LIFE Orlando, Oct 31 and Nov 1, included with aquarium admission" }),
    ]),
  }),
  // 2026-10-29: Sideshow Obscura is the HHN35 Tribute Store, a themed retail
  // shop inside Universal Studios Florida (merchandise, open during park hours,
  // no HHN ticket needed to shop; deeparrival.com and touringplans.com). Park
  // admission is not a ticket to the store, so no commissioned button.
  "sideshow-obscura-hhn35-2026": Object.freeze({
    reviewedAt: "2026-10-29",
    eventEndsOn: "2026-11-01",
    reviewBy: "2026-11-01",
    reason: "a themed gift shop inside Universal Studios Florida, not a ticketed event; its old Book Now sold a 3 day Universal pass (2026-10-29)",
    visitorNote: "This is a themed gift shop inside Universal Studios Florida, not a ticketed event. Shopping there is covered by regular park admission.",
  }),
  // Zoo Lights moved to EVENT_TICKET_DEALS on 2026-12-07 (Tiqets p1080713
  // was bookable that day). Do not put a no-product decision back on top of it.
  // 2026-11-27: Disney's Days of Christmas is a year-round Christmas shop in
  // the Disney Springs Marketplace (lib/christmasLocalPlaces2026.js), not a
  // ticketed event. The walt-disney-world merchant's park ticket is not a way
  // into a shop, so no commissioned button. Disney was not checked (owner ban
  // on automated access to disneyworld.disney.go.com).
  // 2026-12-21 re-review (the 12-11 reviewBy lapsed and affiliate-coverage
  // paged "leak"): still a shop you walk into, so no ticket can exist for it.
  // Next review at the 14-day limit.
  "disney-days-of-christmas-shop-2026": Object.freeze({
    reviewedAt: "2026-12-21",
    eventEndsOn: "2027-01-06",
    reviewBy: "2027-01-04",
    reason: "a year-round shop in the Disney Springs Marketplace, not a ticketed event; a Walt Disney World park ticket is not a way into it (2026-11-27)",
  }),
  // 2026-10-13: centralfloridazoo.org/lanterns: "Only a ticket to Asian Lantern
  // Festival: Into the Wild is required... Tickets can only be purchased on our
  // website." Sold on shop.centralfloridazoo.org since Oct 1; Tiqets lists only
  // the daytime zoo admission, which is not this event.
  // 2026-10-28 re-review: still sold only on shop.centralfloridazoo.org (zoo's
  // "Tickets now on sale" release); no Tiqets/Klook/UT product for the festival.
  // 2026-11-16 re-check (the 11-10 reviewBy lapsed and affiliate-coverage
  // paged "leak"): centralfloridazoo.org/lanterns still reads "Tickets can only
  // be purchased on our website" (Nov 13, 2026 to Jan 17, 2027, 6-10 p.m.);
  // no Tiqets, Klook or Undercover Tourist product for the festival found.
  // 2026-12-22 re-check (reviewBy 12-21 lapsed): web search with the partner
  // names and wf_experiences found no partner product for it. Unchanged.
  "asian-lantern-festival-central-florida-zoo-2026": Object.freeze({
    reviewedAt: "2026-12-22",
    eventEndsOn: "2027-01-17",
    reviewBy: "2027-01-05",
    reason: "Rechecked 2026-12-07. The zoo still sells timed entry on its own site (centralfloridazoo.org). No Tiqets, Viator, Klook, or Undercover Tourist product for the lantern festival. Daytime zoo admission is a different ticket.",
  }),
  // 2026-12-22 re-check (reviewBy 12-21 lapsed): web search with the partner
  // names and wf_experiences found no partner product for it. Unchanged.
  "cf-zoo-lantern-festival-2026": Object.freeze({
    reviewedAt: "2026-12-22",
    eventEndsOn: "2027-01-17",
    reviewBy: "2027-01-05",
    reason: "Same festival as asian-lantern-festival-central-florida-zoo-2026. Rechecked 2026-12-07. Sold on the zoo site only. No partner product for the lantern nights.",
  }),
  // zoomiami.org/monster re-read 2026-10-13: "October 17, 2026 7 p.m. - 11 p.m.
  // Adults Only (21+)", GA $150, sold on Zoo Miami's own site.
  "zoo-miami-monster-masquerade-2026": Object.freeze({
    reviewedAt: "2026-10-13",
    eventEndsOn: "2026-10-17",
    reviewBy: "2026-10-17",
    reason: "21+ evening event sold only on zoomiami.org/monster ($150 GA, re-read 2026-10-13); Tiqets Zoo Miami admission is a daytime ticket, not equivalent; event is 2026-10-17",
  }),
  // centralfloridazoo.org/zoo-boo-bash/ says "All activities are included with
  // Zoo admission" BUT the zoo sells its own "ZOO BOO BASH EVENT TICKETS" at
  // special-event-day pricing ("special events days with higher general
  // admission entry fees"). Not verified that the standard Tiqets "Skip The
  // Line Ticket" (sold Sat Oct 17 at $23) is valid at event-day pricing, so it
  // is not mapped (park-admission rule needs proof the ticket gets you in).
  // 2026-10-28 re-review: unchanged; final event day is 10-31, so the decision
  // runs to the event's end.
  "hw26-zoo-boo-bash-at-central-florida-zoo-sanford-2026": Object.freeze({
    reviewedAt: "2026-10-28",
    eventEndsOn: "2026-10-31",
    reviewBy: "2026-10-31",
    reason: "zoo sells separate Zoo Boo Bash event tickets at event-day pricing; Tiqets standard admission not verified valid for event days (re-checked 2026-10-28); final day 10/31",
  }),
  // universalorlando.com lists it as a "Separately Ticketed Event" sold on
  // Universal's own web store (on sale Sept 15; store.universalorlando.com
  // 1-night event ticket from $109.99, read 2026-10-13). No exact partner
  // product; Undercover Tourist sells park tickets/packages only. Owner
  // declined resale listings (2026-09-23).
  // Founder reversal, 2026-10-23: Gabe reversed that 2026-09-23 no on resale
  // tickets and approved the TicketNetwork resale offer for World Series
  // Game 3 (stpete-event-ws-game-3-2026, PR #1897). See
  // docs/revenue/resale-tickets.md. This Rock the Universe row is unchanged.
  // Affiliate disclosure on the Game 3 offer is unchanged.
  // 2026-10-28 re-review: still a Universal-store-only event ticket; no partner
  // product found for the 2027 dates.
  // 2026-11-16 re-check (the 11-10 reviewBy lapsed and affiliate-coverage
  // paged "leak"): universalorlando.com rock-the-universe/tickets sells
  // "Individual Tickets: Event Only" for Jan. 22 and 23, 2027 ("Separate event
  // admission is required"); no partner product for the event found.
  // 2026-12-22 re-check (reviewBy 12-21 lapsed): web search with the partner
  // names and wf_experiences found no partner product for it. Unchanged.
  "rock-the-universe-2027": Object.freeze({
    reviewedAt: "2026-12-22",
    eventEndsOn: "2027-01-23",
    reviewBy: "2027-01-05",
    reason: "Rechecked 2026-12-07. Still a separate Universal event ticket for Jan 22 and 23, 2027. Ticketmaster's Rock the Universe artist page listed no upcoming concerts. No Viator, TicketNetwork, or Undercover Tourist event page. A park admission ticket is not this event. Resale listings stay off this row.",
  }),
  // 2026-12-07: Saturday Dec 19, 2026, 6 p.m., $65 including parking, sold on
  // tickets.kennedyspacecenter.com category his26. That store page also lists
  // a separate drone-show VIP product, so it is the holiday category, not a
  // single SKU. No Viator, Tiqets, Klook, Undercover Tourist, Ticketmaster,
  // or TicketNetwork page for this night. Headout lists it and is not a
  // Wayfind partner. Daytime Holidays in Space admission is a different product.
  "kennedy-under-the-stars-holiday-edition-2026": Object.freeze({
    reviewedAt: "2026-12-07",
    eventEndsOn: "2026-12-19",
    reviewBy: "2026-12-21",
    reason: "Separately ticketed after-hours event on Dec 19, 2026. No partner catalog page for that night. Kennedy Space Center daytime admission does not include it.",
  }),
  // 2026-11-10: ICE!, Snow Flow tubing, and the holiday cirque show are sold
  // on tickets.gaylordpalms.com. No wired partner has that exact product.
  // Viator 3170P67 (and the same GetYourGuide tour) is a multi stop bus that
  // includes ICE plus gingerbread and Lake Eola, not this ticket. GetYourGuide
  // is not a live provider. Tiqets and Klook have no exact ICE, tubing, or
  // cirque product. Undercover Tourist /orlando/gaylord-palms-hotel opens a
  // generic Orlando hotel list. The organizer ticket stays the way in.
  // 2026-11-27 re-check (the 11-24 reviewBy lapsed): search still shows the
  // ICE! tickets only on tickets.gaylordpalms.com; no Tiqets, Klook, Undercover
  // Tourist or Viator listing for the exact ticket turned up. Decision unchanged.
  // 2026-12-22 re-check (the 12-11 reviewBy lapsed): web search for ICE! at
  // Gaylord Palms with Viator, Tiqets, Klook or Undercover Tourist found only
  // the resort's own ticket pages and press; Wayfind's partner catalog
  // (wf_experiences) has no Gaylord, ICE! or Snow Flow product. Unchanged.
  "christmas-at-gaylord-palms-2026": Object.freeze({
    reviewedAt: "2026-12-22",
    eventEndsOn: "2027-01-03",
    reviewBy: "2027-01-03",
    reason: "ICE!, Snow Flow tubing, and the holiday cirque show are sold on tickets.gaylordpalms.com. Viator 3170P67 is a multi stop holiday bus, not this ticket. Tiqets, Klook, and Undercover Tourist have no exact product. Recheck partner catalogs before mapping.",
  }),
});

/**
 * Pure: the no-exact-product decisions whose reviewBy is BEFORE `today` while
 * the event is still ahead (eventEndsOn >= today). This is the recurrence
 * guard's predicate (scripts/check-no-product-review.mjs): a decision nobody
 * re-reviewed must fail CI instead of silently turning the nightly coverage
 * job red. `today` is always passed in; nothing here reads the clock.
 */
export function staleNoProductDecisions(today, registry = NO_EXACT_AFFILIATE_PRODUCT) {
  const t = String(today || "");
  return Object.entries(registry)
    .filter(([, row]) => String(row.reviewBy) < t && (!row.eventEndsOn || String(row.eventEndsOn) >= t))
    .map(([eventId, row]) => ({ eventId, reviewBy: row.reviewBy }));
}

/**
 * Visitor facing availability note for an event whose partner tickets are
 * gone: { note, alternatives:[{href,label}] } while the decision is current,
 * else null. Only decisions that carry a visitorNote produce one.
 */
export function partnerAvailabilityNote(eventId, today = siteTodayStr()) {
  const row = affiliateNoProductDecision(eventId, today);
  if (!row || !row.visitorNote) return null;
  return { note: row.visitorNote, alternatives: Array.isArray(row.alternatives) ? row.alternatives : [] };
}

export function affiliateNoProductDecision(eventId, today = siteTodayStr()) {
  const key = String(eventId || "").replace(/^wfc:/, "");
  const row = NO_EXACT_AFFILIATE_PRODUCT[key];
  if (!row) return null;
  return String(today || "") <= row.reviewBy ? row : null;
}

// Ended 2026 Halloween event tickets. After the last night the wf_deals rows
// are active=false, so the anon read behind /api/commerce/go returns no row
// and the click fails offer-not-found. In the last 30 days that was 16
// failures: deal 19 ten times, deal 21 three times, deal 8 two times, deal 20
// once. Deal 8 is already unmapped. These three stay mapped through their
// last night and stop the day after.
export const RETIRED_UT_DEAL_ENDS = Object.freeze({
  19: "2026-11-01",
  20: "2026-10-31",
  21: "2026-10-31",
});
export const RETIRED_UT_DEALS = new Set(Object.keys(RETIRED_UT_DEAL_ENDS).map(Number));

export function utDealStillForSale(dealId, today = siteTodayStr()) {
  const end = RETIRED_UT_DEAL_ENDS[dealId];
  if (!end) return true;
  return String(today || "") <= end;
}

/**
 * Normalize a registry row to one shape regardless of which provider sells
 * it: { provider, offerId, deal, product }. `deal` is present, and equals
 * `offerId`, ONLY for an Undercover Tourist row — that is the numeric alias
 * lib/fallPool.js's FALL_EVENT_TICKET_DEALS and every guard that reads
 * `entry.deal` still expect. A Tiqets/Klook row carries no `deal` key.
 * A retired Undercover Tourist deal returns null so no surface emits the link.
 */
export function eventTicketDeal(eventId, today = siteTodayStr()) {
  const key = String(eventId || "").replace(/^wfc:/, "");
  const raw = EVENT_TICKET_DEALS[key];
  if (!raw) return null;
  if ("deal" in raw && !utDealStillForSale(raw.deal, today)) return null;
  const offerId = "deal" in raw ? raw.deal : raw.offerId;
  if (isBlockedPartnerOffer(offerId)) return null;
  if ("deal" in raw) return { provider: "undercover_tourist", offerId: raw.deal, deal: raw.deal, product: raw.product };
  return { provider: raw.provider, offerId: raw.offerId, product: raw.product };
}

// Can this wf_deals row be served as a ticket CTA? ONE predicate, shared by
// every route that reads wf_deals in bulk, so the tri-state health rule cannot
// drift per caller. link_ok is TRI-STATE everywhere in this repo:
//   true   probe saw the merchant page alive
//   false  proven dead (404/410 twice, or an untracked repair) -> never serve
//   null   unknown: blocked (403/429), never probed, or transient error -> SERVE
// PR #1200 (2026-09-09) made the deals-health cron write null on Cloudflare
// 403 instead of true, which is correct. Undercover Tourist 403s every
// non-browser fetch, so from that day EVERY UT row carried link_ok=null. The
// fall route's own filter tested `deal.link_ok` for truthiness, dropped all 18
// rows, and every Fall in Florida ticket CTA (HHN, both Howl-O-Screams,
// Not-So-Scary, Spooktacular, Brick-or-Treat, Gatorland, EPCOT) silently fell
// back to "Event details" on the organizer's own site — zero commission for
// six days on the season's highest-intent traffic. Unknown is not dead.
// scripts/check-affiliate-coverage.mjs executes this with link_ok=null.
export function isServableDeal(deal) {
  if (!deal || typeof deal !== "object") return false;
  if (deal.active === false) return false;
  if (deal.link_ok === false) return false;
  return typeof deal.affiliate_url === "string" && deal.affiliate_url.includes(CJ_PID);
}

// The link a card or page renders. `surface` rides along to /api/commerce/go
// and is what PostHog attributes the click to (the CJ SID on an Undercover
// Tourist row is the wf_deals row's own, e.g. coupon_hos_tampa — verified live
// 2026-09-16 on the Howl-O-Scream redirect; per-surface reads live in PostHog).
// provider/offerId come from the normalized entry, so a Tiqets/Klook offer id
// (a partnerOfferRegistry key, not an int) routes through the SAME redirect,
// resolved at click time by lib/commerceProviders.js.
export function eventTicketHref(eventId, { surface = "event", clickId = null, page = null } = {}) {
  const entry = eventTicketDeal(eventId);
  if (!entry) return null;
  return commerceHref({ provider: entry.provider, offerId: entry.offerId, surface, contentId: String(eventId || "").replace(/^wfc:/, ""), clickId, ...(page ? { page } : {}) });
}

// The full CTA descriptor. `liveDeal` is the wf_deals row when the caller has
// one (the fall route reads them in bulk) — a row the cron has retired
// (active=false or link_ok=false) hides the CTA rather than sending a reader
// to a dead partner page. liveDeal gating is an UNDERCOVER TOURIST concept
// only: Tiqets/Klook offers have no wf_deals row and resolve from the static,
// hand-verified partnerOfferRegistry, so a liveDeal argument is simply ignored
// for those providers.
export function eventTicketCta(eventId, { surface = "event", liveDeal = undefined, page = null } = {}) {
  const entry = eventTicketDeal(eventId);
  if (!entry) return null;
  if (entry.provider === "undercover_tourist") {
    if (liveDeal === null) return null;
    if (liveDeal && (liveDeal.active === false || liveDeal.link_ok === false)) return null;
  }
  const href = eventTicketHref(eventId, { surface, ...(page ? { page } : {}) });
  if (!href) return null;
  const via = VIA_BY_PROVIDER[entry.provider] || entry.provider;
  return {
    href, via, provider: entry.provider, deal_id: entry.deal, offer_id: entry.offerId, product: entry.product,
    label: partnerTicketLabel(via, { product: entry.product }),
  };
}
