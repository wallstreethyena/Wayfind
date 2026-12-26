#!/usr/bin/env node
/**
 * test-stay-nearby-box — every event page carries the "Stay nearby" hotel box
 * (owner, 2026-12-04: "we gotta make sure that's the standard for the event
 * pages ... whenever we build a new event, we gotta make sure that's
 * incorporated in there").
 *
 * Locks, by CALLING the code where it can:
 *   1. lib/stayNearby.stayNearbyDates: first night = event start (or today for a
 *      run already under way), one night; a finished event prefills nothing.
 *   2. lib/stayNearby.stayNearbyLink: our own /api/hotels/go area link with the
 *      point and dates; null (no box) with no place or no surface; an
 *      approximate point searches the written place instead.
 *   3. lib/hotelRedirect.stay22NearbyStayUrl: fixed host www.stay22.com
 *      /allez/booking, our aid, campaigns written with "_" only (Stay22 splits on
 *      "-"), bad or over-long stays dropped, nothing at all without a place.
 *   4. app/api/hotels/go area mode, the REAL handler: a same-origin tap 302s to
 *      Stay22 Booking.com with lat/lng/dates/campaign, with no verified-hotel record
 *      (an area is not a named hotel); bad input falls back to our own site;
 *      negative control: property mode for an unverified hotel still refuses.
 *   5. Every event template on disk (any app page under an events or
 *      florida-events route that renders <EventWhere>) passes `stay=`, and
 *      EventWhere draws <StayNearbyBox> from stayNearbyLink(). A new event
 *      template that forgets the box fails here.
 */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

// Hermetic: no PostHog or network from this test.
const realFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("{}", { status: 200 });
delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
delete process.env.POSTHOG_KEY;

const { stayNearbyDates, stayNearbyLink, stayNightLabel } = await import(REPO + "lib/stayNearby.js");
const { stay22NearbyStayUrl, stay22CampaignValue, normalizedStayArea } = await import(REPO + "lib/hotelRedirect.js");

/* 1. dates */
const T = "2026-12-04";
let d = stayNearbyDates({ start: "2026-12-13", today: T });
ok(d && d.checkin === "2026-12-13" && d.checkout === "2026-12-14", `future one-day event prefills its own night (got ${JSON.stringify(d)})`);
d = stayNearbyDates({ start: "2026-11-20", end: "2027-01-04", today: T });
ok(d && d.checkin === T && d.checkout === "2026-12-05", `a run already under way prefills tonight (got ${JSON.stringify(d)})`);
ok(stayNearbyDates({ start: "2026-11-20", end: "2026-11-30", today: T }) === null, "a finished run prefills nothing");
ok(stayNearbyDates({ start: null, today: T }) === null, "no date, no prefill");
d = stayNearbyDates({ start: "2026-12-31", today: T });
ok(d && d.checkout === "2027-01-01", "year rollover is a real next day");
ok(stayNightLabel({ checkin: "2026-12-13", checkout: "2026-12-14" }) === "Sun, Dec 13 to Mon, Dec 14", `night label reads plainly (got ${stayNightLabel({ checkin: "2026-12-13", checkout: "2026-12-14" })})`);

/* 2. on-page link */
let L = stayNearbyLink({ lat: 27.3364, lng: -82.5307, address: "Van Wezel, Sarasota, FL", start: "2026-12-13", today: T, surface: "event_page_stay", content: "evt123" });
const lu = L && new URL(L.partnerHref, "https://www.gowayfind.com");
const lp = L && new URL(L.href, "https://www.gowayfind.com");
ok(lp && lp.pathname === "/hotels-nearby" && lp.searchParams.get("near") === "Van Wezel" && lp.searchParams.get("checkin") === "2026-12-13" && lp.searchParams.get("checkout") === "2026-12-14" && lp.searchParams.get("from") === "event_page_stay", `the box opens our own hotel cards for that spot and night (got ${L && L.href})`);
ok(lu && lu.pathname === "/api/hotels/go", `the area search stays on our own go route (got ${L && L.partnerHref})`);
ok(lu && lu.searchParams.get("mode") === "area" && lu.searchParams.get("surface") === "event_page_stay" && lu.searchParams.get("content") === "evt123", "area mode carries surface and event id");
ok(lu && lu.searchParams.get("lat") === "27.33640" && lu.searchParams.get("lng") === "-82.53070", "the event point rides along");
ok(lu && lu.searchParams.get("checkin") === "2026-12-13" && lu.searchParams.get("checkout") === "2026-12-14", "the event night rides along");
ok(!/stay22\.com/.test(L.href), "no partner URL in the page HTML (commercial links go through /api/*/go)");
ok(stayNearbyLink({ surface: "event_page_stay", today: T }) === null, "no point and no place: no box");
ok(stayNearbyLink({ lat: 27.3, lng: -82.5, address: "x" }) === null, "no surface: no box");
L = stayNearbyLink({ lat: 27.3, lng: -82.5, address: "Downtown Sarasota, FL", approximate: true, surface: "florida_event_stay", today: T });
const la = L && new URL(L.partnerHref, "https://x.test");
ok(la && !la.searchParams.has("lat") && la.searchParams.get("address") === "Downtown Sarasota, FL", "an approximate point searches the written place");

