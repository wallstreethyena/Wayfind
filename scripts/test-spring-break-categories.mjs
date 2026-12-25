#!/usr/bin/env node
// scripts/test-spring-break-categories.mjs — the category sections of
// /spring-break-in-florida (owner 2026-12-16: "the top 10 categories for spring
// break in Florida", "what about parties, spring break parties?", "what about
// festivals and parades?", and the Christmas page look). Locks:
//   1. twelve sections in order, Spring break parties and Festivals and parades
//      included, every place section with several options (options, not orders);
//   2. every card has a licensed photo (src, credit, credit link, licence), so
//      no card ever draws an empty photo box; an unknown photo drops the card;
//   3. every button goes through our own /go routes (CLAUDE.md revenue rule 4),
//      a beach is never sold as bookable (booking integrity) and no card prints
//      a commission line;
//   4. event sections take only dated rows from the spring break model: an
//      event with no photo is listed by name and date, never as an empty card;
//      a party never lands in Festivals and parades; a new parade joins on its own;
//   5. the hub mounts the sections, the top picks row and the stay picks.
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  SB_SECTIONS, SB_PLACES, SB_STAY_BASES, SB_EVENT_SECTIONS, springBreakSections,
  springBreakPlaceRows, springBreakEventSection, springBreakEventShots, springBreakTopPicks, inEventSection,
} from "../lib/springBreakCategories.js";
import { cityStayPicks } from "../lib/stayCities.js";

let n = 0;
const ok = (cond, msg) => { n += 1; assert.ok(cond, msg); };
const TODAY = "2026-12-16";

// 1. Sections.
ok(SB_SECTIONS.length === 12, "twelve sections (ten categories plus parties and festivals)");
ok(SB_SECTIONS.filter((s) => !s.events).length === 10, "ten iconic categories");
ok(SB_SECTIONS.some((s) => s.id === "parties" && s.events) && SB_SECTIONS.some((s) => s.id === "festivals-parades" && s.events), "Spring break parties and Festivals and parades are event sections");
ok(SB_SECTIONS[0].id === "beaches" && SB_SECTIONS.some((s) => s.id === "stays" && s.stay), "beaches lead, hotels and condos are a section");
ok(new Set(SB_SECTIONS.map((s) => s.id)).size === SB_SECTIONS.length, "section ids are unique");
ok(new Set(SB_PLACES.map((p) => p.id)).size === SB_PLACES.length, "place ids are unique");

