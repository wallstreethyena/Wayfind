// scripts/test-detail-hero.mjs — compact Detail sheet when there is no real
// place photo. The Links Garage screenshot (250px pin-on-gradient) was
// BrandedImageFallback: Detail always reserved a 250px hero and FallbackImg
// of a missing src painted the branded pin. A photo-led hero exists ONLY
// when hasRealPlacePhoto(detail) is true.
import { readFileSync } from "fs";
import ts from "typescript";
import { hasRealPlacePhoto, mergeHealedPlacePhotos, detailHeroLayout } from "../lib/detailHero.js";
import { PLACE_DETAIL_PHOTO_STANDARD } from "../lib/placeDetailPhotoStandard.js";

let failures = 0;
const fail = (m) => { console.error("test-detail-hero: FAIL — " + m); failures++; };
const ok = (c, m) => { if (!c) fail(m); };

// Runtime state transition protection, wired through this existing build guard.
// A late answer must leave the pending strip on the same place.
ok(!detailHeroLayout(null, undefined, false).expanded, "an unkeyed detail still opens without a photo");
const compact = detailHeroLayout(null, "place-a", false);
ok(compact.expanded === false, "a photoless arrival starts compact");
ok(detailHeroLayout(compact, "place-a", true).expanded === true, "late photo receives the full-width gallery");
ok(detailHeroLayout(compact, "place-a", false) === compact, "failed photo keeps compact geometry");
const gallery = detailHeroLayout(compact, "place-b", true);
ok(gallery.expanded === true, "a different place with a photo starts with its full gallery");
ok(detailHeroLayout(gallery, "place-b", false).expanded === false, "a genuine miss collapses the media frame");
ok(detailHeroLayout(gallery, "place-c", false).expanded === false, "a different photoless place resets to compact");
ok(detailHeroLayout(compact, "place-a", false, true).expanded === true, "pending acquisition reserves a full-width frame");
const waiting = detailHeroLayout(null, "waiting", false, true);
ok(waiting.compact && waiting.expanded, "no initial image uses the compact pending height");
ok(!detailHeroLayout(waiting, "waiting", true).compact, "a late gallery fills the full frame edge to edge");
ok(!detailHeroLayout(waiting, "waiting", false).compact && !detailHeroLayout(waiting, "waiting", false).expanded, "a miss collapses cleanly without leaving a blank 96px hole");
ok(detailHeroLayout(waiting, "waiting", false).state === "terminal-unavailable", "a miss carries explicit terminal-unavailable state");
ok(detailHeroLayout(waiting, "waiting", false, false, "photo-removed").state === "removed", "a photo removal carries explicit removed state");
ok(!detailHeroLayout(waiting, "other", true).compact, "a new place gets its own full-size gallery");
ok(PLACE_DETAIL_PHOTO_STANDARD.compactFrame.width === "100%" && PLACE_DETAIL_PHOTO_STANDARD.compactFrame.height === 96, "compact strip reserves 96px across the sheet");
ok(PLACE_DETAIL_PHOTO_STANDARD.frame.width === "100%" && PLACE_DETAIL_PHOTO_STANDARD.frame.aspectRatio === "16 / 9", "shared place-detail frame is full width and 16:9");
ok(PLACE_DETAIL_PHOTO_STANDARD.frame.minHeight === 220 && PLACE_DETAIL_PHOTO_STANDARD.frame.maxHeight === 420, "shared media height is bounded 220–420px");
ok(PLACE_DETAIL_PHOTO_STANDARD.image.objectFit === "cover" && PLACE_DETAIL_PHOTO_STANDARD.image.objectPosition === "center", "all place-detail photos fill the frame edge to edge");

const REAL_REF = "places/ChIJ1234567890abcdef/photos/AX1234567890abcdef";
const REAL_PROXY = "/api/photo?ref=" + encodeURIComponent(REAL_REF) + "&w=640";
const OWNED_PLACE_PROXY = "/api/photo?place=ChIJa7bjTAB_54gR-M-m-KIOCP0&w=640";
const REAL_HTTPS = "https://lh3.googleusercontent.com/p/AF1QipRealPlacePhoto=w640";

// real photos[] → hero
ok(hasRealPlacePhoto({ photos: [REAL_PROXY] }) === true, "photos[] with a Google photo proxy → hero");
ok(hasRealPlacePhoto({ photos: [REAL_HTTPS] }) === true, "photos[] with a real https image → hero");
ok(hasRealPlacePhoto({ photos: [{ name: REAL_REF }] }) === true, "photos[] of Google photo objects → hero");
ok(hasRealPlacePhoto({ photos: [{ _directUri: REAL_HTTPS }] }) === true, "photos[] of {_directUri} https objects → hero");

