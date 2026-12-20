// Search titles fit a phone (2026-12-04 sitemap crawl: 791 event pages and the
// seasonal hubs ran past 70 characters, so Google cut the date and city off).
// lib/seoTitleFit.js picks the richest whole candidate inside about 60
// characters and adds " | Wayfind"; a long name drops the brand, never a
// word. Event titles drop "Tickets & Times" first, then the city, the time and
// the dates; "Free" and "Sold Out" always stay. Chain stores with no city get
// their own street. Long meta descriptions are trimmed to 160.
import { readFileSync } from "node:fs";
import { fitSeoTitle, pickSeoTitle, SEO_TITLE_BUDGET } from "../lib/seoTitleFit.js";
import { eventDocumentTitle, eventSeoTitle, eventSeoTitleCandidates } from "../lib/eventSeoTitle.js";
import { placePageTitle, placeStreetName } from "../lib/placeCity.js";
import { NYE_REGIONS } from "../lib/newYearsEve.js";
import { SPRING_BREAK_REGIONS, springBreakSearchTitle } from "../lib/springBreak.js";
import { VALENTINES_REGIONS, valentinesSearchTitle } from "../lib/valentines.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got "${a}")`);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const DASH = /—|–| - /;

// 1. The fitter itself.
eq(fitSeoTitle(["Short title"]), "Short title | Wayfind", "a short title keeps the brand");
eq(fitSeoTitle(["x".repeat(61), "y".repeat(30)]), "y".repeat(30) + " | Wayfind", "the first candidate that fits wins");
eq(fitSeoTitle(["x".repeat(SEO_TITLE_BUDGET)]), "x".repeat(SEO_TITLE_BUDGET) + " | Wayfind", "exactly the budget still carries the brand");
eq(fitSeoTitle(["x".repeat(75), "z".repeat(66)]), "z".repeat(66), "nothing fits with the brand: the brand goes, the title is never cut");
eq(fitSeoTitle(["x".repeat(68), "z".repeat(64)]), "x".repeat(68), "without the brand, its room goes to the richest candidate that fits");
eq(fitSeoTitle(["", null, "Name"]), "Name | Wayfind", "empty candidates are skipped");
eq(pickSeoTitle(["a  b", "c"]), "a b", "whitespace is folded, nothing else changes");

