#!/usr/bin/env node
// test-earning-handoff.mjs — founder P0: dead money handoffs (2026-08-19).
//
// A Book/commerce click must: navigate SAME-TAB through a go route, carry the
// same click_id on the client event and the go URL, and never put a raw
// partner URL (www.viator.com, booking.com, ticketmaster.evyy.net) in an
// earning button href. Ranking is not for sale. Crystal River × Viator is
// the proof loop — product honesty stays.
//
// This guard CALLS the resolver and the stamp helpers, then scans the live
// HIGH + Book-pipe sources. A source-only grep would pass the moment a
// forbidden name appeared in a comment (CLAUDE.md role-vs-substring).
// Set affiliate placeholders BEFORE any lib import. affiliates.js reads
// NEXT_PUBLIC_VIATOR_PID at module load; a static import would hoist past this.
process.env.NEXT_PUBLIC_VIATOR_PID = "P_TEST_000000";
process.env.WF_SUPPRESS_ANALYTICS = "1";
process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY = "e2e-placeholder-not-a-real-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://e2eplaceholder.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "e2e-placeholder-anon-key-not-real";

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const { bookingTargets } = await import("../lib/bookingResolve.js");
const { viatorProductGoUrl, ticketmasterGoUrl, hotelUrl, experienceGoUrl, hotelGoUrl } = await import("../lib/affiliates.js");
const { commerceHref } = await import("../lib/commerce.js");
const { withClickId, isEarningGoHref } = await import("../lib/hubConversion.js");
const { bookingHotelSearchUrl } = await import("../lib/hotelRedirect.js");

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-earning-handoff: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };
const read = (p) => readFileSync(join(REPO, p), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/gm, "$1 ");

const bookingCta = read("app/components/BookingCTA.js");
const bookingCtaCode = strip(bookingCta);
const bookingResolve = strip(read("lib/bookingResolve.js"));
const ticketBtn = strip(read("app/events/[city]/[slug]/TicketButton.js"));
const guideConvRaw = read("app/guides/[slug]/GuideConversion.js");
const guideConv = strip(guideConvRaw);

// Positive control (AGENTS.md §4d): the probe can find a known string.
ok(bookingCtaCode.includes("commerceHref"), "positive control — BookingCTA still calls commerceHref (probe is not blind)");

// ── CALL: bookingTargets earning href is a go route, never a partner URL ──
{
  const museum = {
    id: "ChIJ_handoff",
    name: "Crystal River State Park",
    address: "1 Main St, Crystal River, FL",
    types: ["museum", "tourist_attraction"],
  };
  const top = { url: "https://www.viator.com/tours/Crystal-River/Manatee/d5600-1", code: "d5600-1" };
  const t = bookingTargets(museum, "museum", top, "Crystal River, FL", { placeEvidence: { resolved: true, verifiedCount: 1 } });
  ok(typeof t.verifiedUrl === "string" && t.verifiedUrl.startsWith("/api/viator/go"),
    `bookingTargets verifiedUrl must be /api/viator/go (got ${t.verifiedUrl})`);
  ok(!/^https?:\/\/(?:www\.)?viator\.com/i.test(t.verifiedUrl),
    "verifiedUrl must not BE a raw viator.com href (the product= query may name the host)");
  ok(t.tu === t.verifiedUrl || (typeof t.tu === "string" && (t.tu.startsWith("/api/viator/go") || t.tu.startsWith("/api/commerce/go"))),
    "primary tu must be a go route");

  const search = bookingTargets(museum, "museum", null, "Crystal River, FL");
  ok(typeof search.goFallback === "string" && search.goFallback.startsWith("/api/viator/go"),
    "honest search fallback is experienceGoUrl (/api/viator/go), not a guessed product");
  ok(!/^https?:\/\/(?:www\.)?viator\.com/i.test(search.goFallback), "goFallback must not BE a raw viator.com href");
}

