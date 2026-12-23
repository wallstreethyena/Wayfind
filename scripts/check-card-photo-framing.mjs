// scripts/check-card-photo-framing.mjs — card photos fill their slot edge to edge.
//
// Owner, 2026-11-30 ("wtf is wrong with these pictures"): Local Guide rail cards
// drew their landscape photo with object-fit:contain inside the tall, narrow
// .wf-place-card-media slot, so the photo shrank to a small centered strip
// between two empty gray bands and the credit floated on the empty band. The
// cause was RailCard's `fullFramePhoto` prop (#2869), an inline objectFit
// "contain" that beat the stylesheet's cover rule; the same pattern lived in the
// guide page full-frame figure and in CheckedCreatorPost.
//
// This guard keeps the class of bug out globally:
//   1. no object-fit contain anywhere in app/ or lib/ (comments ignored) except
//      the reviewed non-card uses in ALLOW below, each pinned to an exact count
//      with a reason. A new contain fails; a removed one makes its entry stale
//      and fails too, so the list only shrinks;
//   2. RENDERED: every guide card whose photo is a full-frame documentary
//      photo, a plain RailCard and a RailCard handed a stray fullFramePhoto
//      prop all draw their photo with object-fit cover, with the credit inside
//      the media slot;
//   3. the card media stylesheet (the real exported WF_PLACE_CARD_CSS) forces
//      cover with !important, so no inline style can letterbox a card photo;
//   4. the guide page full-frame figure covers its frame, and the credit sits
//      over the bottom of the card photo;
//   5. no caller passes fullFramePhoto or preserveFraming contain styling.
// Negative controls prove the matcher catches each spelling.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { GUIDES } from "../lib/guides.js";
import { GUIDE_CARD_PHOTOS } from "../lib/guideCardPhotoIndex.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const ROOTS = ["app", "lib"];
const CONTAIN = /object-fit\s*:\s*contain|objectFit\s*:[^,;}\n]{0,80}?["'`]contain["'`]/gi;

// file -> [count, reason]. Every entry is a logo, mascot, lightbox or viewer,
// never a fixed card slot.
const ALLOW = {
  "app/api/og/card.jsx": [1, "OG share image: the full frame credit layout draws on a transparent canvas over the brand ink, not a card slot"],
  "app/command-center/command-center.module.css": [1, "internal command center brand logo"],
  "app/components/BooCompanion.js": [1, "Boo mascot pose art"],
  "app/components/CardPhoto.js": [1, "PhotoViewer dialog: height auto, the whole photo at its own aspect, no fixed slot"],
  "app/components/CollectionHero.js": [1, "seasonal Wayfind wordmark"],
  "app/components/EditorialLandingHero.js": [1, "Wayfind brand mark"],
  "app/components/PhotoLightbox.js": [1, "full screen lightbox: width and height auto, no bands"],
  "lib/placeDetailPhotoStandard.js": [1, "place detail galleries only: preserve the whole image over its blurred backdrop, never a feed card"],
  "app/components/PlaceDetailPhotoHeader.js": [1, "detail header: height auto, the whole photo at its own aspect"],
  "app/components/PortraitAwareImg.js": [1, "portrait photo over a blurred cover backdrop of itself (check-portrait-photo-fit.mjs), so there are no empty bands"],
  "app/components/PoweredByStrip.js": [1, "partner logos"],
  "app/components/WayfindPlannerSheet.js": [2, "Boo mascot art in the planner sheet"],
  "app/components/sheets/Intro.js": [1, "intro brand logo"],
  "app/go/florida/florida.module.css": [1, "Florida landing logo tile"],
  "app/group-plans/GroupFrame.js": [1, "group plans nav brand mark"],
  "app/guides/universal-orlando-christmas-2026/page.module.css": [1, ".uncroppedFood: height and aspect auto, the photo sizes to itself so nothing letterboxes"],
  "app/home.js": [1, "photo lightbox: max width and height 100%, no fixed slot"],
};

export function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
}
export function containCount(src) {
  return (stripComments(src).match(CONTAIN) || []).length;
}

