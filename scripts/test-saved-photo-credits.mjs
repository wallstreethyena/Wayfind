#!/usr/bin/env node
// scripts/test-saved-photo-credits.mjs: every saved place photo shows its credit.
//
// Owner rule (Gabe, 2026-12-10): "Credit shows bottom right on every photo."
// On 2027-01-01 about 5,600 opened place cards showed a photo with no credit,
// though the credit was on file. The sheet matched the photo on screen to the
// live answer by exact address, and a saved file has two: the card held
// https://www.gowayfind.com/place-photos/..., the answer /place-photos/....
// Photos after the first had no answer at all, and a list card that drew a
// saved file never asked.
//
// RENDER: runs the real reader, client book, gallery, and card components.
// RED-PROOF: compare addresses instead of photos in liveCreditFor, drop
// <SavedPhotoCredit> from CardPhoto or FallbackImg, show a photo listed as 0,
// or move any credit back to the left, and this guard fails.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { creditPlaceFor, savedPhotoKey, savedPhotoPlaceId } from "../lib/savedPhotoKey.js";
import { MAX_CREDIT_PLACES, creditName, creditsForRow, parseCreditPlaces, readSavedPhotoCredits } from "../lib/savedPhotoCredits.js";
import { peekSavedCredits, savedCreditFor } from "../lib/savedPhotoCreditBook.js";
import { loadSavedCredits } from "../lib/savedPhotoCreditLoader.js";
import { detailGalleryPhotos, liveCreditFor } from "../lib/livePhoto.js";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const ID = "ChIJSavedCreditFixture01", OWNER = "wfadd_owner_fixture_tampa", OTHER = "ChIJSavedCreditFixture02";
const file = (f, id = ID) => `/place-photos/batch-2026-11c/${id}/${f}`;
const full = (f, id) => "https://www.gowayfind.com" + file(f, id);
const vaultUrl = (f, id = ID) => `https://ref.supabase.co/storage/v1/object/public/place-photos/${id}/${f}`;

// 1. One photo, every address it is drawn from: one place, one key.
const forms = [full("a.jpg"), file("a.jpg"), full("a.jpg") + "?v=2", "https://gowayfind.com" + file("a.jpg"), `/_next/image?url=${encodeURIComponent(file("a.jpg"))}&w=1200&q=75`];
eq([...new Set(forms.map(savedPhotoPlaceId))], [ID], "every address of a saved file names its place, letter case kept");
eq(new Set(forms.map(savedPhotoKey)).size, 1, "every address of a saved file has one key");
eq(savedPhotoKey(vaultUrl("b.jpg").replace("/object/", "/render/image/") + "?width=640"), savedPhotoKey(vaultUrl("b.jpg")), "a resized storage file is the same photo");
for (const no of ["", null, "/api/photo?place=" + ID, "https://images.example/x.jpg", "https://evil.example" + file("a.jpg"), "/place-photos/short/a.jpg"]) eq(savedPhotoPlaceId(no), "", "not a saved place file: " + no);
eq(creditPlaceFor("https://venue.example/a.jpg", OWNER), OWNER, "an owner's photo on their own site uses the card's place");
eq(creditPlaceFor("https://venue.example/a.jpg", "tm_123"), "", "a card that is not a place asks for nothing");
eq(creditPlaceFor("/api/photo?place=" + ID, ID), "", "a live photo brings its own credit");