// bookingTargets must not assign viatorDirectUrl as the earning href.
ok(!/verifiedUrl\s*=\s*[^\n]*viatorDirectUrl\s*\(/.test(bookingResolve),
  "bookingTargets must not assign viatorDirectUrl as verifiedUrl");
ok(/viatorProductGoUrl\s*\(/.test(bookingResolve),
  "bookingTargets verifiedUrl must be built with viatorProductGoUrl");

// Hotel booking is enabled globally through a tracked first-party redirect.
{
  // 2026-09-23: a real verified hotel id, because the tracked hotel route now
  // requires a booking-verification record. An invented id returns null and
  // this assertion would stop testing the route it names.
  const hotel = { id: "wfh-jw-marriott-marquis-miami-25771", name: "Test Inn", address: "1 Main, Orlando, FL", types: ["lodging", "hotel"] };
  const t = bookingTargets(hotel, "hotels", null, "Orlando, FL");
  const rawHotel = hotelUrl(hotel);
  ok(rawHotel && /booking\.com/i.test(rawHotel),
    "positive control — hotelUrl still builds a booking.com search (we are not deleting the builder)");
  ok(t.tu?.startsWith("/api/hotels/go?") && !/booking\.com/i.test(String(t.tu)),
    `bookingTargets must return the tracked hotel route (got ${t.tu})`);
  ok(!/hotelUrl\s*\(/.test(bookingResolve),
    "bookingTargets must not call hotelUrl — that is the raw booking.com earning href");
  ok(isEarningGoHref(t.tu) && isEarningGoHref("https://www.gowayfind.com" + t.tu), "hotel booking stays on the shared earning handoff path");
  ok(withClickId(t.tu, "wf-hotel-test").includes("click_id=wf-hotel-test"), "hotel click IDs survive the handoff");
  ok(!bookingTargets({ ...hotel, name: "LeVisa Massage Spa & Wellness", primaryType: "massage" }, "hotels", null, "Orlando, FL").tu, "standalone massage is not hotel booking");
  for (const primaryType of ["restaurant", "gym"]) {
    ok(!bookingTargets({ ...hotel, name: "Test Business", primaryType }, "hotels", null, "Orlando, FL").tu, "non-hotel primary identities cannot earn hotel rates");
  }
  ok(!bookingTargets({ ...hotel, name: undefined }, "hotels", null, "Orlando, FL").tu, "missing hotel names do not generate booking links");
}

// Guide hotel CTA belt: no booking.com earning href.
{
  const { GET } = await import("../app/api/hotels/go/route.js");
  // 2026-09-23: the route enforces the booking-verification gate against the
  // card id the link carries, because this URL is shareable. Every positive
  // case below therefore names a REAL verified hotel; the unverified case is
  // asserted explicitly further down.
  // 2026-12-22: it is one still booked by name search; hotels with their own page
  // on file are covered by scripts/test-hotel-exact-links.mjs.
  const q = new URLSearchParams({ name: "ROOST Tampa", address: "Tampa, FL", click_id: "wf-hotel-test-123", url: "https://evil.example", content: "wfh-jw-marriott-marquis-miami-25771" });
  const call = (query, ua = "Mozilla/5.0") => GET(new Request("https://www.gowayfind.com/api/hotels/go?" + query, { headers: { "user-agent": ua } }));
  const response = await call(q);
  const destination = new URL(response.headers.get("location"));
  ok(response.status === 302 && response.headers.get("cache-control").includes("no-store"), "hotel redirect is uncached");
  ok(destination.origin === "https://www.stay22.com" && destination.pathname === "/allez/booking", "hotel handoff uses the fixed Stay22 endpoint");
  ok(destination.searchParams.get("aid") === "wayfindllc" && destination.searchParams.get("campaign") === "wf_hotel_test_123", "hotel handoff preserves verified affiliate and click attribution");
  const booking = new URL(destination.searchParams.get("link"));
  ok(booking.origin === "https://www.booking.com" && booking.searchParams.get("ss") === "ROOST Tampa, Tampa, FL", "hotel location survives; hostile destination input is ignored");
  ok(booking.searchParams.get("latitude") === null && booking.searchParams.get("dest_type") === null,
    "no lat/lng in the request → no coordinate params on the outbound Booking.com URL");
  for (const bad of ["name=Hotel&content=wfh-jw-marriott-marquis-miami-25771",
                     "name=Hotel&address=Tampa&lat=91&lng=0&content=wfh-jw-marriott-marquis-miami-25771",
                     "name=Hotel&address=Tampa&lng=0&content=wfh-jw-marriott-marquis-miami-25771",
                     "name=Hotel&address=Tampa&lat=27.5&content=wfh-jw-marriott-marquis-miami-25771"]) {
    ok((await call(bad)).headers.get("location") === "https://www.gowayfind.com/?go=hotels", "invalid hotel data never leaves for a provider");
  }
  ok((await call(q, "Googlebot")).headers.get("location") === "https://www.gowayfind.com/?go=hotels", "crawlers do not create affiliate clicks");

  // The 2026-09-23 fail-closed gate, enforced server side. A perfectly formed
  // request for a hotel we never verified must not reach Stay22 at all.
  for (const unverified of ["name=Some+Inn&address=1+Gulf+Dr%2C+Bradenton",
                            "name=Some+Inn&address=1+Gulf+Dr%2C+Bradenton&content=wfh-never-verified-00000"]) {
    ok((await call(unverified)).headers.get("location") === "https://www.gowayfind.com/?go=hotels",
      "an unverified hotel never reaches Stay22, with or without a card id");
  }

  // Coordinate anchoring (2026-09-22): a valid lat/lng pair rides all the way
  // through the go route into the Booking.com search URL, rounded to 6 decimals.
  const qll = new URLSearchParams({
    name: "Hampton Inn & Suites", address: "309 10th St W, Bradenton",
    click_id: "wf-hotel-test-latlng", lat: "27.497049", lng: "-82.571662",
    content: "wfh-jw-marriott-marquis-miami-25771",
  });
  const withCoords = await call(qll);
  const destCoords = new URL(withCoords.headers.get("location"));
  const bookingCoords = new URL(destCoords.searchParams.get("link"));
  ok(bookingCoords.origin === "https://www.booking.com", "coordinate-anchored search still lands on www.booking.com");
  ok(bookingCoords.searchParams.get("ss") === "Hampton Inn & Suites, 309 10th St W, Bradenton",
    "ss keeps the existing '<name>, <address>' shape even when coordinates are added");
  ok(bookingCoords.searchParams.get("latitude") === "27.497049" && bookingCoords.searchParams.get("longitude") === "-82.571662"
    && bookingCoords.searchParams.get("dest_type") === "latlong",
    `latitude/longitude/dest_type must be set and rounded (got ${bookingCoords.search})`);
}

// bookingHotelSearchUrl (call, direct): byte-identical without coords, three
// new params with coords, fail-closed on a half pair or an out-of-range value.
{
  const base = { name: "Hampton Inn & Suites", address: "309 10th St W, Bradenton" };
  const withoutCoords = bookingHotelSearchUrl(base);
  const expectedNoCoords = new URL("https://www.booking.com/searchresults.html");
  expectedNoCoords.searchParams.set("ss", "Hampton Inn & Suites, 309 10th St W, Bradenton");
  ok(withoutCoords === expectedNoCoords.toString(),
    `no lat/lng → byte-identical to the pre-existing URL shape (got ${withoutCoords})`);

  const withCoords = bookingHotelSearchUrl({ ...base, lat: 27.4970491, lng: -82.5716624 });
  const u = new URL(withCoords);
  ok(u.origin === "https://www.booking.com" && u.pathname === "/searchresults.html", "host/path stay the fixed BOOKING_SEARCH constant");
  ok(u.searchParams.get("ss") === "Hampton Inn & Suites, 309 10th St W, Bradenton", "ss is unchanged when coordinates are also present");
  ok(u.searchParams.get("latitude") === "27.497049" && u.searchParams.get("longitude") === "-82.571662",
    `lat/lng round to 6 decimals (got ${u.searchParams.get("latitude")}, ${u.searchParams.get("longitude")})`);
  ok(u.searchParams.get("dest_type") === "latlong", "dest_type=latlong is set alongside the coordinates");

  ok(bookingHotelSearchUrl({ ...base, lat: 27.49 }) === null, "lat without lng fails closed (no URL at all)");
  ok(bookingHotelSearchUrl({ ...base, lng: -82.57 }) === null, "lng without lat fails closed (no URL at all)");
  ok(bookingHotelSearchUrl({ ...base, lat: 91, lng: 0 }) === null, "out-of-range latitude fails closed");
  ok(bookingHotelSearchUrl({ ...base, lat: 0, lng: 181 }) === null, "out-of-range longitude fails closed");
}

// hotelGoUrl forwards lat/lng to /api/hotels/go only when both are finite,
// without disturbing the existing isTrueLodging/name/address gates or param order.
{
  // 2026-09-23: hotelGoUrl now also requires a booking-verification record
  // (lib/hotelBookingVerification.js), so this fixture is a REAL verified
  // hotel rather than an invented id. An invented id would now return null
  // and these lat/lng assertions would be testing nothing.
  const hotelPlace = {
    id: "wfh-jw-marriott-marquis-miami-25771",
    name: "Days Inn Bradenton - Near the Gulf",
    address: "3506 1st Street West, Bradenton",
    types: ["lodging", "hotel"],
  };
  const noCoords = hotelGoUrl(hotelPlace, "Bradenton, FL");
  ok(typeof noCoords === "string" && !/[?&]lat=/.test(noCoords) && !/[?&]lng=/.test(noCoords),
    `hotelGoUrl omits lat/lng when the place carries none (got ${noCoords})`);

  const withCoords = hotelGoUrl({ ...hotelPlace, lat: 27.497049, lng: -82.571662 }, "Bradenton, FL");
  const wq = new URL("https://x" + withCoords).searchParams;
  ok(wq.get("name") === "Days Inn Bradenton - Near the Gulf" && wq.get("address") === "3506 1st Street West, Bradenton" && wq.get("surface") === "hotel_booking",
    "hotelGoUrl still emits the existing name/address/surface params");
  ok(wq.get("lat") === "27.497049" && wq.get("lng") === "-82.571662", `hotelGoUrl forwards lat/lng (got ${withCoords})`);
  ok(withCoords.indexOf("name=") < withCoords.indexOf("lat="), "new lat/lng params are appended, not inserted before the existing ones");

  ok(!/[?&]lat=/.test(hotelGoUrl({ ...hotelPlace, lat: 27.49 }, "Bradenton, FL")), "lat without lng: hotelGoUrl forwards no coordinates");
  ok(!/[?&]lat=/.test(hotelGoUrl({ ...hotelPlace, lat: "not-a-number", lng: -82.57 }, "Bradenton, FL")), "a non-finite lat forwards no coordinates");

  // The gate itself: an otherwise-perfect lodging place that we have never
  // verified earns NO link. This is the whole point of the 2026-09-23 audit —
  // 354 of 394 served hotels resolved to a property other than the one named.
  ok(hotelGoUrl({ ...hotelPlace, id: "wfh-never-verified-00000", lat: 27.49, lng: -82.57 }, "Bradenton, FL") === null,
    "hotelGoUrl refuses a lodging place with no booking-verification record");
}
ok(/booking\\\.com/i.test(read("lib/guideCta.js")),
  "guide hotel CTA rejects a leftover booking.com earning href (fail-closed belt)");

// ── CALL: stamp helpers work on RELATIVE and absolutized go URLs ──────────
{
  const rel = "/api/commerce/go?provider=viator&offer=abc";
  const abs = "https://www.gowayfind.com/api/commerce/go?provider=viator&offer=abc";
  ok(isEarningGoHref(rel) === true, "isEarningGoHref accepts a relative go path");
  ok(isEarningGoHref(abs) === true, "isEarningGoHref accepts a browser-absolutized go URL — the currentTarget.href bug");
  ok(isEarningGoHref("https://www.viator.com/tours/x") === false, "isEarningGoHref rejects a raw partner URL");
  const stampedRel = withClickId(rel, "click-test-1");
  const stampedAbs = withClickId(abs, "click-test-1");
  ok(/[?&]click_id=click-test-1/.test(stampedRel), "withClickId stamps a relative go path");
  ok(/[?&]click_id=click-test-1/.test(stampedAbs), "withClickId stamps an absolutized go URL (never startsWith('/api/') on currentTarget.href)");
  ok(commerceHref({ provider: "viator", offerId: "abc", clickId: "click-test-1" }).includes("click_id=click-test-1"),
    "commerceHref({ clickId }) is the other legal stamp — on the relative path");
}

// ── BookingCTA primary live href is a go route ────────────────────────────
ok(/commerceHref\(\s*\{[\s\S]*?provider:\s*["']viator["'][\s\S]*?surface:\s*["']detail_primary["']/.test(bookingCtaCode),
  "BookingCTA primary verified href is commerceHref ( /api/commerce/go )");
ok(/primaryBase|primaryHref/.test(bookingCtaCode) && /withClickId\(/.test(bookingCtaCode),
  "BookingCTA primary stamps click_id via withClickId / commerceHref clickId on the relative path");

// RENDER the primary variant and parse the href (call, not string).
{
  const { default: BookingCTA } = await loadComponent(join(REPO, "app/components/BookingCTA.js"), REPO);
  ok(typeof BookingCTA === "function", "BookingCTA default export loads");
  const html = renderToStaticMarkup(createElement(BookingCTA, {
    variant: "primary",
    detail: { id: "ChIJ_handoff", name: "Crystal River State Park", address: "1 Main St, Crystal River, FL", types: ["museum", "tourist_attraction"] },
    kind: "museum",
    viaTours: { ChIJ_handoff: { loading: false, items: [{ url: "https://www.viator.com/tours/Crystal-River/Manatee/d5600-1", code: "d5600-1", title: "Manatee swim" }] } },
    locName: "Crystal River, FL",
    logEvent: () => {},
    addReservation: () => {},
    openExternal: () => { throw new Error("openExternal must not run for earning go routes"); },
  }));
  ok(html.includes("<a"), "primary variant rendered an anchor (not a hole)");
  const href = (html.match(/href="([^"]+)"/) || [])[1] || "";
  const path = href.startsWith("http") ? (() => { try { return new URL(href).pathname; } catch { return ""; } })() : href.split("?")[0];
  ok(path === "/api/commerce/go" || path === "/api/viator/go" || href.startsWith("/api/commerce/go") || href.startsWith("/api/viator/go"),
    `BookingCTA primary live href must start /api/commerce/go or /api/viator/go (got ${href})`);
  ok(!/^https?:\/\/(?:www\.)?(?:viator|booking)\.com/i.test(href),
    `BookingCTA primary href must not BE a raw partner URL (got ${href})`);
}

// Earning click must NOT preventDefault + openExternal / window.open.
ok(!/preventDefault\s*\(/.test(bookingCtaCode),
  "BookingCTA earning click must not preventDefault — native same-tab leave (founder P0)");
ok(!/\bopenExternal\s*\(/.test(bookingCtaCode),
  "BookingCTA must not call openExternal on earning go routes (founder P0; same-tab banned still applies to openExternal itself)");
ok(!/\bwindow\.open\s*\(/.test(bookingCtaCode),
  "BookingCTA must not window.open");

// List row without product code: no viator.com in href.
ok(!/viatorDirectUrl\s*\(/.test(bookingCtaCode),
  "BookingCTA list row must not call viatorDirectUrl");
ok(/viatorProductGoUrl\s*\(|experienceGoUrl\s*\(/.test(bookingCtaCode),
  "list row without a product code uses viatorProductGoUrl or experienceGoUrl");
{
  const listHtml = renderToStaticMarkup(createElement((await loadComponent(join(REPO, "app/components/BookingCTA.js"), REPO)).default, {
    variant: "list",
    detail: { id: "ChIJ_list", name: "A place", address: "1 Main St, Crystal River, FL", types: ["museum", "tourist_attraction"] },
    kind: "museum",
    viaTours: { ChIJ_list: { loading: false, items: [{ url: "https://www.viator.com/tours/Crystal-River/Manatee/d5600-1", title: "Manatee swim" }] } },
    locName: "Crystal River, FL",
    logEvent: () => {},
    addReservation: () => {},
    openExternal: () => {},
  }));
  ok(/href="\/api\/viator\/go\?/.test(listHtml) || /href="\/api\/commerce\/go\?/.test(listHtml),
    `list row without product code must href /api/viator/go or /api/commerce/go (got ${listHtml.slice(0, 240)})`);
  ok(!/href="https?:\/\/(?:www\.)?viator\.com/i.test(listHtml),
    "list row without product code must not href a raw viator.com URL");
}

// TicketButton href is /api/ticketmaster/go.
ok(/ticketmasterGoUrl\s*\(/.test(ticketBtn), "TicketButton builds href through ticketmasterGoUrl");
ok(!/\bwindow\.open\s*\(/.test(ticketBtn) && !/preventDefault\s*\(/.test(ticketBtn),
  "TicketButton is a native same-tab go anchor — no window.open / preventDefault");
{
  const dest = ticketmasterGoUrl("https://www.ticketmaster.com/event/abc", { surface: "event_detail", offerId: "e1" });
  ok(typeof dest === "string" && dest.startsWith("/api/ticketmaster/go"),
    `ticketmasterGoUrl returns /api/ticketmaster/go (got ${dest})`);
  const { default: TicketButton } = await loadComponent(join(REPO, "app/events/[city]/[slug]/TicketButton.js"), REPO);
  const html = renderToStaticMarkup(createElement(TicketButton, {
    url: "https://www.ticketmaster.com/event/abc",
    label: "Get tickets",
    eventId: "e1",
    provider: "ticketmaster",
  }));
  const href = (html.match(/href="([^"]+)"/) || [])[1] || "";
  ok(href.startsWith("/api/ticketmaster/go"),
    `TicketButton href must be /api/ticketmaster/go (got ${href})`);
  ok(!/^https?:\/\/(?:ticketmaster\.evyy\.net|www\.ticketmaster\.com)/i.test(href),
    "TicketButton href must not BE a raw Impact / Ticketmaster URL (the url= query may name the host)");
}

// startsWith("/api/") stamp on currentTarget.href must not be the only stamp.
{
  const stampOnAbsoluted = /currentTarget\.href[\s\S]{0,220}startsWith\(\s*["']\/api\//;
  const liveStarts = /live\s*&&\s*live\.startsWith\(\s*["']\/api\//;
  ok(!stampOnAbsoluted.test(bookingCtaCode) && !liveStarts.test(bookingCtaCode),
    "BookingCTA must not stamp click_id by startsWith('/api/') on currentTarget.href / live — that skips the stamp on an absolutized href");
  ok(!stampOnAbsoluted.test(guideConv) && !liveStarts.test(guideConv),
    "GuideConversion must not use the currentTarget.href startsWith('/api/') stamp");
  ok(!stampOnAbsoluted.test(ticketBtn) && !liveStarts.test(ticketBtn),
    "TicketButton must not use the currentTarget.href startsWith('/api/') stamp");
  ok(/withClickId\(/.test(bookingCtaCode) && /withClickId\(/.test(guideConv) && /withClickId\(/.test(ticketBtn),
    "the Book pipe stamps via withClickId (HubConversion) — not a third tracker");
}

// GuideConversion Book reuses HubConversion stamp + emitCommerce.
ok(/emitCommerce\(\s*["']commerce_cta_clicked["']/.test(guideConvRaw),
  "GuideConversion fires commerce_cta_clicked through emitCommerce so click_id survives the whitelist");
ok(/withClickId\(/.test(guideConvRaw), "GuideConversion stamps the go href with withClickId");

// Experience go builder (call) — list fallback / search stay ours.
ok(String(experienceGoUrl("Manatee swim", "Crystal River", "museum", "p1")).startsWith("/api/viator/go"),
  "experienceGoUrl is /api/viator/go");
ok(String(viatorProductGoUrl("https://viator.com/tours/Crystal-River/x/d1-2", "Crystal River", "museum", "detail")).startsWith("/api/viator/go"),
  "viatorProductGoUrl accepts apex and still returns /api/viator/go");

// ── CoS HIGH (same PR): Tripadvisor rating, VRBO alt, BookItLink ──────────
{
  const detailRaw = read("app/components/sheets/Detail.js");
  const detailCode = strip(detailRaw);
  ok(/_ta\.rating/.test(detailCode) && /on Tripadvisor/.test(detailCode),
    "positive control — Tripadvisor rating text is still rendered");
  ok(!/href=\{_ta\.url/.test(detailCode),
    "Tripadvisor rating must not use _ta.url as an href");
  ok(!/<a[\s\S]{0,240}tripadvisor\.com/i.test(detailCode) && !/tripadvisor\.com[\s\S]{0,240}<a/i.test(detailCode),
    "Detail Tripadvisor rating must not be an <a href> containing tripadvisor.com");
  ok(!/https:\/\/www\.tripadvisor\.com/.test(detailCode),
    "no raw tripadvisor.com fallback href in Detail");
  if (/ta_out/.test(detailCode)) {
    ok(!/ta_out[\s\S]{0,200}openExternal/.test(detailCode) && !/openExternal[\s\S]{0,200}ta_out/.test(detailCode),
      "ta_out may remain only if it cannot fire a leave");
  }

  ok(/vrboUrl/.test(detailCode), "positive control — Detail still consults vrboUrl");
  ok(/isEarningGoHref\s*\(\s*_vu/.test(detailCode),
    "VRBO alt must gate on isEarningGoHref so a later template cannot render a raw partner href");
  ok(!/href=["'][^"']*vrbo\.com/i.test(detailCode),
    "Detail VRBO alt must not be an <a href> containing vrbo.com");
}

{
  const bookItRaw = read("app/components/BookItLink.js");
  const bookIt = strip(bookItRaw);
  ok(/commerceHref\(/.test(bookIt), "positive control — BookItLink offer still uses commerceHref");
  ok(!/preventDefault\s*\(/.test(bookIt),
    "BookItLink offer must not preventDefault — native same-tab leave");
  ok(!/\bwindow\.open\s*\(/.test(bookIt) && !/\bopenExternal\s*\(/.test(bookIt),
    "BookItLink offer must not openExternal / window.open");
  ok(!/tpDeepLink\s*\(/.test(bookIt),
    "BookItLink search kind must not render tpDeepLink / a raw partner URL");
  // RE-POINTED 2026-08-21. This pinned `kind !== "offer"`, the negative form,
  // and went red when BookItLink resolved its gates ABOVE the early returns so
  // its impression effect could stop being a hook behind a `return` (rules of
  // hooks — scripts/check-hook-order.mjs). The invariant is that non-offer
  // kinds earn nothing, not which direction the comparison is written in, so
  // both forms count and the render must still be gated.
  ok(/kind\s*(?:===|!==)\s*["']offer["']/.test(bookIt),
    "BookItLink fail-closes anything that is not kind offer");
  ok(/if \(![A-Za-z_$][\w$]*\) return null;\s*return \(/.test(bookIt.replace(/\n\s*/g, "\n")),
    "…and the JSX is unreachable unless that gate passed — the last statement before the render is a null return");
  ok(/commerceHref\([\s\S]{0,400}clickId/.test(bookItRaw) || /withClickId\(/.test(bookIt),
    "BookItLink offer href /api/commerce/go must carry click_id (commerceHref clickId or withClickId)");
}

// Exact founder-pin Book on the sheet (Shell Key path Trust inspected).
{
  const detailRaw = read("app/components/sheets/Detail.js");
  const detailCode = strip(detailRaw);
  const exactStart = detailCode.indexOf("primaryCta.exact");
  const exactEnd = detailCode.indexOf("DETAIL_CTA_TYPES.tickets");
  ok(exactStart > 0 && exactEnd > exactStart, "positive control — the exact-pin Book branch still exists");
  const exactBlock = detailCode.slice(exactStart, exactEnd);
  ok(/withClickId\(/.test(exactBlock),
    "exact-pin Book stamps click_id via withClickId on the painted href");
  ok(!/target\s*=\s*["_']_blank["_']/.test(exactBlock),
    "exact-pin Book is same-tab native leave — no target=_blank");
}

console.log(`test-earning-handoff: OK — ${pass} assertions (go-route hrefs, same-tab native leave, click_id stamp on the relative path, no raw viator.com / booking.com / Impact / tripadvisor / vrbo URL on earning Book)`);
