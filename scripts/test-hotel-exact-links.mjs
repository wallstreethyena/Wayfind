#!/usr/bin/env node
/**
 * test-hotel-exact-links — a hotel button opens Wayfind hotel cards, and each
 * card's button opens THAT hotel (owner, 2026-12-22: tapped "See hotels nearby"
 * on an event page and landed on Expedia's human check with no hotel chosen).
 *
 *   1. The link list: one unique hotel per row, clean slugs, and the small
 *      client key list says yes to exactly those hotels and no to others.
 *   2. The card link: an exact hotel with no street address still gets one.
 *   3. The real route: every kind of tap 302s to the listed hotel's own page
 *      with our partner id, dates and campaigns; a slug or link in the request
 *      changes nothing; an unlisted hotel never reaches the partner.
 *   4. Which page a hotel button opens: a real point, a known town, a named
 *      landmark, and never a guess outside Florida.
 *   5. Bookable hotels come first on event rails.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
globalThis.fetch = async () => new Response("{}", { status: 200 });
delete process.env.NEXT_PUBLIC_POSTHOG_KEY; delete process.env.POSTHOG_KEY;

const { HOTEL_BOOKING_LINKS: LINKS } = await import(REPO + "lib/hotelBookingLinksData.js");
const { hasExactHotelLink, HOTEL_LINK_KEY_COUNT } = await import(REPO + "lib/hotelBookingLinkKeys.js");
const { hotelGoUrl } = await import(REPO + "lib/affiliates.js");
const { hotelsPagePoint } = await import(REPO + "lib/hotelsNearPage.js");
const { stayNearbyLink } = await import(REPO + "lib/stayNearby.js");
const { bookableFirst, bookableHotelsNear } = await import(REPO + "lib/eventStays.js");

/* 1 */
ok(LINKS.length >= 400, `the list holds the hotels proven on 2026-12-22 (${LINKS.length})`);
ok(new Set(LINKS.map((r) => r.placeId)).size === LINKS.length, "one row per hotel");
ok(new Set(LINKS.map((r) => r.slug)).size === LINKS.length, "no two hotels share a booking page");
ok(LINKS.every((r) => /^[a-z0-9-]{2,160}$/.test(r.slug) && /^ChIJ/.test(r.placeId) && r.name && /^(?:name-and-town|name-local|name-unique-reviewed|reviewed-same-property)$/.test(r.basis)), "every row has a clean slug, a Google place id, a name and what proved it");
ok(HOTEL_LINK_KEY_COUNT === LINKS.length && LINKS.every((r) => hasExactHotelLink(r.placeId)), `the client keys match the list; if not, run node scripts/gen-hotel-link-keys.mjs (${HOTEL_LINK_KEY_COUNT} keys)`);
ok(!hasExactHotelLink("ChIJneverVerifiedPlaceId00000") && !hasExactHotelLink("") && !hasExactHotelLink(null), "control: an unlisted hotel has no key");
const affSrc = readFileSync(REPO + "lib/affiliates.js", "utf8") + readFileSync(REPO + "lib/hotelBookingVerification.js", "utf8");
ok(!/from\s+"[^"]*hotelBookingLinksData/.test(affSrc), "the full list never ships to the browser");

/* 2 */
const jw = LINKS.find((r) => r.slug === "jw-marriott-tampa-water-street");
ok(jw, "probe: JW Marriott Tampa Water Street is listed");
const card = { id: jw.placeId, name: jw.name, types: ["hotel", "lodging"], lat: 27.94, lng: -82.45 };
const night = { checkin: "2027-01-08", checkout: "2027-01-09" };
const href = hotelGoUrl(card, "", { surface: "event_stays", ...night });
ok(/^\/api\/hotels\/go\?/.test(href || "") && href.includes("content=" + jw.placeId) && href.includes("checkin=2027-01-08"), `an exact hotel without an address gets its button (${href})`);
ok(hotelGoUrl({ ...card, id: "wfh-some-card", googlePlaceId: jw.placeId }, "")?.includes("content=" + jw.placeId), "an owned hotel card books by its Google place id");
ok(hotelGoUrl({ ...card, id: "ChIJneverVerifiedPlaceId00000" }, "Tampa") === null, "control: an unlisted hotel gets no button");

