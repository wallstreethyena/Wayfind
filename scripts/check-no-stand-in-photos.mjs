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
  ...walk("lib").filter((f) => /(?:Holiday\.js|holidayRows\.js|newYearsEve[\w]*\.js|springBreak[\w]*\.js|valentines[\w]*\.js|halloween[\w]*\.js|fall[\w]*\.js|festivals[\w]*\.js|eventPlaceholder\.js)$/.test(path.basename(f))),
  ...["app/new-years-in-florida", "app/valentines-day-in-florida", "app/spring-break-in-florida", "app/festivals-in-florida", "app/halloween-in-florida", "app/fall-in-florida", "app/christmas-in-florida", "app/florida-events", "app/events"]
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

// Christmas cards (Dec 24 photo audit): photos of another place or of nothing
// at all are out of the static galleries, and the Universal Studios HOLLYWOOD
// shots stored on the Universal Orlando place are refused on every card rail.
const xmas = await import(path.join(ROOT, "lib/christmasPlacePhotos.js"));
const REMOVED = ["ev_cd74b532fedab282", "site_ccb405a1ade7e469", "site_d1c84f237be2e176", "site_0e620ed03fe16322", "ev_eacbee9e00181416", "ev_aab34e3759ae9ca8", "ev_31538c95fa02a854", "ev_58a42620c5b3ed09", "ev_f268a6363cf8f6b0", "ev_0955d7d25e19bc45", "ev_88ee2944eb40c0c2", "ev_b0581fc3b11e201b", "ev_7c2d6045fe661ce1", "ev_009bd0a90c788daa", "pl_464fff71c3ff749d_q", "ev_464fdfd6c35c2bce", "ev_fe71d9e935ae2eeb", "ev_b00607068c8d0b0f"];
const galleryText = fs.readFileSync(path.join(ROOT, "lib/christmasPlacePhotos.js"), "utf8") + fs.readFileSync(path.join(ROOT, "lib/christmasStaticGalleryAdditions.js"), "utf8");
for (const id of REMOVED) ok(!galleryText.includes(id + "."), `christmas gallery: ${id} (another place or not the event) is out`);
ok(xmas.CHRISTMAS_WRONG_PLACE_SRC.size >= 6, "the Universal Studios Hollywood shots are on the refused list");
const hollywood = [...xmas.CHRISTMAS_WRONG_PLACE_SRC][0];
const keep = "/place-photos/batch-2026-11/ChIJvRBCrN9-54gRGZuuaCLGrQE/xmas_35be2ed231b575bb.jpg";
const rail = xmas.christmasCardRail([{ src: "https://www.gowayfind.com" + hollywood }, { src: hollywood + "?w=640" }, { src: keep }]);
ok(rail.length === 1 && rail[0].src === keep, "a refused photo is dropped from a card rail with or without a host or size, a control photo stays");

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