// 2. Event pages: the crawl's own examples.
const dickens = { event_name: "A Dickens Christmas at the Appleton Museum", year: "2026", start_date: "2026-11-07", end_date: "2027-01-10", city: "Ocala" };
eq(eventSeoTitle(dickens), "A Dickens Christmas at the Appleton Museum 2026: Nov 7 to Jan 10 in Ocala, Times & Details", "the full title is unchanged (share cards)");
eq(eventDocumentTitle(dickens), "A Dickens Christmas at the Appleton Museum 2026 | Wayfind", "a long name keeps the name, year and brand");
const jolly = { event_name: "Disney Jollywood Nights", year: "2026", start_date: "2026-11-07", end_date: "2027-01-05", city: "Lake Buena Vista", price_min: 150 };
eq(eventDocumentTitle(jolly), "Disney Jollywood Nights 2026: Nov 7 to Jan 5 | Wayfind", "Tickets & Times and the city go first, the dates stay");
const kris = { event_name: "Kris Kringle Village", year: "2026", start_date: "2026-11-28", end_date: "2026-12-20", city: "Bonita Springs", is_free: true };
eq(eventDocumentTitle(kris), "Kris Kringle Village 2026: Nov 28 to Dec 20, Free | Wayfind", "the city goes before Free and the dates");
const parade = { event_name: "Ocala Christmas Parade", year: "2026", start_date: "2026-12-12", end_date: "2026-12-12", start_time: "17:30:00", city: "Ocala", is_free: true };
eq(eventDocumentTitle(parade), "Ocala Christmas Parade 2026: Dec 12, 5:30 PM, Free | Wayfind", "a title that fits is left whole");
const sold = { event_name: "Mickey's Very Merry Christmas Party", year: "2026", start_date: "2026-11-08", ticket_status: "sold_out" };
eq(eventDocumentTitle(sold), "Mickey's Very Merry Christmas Party 2026: Sold Out | Wayfind", "Sold Out always stays");
const longSold = { ...sold, event_name: "A Very Long Holiday Spectacular at the Grand Waterfront Amphitheater" };
ok(/: Sold Out$/.test(eventDocumentTitle(longSold)) && !/\| Wayfind/.test(eventDocumentTitle(longSold)), "a long sold out name drops the brand, never Sold Out");
const gables = { event_name: "Coral Gables Christmas Tree Lighting and Holiday Park", year: "2026", start_date: "2026-12-04", end_date: "2026-12-04", city: "Coral Gables", is_free: true };
eq(eventDocumentTitle(gables), "Coral Gables Christmas Tree Lighting and Holiday Park 2026: Free", "Free stays even when the brand has to go");
const watch = { event_name: "Some Watchlist Night", year: "2026", christmas_watchlist: true };
ok(!/\d{1,2}(?::\d{2})? ?[AP]M|Jan|Dec|Nov/.test(eventSeoTitleCandidates(watch).join(" ")), "a watchlist row never gains a date");
for (const e of [dickens, jolly, kris, parade, sold, gables, watch]) {
  const t = eventDocumentTitle(e);
  ok(t.startsWith(eventSeoTitle(e).split(":")[0]), `name and year lead: ${t}`);
  ok(t.length <= SEO_TITLE_BUDGET + 10 || !/\| Wayfind$/.test(t), `fits about 60 plus the brand: ${t}`);
  ok(!DASH.test(t), `no dashes: ${t}`);
}
const huge = { event_name: "Grand Illumination Festival of Lights and Winter Wonderland Celebration", year: "2026", start_date: "2026-12-01", city: "Tampa" };
eq(eventDocumentTitle(huge), "Grand Illumination Festival of Lights and Winter Wonderland Celebration 2026", "a name past the budget is never truncated");
const page = read("app/florida-events/[slug]/page.js");
ok(/title: documentTitle,/.test(page) && /eventDocumentTitle\(e\)/.test(page), "the event page <title> goes through eventDocumentTitle (static)");
ok(/title: publishedTitle, description/.test(page) && /twitter: \{ card: "summary_large_image", title: publishedTitle/.test(page), "share cards keep the full title (static)");
ok(/title: fitSeoTitle\(\[endedTitle, endedName\]\)/.test(page), "an ended event's <title> fits and keeps (Ended) (static)");

// 3. Seasonal hubs.
const nyePage = read("app/new-years-in-florida/page.js");
ok(/title: searchTitleFor\(year\),/.test(nyePage), "the New Year's hub <title> uses its short twin (static)");
const nyeRegionPage = read("app/new-years-in-florida/[region]/page.js");
ok(/title: searchTitle,/.test(nyeRegionPage) && /fitSeoTitle\(\[title, region\.shortTitle/.test(nyeRegionPage), "New Year's area pages fit the heading or its short twin (static)");
for (const r of NYE_REGIONS) {
  const t = fitSeoTitle([r.title, r.shortTitle], { budget: 50 });
  ok(t.length <= 60 && /\| Wayfind$/.test(t) && t.startsWith("New Year's Eve ") && t.includes("2026"), `New Year's ${r.id}: ${t}`);
  ok(!r.shortTitle || r.shortTitle.length <= 50, `New Year's ${r.id} short title fits`);
}
eq(fitSeoTitle([NYE_REGIONS.find((r) => r.id === "panhandle").title, NYE_REGIONS.find((r) => r.id === "panhandle").shortTitle], { budget: 50 }), "New Year's Eve in the Florida Panhandle 2026 | Wayfind", "the Panhandle title was 97 characters");
for (const r of SPRING_BREAK_REGIONS) ok(r.searchTitle.length <= 60 && r.searchTitle.startsWith(`Spring Break in ${r.label} 2027`), `spring break ${r.id}: ${r.searchTitle}`);
eq(springBreakSearchTitle("Florida"), "Spring Break in Florida 2027: Things to Do | Wayfind", "spring break hub title");
ok(/title: springBreakSearchTitle\("Florida"\),/.test(read("app/spring-break-in-florida/page.js")) && /title: region\.searchTitle,/.test(read("app/spring-break-in-florida/[region]/page.js")), "spring break pages use the fitted title (static)");
for (const r of VALENTINES_REGIONS) {
  ok(r.searchTitle.length <= 60 && r.searchTitle.startsWith(`Valentine's Day in ${r.label} 2027`), `Valentine's ${r.id}: ${r.searchTitle}`);
  ok(r.description.length <= 155 && r.description.includes("Feb 12 to 15") && r.description.includes(r.place), `Valentine's ${r.id} description fits 155 with the same facts (${r.description.length})`);
}
eq(valentinesSearchTitle("Florida"), "Valentine's Day in Florida 2027: Romantic Ideas | Wayfind", "Valentine's hub title");
ok(/title: valentinesSearchTitle\("Florida"\),/.test(read("app/valentines-day-in-florida/page.js")) && /title: region\.searchTitle,/.test(read("app/valentines-day-in-florida/[region]/page.js")), "Valentine's pages use the fitted title (static)");

// 4. Meta descriptions the crawl flagged: 120 to 160 characters, no dashes.
const descOf = (p, rx) => { const m = rx.exec(read(p)); return m ? m[1] : ""; };
const descs = {
  "/valentines-day-in-florida": descOf("app/valentines-day-in-florida/page.js", /const description = "([^"]+)";/),
  "/editorial-policy": descOf("app/editorial-policy/page.js", /description: "([^"]+)",/),
  "/how-wayfind-ranks": descOf("app/how-wayfind-ranks/page.js", /description: "([^"]+)",/),
  "/plan-my-day": descOf("app/plan-my-day/page.js", /const description = "([^"]+)";/),
  "/reports/florida-holiday-events-2026": descOf("app/reports/florida-holiday-events-2026/page.js", /const description = "([^"]+)";/),
  "/terms": descOf("app/terms/page.js", /description: "([^"]+)",/),
};
for (const [path, d] of Object.entries(descs)) ok(d.length >= 115 && d.length <= 160 && !DASH.test(d), `${path} description is 115 to 160 characters (${d.length})`);

