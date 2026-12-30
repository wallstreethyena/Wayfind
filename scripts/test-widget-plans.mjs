#!/usr/bin/env node
// scripts/test-widget-plans.mjs: the feed behind the iPhone Home Screen widget
// (lib/widgetPlans.js), EXECUTED on fixed rows and a fixed clock.
import { existsSync, readFileSync } from "node:fs";
import { isAllowedLicense } from "../lib/photoRights.js";
import { WIDGET_VENUE_PHOTOS, licensedVenuePhoto } from "../lib/widgetVenuePhotos.js";
import { buildWidgetPlans, widgetCenter, widgetPhoto, handleWidgetPlans, WIDGET_LIMIT } from "../lib/widgetPlans.js";

let n = 0;
const ok = (c, m) => { if (!c) { console.error("test-widget-plans: FAIL: " + m); process.exit(1); } n += 1; };
const NOW = new Date("2026-12-24T23:00:00Z"); // 6 PM in Florida
const ev = (slug, o = {}) => ({ slug, event_name: "Event " + slug, venue: "Van Wezel", city: "Sarasota", state: "FL", lat: 27.33, lng: -82.54, start_date: "2026-12-25", event_status: "scheduled", verification_confidence: "high", official_url: "https://example.org/" + slug, last_verified_at: "2026-12-23T00:00:00Z", editorial_score: 7, source_tier: 1, card_hook: "A good night out.", ticket_status: "on_sale", tags: [], category: "festival", ...o });
const here = widgetCenter("27.3", "-82.5");
const plans = (rows, center = here) => buildWidgetPlans(rows, center, NOW).plans;
const slugs = (...rows) => plans(rows).map((p) => p.slug).join();