// Organizer and venue website photos (Dec 25): exact ids only, a hosted file,
// a credit and its https source page. A look alike id gets nothing.
const official = JSON.parse(fs.readFileSync(path.join(ROOT, "data/season-official-photos.json"), "utf8"));
const { officialEventPhoto, officialEventVenuePhoto, officialPlacePhoto } = await import(path.join(ROOT, "lib/seasonOfficialPhotos.js"));
const officialRows = [...Object.entries(official.events), ...Object.entries(official.places)];
ok(officialRows.length >= 50, `control: the official photo list loads (${officialRows.length})`);
for (const [id, p] of officialRows) {
  ok(/^\/events\/season-2027\/[\w-]+\.jpg$/.test(p.src) && fs.existsSync(path.join(ROOT, "public", p.src)), `${id}: the photo file is hosted by us`);
  ok(/^Photo: \S/.test(p.credit) && /^https?:\/\//.test(p.creditHref) && p.alt && p.license && p.width >= 640, `${id}: credit, source page, description and a usable size`);
}
ok(new Set(officialRows.map(([, p]) => p.src)).size === officialRows.length, "no official photo is used for two listings");
// A venue link names an event and a venue photo that both exist, and never outranks the event's own photo.
const { photoRights } = await import(path.join(ROOT, "lib/photoRights.js"));
for (const [id, key] of Object.entries(official.eventVenues)) {
  ok(official.places[key] && !official.events[id], `${id}: its venue photo exists and it has no event photo of its own`);
  ok(officialEventVenuePhoto(id)?.src === official.places[key].src && officialEventVenuePhoto(id).context === "venue", `${id}: shows its venue, labeled as the venue`);
}
ok(!officialEventVenuePhoto("wjct-soundstage") && !officialEventVenuePhoto("constructor"), "control: a venue key or a near id is not an event");
// Someone else's photo is never recorded as Wayfind's own.
for (const [id, p] of officialRows) ok(photoRights(p).rights_class === (/^(CC|Public)/.test(p.license) ? "licensed" : "organizer_unverified"), `${id}: rights recorded honestly (${photoRights(p).rights_class})`);
ok(photoRights({ src: "/events/community-food.jpg" }).rights_class === "wayfind_owned", "control: our own file stays ours");
const [eventId] = Object.keys(official.events);
const [placeId] = Object.keys(official.places);
ok(officialEventPhoto(eventId)?.context === "event" && officialPlacePhoto(placeId)?.context === "venue", "control: an exact id gets its photo");
ok(!officialEventPhoto(eventId + "-x") && !officialPlacePhoto(placeId.slice(0, -1)) && !officialEventPhoto("constructor") && !officialPlacePhoto(""), "a near id gets no photo");
const venueCard = holidayEventRow({ id: "x-candle", name: "Concert", city: "Sarasota" }, { event_id: "x-candle", venue: "Hall", place_id: placeId }, { hubPath: "/x", chip: "Live music", today: "2026-12-24" });
ok(venueCard.photos[0]?.src === official.places[placeId].src, "a card at that exact venue shows the venue's own photo");

// Dec 26: the Christmas shows and lights that were blank keep their own hosted photo, one picture per event.
const DEC26 = ["nutcracker-magical-christmas-ballet-sarasota-2026", "nutcracker-magical-christmas-ballet-fort-myers-2026", "cirque-musica-holiday-wonderland-fort-lauderdale-2026", "cirque-musica-holiday-wonderland-palm-beach-2026", "jen-kramer-magical-holiday-show-fort-lauderdale-2026", "a-drag-queen-christmas-fort-myers-2026", "a-drag-queen-christmas-west-palm-beach-2026", "a-drag-queen-christmas-jacksonville-2026", "christmas-at-tara-vero-beach-2026", "sandis-music-and-light-shows-west-palm-beach-2026", "fishermens-village-holiday-festival-of-lights-2026", "luminary-green-park-holiday-projection-orlando-2026", "nights-of-lights-miami-2026", "bonita-springs-holiday-stroll-2026"];
const dec26Srcs = [];
for (const id of DEC26) {
  const list = xmas.christmasStaticPhotos(id);
  dec26Srcs.push(...list.map((p) => p.src));
  ok(list.length > 0 && list.every((p) => fs.existsSync(path.join(ROOT, "public", p.src)) && /^Photo: \S/.test(p.credit) && p.creditHref && p.alt.length > 20), `${id}: shows its own credited photo`);
}
ok(new Set(dec26Srcs).size === dec26Srcs.length, "no Dec 26 Christmas photo is used for two events");
ok(xmas.christmasStaticPhotos("jen-kramer-magical-holiday-show-2026").length === 0, "control: a near id gets no photo");
const { christmasEventRail } = await import(path.join(ROOT, "lib/christmasIntentRails.js"));
const railOf = (event_name) => christmasEventRail({ event_id: "x-" + event_name.length, event_name, start_date: "2026-12-28", end_date: "2026-12-28" });
for (const name of ["Jen Kramer's Magical Holiday Show (Fort Lauderdale)", "Christmas Family Ball (Fort Lauderdale)", "Cirque Musica: Holiday Wonderland (Palm Beach)", "A Drag Queen Christmas (Jacksonville)", "The Grinch Musical"]) ok(railOf(name) === "shows-outings", `${name} is a show, not a market`);
ok(railOf("RAM Holiday Market") === "towns-markets" && railOf("Holiday Lights Spectacular") === "lights", "control: a market stays a market and lights stay lights");

if (failures) {
  console.error(`check-no-stand-in-photos: ${failures} of ${assertions} assertions failed`);
  process.exit(1);
}
console.log(`check-no-stand-in-photos: OK (${assertions} assertions, ${CARD_FILES.length} card modules)`);
