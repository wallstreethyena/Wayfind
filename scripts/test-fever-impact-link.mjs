#!/usr/bin/env node
/**
 * test-fever-impact-link: every outbound Fever ticket link leaves through Wayfind's Impact
 * tracking link for Fever (owner, 2026-12-18: "Yes, switch them").
 *
 * Link shape read from Impact's own link generator for Fever (program 16345, ad 1943759),
 * media partner 7475855:
 *   https://fever.pxf.io/c/7475855/1943759/16345?u=<URL-encoded feverup.com destination>
 *
 * Executed by CALL on the real helpers:
 *   1. lib/affiliates: feverup.com and *.feverup.com wrap to exactly that shape; subId1
 *      carries the surface when one is given and is absent otherwise; a link that is
 *      already our Fever Impact link is returned unchanged (never wrapped twice); every
 *      other host and every look-alike (feverup.com.evil.com, notfeverup.com) is untouched;
 *      ticketOutUrl applies the same wrap and still sends Ticketmaster to its own Impact host.
 *   2. lib/curatedEvents: the event page button of a Fever row is that link with its surface
 *      (kind stays organizer, rel says sponsored); the card and Official site links are
 *      wrapped; schema.org offers keep the canonical feverup.com page.
 *   3. Attribution and display: a tap still counts as a feverup.com organizer click
 *      (partnerClick), Crown classifies fever.pxf.io as provider fever, the Official site
 *      caption reads feverup.com, the link survives safeUrl, and link probes treat it as
 *      an affiliate link (never probed as a broken organizer page).
 * Off-box: the live fever.pxf.io redirect is not executed here.
 */
import { feverOutUrl, feverImpactLink, feverGoUrl, feverOutboundHref, isFeverUrl, isFeverImpactLink, unwrapFeverImpactLink, ticketOutUrl } from "../lib/affiliates.js";
import { planPartnerClick } from "../lib/partnerClick.js";
import { eventDetailTicketAction, eventOutboundUrl, eventWebsiteUrl, eventOrganizerTicketUrl, eventJsonLd } from "../lib/curatedEvents.js";
import { planOrganizerClick } from "../lib/partnerClick.js";
import { ticketProvider, outboundTicketEvent } from "../lib/crownCampaign.js";
import { websiteHost } from "../lib/placeWhere.js";
import { safeUrl, ticketHref } from "../lib/links.js";
import { isAffiliateLink } from "../lib/linkProbe.js";
import { trackedEventTicketHref } from "../lib/posterTickets.js";
import { officialTicketIdentity } from "../lib/secondaryTicketPrimary.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const DEST = "https://feverup.com/m/766582";
const WRAPPED = "https://fever.pxf.io/c/7475855/1943759/16345?u=https%3A%2F%2Ffeverup.com%2Fm%2F766582";

// 1. the wrapper
ok(feverOutUrl(DEST) === WRAPPED, `feverup.com/m/<id> wraps to exactly ${WRAPPED} (got ${feverOutUrl(DEST)})`);
ok(feverImpactLink(DEST) === WRAPPED, "feverImpactLink builds the same link");
ok(feverOutUrl(DEST, "florida_event_page") === WRAPPED + "&subId1=florida_event_page", `subId1 carries the surface (got ${feverOutUrl(DEST, "florida_event_page")})`);
ok(!new URL(feverOutUrl(DEST)).searchParams.has("subId1"), "no subId1 when no surface is given");
ok(new URL(feverOutUrl(DEST, "x".repeat(80))).searchParams.get("subId1").length === 40, "subId1 is capped at 40 characters");
const city = "https://feverup.com/en/sarasota/candlelight";
ok(new URL(feverOutUrl(city)).searchParams.get("u") === city, "a Fever city page round-trips through u");
const www = "https://www.feverup.com/m/803732?lang=en";
ok(isFeverImpactLink(feverOutUrl(www)) && new URL(feverOutUrl(www)).searchParams.get("u") === www, "www.feverup.com wraps and keeps its query in u");
for (const already of [WRAPPED, WRAPPED + "&subId1=home"]) {
  ok(feverOutUrl(already) === already, `already wrapped passes through unchanged: ${already}`);
  ok(ticketOutUrl(already) === feverGoUrl(already), `ticketOutUrl sends an already wrapped Fever link through /api/fever/go: ${already}`);
  ok(unwrapFeverImpactLink(already) === DEST, "unwrapFeverImpactLink reads the feverup.com page back");
}
const untouched = [
  "https://feverup.com.evil.com/m/1", "https://notfeverup.com/m/1", "https://evilfeverup.com/m/1",
  "https://fever.pxf.io.evil.com/c/7475855/1943759/16345?u=x", "https://www.eventbrite.com/e/1",
  "https://www.axs.com/e/1", "https://www.gowayfind.com/florida-events/x", "/api/commerce/go?offer=1",
  "javascript:alert(1)", "not a url", "",
];
for (const u of untouched) {
  ok(feverOutUrl(u) === u, `non-Fever host untouched by feverOutUrl: ${u || "(empty)"}`);
  ok(!isFeverUrl(u), `isFeverUrl rejects ${u || "(empty)"}`);
}
for (const u of untouched.filter((x) => /^https:\/\/(?!fever\.pxf)/.test(x))) ok(ticketOutUrl(u) === u, `ticketOutUrl leaves ${u} untouched`);
ok(ticketOutUrl(DEST, "home") === feverGoUrl(DEST, { surface: "home" }), "ticketOutUrl sends Fever through /api/fever/go with the surface");
ok(feverOutboundHref(DEST, { surface: "home" }).startsWith("/api/fever/go?"), "visitor Fever href is our go route, not the Impact host");
const TM = "https://www.ticketmaster.com/event/0D006331D60A3A7A";
ok(/^https:\/\/ticketmaster\.evyy\.net\/c\/\d+\/\d+\/\d+\?u=/.test(ticketOutUrl(TM)), "ticketOutUrl still sends Ticketmaster to its own Impact host");
ok(!isFeverImpactLink("https://fever.pxf.io/other?u=" + encodeURIComponent(DEST)) && unwrapFeverImpactLink("https://fever.pxf.io/other?u=x") === "https://fever.pxf.io/other?u=x", "only the /c/<sid>/<ad>/<program> shape counts as our Fever link");

