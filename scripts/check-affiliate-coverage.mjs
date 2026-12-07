#!/usr/bin/env node
// scripts/check-affiliate-coverage.mjs — A CARD THAT MATCHES AN AFFILIATE
// NEVER SHIPS A RAW LINK BY ACCIDENT.
//
// THE INCIDENT (owner, 2026-09-15). The Fall in Florida Howl-O-Scream card
// rendered "Event details ↗" to buschgardens.com although wf_deals row 20
// (Undercover Tourist's single-night Howl-O-Scream ticket, CJ-attributed) had
// been mapped to it since 2026-09-03. PR #1200 (2026-09-09) correctly made
// the deals-health cron write link_ok=NULL on a Cloudflare 403 — and
// undercovertourist.com 403s every non-browser probe, so all 18 UT rows went
// null on the next run. app/api/events/fall/route.js filtered its bulk read
// with `deal.active && deal.link_ok && …`: null is falsy, every UT row was
// dropped, eventTicketCta received liveDeal=null and (correctly) returned no
// CTA, and the card fell through to the organizer's site. Six days of the
// season's highest-intent traffic, zero commission. scripts/check-event-
// ticket-deals.mjs was green the whole time: it executes eventTicketCta with
// hand-built liveDeal shapes but never the ROUTE'S OWN FILTER, so it proved
// the library's contract and never the caller that broke it.
//
// What this locks, BY CALL where a call exists:
//   1. UNKNOWN IS NOT DEAD. isServableDeal({link_ok:null}) is true; only
//      link_ok === false / active === false / a lost PID refuse. Red-proven
//      by the exact row shape that shipped the bug.
//   2. ONE PREDICATE. The fall route imports isServableDeal and its wf_deals
//      filter calls it — no inline health test that can drift again.
//   3. NO STRICT-TRUTHY link_ok GATE ANYWHERE. Comment- and string-stripped
//      scan of app/ + lib/: `x.link_ok` may only be compared with === / !==
//      (or read as a value into an object/ternary), never used as a boolean.
//      The scanner is proven against a positive and a negative control first.
//   4. THE REDIRECT REFUSES A PROVEN-DEAD UT ROW. PROVIDERS.undercover_tourist
//      carries deadColumn "link_ok", so a page that builds its CTA from the
//      static registry with no live row in hand still cannot 302 a click to
//      a row the cron has proven dead.
//   5. THE LIBRARY IS INTERNALLY TRUE. Every park-admission mapping in
//      EVENT_TICKET_DEALS uses the admission row the library holds for that
//      merchant; no admission row is an event-ticket row; every Tiqets/Klook
//      offer id resolves in PARTNER_OFFER_REGISTRY under that provider.
//   6. COVERAGE CLASSIFIES CORRECTLY, executed on the real shapes: a mapped
//      event, an unmapped event at a sellable merchant (the leak), a Tiqets-
//      only merchant, a merchant nobody sells, and a sibling park on a shared
//      host (seaworld.com/san-diego is not SeaWorld Orlando).
//   7. THE WATCH IS WIRED. app/api/cron/affiliate-coverage exists, is
//      scheduled in vercel.json, and its pulse rule reports succeeded=0 when
//      any event is in the leak state (executed, not read).
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EVENT_TICKET_DEALS, SEPARATELY_TICKETED, isServableDeal, eventTicketCta, eventTicketDeal, NO_EXACT_AFFILIATE_PRODUCT, staleNoProductDecisions } from "../lib/eventTicketDeals.js";
import { curatedToFeedEvent, eventDetailTicketAction } from "../lib/curatedEvents.js";
import { UT_EVENT_DEAL_IDS, CJ_PID } from "../lib/deals.js";
import { PROVIDERS } from "../lib/commerceProviders.js";
import { PARTNER_OFFER_REGISTRY, partnerOfferById } from "../lib/partnerOfferRegistry.js";
import { PLACE_PARTNER_PICKS, placePartnerPick } from "../lib/placePartnerPicks.js";
import { TP_PROGRAMS, isTpProgramLive } from "../lib/travelpayouts.js";
import { partnerTicketLabel } from "../lib/partnerCopy.js";
import { venueOfferFor } from "../lib/venueOffers.js";
import { bookItTarget } from "../lib/monetize.js";
import { AFFILIATE_MERCHANTS, MERCHANT_HOSTS, affiliateMerchantForUrl, eventAffiliateCoverage, unmappedSellableEvents, affiliateCoverageCandidates, COVERAGE } from "../lib/affiliateLibrary.js";
import { mergeChristmasResearch } from "../lib/christmasResearch.js";
import { coveragePulseRow, tallyCoverage } from "../app/api/cron/affiliate-coverage/route.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("  FAIL:", m)); };