// 2 and 3. Place rows.
for (const section of SB_SECTIONS.filter((s) => !s.events && !s.stay)) {
  const rows = springBreakPlaceRows(section.id, { today: TODAY });
  const listed = SB_PLACES.filter((p) => p.section === section.id).length;
  ok(rows.length === listed, `${section.id}: every listed place has its photo and button (${rows.length}/${listed})`);
  ok(rows.length >= 4, `${section.id}: several options to choose from (${rows.length})`);
  for (const row of rows) {
    const photo = row.photos[0];
    ok(photo && photo.src && photo.alt && photo.credit && /^https:\/\//.test(photo.creditHref) && photo.license, `${row.id}: licensed photo with credit and licence`);
    ok(/^\/(?:api\/viator\/go|hotels-nearby)\?/.test(row.cta.href) && /(?:surface|from)=spring_break_/.test(row.cta.href), `${row.id}: button goes through our own /go route with a spring break surface (${row.cta.href})`);
    ok(!/commission/i.test(JSON.stringify(row)), `${row.id}: no commission line on the card`);
    for (const opt of row.options) ok(/^\/api\/commerce\/go\?provider=vrbo&/.test(opt.href), `${row.id}: Vrbo goes through /api/commerce/go`);
  }
}
const beaches = springBreakPlaceRows("beaches", { today: TODAY });
ok(beaches.every((row) => row.cta.href.startsWith("/hotels-nearby?") && !/viator/i.test(row.cta.href)), "a beach is never sold as bookable: beach cards offer hotels nearby");
ok(beaches.some((row) => row.options.length), "a beach inside a verified Vrbo market also offers Vrbo homes");
const tours = springBreakPlaceRows("boat-trips", { today: TODAY });
ok(tours.every((row) => /&intent=search$/.test(row.cta.href) && /tours/i.test(row.cta.label)), "tour buttons are honest Viator searches labelled as tours, never a Book paint");
// Red control: a place whose photo is not in the reviewed manifest is dropped, not drawn empty.
const fakePlace = { section: "springs", id: "zz-fake", name: "Fake Spring", city: "Nowhere", chip: "Spring", photoRef: { kind: "guide", slug: "no-such-guide", name: "nothing" }, go: "tours", q: "x" };
const realSpring = SB_PLACES.find((p) => p.section === "springs");
const control = springBreakPlaceRows("springs", { today: TODAY, places: [realSpring, fakePlace] });
ok(control.length === 1 && control[0].id === "sb-" + realSpring.id, "control: a place with no licensed photo is left out, a real one stays");

// 4. Event sections, on the spring break model's card shape (lib/springBreak.js card()).
const cards = [
  { id: "ultra-miami-2027", name: "Ultra Music Festival", city: "Miami", when: "Mar 26 to 28, 2027", start: "2027-03-26", detailHref: "/florida-events/ultra-music-festival-2027", ticket: { href: "https://ultramusicfestival.com/tickets", label: "Get tickets ↗", rel: "noopener nofollow" }, price: null },
  { id: "hollywood-st-patricks-festival-2027", name: "Hollywood St. Patrick's Festival and Parade", city: "Hollywood", when: "Sun, Mar 14, 2027", start: "2027-03-14", detailHref: "/florida-events/hollywood-st-patricks-festival-2027", price: "Free" },
  { id: "chasco-fiesta-2027", name: "Chasco Fiesta", city: "New Port Richey", when: "Apr 9 to 17, 2027", start: "2027-04-09", detailHref: "/florida-events/chasco-fiesta-2027", price: null },
  { id: "new-town-st-patricks-parade-2027", name: "Somewhere St. Patrick's Day Parade", city: "Tampa", when: "Sat, Mar 13, 2027", start: "2027-03-13", detailHref: "/florida-events/new-town-st-patricks-parade-2027", price: null },
];
const fake = { all: cards };
const parties = springBreakEventSection("parties", fake);
ok(parties.rows.length === 1 && parties.rows[0].id === "ultra-miami-2027", "Ultra is a spring break party card");
ok(parties.rows[0].photos[0].context === "archive" && /Ultra Music Festival/.test(parties.rows[0].photos[0].alt) && /Bayfront Park/.test(parties.rows[0].photos[0].alt), "Ultra shows a past edition of the festival at Bayfront Park, not a stand-in beach");
ok(parties.rows[0].cta && parties.rows[0].cta.kind === "organizer" && parties.rows[0].cta.href === "https://ultramusicfestival.com/tickets", "the organizer ticket link is kept as is");
const calle = springBreakEventShots({ id: "calle-ocho-2027", city: "Miami" }, null);
ok(calle.length === 2 && calle[0].context === "venue" && /Little Havana/.test(calle[0].alt) && calle[1].src !== calle[0].src, "Calle Ocho uses two Little Havana photos, not the South Beach area stand-in");
const fest = springBreakEventSection("festivals-parades", fake);
ok(fest.more.some((e) => e.id === "hollywood-st-patricks-festival-2027" && e.chip === "Parade"), "Hollywood St. Patrick's parade is listed (no licensed Hollywood photo, so no card)");
ok(fest.more.some((e) => e.id === "new-town-st-patricks-parade-2027" && e.chip === "Parade") && !fest.rows.some((r) => r.photos.some((p) => p.context === "area")), "a parade with no photo of its own is listed by name, never drawn with a city photo standing in (owner 2026-12-24)");
ok(fest.more.some((e) => e.id === "chasco-fiesta-2027" && e.href === "/florida-events/chasco-fiesta-2027"), "an event with no licensed photo is listed by name and date, not drawn as an empty card");
ok(inEventSection("festivals-parades", cards[3]) && !inEventSection("parties", cards[3]), "a new St. Patrick's parade joins Festivals and parades on its own");
ok(!inEventSection("festivals-parades", cards[0]), "a party never lands in Festivals and parades");
ok(SB_EVENT_SECTIONS.parties.every((id) => !SB_EVENT_SECTIONS["festivals-parades"].includes(id)), "no edition is in both event lists");
for (const r of [...parties.rows, ...fest.rows]) ok(r.photos.length >= 1 && r.photos[0].src && r.photos[0].credit, `${r.id}: event card has a photo`);

// Whole page model: sections in order, top picks all with photos and buttons.
const sections = springBreakSections(fake, { today: TODAY });
ok(sections.map((s) => s.id).join() === SB_SECTIONS.map((s) => s.id).join(), "sections render in the editors' order");
const picks = springBreakTopPicks(sections);
ok(picks.length >= 6 && picks.every((p) => p.cta && p.photos[0]), `top picks row is full and every pick has a photo and a button (${picks.length})`);

// Stay bases: hotels for every base, Vrbo where a verified market covers it.
const stays = cityStayPicks({ surface: "spring_break_stay", bases: SB_STAY_BASES, today: TODAY });
ok(stays.length === SB_STAY_BASES.length && stays.every((s) => s.hotels.href.startsWith("/hotels-nearby?")), "every spring break base opens our hotel cards");
ok(cityStayPicks({ surface: "christmas_hub_stay", today: TODAY }).length >= 6, "the Christmas page keeps its own default bases");

// 5. The hub mounts it all.
const hub = readFileSync(new URL("../app/spring-break-in-florida/page.js", import.meta.url), "utf8");
ok(/<HolidayPage[\s/>]/.test(hub) && /picks=\{picks\}/.test(hub) && /springBreakTopPicks\(/.test(hub), "the hub is the shared holiday page with its top picks row");
const { SPRING_BREAK_TYPES } = await import("../lib/springBreakHoliday.js");
ok(SB_SECTIONS.filter((s) => !s.stay).every((s) => SPRING_BREAK_TYPES.some((t) => t.id === s.id && t.label === s.title)) && /data-sb-categories/.test(hub), "every category is a Filters choice and is linked under the list");
ok(/<StayCityPicks[\s/>]/.test(hub) && /bases:\s*SB_STAY_BASES/.test(hub), "the hub offers hotels and Vrbo homes by beach town");
ok(!/may earn a commission/i.test(hub), "the page prints no commission line on its cards");

console.log(`test-spring-break-categories: OK (${n} assertions; ${SB_PLACES.length} places in ${SB_SECTIONS.filter((s) => !s.events && !s.stay).length} place sections, ${SB_STAY_BASES.length} stay bases)`);