// 2. event surfaces (curated rows keep feverup.com stored; only the outbound href changes)
const row = { event_id: "fever-test-766582", slug: "fever-test-766582", event_status: "scheduled", ticketed: true, is_free: false, link_ok: true,
  official_ticket_url: DEST, official_event_url: DEST, source_url: DEST, start_date: "2027-01-10", end_date: "2027-01-10",
  event_name: "Candlelight test", venue: "Trinity Cathedral", city: "Miami", state: "FL", lat: 25.79, lng: -80.19 };
const a = eventDetailTicketAction(row, { surface: "florida_event_page", today: "2026-12-18" });
ok(a && a.kind === "organizer" && a.href === feverGoUrl(DEST, { surface: "florida_event_page", contentId: row.event_id, offerId: row.event_id }), `event page button is /api/fever/go with its surface (got ${JSON.stringify(a)})`);
ok(a && /sponsored/.test(a.rel) && a.provider === "fever", "the button says sponsored in rel and names provider fever");
ok(eventOutboundUrl(row) === feverGoUrl(DEST) && eventWebsiteUrl(row) === feverGoUrl(DEST) && eventOrganizerTicketUrl(row) === feverGoUrl(DEST), "card, Official site and organiser ticket links go through /api/fever/go");
ok(eventOrganizerTicketUrl({ ...row, ticket_status: "sold_out" }) === "" && eventDetailTicketAction({ ...row, ticket_status: "sold_out" }, { today: "2026-12-18" }) === null, "a sold out Fever row still gets no buy link");
const other = { ...row, official_ticket_url: "https://www.eventbrite.com/e/1", official_event_url: "https://www.eventbrite.com/e/1" };
const oa = eventDetailTicketAction(other, { today: "2026-12-18" });
ok(oa && oa.href === "https://www.eventbrite.com/e/1" && oa.rel === "noopener nofollow", "a non-Fever organiser button is unchanged");
const ld = eventJsonLd(row, { today: "2026-12-18" });
ok(ld && ld.offers && ld.offers.url === DEST, `schema.org offers keep the canonical feverup.com page (got ${ld && ld.offers && ld.offers.url})`);
ok(!JSON.stringify(ld).includes("pxf.io"), "no tracking link anywhere in the structured data");

// 3. attribution, display, safety
const click = planPartnerClick({ href: a.href, owned: false, locationHost: "www.gowayfind.com", pagePath: "/florida-events/fever-test-766582", mint: () => "click-test" });
ok(click && click.ctx && click.ctx.provider === "fever", `a tap on /api/fever/go is a Fever partner click (got ${JSON.stringify(click)})`);
ok(unwrapFeverImpactLink(a.href) === DEST, "the go href unwraps to the canonical feverup.com page");
ok(ticketProvider("fever.pxf.io") === "fever" && ticketProvider("feverup.com") === "fever" && ticketProvider("fever.pxf.io.evil.com") === null, "Crown classifies fever.pxf.io as provider fever");
const storage = { getItem: () => null, setItem: () => {} };
const crown = outboundTicketEvent(WRAPPED, "x", { storage });
ok(crown && crown.properties.provider === "fever", "a Crown tap on the wrapped link is provider fever");
ok(websiteHost(WRAPPED) === "feverup.com" && websiteHost("https://www.eventbrite.com/e/1") === "eventbrite.com", "the Official site caption reads feverup.com, not the tracking host");
ok(safeUrl(WRAPPED) === WRAPPED, "the wrapped link passes safeUrl (not quarantined)");
ok(ticketHref({ url: DEST }) === feverGoUrl(DEST), "lib/links.ticketHref sends Fever through /api/fever/go");
ok(isAffiliateLink(WRAPPED), "link probes treat fever.pxf.io as an affiliate link");
const poster = trackedEventTicketHref(DEST, { surface: "home_poster" });
ok(poster && poster.href.startsWith("/api/fever/go?") && poster.sponsored === true && poster.affiliate === true && poster.provider === "fever", "poster cards send Fever through /api/fever/go");
ok(officialTicketIdentity(WRAPPED) === officialTicketIdentity(DEST) && officialTicketIdentity(DEST) !== null, "a wrapped link keeps the identity of its feverup.com page");

if (fail.length) { console.error("test-fever-impact-link: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-fever-impact-link: OK - ${pass} assertions (exact Impact shape, subId1, no double wrap, ${untouched.length} non-Fever and look-alike inputs untouched, event page/card/site go through /api/fever/go, schema canonical, taps count as Fever partner clicks)`);