// The deployed catalog includes research-only events. A DB-only watch missed
// the actual Grinchmas/parade/Gatorland cards while reporting clean coverage.
const researchCoverage = affiliateCoverageCandidates(mergeChristmasResearch([]), "2026-11-06");
const researchNow = affiliateCoverageCandidates(mergeChristmasResearch([]), "2026-12-07");
const researchLeaks = unmappedSellableEvents(researchNow, { today: "2026-12-07" });
ok(researchLeaks.length === 0, "every published research event that a partner can sell is mapped or has a current no-product decision on 2026-12-07: " + researchLeaks.map((r) => r.eventId).join(", "));
for (const id of ["islands-adventure-grinchmas-2026", "universal-studios-holiday-parade-2026", "gatorland-holiday-ho-down-2026", "wdw-holiday-season-2026", "epcot-candlelight-2026", "mosi-santa-in-space-2026"]) {
  const row = researchCoverage.find((r) => r.event_id === id);
  ok(!!row && eventAffiliateCoverage(row).status === COVERAGE.MAPPED, `${id}: the published research card is monitored and mapped`);
}
const monitorFixture = (patch) => ({ event_id: "fixture", event_status: "scheduled", start_date: "2026-11-01", end_date: "2026-12-01", ...patch });
ok(affiliateCoverageCandidates([monitorFixture({}), monitorFixture({ event_status: "needs_review" }), monitorFixture({ christmas_excluded: true }), monitorFixture({ end_date: "2026-11-05" })], "2026-11-06").length === 1, "held, excluded and ended rows cannot inflate the monitor's coverage");
ok(read("app/api/cron/affiliate-coverage/route.js").includes("affiliateCoverageCandidates(mergeChristmasResearch("), "the real cron merges the published research source before classifying coverage");
ok(read("next.config.js").includes('"/api/cron/affiliate-coverage": ["./data/christmas-2026-research.json"]'), "production coverage lambda receives its research file");

// ── 1. unknown is not dead, executed on the shipped row shape ──────────────
const tracked = `https://www.anrdoezrs.net/links/${CJ_PID}/type/dlg/sid/coupon_hos_tampa/https://www.undercovertourist.com/orlando/busch-gardens-tampa-howl-o-scream/`;
const shipped = { id: 20, active: true, link_ok: null, http_status: 403, affiliate_url: tracked, provider: "undercover_tourist" };
ok(isServableDeal(shipped) === true, "the exact wf_deals shape that went dark (active, link_ok=null after a 403, PID intact) IS servable");
ok(isServableDeal({ ...shipped, link_ok: true }) === true, "link_ok=true is servable");
ok(isServableDeal({ ...shipped, link_ok: false }) === false, "link_ok=false (proven dead) is NOT servable");
ok(isServableDeal({ ...shipped, active: false }) === false, "active=false is NOT servable");
ok(isServableDeal({ ...shipped, affiliate_url: "https://www.undercovertourist.com/orlando/x/" }) === false, "a row that lost its CJ PID is NOT servable (better dark than unattributed)");
ok(isServableDeal(null) === false && isServableDeal(undefined) === false && isServableDeal("x") === false, "garbage is not servable");
// …and the rest of the chain agrees: a servable row yields the CTA.
const cta = eventTicketCta("christmas-town-2026", { surface: "christmas_intent_rail", liveDeal: { ...shipped, id: 65 } });
ok(cta && cta.href === "/api/commerce/go?provider=undercover_tourist&offer=65&surface=christmas_intent_rail&content=christmas-town-2026", `a live holiday ticket on the null-health row still gets the commerce-go ticket (${cta && cta.href})`);
ok(eventTicketCta("howl-o-scream-tampa-2026", { surface: "fall_intent_rail", liveDeal: shipped }) === null, "the retired Howl O Scream deal does not emit a commerce link");

// ── 2. one predicate at the route ──────────────────────────────────────────
const route = read("app/api/events/fall/route.js");
ok(/import \{[^}]*\bisServableDeal\b[^}]*\} from "\.\.\/\.\.\/\.\.\/\.\.\/lib\/eventTicketDeals\.js"/.test(route), "the fall route imports isServableDeal from the registry");
ok(/\.filter\(\(deal\) => isServableDeal\(deal\)\)/.test(route), "the fall route's wf_deals filter CALLS isServableDeal");
ok(!/deal\.active\s*&&\s*deal\.link_ok/.test(route), "the inline `deal.active && deal.link_ok` gate is gone");

