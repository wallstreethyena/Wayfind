#!/usr/bin/env node
/**
 * test-partner-conversion-wave2 — locks Wave 2E partner tap/conversion lift and
 * Command Center visibility for Benchmarks #7 & #8:
 *   1. Statewide destination Florida guide Stay22 area boxes (lib/guideStays.js,
 *      app/components/GuideStays.js, app/components/StayNearbyBox.js,
 *      app/api/hotels/go/route.js, lib/railCampaign.js)
 *   2. Page-level attribution preservation across noreferrer partner links
 *      (lib/commerce.js placePageBookHref, PlacePageBookLink, TicketButton,
 *      BookItLink)
 *   3. Visible taps_per_100_visitors & bot-filtered partnerClickQuality in
 *      Command Center UI (app/command-center/ui.js) and Owner Briefing
 *      (lib/commandCenter/briefing.js).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { GUIDES } from "../lib/guides.js";
import { GUIDE_STAYS, GUIDE_STAY_NEARBY_SURFACE, guideStayAreaLink, guideStaysConfig } from "../lib/guideStays.js";
import { railPlacementCode } from "../lib/railCampaign.js";
import { placePageBookHref } from "../lib/commerce.js";
import { buildOwnerBriefing, gatherOwnerBriefing, briefingText, briefingHtml } from "../lib/commandCenter/briefing.js";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let passed = 0;
const failures = [];
const ok = (cond, msg) => {
  if (cond) passed++;
  else failures.push(msg);
};

// Hermetic: block ambient network calls inside route tests.
const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("{}", { status: 200 });

const strip = (s) =>
  String(s || "")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:"'`])\/\/[^\n]*/gm, "$1 ");

