// scripts/test-editorial-index.mjs — locks the Florida Experiences Editorial
// Index (owner spec Dec 10 2026; lib/editorialIndex.js,
// lib/editorialIndexRecheck.js, /why-locals-go).
//
// What it proves:
//   - one record per venue (no duplicate id, place ID or name + city);
//   - every record still reads "needs fact-check" (last_verified null);
//   - a closed, unchecked or hours-unknown venue never renders, and a card
//     never renders without a rights-cleared photo carrying its credit;
//   - a MICHELIN badge needs a confirmed tier AND the venue's MICHELIN page;
//   - held booking facts never reach a page, nor do phone numbers or emails;
//   - sponsored listings never count toward "Seen in" or a Top of Florida tier;
//   - public copy has no dashes; SEO titles follow the owner's format;
//   - the nightly re-check honors robots.txt, identifies as WayfindBot with no
//     personal contact, and only reports.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as E from "../lib/editorialIndex.js";
import * as R from "../lib/editorialIndexRecheck.js";

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; };
const root = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

const venues = E.allVenues();
ok(venues.length >= 300, "the index carries the full set of records");

// 1. one record per venue
const ids = new Set(); const pids = new Set(); const nameCity = new Set();
for (const r of venues) {
  ok(!ids.has(r.id), "duplicate id " + r.id); ids.add(r.id);
  if (r.place_id) { ok(!pids.has(r.place_id), "duplicate place_id " + r.place_id); pids.add(r.place_id); }
  const k = r.name.toLowerCase().replace(/[^a-z0-9]/g, "") + "|" + r.city.toLowerCase();
  ok(!nameCity.has(k), "duplicate name and city " + k); nameCity.add(k);
  ok(r.last_verified === null, "last_verified stays null until a human fact check: " + r.id);
  ok(E.needsFactCheck(r), "CMS flags needs fact-check: " + r.id);
  ok(r.name && r.city && r.region && E.CATEGORY_LABELS[r.category], "required fields present: " + r.id);
  ok(Array.isArray(r.sources) && r.sources.length > 0, "every record names a source: " + r.id);
}