// ── 3. no strict-truthy link_ok gate anywhere, with a proven scanner ───────
function stripCode(src) {
  // Order matters: block comments, then line comments, then strings/templates.
  return src
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1")
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, '""')
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/'(?:\\.|[^'\\\n])*'/g, '""');
}
// A truthy use: `.link_ok` followed by something other than a comparison
// operator, a colon (object literal / ternary value), a comma, a closing
// paren that ends a call ARGUMENT list, or a semicolon. `!x.link_ok` is a
// truthy use too. Legitimate reads (`link_ok === false`, `link_ok !== false`,
// `typeof r.link_ok === "boolean"`, `{ link_ok: row.link_ok }`) are excluded.
const TRUTHY_GATE = /(!\s*[\w$.]+\.link_ok\b)|(\.link_ok\b\s*(?:&&|\|\||\?(?!\?)|\)\s*(?:&&|\|\||\?|\{|=>)))/g;
function truthyGates(src) {
  const code = stripCode(src);
  const hits = [];
  let m;
  while ((m = TRUTHY_GATE.exec(code))) {
    const line = code.slice(0, m.index).split("\n").length;
    hits.push({ line, text: code.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, " ").trim() });
  }
  return hits;
}
// positive control: the exact shipped expression must be caught…
const positive = truthyGates('const byDealId = new Map(rows.filter((deal) => deal.active && deal.link_ok && hasCjPid(deal.affiliate_url)));');
ok(positive.length === 1, `scanner positive control: the shipped filter is flagged (${positive.length} hit)`);
ok(truthyGates("if (!row.link_ok) return null;").length === 1, "scanner positive control: `!row.link_ok` is flagged");
ok(truthyGates("const x = row.link_ok ? a : b;").length === 1, "scanner positive control: `row.link_ok ? a : b` is flagged");
// …and every sanctioned read must NOT be.
const negatives = [
  'if (liveDeal && (liveDeal.active === false || liveDeal.link_ok === false)) return null;',
  '.filter((r) => r.link_ok !== false && r.product_url)',
  'm.set(code, r && typeof r.link_ok === "boolean" ? r.link_ok : null);',
  'return { link_ok: row.link_ok === false ? false : null, fail_count: row.fail_count || 0 };',
  '(r.link_ok === true && [403, 429].includes(r.http_status)) ||',
  '// a comment saying deal.link_ok && stuff',
  'const s = "select=id,link_ok&link_ok=eq.true";',
  'patch(row.event_id, { link_ok: true, link_verdict: "alive" })',
  'if (next.link_ok === false) buckets.dead.push(row.product_code);',
];
for (const n of negatives) ok(truthyGates(n).length === 0, `scanner negative control is silent on: ${n}`);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) return name === "node_modules" || name === ".next" ? [] : walk(p);
    return /\.(js|mjs|jsx|ts|tsx)$/.test(name) ? [p] : [];
  });
}
const scanned = [...walk(path.join(ROOT, "app")), ...walk(path.join(ROOT, "lib"))];
const offenders = [];
for (const file of scanned) {
  const hits = truthyGates(readFileSync(file, "utf8"));
  for (const h of hits) offenders.push(`${path.relative(ROOT, file)}:${h.line}  ${h.text}`);
}
ok(scanned.length > 200, `the sweep actually covered app/ + lib/ (${scanned.length} files)`);
ok(offenders.length === 0, `no strict-truthy link_ok gate in app/ or lib/ — offenders:\n    ${offenders.join("\n    ")}`);

// ── 4. the redirect refuses a proven-dead UT row ───────────────────────────
ok(PROVIDERS.undercover_tourist && PROVIDERS.undercover_tourist.deadColumn === "link_ok", "PROVIDERS.undercover_tourist.deadColumn is link_ok — /api/commerce/go fails closed on a proven-dead deal for every surface at once");
ok(PROVIDERS.viator && PROVIDERS.viator.deadColumn === "link_ok", "(and viator keeps its own)");
const providersSrc = read("lib/commerceProviders.js");
ok(/rows\[0\]\[cfg\.deadColumn\] === false/.test(providersSrc), "resolveOffer refuses ONLY === false — a null (unknown) row still redirects");

// ── 5. the library is internally true ──────────────────────────────────────
ok(AFFILIATE_MERCHANTS.length >= 18, `the library holds the audited merchants (${AFFILIATE_MERCHANTS.length})`);
ok(new Set(AFFILIATE_MERCHANTS.map((m) => m.key)).size === AFFILIATE_MERCHANTS.length, "merchant keys are unique");
ok(new Set(MERCHANT_HOSTS).size === MERCHANT_HOSTS.length, "no host is claimed by two merchants");
for (const m of AFFILIATE_MERCHANTS) {
  ok(m.hosts.every((h) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) && !h.startsWith("www.")), `${m.key}: hosts are bare registrable hosts (${m.hosts.join(",")})`);
  if (m.admission) {
    ok(m.admission.provider in PROVIDERS, `${m.key}: admission provider ${m.admission.provider} is a live commerce provider`);
    if (m.admission.provider === "undercover_tourist") {
      ok(Number.isInteger(m.admission.offerId), `${m.key}: UT admission is a wf_deals id`);
      ok(!(String(m.admission.offerId) in UT_EVENT_DEAL_IDS), `${m.key}: admission row ${m.admission.offerId} is never an EVENT-ticket row`);
    } else {
      ok(typeof m.admission.offerId === "string" && m.admission.offerId.length > 0, `${m.key}: non-UT admission offerId is a partnerOfferRegistry key`);
      const reg = PARTNER_OFFER_REGISTRY[m.admission.offerId];
      ok(reg && reg.provider === m.admission.provider, `${m.key}: admission offer resolves in PARTNER_OFFER_REGISTRY under ${m.admission.provider}`);
    }
    ok(m.partners.some((p) => p.provider === m.admission.provider && p.offerId === m.admission.offerId), `${m.key}: the admission row is listed among its partners`);
    for (const day of m.dayTickets || []) {
      ok(day.provider === "undercover_tourist" && Number.isInteger(day.offerId), `${m.key}: a day ticket is a UT wf_deals id`);
      ok(m.partners.some((p) => p.provider === day.provider && p.offerId === day.offerId), `${m.key}: day ticket ${day.offerId} is listed among its partners`);
      ok(!(String(day.offerId) in UT_EVENT_DEAL_IDS), `${m.key}: day ticket ${day.offerId} is not an event-ticket row`);
    }
  }
  for (const p of m.partners) {
    ok(p.provider in PROVIDERS, `${m.key}: partner provider ${p.provider} is a live commerce provider`);
    if (p.provider === "tiqets" || p.provider === "klook") {
      const reg = PARTNER_OFFER_REGISTRY[p.offerId];
      ok(reg && reg.provider === p.provider, `${m.key}: ${p.provider} offer ${p.offerId} resolves in PARTNER_OFFER_REGISTRY under that provider`);
    }
  }
}
// 2026-09-15: EVERY library merchant now carries an admission offer — the
// whole point of generalizing `admission` beyond Undercover Tourist. This is
// what makes SELLABLE_NO_UT_PATH retirable: there is no merchant left in the
// library that is sellable but structurally cannot hold an admission row.
ok(AFFILIATE_MERCHANTS.every((m) => !!m.admission), "every library merchant carries an admission offer (UT or Tiqets/Klook) — none is admission:null");
const admissionByOffer = new Map();
for (const m of AFFILIATE_MERCHANTS) {
  for (const offer of [m.admission, ...(m.dayTickets || [])]) {
    if (offer) admissionByOffer.set(`${offer.provider}:${offer.offerId}`, m.key);
  }
}
for (const eventId of Object.keys(EVENT_TICKET_DEALS)) {
  const norm = eventTicketDeal(eventId);
  if (!norm || norm.product !== "park-admission") continue;
  const key = `${norm.provider}:${norm.offerId}`;
  ok(admissionByOffer.has(key), `${eventId}: park-admission offer ${key} is a library admission row (${admissionByOffer.get(key) || "MISSING"})`);
}
ok(EVENT_TICKET_DEALS["christmas-town-2026"]?.deal === 65 && EVENT_TICKET_DEALS["seaworld-orlando-christmas-2026"]?.deal === 62 && EVENT_TICKET_DEALS["legoland-fl-holidays-2026"]?.deal === 64,
  "the three organizer-confirmed included-with-admission holiday runs sell that park's one-day ticket");