// photoRef / photo that is a real Google photo → hero
ok(hasRealPlacePhoto({ photoRef: REAL_REF }) === true, "photoRef Google resource name → hero");
ok(hasRealPlacePhoto({ photo_ref: REAL_REF }) === true, "photo_ref Google resource name → hero");
ok(hasRealPlacePhoto({ photo: REAL_PROXY }) === true, "photo /api/photo?ref= with a real Google ref → hero");
ok(hasRealPlacePhoto({ photo: OWNED_PLACE_PROXY }) === true, "owned inventory /api/photo?place= with an exact place id → hero");
ok(hasRealPlacePhoto({ photo: REAL_HTTPS }) === true, "photo https Google image → hero");

// missing / empty / branded-fallback-only → compact
ok(hasRealPlacePhoto(null) === false, "null detail → compact");
ok(hasRealPlacePhoto({}) === false, "empty detail → compact");
ok(hasRealPlacePhoto({ photos: [] }) === false, "empty photos[] → compact");
ok(hasRealPlacePhoto({ photos: [""] }) === false, "photos[] of empty strings → compact");
ok(hasRealPlacePhoto({ photo: "" }) === false, "empty photo → compact");
ok(hasRealPlacePhoto({ photo: null, photoRef: "", photos: [] }) === false, "all-empty photo fields → compact");
ok(hasRealPlacePhoto({ photoRef: "not-a-google-photo" }) === false, "non-Google photoRef → compact");
ok(hasRealPlacePhoto({ photo: "/api/photo?ref=bogus" }) === false, "photo proxy with an invalid ref → compact");
ok(hasRealPlacePhoto({ photo: "/api/photo?place=bad%20id&w=640" }) === false, "place-photo proxy with an invalid place id → compact");
ok(hasRealPlacePhoto({ photo: "/api/photo?w=640" }) === false, "photo proxy without a ref or place identity → compact");

// Stock is scene-setting, never a photo of that named business.
ok(hasRealPlacePhoto({ photo: "https://images.pexels.com/photos/123/sarasota-beach.jpg" }) === false,
  "Pexels stock on photo must not count as a photo of the named business");
ok(hasRealPlacePhoto({ photos: ["https://www.pexels.com/photo/x"] }) === false,
  "Pexels stock in photos[] must not count as a real place photo");
ok(hasRealPlacePhoto({ photo: "/api/market-photo?q=food+Sarasota" }) === false,
  "market-photo stock chrome must not become a Detail hero");

// Heal: only attach what Places actually returned. Never invent a ref.
{
  const row = { id: "ChIJ", name: "Links Garage", address: "25 S Links Ave, Sarasota" };
  ok(hasRealPlacePhoto(row) === false, "photoless list row starts compact");
  const failed = mergeHealedPlacePhotos(row, { ok: false, photos: [REAL_PROXY], photoRef: REAL_REF });
  ok(failed === row, "a failed Places fetch must not donate photos");
  ok(hasRealPlacePhoto(failed) === false, "failed heal stays compact");
  const none = mergeHealedPlacePhotos(row, { ok: true, photos: [], photo: null, photoRef: null });
  ok(none === row, "Places returning none is fail-closed — no invented photo_ref");
  const healed = mergeHealedPlacePhotos(row, { ok: true, photos: [REAL_PROXY], photo: REAL_PROXY, photoRef: REAL_REF });
  ok(healed !== row && hasRealPlacePhoto(healed) === true, "a real Google photo upgrades compact → hero");
  ok(healed.photoRef === REAL_REF && healed.photos[0] === REAL_PROXY, "heal copies the returned ref and proxy URL, nothing else");
  const already = { ...row, photos: [REAL_HTTPS] };
  const keep = mergeHealedPlacePhotos(already, { ok: true, photos: [REAL_PROXY], photoRef: REAL_REF });
  ok(keep.photos[0] === REAL_HTTPS, "an already-real gallery is not replaced");
}

// Detail.js must not still paint a 250px branded pin when there is no real photo.
const detailSrc = readFileSync(new URL("../app/components/sheets/Detail.js", import.meta.url), "utf8");
ok(/hasRealPlacePhoto\s*\(\s*detail\s*\)/.test(detailSrc),
  "Detail.js must consult hasRealPlacePhoto(detail) before painting a hero");
