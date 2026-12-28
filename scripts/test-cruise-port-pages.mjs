#!/usr/bin/env node
/**
 * test-cruise-port-pages — Florida cruise port guides (/cruise-ports and
 * /cruise-ports/<slug>), owner 2026-12-22 ("Any opportunity to add more?")
 * on top of his 2026-12-16 ask to help visitors with rides, cars and airports.
 *
 * Locks, by CALLING the code:
 *   1. Every port row is complete and every fact carries an https source on an
 *      official port, airport, county or transit site (no blogs, no partners).
 *   2. No long dashes; a drive time or distance only inside a sentence that
 *      says whose figure it is ("The port says", "The airport lists").
 *   3. Every booking button id resolves in PARTNER_OFFER_REGISTRY under its
 *      provider, lands on that program's own host, and track() returns a
 *      TRACKED Awin or Travelpayouts link (no unpaid click), plus negative controls.
 *   4. Hotel links are our own /api/hotels/go with a valid surface.
 *   5. Pages are in the sitemap, carry schema, and have a door: the "Flying in?"
 *      box links to /cruise-ports and the hub links every port.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const { CRUISE_PORTS, cruisePortBySlug, cruisePortPath, cruisePortOfferIds, portAirports, portsForAirport, portRideLabel } = await import(REPO + "lib/cruisePorts.js");
const { airportByCode, airportGoHref } = await import(REPO + "lib/airports.js");
const { partnerOfferById } = await import(REPO + "lib/partnerOfferRegistry.js");
const { PROVIDERS } = await import(REPO + "lib/commerceProviders.js");
const { stayNearbyLink } = await import(REPO + "lib/stayNearby.js");

const OFFICIAL = /^https:\/\/(www\.)?(miamidade\.gov|miami-airport\.com|broward\.org|portcanaveral\.com|flymco\.com|porteverglades\.net|porttb\.com|tampaairport\.com)\//i;

// 1. Rows.
ok(CRUISE_PORTS.length === 4, `the four big Florida cruise ports are covered (${CRUISE_PORTS.length})`);
for (const s of ["portmiami", "port-canaveral", "port-everglades", "port-tampa-bay"]) ok(!!cruisePortBySlug(s), s + " has a page");
ok(cruisePortBySlug("nope") === null, "negative control: an unknown slug has no page");
for (const p of CRUISE_PORTS) {
  const id = p.slug;
  ok(cruisePortBySlug(id) === p && cruisePortPath(p) === "/cruise-ports/" + id, id + ": slug and path round trip");
  ok(p.lat > 24 && p.lat < 31.1 && p.lng > -87.7 && p.lng < -79.8, id + ": point is in Florida");
  const sources = [p.lines.source, p.terminals.source, p.parking.source, ...p.fromAirports.flatMap((f) => f.ways.map((w) => w.source)), ...p.tips.map((t) => t.source)];
  ok(sources.length >= 6 && sources.every((u) => OFFICIAL.test(u)), id + ": every fact cites an official port, airport or county page");
  ok(p.lines.list.length >= 3 && p.terminals.summary.length > 40 && p.parking.summary.length > 40, id + ": lines, terminals and parking filled in");
  ok(p.fromAirports.length >= 1 && p.fromAirports.every((f) => /^[A-Z]{3}$/.test(f.code) && f.ways.length >= 1), id + ": at least one airport with ways to the ship");
  ok(!!airportByCode(p.fromAirports[0].code), id + ": its first airport has a Wayfind airport page");
  ok(portAirports(p).length >= 1, id + ": links at least one airport guide");
  ok(/^https:\/\/images\.unsplash\.com\/photo-[\w-]+\?/.test(p.photo.src) && p.photo.credit && /^https:\/\/unsplash\.com\/photos\//.test(p.photo.creditHref) && p.photo.alt.length > 15, id + ": licensed photo with credit and alt text");
  ok(!/disney/i.test(p.photo.alt + p.photo.creditHref), id + ": hero photo is not a Disney ship (Disney collection ban)");
  const sentences = [p.lede, p.terminals.summary, p.parking.summary, ...p.fromAirports.flatMap((f) => f.ways.map((w) => w.detail)), ...p.tips.map((t) => t.detail)];
  ok(!/[—–]/.test(sentences.join(" ") + p.lines.list.join(" ")), id + ": no long dashes in visible copy (owner style)");
  for (const s of sentences) {
    if (/\bminutes?\b|\bmiles?\b/i.test(s) && !/\b(port|airport) (says|suggests|lists)\b|\bThe port's own\b/i.test(s)) ok(false, `${id}: a time or distance without saying whose figure it is: "${s.slice(0, 80)}"`);
  }
  ok(p.parkingRate === null || /^\$\d/.test(p.parkingRate), id + ": parking rate is a published price or left unknown, never guessed");
}
ok(portsForAirport("MIA").map((p) => p.slug).includes("portmiami") && portsForAirport("ZZZ").length === 0, "portsForAirport finds ports by airport (with a negative control)");

// 2. Money.
const HOST = { awin_rentcars: /(^|\.)rentcars\.com$/, kiwitaxi: /(^|\.)kiwitaxi\.com$/, welcomepickups: /(^|\.)welcomepickups\.com$/ };
const TRACK = { awin_rentcars: /^https:\/\/www\.awin1\.com\/cread\.php\?awinmid=18808&/, kiwitaxi: /^https:\/\/tp\.media\/r\?campaign_id=1&marker=\d+&p=647&/, welcomepickups: /^https:\/\/tp\.media\/r\?campaign_id=627&marker=\d+&p=8919&/ };
const pairs = CRUISE_PORTS.flatMap((p) => [["awin_rentcars", p.car.offer, p.slug], ...p.rides.map((r) => [r.provider, r.offer, p.slug])]);
ok(pairs.length === cruisePortOfferIds().length, "cruisePortOfferIds lists every button");
ok(CRUISE_PORTS.every((p) => p.rides.length >= 1), "every port has at least one ride button");
for (const [provider, id, slug] of pairs) {
  const row = partnerOfferById(id, provider);
  ok(!!row, `${slug} ${id}: registered under ${provider}`);
  if (!row) continue;
  const dest = PROVIDERS[provider].resolve(id, {});
  let host = "";
  try { host = new URL(dest).hostname; } catch {}
  ok(HOST[provider].test(host), `${slug} ${id}: destination is on ${provider}'s own host (${host})`);
  const tracked = PROVIDERS[provider].track(dest, { subId: "cruise_port_page" });
  ok(TRACK[provider].test(String(tracked || "")), `${slug} ${id}: track() returns a tracked link (got ${String(tracked).slice(0, 60)})`);
}
for (const p of CRUISE_PORTS) for (const r of p.rides) {
  const l = portRideLabel(r, p);
  ok(l.brand && l.title && l.button && !/[—–]/.test(l.title + l.text + l.button), `${p.slug} ${r.offer}: button words are complete`);
  ok(r.kind === "port" || /^[A-Z]{3}$/.test(r.from || ""), `${p.slug} ${r.offer}: an airport ride names its airport`);
}
ok(partnerOfferById("miami-port-kiwitaxi", "kiwitaxi")?.destination === "https://kiwitaxi.com/en/usa/miami-port", "Miami port offer points at Kiwitaxi's Miami port page");
ok(!partnerOfferById("miami-port-kiwitaxi", "welcomepickups"), "negative control: a port offer never resolves under the wrong provider");
const href = airportGoHref("kiwitaxi", "miami-port-kiwitaxi", "cruise_port_page", "MIA");
ok(href.startsWith("/api/commerce/go?provider=kiwitaxi&offer=miami-port-kiwitaxi&surface=cruise_port_page") && !/kiwitaxi\.com|tp\.media/.test(href), "ride href is our own redirect with no partner URL: " + href);

// 3. Hotels.
for (const p of CRUISE_PORTS) {
  const stay = stayNearbyLink({ surface: "cruise_port_stay", lat: p.lat, lng: p.lng, address: p.address, content: "port_x" });
  ok(stay && stay.href.startsWith("/hotels-nearby?") && stay.href.includes("from=cruise_port_stay"), p.slug + ": hotel link opens our own hotel cards");
}

// 4. Pages, sitemap, door.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const page = strip(readFileSync(REPO + "app/cruise-ports/[slug]/page.js", "utf8"));
const hub = strip(readFileSync(REPO + "app/cruise-ports/page.js", "utf8"));
ok(/<PhotoCreditLink[\s>]/.test(page) && /<ShareButton[\s/>]/.test(page) && /"@type": "BoatTerminal"/.test(page) && /"BreadcrumbList"/.test(page), "port page has credit, share button and schema");
ok(/stayNearbyLink\(\{ surface: "cruise_port_stay"/.test(page) && /airportGoHref\("awin_rentcars", p\.car\.offer/.test(page), "port page renders hotel and car buttons through our helpers");
ok((page.match(/rel="sponsored nofollow noopener"/g) || []).length >= 3, "every partner button on the port page is marked sponsored");
ok(!/position:\s*(fixed|sticky)/.test(page + hub) && !/"use client"/.test(page + hub), "server rendered and never sticky");
ok(/"@type": "ItemList"/.test(hub) && /CRUISE_PORTS\.map\(\(p, i\) =>/.test(hub), "hub lists every port with ItemList schema");
const sitemap = strip(readFileSync(REPO + "app/sitemap.js", "utf8"));
ok(/\.\.\.cruisePorts,/.test(sitemap) && /CRUISE_PORTS\.map\(\(p\) => \(\{ url: SITE_URL \+ cruisePortPath\(p\)/.test(sitemap), "every cruise port page is in the sitemap");
const box = strip(readFileSync(REPO + "app/components/AirportRides.js", "utf8"));
ok(/href="\/cruise-ports"/.test(box), "the Flying in box links to the cruise port guides (the door)");

if (fail.length) { console.error("test-cruise-port-pages: FAIL\n - " + fail.join("\n - ")); process.exit(1); }
console.log(`test-cruise-port-pages: OK (${pass} checks, ${CRUISE_PORTS.length} ports, ${pairs.length} booking buttons)`);
