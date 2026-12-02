// scripts/check-event-photo-rights.mjs — an event photo of a real person may
// only reach a page with a consent record behind it (2026-08-26).
//
// THE EXPOSURE THIS GUARDS. lib/creatorRights.js encodes the owner's own
// 2026-08-06 instruction and the statute behind it: Fla. Stat. 540.08 forbids
// publishing a person's likeness for a commercial purpose without express
// consent, with "a reasonable royalty" among the remedies. That rule was
// enforced for creator avatars only. The first event photo set handed to
// Wayfind (Möbius Sarasota, 2026-08-26) contains identifiable people and would
// have shipped through a completely different code path with nothing checking
// it. lib/eventPhotos.js closes that, and this guard is what keeps it closed —
// asserted on the CALL, per CLAUDE.md.
process.env.WF_SUPPRESS_ANALYTICS = "1";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EVENT_PHOTO_SETS, eventPhotos, mayHostEventPhotos, allEventPhotoPaths } from "../lib/eventPhotos.js";
import { claimsAffiliation } from "../lib/creatorRights.js";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

/* ── 1. FAILS CLOSED. Silence is not permission. ─────────────────────────── */
ok(eventPhotos("no-such-event") === null, "an unknown event id yields NO photos");
ok(eventPhotos("") === null && eventPhotos(null) === null && eventPhotos(undefined) === null,
  "empty/null ids yield no photos rather than throwing");
ok(mayHostEventPhotos("no-such-event") === false, "consent defaults to NO for an unregistered event");

/* ── 2. Every registered set carries a real, citable record ──────────────── */
const ids = Object.keys(EVENT_PHOTO_SETS);
ok(ids.length > 0, "the registry is populated (a vacuous guard proves nothing)");
for (const id of ids) {
  const set = EVENT_PHOTO_SETS[id];
  const c = set.consent || {};
  ok(c.photo === true, `${id}: consent.photo must be an explicit true`);
  ok(typeof c.on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.on), `${id}: consent carries the date it was obtained`);
  ok(typeof c.record === "string" && c.record.length > 40,
    `${id}: consent.record must describe the ARTEFACT, not merely assert permission — creatorRights.js: "an attestation with no artefact behind it is worth very little in front of a judge"`);
  ok(/\b(dm|email|thread|message|release|signed|instagram\.com|inbox)\b/i.test(c.record),
    `${id}: consent.record must name where the artefact actually lives, so someone else can go find it`);
  ok(typeof c.source === "string" && c.source.length > 2, `${id}: consent names who granted it`);
  // The removal path, offered before anyone has to ask (creatorRights parity).
  ok(typeof c.removal === "string" && c.removal.includes("@"), `${id}: consent carries a removal contact`);
}

