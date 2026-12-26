// scripts/check-no-saved-google-photos.mjs — NO GOOGLE MAPS PHOTO SAVED AS A FILE ON ANY CARD.
//
// Photo audit 2026-12-24 (/mnt audit CSV, "rights_unclear"): 1,737 place covers
// (wf_inventory signals.photos[0] = /place-photos/<batch>/<place_id>/gm_<hash>.jpg,
// photo_gallery source "google_maps_photo") plus Christmas, New Year's, event and
// Greenville cards credited "via Google Maps" were Google Maps visitor photos
// downloaded and re-hosted. Google's terms do not let us keep that content.
// Owner direction: show Google's live photo through /api/photo where the code
// already does it for that exact place without new spend, else the designed tile.
//
// lib/savedGooglePhoto.js is the one rule. This guard EXECUTES the readers with
// fake rows and checks that a saved Google photo is never served as a stored
// file, while a licensed control photo still is:
//   1. the rule itself (gm_ path, source, credit, Maps link) and its controls;
//   2. lib/placePhoto.js card ladder and detail gallery;
//   3. lib/placePhotoServe.js resolvePlacePhoto: no inventory redirect to the
//      saved file, and no paid Google call opened in its place (no new spend);
//   4. the static holiday/event gallery (christmasStaticPhotos) and Greenville;
//   5. no reader that renders stored place photos drops the rule.
import assert from "node:assert/strict";
import fs from "node:fs";

const {
  isSavedGoogleMapsPhoto, isSavedGoogleMapsPhotoUrl, isGoogleMapsPageUrl, withoutSavedGoogleMapsPhotos, rowHasSavedGoogleMapsPhoto,
} = await import("../lib/savedGooglePhoto.js");
const { isPlaceOwnedPhotoUrl, cardImageSrc, landingCardPhotoSrc, ownedGalleryUrls, hasStoredPlacePhoto } = await import("../lib/placePhoto.js");
const { isOwnedPhotoUrl, ownedEntryFromRow, resolvePlacePhoto } = await import("../lib/placePhotoServe.js");
const { christmasStaticPhotos, eventStaticCover, christmasTaggedPhotos } = await import("../lib/christmasPlacePhotos.js");
const { CHRISTMAS_STATIC_GALLERY_ADDITIONS } = await import("../lib/christmasStaticGalleryAdditions.js");
const { GREENVILLE_PHOTOS, greenvillePhotos } = await import("../lib/greenvillePhotos.js");
const { vaultStripPhoto } = await import("../lib/halloweenHauntPhotos.js");
const { pickOwnedCover } = await import("../lib/creatorCovers.js");

let n = 0;
const ok = (cond, msg) => { n += 1; assert.ok(cond, msg); };

const PID = "ChIJ_Q52P1N-54gR3Jdn9RGrKIM";
const GM = `https://www.gowayfind.com/place-photos/batch-2026-12-05-w100/${PID}/gm_a2b63ed8f408e6db.jpg`;
const GM_REL = `/place-photos/batch-2026-12-05-w100/${PID}/gm_a2b63ed8f408e6db.jpg`;
const LIC = `https://www.gowayfind.com/place-photos/batch-2026-11/${PID}/wm_0123456789abcdef.jpg`;
const gmEntry = {
  url: GM, source: "google_maps_photo", license: "venue photo, used to promote the venue, owner directed Dec 4 2026",
  attribution_text: "Photo: Rachel via Google Maps",
  attribution_url: `https://www.google.com/maps/search/?api=1&query=X&query_place_id=${PID}`,
};
const licEntry = {
  url: LIC, source: "wikimedia", license: "CC BY-SA 4.0",
  attribution_text: "Jane Doe", attribution_url: "https://commons.wikimedia.org/wiki/File:X.jpg",
};
const savedRow = { place_id: PID, signals: { photos: [GM], photo_gallery: [gmEntry] }, photo_ref: `places/${PID}/photos/wfplacediscovery` };
const mixedRow = { place_id: PID, signals: { photos: [GM, LIC], photo_gallery: [gmEntry, licEntry] } };
const licRow = { place_id: PID, signals: { photos: [LIC], photo_gallery: [licEntry] } };