// 2. gates
const closed = venues.filter((r) => r.verification && r.verification.open_status === "closed_permanently");
ok(closed.length >= 3, "known closures are recorded");
for (const r of closed) ok(!E.isListable(r) && !E.isCardPublishable(r), "a closed venue never renders: " + r.id);
for (const r of venues.filter((r) => !r.verification || r.verification.open_status !== "open")) ok(!E.isListable(r), "unchecked open status never renders: " + r.id);
for (const r of venues.filter((r) => r.verification && !r.verification.hours_shown)) ok(!E.isListable(r), "unconfirmed hours never render: " + r.id);
for (const r of venues.filter(E.isCardPublishable)) {
  ok(E.hasCreditedPhoto(r), "a card has a credited photo: " + r.id);
  ok(existsSync(new URL("public" + r.photo.src, root)), "photo file exists: " + r.photo.src);
  ok(/^https:\/\//.test(r.photo.credit_href) && r.photo.license, "photo carries credit link and licence: " + r.id);
}
const noPhoto = { ...E.venueById("columbia-restaurant-ybor"), photo: null };
ok(E.isListable(noPhoto) && !E.isCardPublishable(noPhoto), "no photo means no card");
const closedSynthetic = { ...E.venueById("columbia-restaurant-ybor"), verification: { ...E.venueById("columbia-restaurant-ybor").verification, open_status: "closed_permanently" } };
ok(!E.isCardPublishable(closedSynthetic), "closing a venue pulls its card");

// 3. MICHELIN badges
for (const r of venues) {
  const b = E.michelinBadge(r);
  if (r.michelin_status === "unconfirmed" || r.michelin_status === "n.a." || r.announced_tier) ok(!b || E.MICHELIN_LABELS[r.michelin_status], "unconfirmed tiers never badge: " + r.id);
  if (b) ok(/^https:\/\/guide\.michelin\.com\//.test(r.michelin_url), "badge needs the venue's MICHELIN page: " + r.id);
}
ok(!E.michelinBadge({ michelin_status: "one-star", michelin_url: null }), "a star with no MICHELIN page shows no badge");
ok(!E.michelinBadge({ michelin_status: "unconfirmed", michelin_url: "https://guide.michelin.com/x" }), "unconfirmed never badges");
for (const id of ["rocca-tampa", "koya-tampa", "kosen-tampa", "ebbe-tampa"]) ok(E.michelinBadge(E.venueById(id))?.tier === "one-star", "owner list: star confirmed for " + id);
ok(E.michelinBadge(E.venueById("rooster-and-the-till"))?.tier === "bib-gourmand", "owner list: Rooster and the Till Bib Gourmand confirmed");

// 4. holds and contact details
const base = E.venueById("rocca-tampa");
const heldWalk = { ...base, booking: { ...base.booking, walk_ins: "yes", hold: ["walk_ins"] } };
ok(!E.bookingView(heldWalk).lines.some((l) => /walk/i.test(l)) && !E.bookingView(heldWalk).walkInsOk, "held walk-in policy never shows");
const heldDays = { ...base, booking: { ...base.booking, closed_days: ["Mon"], hold: ["open_days"] } };
ok(!E.bookingView(heldDays).lines.some((l) => /^Closed/.test(l)) && E.bookingView(heldDays).closedDays === null, "held open days never show");
const heldHours = { ...base, booking: { ...base.booking, hold: ["hours"] } };
ok(!E.bookingView(heldHours).lines.some((l) => /^Hours/.test(l)) && !E.venueJsonLd(heldHours, "https://x").openingHours, "held hours never show, also not in JSON-LD");
for (const r of venues.filter(E.isListable)) {
  const bv = E.bookingView(r);
  if (!bv) continue;
  for (const l of bv.lines) ok(!/@|\(\d{3}\)|\d{3}[ .]\d{3}[ .]\d{4}/.test(l), "no phone or email on the page: " + r.id + ": " + l);
  ok(/^https:\/\//.test(bv.url), "Book goes to the venue's own https page: " + r.id);
}
const rooster = E.bookingView(E.venueById("rooster-and-the-till"));
ok(rooster.closedDays === null && !rooster.lines.some((l) => /^Closed/.test(l)), "Rooster and the Till open days stay held");
ok(!E.isListable(E.venueById("kosen-tampa")) || !E.bookingView(E.venueById("kosen-tampa")).lines.some((l) => /walk/i.test(l)), "Kōsen walk-ins stay held");

// 5. sponsored never counts
const spon = { sources: [{ family: "fhs", url: "https://a.example", name: "A", sponsored: true, rating: 4.9, reviews: 900 }, { family: "eater", url: "https://b.example", name: "B" }] };
ok(E.seenInCount(spon) === 1, "a sponsored listing is not counted in Seen in");
ok(E.topTier(spon).tier === 2, "a sponsored listing does not make a multi source tier");
ok(E.topTier({ sources: [{ family: "fhs", url: "https://a.example", name: "A", sponsored: true, rating: 4.9, reviews: 900 }] }) === null, "a sponsored rating alone earns no tier");

// 6. copy: no dashes, titles
const DASH = /[–—]| - /;
const published = venues.filter(E.isListable);
for (const r of published) {
  const c = E.cardModel(r);
  for (const t of [c.whyLocalsGo, c.tip, c.whyItsHere, ...c.recommend, ...(c.booking ? c.booking.lines : [])].filter(Boolean)) ok(!DASH.test(t), "no dashes in public copy: " + r.id + ": " + t);
}
for (const g of E.GUIDE_PAGES) {
  ok(!DASH.test(g.intro) && !DASH.test(E.guideTitle(g)), "no dashes in guide copy: " + g.slug);
  if (!g.titleOverride) ok(/^.+ in .+: Why Locals Go \(2026\)$/.test(E.guideTitle(g)), "SEO title format: " + E.guideTitle(g));
}
ok(E.seoTitle("Best Restaurants", "Tampa") === "Best Restaurants in Tampa: Why Locals Go (2026)", "owner title format");
// The top photo never repeats the first card's photo straight underneath it.
for (const g of E.publishedGuides()) {
  const cards = E.guideVenues(g).map(E.cardModel);
  const showsPhotos = g.kind !== "michelin";
  const hero = E.heroCard(cards, { cardsShowPhotos: showsPhotos });
  const first = cards.find((c) => c.photo);
  if (showsPhotos && hero) ok(hero.photo.src !== first.photo.src, "top photo is not the first card's photo: " + g.slug);
  if (!showsPhotos && first) ok(hero && hero.photo.src === first.photo.src, "listing page keeps its top photo: " + g.slug);
}
{
  const hub = E.hubCards().map(E.cardModel);
  const h = E.heroCard(hub);
  ok(!h || h.photo.src !== hub.find((c) => c.photo).photo.src, "hub top photo is not the first card's photo");
  const one = [{ photo: { src: "a" } }, { photo: null }];
  ok(E.heroCard(one) === null, "one photographed card means no top photo");
}
ok(E.guideTitle(E.guidePage("old-florida-restaurants")) === "Old Florida Restaurants on the Gulf Coast: Why Locals Go (2026)", "Old Florida title reads on the Gulf Coast");

// 7. pages publish only with enough checked places
for (const g of E.GUIDE_PAGES) {
  const n = E.guideVenues(g).length;
  ok(E.isGuidePublished(g) === (n >= (g.minItems || E.MIN_CARDS_PER_PAGE)), "publish threshold: " + g.slug);
}
ok(E.isGuidePublished(E.guidePage("best-restaurants-tampa")), "Best Restaurants in Tampa publishes");
ok(E.isGuidePublished(E.guidePage("michelin-florida-2026-gulf-coast")), "Gulf Coast MICHELIN page publishes");
ok(!E.isGuidePublished(E.guidePage("michelin-florida-2026")), "statewide MICHELIN page waits for the statewide checks");
for (const r of E.guideVenues(E.guidePage("michelin-florida-2026-gulf-coast"))) ok(E.isListable(r), "MICHELIN page lists only checked venues: " + r.id);

// 8. booking guide tabs follow the owner's lists, from the venue records
const bg = E.bookingGuide(E.guideVenues(E.guidePage("michelin-florida-2026-gulf-coast")));
const ownerTabs = {
  counters: ["koya-tampa", "kosen-tampa", "kinjo-tampa", "restaurant-bt", "ebbe-tampa", "sushi-sho-rexley", "liberty-fort-myers", "roux-30a"],
  weeks: ["rocca-tampa", "berns-steak-house", "bar-terroir", "elliott-aster", "il-ritorno", "lilac-tampa", "rooster-and-the-till"],
  walkin: ["daytrader-tiki", "lucky-8-sarasota", "the-tides-market", "fat-beet-farm", "the-brisket-shoppe", "in-between-days", "bicyclette-cookshop", "bitterroot-destin", "the-pearl-tampa"],
  pickup: ["supernatural-food-wine", "cousin-vinnys-sandwich", "a-mano-panino", "focaccia-sandwich-bakery", "evie-maes-bbq"],
};
for (const [tab, list] of Object.entries(ownerTabs)) {
  const got = bg[tab].map((x) => x.r.id).sort();
  const want = list.filter((id) => E.isListable(E.venueById(id))).sort();
  assert.deepEqual(got, want, "booking tab " + tab + " matches the owner's list (checked venues only)"); pass++;
}

// 9. JSON-LD
for (const r of published) {
  const n = E.venueJsonLd(r, "https://www.gowayfind.com");
  ok(n["@type"] && n.name && n.address && n.address["@type"] === "PostalAddress" && n.address.streetAddress, "JSON-LD has a PostalAddress: " + r.id);
  ok(!JSON.stringify(n).includes("undefined"), "JSON-LD serializes cleanly: " + r.id);
}

// 10. re-check manners
ok(R.RECHECK_UA === "WayfindBot/1.0 (https://gowayfind.com)" && !R.RECHECK_UA.includes("@"), "identifies as WayfindBot with no personal contact");
const rules = R.parseRobots("User-agent: *\nDisallow: /private\nAllow: /private/hours\n\nUser-agent: OtherBot\nDisallow: /");
ok(!R.robotsAllows(rules, "/private/menu") && R.robotsAllows(rules, "/private/hours") && R.robotsAllows(rules, "/"), "robots.txt longest match");
ok(!R.robotsAllows(R.parseRobots("User-agent: WayfindBot\nDisallow: /\n\nUser-agent: *\nAllow: /"), "/menu"), "a WayfindBot group overrides *");
ok(R.robotsAllows(R.parseRobots("User-agent: *\nDisallow:"), "/x"), "an empty Disallow allows all");
let pageFetched = false;
const fakeFetch = async (url) => {
  if (String(url).endsWith("/robots.txt")) return new Response("User-agent: *\nDisallow: /", { status: 200 });
  pageFetched = true; return new Response("<p>open</p>", { status: 200 });
};
const skipped = await R.readTarget({ url: "https://example.com/contact", kind: "official", address: null }, { fetchImpl: fakeFetch });
ok(skipped.outcome === "skipped" && !pageFetched, "a disallowed page is never fetched");
let sentUA = null;
const uaFetch = async (url, init) => { sentUA = init.headers["User-Agent"]; return String(url).endsWith("/robots.txt") ? new Response("", { status: 404 }) : new Response("<p>1208 S Howard Ave</p><p>Tuesday to Sunday 5 pm to 10 pm</p>", { status: 200 }); };
const okRead = await R.readTarget({ url: "https://example.com/", kind: "official", address: { street: "1208 S Howard Ave" } }, { fetchImpl: uaFetch });
ok(okRead.outcome === "ok" && okRead.addressFound === true && sentUA === R.RECHECK_UA, "reads politely with the WayfindBot user agent");
ok(R.compareRead(null, okRead) === null, "a first read only sets a baseline");
ok(R.compareRead({ facts_hash: okRead.factsHash, address_found: true }, okRead) === null, "no change, no alert");
ok(/hours or booking/.test(R.compareRead({ facts_hash: "old", address_found: true }, okRead)), "changed hours wording alerts");
ok(/address/.test(R.compareRead({ facts_hash: okRead.factsHash, address_found: true }, { ...okRead, addressFound: false })), "a missing address alerts");
ok(/closed/.test(R.compareRead({ facts_hash: "x" }, { ...okRead, closureHint: "permanently closed" })), "closure wording alerts");
ok(R.compareRead({ facts_hash: "x" }, { outcome: "unknown", status: 403 }) === null, "a blocked read never alerts");
ok(/HTTP 404/.test(R.compareRead({ facts_hash: "x" }, { outcome: "gone", status: 404 })), "a vanished page alerts");
const targets = R.recheckTargets();
ok(targets.length > 0 && targets.every((t) => E.isListable(E.venueById(t.venueId))), "only live venues are re-checked");
ok(new Set(targets.map((t) => t.url)).size === targets.length, "each page is read once per night");

// 11. wiring
const cron = read("app/api/cron/editorial-index-recheck/route.js");
ok(/CRON_SECRET/.test(cron) && /status: 401/.test(cron), "cron fails closed");
ok(!/editorial_index.*(insert|update).*venues\.json/i.test(cron) && !/writeFile/.test(cron), "cron reports only, never edits the index");
ok(read("vercel.json").includes("/api/cron/editorial-index-recheck"), "cron is scheduled");
ok(read("app/sitemap.js").includes("...editorialIndex"), "published pages are in the sitemap");
ok(/requireOwner\(req/.test(read("app/api/command-center/editorial-index/route.js")), "fact-check queue is owner only");
ok(read("middleware.js").includes('"/api/command-center/editorial-index"'), "fact-check queue sits behind the same-origin lock");
const mig = read("supabase/migrations/20261210180000_wf_editorial_index_watch.sql");
ok(/enable row level security/.test(mig) && /revoke all on public\.wf_editorial_index_watch from anon/.test(mig), "watch table is RLS locked");
const card = read("app/components/EditorialIndex.module.css");
ok(/\.credit \{[^}]*right: 8px;[^}]*bottom: 8px;/s.test(card), "photo credit sits bottom right");

for (const f of ["app/components/EditorialIndexCard.js", "app/components/EditorialIndexBrowse.js", "app/components/EditorialBookingGuide.js"]) {
  ok(!/from\s+["'][^"']*lib\/editorialIndex(\.js)?["']/.test(read(f)), "client bundle never carries the venue JSON: " + f);
}

console.log(`test-editorial-index: ${pass} passed`);