ok(here.located && here.lat === 27.3, "a Florida point is used");
ok(!widgetCenter("40.7", "-74").located && widgetCenter("40.7", "-74").name === "Sarasota", "New York falls back to Sarasota");
for (const bad of [[null, null], ["", ""], ["x", "1"], ["999", "1"]]) ok(!widgetCenter(...bad).located, "bad point refused: " + bad);
ok(slugs(ev("a")) === "a", "positive control: an ordinary event is shown");
ok(slugs(ev("later", { start_date: "2026-12-26" }), ev("tonight", { start_date: "2026-12-24", start_time: "19:00", end_time: "21:00" }), ev("tomorrow")) === "tonight,tomorrow,later", "tonight, then tomorrow, then later");
ok(slugs(ev("over", { start_date: "2026-12-24", start_time: "14:00", end_time: "16:00" })) === "", "a show that is over is gone");
ok(slugs(ev("sold", { event_status: "sold_out" }), ev("off", { event_status: "canceled" }), ev("ga", { state: "GA" }), ev("far", { lat: 25.76, lng: -80.19 }), ev("nowhere", { lat: null, lng: null })) === "", "sold out, cancelled, out of state, far and unplaced events never show");
ok(slugs(ev("run", { start_date: "2026-12-01", end_date: "2027-01-05" })) === "", "a long run with unconfirmed nights is never promised for tonight");
ok(slugs(ev("listed", { start_date: "2026-12-01", end_date: "2027-01-05", occurrence_dates: ["2026-12-01", "2026-12-26"] })) === "listed" && plans([ev("listed", { start_date: "2026-12-01", end_date: "2027-01-05", occurrence_dates: ["2026-12-01", "2026-12-26"] })])[0].day === "2026-12-26", "a listed night shows on that night");
ok(slugs(ev("low", { editorial_score: 6, lat: 27.3, lng: -82.5 }), ev("best", { editorial_score: 9 })) === "best,low", "same day: Wayfind's own score first");
ok(plans([ev("x1", { event_name: "Same" }), ev("x2", { event_name: "Same" })]).length === 1, "one name once");
ok(plans(Array.from({ length: 30 }, (_, i) => ev("n" + i))).length === WIDGET_LIMIT, "bounded");
const t = plans([ev("t", { start_time: "19:30", end_time: "21:00" })])[0];
ok(t.startsAt === Date.parse("2026-12-26T00:30:00Z") && t.endsAt === Date.parse("2026-12-26T02:00:00Z"), "times are Florida times");
ok(!/commission|ticket_url|http/i.test(JSON.stringify({ ...t, photo: null })), "no partner link or commission in the feed");
ok(plans([ev("c", { event_name: "Nutcracker (Sarasota)" })])[0].name === "Nutcracker" && plans([ev("d", { event_name: "Lights (The Ringling)" })])[0].name === "Lights (The Ringling)", "only the event's own town is dropped from its name");
const selby = widgetPhoto({ slug: "selby-gardens-lights-in-bloom-2026" });
ok(selby && /CC BY-SA 4\.0$/.test(selby.credit) && selby.src.startsWith("https://www.gowayfind.com/_next/image?"), "an openly licensed photo is shown with author and licence");
ok(widgetPhoto({ slug: "westshore-marina-sunday-market-2026-12-27" })?.credit === "tampabaymarkets.com", "a venue's own photo, directed by the owner for that event, is shown");
ok(widgetPhoto({ slug: "utc-holidays-2026" }) === null, "a stored photo with no permission on record is not shown");
ok(widgetPhoto({ slug: "no-such-event", hero_image: "/api/photo?place=x" }) === null, "a Google photo never reaches the widget, and nothing stands in for a missing one");
ok(/^Murphy · CC BY-SA 4\.0$/.test(widgetPhoto({ slug: "x", venue: "Van Wezel Performing Arts Hall", city: "Sarasota" })?.credit || ""), "a show with no photo of its own stands on its venue's licensed photo");
ok(widgetPhoto({ slug: "x", venue: "Van Wezel Performing Arts Hall", city: "Tampa" }) === null && widgetPhoto({ slug: "x", venue: "Pier 600", city: "Clearwater" }) === null, "never another city's place, never half a name");
for (const p of WIDGET_VENUE_PHOTOS) ok(existsSync(new URL("../public" + p.src, import.meta.url)) && isAllowedLicense(p.license) && readFileSync(new URL("../public/places/CREDITS.md", import.meta.url), "utf8").includes(p.src.replace("/places/", "")), p.src + " exists, is openly licensed and is in the credits file");
const free = (o) => ({ url: "https://abc.supabase.co/storage/v1/render/image/public/place-photos/A/b.jpg?width=640", license: "cc-by-sa-4.0", attributionText: "Ann Lee, CC BY SA 4.0, via Wikimedia Commons", ...o });
ok(licensedVenuePhoto(free({})).src === "https://abc.supabase.co/storage/v1/object/public/place-photos/A/b.jpg", "a licensed photo from the vault is used");
// 2026-12-30: vault photos are served resized through Wayfind's own /_next/image
// (lib/photoVault.js). The widget still gets the plain vault file.
const optimized = "https://www.gowayfind.com/_next/image?url=" + encodeURIComponent("https://abc.supabase.co/storage/v1/object/public/place-photos/A/b.jpg") + "&w=640&q=75";
ok(licensedVenuePhoto(free({ url: optimized })).src === "https://abc.supabase.co/storage/v1/object/public/place-photos/A/b.jpg", "a vault photo served through /_next/image is unwrapped to the plain vault file");
ok(licensedVenuePhoto(free({ url: "https://www.gowayfind.com/_next/image?url=" + encodeURIComponent("https://evil.example/x.jpg") + "&w=640&q=75" })) === null, "an /_next/image wrapper around a foreign host is refused");
for (const bad of [{ license: "All rights reserved" }, { license: "cc-by-nc-2.0" }, { attributionText: "" }, { url: "https://upload.wikimedia.org/a.jpg" }, { url: "https://www.gowayfind.com/api/photo?place=x" }, { url: "https://abc.supabase.co/storage/v1/object/public/place-photos/A/b.svg" }]) ok(licensedVenuePhoto(free(bad)) === null, "refused: " + JSON.stringify(bad));
const req = new Request("https://www.gowayfind.com/api/widget/plans?lat=27.3&lng=-82.5");
const down = await handleWidgetPlans(req, { readEvents: async () => { throw new Error("db"); }, now: NOW });
ok(down.status === 503, "an outage is an error, not an empty week");
const up = await (await handleWidgetPlans(req, { readEvents: async () => [ev("a")], now: NOW })).json();
ok(up.v === 1 && up.plans.length === 1 && up.area, "the shape the app decodes");
const bare = (o) => ev("v1", { venue: "Hall", place_id: "ChIJabcdefghijklmnop", ...o });
let asked = 0;
const withPhoto = await (await handleWidgetPlans(req, { readEvents: async () => [bare({}), bare({ slug: "v2", event_name: "Two" })], readPhoto: async ({ placeId }) => { asked += 1; return placeId === "ChIJabcdefghijklmnop" ? free({}) : null; }, now: NOW })).json();
ok(asked === 1 && withPhoto.plans.every((p) => p.photo.credit === "Ann Lee · CC BY-SA 4.0"), "each venue is read once and carries its credit");
const failed = await handleWidgetPlans(req, { readEvents: async () => [bare({})], readPhoto: async () => { throw new Error("db"); }, now: NOW });
ok(failed.status === 200 && (await failed.json()).plans[0].photo === null, "a failed photo read never costs the event");
console.log(`test-widget-plans: OK (${n} checks)`);