const fails = [];
let checks = 0;
const check = (cond, msg) => { checks++; if (!cond) fails.push(msg); };
const read = (f) => fs.readFileSync(f, "utf8");

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules" && !e.name.startsWith(".")) walk(p, out); }
    else if (/\.(m?jsx?|tsx?|css)$/.test(e.name)) out.push(p.split(path.sep).join("/"));
  }
  return out;
}

const seen = new Set();
let scanned = 0;
for (const root of ROOTS) for (const f of walk(root)) {
  scanned++;
  const n = containCount(read(f));
  const allow = ALLOW[f];
  if (allow) { seen.add(f); check(n === allow[0], `${f}: ${n} object-fit contain use(s), ALLOW pins ${allow[0]}. A new use must be reviewed; a removed one means the entry must shrink.`); }
  else check(n === 0, `${f}: object-fit contain is not allowed here (${n} use(s)). Card and guide photos fill their slot with cover; if this is a logo or lightbox, add it to ALLOW with a reason.`);
}
for (const f of Object.keys(ALLOW)) check(seen.has(f), `${f}: ALLOW entry is stale, the file no longer exists; delete it`);

// Rendered cards. A full-frame guide photo is exactly what used to letterbox.
const RailCard = (await loadComponent(path.join(ROOT, "app/components/RailCard.js"), ROOT)).default;
const GuideDiscoveryCard = (await loadComponent(path.join(ROOT, "app/components/GuideDiscoveryCard.js"), ROOT)).default;
const { WF_PLACE_CARD_CSS } = await loadComponent(path.join(ROOT, "app/components/css.js"), ROOT);
const h = React.createElement;
export function cardPhotoFit(html) {
  const doc = new JSDOM(html).window.document;
  const img = doc.querySelector(".wf-place-card-media > img, .wf-place-card-media img");
  if (!img) return { fit: "", credit: false };
  const credit = !!img.closest(".wf-place-card-media").querySelector(".wf-place-card-photo-attr");
  return { fit: img.style.objectFit, credit };
}
const fullFrameSlugs = Object.keys(GUIDES).filter((slug) => GUIDE_CARD_PHOTOS[slug]?.hero?.fullFrame);
check(fullFrameSlugs.length >= 10, `positive control: ${fullFrameSlugs.length} full-frame guide photos found (expected the field guides plus Gasparilla)`);
for (const slug of fullFrameSlugs) {
  const got = cardPhotoFit(renderToStaticMarkup(h(GuideDiscoveryCard, { guide: { slug, ...GUIDES[slug] } })));
  check(got.fit === "cover", `${slug}: guide card photo renders object-fit ${JSON.stringify(got.fit)}, want cover`);
  check(got.credit, `${slug}: guide card credit must sit inside the photo slot`);
}
const placeProps = { photo: "/guides/verified/apollo-beach-manatees-hero.jpg", photoAttr: "Roman Eugeniusz", title: "Manatee Viewing Center", href: "/p/x" };
for (const [label, props] of [["plain RailCard", placeProps], ["RailCard given a stray fullFramePhoto", { ...placeProps, fullFramePhoto: true }]]) {
  const got = cardPhotoFit(renderToStaticMarkup(h(RailCard, props)));
  check(got.fit === "cover", `${label}: photo renders object-fit ${JSON.stringify(got.fit)}, want cover`);
}
// Owner, 2026-12-22 ("what is this on top of the pictures"): #3621 moved the
// rank tag ahead of the photo, so the first-child rule stretched the tag over
// the whole picture on every ranked RailCard. The photo is the first child.
export function mediaLead(html) {
  const first = new JSDOM(html).window.document.querySelector(".wf-place-card-media")?.firstElementChild;
  return first ? (first.classList.contains("wf-place-card-rank") ? "rank" : "photo") : "none";
}
const slides = [{ src: "/a.jpg" }, { src: "/b.jpg" }];
for (const [label, props] of [["photo", placeProps], ["no photo", { ...placeProps, photo: null, photoAttr: null }], ["photo slides", { ...placeProps, photoSlides: slides }]]) {
  const html = renderToStaticMarkup(h(RailCard, { ...props, rank: 11 }));
  check(html.includes("wf-place-card-rank"), `ranked RailCard (${label}): the rank tag still renders`);
  check(mediaLead(html) === "photo", `ranked RailCard (${label}): the rank tag must come after the photo, or it is stretched over the picture`);
}
assert.equal(mediaLead('<div class="wf-place-card-media"><span class="wf-place-card-rank">1</span><img></div>'), "rank", "positive control: mediaLead catches a leading rank tag");
check(/\.wf-place-card-media>\.wf-place-card-rank\{width:34px!important;height:34px!important;min-height:0!important\}/.test(WF_PLACE_CARD_CSS), "WF_PLACE_CARD_CSS: the rank tag keeps its own small size even as a first child");
// Positive control for cardPhotoFit: a letterboxed slot is read as contain.
assert.equal(cardPhotoFit('<div class="wf-place-card-media"><img style="object-fit:contain"><span class="wf-place-card-photo-attr">x</span></div>').fit, "contain", "positive control: cardPhotoFit reads contain");

