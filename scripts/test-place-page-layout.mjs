// The shared /places page prints the venue's own record and nothing the
// layout invented: no "best" label, no dash, no "right now", no empty
// section, no representative photo standing in for the venue.
import { readFileSync } from "node:fs";
import { evaluateOwnedHoursStatus } from "../lib/ownedHours.js";
import { mergePlacePage } from "../lib/atlasPlaceAllowlist.js";
import { buildGuidePlaceIndex } from "../lib/guidePlaceIndex.js";
import { placeCity } from "../lib/placeCity.js";
import { isRepresentativePlacePhotoUrl } from "../lib/imageHostPolicy.js";
import {
  displayHourLines,
  guideChromeLabel,
  phoneHref,
  safeWebsite,
  seasonalClosureNotice,
} from "../lib/placePageFacts.js";

let pass = 0;
const fail = (m) => { console.error("test-place-page-layout: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const page = readFileSync(new URL("../lib/placePage.js", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
ok(page.includes(">When to go<"), "the when-to-go label is the one the page prints");
ok(!page.includes("Best time"), "the page does not print a Best time label");
ok(!/\bbest\b/i.test(page), "place page layout source has no best wording");
ok(!/[—–]/.test(page), "place page layout source has no em or en dash");
ok(!/right now|real time/i.test(page), "place page layout source has no right now or real time phrasing");
ok(page.includes("hourLines.length > 0") && page.includes("p.phone || site"), "hours and contact render only when the record has them");
ok(page.includes("{p.seasonalClosure &&"), "a seasonal notice renders only when the record carries one");

// A banned title becomes a descriptive "the <topic> guide" (owner 2026-12-24,
// Columbia Restaurant printed "the guide" three times in a row).
ok(guideChromeLabel("Best Hotels Near Magic Kingdom") === "the Hotels Near Magic Kingdom guide", "a best guide title becomes its topic, without best");
ok(guideChromeLabel("10 Best Things to Do in Orlando") === "the Things to Do in Orlando guide", "a best list title becomes its topic, without the count or best");
ok(guideChromeLabel("12 Things to Do in Orlando That Aren't Theme Parks") === "12 Things to Do in Orlando That Aren't Theme Parks", "a neutral guide title stays");
ok(guideChromeLabel("Open right now", "open-now-orlando") === "the Open Now Orlando guide", "right now is not a layout label; a one-word leftover yields to the slug");
ok(guideChromeLabel("", "") === "the Wayfind guide" && guideChromeLabel("Best", "best") === "the Wayfind guide", "nothing usable: a neutral named label, never a bare 'the guide'");
ok(guideChromeLabel("The Best") === "the Wayfind guide" && guideChromeLabel("Best of the Best") === "the Wayfind guide", "a title of only small words after cleanup is not a topic (no 'the The guide')");
{
  const columbia = [
    ["The Best Cuban Sandwich in Tampa: Where the Original Still Lives", "best-cuban-sandwich-tampa", "the Cuban Sandwich in Tampa guide"],
    ["Ybor City: Cigars, Roosters, and the Best Afternoon in Tampa", "ybor-city-tampa-guide", "the Ybor City guide"],
    ["Best Restaurants in Tampa: 10 Places Worth the Drive", "tampa-restaurants", "the Restaurants in Tampa guide"],
    ["22 Best Things to Do in Tampa, Florida (2026 Local Guide)", "things-to-do-in-tampa-florida", "the Things to Do in Tampa, Florida guide"],
  ];
  const labels = columbia.map(([t, s]) => guideChromeLabel(t, s));
  columbia.forEach(([t, , want], i) => ok(labels[i] === want, `Columbia guide link "${t}" reads "${want}" (got "${labels[i]}")`));
  ok(new Set(labels).size === labels.length, "the four Columbia Restaurant guide links have four distinct labels");
  ok(labels.every((l) => l !== "the guide" && !/\bbest\b/i.test(l) && !/[—–]/.test(l)), "no label is bare 'the guide', says best or carries a dash");
}
ok(page.includes("guideChromeLabel(p.guide.title, p.guide.slug)") && page.includes("guideChromeLabel(g.title, g.slug)"), "both place-page guide links pass the slug for a descriptive label");

const hours = displayHourLines([
  "Monday: 9:00 AM – 5:00 PM",
  "Monday: 9:00 AM – 5:00 PM",
  "Tuesday: Closed",
  "   ",
]);
ok(hours.length === 2 && hours[0] === "Monday: 9:00 AM to 5:00 PM" && hours[1] === "Tuesday: Closed", "hours print once, with to instead of a dash: " + JSON.stringify(hours));
ok(displayHourLines(null).length === 0 && displayHourLines([]).length === 0, "missing hours print nothing");

ok(safeWebsite("https://bcairboats.com/orlando") === "https://bcairboats.com/orlando", "a real website is kept");
ok(safeWebsite("javascript:alert(1)") === null && safeWebsite("") === null, "a non web value is not a website");
ok(phoneHref("(407) 344-9550") === "tel:4073449550", "a stored phone becomes a tel link");
ok(phoneHref("") === "", "a missing phone makes no link");

const future = {
  validFromDate: "2027-03-01",
  validThroughDate: "2027-10-31",
  timezone: "America/New_York",
  weekdayDescriptions: ["Monday: 10:00 AM – 6:00 PM"],
  periods: [{ open: { day: 1, hour: 10, minute: 0 }, close: { day: 1, hour: 18, minute: 0 } }],
  source: "wayfind_editorial_hours",
  verifiedAt: "2026-11-01T00:00:00.000Z",
};
const closed = evaluateOwnedHoursStatus(future, Date.parse("2026-11-30T15:00:00Z"));
const notice = seasonalClosureNotice(future, closed);
ok(closed.semanticState === "outside_seasonal_window", "a dated window before its start is a seasonal closure");
ok(notice === "Closed for the season. The hours on this page apply from March 1, 2027 to October 31, 2027.", "the notice uses only the record's dates: " + notice);
ok(seasonalClosureNotice({ weekdayDescriptions: ["Monday: 9:00 AM to 5:00 PM"] }, { semanticState: "open" }) === null, "ordinary hours do not invent a seasonal notice");
ok(seasonalClosureNotice({}, { semanticState: "outside_seasonal_window" }) === null, "a seasonal state with no dates prints nothing");

const idx = buildGuidePlaceIndex({
  "orlando-market": {
    title: "Best Hotels Near Magic Kingdom",
    region: "Orlando",
    picks: [
      { name: "Boggy Creek Airboat Adventures", placeId: "ChIJlayoutboggy", blurb: "A long enough blurb about the airboat ride across the marsh, with no street and no city of its own on this pick at all." },
      { name: "Disney's Grand Floridian", placeId: "ChIJlayoutfl", city: "Lake Buena Vista", address: "4401 Floridian Way, Lake Buena Vista, FL 32830", blurb: "A long enough blurb about the resort monorail and the walk to the park gate for this layout test." },
    ],
  },
});
const boggy = idx.get("ChIJlayoutboggy");
ok(boggy.city == null, "a guide region is not the venue city");
ok(placeCity({ guideCity: boggy.city, name: boggy.name }) === null, "no stored city stays unnamed rather than Orlando");
const floridian = idx.get("ChIJlayoutfl");
const merged = mergePlacePage("ChIJlayoutfl", { skel: null, details: null, atlas: null, guide: floridian });
ok(merged.address === "4401 Floridian Way, Lake Buena Vista, FL 32830", "the pick's own street reaches the page");
ok(placeCity(merged) === "Lake Buena Vista", "the street's city wins over the guide market: " + placeCity(merged));
ok(merged.guide && /^the .+ guide$/.test(guideChromeLabel(merged.guide.title, merged.guide.slug)) && !/\bbest\b/i.test(guideChromeLabel(merged.guide.title, merged.guide.slug)), "the best guide title becomes a descriptive label without best: " + guideChromeLabel(merged.guide.title, merged.guide.slug));

const fromSignals = mergePlacePage("ChIJlayoutsignals", {
  skel: {
    place_id: "ChIJlayoutsignals",
    name: "Signal Venue",
    lat: 28.3,
    lng: -81.4,
    signals: {
      official_address: "2001 E Southport Rd, Kissimmee, FL 34746",
      phone: "(407) 344-9550",
      website: "https://example.com/airboats",
      regularOpeningHours: { weekdayDescriptions: ["Monday: 9:00 AM – 5:00 PM", "Monday: 9:00 AM – 5:00 PM"] },
    },
  },
  details: null,
  atlas: null,
  guide: null,
});
ok(fromSignals.address.includes("Kissimmee"), "inventory official_address reaches the page when Google and Atlas have none");
ok(fromSignals.phone === "(407) 344-9550" && fromSignals.website === "https://example.com/airboats", "phone and website on the record reach the page");
ok(fromSignals.hours.length === 2 && fromSignals.hours[0].includes("9:00 AM"), "weekday hours on the record reach the page");
ok(placeCity(fromSignals) === "Kissimmee", "the address city is Kissimmee, not the nearest market");
ok(!fromSignals.seasonalClosure, "no seasonal window means no seasonal notice");

const empty = mergePlacePage("ChIJlayoutempty", {
  skel: { place_id: "ChIJlayoutempty", name: "Bare Venue", lat: 28.3, lng: -81.4, signals: {} },
  details: null, atlas: null, guide: null,
});
ok(empty.address == null && empty.hours.length === 0 && empty.phone == null && empty.website == null, "a record with none of these fields does not grow placeholders");

ok(isRepresentativePlacePhotoUrl("/place-photos/representative/food.webp") === true, "a representative illustration is still recognized");
const card = readFileSync(new URL("../app/components/CardPhoto.js", import.meta.url), "utf8");
ok(card.includes("isRepresentativePlacePhotoUrl"), "place card photos refuse a representative illustration");
const header = readFileSync(new URL("../app/components/PlaceDetailPhotoHeader.js", import.meta.url), "utf8");
ok(header.includes("photo.credit") && header.includes("PhotoCredit"), "a gallery photo prints its own credit");

console.log(`test-place-page-layout: OK — ${pass} assertions (record fields only, no best, no dash, no empty section)`);
