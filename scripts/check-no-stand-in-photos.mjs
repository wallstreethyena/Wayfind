// scripts/check-no-stand-in-photos.mjs — NO STAND IN PHOTO ON A PLACE OR EVENT CARD.
//
// Owner rule 2026-10-08 (lib/eventPlaceholder.js), broken on 2026-12-24 by a
// "photo on every card" change (#3803) that put a stock balloon picture,
// labelled "Illustrative photo", on "New Year's Eve at Dave & Buster's" and
// "Tampa Riverwalk New Year's Eve Fireworks". Owner, same day: "wtf is this".
//
// The rule: a card shows a photo of its own event or its exact venue, rights
// cleared. With none, it shows the designed tile (drawn art, announced as an
// illustration), never a stock picture of that kind of outing and never a
// city photo standing in for the event.
//
// This guard reads the card code itself, so a stand in cannot come back by a
// new helper name or a new holiday page:
//   1. no event or holiday card module builds a photo with context
//      "illustration", picks pictures by kind of outing (a LOOKS / ILLUSTRATIONS
//      table), or sends a standIn / standIns photo;
//   2. no card prints "Illustrative photo";
//   3. the New Year's photo bindings are exact listing ids with a real photo
//      context (event, venue, archive, performer, area of that exact listing),
//      never "illustration";
//   4. the photo rule helpers really do return no photo for a card without
//      its own (behaviour, not only text), with a control that a real venue
//      photo is kept;
//   5. no Grand Openings entry carries a chain's press photo of another location.
// Guide pages (app/guides/**, lib/guide*.js) are a separate lane with their own
// disclosed-illustration policy (lib/guideImagePolicy.js); they are not read here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
let assertions = 0;
const ok = (cond, msg) => { assertions += 1; if (!cond) { failures += 1; console.error("  FAIL " + msg); } };

const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
  const rel = path.join(dir, d.name);
  if (d.isDirectory()) return d.name === "node_modules" || d.name.startsWith(".") ? [] : walk(rel);
  return /\.(?:js|jsx|mjs|ts|tsx)$/.test(d.name) ? [rel] : [];
});

// Every module that builds or draws a holiday or event card.
const CARD_FILES = [
  ...walk("app/components").filter((f) => /(?:Holiday|Christmas|NewYears|Valentines|Halloween|SpringBreak|Fall|Rail|Event|Ticket)/.test(path.basename(f))),
  ...walk("lib").filter((f) => /(?:Holiday\.js|holidayRows\.js|newYearsEve[\w]*\.js|springBreak[\w]*\.js|valentines[\w]*\.js|halloween[\w]*\.js|fall[\w]*\.js|eventPlaceholder\.js)$/.test(path.basename(f))),
  ...["app/new-years-in-florida", "app/valentines-day-in-florida", "app/spring-break-in-florida", "app/halloween-in-florida", "app/fall-in-florida", "app/christmas-in-florida", "app/florida-events", "app/events"]
    .filter((d) => fs.existsSync(path.join(ROOT, d))).flatMap(walk),
];
ok(CARD_FILES.length >= 20, `found the card modules (${CARD_FILES.length})`);
ok(CARD_FILES.includes("lib/holidayRows.js") && CARD_FILES.includes("app/components/NewYearsEveRails.js") && CARD_FILES.includes("app/components/ChristmasTicketCard.js"), "control: the files that carried the stand in are read");