/* ── 1. Statewide Destination Guide Stay22 Area Boxes ────────────────────── */
{
  const slugs = Object.keys(GUIDES);
  const unlocked = slugs
    .map((s) => [s, guideStayAreaLink(s, GUIDES[s])])
    .filter(([, a]) => a !== null);

  ok(unlocked.length >= 60, `statewide destination guide Stay22 coverage unlocks >=60 guides (got ${unlocked.length})`);

  // Every unlocked guide routes through /api/hotels/go in area mode with surface + content, never raw Stay22/Booking.
  let allValidHrefs = true;
  for (const [slug, area] of unlocked) {
    const u = new URL(area.partnerHref, "https://www.gowayfind.com");
    const page = new URL(area.href, "https://www.gowayfind.com");
    if (
      !["/hotels-nearby", "/api/hotels/go"].includes(page.pathname) ||
      u.pathname !== "/api/hotels/go" ||
      u.searchParams.get("mode") !== "area" ||
      u.searchParams.get("surface") !== GUIDE_STAY_NEARBY_SURFACE ||
      u.searchParams.get("content") !== slug ||
      !u.searchParams.get("address") ||
      /stay22\.com|booking\.com/i.test(area.href)
    ) {
      allValidHrefs = false;
      break;
    }
  }
  ok(allValidHrefs, "every unlocked guide stay area link routes through /api/hotels/go?mode=area&surface=guide_stay_nearby with address + slug content");

  // Specific high-intent destination guides carry accurate landmark/city anchors.
  const mk = guideStayAreaLink("best-hotels-near-magic-kingdom", GUIDES["best-hotels-near-magic-kingdom"]);
  ok(mk && mk.label === "Magic Kingdom" && mk.address === "Magic Kingdom, Orlando, FL", `best-hotels-near-magic-kingdom anchors on Magic Kingdom, Orlando, FL (got ${JSON.stringify(mk)})`);

  const cr = guideStayAreaLink("swim-with-manatees-crystal-river", GUIDES["swim-with-manatees-crystal-river"]);
  ok(cr && cr.label === "Crystal River" && cr.address === "Crystal River, FL", `swim-with-manatees-crystal-river anchors on Crystal River, FL`);

  const sc = guideStayAreaLink("bioluminescence-kayak-tour-space-coast", GUIDES["bioluminescence-kayak-tour-space-coast"]);
  ok(sc && sc.label === "Space Coast" && sc.address === "Cocoa Beach, FL", `bioluminescence-kayak-tour-space-coast anchors on Cocoa Beach, FL`);

  const wp = guideStayAreaLink("winter-park-scenic-boat-tour", GUIDES["winter-park-scenic-boat-tour"]);
  ok(wp && wp.label === "Winter Park" && wp.address === "Winter Park, FL", `winter-park-scenic-boat-tour anchors on Winter Park, FL`);

  const ww = guideStayAreaLink("weeki-wachee-kayak-mermaids-guide", GUIDES["weeki-wachee-kayak-mermaids-guide"]);
  ok(ww && ww.label === "Weeki Wachee" && ww.address === "Weeki Wachee, FL", `weeki-wachee-kayak-mermaids-guide anchors on Weeki Wachee, FL`);

  const orl = guideStayAreaLink("things-to-do-orlando-not-theme-parks", GUIDES["things-to-do-orlando-not-theme-parks"]);
  ok(orl && orl.label === "Orlando" && orl.address === "Orlando, FL", `things-to-do-orlando-not-theme-parks anchors on Orlando, FL`);

  const ybor = guideStayAreaLink("ybor-city-tampa-guide", GUIDES["ybor-city-tampa-guide"]);
  ok(ybor && ybor.label === "Ybor City" && ybor.address === "Ybor City, Tampa, FL", `ybor-city-tampa-guide anchors on Ybor City, Tampa, FL`);

  const kw = guideStayAreaLink("kermits-key-lime-pie-key-west", GUIDES["kermits-key-lime-pie-key-west"]);
  ok(kw && kw.label === "Key West" && kw.address === "Key West, FL", `kermits-key-lime-pie-key-west anchors on Key West, FL`);

  const stAug = guideStayAreaLink("st-augustine-christmas-coffee-snow-walk-2026", GUIDES["st-augustine-christmas-coffee-snow-walk-2026"]);
  ok(stAug && stAug.label === "St. Augustine" && stAug.address === "St. Augustine, FL", `st-augustine-christmas-coffee-snow-walk-2026 anchors on St. Augustine, FL`);

  // Fail-closed exclusions: verified-rail guides, statewide roundups, weekly news, utility guides, unknown slugs.
  let railGuidesSkipped = true;
  for (const s of Object.keys(GUIDE_STAYS)) {
    if (guideStayAreaLink(s, GUIDES[s]) !== null) railGuidesSkipped = false;
  }
  ok(railGuidesSkipped, "all 17 GUIDE_STAYS verified-rail guides return null from guideStayAreaLink (no duplicate stay boxes)");
  ok(guideStaysConfig("things-to-do-orlando") === null, "guideStaysConfig stays unchanged for non-verified-rail guides");
  ok(guideStayAreaLink("florida-lovebug-season", GUIDES["florida-lovebug-season"]) === null, "statewide Florida lovebug guide emits no stay area box");
  ok(guideStayAreaLink("florida-christmas-boat-parades-2026", GUIDES["florida-christmas-boat-parades-2026"]) === null, "statewide Florida boat parades roundup emits no stay area box");
  ok(guideStayAreaLink("trending-in-florida-this-week-nov-16-2026", GUIDES["trending-in-florida-this-week-nov-16-2026"]) === null, "weekly trending news post emits no stay area box");
  ok(guideStayAreaLink("birthday-freebies-bradenton-sarasota", GUIDES["birthday-freebies-bradenton-sarasota"]) === null, "birthday-freebies utility guide emits no stay area box");
  ok(guideStayAreaLink("", GUIDES["things-to-do-orlando-not-theme-parks"]) === null && guideStayAreaLink("unknown-slug", null) === null, "empty slug or missing guide fails closed to null");
  ok(railPlacementCode("guide_stay_nearby") === "hotels", "railPlacementCode classifies guide_stay_nearby as hotels");

  // Live /api/hotels/go handler 302s a guide_stay_nearby tap to Stay22 Booking.com with surface + dash-free click_id.
  const hotelsRoute = await import("../app/api/hotels/go/route.js");
  const tapHeaders = {
    "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "sec-fetch-site": "same-origin",
    "sec-fetch-mode": "navigate",
    "sec-fetch-dest": "document",
    "sec-fetch-user": "?1",
    referer: "https://www.gowayfind.com/guides/best-hotels-near-magic-kingdom",
    cookie: "wf_device=dev_guide_tap_1",
  };
  const res = await hotelsRoute.GET(
    new Request("https://www.gowayfind.com" + mk.partnerHref + "&click_id=11223344-aaaa-bbbb-cccc-556677889900", { headers: tapHeaders }),
  );
  const loc = res.headers.get("location") || "";
  const lu = loc ? new URL(loc) : null;
  ok(res.status === 302 && lu && lu.origin === "https://www.stay22.com" && lu.pathname === "/allez/booking", `guide_stay_nearby tap 302s to Stay22 Booking.com (got ${res.status} ${loc})`);
  ok(lu && lu.searchParams.get("aid") === "wayfindllc" && lu.searchParams.get("address") === "Magic Kingdom, Orlando, FL", `Stay22 carries aid + Magic Kingdom address (got ${loc})`);
  const camps = lu ? lu.searchParams.getAll("campaign") : [];
  ok(camps.includes("guide_stay_nearby") && camps.includes("11223344_aaaa_bbbb_cccc_556677889900"), `Stay22 carries guide_stay_nearby + dash-free click_id campaigns (got ${camps.join(",")})`);

  // Rendered StayNearbyBox honesty: undated guide render omits "with your dates filled in"; dated event render keeps it.
  const { default: StayNearbyBox } = await loadComponent(path.join(REPO, "app/components/StayNearbyBox.js"), REPO);
  const undatedHtml = renderToStaticMarkup(
    createElement(StayNearbyBox, { href: mk.href, venue: mk.label, surface: mk.surface, contentId: "best-hotels-near-magic-kingdom" }),
  );
  ok(undatedHtml.includes("Hotels near Magic Kingdom"), "undated StayNearbyBox renders destination heading");
  ok(undatedHtml.includes("Compare hotels and rentals near Magic Kingdom."), "undated StayNearbyBox names the destination in copy");
  ok(!undatedHtml.includes("with your dates filled in"), "undated StayNearbyBox does not falsely claim dates are filled in");
  ok(undatedHtml.includes("We may earn a commission"), "undated StayNearbyBox retains commission disclosure");
  ok(/rel="nofollow sponsored"/.test(undatedHtml) && !/noreferrer/.test(undatedHtml), "StayNearbyBox keeps rel=nofollow sponsored without noreferrer so same-origin Referer click proof survives");

  const datedHtml = renderToStaticMarkup(
    createElement(StayNearbyBox, { href: mk.href + "&checkin=2026-12-18&checkout=2026-12-19", venue: "Van Wezel", nights: "Fri, Dec 18 to Sat, Dec 19", surface: "event_page_stay", contentId: "evt1" }),
  );
  ok(datedHtml.includes("Fri, Dec 18 to Sat, Dec 19, 2 adults") && datedHtml.includes("with your dates filled in"), "dated StayNearbyBox preserves prefilled night cue and disclosure");

  // GuideStays Server Component wiring: verified rail first, StayNearbyBox fallback second, zero WF_PLACE_CARD_CSS.
  const gsSrc = strip(readFileSync(path.join(REPO, "app/components/GuideStays.js"), "utf8"));
  ok(/selectGuideStays\(slug,\s*cachedGuideStays\)/.test(gsSrc) && /guideStayAreaLink\(slug,\s*guide\)/.test(gsSrc) && /<StayNearbyBox\b/.test(gsSrc), "GuideStays keeps verified-hotel rail first and falls back to guideStayAreaLink + StayNearbyBox");
  ok(!/WF_PLACE_CARD_CSS/.test(gsSrc), "GuideStays does not duplicate WF_PLACE_CARD_CSS");
}

