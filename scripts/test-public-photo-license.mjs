// Owner, 2026-12-23: Wayfind's own photo rights notes ("owner directed",
// "owner authorized", "used to promote ...") were showing under live photos.
// Visitors see only a real licence (CC, public domain) or an honest
// "rendering" / "not this location" note. Every component that prints a
// photo's licence must go through lib/publicPhotoLicense.js.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { publicPhotoLicense } from "../lib/publicPhotoLicense.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const eq = (a, b, m) => { assert.equal(a, b, m); pass++; };

for (const [input, out] of [
  ["CC BY-SA 4.0", "CC BY-SA 4.0"], ["CC BY SA 3.0", "CC BY-SA 3.0"], ["CC BY 2.0", "CC BY 2.0"],
  ["CC0", "CC0"], ["CC0 1.0 Universal", "CC0 1.0 Universal"], ["Public domain", "Public domain"],
  ["Official brand photo, not this location", "Official brand photo, not this location"],
  ["Official rendering of this hotel from the hotel's own site", "Official rendering of this hotel from the hotel's own site"],
  ["venue photo, used to promote the venue's own event, owner directed Dec 4 2026", ""],
  ["venue website photo, owner authorized Nov 23 2026 for guide picks", ""],
  ["organizer photo, used to promote the organizer's own event, owner directed (no permission emails)", ""],
  ["Used with permission of Pinto's Farm (owner-confirmed 2026-09-22); credit required", ""],
  ["iStock Standard License", ""], ["Wayfind owned", ""], ["none", ""], ["", ""], [null, ""], [undefined, ""],
]) eq(publicPhotoLicense(input), out, `publicPhotoLicense(${JSON.stringify(input)})`);

for (const f of ["CardPhoto.js", "ChristmasTicketCard.js", "EditorialIndexCard.js", "GreenvilleHomePicks.js", "NewYearsEveRails.js", "PhotoCredit.js"]) {
  const src = readFileSync(path.join(ROOT, "app/components", f), "utf8");
  assert.ok(src.includes("publicPhotoLicense("), `${f} filters the licence through publicPhotoLicense`); pass++;
  const raw = src.match(/\{\s*(?:photo|credit|c|cover|reviewedPhoto)\.license\s*\}|[\[,]\s*(?:cover|reviewedPhoto)\.license\b/g) || [];
  assert.equal(raw.length, 0, `${f} prints a raw licence field: ${raw.join(", ")}`); pass++;
}
// A licence the short credit already names is not printed twice ("Benoît Prieur · CC0 · CC0").
assert.ok(/!shortPhotoCredit\(photo\.credit\)\.includes\(publicPhotoLicense\(photo\.license\)\)/.test(readFileSync(path.join(ROOT, "app/components/ChristmasTicketCard.js"), "utf8")), "ChristmasTicketCard skips a licence the credit already shows"); pass++;
// Positive control: the raw-print probe catches the old code.
assert.ok(/\{\s*(?:photo|credit|c|cover|reviewedPhoto)\.license\s*\}/.test("x {photo.license} y")); pass++;
assert.ok(/[\[,]\s*(?:cover|reviewedPhoto)\.license\b/.test("[cover.credit, cover.license]")); pass++;

console.log(`test-public-photo-license: OK — ${pass} assertions (no internal photo rights notes reach visitors)`);