ok(EVENT_TICKET_DEALS["mvmcp-2026"]?.deal === 38 && EVENT_TICKET_DEALS["mvmcp-2026"]?.product === "event-ticket", "MVMCP maps to Undercover Tourist deal 38, the exact party ticket, never Disney park admission");
ok(EVENT_TICKET_DEALS["jollywood-nights-2026"]?.deal === 39 && EVENT_TICKET_DEALS["jollywood-nights-2026"]?.product === "event-ticket", "Jollywood maps to its exact Undercover Tourist event-ticket row, never Disney park admission");
ok(EVENT_TICKET_DEALS["epcot-festival-holidays-2026"]?.deal === 61 && EVENT_TICKET_DEALS["epcot-festival-holidays-2026"]?.product === "park-admission", "EPCOT Festival of the Holidays sells the EPCOT one-day base ticket");
ok(EVENT_TICKET_DEALS["epcot-candlelight-2026"]?.deal === 61 && EVENT_TICKET_DEALS["epcot-candlelight-2026"]?.product === "park-admission", "EPCOT Candlelight sells the same EPCOT one-day base ticket");
ok(["universal-orlando-holidays-2026", "universal-holidays-2026", "universal-studios-holiday-parade-2026", "islands-adventure-grinchmas-2026"].every((id) => EVENT_TICKET_DEALS[id]?.deal === 66 && EVENT_TICKET_DEALS[id]?.product === "park-admission"),
  "the Universal Christmas cards sell Universal's one-day, one-park base ticket (row 66), not the 3-day ticket (row 6)");
ok(!EVENT_TICKET_DEALS["sideshow-obscura-hhn35-2026"] && NO_EXACT_AFFILIATE_PRODUCT["sideshow-obscura-hhn35-2026"]?.reviewedAt === "2026-10-29", "Sideshow Obscura is a gift shop: no Universal pass button, a dated reviewed decision instead");
ok(EVENT_TICKET_DEALS["peppas-halloween-party-2026"]?.deal === 18 && EVENT_TICKET_DEALS["peppas-halloween-party-2026"]?.product === "park-admission",
  "Peppa's Halloween Party (organizer-confirmed 'Included in General Admission' on peppapigthemepark.com) maps to Peppa Pig Theme Park's UT admission row (deal 18)");
ok(EVENT_TICKET_DEALS["zoo-boo-zoo-miami-2026"]?.provider === "tiqets" && EVENT_TICKET_DEALS["zoo-boo-zoo-miami-2026"]?.offerId === "miami-hook-zoo-miami",
  "Zoo Boo — the first Tiqets-only merchant's included-with-admission event — is mapped to Tiqets' Zoo Miami offer, THE library's admission row for zoo-miami");