ok(/from ["']\.\.\/\.\.\/\.\.\/lib\/detailHero["']/.test(detailSrc) || /from ["']\.\.\/\.\.\/\.\.\/lib\/detailHero\.js["']/.test(detailSrc),
  "Detail.js imports hasRealPlacePhoto from lib/detailHero");

// The exact shipped bug: empty photos[] fell through to FallbackImg of
// detail.photo at height 250, which is BrandedImageFallback when src is missing.
ok(!/\{\s*detail\.photos && detail\.photos\.length > 0 \?[\s\S]{0,1200}?:\s*\(\s*<FallbackImg src=\{detail\.photo\}[^>]*height:\s*250/.test(detailSrc),
  "ungated 250px FallbackImg of detail.photo is gone — that is the branded-pin hero");

const heroBranch = detailSrc.includes("hasRealPlacePhoto(detail)")
  ? detailSrc.slice(detailSrc.indexOf("hasRealPlacePhoto(detail)"))
  : "";
ok(heroBranch.length > 80, "hasRealPlacePhoto(detail) is used in the render path");
ok(!/height:\s*250[\s\S]{0,240}BrandedImageFallback|BrandedImageFallback[\s\S]{0,240}height:\s*250/.test(detailSrc),
  "Detail must not render a 250px BrandedImageFallback hero");

// Compact still shows the sheet's decision surface.
ok(/detail\.name/.test(detailSrc) && /detail\.address/.test(detailSrc),
  "compact sheet still has name and address");

// Heal-on-open: fetchPlaceDetail must ask for photos; openDetail must merge them.
const google = readFileSync(new URL("../lib/google.js", import.meta.url), "utf8");
const fn = google.indexOf("export async function fetchPlaceDetail(");
ok(fn >= 0, "fetchPlaceDetail is still in lib/google.js");
const body = google.slice(fn, google.indexOf("\n}", google.indexOf("catch", fn)));
ok(/kind:\s*"detail"/.test(body),
  "fetchPlaceDetail asks the guarded rich-detail route for healing data");
const detailsRoute = readFileSync(new URL("../app/api/places/details/route.js", import.meta.url), "utf8");
ok(/detail:\s*"[^"]*photos/.test(detailsRoute),
  "the fixed rich-detail field mask asks for photos so a photoless list row can heal");

// Owned place identities must open even when paid enrichment is unavailable.
{
  const routeBody = detailsRoute.replace(/^import .*;$/gm, "").replace(/export /g, "");
  const compile = new Function("NextResponse", "gateShut", "spendAllow", "getInventoryIdentity", "process", "fetch", routeBody + "\nreturn POST;");
  let paidCalls = 0;
  const post = compile({ json: (body, options) => ({ body, status: options?.status || 200 }) },
    () => true, async () => { paidCalls++; return false; },
    async (id) => id === "ChIJowned" ? { place_id: id, name: "Owned family venue", lat: 27.3, lng: -82.5, signals: { rating: 4.7, reviews: 900 } } : null,
    { env: { GOOGLE_MAPS_SERVER_KEY: "test-only" } }, async () => { paidCalls++; throw new Error("No paid calls allowed"); });
  const owned = await post({ json: async () => ({ placeId: "ChIJowned", kind: "place" }) });
  ok(owned.body.place?.id === "ChIJowned" && owned.body.source === "inventory", "owned card opens from inventory with spending gate shut");
  const missing = await post({ json: async () => ({ placeId: "ChIJmissing", kind: "place" }) });
  ok(!missing.body.place && missing.body.error === "gate shut", "missing identity still respects spending gate");
  ok(paidCalls === 0, "owned identity and closed gate do not spend on Google");
}

const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
ok(/mergeHealedPlacePhotos\s*\(/.test(home),
  "openDetail merges healed photos onto the already-open sheet");
ok(/setDetail\(\s*p\s*\)/.test(home),
  "openDetail still setDetail(p) immediately so the sheet opens fast");
ok(/setDetail\(\s*p\s*\)\s*;[\s\S]{0,120}setDetail\(\s*attachOfficialScoreReceipt/.test(home),
  "receipt attach is a same-turn follow-up after setDetail(p), not a replacement of the first paint");

// The detail hero stays separate from the main list-card photo policy.
ok(/placeFallback=\{<PlaceCardPhotoFallback name=\{p\.name\}/.test(home),
  "list PlaceCard uses the shared unavailable-photo component");
ok(!readFileSync(new URL("../app/components/PlaceDetailPhotoHeader.js", import.meta.url), "utf8").includes("PlaceCardPhotoFallback"),
  "the detail hero does not use the list's unavailable-photo component");

// A /p/{id} arrival may keep the populated Home shell mounted for Back, but
// an unrelated homepage poster must not be the visual backdrop of the shared
// park. The exact place photo owns the arrival; the retained shell stays
// hidden under an opaque neutral layer until the sheet closes.
ok(/isSharedPlaceArrival:\s*!!initialPlaceId/.test(home),
  "the shared-place route marks its initial detail presentation");
ok(/isSharedPlaceArrival\s*\?\s*\{\s*\.\.\.sheetBg,\s*background:\s*["']#050608["']\s*\}\s*:\s*sheetBg/.test(detailSrc),
  "shared place arrivals hide unrelated homepage posters behind an opaque neutral backdrop");

// Execute the actual hero JSX, including each layout branch, in the build guard.
// This catches regressions back to a thumbnail or letterboxed image.
const ast = ts.createSourceFile('Detail.jsx', detailSrc, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
let heroNode;
function findHero(node) {
  if (ts.isJsxElement(node) && node.openingElement.attributes.properties.some(p => p.name?.text === 'data-detail-hero')) heroNode = node;
  ts.forEachChild(node, findHero);
}
findHero(ast);
ok(!!heroNode, 'runtime hero fixture locates the shipped JSX');
const heroJs = ts.transpileModule('const render = () => (' + heroNode.getText(ast) + ');', { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 } }).outputText;
const createElement = (type, props, ...children) => ({ type, props: props || {}, children });
const walk = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(walk) : [node, ...node.children.flatMap(walk)];
for (const [label, expandedHero, showHero, liveId, photos, galleryIdx = 0] of [
  ['existing gallery', true, true, 'ChIJfixture', ['portrait.jpg', 'wide.jpg']],
  ['last gallery photo', true, true, 'ChIJfixture', ['portrait.jpg', 'wide.jpg'], 1],
  ['late photo', true, true, 'ChIJfixture', ['portrait.jpg']],
  ['late owned photo', true, true, null, ['owned.jpg']],
  ['pending photo', true, false, 'ChIJfixture', []],
  ['terminal no-photo', false, false, 'ChIJfixture', []],
  ['no photo lookup', false, false, null, []],
]) {
  let openedPhoto, galleryDirection;
  const compactHero = label === 'pending photo';
  const ctx = { compactHero, arrowTop: 26, expandedHero, showHero, liveId, galleryPhotos: photos, heroSrc: photos[0], galleryIdx,
    detail: { name: 'Fixture place' }, heroCredit: null, creditCommission: null, PhotoCredit: 'fixture-credit', PLACE_DETAIL_PHOTO_STANDARD, C: {}, FallbackImg: 'fixture-image', galleryRef: null,
    onGalleryScroll() {}, scrollGallery(direction) { galleryDirection = direction; }, galleryBtn: () => ({}), setLightbox(src) { openedPhoto = src; },
    primaryCategory: () => 'Food', isLivePlaceId: id => !!id, FeedbackSlot: () => null };
  const render = new Function('React', ...Object.keys(ctx), heroJs + ';return render;')({ createElement, Fragment: 'fragment' }, ...Object.values(ctx));
  const nodes = walk(render());
  const images = nodes.filter(n => n.type === 'fixture-image');
  ok(images.length === photos.length, label + ': every available gallery photo renders');
  ok(images.every(n => n.props.fit === 'cover'), label + ': every detail photo fills the frame edge to edge');
  ok(images.every(n => n.props.style.paddingInline === 0), label + ': no gutters on a real photo');
  ok(images.every(n => !n.props.hideCredit), label + ': keep the card attribution when the sheet has none');
  // Owner 2026-11-18: no photo is cut off at the edge, so every slide is full width (no peek).
  ok(images.every(n => n.props.style.width === '100%' && n.props.style.height === '100%'), label + ': ' + (photos.length > 1 ? 'each photo fills the whole frame, none cut off by a peek' : 'a single photo fills the frame'));
  for (const image of images) { image.props.onClick(); ok(openedPhoto === image.props.src, label + ': tapping keeps the original photo source for its full-size viewer'); }
  const media = nodes.find(n => 'data-detail-photo-media' in n.props);
  ok(!!media === expandedHero, label + ': full media exists only for a real photo or pending acquisition');
  ok(!nodes.some(n => n.props.style === PLACE_DETAIL_PHOTO_STANDARD.creditSpace), label + ': no empty credit gap under the name (the credit sits on the photo, owner 2026-12-22)');
  if (media) for (const [key, value] of Object.entries(compactHero ? PLACE_DETAIL_PHOTO_STANDARD.compactFrame : PLACE_DETAIL_PHOTO_STANDARD.frame)) ok(media.props.style[key] === value, label + ': media uses shared ' + key);
  ok(!nodes.some(n => 'data-detail-photo-preview' in n.props), label + ': no square thumbnail preview');
  const title = nodes.find(n => n.children.includes('Fixture place'));
  ok(!!title && !nodes.some(n => n.props.style?.position === 'absolute' && walk(n).includes(title)), label + ': title is not painted over photo');
  if (media) ok(nodes.indexOf(media) < nodes.indexOf(title) && !walk(media).includes(title), label + ': full-width photo is above a separate headline');
  ok(nodes.some(n => n.props['aria-label'] === 'Back'), label + ': Back control remains available');
  if (label === 'pending photo') ok(nodes.some(n => 'data-detail-photo-pending' in n.props), 'pending photo reserves the full frame without a fallback image');
  // Owner 2026-11-27 ("we cannot have a broken site"): the compact no-photo header is a clean headline, never a "Photo unavailable" line that reads as broken.
  if (!expandedHero) ok(!nodes.some(n => 'data-detail-photo-unavailable' in n.props) && !nodes.some(n => n.children.includes('Photo unavailable')), label + ': compact header shows no "Photo unavailable" text');
  ok(!nodes.some(n => n.type === 'fixture-credit'), label + ': no credit without a credited photo');
  if (photos.length > 1) {
    const direction = galleryIdx > 0 ? -1 : 1;
    const arrow = nodes.find(n => n.props['aria-label'] === (direction === -1 ? 'Previous photo' : 'Next photo'));
    ok(!!arrow, label + ': gallery keeps its photo navigation control');
    arrow?.props.onClick(); ok(galleryDirection === direction, label + ': gallery control keeps its direction');
    ok(nodes.some(n => n.props['aria-hidden'] === 'true' && n.children.includes(galleryIdx + 1) && n.children.includes(photos.length)), label + ': gallery keeps its current-photo counter');
    ok(nodes.some(n => n.props.onScroll === ctx.onGalleryScroll && n.props.style.scrollSnapType === 'x mandatory'), 'gallery keeps native swipe and snap');
  }
}

{
  const ctx = { compactHero: false, arrowTop: 26, expandedHero: true, showHero: true, liveId: 'ChIJfixture', galleryPhotos: ['portrait.jpg'], heroSrc: 'portrait.jpg', galleryIdx: 0,
    detail: { name: 'Fixture place' }, heroCredit: { name: 'Fixture photographer', source: 'google', mapsUri: 'https://maps.google.com/?cid=1' }, creditCommission: 'Fixture commission sentence.', PhotoCredit: 'fixture-credit',
    PLACE_DETAIL_PHOTO_STANDARD, C: {}, FallbackImg: 'fixture-image', galleryRef: null,
    onGalleryScroll() {}, scrollGallery() {}, galleryBtn: () => ({}), setLightbox() {},
    primaryCategory: () => 'Food', isLivePlaceId: id => !!id, FeedbackSlot: () => null };
  const render = new Function('React', ...Object.keys(ctx), heroJs + ';return render;')({ createElement, Fragment: 'fragment' }, ...Object.values(ctx));
  const nodes = walk(render());
  const media = nodes.find(n => 'data-detail-photo-media' in n.props);
  const credit = nodes.find(n => n.type === 'fixture-credit');
  const title = nodes.find(n => n.children.includes('Fixture place'));
  // The credit is on the photo; the commission line stays below the place name.
  const creditLine = nodes.find(n => 'data-detail-credit-line' in n.props);
  ok(!!credit && credit.props.onPhoto === true && !!creditLine && walk(media).includes(credit) && !walk(creditLine).includes(credit), 'a credited photo shows its credit on the photo (owner 2026-12-22)');
  ok(creditLine.children.flat().includes('Fixture commission sentence.'), 'the commission sentence keeps its line under the name');
  ok(!!media && !!title && nodes.indexOf(media) < nodes.indexOf(title) && nodes.indexOf(title) < nodes.indexOf(creditLine) && nodes.indexOf(creditLine) < nodes.findIndex(n => n.type === ctx.FeedbackSlot), 'the combined line follows the name before feedback');
  ok(!creditLine.props.style.position && !creditLine.props.style.background, 'the combined line is plain in-flow text');
}

if (failures) process.exit(1);
console.log("test-detail-hero: OK — full-width cover detail photos, stable compact acquisition, full initial gallery; gallery/viewer controls preserved; heal-on-open stays truthful");