// 1. The rule.
ok(isSavedGoogleMapsPhotoUrl(GM) && isSavedGoogleMapsPhotoUrl(GM_REL), "a gm_ file under /place-photos is a saved Google photo");
ok(!isSavedGoogleMapsPhotoUrl(LIC), "CONTROL: a licensed file is not");
ok(!isSavedGoogleMapsPhotoUrl("https://example.com/place-photos/a/b/gm_abcdef12.jpg"), "CONTROL: another host's file is not ours to judge");
ok(isSavedGoogleMapsPhoto({ src: "/place-photos/batch-x/ev/ev_1234567890abcdef.jpg", credit: "Photo: Dale via Google Maps" }), "credited via Google Maps");
ok(isSavedGoogleMapsPhoto({ src: "/place-photos/batch-x/ev/ev_1234567890abcdef.jpg", credit: "Photo: Treasure Island Beach", href: "https://www.google.com/maps/place/Treasure+Island+Beach" }), "linked to a Google Maps listing");
ok(isSavedGoogleMapsPhoto({ src: "/place-photos/batch-2026-12-14-greenville/heritage/01.jpg", credit: "Google Maps", href: null }), "credit 'Google Maps'");
ok(isSavedGoogleMapsPhoto({ url: LIC, source: "google_maps_photo" }), "source google_maps_photo");
ok(!isSavedGoogleMapsPhoto(licEntry), "CONTROL: a Commons entry is kept");
ok(!isSavedGoogleMapsPhoto({ src: "/events/x.webp", credit: "marinelife.org", href: "https://marinelife.org/turtlefest/" }), "CONTROL: an organizer photo is kept");
ok(isGoogleMapsPageUrl("https://maps.google.com/?cid=1") && !isGoogleMapsPageUrl("https://www.google.com/search?q=maps"), "Maps page detection");
ok(rowHasSavedGoogleMapsPhoto(savedRow) && !rowHasSavedGoogleMapsPhoto(licRow), "row detection");
ok(withoutSavedGoogleMapsPhotos([gmEntry, licEntry]).length === 1, "list filter keeps the control");

// 2. Card ladder and detail gallery.
ok(!isPlaceOwnedPhotoUrl(GM) && !isPlaceOwnedPhotoUrl(GM_REL), "card: a saved Google file is not an owned photo");
ok(isPlaceOwnedPhotoUrl(LIC), "CONTROL card: the licensed file is owned");
{
  const src = landingCardPhotoSrc(savedRow);
  ok(!src.includes("gm_") && (src === "" || src.startsWith("/api/photo?")), "landing card with only a saved Google photo: the place's own free /api/photo lane or the tile, never the file");
  ok(landingCardPhotoSrc({ place_id: PID, signals: { photos: [GM], photo_gallery: [gmEntry] } }) === "", "landing card with no ref: designed tile (empty src)");
}
ok(cardImageSrc(savedRow).startsWith("/api/photo?") && decodeURIComponent(cardImageSrc(savedRow)).includes(PID), "card ladder falls to the place's own /api/photo lane, not the saved file");
ok(!cardImageSrc(savedRow).includes("gm_"), "card ladder never emits the gm_ file");
ok(cardImageSrc(mixedRow) === LIC, "a row with a licensed photo after the Google one shows the licensed one");
ok(cardImageSrc(licRow) === LIC, "CONTROL: a licensed row is unchanged");
ok(!hasStoredPlacePhoto({ place_id: PID, signals: savedRow.signals }), "a saved Google photo is not stored proof");
ok(!ownedGalleryUrls(mixedRow).some((u) => u.includes("gm_")) && ownedGalleryUrls(mixedRow).includes(LIC), "detail gallery drops the gm_ file, keeps the control");

// 3. The /api/photo resolver.
ok(!isOwnedPhotoUrl(GM) && isOwnedPhotoUrl(LIC), "resolver: owned-url test");
ok(ownedEntryFromRow(savedRow) === null, "resolver: no owned entry from a saved Google row");
const mixedEntry = ownedEntryFromRow(mixedRow);
ok(mixedEntry && mixedEntry.url === "/place-photos/batch-2026-11/" + PID + "/wm_0123456789abcdef.jpg", "resolver: the licensed gallery photo is served for a mixed row");
let googleCalls = 0;
let ledgerAsks = 0;
const deps = (row) => ({
  inventoryGet: async () => row,
  probeUri: async () => null,
  fetchOwnedUri: async () => { googleCalls += 1; return { uri: "https://lh3.googleusercontent.com/x", credit: null }; },
  photoStore: { read: async () => null, claim: async () => ({ state: "unavailable" }), save: async () => null, fail: async () => {} },
  breakerOpen: async () => null,
  tripBreaker: async () => {},
});
const input = (extra) => ({ place: PID, w: 640, serverKey: "k", authorizeSpend: async () => { ledgerAsks += 1; return { ok: true }; }, ...extra });
const cardRes = await resolvePlacePhoto(input({ googleSurface: false }), deps(savedRow));
ok(cardRes.type !== "redirect" && !String(cardRes.location || "").includes("gm_"), "resolver card lane: no redirect to the saved file");
const detailRes = await resolvePlacePhoto(input({ googleSurface: true, retainGoogle: true }), deps(savedRow));
ok(detailRes.type !== "redirect" && detailRes.reason === "saved-google-withheld", "resolver credited lane: withheld, reason saved-google-withheld");
ok(googleCalls === 0 && ledgerAsks === 0, "resolver: no Google call and no ledger grant opened in place of a saved photo (no new spend)");
const licRes = await resolvePlacePhoto(input({ googleSurface: false }), deps(licRow));
ok(licRes.type === "redirect" && licRes.reason === "inventory" && /wm_0123456789abcdef\.jpg$/.test(licRes.location), "CONTROL resolver: a licensed photo is still served from inventory");

