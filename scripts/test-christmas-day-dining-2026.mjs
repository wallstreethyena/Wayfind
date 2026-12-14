// Christmas Day 2026 dining page: every listed restaurant has a town, a full
// street address, its own source URL, and December 25, 2026. Dropped rooms
// stay off the page. Photos are files already in place-photos, or a gap.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isFullStreetAddress } from "../lib/guidePlaceAddress.js";
import { toHookLine } from "../lib/editorialHook.js";
import {
  CHRISTMAS_DAY, CHRISTMAS_DAY_DINING_PATH, CHRISTMAS_DAY_DINING_PAGE, CHRISTMAS_DAY_PLACES,
  CHRISTMAS_DAY_DROPPED, CHRISTMAS_DAY_TOWNS, christmasDayDiningGroups, christmasDayDiningHook,
  christmasDayDiningPhotoGaps, christmasDayDiningMissingHooks, christmasDayDiningVisibleCopy,
  christmasDayPlaceCard,
} from "../lib/christmasDayDining2026.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const towns = new Set(CHRISTMAS_DAY_TOWNS.map((t) => t.id));
ok(CHRISTMAS_DAY === "2026-12-25", "the page date is December 25, 2026");
ok(CHRISTMAS_DAY_PLACES.length >= 5, "confirmed restaurants are listed (" + CHRISTMAS_DAY_PLACES.length + ")");
ok(new Set(CHRISTMAS_DAY_PLACES.map((p) => p.id)).size === CHRISTMAS_DAY_PLACES.length, "one row per restaurant");

