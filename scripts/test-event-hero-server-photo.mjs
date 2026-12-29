// scripts/test-event-hero-server-photo.mjs — an event page's Google place hero
// photo is in the FIRST HTML, read on the server for free, with its credit.
//
// THE PROBLEM (PostHog web_vitals, phones, 2026-12-29): an event hero whose src
// names a Google place (/api/photo?ref=places/<id>/.. or ?place=<id>, e.g. the
// venue photo rung) was sent as a "Loading photo" tile. The phone had to run the
// page code and ask /api/photo?..&fmt=json before the picture could even start
// loading: the slower quarter of those visits waited 2.7 to 4.4 seconds in
// December and 12 seconds in the last week, against well under a second for
// pages whose photo was in the HTML. Live HTML of
// /florida-events/light-up-the-bayou-tarpon-springs-2026 showed the tile and no <img>.
//
//   Part A  lib/eventHeroPhotoServer.js, executed: it asks resolvePlacePhoto
//           with googleSurface:false + probe:true (no Google request, no grant),
//           maps the answer to the /api/photo JSON shape, keeps a Google photo
//           only as the saved copy of THAT place with its Maps credit, and
//           returns null for every other case (slow, error, live Google URL,
//           another place, owned src). The REAL resolver runs with a fake store:
//           zero spend authorizations and zero network calls.
//   Part B  the shipped EventHeroPhotoProvider + EventPlacePhoto + EventHeroCredit,
//           rendered on the server: with the server answer the hero is an <img>
//           of the saved copy, eager and high priority, with a preload and the
//           author + "Google Maps" credit in the same HTML. Without it (or for a
//           non-hero photo, or another src) the old quiet tile is unchanged.
//   Part C  both event templates pass the server answer to the provider.
//
// Run: node scripts/test-event-hero-server-photo.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const GID = "ChIJEventHeroServer0001";
const OTHER = "ChIJEventHeroServer0002";
const HASH = "cd".repeat(32);
const STORED = `/api/photo/stored/${GID}?v=${HASH}`;
const REF_SRC = `/api/photo?ref=${encodeURIComponent(`places/${GID}/photos/wfplacediscovery`)}&w=800`;
const PLACE_SRC = `/api/photo?place=${GID}&g=2&w=640`;
const CREDIT = { name: "Ana Lopez", uri: "https://maps.google.com/contrib/1", mapsUri: "https://maps.google.com/?cid=1", authors: [{ name: "Ana Lopez", uri: "https://maps.google.com/contrib/1" }] };