// 4. Static holiday, event and Greenville galleries.
let staticSaved = 0;
for (const [key, list] of Object.entries(CHRISTMAS_STATIC_GALLERY_ADDITIONS)) {
  if (!list.some(isSavedGoogleMapsPhoto)) continue;
  staticSaved += 1;
  const shown = christmasStaticPhotos(key);
  ok(!shown.some(isSavedGoogleMapsPhoto) && !shown.some((p) => /\/gm_[0-9a-f]+\./.test(p.src)), `static gallery ${key}: no saved Google photo shown`);
  const cover = eventStaticCover({ slug: key });
  ok(!cover || !list.some((p) => p.src === cover && isSavedGoogleMapsPhoto(p)), `event cover ${key}: not a saved Google photo`);
}
ok(staticSaved > 0, "the static data still carries saved Google entries to test against (else this section proves nothing)");
const staticGm = Object.values(CHRISTMAS_STATIC_GALLERY_ADDITIONS).flat().filter((p) => /\/gm_[0-9a-f]+\./.test(p.src));
ok(staticGm.length === 0, "no static gallery entry points at a deleted gm_ copy (deleted Dec 26, 2026)");
const gmOnDisk = [];
(function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = dir + "/" + e.name;
    if (e.isDirectory()) walk(full);
    else if (/^gm_[0-9a-f]+\./.test(e.name)) gmOnDisk.push(full);
  }
})(new URL("../public/place-photos", import.meta.url).pathname);
ok(gmOnDisk.length === 0, `no saved Google Maps photo file is back under public/place-photos (${gmOnDisk.slice(0, 3).join(", ")})`);
const control = Object.entries(CHRISTMAS_STATIC_GALLERY_ADDITIONS).find(([, l]) => l.length && !l.some(isSavedGoogleMapsPhoto));
ok(control && christmasStaticPhotos(control[0]).length > 0, "CONTROL static: an event with licensed photos still shows them");
ok(christmasTaggedPhotos("x-2026", [{ ...gmEntry, christmas_keys: ["x-2026"] }]).length === 0, "tagged Christmas gallery drops a saved Google entry");
for (const [key, list] of Object.entries(GREENVILLE_PHOTOS)) {
  ok(!greenvillePhotos(key).some(isSavedGoogleMapsPhoto), `Greenville ${key}: no saved Google photo`);
  if (!list.some(isSavedGoogleMapsPhoto)) ok(greenvillePhotos(key).length === list.length, `CONTROL Greenville ${key}: licensed photos kept`);
}
ok(vaultStripPhoto({ name: "X" }, gmEntry) === null, "haunt strip drops a saved Google entry");
ok(vaultStripPhoto({ name: "X" }, licEntry) !== null, "CONTROL haunt strip keeps a licensed entry");
ok(pickOwnedCover({ photo_gallery: [gmEntry] }) === null, "creator cover drops a saved Google entry");
ok(pickOwnedCover({ photo_gallery: [gmEntry, licEntry] })?.src?.endsWith("wm_0123456789abcdef.jpg"), "CONTROL creator cover takes the licensed entry");

// 5. Wiring: the readers keep asking the rule.
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const wired = {
  "lib/placePhoto.js": /isSavedGoogleMapsPhotoUrl\(s\)/,
  "lib/placePhotoServe.js": /rowHasSavedGoogleMapsPhoto\(row\)/,
  "lib/christmasPlacePhotos.js": /withoutSavedGoogleMapsPhotos\(CHRISTMAS_STATIC_GALLERY_ADDITIONS/,
  "lib/greenvillePhotos.js": /withoutSavedGoogleMapsPhotos\(GREENVILLE_PHOTOS/,
  "lib/halloweenHauntPhotos.js": /isSavedGoogleMapsPhoto\(entry\)/,
  "lib/creatorCovers.js": /isSavedGoogleMapsPhoto\(p\)/,
  "app/api/places/details/route.js": /!isSavedGoogleMapsPhotoUrl\(u\)/,
};
for (const [file, rx] of Object.entries(wired)) ok(rx.test(read(file)), `${file} still applies lib/savedGooglePhoto.js`);

console.log(`check-no-saved-google-photos: OK (${n} assertions, ${staticSaved} static galleries with saved Google entries checked, no gm_ copies left)`);