// 2. Where a credit comes from.
const row = {
  place_id: ID, name: "Fixture Cafe", website: "https://www.fixturecafe.example/menu",
  photos: [full("a.jpg"), full("b.jpg"), full("c.jpg"), "https://fixturecafe.example/own.jpg", full("gm_abcdef12.jpg")],
  gallery: [
    { url: full("a.jpg"), attribution_text: "Photo: Jane Doe", attribution_url: "https://commons.wikimedia.org/a", license: "CC BY 2.0" },
    { url: full("b.jpg"), attribution_text: "Fixture Cafe official website via Wikimedia Commons (official venue website)", attribution_url: "javascript:alert(1)", license: "official venue website" },
    { url: full("gm_abcdef12.jpg"), source: "google_maps_photo", attribution_text: "Visitor via Google Maps" },
  ],
};
const credits = creditsForRow(row, [{ place_id: ID, source: "wikimedia", image_url: "https://upload.wikimedia.org/v.jpg", storage_path: ID + "/v.jpg", attribution_text: "elisfkc", attribution_url: "https://commons.wikimedia.org/v", license: "CC BY SA 2.0" }], { publicUrl: (p) => "https://ref.supabase.co/storage/v1/object/public/place-photos/" + p });
eq(savedCreditFor(credits, file("a.jpg")), { source: "licensed", name: "Jane Doe", uri: "https://commons.wikimedia.org/a", license: "CC BY 2.0" }, "the photo's own entry, found by its short address");
eq(savedCreditFor(credits, full("b.jpg")).name, "Fixture Cafe official website", "a picture from the venue's site never names Wikimedia");
eq(savedCreditFor(credits, full("b.jpg")).uri, "", "only web links are kept");
eq(savedCreditFor(credits, vaultUrl("v.jpg")).name, "elisfkc", "the vault photo's credit (Krakatau Aqua Coaster)");
eq(savedCreditFor(credits, "https://www.fixturecafe.example/own.jpg").name, "Fixture Cafe official website", "a photo on the place's own website credits that website");
eq(savedCreditFor(credits, full("c.jpg")), null, "a photo on file with no credit is listed as having none");
eq(savedCreditFor(credits, full("zzz.jpg")), undefined, "an unknown photo is unknown, not uncredited");
eq(savedCreditFor(credits, full("gm_abcdef12.jpg")), undefined, "saved Google Maps photos are never credited here (they are never shown)");
const owned = creditsForRow({ place_id: OWNER, name: "Owner", photos: [vaultUrl("1.jpg", OWNER), vaultUrl("2.jpg", OWNER)] }, [{ source: "owner", image_url: vaultUrl("1.jpg", OWNER), attribution_text: "Owner Tours", attribution_url: "https://owner.example/" }]);
eq([1, 2].map((i) => savedCreditFor(owned, vaultUrl(i + ".jpg", OWNER)).name), ["Owner Tours", "Owner Tours"], "an owner's permission credits every photo of their place");
const licensed = creditsForRow({ place_id: ID, photos: [full("x.jpg")] }, [{ source: "wikimedia", image_url: "https://upload.wikimedia.org/v.jpg", attribution_text: "Someone" }]);
eq(savedCreditFor(licensed, full("x.jpg")), null, "one photographer's credit is never lent to another photo");
eq([creditName("Photo: A"), creditName("Photo by B"), creditName("Photos: C"), creditName("Photography Inc"), creditName(null)], ["A", "B", "C", "Photography Inc", ""], "the word Photo is written once");

// 3. The reader: real ids only, bounded, and a failed read is never "no credit".
eq(parseCreditPlaces(`${ID},${ID},a b,x);drop,${OWNER}`), [ID, OWNER], "ids are checked and asked once");
eq(parseCreditPlaces(Array.from({ length: 60 }, (_, i) => ID + i).join(",")).length, MAX_CREDIT_PLACES, "the list is bounded");
const env = { SUPABASE_URL: "https://ref.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" };
const asked = [];
const store = async (url) => { asked.push(decodeURIComponent(url)); return { ok: true, json: async () => (url.includes("wf_inventory") ? [row] : []) }; };
eq(Object.keys(await readSavedPhotoCredits([ID, OTHER], { fetchImpl: store, env })), [ID], "one answer per known place");
ok(asked.length === 2 && asked.every((u) => u.includes(`in.("${ID}","${OTHER}")`)) && asked.some((u) => u.includes("status=eq.active")), "two bounded reads, active vault photos only");
eq(await readSavedPhotoCredits([ID], { fetchImpl: async () => ({ ok: false }), env }), null, "a refused read answers nothing");
eq(await readSavedPhotoCredits([ID], { fetchImpl: async () => { throw new Error("down"); }, env }), null, "a broken read answers nothing");

// 4. The page: cards share one request, a failure is asked again, and the
//    opened card credits every photo, not only the first.
const calls = [];
let down = true;
globalThis.fetch = async (url) => { calls.push(url); if (down) throw new Error("offline"); return { ok: true, json: async () => ({ places: { [ID]: credits } }) }; };
const detail = { id: ID, name: "Fixture Cafe", photo: full("a.jpg"), photos: [full("a.jpg"), full("b.jpg"), full("c.jpg")], _live: { placeId: ID, src: file("a.jpg"), source: "licensed", credit: { name: "Jane Doe" } } };
eq(liveCreditFor(detail, full("a.jpg")), null, "before the credits are read nothing is claimed");
eq(await loadSavedCredits(ID), null, "offline: unknown");
eq(detailGalleryPhotos(detail).length, 3, "an unread credit never hides a photo");
down = false;
await Promise.all([loadSavedCredits(ID), loadSavedCredits(ID), loadSavedCredits(OTHER)]);
eq(calls.length, 2, "cards on screen together share one request, and a failure was asked again");
eq(peekSavedCredits(OTHER), {}, "a place with nothing saved is a settled answer");
const shown = detailGalleryPhotos(detail);
eq(shown, [full("a.jpg"), full("b.jpg")], "the photo with no credit on file is not shown");
eq(shown.map((src) => liveCreditFor(detail, src)?.name), ["Jane Doe", "Fixture Cafe official website"], "every photo of an opened card has its own credit");
eq(liveCreditFor({ ...detail, _event: true }, full("a.jpg")), null, "an event card never borrows a place's credit");
eq(liveCreditFor({ id: ID, _live: { placeId: ID, src: "/g.jpg", source: "google", credit: { name: "G" } } }, "/g.jpg"), { source: "google", name: "G" }, "the live photo keeps its live credit");

