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
 *      /allez/roam, our aid, campaigns written with "_" only (Stay22 splits on
 *      "-"), bad or over-long stays dropped, nothing at all without a place.
 *   4. app/api/hotels/go area mode, the REAL handler: a same-origin tap 302s to
 *      Stay22 roam with lat/lng/dates/campaign, with no verified-hotel record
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
const lu = L && new URL(L.href, "https://www.gowayfind.com");
ok(lu && lu.pathname === "/api/hotels/go", `the box links through our own go route (got ${L && L.href})`);
ok(lu && lu.searchParams.get("mode") === "area" && lu.searchParams.get("surface") === "event_page_stay" && lu.searchParams.get("content") === "evt123", "area mode carries surface and event id");
ok(lu && lu.searchParams.get("lat") === "27.33640" && lu.searchParams.get("lng") === "-82.53070", "the event point rides along");
ok(lu && lu.searchParams.get("checkin") === "2026-12-13" && lu.searchParams.get("checkout") === "2026-12-14", "the event night rides along");
ok(!/stay22\.com/.test(L.href), "no partner URL in the page HTML (commercial links go through /api/*/go)");
ok(stayNearbyLink({ surface: "event_page_stay", today: T }) === null, "no point and no place: no box");
ok(stayNearbyLink({ lat: 27.3, lng: -82.5, address: "x" }) === null, "no surface: no box");
L = stayNearbyLink({ lat: 27.3, lng: -82.5, address: "Downtown Sarasota, FL", approximate: true, surface: "florida_event_stay", today: T });
const la = L && new URL(L.href, "https://x.test");
ok(la && !la.searchParams.has("lat") && la.searchParams.get("address") === "Downtown Sarasota, FL", "an approximate point searches the written place");

/* 3. Stay22 destination */
ok(stay22CampaignValue("a6f1-22b3-44") === "a6f1_22b3_44", "campaign dashes become underscores");
ok(stay22CampaignValue("bad tag!") === null, "an unsafe campaign is dropped");
let u = new URL(stay22NearbyStayUrl({ lat: 27.3364, lng: -82.5307, checkin: "2026-12-13", checkout: "2026-12-14" }, ["event_page_stay", "0f1e2d3c-aaaa-bbbb-cccc-1234567890ab"]));
ok(u.origin === "https://www.stay22.com" && u.pathname === "/allez/roam", `roam endpoint on the fixed host (got ${u.origin}${u.pathname})`);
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
let res = await route.GET(new Request("https://www.gowayfind.com" + stayNearbyLink({ lat: 27.3364, lng: -82.5307, address: "Van Wezel, Sarasota, FL", start: "2026-12-13", today: T, surface: "event_page_stay", content: "evt123" }).href + "&click_id=0f1e2d3c-aaaa-bbbb-cccc-1234567890ab", { headers: tapHeaders }));
let loc = res.headers.get("location") || "";
ok(res.status === 302 && loc.startsWith("https://www.stay22.com/allez/roam?"), `area tap reaches Stay22 roam (got ${res.status} ${loc})`);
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

globalThis.fetch = realFetch;
if (fail.length) {
  console.error(`test-stay-nearby-box: ${fail.length} FAILED, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-stay-nearby-box: ${pass} passed (${eventTemplates.length} event templates checked)`);