/* 3. Stay22 destination */
ok(stay22CampaignValue("a6f1-22b3-44") === "a6f1_22b3_44", "campaign dashes become underscores");
ok(stay22CampaignValue("bad tag!") === null, "an unsafe campaign is dropped");
let u = new URL(stay22NearbyStayUrl({ lat: 27.3364, lng: -82.5307, checkin: "2026-12-13", checkout: "2026-12-14" }, ["event_page_stay", "0f1e2d3c-aaaa-bbbb-cccc-1234567890ab"]));
ok(u.origin === "https://www.stay22.com" && u.pathname === "/allez/booking", `Booking.com area endpoint (never Stay22 roam, which can pick Expedia and its human check) on the fixed host (got ${u.origin}${u.pathname})`);
ok(u.searchParams.get("aid") === "wayfindllc", "our Stay22 aid");
ok(u.searchParams.get("lat") === "27.33640" && u.searchParams.get("lng") === "-82.53070", "point");
ok(u.searchParams.get("checkin") === "2026-12-13" && u.searchParams.get("checkout") === "2026-12-14" && u.searchParams.get("adults") === "2", "dates and guests");
const camps = u.searchParams.getAll("campaign");
ok(camps.length === 2 && camps[0] === "event_page_stay" && camps[1] === "0f1e2d3c_aaaa_bbbb_cccc_1234567890ab" && camps.every((c) => !c.includes("-")), `two dash-free campaigns (got ${camps.join(",")})`);
u = new URL(stay22NearbyStayUrl({ address: "Downtown Sarasota, FL", checkin: "2026-12-13", checkout: "2027-02-13" }, ["x_surface"]));
ok(u.searchParams.get("address") === "Downtown Sarasota, FL" && !u.searchParams.has("checkin"), "an over-long stay is dropped, the place kept");
ok(normalizedStayArea({ lat: 0, lng: 0 }) === null, "0,0 is not a place");
ok(normalizedStayArea({ checkin: "2026-02-30", checkout: "2026-03-01", address: "Tampa, FL" }).dates === null, "an impossible date is dropped");
ok(stay22NearbyStayUrl({}, ["event_page_stay"]) === null, "no place, no link");
{
  const { stay22HotelRedirectUrl } = await import(REPO + "lib/hotelRedirect.js");
  const hv = new URL(stay22HotelRedirectUrl({ name: "Hotel X", address: "Tampa, FL" }, "0f1e2d3c-aaaa-bbbb-cccc-1234567890ab"));
  ok(hv.searchParams.get("campaign") === "0f1e2d3c_aaaa_bbbb_cccc_1234567890ab", "verified-hotel links also send a dash-free click id campaign");
}
ok(stay22NearbyStayUrl({ address: "Tampa, FL" }, []) === null, "no campaign, no link");

/* 4. the real route */
const route = await import(REPO + "app/api/hotels/go/route.js");
const tapHeaders = {
  "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  "sec-fetch-site": "same-origin", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document", "sec-fetch-user": "?1",
  referer: "https://www.gowayfind.com/florida-events/test", cookie: "wf_device=abc",
};
let res = await route.GET(new Request("https://www.gowayfind.com" + stayNearbyLink({ lat: 27.3364, lng: -82.5307, address: "Van Wezel, Sarasota, FL", start: "2026-12-13", today: T, surface: "event_page_stay", content: "evt123" }).partnerHref + "&click_id=0f1e2d3c-aaaa-bbbb-cccc-1234567890ab", { headers: tapHeaders }));
let loc = res.headers.get("location") || "";
ok(res.status === 302 && loc.startsWith("https://www.stay22.com/allez/booking?"), `area tap reaches the Stay22 Booking.com area search (got ${res.status} ${loc})`);
const lr = loc ? new URL(loc) : null;
ok(lr && lr.searchParams.get("checkin") === "2026-12-13" && lr.searchParams.getAll("campaign").includes("event_page_stay") && lr.searchParams.getAll("campaign").includes("0f1e2d3c_aaaa_bbbb_cccc_1234567890ab"), "route forwards dates, surface and click id");
res = await route.GET(new Request("https://www.gowayfind.com/api/hotels/go?mode=area&surface=event_page_stay", { headers: tapHeaders }));
loc = res.headers.get("location") || "";
ok(res.status === 302 && !/stay22\.com/.test(loc) && /\/\?go=hotels$/.test(loc), `area with no place falls back to our site (got ${loc})`);
res = await route.GET(new Request("https://www.gowayfind.com/api/hotels/go?name=Fake%20Inn&address=1%20Main%20St%2C%20Tampa%2C%20FL&content=not-verified-hotel", { headers: tapHeaders }));
loc = res.headers.get("location") || "";
ok(res.status === 302 && !/stay22\.com/.test(loc), `negative control: unverified named hotel still refused (got ${loc})`);

