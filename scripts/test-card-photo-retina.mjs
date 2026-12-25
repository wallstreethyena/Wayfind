#!/usr/bin/env node
// Card photos must request a retina width. A 3x phone draws a full-width
// insider-tip photo at about 1100 device pixels, and the 96x268 place-card
// column is cover-cropped by height, so 384/480 copies look pixelated.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CARD_PHOTO_WIDTH, CARD_PHOTO_QUALITY, optimizeStartPhotoSrc, responsiveStartPhotoSrcSet } from "../lib/startImageUrl.js";
import { SHELF_PHOTO_WIDTH, SHELF_PHOTO_QUALITY } from "../lib/placePhoto.js";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = (m) => { console.error("test-card-photo-retina: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

ok(CARD_PHOTO_WIDTH >= 1200, "CARD_PHOTO_WIDTH is at least 1200 (got " + CARD_PHOTO_WIDTH + ")");
ok(CARD_PHOTO_QUALITY >= 75, "CARD_PHOTO_QUALITY is at least 75 (got " + CARD_PHOTO_QUALITY + ")");
ok(SHELF_PHOTO_WIDTH >= 1200, "SHELF_PHOTO_WIDTH is at least 1200 (got " + SHELF_PHOTO_WIDTH + ")");
ok(SHELF_PHOTO_QUALITY >= 75, "SHELF_PHOTO_QUALITY is at least 75 (got " + SHELF_PHOTO_QUALITY + ")");

const south = "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/render/image/public/place-photos/ChIJcZJcKfG02YgRpzq_bjkv3vc/7abb353dad59a138a662620f.jpg?width=640&resize=contain&quality=75";
const tipSrc = optimizeStartPhotoSrc(south, { width: 1200, quality: 75 });
ok(tipSrc.includes("width=1200") && tipSrc.includes("quality=75"), "South Pointe Park insider photo requests width=1200 quality=75 (got " + tipSrc + ")");
const tipSet = responsiveStartPhotoSrcSet(south, [828, 1080, 1200], { quality: 75 });
ok(typeof tipSet === "string" && tipSet.includes("1200w") && !tipSet.includes("480w") && !tipSet.includes("384w"),
  "South Pointe Park srcset offers 1200w and not 384/480 (got " + tipSet + ")");

const insider = read("app/preview/insider-tips/InsiderTipsClient.js");
ok(insider.includes("width: 1200, quality: 75") && insider.includes("[828, 1080, 1200]"),
  "InsiderTipsClient asks for the retina srcset");
ok(!/srcSet=\{[^}]*\[384,\s*480\]/.test(insider), "InsiderTipsClient no longer ships a 384/480 srcset");

const rails = read("app/components/ChristmasIntentRails.js");
ok(rails.includes("width: 1200, quality: 75"), "ChristmasIntentRails requests 1200/75");
ok(!rails.includes("width: 384, quality: 60"), "ChristmasIntentRails no longer requests 384/60");

const dover = christmasStaticPhotos("winter-wonder-lights-dover-2026", "Winter Wonder Lights");
ok(dover.length >= 1 && dover[0].src.includes("winter-wonder-lights-dover-2026"),
  "Winter Wonder Lights has a hosted gallery cover (got " + JSON.stringify(dover[0] || null) + ")");
ok(dover.every((p) => p.credit && /Sunkissed Acres/.test(p.credit)), "Winter Wonder Lights photos credit Sunkissed Acres");

console.log("test-card-photo-retina: OK, " + pass + " checks");