const cssRule = (css, sel) => { const i = css.indexOf(sel + "{"); return i < 0 ? "" : css.slice(i, css.indexOf("}", i) + 1); };
const media = cssRule(WF_PLACE_CARD_CSS, ".wf-place-card-media>:first-child");
check(media.includes("object-fit:cover!important"), "WF_PLACE_CARD_CSS: .wf-place-card-media>:first-child must force object-fit:cover!important");
check(media.includes("width:100%!important;height:100%!important"), "WF_PLACE_CARD_CSS: the card photo must fill the slot width and height");
const attr = cssRule(WF_PLACE_CARD_CSS, ".wf-place-card-photo-attr");
check(attr.includes("position:absolute") && attr.includes("bottom:"), "WF_PLACE_CARD_CSS: the card photo credit must sit absolutely over the bottom of the photo");

const fig = stripComments(read("app/components/GuideFigure.module.css"));
const ff = cssRule(fig.replace(/\s*\{\s*/g, "{").replace(/;\s*/g, ";").replace(/:\s*/g, ":"), ".figure[data-full-frame] .img");
check(ff.includes("object-fit:cover"), "GuideFigure: the full-frame image must use object-fit cover");

// No caller may bring back the per-card letterbox switches.
export const letterboxSwitch = (src) => /fullFramePhoto|preserveFraming\s*\?\s*\{\s*objectFit/.test(stripComments(src));
assert.ok(letterboxSwitch("<RailCard fullFramePhoto={art.fullFrame} />") && letterboxSwitch("style={photo.preserveFraming ? { objectFit: \"contain\" } : undefined}"), "positive control: letterboxSwitch finds both switches");
for (const f of walk("app")) check(letterboxSwitch(read(f)) === false, `${f}: fullFramePhoto or preserveFraming letterboxing is gone; card photos always cover`);

// Negative controls.
for (const bad of ['img{object-fit:contain}', 'img { object-fit : contain }', 'style={{ objectFit: "contain" }}', "style={{objectFit:'contain'}}", 'style={{ objectFit: big ? "contain" : "cover" }}', 'a{OBJECT-FIT:CONTAIN}']) assert.equal(containCount(bad), 1, "red proof: " + bad);
for (const good of ['img{object-fit:cover}', '/* object-fit:contain was the bug */ img{object-fit:cover}', '// objectFit: "contain" letterboxed\nconst s = { objectFit: "cover" };', 'a{contain:paint}']) assert.equal(containCount(good), 0, "green proof: " + good);
checks += 10;

if (fails.length) {
  console.error(`check-card-photo-framing FAILED (${fails.length}):\n - ` + fails.join("\n - "));
  process.exit(1);
}
console.log(`check-card-photo-framing: OK — ${checks} assertions; ${scanned} app/lib files scanned, object-fit contain only in ${Object.keys(ALLOW).length} reviewed non-card files; RailCard, card CSS, guide figure and creator post photos all cover; negative controls pass.`);