/* 5. every event template draws the box */
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1").replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "");
function pages(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = dir + "/" + e.name;
    if (e.isDirectory()) pages(full, out);
    else if (e.name === "page.js") out.push(full);
  }
  return out;
}
const eventTemplates = pages(REPO + "app")
  .filter((p) => /\/app\/(?:events|florida-events)\//.test(p))
  .filter((p) => /<EventWhere[\s/>]/.test(strip(readFileSync(p, "utf8"))));
ok(eventTemplates.length >= 2, `PROBE: expected both event templates to render <EventWhere>, found ${eventTemplates.length}`);
for (const p of eventTemplates) {
  const src = strip(readFileSync(p, "utf8"));
  const els = src.match(/<EventWhere[\s\S]*?\/>/g) || [];
  ok(els.length > 0 && els.every((el) => /\bstay=\{/.test(el)), `${p.slice(REPO.length)}: every <EventWhere> passes stay= (the Stay nearby box)`);
}
const where = strip(readFileSync(REPO + "app/components/EventWhere.js", "utf8"));
ok(/<StayNearbyBox[\s/>]/.test(where), "EventWhere renders <StayNearbyBox>");
ok(/\bstayNearbyLink\(/.test(where), "EventWhere builds the box link with stayNearbyLink()");
const box = strip(readFileSync(REPO + "app/components/StayNearbyBox.js", "utf8"));
ok(!/noreferrer/.test(box), "the box link keeps its same-origin Referer (the redirect gate's click proof)");
ok(/We may earn a commission/.test(box), "the box carries its partner disclosure");

/* 6. Vrbo homes beside the hotels (owner 2026-12-16) */
{
  const { nearestVrboMarket } = await import(REPO + "lib/vrboMarkets.js");
  const { vacationHomesLink, homesSurfaceFor, stayOptions } = await import(REPO + "lib/stayNearby.js");
  const { cityStayPicks, STAY_CITY_BASES } = await import(REPO + "lib/stayCities.js");
  ok(["vrbo-orlando", "vrbo-kissimmee"].includes(nearestVrboMarket(28.4177, -81.5812)?.offerId), "a Disney-area point maps to an Orlando-area market");
  ok(nearestVrboMarket(27.7676, -82.6403)?.offerId === "vrbo-st-petersburg", "St. Pete uses its own market, not Tampa");
  ok(nearestVrboMarket(27.9659, -82.8001)?.offerId === "vrbo-clearwater-beach", "Clearwater uses the Clearwater Beach market");
  ok(nearestVrboMarket(26.1224, -80.1373)?.offerId === "vrbo-fort-lauderdale", "Fort Lauderdale uses its own market");
  ok(nearestVrboMarket(26.142, -81.7948)?.offerId === "vrbo-naples" && nearestVrboMarket(26.6406, -81.8723)?.offerId === "vrbo-fort-myers" && nearestVrboMarket(30.3935, -86.4958)?.offerId === "vrbo-destin", "Naples, Fort Myers and Destin have markets");
  ok(nearestVrboMarket(27.5309, -82.734)?.offerId === "vrbo-anna-maria-island", "a point on Anna Maria Island uses the island market");
  ok(nearestVrboMarket(27.2678, -82.5459)?.offerId === "vrbo-siesta-key", "a point on Siesta Key uses the Siesta Key market");
  ok(nearestVrboMarket(27.4989, -82.5748)?.offerId === "vrbo-bradenton", "Bradenton uses its own market, never an island one");
  ok(nearestVrboMarket(27.4438, -82.3929)?.offerId === "vrbo-sarasota", "Lakewood Ranch keeps Sarasota");
  ok(nearestVrboMarket(28.0395, -81.9498)?.offerId === "vrbo-lakeland", "Lakeland has its own market (2026-12-22)");
  ok(nearestVrboMarket(30.3322, -81.6557)?.offerId === "vrbo-jacksonville-beach", "Jacksonville uses Jacksonville Beach");
  ok(nearestVrboMarket(26.5629, -81.9495)?.offerId === "vrbo-cape-coral", "Cape Coral has its own market (2026-12-22)");
  ok(nearestVrboMarket(26.9762, -82.0906)?.offerId === "vrbo-charlotte-county", "Port Charlotte uses the Charlotte County market, not Fort Myers");
  ok(nearestVrboMarket(27.7676, -82.6403)?.offerId === "vrbo-st-petersburg", "downtown St. Pete keeps St. Petersburg, not St. Pete Beach");
  ok(nearestVrboMarket(30.4383, -84.2807)?.offerId === "vrbo-tallahassee" && nearestVrboMarket(29.6516, -82.3248)?.offerId === "vrbo-gainesville" && nearestVrboMarket(29.1872, -82.1401)?.offerId === "vrbo-ocala", "Tallahassee, Gainesville and Ocala have markets");
  ok(nearestVrboMarket(25.0343, -80.4900) === null, "Key Largo: no market close enough, no Vrbo button");
  {
    const { VRBO_MARKET_LIST, vrboMarketOfferId } = await import(REPO + "lib/vrboMarkets.js");
    const { cjPartnerOfferById } = await import(REPO + "lib/cjPartners.js");
    ok(VRBO_MARKET_LIST.length >= 43, `every verified market is listed (${VRBO_MARKET_LIST.length})`);
    for (const m of VRBO_MARKET_LIST) {
      const row = cjPartnerOfferById(m.offerId, "vrbo");
      const u = row && new URL(row.destination);
      ok(u && u.hostname === "www.vrbo.com" && /^\/vacation-rentals\/(?:[a-z-]+\/)?usa\/florida\//.test(u.pathname) && !u.search && /^\d{4}-\d{2}-\d{2}$/.test(row.verifiedOn || ""), `${m.offerId}: a dated Florida Vrbo page on the server (got ${row && row.destination})`);
      ok(vrboMarketOfferId(m.label + ", FL") === m.offerId, `${m.label}: the written city finds the same market`);
    }
  }
  ok(nearestVrboMarket(0, 0) === null && nearestVrboMarket(NaN, 1) === null, "no point, no market");
  const h = vacationHomesLink({ lat: 28.5384, lng: -81.3789, surface: "florida_event_homes", content: "evt-1" });
  const hu = h && new URL(h.href, "https://www.gowayfind.com");
  ok(hu && hu.pathname === "/api/commerce/go" && hu.searchParams.get("provider") === "vrbo" && hu.searchParams.get("offer") === "vrbo-orlando" && hu.searchParams.get("surface") === "florida_event_homes" && hu.searchParams.get("content") === "evt-1", `homes link goes through our commerce route with surface and event id (got ${h && h.href})`);
  ok(h && h.market === "Orlando", "the homes link names its market");
  ok(!/vrbo\.com|dpbolvw/.test(h.href), "no partner URL in the page HTML");
  ok(vacationHomesLink({ city: "Tampa", surface: "x_homes" })?.market === "Tampa", "no point: the written city still finds its market");
  ok(vacationHomesLink({ lat: 28.4177, lng: -81.5812, approximate: true, surface: "x_homes" }) === null, "an approximate point never guesses a market");
  ok(vacationHomesLink({ lat: 28.4, lng: -81.5 }) === null, "no surface, no link");
  ok(homesSurfaceFor("florida_event_stay") === "florida_event_homes" && homesSurfaceFor("event_page_stay_top") === "event_page_stay_top_homes", "homes surfaces are derived and dash-free");
  const o = stayOptions({ lat: 27.9506, lng: -82.4572, address: "Tampa, FL", surface: "city_page_stay", homesSurface: "city_page_homes" });
  ok(o && o.hotels.href.startsWith("/hotels-nearby?") && o.hotels.partnerHref.startsWith("/api/hotels/go?") && o.homes && o.homes.href.startsWith("/api/commerce/go?"), "stayOptions gives both links");
  ok(stayOptions({ surface: "city_page_stay" }) === null, "stayOptions: no place, no options");
  const picks = cityStayPicks({ surface: "nye_hub_stay", start: "2026-12-31", today: "2026-12-16" });
  ok(picks.length === STAY_CITY_BASES.length && picks.length >= 4, "every trip base gets options");
  ok(picks.every((p) => new URL(p.hotels.href, "https://x.test").searchParams.get("checkin") === "2026-12-31"), "New Year's picks prefill Dec 31");
  ok(picks.filter((p) => p.homes).length >= 4, "most trip bases also offer Vrbo homes");
  const { nyeHotelLinks } = await import(REPO + "lib/newYearsEveBooking.js");
  const nye = nyeHotelLinks(["tampa-bay", "orlando", "panhandle"], { today: "2026-12-16", year: 2026 });
  ok(nye.find((h) => h.id === "tampa-bay")?.homes?.market === "Tampa" && nye.find((h) => h.id === "orlando")?.homes?.href.startsWith("/api/commerce/go?provider=vrbo"), "New Year's areas a Vrbo market covers offer homes");
  ok(nye.find((h) => h.id === "panhandle")?.homes?.market === "Panama City Beach", "the Panhandle area offers Panama City Beach homes");
  const nyeNc = nyeHotelLinks(["north-central"], { today: "2026-12-16", year: 2026 });
  ok(nyeNc.find((h) => h.id === "north-central") && !nyeNc.find((h) => h.id === "north-central").homes, "an area with no verified market offers hotels only");
  ok(nye.find((h) => h.id === "orlando")?.homes?.href.includes("checkin=2026-12-31&checkout=2027-01-01"), "New Year's Vrbo homes carry the Dec 31 night too");
  // 2026-12-22 (owner picked "Check the sales"): a Vrbo market page asks for
  // dates before it shows a price. A tap that knows the night opens Vrbo's own
  // search for that market and night; anything doubtful opens the market page.
  {
    const { vrboDatedSearchUrl } = await import(REPO + "lib/cjPartners.js");
    const { VRBO_MARKET_LIST: VRBO_LIST_FOR_DATES } = await import(REPO + "lib/vrboMarkets.js");
    const { resolveOffer } = await import(REPO + "lib/commerceProviders.js");
    const { homesHrefWithDates } = await import(REPO + "lib/stayNearby.js");
    const night = { checkin: "2027-01-08", checkout: "2027-01-09" };
    const su = new URL(vrboDatedSearchUrl("vrbo-pensacola-beach", night, "2026-12-22") || "https://x.invalid");
    ok(su.hostname === "www.vrbo.com" && su.pathname === "/search" && su.searchParams.get("destination") === "Pensacola Beach, Florida, United States of America" && su.searchParams.get("startDate") === "2027-01-08" && su.searchParams.get("endDate") === "2027-01-09" && su.searchParams.get("adults") === "2", `a dated Vrbo tap opens the market's search for that night (got ${su})`);
    ok(vrboDatedSearchUrl("vrbo-orlando", { checkin: "2026-12-21", checkout: "2026-12-22" }, "2026-12-22") === null, "a past night from a cached page never reaches Vrbo");
    ok(vrboDatedSearchUrl("vrbo-orlando", { checkin: "2027-02-30", checkout: "2027-03-01" }, "2026-12-22") === null, "a date that is not on the calendar is refused");
    ok(vrboDatedSearchUrl("vrbo-orlando", { checkin: "2027-01-09", checkout: "2027-01-08" }, "2026-12-22") === null && vrboDatedSearchUrl("vrbo-orlando", { checkin: "2027-01-01", checkout: "2027-02-01" }, "2026-12-22") === null, "checkout must follow checkin, at most 14 nights");
    ok(vrboDatedSearchUrl("vrbo-orlando", { checkin: "2029-01-01", checkout: "2029-01-02" }, "2026-12-22") === null, "a night more than 500 days out is refused");
    ok(vrboDatedSearchUrl("not-a-market", night, "2026-12-22") === null && vrboDatedSearchUrl("vrbo-orlando", null, "2026-12-22") === null, "no verified market or no night, no search");
    for (const m of VRBO_LIST_FOR_DATES) {
      const u = new URL(vrboDatedSearchUrl(m.offerId, night, "2026-12-22"));
      ok(u.searchParams.get("destination") === `${m.label}, Florida, United States of America`, `${m.offerId}: the search names only its own verified market`);
    }
    const dated = await resolveOffer("vrbo", "vrbo-tampa", { subId: "florida_event_homes", stay: night, today: "2026-12-22" });
    const du = dated.dest && new URL(dated.dest);
    const inner = du && new URL(du.searchParams.get("url"));
    ok(du && du.hostname === "www.dpbolvw.net" && inner.pathname === "/search" && inner.searchParams.get("destination") === "Tampa, Florida, United States of America" && du.searchParams.get("sid") === "florida_event_homes", `the dated tap stays inside CJ tracking with its sub-id (got ${dated.dest})`);
    const undated = await resolveOffer("vrbo", "vrbo-tampa", { subId: "x_homes", today: "2026-12-22" });
    ok(new URL(new URL(undated.dest).searchParams.get("url")).pathname.startsWith("/vacation-rentals/"), "without a night the tap opens the verified market page");
    const stale = await resolveOffer("vrbo", "vrbo-tampa", { subId: "x_homes", stay: { checkin: "2026-12-01", checkout: "2026-12-02" }, today: "2026-12-22" });
    ok(new URL(new URL(stale.dest).searchParams.get("url")).pathname.startsWith("/vacation-rentals/"), "a past night falls back to the market page, never an error");
    const ev = vacationHomesLink({ lat: 28.5384, lng: -81.3789, surface: "florida_event_homes", dates: night });
    ok(ev && ev.href.includes("checkin=2027-01-08&checkout=2027-01-09"), "the event page's homes link carries the night");
    const evOpts = stayOptions({ lat: 28.5384, lng: -81.3789, address: "Orlando, FL", start: "2027-01-08", today: "2026-12-22", surface: "florida_event_stay", homesSurface: "florida_event_homes" });
    ok(evOpts && evOpts.homes && new URL(evOpts.homes.href, "https://x.test").searchParams.get("checkin") === new URL(evOpts.hotels.href, "https://x.test").searchParams.get("checkin"), "hotels and homes share one night");
    ok(homesHrefWithDates(ev.href, { checkin: "2027-01-10", checkout: "2027-01-11" }).includes("checkin=2027-01-10&checkout=2027-01-11"), "a picked night moves the homes link too");
    ok(homesHrefWithDates("/api/hotels/go?mode=area", night) === "/api/hotels/go?mode=area", "only a Vrbo commerce link is rewritten");
    const route = readFileSync(REPO + "app/api/commerce/go/route.js", "utf8");
    ok(/provider === "vrbo" && sp\.get\("checkin"\)/.test(route) && /stay \? \{ stay \}/.test(route), "the commerce route hands the night to the Vrbo resolver only");
  }
}
/* 7. the stay options are on every page type that plans a trip */
{
  const { STAY_NEARBY_CSS } = await import(REPO + "lib/stayNearbyCss.js");
  const ext = readFileSync(REPO + "app/components/stayNearby.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").trim();
  ok(ext === STAY_NEARBY_CSS.trim(), "the external stay CSS matches the inline copy");
  ok(/cssLoaded/.test(strip(readFileSync(REPO + "lib/landingPage.js", "utf8"))) && /stayNearby\.css/.test(readFileSync(REPO + "lib/landingPage.js", "utf8")), "city pages load the external CSS and skip the inline copy");
  const box2 = strip(readFileSync(REPO + "app/components/StayNearbyBox.js", "utf8"));
  ok(/data-wf-stay-option="vacation_homes"/.test(box2) && /provider: "vrbo"|"vrbo"/.test(box2), "the box draws the Vrbo option and tracks it as vrbo");
  ok(/\bvacationHomesLink\(/.test(where) && /\bhomes(?:=\{|: )homesLink\b/.test(where), "EventWhere passes Vrbo homes to the box");
  const wants = [
    ["app/florida-events/[slug]/page.js", /<StayNearbyStrip[\s/>]/],
    ["app/events/[city]/[slug]/page.js", /<StayNearbyStrip[\s/>]/],
    ["app/christmas-in-florida/page.js", /<StayCityPicks[\s/>]/],
    ["app/new-years-in-florida/page.js", /<NewYearsBookNight[\s/>]/],
    ["app/components/NewYearsBookNight.js", /data-nye-vrbo=/],
    ["lib/landingPage.js", /<StayNearbyBox[\s/>]/],
  ];
  for (const [f, rx] of wants) ok(rx.test(strip(readFileSync(REPO + f, "utf8"))), `${f} renders its stay options`);
  for (const f of ["app/components/StayNearbyStrip.js", "app/components/StayCityPicks.js"]) {
    const src = strip(readFileSync(REPO + f, "utf8"));
    ok(/We may earn a commission/.test(src) || f.endsWith("Strip.js"), `${f} carries its partner disclosure`);
    ok(!/position:\s*(?:fixed|sticky)/.test(src), `${f} is never sticky or fixed`);
    ok(!/noreferrer/.test(src), `${f} keeps its same-origin Referer`);
    ok(!/https?:\/\/(?:www\.)?(?:stay22|vrbo|booking|expedia)\./.test(src), `${f} builds no partner URL in the browser`);
  }
}

// 8. More places (owner 2026-12-22: "Can we do that in more places?"):
// Florida place pages, every Christmas topic page, and Vrbo beside the hotel
// link on guides.
{
  const { placeStayOptions, PLACE_STAY_SURFACE, PLACE_STAY_HOMES_SURFACE } = await import(REPO + "lib/placeStay.js");
  ok(PLACE_STAY_SURFACE === "place_page_stay" && PLACE_STAY_HOMES_SURFACE === "place_page_homes", "place stay surfaces are place_page_stay and place_page_homes");
  const park = { name: "Lummus Park", lat: 25.7822, lng: -80.1303, address: "1130 Ocean Dr, Miami Beach, FL 33139", types: ["park", "tourist_attraction"], primaryType: "park" };
  const o = placeStayOptions(park, { id: "lummus-park-miami-beach", city: "Miami Beach" });
  const oq = o && new URLSearchParams(o.hotels.partnerHref.split("?")[1]);
  ok(o && o.hotels.partnerHref.startsWith("/api/hotels/go?") && oq.get("mode") === "area" && oq.get("surface") === "place_page_stay" && oq.get("lat") === "25.78220" && oq.get("content") === "lummus-park-miami-beach", "a Florida park gets a hotel area link at its own point");
  ok(o && o.homes && o.homes.href.startsWith("/api/commerce/go?provider=vrbo&") && /surface=place_page_homes/.test(o.homes.href), "a Florida park near a Vrbo market gets Vrbo homes");
  ok(placeStayOptions({ ...park, name: "Rreal Tacos", types: ["restaurant", "food"], primaryType: "mexican_restaurant" }) === null, "no stay box on a restaurant page");
  ok(placeStayOptions({ ...park, name: "Hilton Tampa Downtown", types: ["lodging", "hotel"], primaryType: "hotel" }) === null, "no stay box on a hotel's own page");
  ok(placeStayOptions({ ...park, businessStatus: "CLOSED_TEMPORARILY" }) === null, "no stay box on a closed place");
  ok(placeStayOptions({ ...park, address: "1 Main St, Atlanta, GA 30303" }) === null, "no stay box outside Florida");
  ok(placeStayOptions({ ...park, lat: null }) === null, "no stay box without a map point");
  const noAddr = placeStayOptions({ ...park, address: undefined }, { id: "lummus-park-miami-beach" });
  ok(noAddr && /lat=25\.7822/.test(noAddr.hotels.href) && /near=Lummus\+Park/.test(noAddr.hotels.href), "a Florida place with no street address still gets the box by its point");
  ok(placeStayOptions({ ...park, address: undefined, lat: 33.749, lng: -84.388 }) === null, "a point outside Florida with no address gets no box");
  const pp = strip(readFileSync(REPO + "lib/placePage.js", "utf8"));
  ok(/placeStayOptions\(p,/.test(pp) && /<StayNearbyBox[\s\S]{0,200}surface=\{PLACE_STAY_SURFACE\}[\s\S]{0,160}homes=\{stay\.homes\}/.test(pp), "place pages render the stay box with hotels and homes");

  const { CHRISTMAS_REGION_STAY_BASES, christmasTopicStayBases, STAY_CITY_BASES } = await import(REPO + "lib/stayCities.js");
  const { CHRISTMAS_TOPIC_PAGES } = await import(REPO + "lib/christmasTopicPages.js");
  const regionSlugs = Object.values(CHRISTMAS_TOPIC_PAGES).filter((t) => t.kind === "region").map((t) => t.slug);
  ok(regionSlugs.length >= 10 && regionSlugs.every((s) => (CHRISTMAS_REGION_STAY_BASES[s] || []).length >= 2), "every Christmas region page has its own trip bases");
  ok(christmasTopicStayBases("parades") === STAY_CITY_BASES, "a statewide Christmas topic keeps the statewide trip bases");
  const tp = strip(readFileSync(REPO + "app/christmas-in-florida/[topic]/page.js", "utf8"));
  ok(/<StayCityPicks[\s/>]/.test(tp) && /christmasTopicStayBases\(topic\.slug\)/.test(tp), "Christmas topic pages render trip base picks");

  const { guideStayAreaLink, guideStayRailOptions, GUIDE_STAY_HOMES_SURFACE } = await import(REPO + "lib/guideStays.js");
  ok(GUIDE_STAY_HOMES_SURFACE === "guide_stay_nearby_homes", "guide homes surface is guide_stay_nearby_homes");
  const mk = guideStayAreaLink("best-hotels-near-magic-kingdom", { region: "Orlando" });
  ok(mk && mk.homes && /offer=vrbo-orlando/.test(mk.homes.href) && /content=best-hotels-near-magic-kingdom/.test(mk.homes.href), "a guide anchored in Orlando offers Orlando Vrbo homes");
  const rail = guideStayRailOptions("things-to-do-sarasota");
  ok(rail && /offer=vrbo-sarasota/.test(rail.homes.href) && rail.hotels.href.startsWith("/hotels-nearby?"), "the Sarasota verified-hotel guide rail gets a Vrbo homes link");
  ok(guideStayRailOptions("not-a-guide") === null, "no rail options for an unknown guide");
  const gs = strip(readFileSync(REPO + "app/components/GuideStays.js", "utf8"));
  ok(/homes=\{area\.homes\}/.test(gs) && /<StayNearbyStrip[\s\S]{0,120}homesHref=\{more\.homes\.href\}/.test(gs), "guide stays pass Vrbo homes to the box and the rail strip");
}

// 9. Trip base cards lead with a photo of their own city (owner 2026-12-24 on
// the Valentine's box: "this looks weird"), else the designed tile, never a
// stand in; phones get one swipe row; Valentine's has its own lines and night.
{
  const { stayCityPhoto, STAY_CITY_PHOTO_KEYS } = await import(REPO + "lib/stayCityPhotos.js");
  const { EDITORIAL_CONTEXT_PHOTOS } = await import(REPO + "lib/editorialContextPhotos.js");
  const { cityStayPicks, VALENTINES_STAY_WHY, STAY_CITY_BASES } = await import(REPO + "lib/stayCities.js");
  const { existsSync } = await import("node:fs");
  for (const [id, [key, place]] of Object.entries(STAY_CITY_PHOTO_KEYS)) {
    const src = EDITORIAL_CONTEXT_PHOTOS.find((x) => x.key === key);
    const ph = stayCityPhoto(id);
    ok(src && src.locationRestriction === place && src.license && ph && ph.src === src.src && existsSync(REPO + "public" + ph.src), `${id}: a reviewed, licensed photo of ${place} itself that is on disk`);
    ok(ph && ph.credit && ph.credit.length <= 60, `${id}: carries a short credit`);
  }
  ok(stayCityPhoto("fort-lauderdale") === null && stayCityPhoto("not-a-base") === null, "a base with no photo of its own city gets none (the card draws its tile)");
  // 2026-12-25: the Miami card showed the Miami Beach photo, and CC credits
  // were plain text with no licence link or change note.
  const miami = stayCityPhoto("miami");
  ok(miami && !/miami beach|south beach/i.test(miami.alt) && /downtown miami|bayfront park/i.test(miami.alt), "Miami shows the city of Miami itself, never a Miami Beach photo");
  ok(STAY_CITY_PHOTO_KEYS.miami[0] !== STAY_CITY_PHOTO_KEYS["miami-beach"][0], "Miami and Miami Beach never share one photo");
  for (const id of Object.keys(STAY_CITY_PHOTO_KEYS)) {
    const ph = stayCityPhoto(id);
    if (!/^CC\b/.test(ph.license)) continue;
    ok(/^https:\/\//.test(ph.authorHref) && /^https:\/\/creativecommons\.org\/(licenses|publicdomain)\//.test(ph.licenseHref) && ph.adapted.length > 10, `${id}: a CC credit links its source and licence and carries the change note`);
  }
  ok(stayCityPhoto("tampa").license === "CC BY-SA 3.0" && stayCityPhoto("st-petersburg").license === "CC BY 4.0", "positive control: the Tampa and St. Pete credits are the CC ones checked above");
  const scpRaw = readFileSync(REPO + "app/components/StayCityPicks.js", "utf8");
  ok(/<PhotoCreditLink href=\{photo\.authorHref\}/.test(scpRaw) && /<PhotoCreditLink href=\{photo\.licenseHref\}/.test(scpRaw) && /photo\.adapted \? " · Adapted"/.test(scpRaw) && /title=\{photo\.adapted/.test(scpRaw), "the card links author and licence and says Adapted with the change note");
  const v = cityStayPicks({ surface: "valentines_stay", start: "2027-02-13", why: VALENTINES_STAY_WHY, today: "2026-12-24" });
  ok(v.length === STAY_CITY_BASES.length && v.every((p) => p.why === VALENTINES_STAY_WHY[p.id]), "Valentine's picks use the Valentine's lines");
  ok(v.filter((p) => p.photo).length >= 5, "most statewide bases show a real photo");
  ok(v.every((p) => new URL(p.hotels.href, "https://x.test").searchParams.get("checkin") === "2027-02-13"), "Valentine's picks fill in the Saturday night");
  ok(cityStayPicks({ surface: "christmas_hub_stay", today: "2026-12-24" })[0].why === STAY_CITY_BASES[0].why, "other pages keep their own lines");
  const vp = strip(readFileSync(REPO + "app/valentines-day-in-florida/page.js", "utf8"));
  ok(/why:\s*VALENTINES_STAY_WHY/.test(vp) && /start:\s*VALENTINES_STAY_NIGHT/.test(vp), "the Valentine's hub passes its lines and night");
  const scp = strip(readFileSync(REPO + "app/components/StayCityPicks.js", "utf8"));
  ok(/<GuidePhoto[\s\S]{0,120}src=\{p\.photo\.src\}/.test(scp) && /wf-staycities-cr/.test(scp) && /wf-staycities-tile/.test(scp), "the card draws the photo with its credit, else the tile");
  ok(/onClick=\{tap\("stay22"/.test(scp) && /onClick=\{tap\("vrbo"/.test(scp), "both buttons keep their tap tracking");
  const { STAY_NEARBY_CSS } = await import(REPO + "lib/stayNearbyCss.js");
  ok(/\.wf-staycities-grid\{[^}]*grid-auto-flow:column[^}]*overflow-x:auto[^}]*scroll-snap-type:x mandatory/.test(STAY_NEARBY_CSS), "phones swipe one row of base cards");
  ok(/\.wf-staycities-cr\{[^}]*position:absolute[^}]*right:0[^}]*bottom:0/.test(STAY_NEARBY_CSS), "the credit sits at the bottom of the photo");
  ok(/\.wf-hp\[data-holiday-theme\] \.wf-staycities\{/.test(STAY_NEARBY_CSS), "the holiday theme colors the box");
}

globalThis.fetch = realFetch;
if (fail.length) {
  console.error(`test-stay-nearby-box: ${fail.length} FAILED, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-stay-nearby-box: ${pass} passed (${eventTemplates.length} event templates checked)`);