// ═══ Part A — the server reader ═══
const { loadEventHeroPhoto, heroAnswerFromResult } = await import("../lib/eventHeroPhotoServer.js");
const storedResult = { type: "redirect", location: STORED, reason: "google-stored", credit: CREDIT, stored: true };
{
  const seen = [];
  const resolve = async (input) => { seen.push(input); return storedResult; };
  const a = await loadEventHeroPhoto(REF_SRC, { resolve });
  eq(seen.length, 1, "a ?ref=places/<id>/photos/.. hero asks the resolver exactly once");
  const q = seen[0];
  ok(q.place === GID && q.googleSurface === false && q.probe === true && q.retainGoogle === true && q.storedSurface === true,
    `the ask can never reach Google: googleSurface false, probe true, saved copy allowed (got ${JSON.stringify(q)})`);
  ok(!("authorizeSpend" in q), "no spend authorizer is ever passed");
  eq(a, { src: STORED, source: "google", placeId: GID, credit: { name: "Ana Lopez", uri: CREDIT.uri, mapsUri: CREDIT.mapsUri, authors: CREDIT.authors } },
    "the saved copy comes back in the /api/photo JSON shape with its full credit");
  const byPlace = await loadEventHeroPhoto(PLACE_SRC, { resolve: async () => storedResult });
  ok(byPlace && byPlace.src === STORED, "a ?place=<id> hero is read the same way");
}
{
  let calls = 0;
  const resolve = async () => { calls++; return storedResult; };
  eq(await loadEventHeroPhoto(STORED, { resolve }), null, "an already pinned saved copy needs no server read (EventPlacePhoto paints it directly)");
  eq(await loadEventHeroPhoto("/place-photos/x/hero.jpg", { resolve }), null, "an owned photo needs no server read");
  eq(await loadEventHeroPhoto("https://upload.wikimedia.org/a.jpg", { resolve }), null, "a licensed https photo needs no server read");
  eq(await loadEventHeroPhoto("/api/photo?place=evt-123", { resolve }), null, "an event id in ?place= is never a lookup");
  eq(await loadEventHeroPhoto("", { resolve }), null, "no src, no lookup");
  eq(calls, 0, "none of those asked the resolver");
}
{
  const t0 = Date.now();
  const slow = await loadEventHeroPhoto(REF_SRC, { resolve: () => new Promise((r) => setTimeout(() => r(storedResult), 2000)), timeoutMs: 40 });
  eq(slow, null, "a slow answer is dropped: the page keeps the browser lookup");
  ok(Date.now() - t0 < 1000, "and the page is not held for it");
  eq(await loadEventHeroPhoto(REF_SRC, { resolve: async () => { throw new Error("store down"); } }), null, "an error is a null, never a broken page");
  eq(await loadEventHeroPhoto(REF_SRC, { resolve: async () => ({ type: "miss", location: null, reason: "not-google-surface" }) }), null, "a miss is a null");
}
{
  eq(heroAnswerFromResult(GID, { type: "redirect", location: "https://lh3.googleusercontent.com/p/abc", reason: "google", credit: CREDIT }), null,
    "a live Google image URL is never put in a page");
  eq(heroAnswerFromResult(GID, { ...storedResult, location: `/api/photo/stored/${OTHER}?v=${HASH}` }), null, "a saved copy of ANOTHER place is refused");
  eq(heroAnswerFromResult(GID, { ...storedResult, location: `/api/photo/stored/${GID}` }), null, "a saved copy not pinned to its hash is refused");
  eq(heroAnswerFromResult(GID, { ...storedResult, credit: { ...CREDIT, mapsUri: null } }), null, "a Google photo without its Maps credit is refused");
  eq(heroAnswerFromResult(GID, { type: "redirect", location: "/api/photo?place=" + GID, reason: "inventory" }), null, "a proxy URL other than the pinned saved copy is refused");
  eq(heroAnswerFromResult(GID, { type: "redirect", location: "javascript:alert(1)", reason: "inventory" }), null, "a non https, non local URL is refused");
  const lic = heroAnswerFromResult(GID, { type: "redirect", location: "https://upload.wikimedia.org/a.jpg", reason: "inventory", photoSource: "licensed", credit: { name: "Jo", uri: "https://commons.wikimedia.org/wiki/File:A.jpg", license: "CC BY 4.0" } });
  eq(lic, { src: "https://upload.wikimedia.org/a.jpg", source: "licensed", placeId: GID, credit: { name: "Jo", uri: "https://commons.wikimedia.org/wiki/File:A.jpg", license: "CC BY 4.0" } },
    "Wayfind's own licensed photo of the place keeps its licence credit");
  eq(heroAnswerFromResult(GID, { type: "redirect", location: "/place-photos/own/a.jpg", reason: "inventory" }), { src: "/place-photos/own/a.jpg", source: "wayfind", placeId: GID, credit: null },
    "an owned photo with no credit is Wayfind's own, like the JSON route");
}
{
  // The REAL resolver, with a fake saved copy and every network seam counted.
  const { resolvePlacePhoto } = await import("../lib/placePhotoServe.js");
  let net = 0, reads = 0;
  const saved = { src: STORED, url: STORED, source: "google", credit: CREDIT, version: HASH };
  const deps = {
    photoStore: { read: async (id) => { reads++; return id === GID ? saved : null; }, claim: async () => { net++; return null; }, save: async () => { net++; }, fail: async () => { net++; } },
    inventoryGet: async () => null,
    probeUri: async () => { net++; return null; },
    fetchOwnedUri: async () => { net++; throw new Error("no network in this guard"); },
    fetchImpl: async () => { net++; throw new Error("no network in this guard"); },
    breakerOpen: async () => null,
    tripBreaker: async () => { net++; },
  };
  const real = (input) => resolvePlacePhoto({ ...input, authorizeSpend: async () => { net += 100; return { ok: true }; } }, deps);
  const a = await loadEventHeroPhoto(REF_SRC, { resolve: real });
  ok(a && a.src === STORED && a.source === "google" && a.credit.mapsUri === CREDIT.mapsUri, "the real resolver returns the saved copy with its credit");
  eq(reads, 1, "one saved copy read");
  eq(net, 0, "zero spend authorizations and zero network calls, even with an authorizer present");
  reads = 0;
  const none = await loadEventHeroPhoto(`/api/photo?place=${OTHER}`, { resolve: real });
  eq(none, null, "no saved copy: null (the browser lookup stays as it was)");
  eq(net, 0, "and still no spend and no network");
}

