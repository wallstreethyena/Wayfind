#!/usr/bin/env node
// scripts/test-newsletter.mjs — locks the weekly things-to-do email
// (owner order 2026-11-27). Executes the real modules, not regexes, where it
// can; a positive and a negative control per rule.
//
//   1. the send gate: WEEKLY_EMAIL_ENABLED !== "1" returns before ANY network
//      call (fetch is trapped), and with the flag on it does reach the network
//   2. the template: no dashes in copy, unsubscribe link + postal address +
//      why-you-got-this in BOTH html and text, ticket links only through our
//      own /api/<provider>/go redirects, null when nothing real is on
//   3. input rules: email/region/return-path/token validation
//   4. the signup form: plain server form (no "use client"), posts to the
//      subscribe route, carries the honeypot and the consent words
//   5. wiring: middleware guards the subscribe route but NOT unsubscribe (mail
//      apps one-click cross site), the cron is scheduled, the migration turns
//      RLS on and grants anon/authenticated nothing
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(path.join(REPO, p), "utf8");
let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };

const NL = await import(path.join(REPO, "lib/newsletter.js"));

// ── 3. input rules ─────────────────────────────────────────────────────────
ok(NL.isValidEmail("reader@example.com"), "valid email rejected");
ok(!NL.isValidEmail("not-an-email"), "invalid email accepted");
ok(!NL.isValidEmail("a b@example.com"), "email with a space accepted");
ok(NL.normalizeEmail("  Reader@Example.COM ") === "reader@example.com", "email not normalized");
ok(NL.normalizeRegion("Tampa") === "tampa" && NL.normalizeRegion("atlantis") === null, "region normalization wrong");
ok(NL.safeReturnPath("/florida-events/x") === "/florida-events/x", "same-site path rejected");
for (const bad of ["//evil.com", "https://evil.com", "/\\evil", "javascript:alert(1)", ""]) ok(NL.safeReturnPath(bad) === "/", `unsafe return path kept: ${bad}`);
ok(NL.isUnsubscribeToken("a".repeat(64)) && !NL.isUnsubscribeToken("a".repeat(63)) && !NL.isUnsubscribeToken("G".repeat(64)), "token check wrong");
ok(NL.isoWeek(new Date("2026-11-27T12:00:00Z")) === "2026-W48", "iso week wrong");
ok(NL.regionForCity("st-petersburg") === "tampa" && NL.regionForCity("naples") === "fort-myers" && NL.regionForCity("hawaii") === null, "city to region wrong");
ok(NL.regionForCity("tampa-bay") === "tampa" && NL.regionForCity("florida") === null, "guide area names (\"Tampa Bay\") must map; a statewide guide must not");
ok(NL.regionForEvent({ state: "FL", county: "Sarasota County", city: "Sarasota" }) === "sarasota", "event to region wrong");
ok(NL.regionForEvent({ state: "TX", city: "Austin" }) === null, "out of state event got a region");
ok(NL.noDashes("Open 5–9 PM — come early - fun") === "Open 5 to 9 PM, come early, fun", "noDashes wrong: " + NL.noDashes("Open 5–9 PM — come early - fun"));