// ── 6. coverage classifies correctly, executed ─────────────────────────────
ok(affiliateMerchantForUrl("https://buschgardens.com/tampa/events/howl-o-scream/")?.key === "busch-gardens-tampa", "buschgardens.com/tampa → Busch Gardens Tampa Bay");
ok(affiliateMerchantForUrl("https://buschgardens.com/williamsburg/events/x/") === null, "buschgardens.com/williamsburg is NOT the Tampa park");
ok(affiliateMerchantForUrl("https://seaworld.com/san-diego/") === null && affiliateMerchantForUrl("https://seaworld.com/orlando/events/x/")?.key === "seaworld-orlando", "seaworld.com is only SeaWorld Orlando under /orlando/");
ok(affiliateMerchantForUrl("https://tickets.legoland.com/florida/x")?.key === "legoland-florida", "a subdomain of a library host matches");
ok(affiliateMerchantForUrl("https://notlegoland.com/florida/") === null && affiliateMerchantForUrl("javascript:alert(1)") === null && affiliateMerchantForUrl("") === null, "a lookalike host, a non-http URL and an empty value never match");
const fx = [
  { event_id: "howl-o-scream-tampa-2026", official_event_url: "https://buschgardens.com/tampa/events/howl-o-scream/" },
  { event_id: "mvmcp-2026", official_ticket_url: "https://disneyworld.disney.go.com/events/mickeys-very-merry-christmas-party/purchase/" },
  { event_id: "jollywood-nights-2026", official_ticket_url: "https://disneyworld.disney.go.com/events/jollywood-nights/purchase/" },
  { event_id: "epcot-festival-holidays-2026", official_event_url: "https://disneyworld.disney.go.com/events-tours/epcot/holiday-festival/" },
  { event_id: "universal-orlando-holidays-2026", official_event_url: "https://www.universalorlando.com/web/en/us/things-to-do/events/holidays-at-universal" },
  { event_id: "sideshow-obscura-hhn35-2026", official_event_url: "https://www.universalorlando.com/web/en/us/things-to-do/events/halloween-horror-nights" },
  { event_id: "asian-lantern-festival-central-florida-zoo-2026", official_event_url: "https://www.centralfloridazoo.org/lanterns/" },
  { event_id: "zootampa-christmas-wild-2026", official_event_url: "https://zootampa.org/events/christmas-in-the-wild/" },
  { event_id: "new-central-florida-zoo-special-2026", official_event_url: "https://www.centralfloridazoo.org/lanterns/" },
  { event_id: "fantasy-fest-2026", official_event_url: "https://fantasyfest.com/" },
  { event_id: "no-url-2026" },
  { event_id: "zoo-boo-zoo-miami-2026", official_event_url: "https://www.zoomiami.org/zoo-boo" },
  { event_id: "zoo-lights-miami-2026", official_ticket_url: "https://www.zoomiami.org/zoo-lights", official_event_url: "https://www.zoomiami.org/zoo-lights", event_name: "Zoo Lights Miami", start_date: "2026-11-27", end_date: "2026-12-30", is_free: false },
];
// The fixture runs at a PINNED date inside every reviewed decision's window.
// It used to run at the real date, so the day a reviewBy passed (2026-09-29)
// this build guard went red on unchanged code and blocked every Vercel deploy.
// Expiry is still tested below, explicitly, at dates past each window; the
// nightly cron keeps using the real date so an expired decision still pages.
const FIXTURE_TODAY = "2026-10-18";
const statuses = fx.map((e) => eventAffiliateCoverage(e, { today: FIXTURE_TODAY }).status);
ok(statuses.slice(0, 5).every((x) => x === COVERAGE.MAPPED), "verified event-ticket and included-with-admission cases all classify mapped");
ok(statuses[5] === COVERAGE.DECIDED_NO_EXACT_PRODUCT, "Sideshow Obscura (a store, not a ticketed event) is a current reviewed no-product decision");
ok(statuses[6] === COVERAGE.DECIDED_NO_EXACT_PRODUCT, "Asian Lantern is a current reviewed no-exact-product decision, not a silent leak");
ok(statuses[7] === COVERAGE.MAPPED, "ZooTampa Christmas maps to its verified bookable evening-event SKU, replacing the obsolete Tiqets availability decision");
ok(statuses[8] === COVERAGE.UNMAPPED, "a new event at an affiliate merchant with no mapping or current decision is a revenue leak");
ok(statuses[9] === COVERAGE.NO_PARTNER && statuses[10] === COVERAGE.NO_URL, "a merchant nobody sells → no-partner; no URL → no-url");
ok(statuses[11] === COVERAGE.MAPPED, "Zoo Boo, mapped to Tiqets' Zoo Miami admission offer → mapped");
// Review-by boundaries come from the registry itself, so recording a dated
// re-check (which moves reviewBy) never breaks these executions.
const reviewByOf = (id) => NO_EXACT_AFFILIATE_PRODUCT[id].reviewBy;
const dayAfterReviewBy = (id) => new Date(Date.parse(reviewByOf(id) + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
const zooLights = { ...fx[12], slug: "zoo-lights-miami-2026" };
const zooDeal = eventTicketDeal(zooLights.event_id);
ok(SEPARATELY_TICKETED.includes(zooLights.event_id) && zooDeal && zooDeal.provider === "tiqets" && zooDeal.offerId === "miami-event-zoo-lights" && zooDeal.product === "event-ticket",
  "Zoo Lights is separately ticketed and sells its own Tiqets evening product, never daytime admission");
ok(statuses[12] === COVERAGE.MAPPED, "Zoo Lights maps to the verified Tiqets evening ticket");
const zooLightsFeed = curatedToFeedEvent(zooLights);
const zooLightsTicket = eventDetailTicketAction(zooLights, { today: "2026-12-07" });
ok(zooLightsFeed.ticketVia === "Tiqets" && zooLightsFeed.ticketProduct === "event-ticket" && String(zooLightsFeed.url || "").includes("offer=miami-event-zoo-lights"),
  "Zoo Lights feed uses the Tiqets evening ticket, not the organizer page");
ok(zooLightsTicket?.kind === "affiliate" && zooLightsTicket.cta?.provider === "tiqets" && String(zooLightsTicket.href || "").includes("miami-event-zoo-lights"),
  "Zoo Lights detail opens the Tiqets evening ticket through our redirect");
const rock = { event_id: "rock-the-universe-2027", official_event_url: "https://www.universalorlando.com/web/en/us/things-to-do/events/rock-the-universe" };
ok(eventAffiliateCoverage(rock, { today: reviewByOf("rock-the-universe-2027") }).status === COVERAGE.DECIDED_NO_EXACT_PRODUCT,
  "Rock the Universe stays a reviewed no-product decision through its review-by day");
const rockExpired = tallyCoverage([rock], { today: dayAfterReviewBy("rock-the-universe-2027") });
ok(rockExpired.unmapped.length === 1 && rockExpired.decidedNoExactProduct === 0 && coveragePulseRow(rockExpired).succeeded === 0,
  "the day after review-by, Rock the Universe returns to the leak alert and fails its coverage pulse");
ok(staleNoProductDecisions(dayAfterReviewBy("rock-the-universe-2027")).some((r) => r.eventId === "rock-the-universe-2027"),
  "the existing no-product review guard also detects an overdue Rock the Universe decision");
const howlBare = eventAffiliateCoverage({ event_id: "howl-o-scream-tampa-2026", official_event_url: "https://buschgardens.com/tampa/" }, { today: FIXTURE_TODAY });
const howlPrefixed = eventAffiliateCoverage({ event_id: "wfc:howl-o-scream-tampa-2026", official_event_url: "https://buschgardens.com/tampa/" }, { today: FIXTURE_TODAY });
ok(howlBare.status === COVERAGE.MAPPED && howlPrefixed.status === howlBare.status, "the feed's wfc: prefix resolves like the bare id while the ticket is still for sale");
ok(eventAffiliateCoverage({ event_id: "wfc:howl-o-scream-tampa-2026", official_event_url: "https://buschgardens.com/tampa/" }, { today: "2026-11-10" }).status === eventAffiliateCoverage({ event_id: "howl-o-scream-tampa-2026", official_event_url: "https://buschgardens.com/tampa/" }, { today: "2026-11-10" }).status, "after the last night the wfc prefix and the bare id still agree");

for (const [eventId, row] of Object.entries(NO_EXACT_AFFILIATE_PRODUCT)) {
  const reviewed = Date.parse(row.reviewedAt + "T00:00:00Z");
  const reviewBy = Date.parse(row.reviewBy + "T00:00:00Z");
  const days = (reviewBy - reviewed) / 86400000;
  ok(Number.isFinite(reviewed) && Number.isFinite(reviewBy) && days >= 0 && days <= 30, `${eventId}: no-product decision expires within 30 days`);
  ok(typeof row.reason === "string" && row.reason.length >= 20, `${eventId}: no-product decision carries an auditable reason`);
}
ok(
  eventAffiliateCoverage(fx[6], { today: dayAfterReviewBy(fx[6].event_id) }).status === COVERAGE.UNMAPPED,
  "an expired no-product decision automatically becomes a revenue leak again",
);
const leaks = unmappedSellableEvents(fx, { today: FIXTURE_TODAY });
ok(leaks.length === 1 && leaks[0].eventId === "new-central-florida-zoo-special-2026", "current decisions suppress only reviewed cases; a new affiliate-merchant event still pages");
const rtu = { event_id: "rock-the-universe-2027", official_event_url: "https://www.universalorlando.com/web/en/us/things-to-do/events/rock-the-universe" };
ok(eventAffiliateCoverage(rtu, { today: "2026-09-23" }).status === COVERAGE.DECIDED_NO_EXACT_PRODUCT, "Rock the Universe 2027 is an owner no-resale decision, not a silent leak");
ok(eventAffiliateCoverage(rtu, { today: dayAfterReviewBy("rock-the-universe-2027") }).status === COVERAGE.UNMAPPED, "the Rock the Universe decision expires and pages again for a re-check");
const expiredLeaks = unmappedSellableEvents([fx[6]], { today: dayAfterReviewBy(fx[6].event_id) });
ok(expiredLeaks.length === 1 && expiredLeaks[0].eventId === "asian-lantern-festival-central-florida-zoo-2026", "expired reviewed decisions return to the leak queue automatically");

// ── 7. the watch is wired, executed ────────────────────────────────────────
ok(existsSync(path.join(ROOT, "app/api/cron/affiliate-coverage/route.js")), "app/api/cron/affiliate-coverage exists");
const vercel = JSON.parse(read("vercel.json"));
ok((vercel.crons || []).some((c) => c.path === "/api/cron/affiliate-coverage" && /^\d+ \d+ \* \* \*$/.test(c.schedule)), "…and vercel.json schedules it daily");
const cleanTally = tallyCoverage(fx.filter((e) => e.event_id !== "new-central-florida-zoo-special-2026"), { today: FIXTURE_TODAY });
const leakTally = tallyCoverage(fx, { today: FIXTURE_TODAY });
const cleanRow = coveragePulseRow(cleanTally);
const leakRow = coveragePulseRow(leakTally);
ok(cleanTally.decidedNoExactProduct === 2 && cleanTally.decidedNoExactProductIds.includes("sideshow-obscura-hhn35-2026") && !cleanTally.decidedNoExactProductIds.includes(zooLights.event_id),
  "tally counts the two remaining reviewed no-exact-product decisions; Zoo Lights is mapped");
ok(cleanTally.noUrl === 1 && cleanTally.noPartner === 1 && cleanTally.mapped === 8,
  "reviewed decisions do not inflate the missing-URL bucket; mapped and no-partner controls stay distinct");
ok(cleanTally.mapped + cleanTally.decidedNoExactProduct + cleanTally.noPartner + cleanTally.noUrl + cleanTally.unmapped.length === fx.length - 1,
  "coverage buckets account for every scanned row exactly once");
ok(cleanTally.decidedSeparatelyTicketed === cleanTally.decidedNoExactProduct && cleanTally.decidedSeparatelyTicketedIds === cleanTally.decidedNoExactProductIds,
  "legacy tally aliases preserve compatibility with the corrected reviewed decision count");
ok(/2 reviewed-no-exact-product/.test(cleanRow.note), "clean pulse names and counts the actual reviewed no-exact-product state");
ok(cleanRow.attempted === 1 && cleanRow.succeeded === 1 && cleanRow.failed === 0 && /^clean:/.test(cleanRow.note), "a run with no leak pulses succeeded=1");
ok(leakRow.attempted === 1 && leakRow.succeeded === 0 && leakRow.failed === 1 && /new-central-florida-zoo-special-2026/.test(leakRow.note), "a run with a leak pulses succeeded=0 and NAMES the event, so job-watch's email says what to map");
ok(leakRow.note.length <= 200, "the note fits the pulse column");

// ── 8. Travelpayouts Wave 2 cannot silently drop (2026-10-22) ─────────────
// Four programs lit in lib/travelpayouts.js (welcomepickups, kiwitaxi,
// radicalstorage, bikesbooking) with no card emitting their links. Each must
// now hold at least one partner pick that RESOLVES BY CALL through the real
// redirect wiring — or be asserted dark-with-reason below. A future edit
// that deletes a pick, a registry row or a provider turns this red instead
// of silently un-earning a live program.
const WAVE2_DARK_WITH_REASON = Object.freeze({
  bikesbooking: "BikesBooking's own sitemap (548 rent-a-bicycle-in-* cities, fetched 2026-10-22) lists no Anna Maria Island, Sarasota, Bradenton or Tampa page, so no real Anna Maria bike-rental product exists to pin; wiring one would invent the hop.",
});
for (const key of ["welcomepickups", "kiwitaxi", "radicalstorage", "bikesbooking"]) {
  ok(isTpProgramLive(key) === true, `Wave 2: ${key} is LIVE in TP_PROGRAMS (so the pick assertions below are not vacuous)`);
  const picks = PLACE_PARTNER_PICKS.filter((r) => r.provider === key);
  if (key in WAVE2_DARK_WITH_REASON) {
    ok(picks.length === 0, `Wave 2: ${key} is asserted DARK-WITH-REASON (no partner pick) — ${WAVE2_DARK_WITH_REASON[key]}`);
    ok(typeof WAVE2_DARK_WITH_REASON[key] === "string" && WAVE2_DARK_WITH_REASON[key].length >= 20, `Wave 2: ${key} dark state carries an auditable reason`);
    continue;
  }
  ok(picks.length >= 1, `Wave 2: ${key} has at least one partner pick (got ${picks.length}) — a live program with no pick earns nothing and must not drop silently`);
  ok(!!PROVIDERS[key], `Wave 2: provider "${key}" is wired into the commerce redirect`);
  for (const pick of picks) {
    const entry = partnerOfferById(pick.offerId, key);
    ok(!!entry, `Wave 2: ${pick.offerId} resolves in PARTNER_OFFER_REGISTRY under ${key}`);
    if (!entry) continue;
    ok(PROVIDERS[key].resolve(pick.offerId) === entry.destination, `Wave 2: PROVIDERS.${key}.resolve("${pick.offerId}") returns the registry destination`);
    const tracked = PROVIDERS[key].track(entry.destination);
    const tu = tracked ? new URL(tracked) : null;
    ok(!!tu && tu.origin + tu.pathname === "https://tp.media/r" && tu.searchParams.get("u") === new URL(entry.destination).toString() && tu.searchParams.get("campaign_id") === TP_PROGRAMS[key].campaignId && tu.searchParams.get("p") === TP_PROGRAMS[key].promoId,
      `Wave 2: ${pick.offerId} tracks through tp.media/r under ${key}'s own campaign/promo ids`);
    for (const alias of pick.aliases) {
      const got = placePartnerPick({ name: alias });
      ok(got && got.offerId === pick.offerId, `Wave 2: placePartnerPick("${alias}") returns ${pick.offerId} BY CALL (got ${got ? got.offerId : "null"})`);
    }
    const label = partnerTicketLabel(pick.merchant, { product: pick.product });
    // Positive control for the absence below: the SAME regex on the SAME
    // variable must match a genuine ticket product, or "never Tickets"
    // would pass vacuously.
    { const label = partnerTicketLabel(pick.merchant, { product: "event-ticket" }); ok(/Tickets/.test(label), `Wave 2: control — an event-ticket label DOES read "Tickets", so the ${pick.product} absence below is a real test`); }
    ok(!/Tickets/.test(label), `Wave 2: ${pick.offerId} button copy never calls a ${pick.product} "Tickets" (got "${label}")`);
  }
}
// ── 8b. Wave 2 DETAIL-SHEET path (2026-10-23) ─────────────────────────────
// The card picks above earn nothing today — verified live 2026-10-23, no
// home-rail card carries these exact names — so the detail sheet is the
// surface that can actually be tapped: bookItTarget → BookItLink renders on
// every non-event sheet when NEXT_PUBLIC_BOOK_IT=on and the provider is
// live. Each offer must ALSO resolve by name+market through
// venueOfferFor, or the detail path silently drops it while every card
// assertion above stays green.
const WAVE2_DETAIL_CASES = [
  ["Sarasota-Bradenton International Airport", "Sarasota", "srq-transfer-welcomepickups", "welcomepickups", "transfer", "Welcome Pickups"],
  ["Sarasota-Bradenton International Airport (SRQ)", "Bradenton", "srq-transfer-welcomepickups", "welcomepickups", "transfer", "Welcome Pickups"],
  ["Tampa International Airport", "Tampa", "tpa-transfer-kiwitaxi", "kiwitaxi", "transfer", "Kiwitaxi"],
  ["Tampa International Airport (TPA)", "Tampa", "tpa-transfer-kiwitaxi", "kiwitaxi", "transfer", "Kiwitaxi"],
  ["Siesta Key", "Sarasota", "sarasota-storage-radicalstorage", "radicalstorage", "storage", "Radical Storage"],
  ["Siesta Key", "Siesta Key", "sarasota-storage-radicalstorage", "radicalstorage", "storage", "Radical Storage"],
];
const liveKeys = Object.keys(TP_PROGRAMS).filter(isTpProgramLive);
for (const [name, city, offerId, provider, product, merchant] of WAVE2_DETAIL_CASES) {
  const v = venueOfferFor(name, city);
  ok(v && v.offerId === offerId && v.provider === provider, `Wave 2 detail: venueOfferFor("${name}", "${city}") → ${offerId} by name+market (got ${v ? v.offerId : "null"})`);
  ok(v && v.product === product, `Wave 2 detail: venueOfferFor("${name}", "${city}") names product "${product}" (got ${v ? v.product : "null"})`);
  const t = bookItTarget({ name, types: [] }, { available: liveKeys, city });
  ok(t && t.kind === "offer" && t.offerId === offerId && t.provider === provider, `Wave 2 detail: bookItTarget("${name}", "${city}") → kind "offer" ${offerId} (got ${t ? `${t.kind}/${t.offerId || ""}` : "null"})`);
  const label = partnerTicketLabel(merchant, { product });
  ok(!/Tickets/.test(label) && label.includes(merchant), `Wave 2 detail: BookItLink copy for ${offerId} names the ${product} and ${merchant}, never "Tickets" (got "${label}")`);
}
// Geo gate on the detail path: right name, wrong market → nothing.
ok(venueOfferFor("Tampa International Airport", "Sarasota") === null, "Wave 2 detail: Tampa International Airport in Sarasota resolves to NOTHING (geo gate)");
ok(venueOfferFor("Sarasota-Bradenton International Airport", "Tampa") === null, "Wave 2 detail: Sarasota-Bradenton International Airport in Tampa resolves to NOTHING (geo gate)");
ok(venueOfferFor("Siesta Key", "Tampa") === null, "Wave 2 detail: Siesta Key in Tampa resolves to NOTHING (geo gate)");
// BookItLink wires the honest copy: non-ticket products render through partnerCopy.
const bookItSrc = read("app/components/BookItLink.js");
ok(/partnerTicketLabel/.test(bookItSrc) && /offer\.product/.test(bookItSrc), "Wave 2 detail: BookItLink renders non-ticket offers through partnerTicketLabel(offer.product) — the honest-copy mechanism is wired, not just available");

// TripAdvisor Experiences stays DARK: in review, no ids, no pick, no provider path.
ok(isTpProgramLive("tripadvisorexperiences") === false, "Wave 2: TripAdvisor Experiences stays DARK (isTpProgramLive false)");
ok(PLACE_PARTNER_PICKS.every((r) => r.provider !== "tripadvisorexperiences"), "Wave 2: no partner pick emits TripAdvisor Experiences");

console.log(fail ? `check-affiliate-coverage: FAIL — ${fail} failed, ${pass} passed` : `check-affiliate-coverage: OK — ${pass} assertions; unknown≠dead, one predicate, ${scanned.length} files clean of truthy link_ok gates, ${AFFILIATE_MERCHANTS.length}-merchant library consistent, nightly watch wired`);
process.exit(fail ? 1 : 0);