// ═══ Part B — the shipped components, rendered on the server ═══
// The provider must be the SAME module instance EventPlacePhoto reads its context
// from, so it is taken from the photo's own executed module graph.
let graph;
const photoMod = await loadComponent(path.join(REPO, "app/components/EventPlacePhoto.js"), REPO, { onGraph(g) { graph = g; } });
const EventPlacePhoto = photoMod.default;
const ctxFile = graph && graph.get(path.join(REPO, "app/components/EventHeroPhotoContext.js"));
ok(!!ctxFile, "control: the photo's executed graph includes its hero context module");
const credMod = await import(pathToFileURL(ctxFile).href);
const { EventHeroPhotoProvider, EventHeroCredit } = credMod;
const answer = { src: STORED, source: "google", placeId: GID, credit: CREDIT };
const render = (props, kids) => renderToStaticMarkup(h(EventHeroPhotoProvider, props, ...kids));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/&/g, "&amp;");
const credit = h(EventHeroCredit, { isVenue: true, style: {}, linkStyle: {} });
{
  const html = render({ src: REF_SRC, initialPhoto: answer }, [h(EventPlacePhoto, { hero: true, priority: true, src: REF_SRC, name: "Spring Bayou" }), credit]);
  ok(new RegExp(`<img[^>]+src="${esc(STORED)}"`).test(html), `the hero is an <img> of the saved copy in the server HTML (got ${html.slice(0, 200)})`);
  ok(/<img[^>]+loading="eager"/.test(html) && /<img[^>]+fetchPriority="high"/i.test(html), "and it loads eagerly at high priority");
  const preloads = (html.match(/<link\b[^>]*>/g) || []).filter((t) => /rel="preload"/.test(t) && /as="image"/.test(t));
  ok(preloads.some((t) => t.includes(`href="${STORED}"`) && /fetchpriority="high"/i.test(t)), `with a high priority preload of the same file (got ${JSON.stringify(preloads)})`);
  ok(!/data-photo-fallback/.test(html), "no loading tile");
  ok(!html.includes("/api/photo?"), "the bare /api/photo lookup URL never reaches the HTML");
  ok(/data-event-hero-credit/.test(html) && html.includes("Ana Lopez") && html.includes("Google Maps") && html.includes(CREDIT.mapsUri.replace(/&/g, "&amp;")),
    "the author and the Google Maps credit are in the same HTML as the picture");
}
{
  const plain = render({ src: REF_SRC }, [h(EventPlacePhoto, { hero: true, priority: true, src: REF_SRC, name: "x" }), credit]);
  ok(!/<img/.test(plain) && /data-photo-fallback="pending"/.test(plain) && !/data-event-hero-credit/.test(plain), "without a server answer the old quiet tile and no credit are unchanged");
  const notHero = render({ src: REF_SRC, initialPhoto: answer }, [h(EventPlacePhoto, { src: REF_SRC, name: "x" })]);
  ok(!/<img/.test(notHero) && /pending/.test(notHero), "only the hero photo uses the server answer");
  const otherSrc = `/api/photo?place=${OTHER}`;
  const mismatch = render({ src: REF_SRC, initialPhoto: answer }, [h(EventPlacePhoto, { hero: true, src: otherSrc, name: "x" })]);
  ok(!/<img/.test(mismatch), "an answer for one src is never painted for another src");
  const owned = render({ src: "/events/a.jpg", initialPhoto: answer }, [h(EventPlacePhoto, { hero: true, priority: true, src: "/events/a.jpg", name: "x" })]);
  ok(/<img[^>]+src="\/events\/a\.jpg"/.test(owned) && !owned.includes(STORED), "an owned hero is untouched by a stray answer");
  const junk = render({ src: REF_SRC, initialPhoto: { src: "" } }, [h(EventPlacePhoto, { hero: true, src: REF_SRC, name: "x" })]);
  ok(!/<img/.test(junk) && /pending/.test(junk), "an empty answer is ignored");
}