// 5. The cards draw it, at the bottom right.
const load = async (f) => {
  let graph;
  const mod = await loadComponent(new URL("../app/components/" + f, import.meta.url).pathname, ROOT, { onGraph: (g) => { graph = g; } });
  // The compiled component has its own copies: load the credit line and read
  // the place into the page's memory, as the first saved photo on a page does.
  const own = (p) => { const at = graph.get(fileURLToPath(new URL("../" + p, import.meta.url))); return at ? import(pathToFileURL(at).href) : null; };
  await (await own("lib/savedPhotoCreditLoader.js"))?.loadSavedCredits(ID);
  await (await own("app/components/SavedPhotoCredit.js"))?.loadCreditLine();
  return mod;
};
const { default: CardPhoto } = await load("CardPhoto.js");
const { default: SavedPhotoCredit } = await load("SavedPhotoCredit.js");
const { default: PhotoCredit } = await load("PhotoCredit.js");
const html = (type, props) => renderToStaticMarkup(React.createElement(type, props));
const card = html(CardPhoto, { src: full("a.jpg"), alt: "" });
ok(/^<img [^>]*a\.jpg/.test(card), "the photo is still the first child of its slot");
ok(/data-saved-photo-credit="shown"/.test(card) && /Jane Doe · CC BY 2\.0/.test(card) && /href="https:\/\/commons\.wikimedia\.org\/a"/.test(card), "a list card credits the saved photo it draws: " + card.slice(-400));
ok(/position:absolute;bottom:4px/.test(card) && /justify-content:flex-end/.test(card), "the card credit sits at the bottom right");
ok(!/data-saved-photo-credit/.test(html(CardPhoto, { src: full("a.jpg"), hideCredit: true })), "a card that writes its own credit shows one, not two");
const inLink = html(CardPhoto, { src: full("a.jpg"), inLink: true });
ok(/Jane Doe/.test(inLink) && !/<a /.test(inLink), "inside a link the credit is words, never a nested link");
ok(!/data-saved-photo-credit/.test(html(CardPhoto, { src: "https://partner.example/t.jpg" })), "partner art asks for nothing");
eq(html(SavedPhotoCredit, { src: "/api/photo?place=" + ID }), "", "a live photo is not credited twice");
const onPhoto = html(PhotoCredit, { onPhoto: true, credit: { name: "Jane Doe" } });
ok(/right:6px/.test(onPhoto) && /bottom:6px/.test(onPhoto) && /text-align:right/.test(onPhoto), "the opened card's credit sits at the bottom right");
for (const f of ["app/components/wfPlaceCard.css", "app/components/css.js"]) {
  const rule = read(f).split(".wf-place-card-photo-attr{")[1]?.split("}")[0] || "";
  ok(rule.includes("text-align:right") && rule.includes("bottom:4px"), f + " writes a card's credit at the bottom right");
}
const code = (p) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok(/right: Math\.max\(0, document\.documentElement\.clientWidth - bounds\.right \+ 6\)/.test(code("app/components/CardPhoto.js")) && !/left: bounds\.left/.test(code("app/components/CardPhoto.js")), "the linked card's credit sits at the bottom right");
ok(/const galleryPhotos = detailGalleryPhotos\(detail\);/.test(code("app/components/sheets/Detail.js")) && /useDetailPhotoCredits\(detail\);/.test(code("app/components/sheets/Detail.js")), "the opened card loads its saved credits");
const home = code("app/home.js");
const fallback = home.slice(home.indexOf("function FallbackImg("), home.indexOf("function ImgTile("));
ok(/<SavedPhotoCredit src=\{activeSrc\} placeId=\{creditPlaceId\} onMissing=\{\(\) => markOutcome\(activeSrc, "error"\)\} \/>/.test(fallback), "home cards credit a saved photo, and drop one with no credit");
ok(/hideCredit=\{!!photoAttr && !creditedLane\}/.test(code("app/components/RailCard.js")) && /hideCredit=\{!!photoAttr && !!primaryPhoto\}/.test(code("app/components/IconicPlaceCard.js")), "a caller's own credit wins on both shared cards");
// The three full-size photo viewers follow the same rule as the cards.
ok(/<PhotoCredit credit=\{liveCredit\} style=\{\{[^}]*textAlign: "right"/.test(home) && /textAlign: "right" \}\}>\{label\}<\/div>/.test(home), "the full-size photo on an opened card credits at the bottom right");
ok(/data-card-photo-full-credit style=\{\{ textAlign: "right"/.test(code("app/components/CardPhoto.js")) && /justifyContent: "flex-end"/.test(code("app/components/CardPhoto.js")), "a list card's full-size photo credits at the bottom right");
ok(/credit: \{[^}]*textAlign: "right"/.test(code("app/components/PhotoLightbox.js")), "the gallery's full-size photo credits at the bottom right");

console.log(`test-saved-photo-credits: OK - ${n} assertions; every saved photo finds its own credit, and it sits at the bottom right`);