/* ── 2. Page-Level Attribution Across Noreferrer Partner Links ─────────── */
{
  const href = placePageBookHref({
    provider: "viator",
    offerId: "173028P1",
    contentId: "ChIJShellKey123",
    clickId: "wf-wave2-test1234",
  });
  ok(typeof href === "string" && href.startsWith("/api/commerce/go?"), "placePageBookHref returns /api/commerce/go href");
  const q = new URLSearchParams(String(href || "").split("?")[1] || "");
  ok(q.get("page") === "places-chijshellkey123", `placePageBookHref stamps sanitized page key for noreferrer clicks (got ${q.get("page")})`);
  const customHref = placePageBookHref({
    provider: "viator",
    offerId: "173028P1",
    contentId: "ChIJShellKey123",
    clickId: "wf-wave2-test1234",
    page: "custom-shell-key",
  });
  ok(new URLSearchParams(String(customHref || "").split("?")[1] || "").get("page") === "custom-shell-key", "placePageBookHref honors explicit page override");
  ok(placePageBookHref({ provider: "viator", offerId: "173028P1", contentId: "ChIJShellKey123" }) === null, "placePageBookHref stays fail-closed without clickId");

  const { default: PlacePageBookLink } = await loadComponent(path.join(REPO, "app/components/PlacePageBookLink.js"), REPO);
  const ppHtml = renderToStaticMarkup(
    createElement(PlacePageBookLink, {
      provider: "viator",
      offerId: "173028P1",
      contentId: "ChIJShellKey123",
      merchant: "Viator",
      style: {},
    }),
  );
  const ppHref = ((ppHtml.match(/href="([^"]+)"/) || [])[1] || "").replace(/&amp;/g, "&");
  const ppQ = new URLSearchParams(ppHref.split("?")[1] || "");
  ok(ppHref.startsWith("/api/commerce/go?") && ppQ.get("page") === "places-chijshellkey123", `PlacePageBookLink SSR anchor carries page=places-chijshellkey123 (got ${ppHref})`);
  ok(/rel="[^"]*sponsored[^"]*nofollow[^"]*"|rel="[^"]*nofollow[^"]*sponsored[^"]*"/.test(ppHtml), "PlacePageBookLink keeps rel=sponsored nofollow");

  const { default: TicketButton } = await loadComponent(path.join(REPO, "app/events/[city]/[slug]/TicketButton.js"), REPO);
  const tmHtml = renderToStaticMarkup(
    createElement(TicketButton, {
      url: "https://www.ticketmaster.com/event/0D0061234567890A",
      label: "Get tickets",
      eventId: "tm-orlando-42",
    }),
  );
  const tmHref = ((tmHtml.match(/href="([^"]+)"/) || [])[1] || "").replace(/&amp;/g, "&");
  const tmQ = new URLSearchParams(tmHref.split("?")[1] || "");
  ok(tmHref.startsWith("/api/ticketmaster/go?") && tmQ.get("page") === "/events/tm-orlando-42", `TicketButton Ticketmaster anchor carries explicit page=/events/tm-orlando-42 (got ${tmHref})`);
  ok(/rel="noreferrer sponsored nofollow"/.test(tmHtml), "TicketButton Ticketmaster anchor preserves rel=noreferrer sponsored nofollow");

  const tmCustomHtml = renderToStaticMarkup(
    createElement(TicketButton, {
      url: "https://www.ticketmaster.com/event/0D0061234567890A",
      label: "Get tickets",
      eventId: "tm-orlando-42",
      page: "/events/orlando/magic-vs-heat",
    }),
  );
  const tmCustomHref = ((tmCustomHtml.match(/href="([^"]+)"/) || [])[1] || "").replace(/&amp;/g, "&");
  ok(new URLSearchParams(tmCustomHref.split("?")[1] || "").get("page") === "/events/orlando/magic-vs-heat", "TicketButton forwards explicit page prop to ticketmasterGoUrl");

  const officialHtml = renderToStaticMarkup(
    createElement(TicketButton, {
      url: "https://www.vanwezel.org/boxoffice/show-1",
      label: "Official box office",
      eventId: "vw-1",
    }),
  );
  ok(officialHtml.includes('href="https://www.vanwezel.org/boxoffice/show-1"') && !officialHtml.includes("sponsored"), "non-Ticketmaster official TicketButton stays direct and unsponsored");

  const bookItSrc = strip(readFileSync(path.join(REPO, "app/components/BookItLink.js"), "utf8"));
  ok(/page:\s*detailId\s*\?/.test(bookItSrc), "BookItLink passes page param into commerceHref for noreferrer click attribution");
}

/* ── 3. Command Center UI & Owner Briefing taps_per_100_visitors ──────── */
{
  const src = (name, connected = true) =>
    connected
      ? { name, connected: true, fetchedAt: "2026-12-10T12:00:00.000Z", confidence: "measured" }
      : { name, connected: false, reason: "error", note: "offline", confidence: "unavailable" };
  const baseResults = () => ({
    kpis: { source: src("Supabase (first-party events)"), data: { active_devices: 200, sessions: 260, detail_opens: 80, saves: 12, shares: 6, directions: 9, out_clicks: 50 } },
    signups: { source: src("Supabase Auth signups"), data: [{ day: "2026-12-09", signups: 3 }] },
    health: { source: src("Synthetic check"), data: { checks: [{ key: "home", label: "Homepage", ok: true, status: 200, ms: 70 }] } },
    affiliate: { source: src("Travelpayouts"), data: { confirmed_bookings: 1, revenue_paid_usd: 7.5, revenue_pending_usd: 2.0, fields_used: ["action_id", "state", "paid_profit_usd", "profit_usd"] } },
    partnerClickQuality: { source: src("Supabase (partner click quality audit)"), data: { raw: 80, counted: 43, filtered: 37 } },
  });

  const now = new Date("2026-12-10T16:00:00.000Z");
  const report = buildOwnerBriefing({ now, results: baseResults() });
  const t100 = report.metrics.engagement.tapsPer100Visitors;
  ok(t100 && t100.value === 21.5 && t100.numerator === 43 && t100.denominator === 200 && t100.denominator_source === "first_party_active_devices", `buildOwnerBriefing computes 43/200*100 = 21.5 taps_per_100_visitors (got ${JSON.stringify(t100)})`);

  const text = briefingText(report);
  const html = briefingHtml(report);
  ok(text.includes("21.5 taps per 100 visitors (43 counted)"), "briefingText includes taps per 100 visitors when denominator > 0");
  ok(html.includes("21.5 taps per 100 visitors (43 counted)"), "briefingHtml includes taps per 100 visitors when denominator > 0");

  // Zero-visitor denominator stays honestly null (never Infinity, NaN, or fake 0).
  const zeroVis = baseResults();
  zeroVis.kpis.data.active_devices = 0;
  zeroVis.kpis.data.sessions = 0;
  const zeroReport = buildOwnerBriefing({ now, results: zeroVis });
  ok(zeroReport.metrics.engagement.tapsPer100Visitors && zeroReport.metrics.engagement.tapsPer100Visitors.value === null && zeroReport.metrics.engagement.tapsPer100Visitors.reason === "zero_visitors", "buildOwnerBriefing returns value=null with reason=zero_visitors on 0 visitors (never Infinity/NaN/fake 0)");
  ok(!briefingText(zeroReport).includes("taps per 100 visitors"), "briefingText omits taps per 100 visitors when value is unavailable");

  // gatherOwnerBriefing calls injected partnerClickQuality collector once with exact ET window.
  let cqCalls = 0;
  const gathered = await gatherOwnerBriefing(now, {
    timeoutMs: 200,
    collectors: {
      kpis: () => baseResults().kpis,
      signups: () => baseResults().signups,
      health: () => baseResults().health,
      affiliate: () => baseResults().affiliate,
      partnerClickQuality: () => {
        cqCalls++;
        return baseResults().partnerClickQuality;
      },
    },
  });
  ok(cqCalls === 1 && gathered.metrics.engagement.tapsPer100Visitors?.value === 21.5, "gatherOwnerBriefing invokes partnerClickQuality collector and populates tapsPer100Visitors");

  // Command Center UI reads the EXACT panel payload keys (affiliate.clickQuality.data + taps_per_100_visitors.value/numerator/denominator) and renders honest "not yet".
  const uiSrc = strip(readFileSync(path.join(REPO, "app/command-center/ui.js"), "utf8"));
  const overviewStart = uiSrc.indexOf("function OverviewSection(");
  const overviewEnd = uiSrc.indexOf("function TrafficSection(");
  const overviewBody = uiSrc.slice(overviewStart, overviewEnd);
  ok(overviewStart > 0 && overviewEnd > overviewStart, "OverviewSection located in app/command-center/ui.js");
  ok(/taps_per_100_visitors/.test(overviewBody) && /taps100\.value/.test(overviewBody) && /taps100\.numerator/.test(overviewBody) && /label="Taps \/ 100 visitors"/.test(overviewBody) && /"not yet"/.test(overviewBody), "OverviewSection displays Taps / 100 visitors tile from live panel shape with honest 'not yet' unavailable state");
  ok(/affiliate\.clickQuality\.data/.test(overviewBody) && /bots filtered/.test(overviewBody), "OverviewSection surfaces counted vs bot-filtered partner clicks from affiliate.clickQuality");

  const placesStart = uiSrc.indexOf("function PlacesSection(");
  const placesEnd = uiSrc.indexOf("function PartnersRevenueSection(");
  const placesBody = uiSrc.slice(placesStart, placesEnd);
  ok(placesStart > 0 && placesEnd > placesStart, "PlacesSection located in app/command-center/ui.js");
  ok(/affiliate\.clickQuality\.data/.test(placesBody) && /label="Real partner taps"/.test(placesBody) && /label="Taps \/ 100 visitors"/.test(placesBody) && /taps100\.value/.test(placesBody) && /"not yet"/.test(placesBody), "PlacesSection displays Real partner taps and Taps / 100 visitors from live panel shape with honest 'not yet' fallback");
}

globalThis.fetch = realFetch;

if (failures.length) {
  console.error(`test-partner-conversion-wave2: FAIL — ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-partner-conversion-wave2: OK — ${passed} assertions (67 destination Florida guide Stay22 boxes + live /api/hotels/go Roam redirect + undated StayNearbyBox honesty, noreferrer page-level attribution on PlacePageBookLink/TicketButton/BookItLink, Command Center UI + Owner Briefing taps_per_100_visitors & bot-filtered taps)`);
