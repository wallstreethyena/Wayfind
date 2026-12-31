#!/usr/bin/env node
// Locks the New Year's Eve 2026 pages (lib/newYearsEve.js, /new-years-in-florida
// and /new-years-in-florida/<region>). Owner 2026-11-25: build the New Year's
// Eve pages with real data only. Asserts on the model's output (the CALL), with
// a known positive and negative for every filter.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  NYE_DATE, NYE_MIN_REGION_EVENTS, NYE_REGIONS, NYE_RESEARCHED_2026, NYE_TICKETED_2026, isNyeCuratedRow,
  nyeItemListSchema, nyeModel, nyeNextLinkFor, nyeRegionForCity, nyeRegionLinkFor, nyeRegionPageIds,
  nyeHubFaq, nyeRegionFaq, nyeSameShow,
} from "../lib/newYearsEve.js";
import { nyeTopic, nyeTopicCards } from "../lib/newYearsEveTopics.js";
import { nyeThemedRails } from "../lib/newYearsEveRails.js";
import { isTicketmasterFamily } from "../lib/affiliates.js";
import { eventTicketDeal } from "../lib/eventTicketDeals.js";
import { nyeHolidayFeatured, nyeHolidayTicketRows } from "../lib/newYearsEveHoliday.js";
import eventPhotoBindings from "../data/new-years-eve-photos-2026.json" with { type: "json" };

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const NOW = new Date("2026-11-25T17:00:00Z");
const TODAY = "2026-11-25";

const row = (over = {}) => ({
  event_id: "nye-test-2026", slug: "nye-test-2026", event_name: "Downtown New Year's Eve Countdown", event_status: "scheduled",
  start_date: NYE_DATE, end_date: null, start_time: "20:00:00", city: "Tampa", state: "FL", venue: "Curtis Hixon Park",
  category: "holiday", subcategory: "nye", source_tier: 2, verification_confidence: "high", card_hook: "A countdown with fireworks at midnight.",
  is_free: true, price_min: null, official_event_url: "https://example.org/nye", official_ticket_url: null, link_ok: true, timezone: "America/New_York",
  ...over,
});

// 1. The NYE filter: positive, and the real negatives it must refuse.
ok(isNyeCuratedRow(row()), "a Dec 31 NYE row is kept");
ok(isNyeCuratedRow(row({ subcategory: "new-years-eve", event_name: "Clematis by Night" })), "subcategory new-years-eve counts");
ok(isNyeCuratedRow(row({ subcategory: "holiday", event_name: "NYE Tangerine Ball Drop", end_date: "2027-01-01" })), "a name with NYE counts and a run into Jan 1 is fine");
ok(!isNyeCuratedRow(row({ subcategory: "college-football", event_name: "ReliaQuest Bowl" })), "a bowl game on Dec 31 is not a New Year's Eve event");
ok(!isNyeCuratedRow(row({ start_date: "2026-11-21", end_date: "2027-01-18", subcategory: "holiday-lights", event_name: "Nights of Lights" })), "a light show running through Dec 31 is not NYE");
ok(!isNyeCuratedRow(row({ start_date: "2025-12-31" })), "last year's edition is refused");
ok(!isNyeCuratedRow(row({ start_date: "2027-02-27", event_name: "Celebrate Lunar 2027 (Orlando Lunar New Year Festival)", subcategory: "festival" })), "Lunar New Year in February is refused by date");
ok(!isNyeCuratedRow(row({ event_status: "cancelled" })), "a cancelled row is refused");

// 2. The model: trusted gates, no invented facts.
const m = nyeModel([row(), row({ event_id: "x2", slug: "x2", source_tier: 5 }), row({ event_id: "x3", slug: "x3", start_time: null, is_free: null, price_min: "27", city: "Kissimmee" })], TODAY, { now: NOW });
const tampa = m.all.find((c) => c.id === "nye-test-2026");
ok(tampa && tampa.region === "tampa-bay", "Tampa maps to the Tampa Bay region");
ok(!m.all.some((c) => c.id === "x2"), "a tier 5 (social) row never dates an event here");
ok(tampa.price === "Free" && tampa.fireworks === true, "Free only from is_free; fireworks only when the text says so");
const k = m.all.find((c) => c.id === "x3");
ok(k.when === "Thu, Dec 31 · Time not announced yet", "no start time reads 'Time not announced yet', never a guess");
ok(k.price === "From $27", "a price floor reads From $27");
ok(m.all.filter((c) => c.id !== "selby-gardens-nye-gala-2026").every((c) => !/sold out/i.test(JSON.stringify(c))),
  "sold out is labeled only for the Selby gala, whose organizer page says so");
ok(m.all.find((c) => c.id === "selby-gardens-nye-gala-2026")?.soldOut === true, "the Selby gala is marked sold out");
ok(tampa.detailHref === "/florida-events/nye-test-2026", "a curated card links its Wayfind event page");
ok(tampa.jsonLd && tampa.jsonLd["@type"] === "Event" && /^2026-12-31T20:00:00-05:00$/.test(tampa.jsonLd.startDate), "curated Event schema carries the Eastern offset");

// 3. Ticketed listings: Ticketmaster family, routed through our go route, sorted by time not commission.
ok(NYE_TICKETED_2026.length >= 10, "the ticketed list is present");
const ids = new Set();
for (const e of NYE_TICKETED_2026) {
  ok(!ids.has(e.id), e.id + " is listed once"); ids.add(e.id);
  ok(/^tm_[A-Za-z0-9_-]+$/.test(e.id), e.id + " is a Ticketmaster feed id");
  ok(isTicketmasterFamily(e.url) && e.url.startsWith("https://"), e.id + " url is a Ticketmaster family https page");
  ok(/^\d{2}:\d{2}$/.test(e.time), e.id + " carries the seller's own start time");
  ok(!!nyeRegionForCity(e.city), e.id + " city " + e.city + " maps to a region");
  ok(!/sold out/i.test(e.name), e.id + " name claims no availability");
}
const tm = m.all.filter((c) => c.source === "ticketmaster");
ok(tm.length === NYE_TICKETED_2026.length, "every ticketed listing renders before Dec 31 passes");
ok(tm.every((c) => c.ticket.href.startsWith("/api/ticketmaster/go?") && c.ticket.rel.includes("sponsored")), "every ticket button goes through /api/ticketmaster/go, rel sponsored");
ok(tm.every((c) => new URL("https://x" + c.ticket.href).searchParams.get("surface") === "nye_hub"), "ticket clicks carry the nye_hub surface");
const pens = tm.find((c) => c.city === "Pensacola");
ok(pens && pens.centralTime && /-06:00$/.test(pens.jsonLd.startDate), "Pensacola is Central Time in the label and the schema");
for (let i = 1; i < m.all.length; i++) {
  const a = m.all[i - 1].time, b = m.all[i].time;
  if (a && b) ok(a <= b, "listings sort by start time (" + a + " <= " + b + ")");
}
ok(nyeModel([], "2027-01-02", { now: new Date("2027-01-02T15:00:00Z") }).all.length === 0, "after New Year's the ticketed listings retire");

