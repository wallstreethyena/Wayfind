#!/usr/bin/env node
// Shared image pipeline: stored covers survive the landing serializer, place
// detail photos cover the frame, and no-photo fallbacks never leak snippet text.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { invRowToPlace } from "../lib/inventoryServe.js";
import { invPlaceToLanding } from "../lib/landingInventory.js";
import { landingCardPhotoSrc, ownedSignalPhotos } from "../lib/placePhoto.js";
import { PLACE_DETAIL_PHOTO_STANDARD } from "../lib/placeDetailPhotoStandard.js";
import { detailHeroLayout } from "../lib/detailHero.js";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-shared-image-pipeline: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

const DALI = "ChIJyaCQzpHhwogRBdPcZI6UOyc";
const PIER = "ChIJX-E766nhwogR8u_Re6nJTyk";
const daliCover = "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/" + DALI + "/a900a4ad4ef01b9bb42e3676.jpg";
const pierCover = "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/" + PIER + "/0f277544067b0c6c021b5ba5.jpg";

function inventoryRow(id, name, cover) {
  return {
    place_id: id, name, lat: 27.77, lng: -82.63, status: "OPERATIONAL",
    google_types: ["tourist_attraction"],
    photo_ref: "places/" + id + "/photos/wfplacediscovery",
    signals: {
      photos: [cover],
      photo_gallery: [{
        url: cover, source: "wikimedia", license: "cc-by-sa-4.0",
        attribution_text: "Author, CC BY SA 4.0, via Wikimedia Commons",
        attribution_url: "https://commons.wikimedia.org/wiki/File:Example.jpg",
      }],
    },
  };
}

for (const [id, name, cover] of [[DALI, "The Dalí Museum", daliCover], [PIER, "St. Pete Pier", pierCover]]) {
  const mapped = invRowToPlace(inventoryRow(id, name, cover));
  ok(ownedSignalPhotos(mapped)[0] === cover, name + ": ownedSignalPhotos reads owned_photos after invRowToPlace");
  const landed = invPlaceToLanding(mapped);
  ok(landed && landed.photos && landed.photos[0] === cover, name + ": landing card keeps the stored cover");
  ok(landingCardPhotoSrc(landed) === cover, name + ": landingCardPhotoSrc returns the stored cover");
}

ok(PLACE_DETAIL_PHOTO_STANDARD.image.objectFit === "cover", "place detail photos use cover");
ok(PLACE_DETAIL_PHOTO_STANDARD.frame.width === "100%", "place detail frame is full width");
const waiting = detailHeroLayout(null, "ChIJb0Uq9LLzwogRmm6jXRaFuEQ", false, true);
ok(waiting.compact && waiting.expanded, "a cold place sheet starts on the pending strip");
ok(!detailHeroLayout(waiting, "ChIJb0Uq9LLzwogRmm6jXRaFuEQ", true).compact, "a late Google photo leaves the compact strip");
const header = read("app/components/PlaceDetailPhotoHeader.js");
ok(/objectFit: "cover"|PLACE_DETAIL_PHOTO_STANDARD\.image/.test(header), "detail header uses the shared cover standard");
ok(/function cleanCreditName\(/.test(header), "detail header strips a repeated Google Maps credit");
ok(/const pending = !multi && eligible && !photo &&/.test(header) && /const compact = pending;/.test(header), "paid detail header expands once a photo is known (keyed on the photo, never on the initial prop)");
ok(!/Photo unavailable/.test(header), "detail header never prints Photo unavailable");
const detailSheet = read("app/components/sheets/Detail.js");
ok(/paddingInline: 0/.test(detailSheet), "place sheet photos have no side gutters");
ok(/hideCredit/.test(detailSheet), "place sheet hides the card Google Maps credit");
ok(/<PhotoCredit onPhoto credit=\{heroCredit\}/.test(detailSheet), "place sheet keeps one credit line on the photo");
const cardPhoto = read("app/components/CardPhoto.js");
ok(/hideCredit = false/.test(cardPhoto) && /!hideCredit && creditLabel/.test(cardPhoto), "card photo can hide its credit when the detail sheet already draws one");

const { default: PlaceCardPhotoFallback } = await loadComponent(path.join(ROOT, "app/components/PlaceCardPhotoFallback.js"), ROOT);
const fallback = renderToStaticMarkup(React.createElement(PlaceCardPhotoFallback, { name: "Bradenton Area River Regatta" }));
ok(!/Photo unavailable/.test(fallback), "card fallback markup has no Photo unavailable text");
ok(!/>BR</.test(fallback), "card fallback markup has no monogram letters");
ok(/data-photo-fallback="unavailable"/.test(fallback), "card fallback keeps a machine readable unavailable state");
ok(/aria-label="Photo not available for Bradenton Area River Regatta"/.test(fallback), "card fallback keeps an accessible name");

const eventPage = read("app/florida-events/[slug]/page.js");
ok(!/function heroInitials\(/.test(eventPage), "event pages no longer derive monogram initials");
ok(!/no photo available yet/.test(eventPage), "event pages no longer print a no-photo sentence");
ok(/eventPlaceholder\(/.test(eventPage) && /data-artwork="illustration"/.test(eventPage), "event pages use the designed fallback tile");

console.log("test-shared-image-pipeline: OK — " + pass + " assertions");