/* ── 3. Every hosted file exists, and every image has real alt text ──────── */
const paths = allEventPhotoPaths();
ok(paths.length >= 2, "the registry actually lists image paths");
for (const p of paths) {
  ok(p.src.startsWith("/"), `${p.src} is a same-origin path — we host our own copy, we do not hotlink a partner's CDN`);
  ok(existsSync(path.join(REPO, "public", p.src.replace(/^\//, ""))),
    `${p.src} is referenced by lib/eventPhotos.js but does not exist in public/ — a broken <img> on a partner's event page`);
  ok(typeof p.alt === "string" && p.alt.trim().length >= 20,
    `${p.src} needs descriptive alt text (accessibility, and it is the only thing a screen reader gets)`);
  ok(!/^(photo|image|picture)\b/i.test(p.alt.trim()), `${p.src} alt text must describe the scene, not restate that it is a photo`);
}

// Owner-supplied Crystal Classic image: exact bytes, exact event, canonical
// feed mapping after the separately verified wf_events hero update.
{
  const { createHash } = await import("node:crypto");
  const { curatedToFeedEvent, eventJsonLd } = await import("../lib/curatedEvents.js");
  const id = "crystal-classic-2026";
  const src = "/events/siesta-key-crystal-classic-2026-sand-sculpture.webp";
  const shots = eventPhotos(id);
  ok(shots?.hero?.src === src, "Crystal Classic resolves the exact supplied hero");
  ok(shots?.hero?.w === 870 && shots?.hero?.h === 978, "supplied portrait dimensions are preserved");
  const bytes = readFileSync(path.join(REPO, "public", src));
  ok(bytes.length === 184400 && createHash("sha256").update(bytes).digest("hex") === "79775dc8f75485170c73c81346027d9ec596fc9f4ae00bccf40040f53b2b2561", "Crystal Classic asset is byte-identical to the supplied WebP");
  const row = { event_id: id, event_status: "scheduled", year: 2026, slug: "siesta-key-crystal-classic-2026", event_name: "Siesta Key Crystal Classic", start_date: "2026-11-13", end_date: "2026-11-16", venue: "Siesta Beach", city: "Siesta Key", state: "FL", hero_image: src, hero_image_kind: "event" };
  const feed = curatedToFeedEvent(row);
  ok(feed.image === src && feed.imageIsVenue === false, "canonical feed uses supplied event image, not venue photo");
  ok(eventJsonLd(row, { siteUrl: "https://www.gowayfind.com" }).image[0] === "https://www.gowayfind.com" + src, "event structured data leads with exact supplied image");
  ok(eventPhotos("another-event-at-siesta-beach") === null, "shared venue cannot borrow the supplied photo");
}

// Owner-supplied Wunder Glow photo (2026-12-02): exact bytes, exact event,
// the venue credit, and no other event at the same venue may borrow it.
{
  const { createHash } = await import("node:crypto");
  const id = "wunder-glow-dade-city-2026";
  const src = "/events/wunder-glow-2026-light-trail.webp";
  const shots = eventPhotos(id);
  ok(shots?.hero?.src === src, "Wunder Glow resolves the owner-supplied hero");
  ok(shots?.hero?.w === 1080 && shots?.hero?.h === 720, "Wunder Glow hero dimensions match the hosted 3:2 crop");
  ok(shots?.credit === "Wunder Glow", "Wunder Glow hero carries the venue credit the photo was supplied with");
  const bytes = readFileSync(path.join(REPO, "public", src));
  ok(createHash("sha256").update(bytes).digest("hex") === "b25a2d8355e435a43d34da232662ae1d7ef099743f7489a8f817d556d155a5e4", "Wunder Glow asset is the reviewed crop, byte for byte");
  ok(eventPhotos("snowcat-ridge-2026") === null, "a different Dade City event cannot borrow the Wunder Glow photo");
}

/* ── 4. No affiliation claim in a credit line ────────────────────────────── */
// creatorRights.BANNED_AFFILIATION_PHRASES includes "wayfind partner" for a
// Lanham Act s.43(a) reason. A business CAN agree to be called a partner, but
// the phrase must not appear as a rendered claim, and the credit line is
// exactly where it would drift in.
for (const id of ids) {
  const set = EVENT_PHOTO_SETS[id];
  ok(!claimsAffiliation(set.credit || ""), `${id}: the photo credit must not claim affiliation ("${set.credit}")`);
  if (set.creditUrl) ok(/^https:\/\//.test(set.creditUrl), `${id}: creditUrl is https`);
}

/* ── 5. The page may only reach photos THROUGH the consent gate ──────────── */
const PAGE = "app/florida-events/[slug]/page.js";
const src = readFileSync(path.join(REPO, PAGE), "utf8");
// Comments stripped before every source assertion. A guard that can be FAILED
// by its own rationale is a guard someone deletes - this file's first draft
// tripped on the words window.location inside a note explaining why that must
// never be used, the exact trap check-guide-share.mjs records hitting first.
// Only whole-line // comments go, so an inline https:// in real code survives.
const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok(/eventPhotos\(/.test(code), `${PAGE} must resolve photos through eventPhotos()`);
ok(!/["'`]\/events\/[a-z0-9-]+\.(jpg|jpeg|png|webp)["'`]/i.test(code),
  `${PAGE} must not hardcode an /events/*.jpg path — that bypasses the consent gate entirely`);
ok(/name=\{shots\.hero\.alt \|\| e\.event_name\}/.test(code) && /name=\{p\.alt \|\| e\.event_name\}/.test(code),
  `${PAGE} passes every registry alt through EventPlacePhoto, with a non-empty event-name fallback`);
// The credit must render wherever the strip does: attribution is what the
// organiser gets out of this, and it is half of why the consent holds.
ok(/shots\.credit/.test(code), `${PAGE} must render the photo credit alongside the photos`);

/* ── 6. Structured data uses ABSOLUTE image urls ─────────────────────────── */
// hero_image is now often a same-origin path; a relative url in JSON-LD is
// silently dropped by Google, which is a rich-result regression that no test
// would otherwise catch.
{
  const { eventJsonLd } = await import("../lib/curatedEvents.js");
  const e = {
    event_id: ids[0], event_status: "scheduled", event_name: "Fixture", year: 2026,
    start_date: "2026-08-28", end_date: "2026-08-29", city: "Sarasota", state: "FL",
    venue: "Fixture Venue", is_free: true, hero_image: "/events/does-not-matter.jpg",
  };
  const ld = eventJsonLd(e, { siteUrl: "https://www.gowayfind.com" });
  ok(Array.isArray(ld.image) && ld.image.length > 0, "Event JSON-LD carries images");
  ok(ld.image.every((u) => /^https:\/\//.test(u)), `every JSON-LD image url is absolute (got ${JSON.stringify(ld.image.slice(0, 2))})`);
  ok(new Set(ld.image).size === ld.image.length, "JSON-LD images are de-duplicated");
  ok(ld.image[0].includes(EVENT_PHOTO_SETS[ids[0]].hero.src), "the owned hero leads the image list — it is the one we hold rights to");
}

/* ── 6b. THE SHARED PHOTO RAIL CANNOT STRETCH ───────────────────────────── */
// SHIPPED BROKEN 2026-08-26 and caught by the owner on the live page: the first
// rail put `width` + `aspect-ratio` on the <img> itself inside a flex row. A
// flex row's default `align-items: stretch` overrides an item's own computed
// height, and the intrinsic width/height attributes (853x1280) gave it
// something enormous to stretch to — four full-viewport-height slabs. A mock
// built by hand looked right because the mock was not the page.
//
// Both event routes now use EventDetailShell and EventExperienceStyles. The
// shape that cannot stretch is shared: an explicit px width AND height on a
// wrapper, the img filling it with object-fit, and the row pinned to flex-start.
{
  const CSS_PATH = "app/components/EventExperienceStyles.js";
  const SHELL_PATH = "app/components/EventDetailShell.js";
  const PHOTO_PATH = "app/components/EventPlacePhoto.js";
  const css = readFileSync(path.join(REPO, CSS_PATH), "utf8");
  const shell = readFileSync(path.join(REPO, SHELL_PATH), "utf8");
  const photo = readFileSync(path.join(REPO, PHOTO_PATH), "utf8");
  const rule = (selector) => (css.match(new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\{[^}]*\\}")) || [""])[0];
  const rail = rule(".wf-event-photo-rail");
  const box = rule(".wf-event-photo");
  const shot = rule(".wf-event-photo img");
  ok(/display:flex/.test(rail) && /align-items:flex-start/.test(rail) && /overflow-x:auto/.test(rail),
    `${CSS_PATH}: the shared rail must be a horizontal scroller pinned to align-items:flex-start`);
  ok(/flex:0 0 252px/.test(box) && /width:252px/.test(box) && /height:448px/.test(box),
    `${CSS_PATH}: base gallery wrappers have explicit 252x448 portrait geometry`);
  // Hero geometry (owner report 2026-11-16): bounded height, every photo the same
  // width with the next one peeking in, and a lone photo still filling the card.
  // The old full-width FIRST photo hid every other photo and broke snapping.
  ok(css.includes(".wf-event-hero .wf-event-photo{height:auto;aspect-ratio:3/2;max-height:min(72vh,660px);flex:0 0 100%;width:100%") && css.includes(".wf-event-hero .wf-event-photo:only-child{flex:0 0 100%;width:100%}") && !css.includes(".wf-event-hero .wf-event-photo:first-child{flex:0 0 100%"),
    `${CSS_PATH}: the event hero fills its card with bounded height, every photo full width (none cut off at the edge)`);
  ok(/overflow:hidden/.test(box), `${CSS_PATH}: the shared photo wrapper must clip its image`);
  ok(/width:100%/.test(shot) && /height:100%/.test(shot) && /object-fit:cover/.test(shot),
    `${CSS_PATH}: the image fills its wrapper (100%/100% + object-fit:cover)`);
  ok(css.includes(".wf-event-photo{flex-basis:216px;width:216px;height:384px}"),
    `${CSS_PATH}: base mobile gallery wrappers have explicit 216x384 portrait geometry`);
  ok(/className="wf-event-photo-rail"/.test(shell) && /\{media\}/.test(shell),
    `${SHELL_PATH}: both event routes place supplied media inside the shared rail`);
  ok(/<(?:img|PortraitAwareImg)\b[^>]*width="640"[^>]*height="640"/.test(photo),
    `${PHOTO_PATH}: rendered images carry explicit dimensions while the shared wrapper controls display geometry`);
}

/* ── 7. THE SHARE CARD IS THE PHOTOGRAPH, PREMIUM-CARDED, and it resolves ── */
// v9 (owner, 2026-09-23 — "everything on wayfind that is sharable looks
// premium"; see docs/share-card-standard.md rule 9). The raw consented photo is
// no longer pointed at directly: a bare, uncropped portrait file behind
// og:image is the exact "cheap"/tiny-thumbnail bug the owner reported for
// guides, and an event photo is no different. app/api/og/hero/route.js now
// resolves THIS SAME consent-gated photo (resolveEventHeroSource() ->
// eventPhotos()/mayHostEventPhotos() — still the only door into it, still
// checked below in section 5), fetches+converts+sniffs the bytes BEFORE any
// response is built, and lays the Wayfind mark/kicker/event name over it
// through the one shared renderer (app/api/og/card.jsx's WayfindHeroCard) —
// never a raw photo with no brand or crop around it. scripts/check-hero-
// card.mjs is the fuller guard on the route itself (fetch-before-response
// ordering, JPEG sniff, allowlist, never-a-hole fallback); this section only
// has to prove THIS page still reaches that route, still absolute.
{
  ok(/SITE_URL\}\/api\/og\/hero\?kind=event&id=/.test(code),
    `${PAGE}: the OG image must be built through the hero route (SITE_URL + /api/og/hero?kind=event&id=...), which resolves this exact event's consent-gated photo before rendering the card`);
  ok(!/images:\s*\[\{\s*url:\s*["'`]\//.test(code), `${PAGE}: an OG image url must never be a bare relative path`);
  // The hero route always renders a fixed 1200x630 card (full-bleed photo +
  // scrim + kicker + headline), never the raw file's own dimensions — a
  // rendered PNG is not "the real file" any more, so asserting a hardcoded
  // 1200x630 is now the correct claim, not the bug this guard used to catch.
  ok(/width:\s*1200,\s*height:\s*630/.test(code),
    `${PAGE}: OG width/height must be the hero card's own fixed 1200x630, matching what the route actually renders`);
  // The generated fallback for an event with no consented photo now lives
  // INSIDE the hero route itself (heroFallbackModel, lib/heroCard.js), proven
  // directly by scripts/check-hero-card.mjs's never-a-hole assertions — this
  // page has no second URL of its own left to build for that case.
  ok(!/\/api\/og\?t=/.test(code),
    `${PAGE}: must not also build the old bare typographic card URL — /api/og/hero?kind=event is the one OG image now, with its own internal fallback`);
}

/* ── 8. TWO SHARE CONTROLS, UNCONDITIONAL, SERVER-RESOLVED URL ──────────── */
// The rule check-guide-share.mjs proves for guides, applied to events — where
// the case is stronger, because the whole point of "Friday, free, 7pm" is the
// person you are going with.
{
  ok(/import ShareButton from/.test(code), `${PAGE} does not import a share control`);
  const uses = (code.match(/<ShareButton/g) || []).length;
  ok(uses >= 2, `${PAGE} renders ${uses} share control(s) — one near the date for the reader who already knew, one at the foot for the larger group who only know after reading`);
  ok(!/&&\s*<ShareButton/.test(code), `${PAGE}: a share control is behind a condition — it must render on every event`);
  ok(/const shareUrl = SITE_URL \+ "\/florida-events\/" \+ params\.slug/.test(code),
    `${PAGE}: the share URL must be resolved SERVER-side from SITE_URL — built from window.location it carries a preview host the recipient cannot open`);
  ok(!/window\.location/.test(code), `${PAGE} builds a share link from window.location`);
  // Both controls must be distinguishable in analytics, or "shares are flat"
  // and "the top one never gets seen" look identical.
  ok(/placement: "hero"/.test(code) && /placement: "page_end"/.test(code),
    `${PAGE}: each share control must name its placement in the tracked meta`);
  ok((code.match(/event="event_share"/g) || []).length >= 2, `${PAGE}: both controls report the same event name`);
}

if (fail.length) {
  console.error(`check-event-photo-rights: ${fail.length} FAILED (${pass} passed)`);
  for (const m of fail) console.error("  ✗ " + m);
  process.exit(1);
}
console.log(`check-event-photo-rights: ${pass} assertions passed (${ids.length} consented set(s), ${paths.length} hosted image(s))`);
