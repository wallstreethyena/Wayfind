#!/usr/bin/env node
// Ticketmaster /dam/c/ URLs are generic classification fallbacks, not a photo
// of the event. City event cards must drop them and paint the no-photo tile.
// Real /dam/a/ event art stays.
import assert from "node:assert/strict";
import {
  isPlaceholderTmUrl,
  pickTicketmasterDetailImage,
  pickTicketmasterFeedImages,
  stripPlaceholderTicketmasterImages,
  usableTicketmasterImages,
} from "../lib/ticketmasterEventImage.js";
import { processEvents } from "../lib/eventsPipeline.js";
import { cachedTicketmasterEventFromRows } from "../lib/eventResolve.js";
import { eventPlaceholder } from "../lib/eventPlaceholder.js";

let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed += 1; };

// The 12 live fallback URLs from the 2026-12-27 city-page audit.
const AUDIT_FALLBACKS = [
  "https://s1.ticketm.net/dam/c/03e/e15ef00f-2c87-4421-ae61-d740851a703e_105891_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/07d/fda8c807-42eb-4b81-9f16-f3a8367e107d_106371_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/8cf/a6653880-7899-4f67-8067-1f95f4d158cf_124761_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/393/b74d3ddc-a5f3-4e09-a801-89c36b774393_106071_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/797/5e693c26-2881-4776-8f0c-3aa94bfa3797_106511_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/fbc/b293c0ad-c904-4215-bc59-8d7f2414dfbc_106141_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/060/c5c08e7a-9912-456c-a060-2758be94e060_105881_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/f51/ee785ed6-f806-4195-98f4-69f67e09df51_106201_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/fef/a5895556-5919-447a-8f10-1d93dd157fef_105821_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/bea/03d47f66-d37b-4aca-aa17-0135be64dbea_105801_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/677/c58dd0af-cda8-49b2-bdaf-068540c3a677_106541_TABLET_LANDSCAPE_16_9.jpg",
  "https://s1.ticketm.net/dam/c/cf0/e3e32db3-adac-486f-b78d-7c8857f8bcf0_106191_TABLET_LANDSCAPE_16_9.jpg",
];
const REAL = "https://s1.ticketm.net/dam/a/abc/real-event_TABLET_LANDSCAPE_16_9.jpg";
const EVENTBRITE = "https://img.evbuc.com/real-event.jpg";

ok(AUDIT_FALLBACKS.length === 12, "audit listed 12 unique /dam/c/ fallback URLs");
for (const url of AUDIT_FALLBACKS) {
  ok(isPlaceholderTmUrl(url) === true, `rejects generic fallback ${url}`);
}
ok(isPlaceholderTmUrl(REAL) === false, "a /dam/a/ event photo is not a fallback");
ok(isPlaceholderTmUrl(EVENTBRITE) === false, "a non-Ticketmaster URL is not a Ticketmaster fallback");
ok(isPlaceholderTmUrl("") === false && isPlaceholderTmUrl(null) === false, "empty image is not classified as a fallback URL");

ok(usableTicketmasterImages(AUDIT_FALLBACKS.map((url) => ({ url, ratio: "16_9", width: 1024 }))).length === 0,
  "a payload of only /dam/c/ images yields no usable art");
ok(usableTicketmasterImages([{ url: REAL, ratio: "16_9", width: 1024 }, { url: AUDIT_FALLBACKS[0], ratio: "16_9", width: 2048 }]).map((i) => i.url).join() === REAL,
  "usableTicketmasterImages keeps the real photo and drops the fallback");

const onlyFallback = pickTicketmasterFeedImages(AUDIT_FALLBACKS.map((url) => ({ url, ratio: "16_9", width: 1024, height: 576 })));
ok(onlyFallback.image === null && onlyFallback.thumb === null && onlyFallback.imageVariants.length === 0,
  "feed pick of only /dam/c/ art returns no image, so the card can paint the tile");

const mixed = pickTicketmasterFeedImages([
  { url: AUDIT_FALLBACKS[0], ratio: "16_9", width: 2048, height: 1152 },
  { url: "https://s1.ticketm.net/dam/a/abc/real_640.jpg", ratio: "16_9", width: 640, height: 360 },
  { url: REAL, ratio: "16_9", width: 1024, height: 576 },
]);
ok(mixed.image === REAL, `mixed payload keeps the real 1024px /dam/a/ hero, got ${mixed.image}`);
ok(mixed.thumb === "https://s1.ticketm.net/dam/a/abc/real_640.jpg", "mixed payload keeps the real card thumb");
ok(mixed.imageVariants.every((v) => !isPlaceholderTmUrl(v.url)), "imageVariants never carry a /dam/c/ URL");

