// The Hub Bar in Tampa must not take a Bronx Flickr photo, and the detail
// sheet must not show that file twice. Rules: docs/photo-importer-rules.md.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assessAutomaticPhoto, haversineKm, hammingHex, IMPORTER_GEO_KM } from "../lib/photoImporterRules.js";
import { openverseDepictsPlace, findOpenversePhoto } from "../lib/openversePhotos.js";
import { detailGalleryPhotos } from "../lib/livePhoto.js";

let n = 0;
const ok = (cond, message) => { assert.ok(cond, message); n++; };

const hub = { name: "The Hub Bar", city: "Tampa", lat: 27.9608, lng: -82.4367 };
const bronx = {
  title: "The Hub Bar",
  creator: "Numinosity",
  source: "flickr",
  tags: [{ name: "bronx" }, { name: "new york" }],
  latitude: 40.816,
  longitude: -73.918,
  width: 1600,
  attribution: "Photo: Numinosity",
};
const bronxHit = openverseDepictsPlace(hub, bronx);
ok(bronxHit.ok === false && bronxHit.reason === "importer_same_name_elsewhere",
  "Flickr 'The Hub Bar' by Numinosity tagged Bronx is not The Hub Bar in Tampa, got " + bronxHit.reason);

const tagsOnly = openverseDepictsPlace(hub, {
  title: "The Hub Bar", source: "flickr", tags: [{ name: "tampa" }], width: 1600, attribution: "Photo: Numinosity",
});
ok(tagsOnly.ok === false && tagsOnly.reason === "importer_no_location_evidence",
  "name plus a Tampa tag, with no geotag, is rejected");

const local = openverseDepictsPlace(hub, {
  title: "The Hub Bar", source: "flickr", tags: [], latitude: 27.961, longitude: -82.437,
  width: 1600, attribution: "Photo: Numinosity",
});
ok(local.ok === true, "a geotag within 2 km of the Tampa bar is accepted, got " + local.reason);

const far = assessAutomaticPhoto(hub, {
  title: "The Hub Bar", lat: 40.816, lng: -73.918, width: 1600, credit: "Photo: Numinosity",
});
ok(far.ok === false && far.reason === "importer_geo_too_far", "a Bronx geotag with no city text is still too far");
ok(haversineKm(hub.lat, hub.lng, 40.816, -73.918) > IMPORTER_GEO_KM, "Bronx is outside the 2 km gate");

const otherCity = assessAutomaticPhoto(
  { name: "Columbia Restaurant", city: "Sarasota", lat: 27.336, lng: -82.531 },
  { title: "Columbia Restaurant", description: "Dinner in Tampa", lat: 27.96, lng: -82.45, width: 1400, credit: "Photo: Ada" },
);
ok(otherCity.ok === false && otherCity.reason === "importer_same_name_elsewhere",
  "the same name in Tampa is rejected for the Sarasota restaurant");

const narrow = assessAutomaticPhoto(hub, {
  title: "The Hub Bar", lat: 27.961, lng: -82.437, width: 800, credit: "Photo: Numinosity",
});
ok(narrow.reason === "importer_too_narrow", "under 1000 px is rejected");

const kids = assessAutomaticPhoto(hub, {
  title: "The Hub Bar kids portrait", lat: 27.961, lng: -82.437, width: 1600, credit: "Photo: Numinosity",
});
ok(kids.reason === "importer_faces_or_kids", "a kids portrait is rejected");

const emailed = assessAutomaticPhoto(hub, {
  title: "The Hub Bar", lat: 27.961, lng: -82.437, width: 1600, credit: "Photo: numinosity@example.com",
});
ok(emailed.reason === "importer_credit_email", "a credit with an email is rejected");

const dashed = assessAutomaticPhoto(hub, {
  title: "The Hub Bar", lat: 27.961, lng: -82.437, width: 1600, credit: "Numinosity - Bronx",
});
ok(dashed.reason === "importer_credit_dash", "a dashed credit is rejected");

const commonsTown = assessAutomaticPhoto(hub, {
  title: "The Hub Bar storefront",
  categories: ["Category:Bars in Tampa"],
  sourceKind: "commons",
  width: 1200,
  credit: "Ada — CC BY-SA 4.0, via Wikimedia Commons",
});
ok(commonsTown.ok === true, "a Commons category for the town is location evidence, got " + commonsTown.reason);

const dup = assessAutomaticPhoto(hub, {
  title: "The Hub Bar", lat: 27.961, lng: -82.437, width: 1600, credit: "Photo: Numinosity",
  dhash: "000000000000003f",
}, { existingHashes: ["0000000000000000"] });
ok(dup.reason === "importer_near_duplicate" && hammingHex("000000000000003f", "0000000000000000") === 6,
  "dhash distance 6 or less against a photo already on the card is rejected");

let logged = null;
const fetched = await findOpenversePhoto(hub, {
  doFetch: async () => ({ ok: true, status: 200, json: async () => ({ results: [bronx] }) }),
  onReject: (reason) => { logged = reason; },
});
ok(fetched === null && logged === "importer_same_name_elsewhere", "the Openverse finder logs the Bronx rejection and does not attach it");

const objectUrl = "https://x.supabase.co/storage/v1/object/public/place-photos/hub/bronx.jpg";
const renderUrl = "https://x.supabase.co/storage/v1/render/image/public/place-photos/hub/bronx.jpg?width=1280";
const gallery = detailGalleryPhotos({
  photo: objectUrl,
  _live: { src: renderUrl, source: "openverse", credit: { name: "Numinosity" } },
});
ok(gallery.length === 1 && gallery[0] === objectUrl, "the vault file and its resize URL count once, got " + JSON.stringify(gallery));

const doc = readFileSync(new URL("../docs/photo-importer-rules.md", import.meta.url), "utf8");
ok(doc.includes("The Hub Bar") && doc.includes("2 km") && doc.includes("dhash"), "the importer rules doc states the Hub Bar case");
const wired = readFileSync(new URL("../lib/openversePhotos.js", import.meta.url), "utf8")
  + readFileSync(new URL("../lib/commonsPhotos.js", import.meta.url), "utf8")
  + readFileSync(new URL("../app/api/cron/place-photos/route.js", import.meta.url), "utf8")
  + readFileSync(new URL("../app/api/cron/place-photos-openverse/route.js", import.meta.url), "utf8");
ok(wired.includes("docs/photo-importer-rules.md"), "the importers and their crons point at the rules doc");

console.log("test-photo-importer-rules: OK — " + n + " assertions");