// ── 2. the template ───────────────────────────────────────────────────────
const { weekendRegionByKey } = await import(path.join(REPO, "lib/regionalWeekend.js"));
const region = weekendRegionByKey("tampa");
const base = {
  region, window: { start: "2026-11-27", end: "2026-11-29" }, siteUrl: "https://www.gowayfind.com", week: "2026-W48",
  unsubscribeUrl: "https://www.gowayfind.com/unsubscribe?t=" + "b".repeat(64),
  webUrl: "https://www.gowayfind.com/email/weekly/tampa",
};
// Every pick in the email carries a real photo (owner 2026-11-28).
const PH = (alt) => ({ src: "https://abc.supabase.co/storage/v1/render/image/public/place-photos/x/y.jpg?width=152&height=152&resize=cover&quality=75", wide: "https://abc.supabase.co/storage/v1/render/image/public/place-photos/x/y.jpg?width=1120&height=560&resize=cover&quality=72", alt, credit: "Jane Doe, CC BY SA 4.0" });
const issue = NL.buildWeeklyIssue({
  ...base,
  events: [
    { label: "Wayfind pick", name: "Holiday Lights — Night Market", day: "2026-11-28", where: "Curtis Hixon Park, Tampa", cost: "", detailsHref: "/florida-events/holiday-lights", ticket: { href: "/api/commerce/go?provider=x&offer=1&surface=weekly_email", label: "Get tickets" }, photo: { ...PH("Curtis Hixon Park"), src: PH("x").wide } },
    { label: "Free admission", name: "Parade", day: "2026-11-29", where: "Downtown", cost: "Free admission", detailsHref: "/florida-events/parade", ticket: { href: "https://partner.example.com/buy", label: "Get tickets" }, photo: { ...PH("Downtown"), src: PH("x").wide } },
  ],
  places: { eat: [{ name: "Cafe One", where: "Tampa", score: "9.1", href: "/places/abc", photo: PH("Cafe One, Tampa") }], drink: [], explore: [] },
});
ok(issue && issue.subject && issue.html && issue.text, "issue not built");
const visibleText = (h) => h.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
ok(!/[–—]/.test(issue.subject + visibleText(issue.html) + issue.text), "issue copy carries a dash");
for (const [k, body] of [["html", issue.html], ["text", issue.text]]) {
  ok(body.includes("unsubscribe?t=" + "b".repeat(64)), `${k}: unsubscribe link missing`);
  ok(body.includes("6547 Midnight Pass Rd"), `${k}: postal address missing`);
  ok(/signed up for Wayfind's weekly email|signed up for Wayfind&#39;s weekly email/.test(body), `${k}: why-you-got-this line missing`);
}
ok(issue.html.includes("/api/commerce/go?provider=x"), "our redirect ticket link missing");
// A card whose label already says the price ("Free admission") does not repeat it.
ok((visibleText(issue.html).match(/Free admission/gi) || []).length === 1, "html repeats a cost that the label already says");
ok((issue.text.match(/Free admission/gi) || []).length === 1, "text repeats a cost that the label already says");
ok(!issue.html.includes("partner.example.com") && !issue.text.includes("partner.example.com"), "a raw partner URL reached the email");
ok(/utm_medium=weekly_email/.test(issue.html) && !/api\/commerce\/go\?[^"]*utm_/.test(issue.html), "UTM rules wrong (our pages tagged, redirects untouched)");
// Owner 2026-11-28: "that is not my logo". The header carries his white logo
// (brand vault id wayfind-logo-white), byte for byte, on a dark background,
// and a weekend in the Christmas window wears the site's Christmas colors.
{
  const fs = await import("node:fs");
  const man = JSON.parse(fs.readFileSync(new URL("../public/brand/wayfind/manifest.json", import.meta.url), "utf8"));
  const logo = man.assets.find((a) => a.id === "wayfind-logo-white");
  ok(logo && logo.original === true && logo.path === NL.NEWSLETTER_LOGO.path, "email logo is not the owner's original white logo from the vault");
  ok(Math.abs(NL.NEWSLETTER_LOGO.width / NL.NEWSLETTER_LOGO.height - logo.width / logo.height) < 0.05, "email logo shown at the wrong shape");
  ok(issue.html.includes(`${NL.NEWSLETTER_LOGO.path}" width="${NL.NEWSLETTER_LOGO.width}" height="${NL.NEWSLETTER_LOGO.height}" alt="Wayfind"`), "logo tag lost its size or alt");
  ok(!/wayfind-logo-tagline-black|derived\/wayfind-logo/.test(issue.html), "the old black logo is back in the email");
  ok(/<body bgcolor="#[0-9A-F]{6}"/.test(issue.html) && !/<body[^>]*background:#fff/i.test(issue.html), "email body is not dark (the white logo would vanish)");
  ok(NL.issueTheme("2026-11-27").key === "christmas" && NL.issueTheme("2026-12-31").key === "christmas", "Christmas weeks lost the Christmas look");
  ok(NL.issueTheme("2027-01-02").key === "wayfind" && NL.issueTheme("2026-11-07").key === "wayfind", "the Christmas look leaks outside the season");
  // Festive through photos, gold and a string of real twinkling lights (an
  // animated GIF Wayfind made, which Gmail and Apple Mail play); no emoji in
  // the subject (owner 2026-11-28: it must never read like a scam email).
  ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(issue.subject) && /Your Christmas weekend in Tampa Bay/.test(issue.html), "a Christmas week issue is not festive, or its subject carries an emoji");
  const fs2 = await import("node:fs");
  const gif = fs2.readFileSync(new URL("../public" + NL.EMAIL_LIGHTS.path, import.meta.url));
  const frames = (gif.toString("latin1").match(/\x21\xF9\x04/g) || []).length;
  ok(gif.subarray(0, 6).toString("latin1") === "GIF89a" && frames >= 8 && gif.length < 200 * 1024 && gif.readUInt16LE(6) === NL.EMAIL_LIGHTS.width * 2, `the lights GIF is missing, not animated, too heavy or the wrong size (${frames} frames, ${gif.length} bytes)`);
  ok(issue.html.includes(`${NL.EMAIL_LIGHTS.path}" width="${NL.EMAIL_LIGHTS.width}" height="${NL.EMAIL_LIGHTS.height}" alt="`), "Christmas lights strip missing from the Christmas issue");
  const off = NL.buildWeeklyIssue({ ...base, window: { start: "2027-01-08", end: "2027-01-10" }, events: [], places: { eat: [{ name: "X", href: "/places/x", score: "9.0", photo: PH("X") }] } });
  ok(off && !off.subject.includes("🎄") && !/Christmas/.test(off.html) && !off.html.includes(NL.EMAIL_LIGHTS.path), "a January issue still says Christmas");
  // 2026-12-30: the January hero names Weedon Island (St. Petersburg), so only
  // the Tampa Bay issue opens on it; every other region opens on its own first
  // explore place photo, captioned and linked, and that place is not repeated.
  const weedon = NL.EMAIL_PHOTOS.hero.wayfind;
  const jan = { ...base, window: { start: "2027-01-01", end: "2027-01-03" }, events: [], week: "2026-W53" };
  const tampaJan = NL.buildWeeklyIssue({ ...jan, places: { eat: [{ name: "X", href: "/places/x", score: "9.0", photo: PH("X") }] } });
  ok(tampaJan.html.includes(weedon.src.replace(/&/g, "&amp;")), "the Tampa Bay January issue lost its Weedon Island hero");
  const miamiJan = NL.buildWeeklyIssue({ ...jan, region: weekendRegionByKey("miami"), places: {
    eat: [{ name: "Cafe", where: "Miami", href: "/places/cafe", score: "9.0", photo: { ...PH("Cafe, Miami"), wide: "https://www.gowayfind.com/api/vault-crop?p=cafe&s=1120x560" } }],
    explore: [{ name: "South Pointe Park", where: "Miami Beach", href: "/places/south-pointe", score: "9.6", photo: { ...PH("South Pointe Park, Miami Beach"), wide: "https://www.gowayfind.com/api/vault-crop?p=spp&s=1120x560" } },
      { name: "Wynwood Walls", where: "Miami", href: "/places/wynwood", score: "9.4", photo: { ...PH("Wynwood Walls, Miami"), wide: "https://www.gowayfind.com/api/vault-crop?p=ww&s=1120x560" } }] } });
  ok(miamiJan && !miamiJan.html.includes(weedon.src.replace(/&/g, "&amp;")) && !/Weedon/.test(miamiJan.html), "a Miami issue opens on a St. Petersburg photo");
  const heroBlock = miamiJan.html.split("Your weekend in")[0];
  ok(heroBlock.includes("p=spp&amp;s=1120x560") && heroBlock.includes("South Pointe Park, Miami Beach") && heroBlock.includes("utm_content=hero"), "the Miami hero is not its own captioned, linked explore place");
  ok((miamiJan.html.match(/p=spp&amp;s=1120x560/g) || []).length === 1 && miamiJan.html.includes("p=ww&amp;s=1120x560") && miamiJan.html.includes("p=cafe&amp;s=1120x560"), "the hero place repeats as a card, or the other places went missing");
  // The hero never costs the email its cards, and never repeats an event's photo.
  const ocalaOne = NL.buildWeeklyIssue({ ...jan, region: weekendRegionByKey("ocala"), places: { explore: [{ name: "Silver Springs", where: "Ocala", href: "/places/ss", score: "9.5", photo: { ...PH("Silver Springs"), wide: "https://www.gowayfind.com/api/vault-crop?p=ss&s=1120x560" } }] } });
  ok(ocalaOne && (ocalaOne.html.match(/p=ss&amp;s=1120x560/g) || []).length === 1 && !ocalaOne.html.split("Your weekend in")[0].includes("p=ss"), "a one place email lost its only card to the hero");
  const venue = "https://www.gowayfind.com/api/vault-crop?p=edison&s=1120x560";
  const fm = NL.buildWeeklyIssue({ ...jan, region: weekendRegionByKey("fort-myers"),
    events: [{ label: "Wayfind pick", name: "Holiday Nights", day: "2027-01-01", where: "Edison and Ford", detailsHref: "/florida-events/hn", photo: { src: venue, wide: venue, alt: "Edison and Ford", credit: "A, CC BY 2.0" } }],
    places: { explore: [{ name: "Edison and Ford Winter Estates", where: "Fort Myers", href: "/places/ef", score: "9.6", photo: { ...PH("Edison"), wide: venue } },
      { name: "Lovers Key", where: "Fort Myers Beach", href: "/places/lk", score: "9.3", photo: { ...PH("Lovers Key"), wide: "https://www.gowayfind.com/api/vault-crop?p=lk&s=1120x560" } }] } });
  ok(fm && !fm.html.split("Your weekend in")[0].includes(venue.replace(/&/g, "&amp;")), "the hero reused a photo an event card shows");
  ok((fm.html.match(/p=edison&amp;s=1120x560/g) || []).length === 1 && fm.html.includes("p=lk&amp;s=1120x560"), "the event's venue repeats as a place card with the same photo, or the other place went missing");
  ok(fm.subject === "This weekend in Fort Myers & Naples: Holiday Nights and places worth the trip" || /: Holiday Nights and places worth the trip$/.test(fm.subject), "subject wrong for one event plus places: " + fm.subject);
  const wpbOnly = NL.buildWeeklyIssue({ ...jan, region: weekendRegionByKey("west-palm-beach"), events: [{ label: "Wayfind pick", name: "Aglow", day: "2027-01-02", where: "Boca", detailsHref: "/florida-events/a", photo: { src: venue, wide: venue, alt: "A", credit: "A, CC BY 2.0" } }], places: {} });
  ok(wpbOnly && /: Aglow$/.test(wpbOnly.subject), "a one event, no place email still promises places: " + (wpbOnly && wpbOnly.subject));
  // Credit lines read clean (Dec 30 preview).
  const T = NL.tidyPhotoCredit;
  ok(T("Photo: John O'Neill (Wikimedia Commons) · Venue photo of Williams Park") === "John O'Neill (Wikimedia Commons) · Venue photo of Williams Park", "doubled Photo: prefix kept");
  ok(T("Photo by Jeremy Thompson, CC BY 2.0") === "Jeremy Thompson, CC BY 2.0", "Photo by prefix kept");
  ok(T("Unknown authorUnknown author or not provided, Public domain, via Wikimedia Commo") === "Public domain, via Wikimedia Commons", "Unknown author filler or cut credit kept: " + T("Unknown authorUnknown author or not provided, Public domain, via Wikimedia Commo"));
  ok(T("Averette, CC BY sa 3.0, via Wikimedia Com") === "Averette, CC BY SA 3.0, via Wikimedia Commons", "licence case or cut tail not fixed: " + T("Averette, CC BY sa 3.0, via Wikimedia Com"));
  ok(T("Phillip Pessar, CC BY 2.0, via Wikimedia Commons") === "Phillip Pessar, CC BY 2.0, via Wikimedia Commons", "a clean credit changed");
  ok(!miamiJan.html.includes("Photo: Photo"), "a doubled Photo: reached the email");
}
// Owner 2026-11-28: "The email has not pictures does not look premium". A
// hero photo, section photos and event photos, but only photos Wayfind may
// send: every <img> has alt, width and height; Unsplash photos credit the
// photographer; an event photo appears only with a licence or when owned.
{
  const imgs = issue.html.match(/<img\b[^>]*>/g) || [];
  ok(imgs.length >= 3, "the email has almost no pictures");
  ok(imgs.every((t) => /\balt="[^"]+"/.test(t) && /\bwidth="\d+"/.test(t) && /\bheight="\d+"/.test(t)), "an email image lacks alt, width or height");
  ok(imgs.every((t) => /src="https:\/\/(www\.gowayfind\.com|images\.unsplash\.com|[a-z0-9]+\.supabase\.co\/storage\/v1\/render\/image\/public\/place-photos)\//.test(t)), "an email image is not on our domain, our photo vault or Unsplash's host");
  ok(!/\/api\/photo/.test(issue.html), "a Google photo reached the email");
  const hero = NL.EMAIL_PHOTOS.hero.christmas;
  ok(issue.html.includes(hero.src.replace(/&/g, "&amp;")) && issue.html.includes("Photo: " + hero.credit), "Christmas hero photo or its credit missing");
  const { loadComponent: lc } = await import(path.join(REPO, "scripts/lib/jsxLoad.mjs"));
  const ES = await lc(path.join(REPO, "lib/newsletterServer.js"), REPO);
  ok(ES.eventEmailPhoto({ event_id: "x", event_name: "X", hero_image: "/api/photo?ref=places%2Fabc", hero_image_kind: "venue" }) === null, "a Google event photo was allowed in email");
  ok(ES.eventEmailPhoto({ event_id: "selby-lights-in-bloom-2026", event_name: "Lights in Bloom" })?.src === "/events/christmas/selby-lights-in-bloom-2026.jpg", "a licensed event photo was not used");
  const vault = "https://www.gowayfind.com/_next/image?url=" + encodeURIComponent("https://abc.supabase.co/storage/v1/object/public/place-photos/ChIJnewsletter01/y.jpg") + "&w=640&q=75";
  const pp = (o) => ES.placeEmailPhoto("ChIJx", { findPhoto: async () => o });
  const okPhoto = await pp({ url: vault, license: "cc-by-sa-4.0", attributionText: "Jane Doe", attributionUrl: "https://commons.wikimedia.org/x" });
  ok(okPhoto && okPhoto.src === "https://www.gowayfind.com/api/vault-crop?p=ChIJnewsletter01%2Fy.jpg&s=152x152" && okPhoto.wide === "https://www.gowayfind.com/api/vault-crop?p=ChIJnewsletter01%2Fy.jpg&s=1120x560" && /Jane Doe, CC BY SA 4\.0/.test(okPhoto.credit), "a licensed vault place photo was not cropped and credited: " + JSON.stringify(okPhoto));
  // A legacy Supabase render URL still maps to the same vault file, and the crop never goes back to Supabase's billed resizer.
  const legacy = await pp({ url: "https://abc.supabase.co/storage/v1/render/image/public/place-photos/ChIJnewsletter01/y.jpg?width=640&resize=contain&quality=75", license: "cc-by-sa-4.0", attributionText: "Jane Doe", attributionUrl: "https://x" });
  ok(legacy && legacy.src === okPhoto.src && !/render\/image|supabase\.co/.test(legacy.src + legacy.wide), "a legacy render URL was not cropped by Wayfind's own route: " + JSON.stringify(legacy));
  const once = await pp({ url: vault, license: "cc-by-sa-4.0", attributionText: "Adog, CC BY-SA-4.0, via Wikimedia Commons", attributionUrl: "https://x" });
  ok(once && once.credit === "Adog, CC BY-SA-4.0, via Wikimedia Commons", "a Commons credit repeats its licence: " + (once && once.credit));
  ok(await pp({ url: vault, license: "cc-by-nc-4.0", attributionText: "J", attributionUrl: "https://x" }) === null, "a non commercial licence reached the email");
  ok(await pp({ url: vault, license: "Owner permission on record (2026-10-28)", attributionText: "Owner", attributionUrl: "https://x" }) === null, "a site only owner permission reached the email");
  ok(await pp({ url: "https://upload.wikimedia.org/a.jpg", license: "cc0", attributionText: "J", attributionUrl: "https://x" }) === null, "an uncroppable non vault photo reached the email");
  const withPlace = NL.buildWeeklyIssue({ ...base, events: [], places: { eat: [{ name: "Cafe", where: "Tampa", score: "9.1", href: "/places/a", photo: { ...okPhoto, alt: "Cafe, Tampa" } }, { name: "Diner", where: "Tampa", score: "8.9", href: "/places/b" }] } });
  // Owner 2026-11-28 ("there is no image and it look fake", "no pictures for
  // the places"): a place with its own licensed photo is a big photo card; a
  // place without one is left out of the email. No score tile, no blank.
  ok(okPhoto && /\/api\/vault-crop\?p=[^&]+&s=1120x560$/.test(okPhoto.wide), "a licensed vault place photo has no wide card crop");
  ok(withPlace.html.includes(okPhoto.wide.replace(/&/g, "&amp;")) && withPlace.html.includes('alt="Cafe, Tampa"') && withPlace.html.includes("Photo: Jane Doe"), "place photo card or its credit missing");
  ok(!/Diner/.test(withPlace.html) && !/Diner/.test(withPlace.text) && !/>WAYFIND</.test(withPlace.html), "a place with no photo reached the email, or a score tile came back");
  // An event with no licensed photo of its own shows its real venue's
  // licensed photo, found from the venue photo ref, never the Google photo.
  ok(ES.eventVenuePlaceId({ hero_image: "/api/photo?ref=places%2FChIJhRo4DU_GwogRUgjhMAj-pag%2Fphotos%2Fwfplacediscovery&w=800" }) === "ChIJhRo4DU_GwogRUgjhMAj-pag", "venue place id not read from the venue photo ref");
  ok(ES.eventVenuePlaceId({ place_id: "ChIJOxaHOSX9wogRT6_58s6LWOY", hero_image: "/api/photo?ref=places%2FChIJzzzzzzzzzzzz%2F" }) === "ChIJOxaHOSX9wogRT6_58s6LWOY", "the event's own place id did not win");
  const vp = await ES.eventVenueEmailPhoto({ short_title: "Christmas Town", venue: "Busch Gardens Tampa Bay", hero_image: "/api/photo?ref=places%2FChIJhRo4DU_GwogRUgjhMAj-pag%2Fphotos%2Fx" }, { findPhoto: async ({ placeId }) => placeId === "ChIJhRo4DU_GwogRUgjhMAj-pag" ? { url: vault, license: "cc-by-sa-4.0", attributionText: "Adog", attributionUrl: "https://x" } : null, lookupVenue: async () => null });
  ok(vp && /\/api\/vault-crop\?p=[^&]+&s=1120x560$/.test(vp.src) && /Busch Gardens Tampa Bay/.test(vp.alt) && /Adog/.test(vp.credit) && !/api\/photo/.test(vp.src), "venue photo not used, cropped or credited for an event");
  ok(await ES.eventVenueEmailPhoto({ short_title: "X", venue: "Somewhere" }, { findPhoto: async () => null, lookupVenue: async () => null }) === null, "an event with no licensed venue photo got one");
  const navarre = "navarre-christmas-in-the-park-and-merry-market-2026";
  const venuePhoto = ES.eventEmailPhoto({ event_id: navarre, event_name: "Merry Market", venue: "Navarre Park" });
  ok(venuePhoto?.alt === "Venue photo of Navarre Park" && /j2003af, CC BY-SA 3.0/.test(venuePhoto.credit) && venuePhoto.creditHref?.includes("File:Navarre_Park_"),
    "licensed venue image must identify Navarre Park and carry its photographer, licence and source link");
  const saturday = { state: "FL", county: "Santa Rosa County", city: "Navarre", event_status: "scheduled",
    source_tier: 1, verification_confidence: "high", card_hook: "A local event.", start_time: "10:00", end_time: "14:00", start_date: "2026-12-05", end_date: "2026-12-05", timezone: "America/Chicago" };
  const high = { ...saturday, slug: "earlier-show", event_id: "earlier-show", event_name: "A concert", venue: "Other Park", editorial_score: 10 };
  const lower = { ...saturday, slug: navarre, event_id: navarre, event_name: "Merry Market", venue: "Navarre Park", editorial_score: 1 };
  const day = new Date("2026-11-30T15:00:00Z");
  const { regionalWeekendPicks } = await import(path.join(REPO, "lib/regionalWeekend.js"));
  const pensacola = weekendRegionByKey("pensacola");
  const candidates = [high, lower];
  const websitePicks = regionalWeekendPicks(candidates, pensacola, day);
  ok(websitePicks.length === 1 && websitePicks[0].event.slug === high.slug, "regression fixture must place the photo-less event first on the web");
  const emailPicks = await ES.regionEventPicks("pensacola", day, {
    readEvents: async () => candidates, findPhoto: async () => null, lookupVenue: async () => null,
  });
  const navarreIssue = NL.buildWeeklyIssue({ ...base, region: pensacola, events: emailPicks, places: {} });
  ok(emailPicks.length === 1 && emailPicks[0].label === "Wayfind pick" && navarreIssue?.html.includes(venuePhoto.creditHref)
    && navarreIssue.html.includes("Venue photo of Navarre Park") && navarreIssue.html.includes("Merry Market"),
    "the lower-ranked pictured event must fill the newsletter with a linked venue-photo credit");
  const noPhotoEvent = NL.buildWeeklyIssue({ ...base, events: [{ label: "Free admission", name: "Parade", day: "2026-11-29", where: "Downtown", cost: "Free admission", detailsHref: "/florida-events/parade", ticket: { href: "/api/commerce/go?provider=x&offer=2&surface=weekly_email", label: "Get tickets" } }], places: {} });
  ok(noPhotoEvent === null, "an email with only a photo-less event was built");
  const withPhoto = NL.buildWeeklyIssue({ ...base, events: [{ name: "Lights", day: "2026-11-28", detailsHref: "/florida-events/l", photo: { src: "/events/christmas/selby-lights-in-bloom-2026.jpg", alt: "Lights at Selby", credit: "Kimberli · CC BY-SA 4.0" } }], places: {} });
  ok(withPhoto.html.includes('src="https://www.gowayfind.com/events/christmas/selby-lights-in-bloom-2026.jpg"') && withPhoto.html.includes("Photo: Kimberli"), "event photo or its licence credit missing");
}
ok(NL.buildWeeklyIssue({ ...base, events: [], places: {} }) === null, "an empty week built an email");
ok(NL.buildWeeklyIssue({ ...base, events: [], places: { eat: [{ name: "X", href: "/places/x", score: "9.0", photo: PH("X") }] } }) !== null, "a places-only week built nothing");

// ── 2b. place picks: options, not three of a kind (execute the real picker) ─
{
  const { loadComponent } = await import(path.join(REPO, "scripts/lib/jsxLoad.mjs"));
  const srv = await loadComponent(path.join(REPO, "lib/newsletterServer.js"), REPO);
  const rows = () => [
    { id: "a", name: "Walk-On's Sports Bistreaux - Tampa (Midtown)", rating: 4.8, reviews: 3000, primaryType: "restaurant", types: ["restaurant", "food"] },
    { id: "b", name: "Walk-On's Sports Bistreaux - Brandon", rating: 4.8, reviews: 3000, primaryType: "restaurant", types: ["restaurant", "food"] },
    { id: "c", name: "Escape A", rating: 4.9, reviews: 3000, primaryType: "escape_room", types: ["escape_room", "tourist_attraction"] },
    { id: "d", name: "Escape B", rating: 4.9, reviews: 3000, primaryType: "escape_room", types: ["escape_room", "tourist_attraction"] },
    { id: "e", name: "Lowry Park Zoo", rating: 4.7, reviews: 9000, primaryType: "zoo", types: ["zoo", "tourist_attraction"] },
  ].map((row) => ({ ...row, locality: "Tampa" }));
  const vaultRow = { url: "https://www.gowayfind.com/_next/image?url=" + encodeURIComponent("https://abc.supabase.co/storage/v1/object/public/place-photos/ChIJnewsletter01/y.jpg") + "&w=640&q=75", license: "cc-by-sa-4.0", attributionText: "Jane Doe", attributionUrl: "https://x" };
  const picks = await srv.regionPlacePicks("tampa", { fetchInventory: async () => rows(), findPhoto: async () => vaultRow });
  const noPhotoPicks = await srv.regionPlacePicks("tampa", { fetchInventory: async () => rows(), findPhoto: async ({ placeId }) => placeId === "e" ? vaultRow : null });
  ok((noPhotoPicks.eat || []).length === 0 && (noPhotoPicks.explore || []).map((p) => p.href).join() === "/places/e", "a place with no licensed photo was picked for the email");
  const ids = (k) => (picks[k] || []).map((p) => p.href);
  ok(ids("eat").includes("/places/a") && !ids("eat").includes("/places/b"), "chain branch not deduped: " + JSON.stringify(ids("eat")));
  ok(ids("explore").includes("/places/c") && !ids("explore").includes("/places/d") && ids("explore").includes("/places/e"), "explore repeated a place type: " + JSON.stringify(ids("explore")));
  ok((picks.eat || []).every((p) => !/\s[-\u2013\u2014]\s/.test(p.name)), "a place name kept a spaced dash");
  const alternatives = await srv.regionPlacePicks("tampa", {
    fetchInventory: async () => rows(),
    findPhoto: async ({ placeId }) => ["b", "d"].includes(placeId) ? vaultRow : null,
  });
  ok(alternatives.eat?.[0]?.href === "/places/b" && alternatives.explore?.[0]?.href === "/places/d",
    "a venue without an email-licensed photo hid a photographed branch or same-kind attraction");
  const lateCandidate = Array.from({ length: 60 }, (_, index) => ({
    ...rows()[0], id: "food" + index, name: "Lunch spot " + index,
  }));
  const deep = await srv.regionPlacePicks("tampa", {
    fetchInventory: async (cat) => cat === "restaurants" ? lateCandidate : [],
    findPhoto: async ({ placeId }) => placeId === "food59" ? vaultRow : null,
  });
  ok(deep.eat?.[0]?.href === "/places/food59", "a licensed photo at the end of the local candidate pool was missed");
  // Jacksonville is a covered inventory market without a legacy landing-city entry.
  const localCafe = { ...rows()[0], id: "local", name: "Harbor Cafe", postalCity: "Jacksonville Beach", locality: null };
  const cafes = [
    { ...localCafe, id: "wrong", name: "Coastal Cafe", postalCity: "St. Augustine" },
    { ...localCafe, id: "unverified", name: "Unknown Cafe", postalCity: null, city: "Jacksonville" },
    { ...localCafe, id: "wrong-state", address: "10 Main St, Jacksonville, GA 31544" },
    localCafe,
  ];
  const areas = [];
  const deps = {
    fetchInventory: async (cat, city) => { areas.push(city); return cat === "restaurants" ? cafes : []; },
    findPhoto: async () => vaultRow,
  };
  const jax = await srv.regionPlacePicks("jacksonville", deps);
  ok(areas.length > 0 && areas.every((city) => city.name === "Jacksonville" && city.state === "FL"), "covered market missing its own newsletter inventory center");
  ok(jax.eat?.length === 1 && jax.eat[0].href === "/places/local" && jax.eat[0].where === "Jacksonville Beach",
    "newsletter must use the venue's own address or postal town and exclude neighbors, search labels, and out-of-state matches");
  for (const { key } of NL.NEWSLETTER_REGIONS) {
    const anchored = await srv.regionPlacePicks(key, {
      fetchInventory: async (cat, city) => cat === "restaurants"
        ? [{ ...localCafe, postalCity: city.name, id: key }]
        : [],
      findPhoto: async () => vaultRow,
    });
    ok(anchored.eat?.[0]?.href === "/places/" + key, key + " cannot read its own center's inventory");
  }
  const before = areas.length;
  await srv.regionPlacePicks("honolulu", deps);
  ok(areas.length === before, "a covered city outside the newsletter registry triggered an inventory lookup");
}

// ── 1. the send gate (execute the route) ───────────────────────────────────
{
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response("[]", { status: 200 }); };
  const env = { ...process.env };
  process.env.CRON_SECRET = "test-secret";
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
  process.env.RESEND_API_KEY = "re_test";
  // jsxLoad stubs next/cache (lib/weekendEventsRead.js) so plain node can load the real route.
  const { loadComponent } = await import(path.join(REPO, "scripts/lib/jsxLoad.mjs"));
  const route = await loadComponent(path.join(REPO, "app/api/cron/weekly-email/route.js"), REPO).catch((e) => ({ __err: e }));
  if (route.__err) {
    fails.push("cron route did not import: " + route.__err.message);
  } else {
    const req = () => new Request("https://x/api/cron/weekly-email", { headers: { authorization: "Bearer test-secret" } });
    const unauth = await route.GET(new Request("https://x/api/cron/weekly-email"));
    ok(unauth.status === 401, "cron answered without the secret");
    delete process.env.WEEKLY_EMAIL_ENABLED;
    calls = 0;
    const off = await (await route.GET(req())).json();
    ok(off.skipped === "disabled" && calls === 0, `disabled gate made ${calls} network calls or did not skip`);
    process.env.WEEKLY_EMAIL_ENABLED = "true"; // anything but "1" is off
    calls = 0;
    const off2 = await (await route.GET(req())).json();
    ok(off2.skipped === "disabled" && calls === 0, "a non-\"1\" flag value enabled sending");
    process.env.WEEKLY_EMAIL_ENABLED = "1"; // positive control: the gate is a gate, not dead code
    calls = 0;
    await route.GET(req()).catch(() => null);
    ok(calls > 0, "with the flag on the cron never reached the network (gate is dead code?)");
    ok(route.parseEmailAllowlist(" A@x.com, b@y.com ").has("a@x.com") && route.parseEmailAllowlist("") === null, "allowlist parse wrong");
  }
  globalThis.fetch = realFetch;
  for (const k of ["CRON_SECRET", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY", "WEEKLY_EMAIL_ENABLED"]) { if (k in env) process.env[k] = env[k]; else delete process.env[k]; }
}

// ── 4. the signup form ─────────────────────────────────────────────────────
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const form = read("app/components/NewsletterSignup.js");
ok(!/^\s*["']use client["']/m.test(form), "NewsletterSignup became a client component (homepage bundle cost)");
ok(/<form[^>]*method="post"[^>]*action="\/api\/newsletter\/subscribe"/.test(form), "form no longer posts to the subscribe route");
ok(/name="website"/.test(form) && /tabIndex=\{-1\}/.test(form), "honeypot missing");
ok(/\{CONSENT_TEXT\}/.test(form), "consent words not shown next to the form");
for (const [file, n] of [["app/page.js", 1], ["app/christmas-in-florida/page.js", 1], ["app/florida-events/[slug]/page.js", 2], ["app/events/[city]/[slug]/page.js", 2], ["lib/landingPage.js", 1], ["app/florida/[town]/page.js", 1], ["app/guides/[slug]/page.js", 1], ["app/new-years-in-florida/page.js", 1]]) {
  const count = (strip(read(file)).match(/<NewsletterSignup[\s/>]/g) || []).length;
  ok(count === n, `${file}: expected ${n} <NewsletterSignup>, found ${count}`);
}

{
  // The premium card (owner 2026-12-04): CSS module look, every theme's copy
  // follows the copy rules, the "see a real issue" link opens the real
  // /email/weekly/<area> page.
  ok(/import s from "\.\/NewsletterSignup\.module\.css"/.test(form), "the signup lost its stylesheet");
  const css = read("app/components/NewsletterSignup.module.css");
  for (const cls of ["wrap", "card", "christmas", "nye", "field", "btn", "fine"]) ok(new RegExp("\\." + cls + "\\s*\\{").test(css), "stylesheet lost ." + cls);
  ok(/@container \(min-width: 600px\)/.test(css) && /container-type:\s*inline-size/.test(css), "the card no longer lays out by its own width");
  ok(/font-size:\s*16px/.test(css), "fields under 16px make iOS zoom on focus");
  const themeBlock = form.slice(form.indexOf("NEWSLETTER_THEMES"), form.indexOf("function Check"));
  ok(/wayfind:\s*\{/.test(themeBlock) && /christmas:\s*\{/.test(themeBlock) && /nye:\s*\{/.test(themeBlock), "a theme is missing");
  const words = [...themeBlock.matchAll(/"([^"]{12,})"/g)].map((m) => m[1]);
  ok(words.length >= 9, `expected the themes' copy lines, found ${words.length}`);
  for (const w of words) {
    ok(!/[\u2013\u2014]| - /.test(w), "dash in signup copy: " + w);
    ok(!/\$\d|\bbest\b|\bfree tickets\b/i.test(w), "price or \"best\" in signup copy: " + w);
  }
  ok(/href=\{`\/email\/weekly\/\$\{previewArea\.key\}`\}/.test(form) && /SAMPLE_REGION = "tampa"/.test(form) && NL.normalizeRegion("tampa") === "tampa", "the real issue link must open /email/weekly/<a real area>");
  // Christmas keeps its themed form below the listings and city guides.
  const xm = strip(read("app/christmas-in-florida/page.js"));
  const xmBrowse = xm.indexOf("<ChristmasBrowse ");
  const xmCityGuides = xm.indexOf("<ChristmasCityGuides ");
  const xmSignup = xm.indexOf('<NewsletterSignup source="christmas" theme={christmasSeasonOver(today) ? "wayfind" : "christmas"}');
  const xmBrowseEnd = xm.indexOf("</>} />", xmCityGuides);
  ok(xmBrowse >= 0 && xmBrowse < xmCityGuides && xmCityGuides < xmSignup && xmSignup < xmBrowseEnd, "Christmas signup must follow the city guides inside the browse content");
  const xb = strip(read("app/components/ChristmasBrowse.js"));
  ok(!/\bSIGNUP_AFTER\b|data-signup-slot/.test(xb) && !/<ChristmasBrowse[^>]*\bsignup=/.test(xm), "Christmas listings must render without an inline signup slot");
  // New Year's keeps the signup after listing four.
  const nyeHub = strip(read("app/new-years-in-florida/page.js"));
  ok(/<NewYearsHolidayBrowse[^>]*\bsignup=\{<NewsletterSignup source="new-years" theme="nye"/.test(nyeHub), "New Year's hub no longer hands the signup to the listings");
  const nb = strip(read("app/components/NewYearsHolidayBrowse.js"));
  ok(/const SIGNUP_AFTER = 4;/.test(nb) && /signup && index === Math\.min\(SIGNUP_AFTER, visible\.length\) - 1 \? <li className=\{styles\.signupSlot\}/.test(nb), "New Year's listings lost the signup slot after the 4th card");
  ok(/querySelectorAll\("\[data-nye-item\]"\)\[firstNewIndex\.current\]/.test(nb) && !/children\[firstNewIndex/.test(nb), "Show more focus counts the email card as a listing");
  // Event pages. The Dec 16 spot (above the map) is superseded by the owner's
  // 2026-12-23 rule: give first, ask last (lib/eventPageFlow.js). The signup now
  // sits in <EventNextSteps>, after the map and the FAQ. One per live event page.
  const ev = strip(read("app/florida-events/[slug]/page.js"));
  const top = ev.indexOf('<NewsletterSignup source="event_end" region={regionForEvent(e)}');
  const stepsAt = ev.search(/<EventNextSteps[\s>]/), stepsEnd = ev.indexOf("</EventNextSteps>");
  ok(stepsAt > 0 && top > stepsAt && stepsEnd > top, "event page signup must sit inside <EventNextSteps>");
  ok(!/source="event_(mid|top)"/.test(ev) && !/source="event"\s/.test(ev), "event page kept an old signup spot next to the new one");
  ok(/heading=\{weekendPicksHeading\(regionForEvent\(e\)\)\}/.test(ev), "event page signup lost its area heading");
  const where = ev.indexOf("<EventWhere");
  ok(where > 0 && where < top && ev.indexOf("<EventFaq ") > 0 && ev.indexOf("<EventFaq ") < top, "event page signup must come after the map and the FAQ");
  ok(/<NewsletterSignup source="event_ended" region=\{regionForEvent\(ended\)\}/.test(ev) && /<EndedEvent e=\{ended\} upcoming=\{upcoming\} signup=\{signup\}(?: stillOn=\{stillOn\})?(?: related=\{related\})?(?: nyeNext=\{nyeNextLink\})?(?: januaryNext=\{januaryNextLink\})?(?: stay=\{stay\})? \/>/.test(ev), "finished event pages lost their weekly picks signup");
  const endedSrc = strip(read("app/florida-events/[slug]/EndedEvent.js"));
  const sAt = endedSrc.indexOf("{signup}"), nextAt = endedSrc.indexOf("On next in");
  ok(/function EndedEvent\(\{ e, upcoming = \[\], signup = null(?:, stillOn: \w+ = \[\])?(?:, related = null)?(?:, nyeNext = null)?(?:, januaryNext = null)?(?:, stay = null)? \}\)/.test(endedSrc) && nextAt > 0 && sAt > nextAt, "EndedEvent must render the signup after On next in");
  // Negative control: the superseded spot above the map fails the placement probe.
  const old = '<NewsletterSignup source="event_end" region={regionForEvent(e)} /> <EventWhere /> <EventNextSteps> </EventNextSteps>';
  ok(!(old.indexOf("<NewsletterSignup") > old.search(/<EventNextSteps[\s>]/)), "control: a signup above the map does not pass the placement probe");
  // An area known to the page names it in the heading and asks for the email only.
  ok(NL.weekendPicksHeading("sarasota") === "Weekend picks for Sarasota & Bradenton" && NL.weekendPicksHeading(null) === "Get next weekend's picks too" && NL.weekendPicksHeading("atlantis") === "Get next weekend's picks too", "area heading must name a real area or fall back");
  ok(/<details className=\{s\.area\} data-newsletter-area="">/.test(form) && /return picked \?/.test(form) && /name="region" defaultValue=\{picked\} required/.test(form), "a page that knows the area must keep it picked behind Change area");
  // Guides join the same weekly list (the guide-only capture fed a table no
  // weekly email reads).
  const guide = strip(read("app/guides/[slug]/page.js"));
  ok(/<NewsletterSignup source="guide" region=\{regionForCity\(/.test(guide) && !/GuideEmailCapture/.test(guide), "guides no longer use the weekly signup");
}

{
  // Homepage: the signup is server markup handed to the client app as a prop
  // and rendered in the home feed, never placed after <Home> (that shows as a
  // loose footer under every app screen) and never imported into home.js.
  const home = strip(read("app/home.js"));
  ok(/\{!browseCat && newsletterSlot\}/.test(home), "home.js no longer renders newsletterSlot in the home feed");
  ok(!/NewsletterSignup/.test(home), "home.js imports the signup component (client bundle cost)");
  ok(/newsletterSlot=\{<NewsletterSignup[\s/>]/.test(strip(read("app/page.js"))), "app/page.js no longer passes the signup into <Home>");
}

// ── 5. wiring ─────────────────────────────────────────────────────────────
const mw = read("middleware.js");
ok(/"\/api\/newsletter\/subscribe"/.test(mw), "subscribe route not behind the middleware guard");
ok(!/"\/api\/newsletter\/unsubscribe"/.test(mw), "unsubscribe route behind the same-origin gate (breaks mail-app one-click)");
const vercel = JSON.parse(read("vercel.json"));
ok(vercel.crons.some((c) => c.path === "/api/cron/weekly-email" && /\* \* 4$/.test(c.schedule)), "weekly cron not scheduled on Thursday");
const sql = read("supabase/migrations/20261127200000_wf_newsletter_subscribers.sql");
ok(/enable row level security/i.test(sql) && /revoke all on table public\.wf_newsletter_subscribers from anon, authenticated/i.test(sql), "migration lost RLS or the anon/authenticated revoke");
ok(!/create policy/i.test(sql), "migration added a policy (the table is service-role only)");
const srv = read("lib/newsletterServer.js");
ok(/List-Unsubscribe-Post/.test(srv) && /oneClickUnsubscribeUrl\(s\.unsubscribe_token\)/.test(srv), "one-click unsubscribe header missing");

if (fails.length) {
  console.error(`test-newsletter: FAIL (${fails.length})\n  - ` + fails.join("\n  - "));
  process.exit(1);
}
console.log(`test-newsletter: OK (${pass} checks: gate executed off/on, template rules, input rules, form, wiring)`);