ok(pickTicketmasterDetailImage([
  { url: AUDIT_FALLBACKS[1], ratio: "16_9", width: 2048 },
  { url: REAL, ratio: "16_9", width: 1024 },
]) === REAL, "detail pick skips the fallback and keeps the real photo");
ok(pickTicketmasterDetailImage(AUDIT_FALLBACKS.map((url) => ({ url, ratio: "16_9", width: 1024 }))) === null,
  "detail pick of only fallbacks returns null");

const stripped = stripPlaceholderTicketmasterImages({
  id: "tm_x",
  image: AUDIT_FALLBACKS[0],
  thumb: AUDIT_FALLBACKS[0],
  imageVariants: [{ url: AUDIT_FALLBACKS[0] }, { url: REAL }],
});
ok(stripped.image === null && stripped.thumb === null, "cached fallback image/thumb are cleared");
ok(stripped.imageVariants.length === 1 && stripped.imageVariants[0].url === REAL, "cached variants keep the real photo");

const kept = stripPlaceholderTicketmasterImages({ id: "tm_y", image: REAL, thumb: REAL, imageVariants: [{ url: REAL }] });
ok(kept.image === REAL && kept.thumb === REAL, "a real Ticketmaster photo is left intact");
const other = stripPlaceholderTicketmasterImages({ id: "eb_1", source: "Eventbrite", image: EVENTBRITE, thumb: EVENTBRITE });
ok(other.image === EVENTBRITE, "a non-fallback URL from another provider is left intact");

const NOW = new Date("2026-12-27T17:00:00Z");
const pipeline = processEvents([{
  provider: "Ticketmaster",
  configured: true,
  events: [{
    id: "tm_fallback", name: "Mystic Pizza (Touring)", date: "2027-01-06", time: "19:00",
    venue: "Van Wezel Performing Arts Hall", city: "Sarasota", lat: 27.33, lng: -82.54,
    segment: "Arts & Theatre", genre: "Theatre", image: AUDIT_FALLBACKS[7], thumb: AUDIT_FALLBACKS[7],
    imageVariants: [{ url: AUDIT_FALLBACKS[7], ratio: "16_9", width: 1024, height: 576 }],
    url: "https://www.ticketmaster.com/event/Z7r9jZ1AA761d", ticketed: true, source: "Ticketmaster", status: "",
  }, {
    id: "tm_real", name: "Real Art Night", date: "2027-01-07", time: "20:00",
    venue: "Van Wezel Performing Arts Hall", city: "Sarasota", lat: 27.33, lng: -82.54,
    segment: "Music", genre: "Rock", image: REAL, thumb: REAL,
    url: "https://www.ticketmaster.com/event/REAL1", ticketed: true, source: "Ticketmaster", status: "",
  }],
}], { lat: 27.33, lng: -82.54, radius: 60, city: "Sarasota, FL", now: NOW });
const fallbackCard = pipeline.events.find((e) => e.id === "tm_fallback");
const realCard = pipeline.events.find((e) => e.id === "tm_real");
ok(fallbackCard && fallbackCard.image == null && fallbackCard.thumb == null, "pipeline output drops the live Mystic Pizza fallback");
ok(realCard && realCard.image === REAL, "pipeline output keeps a real /dam/a/ photo");
ok(eventPlaceholder(fallbackCard.segment, fallbackCard).label, "a stripped card still has a designed tile label");

const cached = cachedTicketmasterEventFromRows([{
  v: [{
    id: "tm_cached_fallback", name: "Cached Fallback Show", date: "2099-09-19", time: "19:00:00",
    source: "Ticketmaster", url: "https://www.ticketmaster.com/event/CACHED1",
    image: AUDIT_FALLBACKS[2], thumb: AUDIT_FALLBACKS[2],
  }],
}], "tm_cached_fallback", new Date("2026-09-19T12:00:00Z"));
ok(cached && cached.image == null, "detail cache lookup strips a stored /dam/c/ image");

console.log(`test-ticketmaster-placeholder-images: OK — ${passed} assertions (12 audit fallbacks rejected; real /dam/a/ and other-provider URLs kept)`);
