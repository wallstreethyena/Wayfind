#!/usr/bin/env node
// scripts/check-christmas-card-photo-slot.mjs: a Christmas card never shows an
// empty photo panel, and never a credit badge on a photo that did not load.
//
// Live 2026-10-14 (owner screenshot): the "Very Merry" card painted an empty
// dark panel with only the round "©". main #1764 made every CardPhoto outcome
// end in the ONE shared PhotoFallbackTile; this guard locks the Christmas cards
// onto it:
//   A. Server render (jsxLoad + react-dom/server) of the REAL browse card
//      (ChristmasBrowseCard) and the real RailCard with the rails' props, for
//      all 8 Christmas rails:
//        no photo       -> the designed event tile (main's EventPlaceholderTile)
//        credited photo -> PhotoFallbackTile (data-photo-fallback) while pending
//        no credit badge on either, even when a credit label was passed
//        a direct licensed photo keeps its required credit
//   B. Chromium mounts the REAL CardPhoto + PhotoFallbackTile with the Christmas
//      fallbackCategory and answers its photo request with a miss, a 500, a
//      network failure and an undecodable image: each ends in the tile
//      (data-photo-fallback="unavailable", the Christmas glyph), no <img>, no
//      credit. A good Google photo replaces the tile (positive control).
import { shortPhotoCredit } from "../lib/shortPhotoCredit.js";
import { readFileSync, readdirSync as readdirSyncFs } from "node:fs";
import path from "node:path";
import { mock } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { mergeChristmasResearch } from "../lib/christmasResearch.js";
import { christmasEventCard } from "../lib/christmasCards.js";
import { enrichChristmasEvent } from "../lib/christmasPool.js";
import { CHRISTMAS_INTENT_RAIL_DEFS, christmasEventRail } from "../lib/christmasIntentRails.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("  FAIL:", m)); };
const TODAY = "2026-10-14";
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const { CAT_GLYPH } = await loadComponent(path.join(ROOT, "app/components/PhotoFallbackTile.js"), ROOT);
ok(CAT_GLYPH.christmas === "🎄", "PhotoFallbackTile has the Christmas glyph");
const kitIcons = Object.fromEntries([...(/export const CAT_ICONS = \{([^}]*)\}/.exec(read("app/components/kit.js"))?.[1] || "").matchAll(/(\w+):\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));
ok(Object.keys(kitIcons).length >= 6 && Object.entries(kitIcons).every(([k, v]) => CAT_GLYPH[k] === v), "CAT_GLYPH stays in parity with kit.js CAT_ICONS");
// One tile: only PhotoFallbackTile emits the fallback marker (as a JSX
// attribute) anywhere in app/ and lib/.
const walk = (d) => readdirSyncFs(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(?:js|jsx|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []);
const markerFiles = [...walk(path.join(ROOT, "app")), ...walk(path.join(ROOT, "lib"))].filter((f) => /data-photo-fallback=\{/.test(readFileSync(f, "utf8"))).map((f) => path.relative(ROOT, f));
ok(markerFiles.length === 1 && markerFiles[0] === "app/components/PhotoFallbackTile.js", `PhotoFallbackTile is the one fallback tile (marker emitted only by: ${markerFiles.join(", ")})`);

// ── A. Server render ────────────────────────────────────────────────────────
const { default: RailCard } = await loadComponent(path.join(ROOT, "app/components/RailCard.js"), ROOT);
const { ChristmasBrowseCard } = await loadComponent(path.join(ROOT, "app/components/ChristmasBrowse.js"), ROOT);
const cards = mergeChristmasResearch([]).filter((e) => christmasEventRail(e)).map((e) => christmasEventCard(enrichChristmasEvent(e, new Map()), { today: TODAY }));
ok(cards.length >= 400 && cards.filter((c) => !c.image).every((c) => c.placeholder), `every photoless Christmas card carries main's event tile (${cards.length} cards)`);

const mediaOf = (html) => { const i = html.indexOf('class="wf-place-card-media"'); const j = html.indexOf('class="wf-place-card-content"', i); return i < 0 ? "" : html.slice(i, j < 0 ? undefined : j); };
const BADGE = /wf-place-card-photo-attr|data-card-photo-credit/;
const EMPTY_SPAN = /data-card-photo-request="[^"]*"[^>]*>\s*<\/span>/;
const railProps = (card) => ({
  // The props ChristmasIntentRails passes (wiring asserted statically below).
  photo: card.image || null, placeholder: !card.image ? card.placeholder || null : null, photoFallbackCategory: "christmas",
  visitFacts: card, photoAttr: card.photoAttr || null, photoAttrHref: card.photoAttrHref || null,
  title: card.title || card.name, eyebrow: "CHRISTMAS", rank: 1, when: card.when, facts: [card.city], take: card.hook, href: card.detailHref || card.url || null,
});
const VARIANTS = [
  ["no photo", null, null],
  ["credited photo, pending", "/api/photo?place=ChIJChristmasSlotTest01&w=640", null],
  ["credited photo with a credit label passed", "/api/photo?place=ChIJChristmasSlotTest02&w=640", "Google Maps"],
  ["direct licensed photo", "/guides/verified/test-photo.webp", "Photographer, CC BY 4.0"],
];
let rendered = 0;
// The cards and RailCard's expiry check must use the same fixture date.
mock.timers.enable({ apis: ["Date"], now: new Date(`${TODAY}T16:00:00Z`) });
for (const def of CHRISTMAS_INTENT_RAIL_DEFS) {
  // The hospitality shelf is initially populated by verified PLACE offerings,
  // not wf_events research. Keep the eight existing research controls real;
  // exercise the new shared-card path with an explicit place fixture.
  const hospitalityPlace = def.id === "seasonal-food" ? { id: "fixture-festive-cafe", name: "Festive Cafe", kind: "place", christmasRail: def.id, seasonalWhen: "Nov 20 – Jan 3", take: "Verified seasonal menu fixture." } : null;
  const base = cards.find((c) => c.christmasRail === def.id && !c.image) || cards.find((c) => c.christmasRail === def.id) || hospitalityPlace;
  ok(!!base, `${def.id}: ${hospitalityPlace ? "place fixture exercises the hospitality rail" : "a real card exists for this rail"}`);
  if (!base) continue;
  const tile = base.placeholder || cards.find((c) => c.placeholder)?.placeholder;
  for (const [label, image, attr] of VARIANTS) {
      // A rail whose every real card already has a gallery (seasonal-food after
    // the maps2 photos) would otherwise keep those photos on the spread, and
    // the browse card renders card.photos ahead of card.image. The variant
    // under test is the image argument, so the real gallery is cleared.
    const card = {
      ...base,
      image,
      photos: [],
      ...(base.ticketRow ? { ticketRow: { ...base.ticketRow, photos: [] } } : {}),
      placeholder: image ? null : tile,
      photoAttr: attr,
      photoAttrHref: attr ? "https://example.org/credit" : null,
    };
    for (const [surface, html] of [
      ["rail", renderToStaticMarkup(React.createElement(RailCard, railProps(card)))],
      ["browse", renderToStaticMarkup(React.createElement(ChristmasBrowseCard, { card, rank: 1, today: TODAY }))],
    ]) {
      rendered++;
      if (surface === "browse") {
        // Owner direction 2026-11-01: the browse wears the one ticket card (.xm-card),
        // so its photo slot is the card's own .xm-photo: the designed tile with no
        // photo, a real <img> otherwise, a credit line for a licensed or Google photo,
        // and never an empty slot.
        const where2 = `${def.id} browse, ${label}`;
        const slot = /<div class="xm-photo"[\s\S]*?(?=<div class="xm-body")/.exec(html)?.[0] || "";
        ok(slot.length > 0, `${where2}: the ticket card photo slot rendered`);
        if (!image) ok(/data-event-tile/.test(slot) && slot.includes(tile.label) && !/<img/.test(slot), `${where2}: the designed event tile, no image`);
        else ok(/<img[^>]+src="/.test(slot) && slot.includes(image.replace(/&/g, "&amp;")), `${where2}: the photo renders in the slot`);
        const credit = /<p class="xm-credit"[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1] || "";
        if (image && attr) ok(credit.includes(shortPhotoCredit(attr)), `${where2}: a licensed photo keeps its required credit`);
        else if (image && image.startsWith("/api/photo")) ok(credit.includes("Google Maps"), `${where2}: a Google photo says so`);
        else ok(!/[A-Za-z]/.test(credit.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, "")), `${where2}: no credit without a photo`);
        continue;
      }
      const media = mediaOf(html);
      const where = `${def.id} ${surface}, ${label}`;
      ok(media.length > 0, `${where}: the media slot rendered`);
      if (!image) ok(/data-artwork="illustration"/.test(media) && media.includes(tile.label) && !/<img/.test(media), `${where}: the designed event tile, no image`);
      else if (image.startsWith("/api/photo")) ok(/data-card-photo-request=/.test(media) && /data-photo-fallback="pending"/.test(media) && /role="img"/.test(media), `${where}: PhotoFallbackTile holds the slot while the photo loads`);
      else ok(/<img[^>]+src="\/guides\/verified\/test-photo\.webp"/.test(media), `${where}: the direct photo renders`);
      ok(!EMPTY_SPAN.test(media), `${where}: never an empty photo span`);
      if (image && !image.startsWith("/api/photo")) ok(BADGE.test(media), `${where}: a direct licensed photo keeps its required credit`);
      else ok(!BADGE.test(media), `${where}: no credit badge without a loaded photo`);
    }
  }
}
mock.timers.reset();
const placeHtml = renderToStaticMarkup(React.createElement(RailCard, { title: "Festive Cafe", place: { id: "fixture-festive-cafe" }, score: "9.1", facts: ["6 mi"], chips: [{ key: "season", label: "Nov 20 – Jan 3" }, { key: "proof", label: "Proof source", onClick: () => {} }], take: "A verified holiday menu." }));
const placeMedia = mediaOf(placeHtml);
ok(placeHtml.includes("Nov 20 – Jan 3") && placeHtml.includes("Proof source") && placeMedia.includes("wf-place-photo-unavailable") && placeMedia.includes('data-photo-fallback="unavailable"') && !placeMedia.includes("Photo unavailable") && !/<img\b/.test(placeMedia), "hospitality place uses shared date chip, proof and safe media slots without hiding its score");
ok(BADGE.test('<a class="wf-place-card-photo-attr">©</a>') && EMPTY_SPAN.test('<span data-card-photo-request="/api/photo?x"></span>'), "positive control: the badge and empty span probes match their markup");

const rails = strip(read("app/components/ChristmasIntentRails.js")), browse = strip(read("app/components/ChristmasBrowse.js")), railCard = strip(read("app/components/RailCard.js"));
ok(/photoFallbackCategory="christmas"/.test(rails), "the rails pass the Christmas tile category (static)");
ok(/placeholder: card\.placeholder \|\| null/.test(browse) && /<TicketCard[\s/]/.test(browse), "the browse hands the card's designed tile to the one ticket card (static)");
ok(/fallbackCategory=\{photoFallbackCategory\}/.test(railCard), "RailCard hands that category to CardPhoto (static)");
ok(/\{photoAttr && shownPhoto && !creditedLane && imgFailed !== shownPhoto\s*\?/.test(railCard), "RailCard adds no credit on the credited lane and drops it when a direct photo fails (static)");

// ── B. Chromium: the credited lane's failures ───────────────────────────────
let chromium = null;
try { ({ chromium } = await import("@playwright/test")); } catch { chromium = null; }
const exe = process.argv.find((a) => a.startsWith("--browser="))?.slice(10) || undefined;
let browser = null;
if (chromium) { try { browser = await chromium.launch({ headless: true, executablePath: exe, args: ["--no-sandbox"] }); } catch { browser = null; } }
if (!browser) {
  if (process.argv.includes("--require-browser")) { console.log("  FAIL: browser required"); process.exit(1); }
  console.log("  note: Chromium unavailable, layer B (credited lane failures) NOT executed");
} else {
  const compile = (file) => ts.transpileModule(read(file), { compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const MODULES = { partnerImageUrl: "lib/partnerImageUrl.js", imageHostPolicy: "lib/imageHostPolicy.js", startImageUrl: "lib/startImageUrl.js", eventGridVenuePhoto: "lib/eventGridVenuePhoto.js", placePhoto: "lib/placePhoto.js", savedGooglePhoto: "lib/savedGooglePhoto.js", photoAnswers: "lib/photoAnswers.js", cardPhotoRequest: "lib/cardPhotoRequest.js", shortPhotoCredit: "lib/shortPhotoCredit.js", publicPhotoLicense: "lib/publicPhotoLicense.js", PhotoCreditLink: "app/components/PhotoCreditLink.js", PhotoFallbackTile: "app/components/PhotoFallbackTile.js", SavedPhotoCredit: "app/components/SavedPhotoCredit.js", SavedPhotoCreditLine: "app/components/SavedPhotoCreditLine.js", savedPhotoCreditBook: "lib/savedPhotoCreditBook.js", savedPhotoCreditLoader: "lib/savedPhotoCreditLoader.js", savedPhotoKey: "lib/savedPhotoKey.js", photoDedupe: "lib/photoDedupe.js", CardPhoto: "app/components/CardPhoto.js", cardPhotoRecovery: "app/components/cardPhotoRecovery.js" };
  const harness = "window.__src={" + Object.entries(MODULES).map(([k, f]) => JSON.stringify(k) + ":function(exports,module,require){" + compile(f) + "\n}").join(",") + "};"
    + "window.__cache={};window.__req=function(id){if(id==='react')return React;if(id==='react-dom')return ReactDOM;var b=id.split('/').pop().replace(/\\.js$/,'');if(!__src[b])throw new Error('harness: unresolved '+id);if(__cache[b])return __cache[b].exports;var m={exports:{}};__cache[b]=m;__src[b](m.exports,m,__req);return m.exports;};"
    + "window.__cardPhotoRecovery=__req('cardPhotoRecovery');window.__seq=0;window.__mount=function(id){var c=document.createElement('div');c.id='case'+(++__seq);c.className='wf-place-card-media';c.style.cssText='position:relative;overflow:hidden;width:140px;height:176px';document.getElementById('root').appendChild(c);ReactDOM.createRoot(c).render(React.createElement(__req('CardPhoto').default,{src:'/api/photo?place='+id+'&w=640',alt:'',fallbackCategory:'christmas',style:{width:'100%',height:'100%',objectFit:'cover'}}));return c.id;};";
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const mode = new Map();
    await page.route("**/*", async (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === "/api/photo") {
        const m = mode.get(u.searchParams.get("place")) || "miss";
        if (m === "500") return route.fulfill({ status: 500, body: "x" });
        if (m === "abort") return route.abort("failed");
        if (m === "miss") return route.fulfill({ json: { src: null, source: "none", credit: null } });
        if (m === "decode") return route.fulfill({ json: { src: "https://photo.test/broken.jpg", source: "google", credit: { mapsUri: "https://maps.google.com/x" } } });
        return route.fulfill({ json: { src: "https://photo.test/good.jpg", source: "google", credit: { mapsUri: "https://maps.google.com/x" } } });
      }
      if (u.hostname === "photo.test" && u.pathname === "/broken.jpg") return route.fulfill({ status: 404, body: "no" });
      if (u.hostname === "photo.test") return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#335544"/></svg>' });
      return route.fulfill({ contentType: "text/html", body: '<meta charset="utf-8"><div id="root"></div>' });
    });
    await page.goto("https://wayfind.test/");
    await page.clock.install();
    await page.addScriptTag({ path: path.join(ROOT, "node_modules/react/umd/react.development.js") });
    await page.addScriptTag({ path: path.join(ROOT, "node_modules/react-dom/umd/react-dom.development.js") });
    await page.addScriptTag({ content: harness });
    const state = (cid) => page.evaluate((id) => {
      const el = document.getElementById(id), tile = el.querySelector("[data-photo-fallback]");
      const imgs = [...el.querySelectorAll("img")];
      return { tile: tile?.getAttribute("data-photo-fallback") || null, label: tile?.getAttribute("aria-label") || "", glyph: tile?.textContent || "", img: imgs.length, painted: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, credit: !!el.querySelector("[data-card-photo-credit], .wf-place-card-photo-attr"), h: Math.round(el.getBoundingClientRect().height) };
    }, cid);
    const settle = async (cid, done) => { let s; for (let i = 0; i < 40; i++) { await page.clock.fastForward(20000); await page.waitForTimeout(60); s = await state(cid); if (done(s)) break; } return s; };
    let k = 0;
    for (const m of ["miss", "500", "abort", "decode"]) {
      const id = "ChIJChristmasSlotFail" + String(++k).padStart(2, "0");
      mode.set(id, m);
      const cid = await page.evaluate((id) => window.__mount(id), id);
      const s = await settle(cid, (x) => x.tile === "unavailable");
      ok(s.tile === "unavailable" && s.img === 0 && !s.credit && s.glyph.includes("🎄") && /Photo not available/.test(s.label) && s.h >= 100, `credited photo ${m}: PhotoFallbackTile with the Christmas glyph, no image, no credit (${JSON.stringify(s)})`);
    }
    const goodId = "ChIJChristmasSlotGood01";
    mode.set(goodId, "good");
    const gcid = await page.evaluate((id) => window.__mount(id), goodId);
    const g = await settle(gcid, (x) => x.painted === 1);
    ok(g.painted === 1 && !g.tile, `positive control: a loaded photo replaces the tile (${JSON.stringify(g)})`);
    ok(errors.length === 0, `no page errors (${errors.join(" | ")})`);
    await page.close();
  } finally { await browser.close(); }
}

// ── C. Ticket card polish (owner 2026-11-12): titles never cut with "…", no
// "Photo unavailable" text on the tile, a "note" price sits UNDER the button.
{
  const raw = read("app/components/ChristmasTicketCard.js");
  const src = strip(raw);
  const css = /XM_CARD_CSS = `([\s\S]*?)`;/.exec(raw)?.[1] || "";
  const titleRule = css.split("\n").find((l) => /^\.xm-card :is\(h2,h3\)\{/.test(l)) || "";
  ok(titleRule.length > 0, "found the .xm-card h2/h3 title rule");
  ok(!/line-clamp/.test(titleRule) && !/overflow:\s*hidden/.test(titleRule) && !/text-overflow/.test(titleRule), "ticket card title rule has no line-clamp, overflow:hidden or text-overflow");
  ok(/min-height:/.test(titleRule), "title rule keeps its min-height");
  ok(!/<small>\s*Photo unavailable\s*<\/small>/.test(src) && !/>\s*Photo unavailable\s*</.test(src), "no visible 'Photo unavailable' text in the ticket card");
  ok(/aria-label=\{tile\.label \+ ": photo unavailable"\}/.test(src) && /data-event-tile/.test(src), "no-photo tile keeps its designed tile and aria label");
  const { TicketCard } = await loadComponent(path.join(ROOT, "app/components/ChristmasTicketCard.js"), ROOT);
  const chrome = { eventPage: "Event page" };
  const base = { id: "t1", name: "A very long Christmas event title that would previously have been clipped by a two line clamp and shown with an ellipsis", chip: "Event", photos: [], placeholder: { icon: "🎄", label: "Christmas event" }, eventHref: "/christmas-in-florida/x", cta: { kind: "organizer", href: "https://example.com/t", label: "Get tickets", via: "via Example" } };
  const html = renderToStaticMarkup(React.createElement(TicketCard, { row: { ...base, price: { kind: "note", text: "Price not announced" } }, chrome }));
  ok(!/Photo unavailable<\/small>/.test(html) && /data-event-tile/.test(html), "rendered no-photo card: tile present, no visible Photo unavailable text");
  const iBuy = html.indexOf('class="xm-buy"'), iNote = html.indexOf('data-price-note');
  ok(iBuy > 0 && iNote > iBuy && /Price not announced/.test(html), "rendered note price: the ticket button comes first, the note beneath it");
  const noCta = renderToStaticMarkup(React.createElement(TicketCard, { row: { ...base, cta: null, price: { kind: "note", text: "Price not announced" } }, chrome }));
  ok(noCta.indexOf('class="xm-buy"') > 0 && noCta.indexOf('data-price-note') > noCta.indexOf('class="xm-buy"'), "rendered note price with no ticket link: the page button still comes first");
  const fromHtml = renderToStaticMarkup(React.createElement(TicketCard, { row: { ...base, price: { kind: "from", text: "$20" } }, chrome }));
  ok(/xm-pricerow/.test(fromHtml) && !/data-price-note/.test(fromHtml), "control: a 'from' price still renders the price row, no note");
}

console.log(`\ncheck-christmas-card-photo-slot: ${fail ? "FAIL" : "OK"}: ${pass} assertions (${rendered} server renders of ${CHRISTMAS_INTENT_RAIL_DEFS.length} rails x ${VARIANTS.length} photo states x 2 surfaces${browser ? "; Chromium: miss, 500, network failure, undecodable image, good photo" : ""})`);
process.exit(fail ? 1 : 0);