const STAND_IN = [
  [/context:\s*["']illustration["']/, 'builds a photo with context "illustration"'],
  [/licensedPhoto\(.*["'](?:illustration|area)["']\s*\)/, "builds a stock or city stand in photo"],
  [/\billustrationFor\s*\(/, "picks a stock picture by kind of outing"],
  [/\bstandIns?\b/, "sends a stand in photo"],
  [/\bconst\s+(?:[A-Z_]*LOOKS|ILLUSTRATIONS)\s*=/, "keeps a kind-of-outing picture table"],
  [/Illustrative photo/, 'prints "Illustrative photo"'],
];
for (const file of CARD_FILES) {
  // Comments may name the rule; only code counts.
  const code = fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  for (const [rx, what] of STAND_IN) ok(!rx.test(code), `${file}: ${what}`);
}

// Red-proof: the patterns catch the shapes #3803 shipped.
const shipped = [
  'const cover = { src, alt, context: "illustration" };',
  'const photo = licensedPhoto(context(key), "illustration");',
  'photos: [illustrationFor(text, id, NYE_LOOKS)]',
  "standIns: stands,",
  'const NYE_LOOKS = ["nye-party-balloons"];',
  '<span className="xm-photo-context">Illustrative photo</span>',
];
for (const sample of shipped) ok(STAND_IN.some(([rx]) => rx.test(sample)), `red-proof: the guard catches \`${sample.slice(0, 50)}\``);

// The New Year's photo bindings: exact listing ids, real photo contexts only.
const bindings = JSON.parse(fs.readFileSync(path.join(ROOT, "data/new-years-eve-photos-2026.json"), "utf8"));
const REAL = new Set(["event", "venue", "archive", "performer", "area"]);
for (const [id, b] of Object.entries(bindings)) ok(REAL.has(b.context), `new-years-eve-photos-2026.json ${id}: context "${b.context}" is a real photo of that listing`);

// Grand Openings (Dec 24 sweep): a chain's press photo of another location is a
// stand in too ("Brand photo, not this place"). A new place shows its own
// photo or the chalkboard tile.
const { GRAND_OPENINGS_DATA } = await import(path.join(ROOT, "lib/grandOpeningsData.js"));
ok(GRAND_OPENINGS_DATA.length >= 20, `control: the Grand Openings list loads (${GRAND_OPENINGS_DATA.length})`);
for (const e of GRAND_OPENINGS_DATA) ok(!(e.photo && (e.photo.brand || /not this (?:location|place)/i.test([e.photo.license, e.photo.alt].join(" ")))), `grand opening ${e.slug}: no brand photo of another location`);

// Behaviour: a card with no photo of its own gets none.
const { holidayEventRow, withHolidayPhotos } = await import(path.join(ROOT, "lib/holidayRows.js"));
const bare = holidayEventRow({ id: "x-dave-busters-nye", name: "New Year's Eve at Dave & Buster's", city: "Tampa", when: "Thu, Dec 31" }, null, { hubPath: "/x", chip: "Family countdown", today: "2026-12-24" });
ok(Array.isArray(bare.photos) && bare.photos.length === 0 && !("standIns" in bare) && !("standIn" in bare), "a listing with no photo of its own has no photo and no stand in (the designed tile shows)");
ok(bare.placeholder?.label === "Family countdown", "control: it carries its tile label");
const venueRow = { event_id: "x-venue", event_name: "Party", venue: "Hall", hero_image: "/api/photo?place=ChIJaaaaaaaaaaaaaaaaaaaa" };
const withVenue = holidayEventRow({ id: "x-venue", name: "Party", city: "Tampa" }, venueRow, { hubPath: "/x", chip: "Party", today: "2026-12-24" });
ok(withVenue.photos.length === 1 && withVenue.photos[0].context === "venue", "control: a real venue photo is kept");
// The store cannot serve the venue photo (same fake as scripts/test-holiday-page.mjs).
const dead = { resolve: async () => ({ type: "missing" }), findFree: async () => null, noMemo: true };
const settled = await withHolidayPhotos([withVenue, bare], { deps: dead, budgetMs: 2000 });
ok(settled.length === 2 && settled.every((r) => r.photos.length === 0), "a venue photo the store cannot serve leaves the designed tile, never a stand in");

if (failures) {
  console.error(`check-no-stand-in-photos: ${failures} of ${assertions} assertions failed`);
  process.exit(1);
}
console.log(`check-no-stand-in-photos: OK (${assertions} assertions, ${CARD_FILES.length} card modules)`);
