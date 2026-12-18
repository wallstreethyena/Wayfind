#!/usr/bin/env node
/**
 * test-airport-pages — Florida airport arrival pages and the "Flying in?" box
 * (owner, 2026-12-16: "we don't have any car rentals even though I am signed up
 * for car rental opportunities ... we need to start transitioning into like
 * airports, and helping people that are visiting the state of Florida").
 *
 * Locks, by CALLING the code:
 *   1. Every airport row is complete: real facts with an https source on the
 *      airport's or transit agency's own site, an Unsplash photo with a credit.
 *   2. Every booking button id resolves in PARTNER_OFFER_REGISTRY under its
 *      provider, the destination is on that program's own host, and the
 *      provider's track() returns a TRACKED link (awin1.com / tp.media) so no
 *      airport button can ever send an untracked, unpaid click.
 *   3. airportGoHref is our own /api/commerce/go and never carries a partner URL.
 *   4. nearestAirports picks by distance and returns nothing for no point or
 *      a point far from Florida (positive and negative controls).
 *   5. The box is mounted on every template the mission covers: city pages
 *      (lib/landingPage.js), town hubs, event pages (EventWhere), Christmas and
 *      New Year's, and the airport pages are in the sitemap.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const { AIRPORTS, MAIN_AIRPORT_CODES, airportByCode, airportBySlug, airportGoHref, airportOfferIds, nearestAirports } = await import(REPO + "lib/airports.js");
const { partnerOfferById } = await import(REPO + "lib/partnerOfferRegistry.js");
const { PROVIDERS } = await import(REPO + "lib/commerceProviders.js");

// 1. Rows.
ok(AIRPORTS.length >= 9, `at least the nine main Florida airports are covered (${AIRPORTS.length})`);
for (const code of ["MCO", "TPA", "MIA", "FLL", "SRQ", "PIE", "RSW", "JAX", "PBI"]) ok(!!airportByCode(code), code + " has a page");
const slugs = new Set();
for (const a of AIRPORTS) {
  ok(/^[A-Z]{3}$/.test(a.code), a.code + ": IATA style code");
  ok(/^[a-z0-9-]+$/.test(a.slug) && !slugs.has(a.slug), a.code + ": unique url slug");
  slugs.add(a.slug);
  ok(airportBySlug(a.slug) === a, a.code + ": slug lookup round trips");
  ok(Number.isFinite(a.lat) && Number.isFinite(a.lng) && a.lat > 24 && a.lat < 31.1 && a.lng > -87.7 && a.lng < -79.8, a.code + ": point is in Florida");
  ok(a.rental && a.rental.summary.length > 20 && /^https:\/\//.test(a.rental.source), a.code + ": rental facts carry a source");
  ok(a.ways.length >= 1 && a.ways.every((w) => w.mode && w.detail && /^https:\/\//.test(w.source)), a.code + ": every way out carries a source");
  ok(/^https:\/\/images\.unsplash\.com\/photo-[\w-]+\?/.test(a.photo.src) && a.photo.credit && /^https:\/\/unsplash\.com\/photos\//.test(a.photo.creditHref) && a.photo.alt.length > 15, a.code + ": licensed photo with credit and alt text");
  const words = [a.rental.summary, ...a.ways.map((w) => w.detail), a.serves, a.codeNote || ""].join(" ");
  ok(!/[—–]/.test(words), a.code + ": no long dashes in visible copy (owner style)");
  ok(!/\bminutes? (?:drive|away)\b|\bmiles? from\b/i.test(words), a.code + ": no drive time or distance claim (no official source states one)");
}
ok(MAIN_AIRPORT_CODES.every((c) => airportByCode(c)), "statewide box codes all resolve");

// 2. Money: every button resolves and tracks.
const HOST = { awin_rentcars: /(^|\.)rentcars\.com$/, kiwitaxi: /(^|\.)kiwitaxi\.com$/, welcomepickups: /(^|\.)welcomepickups\.com$/ };
const TRACK = { awin_rentcars: /^https:\/\/www\.awin1\.com\/cread\.php\?awinmid=18808&/, kiwitaxi: /^https:\/\/tp\.media\/r\?campaign_id=1&marker=\d+&p=647&/, welcomepickups: /^https:\/\/tp\.media\/r\?campaign_id=627&marker=\d+&p=8919&/ };
const pairs = AIRPORTS.flatMap((a) => [a.car ? ["awin_rentcars", a.car, a.code] : null, ...a.rides.map((r) => [r.provider, r.offer, a.code])]).filter(Boolean);
ok(pairs.length === airportOfferIds().length, "airportOfferIds lists every button");
ok(AIRPORTS.every((a) => a.car), "every airport has a car rental button");
for (const [provider, id, code] of pairs) {
  const row = partnerOfferById(id, provider);
  ok(!!row, `${code} ${id}: registered under ${provider}`);
  if (!row) continue;
  const dest = PROVIDERS[provider].resolve(id, {});
  let host = "";
  try { host = new URL(dest).hostname; } catch {}
  ok(HOST[provider].test(host), `${code} ${id}: destination is on ${provider}'s own host (${host})`);
  ok(!/\/$/.test(new URL(dest).pathname) || new URL(dest).pathname.length > 1, `${code} ${id}: an airport page, not the program home`);
  const tracked = PROVIDERS[provider].track(dest, { subId: "airport_page" });
  ok(TRACK[provider].test(String(tracked || "")), `${code} ${id}: track() returns a tracked link (got ${String(tracked).slice(0, 60)})`);
}
// Negative control: an unknown id and a wrong provider resolve to nothing.
ok(!partnerOfferById("mia-airport-rentcars", "kiwitaxi"), "negative control: an offer never resolves under the wrong provider");
ok(!partnerOfferById("zzz-airport-rentcars", "awin_rentcars"), "negative control: an unknown offer id resolves to nothing");

// 3. Hrefs.
const href = airportGoHref("awin_rentcars", "mia-airport-rentcars", "city_page_airports", "MIA");
ok(href.startsWith("/api/commerce/go?provider=awin_rentcars&offer=mia-airport-rentcars&surface=city_page_airports"), "button href is our own redirect: " + href);
ok(!/rentcars\.com|kiwitaxi|welcomepickups\.com|awin1|tp\.media/.test(href), "button href carries no partner URL");
ok(airportGoHref("kiwitaxi", "x", "Bad Surface!", "TPA").includes("surface=airport_page"), "a malformed surface falls back to airport_page");

// 4. Nearest.
ok(nearestAirports(27.95, -82.46)[0]?.code === "TPA", "downtown Tampa: TPA first");
ok(nearestAirports(25.79, -80.13)[0]?.code === "MIA", "Miami Beach: MIA first");
ok(nearestAirports(27.33, -82.53)[0]?.code === "SRQ", "Sarasota: SRQ first");
ok(nearestAirports(28.38, -81.56)[0]?.code === "MCO", "Disney area: MCO first");
ok(nearestAirports(27.95, -82.46, { max: 2 }).length === 2, "max is respected");
ok(nearestAirports(0, 0).length === 0 && nearestAirports(null, null).length === 0, "no point, no airports");
ok(nearestAirports(40.71, -74.0).length === 0, "negative control: New York gets no Florida airport");

// 5. Mounts.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const mounts = {
  "lib/landingPage.js": /<AirportRides[\s/>][^>]*nearestAirports\(city\.lat, city\.lng\)/,
  "app/florida/[town]/page.js": /<AirportRides[\s/>]/,
  "app/components/EventWhere.js": /\{stay && hasPoint && !approximate \? <AirportRides[\s/>][^>]*nearestAirports\(lat, lng\)/,
  "app/christmas-in-florida/page.js": /<AirportRides[\s/>][^>]*MAIN_AIRPORT_CODES/,
  "app/new-years-in-florida/page.js": /<AirportRides[\s/>][^>]*MAIN_AIRPORT_CODES/,
};
for (const [file, rx] of Object.entries(mounts)) ok(rx.test(strip(readFileSync(REPO + file, "utf8"))), file + " mounts the Flying in box");
const sitemap = strip(readFileSync(REPO + "app/sitemap.js", "utf8"));
ok(/\.\.\.airports,/.test(sitemap) && /AIRPORTS\.map\(\(a\) => \(\{ url: SITE_URL \+ airportPath\(a\)/.test(sitemap), "every airport page is in the sitemap");
const box = strip(readFileSync(REPO + "app/components/AirportRides.js", "utf8"));
ok(!/position:\s*(fixed|sticky)/.test(box) && !/"use client"/.test(box), "the box is server rendered and never sticky");
ok(/rel="sponsored nofollow noopener"/.test(box), "partner buttons are marked sponsored");

// 6. Editorial decisions and evidence.
const { airportEditorial, airportDisplayCode, ADDITIONAL_PASSENGER_AIRPORTS } = await import(REPO + "lib/airportEditorial.js");
const tampa = airportEditorial("TPA");
ok(airportDisplayCode("PBI") === "DJT" && airportDisplayCode("TPA") === "TPA", "current public airport code does not change booking registry aliases");
ok(AIRPORTS.every(a => airportEditorial(a.code)?.hotels?.length && airportEditorial(a.code).hotels.every(h=>h.source.startsWith("https://"))), "every major airport has a verified named hotel");
ok(AIRPORTS.every(a => airportEditorial(a.code)?.dining.length), "each existing airport page has a sourced food decision");
ok(new Set([...AIRPORTS.map(a=>a.code === "PBI" ? "DJT" : a.code), ...ADDITIONAL_PASSENGER_AIRPORTS.map(a=>a[0])]).size === 26, "26 unique passenger airport entry points, no Palm Beach duplicate");
ok(airportEditorial("DJT")?.dining === airportEditorial("PBI")?.dining, "Palm Beach aliases share the same editorial data");
ok(["Main Terminal","Airside A","Airside C","Airside E","Airside F"].every(z=>tampa.dining.some(p=>p.zone.startsWith(z))), "TPA covers all departure airsides and pre-security");
ok(AIRPORTS.flatMap(a=>airportEditorial(a.code)?.dining || []).every(d=>d.zone && d.name && d.order && d.why && d.source.startsWith("https://")), "every recommendation provides area, actual choice and source");
ok(tampa.dining.some(d=>d.name === "Ducky’s" && d.zone.includes("A9") && d.order.includes("Grouper")), "TPA Airside A grouper pick is in the right location");
ok(tampa.friction.length === 3 && tampa.friction.every(f=>new Set(f.reports).size >= 2 && f.source.startsWith("https://")), "only independently repeated TPA issues appear");
ok(tampa.hotels.length === 3 && tampa.hotels.every(h=>h.fit && h.source.startsWith("https://")), "Tampa hotels match distinct goals with property links");
ok(!!partnerOfferById(tampa.experience.offer, tampa.experience.provider), "TPA arrival activity resolves to current provider registry");
ok(ADDITIONAL_PASSENGER_AIRPORTS.every(([c,n,u,t])=>c.length === 3 && n && u.startsWith("https://") && t), "official-only airports include a source and useful decision");
const { REGIONAL_AIRPORT_GUIDES, regionalAirportPath, regionalAirportBySlug } = await import(REPO+"lib/airportRegionalGuides.js");
ok(REGIONAL_AIRPORT_GUIDES.length === 12 && new Set(REGIONAL_AIRPORT_GUIDES.map(a=>a.code)).size === 12, "12 smaller airports each have a canonical guide");
ok(REGIONAL_AIRPORT_GUIDES.every(a=>a.ground && a.hotel && a.groundSource.startsWith("https://") && a.hotelSource.startsWith("https://") && regionalAirportBySlug(a.slug) === a && regionalAirportPath(a) === "/airports/"+a.slug), "regional guides expose first-party rental, pickup and hotel facts");
ok(/REGIONAL_AIRPORT_GUIDES\.map\(\(a\) => \(\{ url: SITE_URL \+ regionalAirportPath\(a\)/.test(sitemap), "each regional canonical is in the sitemap");
ok(AIRPORTS.flatMap(a=>airportEditorial(a.code)?.friction || []).every(f=>new Set(f.reports).size >= 2 && f.source.startsWith("https://")), "repeat-issue requirement holds across Florida airport guides");
const editorialPage = readFileSync(REPO+"app/airports/[slug]/page.js", "utf8");
ok((editorialPage.match(/const \{ slug \} = await params;/g) || []).length === 2, "airport metadata and page both await Next.js dynamic route params");
ok(editorialPage.includes('id="food-drinks"') && editorialPage.includes('id="avoid-mixups"'), "editorial guide sections render on the existing canonical airport page");
ok(editorialPage.includes('airportGoHref(editorial.experience.provider') && !editorialPage.includes('href={editorial.experience.offer}'), "arrival activity remains inside central commerce routing");

if (fail.length) { console.error("test-airport-pages: FAIL\n - " + fail.join("\n - ")); process.exit(1); }
console.log(`test-airport-pages: OK (${pass} checks, ${AIRPORTS.length} airports, ${pairs.length} booking buttons)`);