// 5. Place pages: chains on the county fallback name their street.
eq(placeStreetName({ address: "101 N Cattlemen Rd" }), "Cattlemen Rd", "street from the record's address, house number and leading direction dropped");
eq(placeStreetName({ address: "5350 University Pkwy, Ste 4" }), "University Pkwy", "a suite is not the street");
eq(placeStreetName({ address: "Cattlemen Rd" }), null, "no house number, no street claim");
eq(placeStreetName({}), null, "no address, no street");
eq(placePageTitle({ name: "Target", address: "101 N Cattlemen Rd", county: "Sarasota" }), "Target on Cattlemen Rd, Sarasota County, FL | Wayfind", "a chain with no city names its street and county");
ok(placePageTitle({ name: "Target", address: "101 N Cattlemen Rd", county: "Sarasota" }) !== placePageTitle({ name: "Target", address: "4271 Tamiami Trl S", county: "Sarasota" }), "two Targets in one county get two titles");
eq(placePageTitle({ name: "Target", address: "8201 S Tamiami Trl, Sarasota, FL 34238" }), "Target in Sarasota | Wayfind", "a real city still wins; no street added");
eq(placePageTitle({ name: "The Grove at Wesley Chapel", inventoryCounty: "Pasco" }), "The Grove at Wesley Chapel in Pasco County, FL | Wayfind", "no street on the record: the county title stays");
eq(placePageTitle({ name: "La Quinta Inn & Suites by Wyndham Tampa Fairgrounds Casino Resort", locality: "East Lake-Orient Park" }), "La Quinta Inn & Suites by Wyndham Tampa Fairgrounds Casino Resort", "a long name drops the location and the brand, never a word");
eq(placePageTitle({ name: "Scream-A-Geddon Horror Park", postal_city: "Dade City" }), "Scream-A-Geddon Horror Park in Dade City | Wayfind", "a short title is unchanged");

// 2026-12-16 (owner, free Google clicks): a place page that shows opening hours
// says so in its title ("hobby lobby hours" sat at spot 3.9 with no click).
// Only when the caller says the page lists hours; never a claim it does not show.
eq(placePageTitle({ name: "Hobby Lobby", city: "Sarasota" }, { hours: true }), "Hobby Lobby in Sarasota: Hours & Directions | Wayfind", "hours shown: the title says Hours & Directions");
eq(placePageTitle({ name: "Hobby Lobby", city: "Sarasota" }), "Hobby Lobby in Sarasota | Wayfind", "no hours shown: the title is unchanged");
eq(placePageTitle({ name: "Hobby Lobby", city: "Sarasota" }, { hours: false }), "Hobby Lobby in Sarasota | Wayfind", "hours false: the title is unchanged");
eq(placePageTitle({ name: "Target", address: "101 N Cattlemen Rd", county: "Sarasota" }, { hours: true }), "Target on Cattlemen Rd, Sarasota County, FL: Hours | Wayfind", "a chain keeps its street and county before Hours");
eq(placePageTitle({ name: "Publix Super Market at Beachway Plaza", city: "Bradenton" }, { hours: true }), "Publix Super Market at Beachway Plaza in Bradenton: Hours | Wayfind", "a long name keeps its city and the short Hours");
eq(placePageTitle({ name: "La Quinta Inn & Suites by Wyndham Tampa Fairgrounds Casino Resort", locality: "East Lake-Orient Park" }, { hours: true }), "La Quinta Inn & Suites by Wyndham Tampa Fairgrounds Casino Resort", "a name too long for Hours still never cuts a word");

if (fail.length) { console.error("test-seo-title-fit: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-seo-title-fit: OK - ${pass} assertions (titles fit a phone, name first, Free and Sold Out kept, no word cut, street for chains)`);