for (const place of CHRISTMAS_DAY_PLACES) {
  ok(towns.has(place.townId), place.name + " has a town");
  ok(isFullStreetAddress(place.address), place.name + " has a full street address (" + place.address + ")");
  ok(/^https:\/\//.test(place.sourceUrl), place.name + " has an official https source");
  ok(place.openOn === "2026-12-25", place.name + " is dated December 25, 2026");
  const dated = place.when + " " + place.note;
  ok(/December 25|12\/25/.test(dated) && /2026/.test(dated), place.name + " shows December 25, 2026");
  ok(place.mapsUrl && place.mapsUrl.startsWith("https://www.google.com/maps/search/"), place.name + " has a map link");
  ok(place.price && place.when, place.name + " has hours and a price line");
  if (place.photo) {
    ok(place.photo.startsWith("/place-photos/"), place.name + " photo is in place-photos");
    ok(existsSync(path.join(ROOT, "public" + place.photo)), place.name + " photo file exists");
    ok(!/miami/i.test(place.photo), place.name + " does not use a Miami photo");
  }
  const shown = christmasDayDiningHook(place);
  ok(shown === toHookLine(place.hook, place.name), place.name + " hook is the shared card line");
  if (place.hook) ok(shown === place.hook, place.name + " hook survives the card gate");
  const card = christmasDayPlaceCard(place);
  ok(card.name === place.name && card.city === place.city, place.name + " card keeps its town");
  ok(card.photoNoSpend === true, place.name + " card does not spend on a photo lookup");
}

ok(!isFullStreetAddress("Tampa"), "negative control: a city alone is not a street address");
ok(christmasDayDiningHook({ hook: "", name: "Che Vita" }) === "", "negative control: an empty hook stays empty");

const groups = christmasDayDiningGroups();
ok(groups.map((g) => g.id).join(",") === "tampa,st-pete,sarasota", "towns with rooms are Tampa, St. Pete, and Sarasota");
ok(groups.reduce((n, g) => n + g.places.length, 0) === CHRISTMAS_DAY_PLACES.length, "every restaurant is in one town group");
ok(!groups.some((g) => g.id === "clearwater-beach"), "Clearwater Beach is not an empty section");
const cirque = CHRISTMAS_DAY_PLACES.find((p) => p.id === "cirque-st-armands");
ok(cirque && cirque.townId === "sarasota" && /St\. Armands/.test(cirque.area) && cirque.city === "Sarasota", "Cirque St. Armands is Sarasota");
ok(CHRISTMAS_DAY_PLACES.filter((p) => p.townId === "tampa").every((p) => p.city === "Tampa"), "Tampa cards are Tampa");
ok(!CHRISTMAS_DAY_PLACES.some((p) => p.townId === "tampa" && /Clearwater|St\. Armands/i.test(p.area + p.city)), "Clearwater Beach and St. Armands are not labeled Tampa");

const names = CHRISTMAS_DAY_PLACES.map((p) => p.name);
ok(names.includes("Che Vita") && names.includes("LUMA") && names.includes("Flor Fina"), "positive control: confirmed rooms are on the page");
ok(!names.some((n) => /Columbia|Rusty Pelican|Latitude 28|Caretta|Sandpearl/i.test(n)), "dropped rooms are not listed as open");

for (const dropped of CHRISTMAS_DAY_DROPPED) {
  ok(dropped.reason && dropped.reason.length > 40 && /^https:\/\//.test(dropped.sourceUrl), dropped.name + " in " + dropped.town + " has a drop reason and a source");
}
ok(CHRISTMAS_DAY_DROPPED.some((d) => /Rusty Pelican/.test(d.name) && /Miami/.test(d.reason) && /not reused/i.test(d.reason)), "Rusty Pelican Tampa does not reuse the Miami card");

const gaps = christmasDayDiningPhotoGaps().map((p) => p.id).sort();
ok(gaps.join(",") === "che-vita-tampa,cirque-st-armands", "photo gaps are Che Vita and Cirque only (" + gaps.join(",") + ")");
const missing = christmasDayDiningMissingHooks().map((p) => p.id);
ok(missing.length === 0, "every confirmed room has a sourced hook (" + missing.join(",") + ")");
ok(christmasDayDiningHook(CHRISTMAS_DAY_PLACES.find((p) => p.id === "luma-st-pete")).includes("dock"), "LUMA hook keeps the physical beat");
ok(CHRISTMAS_DAY_PLACES.every((p) => /^https:\/\//.test(p.hookSource)), "every hook names a source URL");

const copy = christmasDayDiningVisibleCopy().join("\n");
ok(!/[\u2013\u2014]/.test(copy) && !/ - /.test(copy), "visible copy has no dashes");
ok(!/Photo unavailable/i.test(copy), "visible copy has no photo unavailable line");
ok((CHRISTMAS_DAY_DINING_PAGE.title + " | Wayfind").length <= 65, "title fits");
ok(CHRISTMAS_DAY_DINING_PAGE.description.length <= 160, "description fits");

const pageSrc = readFileSync(path.join(ROOT, "app/christmas-in-florida/open-christmas-day-restaurants/page.js"), "utf8");
ok(/<GuidePlaceCard[\s/>]/.test(pageSrc) && /WF_PLACE_CARD_CSS/.test(pageSrc) && /hideMissingPhoto/.test(pageSrc), "the page uses the shared place card and its CSS");
ok(!/Photo unavailable/i.test(pageSrc), "the page does not print Photo unavailable");
ok(/<GuideCommissionLine\s*\/>/.test(pageSrc) && !/hasAffiliate/.test(pageSrc), "the affiliate disclosure is always on the page");
ok(!/clearwater-beach/.test(pageSrc), "the page does not render an empty Clearwater Beach section");
ok(/CHRISTMAS_DAY_DINING_PATH/.test(readFileSync(path.join(ROOT, "app/sitemap.js"), "utf8")), "sitemap lists the page the way sibling Christmas pages are listed");
ok(/CHRISTMAS_DAY_DINING_PATH/.test(readFileSync(path.join(ROOT, "app/llms.txt/route.js"), "utf8")), "llms.txt names the page");

if (fail.length) {
  for (const m of fail) console.error("FAIL " + m);
  process.exit(1);
}
console.log("test-christmas-day-dining-2026: OK " + pass + " checks, " + CHRISTMAS_DAY_PLACES.length + " restaurants, " + CHRISTMAS_DAY_DROPPED.length + " dropped");