/* 3 */
const route = await import(REPO + "app/api/hotels/go/route.js");
const headers = { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "sec-fetch-site": "same-origin", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document", "sec-fetch-user": "?1", referer: "https://www.gowayfind.com/hotels-nearby", cookie: "wf_device=abc" };
const go = async (h) => (await route.GET(new Request("https://www.gowayfind.com" + h, { headers }))).headers.get("location") || "";
let u = new URL(await go(href + "&click_id=0f1e2d3c-aaaa-bbbb-cccc-1234567890ab"));
ok(u.origin + u.pathname === "https://www.stay22.com/allez/booking" && u.searchParams.get("link") === "https://www.booking.com/hotel/us/jw-marriott-tampa-water-street.html", `the tap opens that hotel's own page (${u})`);
ok(u.searchParams.get("aid") === "wayfindllc" && u.searchParams.get("checkin") === night.checkin && u.searchParams.get("checkout") === night.checkout && u.searchParams.get("adults") === "2", "our partner id and the night ride along");
ok(u.searchParams.getAll("campaign").join() === "0f1e2d3c_aaaa_bbbb_cccc_1234567890ab,event_stays", `click id and surface are the campaigns (${u.searchParams.getAll("campaign")})`);
u = new URL(await go(href + "&slug=evil&link=https%3A%2F%2Fevil.example&name=Other"));
ok(u.searchParams.get("link") === "https://www.booking.com/hotel/us/jw-marriott-tampa-water-street.html" && u.hostname === "www.stay22.com", "nothing in the request can change the hotel");
ok(!/stay22|booking\.com/.test(await go("/api/hotels/go?name=X&address=1%20Main%20St&content=ChIJneverVerifiedPlaceId00000")), "control: an unlisted hotel never reaches the partner");

/* 4 */
ok(hotelsPagePoint({ lat: 27.95, lng: -82.46 }, "x")?.lat === 27.95, "a real point is used as is");
ok(hotelsPagePoint(null, "Magic Kingdom, Orlando, FL")?.label === "Magic Kingdom" && hotelsPagePoint(null, "The Fair, 1 Main St, Plant City, FL 33563")?.label === "Plant City", "a written place finds its landmark or town");
ok(hotelsPagePoint({ lat: 33.7, lng: -84.4 }, "Atlanta, GA") === null && hotelsPagePoint(null, "Venice, Italy") === null && hotelsPagePoint(null, "Nowhere Town, FL") === null, "outside Florida or an unknown town is never guessed");
ok(stayNearbyLink({ lat: 33.7, lng: -84.4, address: "Atlanta, GA", surface: "event_page_stay" }).href.startsWith("/api/hotels/go?mode=area"), "outside Florida the button keeps the partner area search");
ok(stayNearbyLink({ lat: 27.95, lng: -82.46, near: "A & B's Hall", address: "x", surface: "event_page_stay" }).href.includes("near=A+%26+B%27s+Hall"), "the venue name survives the link");

/* 5 */
const hotel = (id, dLat, rating = 80) => ({ id, name: "Hotel " + id, lat: 27.95 + dLat, lng: -82.46, types: ["hotel", "lodging"], primaryType: "hotel", wfScore: rating });
const listed = LINKS.slice(0, 4).map((r, i) => hotel(r.placeId, 0.01 * (i + 1)));
const other = Array.from({ length: 6 }, (_, i) => hotel("ChIJunlistedHotel00000" + i, 0.001 * (i + 1), 95));
const origin = { lat: 27.95, lng: -82.46 };
ok(bookableFirst([...other, ...listed], origin).every((p) => hasExactHotelLink(p.id)), "three or more bookable hotels fill the rail alone");
const mixed = bookableFirst([...other, listed[0]], origin);
ok(mixed.length === 6 && mixed.some((p) => p.id === listed[0].id), "with too few, bookable hotels are kept and the rest top up");
const res = await bookableHotelsNear(origin, { readOwned: async () => [], readInventory: async () => [...other, ...listed] });
ok(res.places.length === 4 && res.places.every((p) => hasExactHotelLink(p.id)), "the hotels page lists only hotels it can book");
ok((await bookableHotelsNear(origin, { readOwned: async () => { throw new Error("x"); }, readInventory: async () => { throw new Error("x"); } })).unavailable === true, "a failed read is not reported as no hotels");

const page = readFileSync(REPO + "app/hotels-nearby/page.js", "utf8");
ok(/robots:\s*\{\s*index:\s*false/.test(page) && /<HotelResults[\s/>]/.test(page), "the page is noindex and draws the cards");
ok(/Pick a Florida town to see hotels around it/.test(page) && /HOTEL_TOWN_STARTS/.test(page) && /\/hotels-nearby\?lat=/.test(page), "a visit with no map point offers town links that open hotel cards");
ok(!/—|–/.test(page.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")) && !/\bbest\b/i.test(page.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")), "the hotels page visitor copy has no dashes and does not say best");
ok(!/allez\/roam/.test(readFileSync(REPO + "lib/hotelRedirect.js", "utf8")), "no hotel link uses the endpoint that can pick Expedia");

if (fail.length) { console.error(`test-hotel-exact-links: ${fail.length} FAILED, ${pass} passed`); for (const f of fail) console.error("  ✗ " + f); process.exit(1); }
console.log(`test-hotel-exact-links: OK — ${pass} assertions; ${LINKS.length} hotels open their own booking page`);