// ═══ Part C — both templates pass the server answer ═══
{
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const fl = strip(readFileSync(path.join(REPO, "app/florida-events/[slug]/page.js"), "utf8"));
  ok(/const\s+heroPhoto\s*=\s*await\s+loadEventHeroPhoto\(\s*heroSrc\s*\)/.test(fl), "florida-events reads the hero photo for its heroSrc");
  ok(/<EditorialStandard[\s\S]{0,200}heroPhoto=\{heroPhoto\}/.test(fl), "florida-events passes it to EditorialStandard");
  const ed = strip(readFileSync(path.join(REPO, "app/components/EditorialStandard.js"), "utf8"));
  ok(/<EventHeroPhotoProvider\s+src=\{heroSrc \|\| ""\}\s+initialPhoto=\{heroPhoto\}>/.test(ed), "EditorialStandard hands it to the hero provider");
  const city = strip(readFileSync(path.join(REPO, "app/events/[city]/[slug]/page.js"), "utf8"));
  ok(/const\s+heroPhoto\s*=\s*e\.image\s*\?\s*await\s+loadEventHeroPhoto\(\s*e\.image\s*\)/.test(city), "events/[city]/[slug] reads the hero photo for e.image");
  ok(/<EventHeroPhotoProvider\s+src=\{e\.image \|\| ""\}\s+initialPhoto=\{heroPhoto\}>/.test(city), "events/[city]/[slug] hands it to the hero provider");
  // The event pages are static (ISR). The store and inventory reads use
  // cache:"no-store", which 500s a static page unless the read runs inside
  // unstable_cache (first preview of this change, 2026-12-29).
  const lib = strip(readFileSync(path.join(REPO, "lib/eventHeroPhotoServer.js"), "utf8"));
  ok(/cachedRead\s*=\s*unstable_cache\(\s*async\s*\(id\)\s*=>\s*heroAnswerFromResult\(id,\s*await\s+resolvePlacePhoto\(/.test(lib), "the production read of resolvePlacePhoto runs inside unstable_cache");
  ok(/deps\.resolve\s*\?[\s\S]{0,200}:\s*defaultRead\(placeId\)/.test(lib), "and every page read without a test resolver goes through that cached read");
}

console.log(`test-event-hero-server-photo: OK — ${n} assertions. Server reader executed with fake and REAL resolver (0 spend, 0 network); shipped hero components server-rendered with and without the answer; 2 templates wired; production read pinned inside unstable_cache (static pages).`);