// 3b. Organizer-confirmed listings: own pages, plain (non-sponsored) links, nothing invented.
ok(NYE_RESEARCHED_2026.length >= 6, "the organizer-confirmed list is present");
const org = m.all.filter((c) => c.source === "organizer");
const noon = org.find(c => c.id === "armature-works-noon-years-eve-2026");
ok(noon?.price === "Free" && !noon.fireworks && !noon.midnightCountdown && noon.jsonLd.startDate.includes("T10:00") && noon.jsonLd.endDate.includes("T14:00"), "noon powder celebration is separate from nighttime fireworks");
ok(org.length === NYE_RESEARCHED_2026.length, "every organizer-confirmed listing renders");
// SEO engine 2026-12-23: finished Christmas pages in beach towns next to a
// region (Indian Rocks Beach in Pinellas, Merritt Island in Brevard) got no
// NYE pointer because the town was missing from the city list. Pinellas
// towns belong to Tampa Bay; Brevard towns sit with Melbourne in Orlando.
for (const [city, id] of [["Indian Rocks Beach", "tampa-bay"], ["Gulfport", "tampa-bay"], ["Tarpon Springs", "tampa-bay"], ["Merritt Island", "orlando"], ["Cocoa Beach", "orlando"], ["Titusville", "orlando"]]) ok(nyeRegionForCity(city) === id, city + " maps to " + id);
// Negative controls: unknown towns still map to nothing (no guessed region).
ok(nyeRegionForCity("Atlantis") === null && nyeRegionForCity("") === null, "an unknown town maps to no region");
for (const e of NYE_RESEARCHED_2026) {
  ok(/^https:\/\//.test(e.officialUrl), e.id + " has the organizer page it was confirmed on");
  ok(!!nyeRegionForCity(e.city), e.id + " city " + e.city + " maps to a region");
  ok(e.time === null || /^\d{2}:\d{2}$/.test(e.time), e.id + " time is the page's own or null");
  if (e.id === "selby-gardens-nye-gala-2026") ok(e.soldOut === true && /sold out/i.test(e.price || ""), e.id + " is sold out on the organizer page");
  else ok(!/sold out/i.test(e.hook + " " + (e.price || "")), e.id + " claims no availability");
}
// Owner 2026-12-16 (maximize New Year's partner sales): a listing with no
// organizer ticket link that is included with park admission sells the park's
// admission through its reviewed partner deal (lib/eventTicketDeals.js), marked
// sponsored and routed through /api/commerce/go. An organizer's own link stays plain.
ok(org.every((c) => !c.ticket
  || (c.ticket.rel === "noopener nofollow" && !c.ticket.href.startsWith("/api/"))
  || (c.ticket.rel === "sponsored nofollow noopener" && c.ticket.href.startsWith("/api/commerce/go?") && !!eventTicketDeal(c.id))), "organizer ticket links are plain nofollow links, and only a reviewed partner deal is sponsored");
ok(org.some((c) => c.id === "seaworld-orlando-nye-2026" && c.ticket?.href.includes("provider=undercover_tourist")), "the reviewed park admission deal reaches its listing");
const dup = nyeModel([row({ event_id: "sw", slug: "sw", event_name: "New Year's Eve at SeaWorld Orlando", city: "Orlando" })], TODAY, { now: NOW });
ok(dup.all.filter((c) => /SeaWorld/.test(c.name)).length === 1, "a curated row replaces the same organizer listing, never shown twice");
ok(nyeRegionPageIds(nyeModel([], TODAY, { now: NOW })).includes("sarasota-bradenton"), "Sarasota and Bradenton has a page from confirmed listings");

// The holiday cards keep the same exact tracked destinations and source rules.
const holidayRows = nyeHolidayTicketRows(m);
const holidayAffiliate = holidayRows.filter((card) => card.cta?.kind === "affiliate");
const partnerAdmission = m.all.filter((c) => c.source === "organizer" && c.ticket?.href?.startsWith("/api/commerce/go?"));
ok(partnerAdmission.length >= 1 && holidayRows.length === m.all.length && holidayAffiliate.length === tm.length + partnerAdmission.length,
  "browse preserves every listing and every exact affiliate option");
ok(holidayAffiliate.every((card) => [...tm, ...partnerAdmission].some((listing) => listing.id === card.id && listing.ticket.href === card.cta.href)),
  "holiday ticket cards preserve the model's exact tracked route");
ok(holidayRows.some((card) => card.isFree && !card.cta && card.eventHref),
  "free events keep a details link and no misleading ticket button");
const picks = nyeHolidayFeatured(holidayRows);
ok(picks.length === 8 && new Set(picks.map((card) => card.regionId)).size >= 5
  && picks.every((card) => card.cta.kind === "affiliate" && !card.isFree),
  "featured offers are exact ticketed events across multiple Florida areas");
const invalidSponsor = { ...tm[0], ticket: { ...tm[0].ticket, href: "https://example.org/buy" } };
ok(!nyeHolidayTicketRows({ all: [invalidSponsor] })[0].cta, "an untracked sponsored URL cannot become a booking button");
const boundPhotos = Object.keys(eventPhotoBindings).map((id) => nyeHolidayTicketRows({ all: [{ id }] })[0].photos[0]);
ok(boundPhotos.length >= 50 && boundPhotos.every((photo) => photo && /^\/(?!\/)[^?#]+\.(webp|jpe?g|png)$/i.test(photo.src)
  && existsSync(new URL(`../public${photo.src}`, import.meta.url))), "the reviewed photos are shipped as local image files");
const centroYborGrant = "https://www.visittampabay.com/asset-request/detail/centro-ybor/58f4fdc4b5a4f31ccf62f604/";
const ownerDirectedVenueLicense = "venue photo, used to promote the venue's own event, owner directed Dec 4 2026";
const reusableLicense = (photo) =>
  /^(?:CC BY(?:-SA)? [234]\.[05]|CC0(?: 1\.0(?: Universal)?)?|Public domain)$/i.test(photo.license)
  || (photo.license === "Courtesy of venue" && /^https:\/\//.test(photo.creditHref))
  || (photo.license === ownerDirectedVenueLicense && /^https:\/\//.test(photo.creditHref))
  || (photo.license === "Pexels License" && photo.licenseUrl === "https://www.pexels.com/license/"
    && /^https:\/\/www\.pexels\.com\/(?:photo|video)\/[a-z0-9-]+-\d+\/$/.test(photo.creditHref))
  || (photo.license === "Visit Tampa Bay Photo Library free-use permission with credit"
    && photo.licenseUrl === centroYborGrant && photo.creditHref === centroYborGrant);
ok(boundPhotos.every((photo) => photo.alt && photo.credit && /^https:\/\//.test(photo.creditHref)
  && reusableLicense(photo) && (photo.license === "Courtesy of venue" || photo.license === ownerDirectedVenueLicense || /^https:\/\//.test(photo.licenseUrl))
  && ["venue", "performer", "archive", "area"].includes(photo.context)), "each new binding carries its description, attribution, reusable license and accurate context");
ok(new Set(boundPhotos.map((photo) => photo.src)).size === boundPhotos.length, "different reviewed event identities have distinct covers");
const diningIllustrations = [
];
const stirrupsPhoto = holidayRows.find((row) => row.id === "ocala-stirrups-nye-dinner-2026")?.photos[0];
ok(stirrupsPhoto?.src === "/events/nye-2026/ocala-stirrups-nye-dinner-2026.jpg"
  && stirrupsPhoto.context === "venue" && stirrupsPhoto.alt && stirrupsPhoto.credit === "World Equestrian Center"
  && stirrupsPhoto.creditHref === "https://worldequestriancenter.com/ocala-fl/dine/stirrups-restaurant/"
  && stirrupsPhoto.license === "Courtesy of venue"
  && existsSync(new URL(`../public${stirrupsPhoto.src}`, import.meta.url)),
  "ocala-stirrups-nye-dinner-2026 uses the venue photo instead of the meal illustration");
ok(nyeHolidayTicketRows({ all: [{ id: "curated-dinner", editionPickId: "ocala-stirrups-nye-dinner-2026" }] })[0].photos[0]?.src === stirrupsPhoto.src,
  "ocala-stirrups-nye-dinner-2026 keeps its venue photo when the exact edition is matched to a curated event");
for (const [id, src, position] of diningIllustrations) {
  const photo = holidayRows.find((row) => row.id === id)?.photos[0];
  ok(photo?.src === src && photo.context === "illustration" && photo.position === position && photo.wrapCredit && photo.alt && photo.credit
    && /^https:\/\/www\.istockphoto\.com\/photo\//.test(photo.creditHref)
    && photo.license === "iStock Standard License" && photo.licenseUrl === "https://www.istockphoto.com/legal/license-agreement"
    && existsSync(new URL(`../public${src}`, import.meta.url)), id + " uses a distinct existing meal illustration with its source and license");
  ok(nyeHolidayTicketRows({ all: [{ id: "curated-dinner", editionPickId: id }] })[0].photos[0]?.src === src,
    id + " keeps its illustration when the exact edition is matched to a curated event");
}
ok(picks.every((card) => card.photos.length && card.photos[0] === holidayRows.find((browse) => browse.id === card.id).photos[0]),
  "every featured ticket has a cover and keeps it in Browse");
const curatedEdition = nyeHolidayTicketRows({ all: [{ id: "replacement-event-id", editionPickId: "clearwater-sunset-to-sparkle-2026" }] })[0];
ok(curatedEdition.photos[0]?.src === eventPhotoBindings["clearwater-sunset-to-sparkle-2026"].src,
  "a reviewed photo follows its exact edition when the organizer listing becomes a curated event");
ok(nyeHolidayTicketRows({ all: [{ id: "unmatched", name: "Sunset to Sparkle at Pier 60", city: "Clearwater" }] })[0].photos.length === 0,
  "a similar name and city cannot pick up an unrelated photo");

const familyRail = nyeThemedRails(m.all).find((rail) => rail.id === "family");
const familyBrowse = holidayRows.filter((card) => card.family);
for (const id of ["quantum-countdown-mosi-2026", "brevard-zoo-noon-years-eve-2026"]) {
  ok(familyRail.cards.some((card) => card.id === id), id + " belongs to the family rail");
  const card = familyBrowse.find((entry) => entry.id === id);
  ok(card, id + " also belongs in the Family filter");
  ok(card.lat === null && card.lng === null, id + " remains list-only without an exact pin");
}
const mosi = familyBrowse.find((card) => card.id === "quantum-countdown-mosi-2026");
const brevard = familyBrowse.find((card) => card.id === "brevard-zoo-noon-years-eve-2026");
ok(mosi.price?.kind === "note" && mosi.price.text === "$27" && !mosi.isFree, "MOSI shows its published $27 price");
ok(brevard.price?.kind === "note" && brevard.price.text === "Included with daytime zoo admission" && !brevard.isFree,
  "Brevard Zoo shows its admission requirement without an invented price");
ok(familyBrowse.some((card) => card.id === "glazer-downtown-countdown-2026"), "Glazer remains in the Family filter");
const mote = familyBrowse.find((card) => card.id === "mote-sea-noon-years-eve-2026");
const moteListing = familyRail.cards.find((card) => card.id === "mote-sea-noon-years-eve-2026");
ok(mote?.price?.kind === "note" && mote.price.text === "Included with aquarium admission" && !mote.isFree
  && moteListing?.time === null && moteListing.when.includes("throughout the day")
  && moteListing.officialHref === "https://mote.org/event/noon-years-eve/" && moteListing.ticket === null,
  "Mote's family pick discloses required aquarium admission and links to the organizer without inventing a time or ticket offer");
const adultEvent = m.all.find((card) => card.id === "regatta-grove-nye-2026");
ok(adultEvent?.price === "Ages 21+", "the adult-only control has an explicit age restriction");
const [adultCard] = nyeHolidayTicketRows({ all: [{ ...adultEvent, rails: ["family"], family: true }] });
ok(adultCard.family === false, "an explicit 21+ restriction overrides conflicting family signals");

// 4. Region pages: only with enough listings; the sitemap and the route use one rule.
// Dec 24: one event listed twice (a curated card with no photo and the organizer
// or Ticketmaster card with the reviewed photo). The known slugs fold into one card
// that carries the reviewed photo; the Ticketmaster twin keeps its partner button.
{
  const twins = [
    ["tampa-riverwalk-new-years-eve-fireworks-2026", "Tampa Riverwalk New Year's Eve Fireworks", "Tampa", "tampa-riverwalk-nye-2026"],
    ["sloppy-joes-conch-shell-drop-key-west-2026", "Sloppy Joe's 33rd Annual New Year's Eve Conch Shell Drop", "Key West", "key-west-conch-drop-2026"],
    ["orchestra-miami-new-years-eve-celebration-2026", "Orchestra Miami New Year's Eve Celebration", "Miami Beach", "orchestra-miami-nye-2026"],
    // Dec 25: five more pairs, each checked for the same event, place and night.
    ["seaside-new-years-eve-celebration-2026", "Seaside New Year's Eve Celebration", "Seaside", "seaside-countdown-2026"],
    ["new-years-eve-fireworks-vilano-beach-2026", "New Year's Eve Fireworks at Vilano Beach", "St. Augustine", "vilano-beach-fireworks-2026"],
    ["punta-gorda-new-years-eve-fireworks-fishermens-village-2026", "New Year's Eve Celebration & Fireworks at Fishermen's Village", "Punta Gorda", "punta-gorda-fishermens-village-fireworks-2026"],
    ["new-years-eve-waterside-place-lakewood-ranch-2026", "New Year's Eve at Waterside Place (Lakewood Ranch)", "Lakewood Ranch", "waterside-place-nye-2026"],
    ["downtown-countdown-gainesville-2026", "Downtown Countdown (Gainesville New Year's Eve)", "Gainesville", "gainesville-downtown-countdown-2026"],
  ];
  const folded = nyeModel(twins.map(([slug, name, city]) => row({ event_id: slug, slug, event_name: name, city, venue: name })), TODAY, { now: NOW });
  for (const [slug, , , pickId] of twins) {
    const card = folded.all.find((c) => c.id === slug);
    ok(card?.editionPickId === pickId && !folded.all.some((c) => c.id === pickId), `${slug}: one card, matched to ${pickId}`);
    ok(nyeHolidayTicketRows(folded).find((r) => r.id === slug).photos[0]?.src === eventPhotoBindings[pickId]?.src || eventPhotoBindings[pickId]?.guide, `${slug}: shows the reviewed photo of that event`);
  }
  const lettuceId = "lettuce-new-years-eve-miami-beach-bandshell-2026";
  const withLettuce = nyeModel([row({ event_id: lettuceId, slug: lettuceId, event_name: "Lettuce New Year's Eve", city: "Miami Beach", venue: "Miami Beach Bandshell" })], TODAY, { now: NOW });
  const lettuceCards = withLettuce.all.filter((c) => /lettuce/i.test(c.name));
  ok(lettuceCards.length === 1 && lettuceCards[0].id === lettuceId, "Lettuce at the Bandshell shows once");
  ok(String(lettuceCards[0].ticket?.rel || "").includes("sponsored") && /\/api\/ticketmaster\//.test(lettuceCards[0].ticket.href), "the folded Lettuce card keeps the Ticketmaster partner button");
  ok(nyeHolidayTicketRows(withLettuce).find((r) => r.id === lettuceId).photos[0]?.src === eventPhotoBindings.tm_Z7r9jZ1AAZbk3.src, "the folded Lettuce card shows the band's reviewed photo");
  ok(nyeModel([], TODAY, { now: NOW }).all.some((c) => c.id === "tm_Z7r9jZ1AAZbk3"), "control: with no curated Lettuce row the Ticketmaster card stays");
}

// Dec 30: a partner import and the hand-checked listing of the same show fold
// into one card when city, venue and start time match and the names share an
// act word (Salute to Vienna showed twice on the live page, same hall, 3 PM).
{
  const viennaId = "salute-to-vienna-new-years-concert-clearwater-2026";
  const vienna = (over = {}) => row({ event_id: viennaId, slug: viennaId, event_name: "Salute to Vienna New Year's Concert (Clearwater)",
    city: "Clearwater", venue: "Ruth Eckerd Hall", start_time: "15:00:00", subcategory: "concert", category: "music", is_free: null,
    official_event_url: "https://www.rutheckerdhall.com/events/detail/salute-to-vienna", card_hook: "A New Year's Eve afternoon concert.", ...over });
  const vm = nyeModel([vienna()], TODAY, { now: NOW });
  const cards = vm.all.filter((c) => /vienna/i.test(c.name));
  ok(cards.length === 1 && cards[0].id === viennaId, "Salute to Vienna shows once, as the hand-checked listing: " + cards.map((c) => c.id).join(", "));
  ok(String(cards[0].ticket?.rel || "").includes("sponsored") && /\/api\/ticketmaster\/go\?/.test(cards[0].ticket.href) && /Z7r9jZ1A7P3Zx/.test(cards[0].ticket.href),
    "the folded card keeps the tracked Ticketmaster button");
  ok(cards[0].detailHref === "/florida-events/" + viennaId && cards[0].officialHref, "the folded card keeps its Wayfind page and official link");
  ok(vm.all.length === nyeModel([], TODAY, { now: NOW }).all.length, "folding adds no card: with the listing the total equals the partner-only total");
  ok(nyeModel([vienna({ start_time: "19:30:00" })], TODAY, { now: NOW }).all.filter((c) => /vienna/i.test(c.name)).length === 2,
    "control: a different start time is a different show and both stay");
  ok(nyeModel([vienna({ event_name: "New Year's Eve Gala Concert", card_hook: "A gala." })], TODAY, { now: NOW }).all.some((c) => c.id === "tm_Z7r9jZ1A7P3Zx"),
    "control: another act in the same hall at the same minute never folds");
  ok(nyeModel([vienna({ venue: "Capitol Theatre" })], TODAY, { now: NOW }).all.some((c) => c.id === "tm_Z7r9jZ1A7P3Zx"),
    "control: another venue never folds");
  ok(!nyeSameShow({ name: "Downtown Countdown", city: "Tampa", venue: "Curtis Hixon Park", time: "20:00" }, { name: "Downtown Countdown", city: "Tampa", venue: "Curtis Hixon Park", time: null }),
    "control: a listing with no start time never folds by guess");
  ok(nyeSameShow({ name: "2027 NYE Celebration featuring Two Friends", city: "Tampa", venue: "Hard Rock Event Center", time: "21:00" },
    { name: "Two Friends New Year's Eve", city: "Tampa", venue: "Seminole Hard Rock Tampa Event Center", time: "21:00" }),
    "a shorter venue name inside the full one still matches");
  const guettaId = "fontainebleau-david-guetta-new-years-eve-miami-beach-2026";
  const gm = nyeModel([row({ event_id: guettaId, slug: guettaId, event_name: "Fontainebleau Presents: David Guetta New Year's Eve", city: "Miami Beach",
    venue: "Fontainebleau Miami Beach", start_time: "21:00:00", subcategory: "nye", is_free: null })], TODAY, { now: NOW });
  const featuredRows = nyeHolidayFeatured(nyeHolidayTicketRows(gm));
  ok(!gm.all.some((c) => c.id === "tm_rZ7HnEZ1Af8KO0") && featuredRows[1]?.id === guettaId,
    "a folded partner pick keeps its place in the editors' ticket order: " + featuredRows.slice(0, 3).map((r) => r.id).join(", "));
}

// Dec 31: Sevendust at House of Blues Orlando starts at 7:30 PM (Ticketmaster's
// feed and Orlando Weekly agree); the card never says 8 PM.
{
  const sevendust = nyeModel([], TODAY, { now: NOW }).all.find((c) => c.id === "tm_1AeFZ_3GknHG7xp");
  ok(sevendust?.time === "19:30" && /7:30pm/.test(sevendust.when) && /T19:30:00-05:00$/.test(sevendust.jsonLd.startDate),
    "Sevendust's card and schema say 7:30 PM: " + sevendust?.when);
}

// Dec 30: every count on the page comes from the same list. Two listings
// (Lutz, Sunrise) had no area, so the area counts added to 140 of 142, and the
// FAQ counted families another way (22) than the Family filter (33).
{
  ok(nyeRegionForCity("Lutz") === "tampa-bay" && nyeRegionForCity("Sunrise") === "miami", "Lutz is Tampa Bay and Sunrise is Miami and Fort Lauderdale");
  const lutzId = "fever-new-years-eve-at-main-event-lutz-871576";
  const cm = nyeModel([
    row({ event_id: lutzId, slug: lutzId, event_name: "New Years Eve at Main Event", city: "Lutz", venue: "Main Event Wesley Chapel", start_time: "15:00:00", card_hook: "A family countdown with games." }),
    row({ event_id: "nye-elsewhere-2026", slug: "nye-elsewhere-2026", event_name: "Lake City New Year's Eve Countdown", city: "Lake City", venue: "Olustee Park" }),
    row({ event_id: "nye-adults-2026", slug: "nye-adults-2026", event_name: "Kids Free New Year's Eve Bash", card_hook: "Ages 21+ only, kids stay home.", venue: "The Bar" }),
  ], TODAY, { now: NOW });
  const regionSum = cm.regions.reduce((sum, r) => sum + r.count, 0);
  ok(regionSum + cm.elsewhere.length === cm.all.length, `area counts plus elsewhere add to the total (${regionSum} + ${cm.elsewhere.length} = ${cm.all.length})`);
  ok(cm.all.find((c) => c.id === lutzId)?.region === "tampa-bay", "the Lutz listing counts in Tampa Bay");
  const faq = nyeHubFaq(cm);
  const areaQ = faq.find((item) => /dedicated New Year's Eve/.test(item.q));
  const live = cm.regions.filter((r) => r.hasPage);
  const inGuides = live.reduce((sum, r) => sum + r.count, 0);
  const listed = [...areaQ.a.matchAll(/\((\d+)\)/g)].reduce((sum, m) => sum + Number(m[1]), 0);
  ok(listed === inGuides && new RegExp(cm.all.length === inGuides ? `covering all ${inGuides} verified listings` : `covering ${inGuides} of its ${cm.all.length} verified listings`).test(areaQ.a),
    "the area answer's numbers add up: " + areaQ.a.slice(0, 120));
  ok(cm.all.length === inGuides || new RegExp(`The other ${cm.all.length - inGuides} `).test(areaQ.a), "the area answer names the listings outside the guides");
  const rowsHere = nyeHolidayTicketRows(cm);
  const familyRows = rowsHere.filter((r) => r.family);
  const familyQ = faq.find((item) => /early family/.test(item.q));
  ok(familyQ && new RegExp(`Wayfind lists ${familyRows.length} family plans?`).test(familyQ.a), `the family answer counts the Family filter's ${familyRows.length} listings: ` + familyQ?.a.slice(0, 90));
  ok(cm.all.every((c) => c.family === rowsHere.find((r) => r.id === c.id).family), "card and browse row agree on family for every listing");
  const rowsById = new Map(rowsHere.map((r) => [r.id, r]));
  ok(nyeTopicCards(nyeTopic("family"), cm, rowsById).length === familyRows.length, "the family page lists exactly the Family filter's listings");
  ok(!familyRows.some((r) => r.id === "nye-adults-2026"), "a 21+ listing is never family, even with kid words in it");
  const tampaView = cm.regions.find((r) => r.id === "tampa-bay");
  const tampaFamilyQ = nyeRegionFaq(tampaView, cm).find((item) => /listed for families/.test(item.q));
  const tampaFamily = tampaView.cards.filter((c) => rowsById.get(c.id)?.family).length;
  ok(!tampaFamily || new RegExp(`Wayfind lists ${tampaFamily} family`).test(tampaFamilyQ?.a || ""), `the Tampa Bay family answer matches its ${tampaFamily} family listings`);
}

const full = nyeModel([], TODAY, { now: NOW });
const pages = nyeRegionPageIds(full);
ok(pages.includes("orlando") && pages.includes("miami"), "Orlando and Miami have pages without the curated read");
ok(full.regions.every((r) => r.hasPage === (r.count >= NYE_MIN_REGION_EVENTS)), "hasPage is exactly count >= " + NYE_MIN_REGION_EVENTS);
ok(!nyeModel([], TODAY, { now: NOW, ticketed: [], researched: [] }).regions.find((r) => r.id === "southwest").hasPage, "an area with no listings gets no page");
ok(nyeRegionPageIds(nyeModel([], "2027-01-02", { now: new Date("2027-01-02T15:00:00Z") })).length === 0, "region pages retire after New Year's Day");
ok(new Set(NYE_REGIONS.flatMap((r) => r.cities)).size === NYE_REGIONS.flatMap((r) => r.cities).length, "no city is in two regions");

function railsMatchEdition() {
  const rails = nyeThemedRails(full.all);
  const tampaFireworks = full.all.find((card) => card.id === "tampa-riverwalk-nye-2026");
  const nextEdition = nyeModel([row({ start_date: "2027-12-31" }), row()], "2027-11-30", { now: new Date("2027-11-30T23:00:00Z") });
  const existing = nyeModel([row({
    event_name: "NYE on the Pier", slug: "nye-on-the-pier-st-petersburg-2026",
    city: "St. Petersburg", venue: "Spa Beach Park",
  })], TODAY, { now: NOW });
  const pier = existing.all.filter((c) => c.editionPickId === "st-pete-pier-nye-2026" || c.id === "st-pete-pier-nye-2026");
  const featured = [
    ["downtown", "sarasota-pineapple-drop-2026"], ["beach", "seaside-countdown-2026"],
    ["spectacles", "seaworld-orlando-nye-2026"], ["family", "clearwater-sunset-to-sparkle-2026"],
    ["nightlife", "thornton-park-nye-2026"], ["food", "selby-gardens-nye-gala-2026"],
    ["drops", "key-west-conch-drop-2026"], ["concerts", "eternal-nye-orlando-2026"],
  ];
  return rails.length === featured.length && rails.every((rail, index) => (
    rail.id === featured[index][0] && rail.cards[0]?.id === featured[index][1] && rail.cards.length >= 3
    && new Set(rail.cards.map((card) => card.key)).size === rail.cards.length
  )) && tampaFireworks?.when.includes("Midnight")
    && tampaFireworks.jsonLd.startDate === "2027-01-01T00:00:00-05:00"
    && nextEdition.all.length === 1 && nextEdition.all[0].when.startsWith("Fri, Dec 31")
    && pier.length === 1 && pier[0].source === "curated" && pier[0].rails.includes("downtown")
    && nyeThemedRails([]).length === 0;
}

// 5. Schema list.
const list = nyeItemListSchema(full.all, { siteUrl: "https://www.gowayfind.com", name: "x", url: "https://www.gowayfind.com/new-years-in-florida" });
ok(list.numberOfItems === full.all.length && list.itemListElement.every((li) => li.item["@type"] === "Event" && !li.item["@context"]), "ItemList wraps one Event per listing");

// 6. Wiring: both routes exist, render per request, and the sitemap lists region pages.
const hub = readFileSync(new URL("../app/new-years-in-florida/page.js", import.meta.url), "utf8");
ok(/export const dynamic\s*=\s*"force-dynamic"/.test(hub) && /<NewYearsHolidayBrowse[\s/>]/.test(hub)
  && /<NewYearsEveRails rails=\{rails\}/.test(hub) && railsMatchEdition(),
  "the statewide page renders all eight populated category rails and its searchable statewide listings from the correct dated edition");
const regionPage = new URL("../app/new-years-in-florida/[region]/page.js", import.meta.url);
ok(existsSync(regionPage), "the region route exists");
const rp = readFileSync(regionPage, "utf8");
// After the night (Jan 1 to Nov 14) every area page stays live (scripts/test-nye-after-season.mjs).
ok(/\(!view\.hasPage && !nyeAfterView\(model\.today\)\)\)\s*notFound\(\)/.test(rp) && /strict:\s*true/.test(rp), "a thin region 404s in season and a failed read throws rather than 404ing");
const sm = readFileSync(new URL("../app/sitemap.js", import.meta.url), "utf8");
ok(/nyeRegionPageIds\(/.test(sm) && /\.\.\.nyeRegions/.test(sm), "the sitemap lists region pages by the same rule");

// 7. Event pages link up to their region page (SEO engine 2026-12-06), never to a 404.
{
  const tb = [row({ event_id: "t1", slug: "t1" }), row({ event_id: "t2", slug: "t2", city: "St. Petersburg" }), row({ event_id: "t3", slug: "t3", city: "Clearwater" })];
  const lm = nyeModel(tb, TODAY, { now: NOW, ticketed: [], researched: [] });
  const link = nyeRegionLinkFor(tb[1], lm);
  ok(link && link.href === "/new-years-in-florida/tampa-bay" && link.id === "tampa-bay" && /Tampa Bay$/.test(link.label), "a Dec 31 St. Pete event links the Tampa Bay region page");
  ok(lm.regions.find((r) => r.id === "tampa-bay").hasPage, "control: that region page exists in the same model");
  ok(nyeRegionLinkFor(row({ city: "Kissimmee" }), lm) === null, "a region without its own page in the model gets no link (no 404 link)");
  ok(nyeRegionLinkFor(row({ city: "Atlanta" }), lm) === null, "a city outside every region gets no link");
  ok(nyeRegionLinkFor(row({ subcategory: "college-football", event_name: "ReliaQuest Bowl" }), lm) === null, "a Dec 31 non NYE event gets no link");
  ok(nyeRegionLinkFor(row({ event_status: "cancelled" }), lm) === null, "a cancelled row gets no link");
  ok(nyeRegionLinkFor(row(), { ...lm, degraded: true }) === null && nyeRegionLinkFor(row(), null) === null, "a degraded or missing model gets no link");
  const ep = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
  ok(/nyeRegionLinkFor\(e, await nyePageModel\(\)\)/.test(ep) && /data-wf-nye-region=\{nyeRegionLink\.id\}/.test(ep) && /href=\{NYE_HUB_PATH\}/.test(ep),
    "the event page renders the region link from the shared model plus the hub link");

  // 8. Other event pages in the region point to its NYE page through Dec 31 (SEO engine 2026-12-10).
  const xmas = { event_id: "x1", slug: "x1", event_name: "Holiday Boat Parade", subcategory: "parade", start_date: "2026-12-12", end_date: "2026-12-12", city: "Clearwater", event_status: "scheduled" };
  const next = nyeNextLinkFor(xmas, lm, "2026-12-10");
  ok(next && next.href === "/new-years-in-florida/tampa-bay" && next.id === "tampa-bay" && /^New Year's Eve 2026 in Tampa Bay/.test(next.label),
    "a December Clearwater parade page points to the Tampa Bay NYE page with the searched words");
  ok(nyeNextLinkFor(xmas, lm, "2027-01-01") === null, "no NYE pointer after Dec 31");
  ok(nyeNextLinkFor({ ...xmas, city: "Kissimmee" }, lm, "2026-12-10") === null, "a region without its own page gets no pointer (no 404 link)");
  ok(nyeNextLinkFor({ ...xmas, city: "Atlanta" }, lm, "2026-12-10") === null, "a city outside every region gets no pointer");
  ok(nyeNextLinkFor(tb[1], lm, "2026-12-10") === null, "a Dec 31 NYE row keeps its own region link, not a second pointer");
  ok(nyeNextLinkFor(xmas, { ...lm, degraded: true }, "2026-12-10") === null && nyeNextLinkFor(xmas, null, "2026-12-10") === null && nyeNextLinkFor(xmas, lm, "bad") === null,
    "a degraded or missing model or a bad date gets no pointer");
  ok(/nyeNextLinkFor\(e, await nyePageModel\(\), nyeToday\)/.test(ep) && /!nyeRegionLink && nyeToday\.slice\(5, 7\) === "12"/.test(ep)
    && /data-wf-nye-next=\{nyeNextLink\.id\}/.test(ep), "the event page renders the December NYE pointer from the shared model, only when it has no Dec 31 link");

  // 9. FINISHED event pages carry the same pointer (SEO engine 2026-12-22): after
  // Dec 20 most free search visits land on ended Christmas pages (EndedEvent.js).
  const done = { ...xmas, event_status: "completed", start_date: "2026-12-05", end_date: "2026-12-05" };
  const doneNext = nyeNextLinkFor(done, lm, "2026-12-22");
  ok(doneNext && doneNext.href === "/new-years-in-florida/tampa-bay", "a finished Clearwater parade row gets the Tampa Bay NYE pointer on Dec 22");
  ok(nyeNextLinkFor(done, lm, "2027-01-02") === null, "control: no pointer on a finished page after Dec 31");
  ok(nyeNextLinkFor({ ...done, city: "Kissimmee" }, lm, "2026-12-22") === null, "control: a finished row in a region with no NYE page gets no pointer");
  const endedFn = (ep.match(/async function endedEventPage[\s\S]*?\n}\n/) || [""])[0];
  ok(/nyeNextLinkFor\(ended, await nyePageModel\(\), nyeToday\)/.test(endedFn) && /nyeToday\.slice\(5, 7\) === "12"/.test(endedFn)
    && /<EndedEvent [^>]*nyeNext=\{nyeNextLink\}/.test(endedFn), "the ended page computes the December NYE pointer from the shared model and hands it to EndedEvent");
  const ee = readFileSync(new URL("../app/florida-events/[slug]/EndedEvent.js", import.meta.url), "utf8");
  ok(/nyeNext = null(?:, januaryNext = null)?(?:, stay = null)? \}\)/.test(ee) && /nyeNext && nyeNext\.href \? <a href=\{nyeNext\.href\}[^>]*data-wf-nye-next=\{nyeNext\.id\}/.test(ee),
    "EndedEvent renders the pointer only when page.js hands one in");
}

// Event truth, Slack #ai-agent-handoffs Dec 23: no "TBA" badge where the
// organizer names a time, one occurrence per event, and a curated row with no
// clock takes its matched organizer pick's checked time (asserted on the CALL).
{
  const { withVerifiedEventCorrections } = await import("../lib/verifiedEventCorrections2026.js");
  const DEC = "2026-12-23";
  const NOW_DEC = new Date("2026-12-23T17:00:00Z");
  const pineRow = row({ event_id: "downtown-sarasota-new-years-eve-pineapple-drop-2026", slug: "downtown-sarasota-new-years-eve-pineapple-drop-2026",
    event_name: "Downtown Sarasota New Year's Eve Pineapple Drop", city: "Sarasota", venue: "Selby Five Points Park and Main Street",
    start_time: null, end_date: "2027-01-01", subcategory: "new-years-eve",
    schedule_note: "City calendar lists the listing window as Dec 29, 11 AM to Jan 1, 1 AM; the block party start time on Dec 31 is not printed, so start_time is left null." });
  const fixed = withVerifiedEventCorrections(pineRow);
  ok(fixed.start_time === "13:00" && fixed.end_time === "01:00" && fixed.end_date === "2027-01-01", "Pineapple Drop row reads the Dec 31 1 p.m. to 1 a.m. occurrence");
  ok(/1 to 5 p\.m\./.test(fixed.card_hook) && /1 to 5 p\.m\./.test(fixed.schedule_note) && /11 a\.m\./.test(fixed.schedule_note) && !/Dec 29/.test(fixed.schedule_note),
    "Pineapple Drop keeps the wristband window and the city's 11 a.m. line separate, and drops the multi-day window");
  ok(!/rides? (?:open|start)[^.]*11/i.test(fixed.schedule_note), "the 11 a.m. city line never claims rides open at 11");
  ok(withVerifiedEventCorrections({ ...pineRow, start_date: "2027-12-31" }) === pineRow || withVerifiedEventCorrections({ ...pineRow, start_date: "2027-12-31" }).start_time === null,
    "control: a re-dated row is not corrected");
  // The pick fallback: a curated row with no clock and its matched pick.
  const m = nyeModel([pineRow], DEC, { now: NOW_DEC });
  const pineCard = m.all.find((c) => c.slug === "downtown-sarasota-new-years-eve-pineapple-drop-2026");
  ok(pineCard && pineCard.time === "13:00" && /1pm/.test(pineCard.when), "a curated Pineapple Drop row with no clock shows the organizer pick's 1 p.m.");
  const timedRow = row({ event_id: "x", slug: "x", event_name: "Downtown Sarasota New Year's Eve Pineapple Drop", city: "Sarasota", start_time: "18:00:00" });
  const timedCard = nyeModel([timedRow], DEC, { now: NOW_DEC }).all.find((c) => c.slug === "x");
  ok(timedCard && timedCard.time === "18:00", "control: a stored row time always wins over the pick");
  // Badge clocks for the Tampa Bay cards that read TBA.
  const card = (id) => m.all.find((c) => c.id === id);
  ok(card("tampa-riverwalk-nye-2026")?.badgeTime === "00:00" && card("tampa-riverwalk-nye-2026")?.time === null, "Riverwalk badge is midnight, its start time stays unset");
  ok(card("clearwater-light-it-up-2026")?.badgeTime === "00:00", "Light It Up Clearwater badge is midnight");
  ok(card("discip-ritz-ybor-2026")?.time === "22:00" && /Doors 10pm/.test(card("discip-ritz-ybor-2026").when), "Discip shows doors at 10 p.m.");
  ok(card("busch-gardens-tampa-nye-2026")?.badgeTime === "11:00" && card("busch-gardens-tampa-nye-2026")?.time === null
    && /Fireworks time not posted/.test(card("busch-gardens-tampa-nye-2026").when), "Busch Gardens badge is the 11 a.m. Noon Year's Eve; fireworks time says not posted");
  ok(card("lost-pearl-countdown-2026")?.badgeTime === "12:00" && /not posted departure times/.test(card("lost-pearl-countdown-2026").hook),
    "Cannonball cruise badge is the noon countdown and says departures are not posted");
  ok(card("mote-sea-noon-years-eve-2026")?.badgeTime === null, "control: a listing with no named moment still has no badge clock (TBA)");
  const dave = withVerifiedEventCorrections(row({ slug: "fever-new-years-eve-at-dave-tampa-864995", start_time: null }));
  ok(dave.start_time === "16:00" && /4 to 7 p\.m\./.test(dave.card_hook) && /9 p\.m\. to 1 a\.m\./.test(dave.card_hook), "Dave & Buster's Tampa shows both sessions");
  // Waterside and Predalina.
  const ws = card("waterside-place-nye-2026");
  ok(ws?.rails?.includes("family") && /one midnight drone show/.test(ws.hook) && /6:30 p\.m\. to 1:30 a\.m\./.test(ws.hook) && !/free admission/i.test(ws.hook) && ws.price == null,
    "Waterside is family tagged, has one midnight drone show and the trolley tip, and claims no free admission");
  const pr = card("predalina-nye-2026");
  ok(/5 to 8 p\.m\./.test(pr?.hook) && /9 p\.m\./.test(pr.hook) && /Dusk seating 5pm · Countdown seating 9pm/.test(pr.when) && pr.price == null,
    "Predalina labels the 5 p.m. and 9 p.m. seatings separately, with no price");
  const bsp = withVerifiedEventCorrections(row({ slug: "light-up-bsp-2026", start_date: "2026-12-18", end_date: "2026-12-31" }));
  ok(/outside the gates/.test(bsp.parking_tip) && /\$10/.test(bsp.parking_tip) && /closes at 8 p\.m\./.test(bsp.schedule_note), "Light Up BSP carries the parking split and the 8 p.m. entry cutoff");
  // The rendered badge uses the badge clock.
  const listing = readFileSync(new URL("../app/components/NewYearsEveListings.js", import.meta.url), "utf8");
  ok(/eventClockLabel\(card\.time \|\| card\.badgeTime\)/.test(listing) && /badgeTime === "00:00" \? "Midnight"/.test(listing),
    "the card badge reads the badge clock when there is no start time, and midnight reads Midnight");
  // A name made only of NYE words never matches an organizer pick (Dave & Buster's took Arnez J.'s card, Dec 24).
  const daveRow = row({ event_id: "fever-new-years-eve-at-dave-tampa-864995", slug: "fever-new-years-eve-at-dave-tampa-864995",
    event_name: "New Year's Eve at Dave & Buster's", city: "Tampa", venue: "Dave & Buster's Tampa", start_time: null });
  const dm = nyeModel([daveRow], DEC, { now: NOW_DEC });
  const daveCard = dm.all.find((c) => c.slug === daveRow.slug);
  ok(daveCard && !daveCard.editionPickId && daveCard.time === null, "Dave & Buster's is not matched to another Tampa pick by a generic name");
  ok(dm.all.some((c) => c.id === "arnez-j-funny-bone-nye-2026"), "Arnez J.'s card stays listed next to Dave & Buster's");
  ok(daveCard && withVerifiedEventCorrections(daveRow).start_time === "16:00", "control: Dave & Buster's own corrected 4 p.m. comes from its row");
  ok(m.all.find((c) => c.slug === "downtown-sarasota-new-years-eve-pineapple-drop-2026")?.editionPickId === "sarasota-pineapple-drop-2026",
    "control: a distinctive name still matches its organizer pick");
  // Sort: a midnight badge sorts after the night's timed listings, a noon badge at noon.
  const tb = m.all.filter((c) => c.region === "tampa-bay");
  const idx = (id) => tb.findIndex((c) => c.id === id);
  ok(idx("tampa-riverwalk-nye-2026") > idx("pirate-water-taxi-fireworks-cruise-2026") && idx("lost-pearl-countdown-2026") < idx("pirate-water-taxi-fireworks-cruise-2026"),
    "midnight badges sort last in the night and the noon countdown sorts at noon");
  const ce = readFileSync(new URL("../lib/curatedEvents.js", import.meta.url), "utf8");
  ok(/withVerifiedEventCorrections\(withVerifiedNyeSchedule\(/.test(ce), "curated rows pass through the verified corrections on every surface");
}

// Speed (2026-12-26): the themed rails sit below the ticket picks, so no rail
// photo may load eagerly (13 raw 1280px preloads, ~2 MB, in the Dec 25 phone
// lab), and photos go through /_next/image with the raw file as the retry.
{
  const railsSrc = readFileSync(new URL("../app/components/NewYearsEveRails.js", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  ok(/<RailCard[\s/>]/.test(railsSrc) && (railsSrc.match(/eagerMedia=\{/g) || []).length === 1, "control: the NYE rail card passes eagerMedia exactly once");
  ok(/eagerMedia=\{false\}/.test(railsSrc) && /mediaPriority="low"/.test(railsSrc), "NYE rail photos are lazy and low priority");
  ok(/optimizeCardPhotoSrc\(image,/.test(railsSrc) && /photo=\{optImage \|\| null\}/.test(railsSrc) && /photoFallback=\{rawImageFallback\}/.test(railsSrc),
    "NYE rail photos are resized by /_next/image with the raw photo as the one retry");
}

// Organizer-billed New Year's shows (2026-12-26). Grahame Lesh & Friends at The
// Parker was missing from all 18 New Year's pages: its stored name and
// subcategory say nothing about New Year's, though the venue sells the Dec 31
// show as one. The card must carry the Dec 31 clock (9 PM, not the first
// night's 8 PM) and sell the Dec 31 Ticketmaster night, never Dec 30.
{
  const lesh = (over = {}) => row({
    event_id: "grahame-lesh-and-friends-fort-lauderdale-2026", slug: "grahame-lesh-and-friends-fort-lauderdale-2026",
    event_name: "Grahame Lesh & Friends featuring The Wolfpack! (Fort Lauderdale)", start_date: "2026-12-30", end_date: "2026-12-31",
    start_time: "20:00:00", city: "Fort Lauderdale", venue: "Lillian S. Wells Hall at The Parker", category: "music", subcategory: "concert",
    is_free: false, card_hook: "Two nights at The Parker.", occurrence_dates: ["2026-12-30", "2026-12-31"], ...over,
  });
  ok(isNyeCuratedRow(lesh()), "an organizer-billed New Year's show with a plain name is kept");
  ok(!isNyeCuratedRow(lesh({ slug: "some-other-concert-2026", event_id: "some-other-concert-2026" })), "control: the same row under another slug is still refused");
  ok(!isNyeCuratedRow(lesh({ occurrence_dates: ["2026-12-30"] })), "a verified show with no Dec 31 night is refused");
  ok(!isNyeCuratedRow(lesh({ end_date: "2026-12-30", occurrence_dates: null })), "a run that ends before Dec 31 is refused");
  ok(!isNyeCuratedRow(lesh({ event_status: "cancelled" })), "a cancelled verified show is refused");
  ok(!isNyeCuratedRow(lesh(), "2027-12-31"), "the 2026 verification does not carry into another year");
  const day = "2026-12-27";
  const lm = nyeModel([lesh()], day, { now: new Date("2026-12-27T15:00:00Z") });
  const card = lm.all.find((c) => c.slug === "grahame-lesh-and-friends-fort-lauderdale-2026");
  ok(card, "the show is on the New Year's model");
  ok(card.time === "21:00" && card.when === "Thu, Dec 31 · 9pm", "the card shows the Dec 31 start (9 PM), not the first night's 8 PM: " + card.when);
  const dest = new URL("https://x" + card.ticket.href);
  ok(card.ticket.href.startsWith("/api/ticketmaster/go?") && card.ticket.rel.includes("sponsored") && dest.searchParams.get("surface") === "nye_hub",
    "the ticket button leaves through /api/ticketmaster/go on the nye_hub surface");
  ok(/12-31-2026/.test(decodeURIComponent(card.ticket.href)) && !/12-30-2026/.test(decodeURIComponent(card.ticket.href)),
    "the button sells the Dec 31 night, never Dec 30");
  ok(card.detailHref === "/florida-events/grahame-lesh-and-friends-fort-lauderdale-2026", "the card links the event page");
  const plain = nyeModel([row()], day, { now: new Date("2026-12-27T15:00:00Z") }).all.find((c) => c.id === "nye-test-2026");
  ok(plain.time === "20:00" && plain.when === "Thu, Dec 31 · 8pm", "control: an ordinary row keeps its own stored clock");
}

console.log(`test-new-years-eve: OK (${n} assertions, ${NYE_TICKETED_2026.length} ticketed listings, ${pages.length} region pages without the curated read)`);
