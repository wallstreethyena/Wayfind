// Curated trip cross links: the next page a Florida visitor would actually open
// from this one (same area, same trip, same season). Editorial and merit only:
// nothing here is paid placement, and nothing changes a ranking.
//
// Every target was verified live (HTTP 200, real page) on 2026-12-09 by
// scripts/audit-site-structure.mjs. Place and guide/compare targets are also
// locked in-repo by scripts/check-trip-cross-links.mjs; /florida-events targets
// live in the database, so the guard can only check their shape (it says so).
//
// Copy rules (guard enforced): no "best", no dash characters, no "real time" or
// "right now" claims in an anchor or reason.

const BUSCH = "/places/busch-gardens-and-the-new-lions-and-hyena-ridge";
const ADVENTURE = "/places/adventure-island";
const SEAWORLD = "/places/seaworld-orlando";

export const TRIP_CROSS_LINKS = {
  [BUSCH]: [
    { to: ADVENTURE, anchor: "Adventure Island water park next door", reason: "Same parking area in Tampa, so it pairs with Busch Gardens on one trip." },
    { to: "/compare/busch-gardens-vs-seaworld", anchor: "Busch Gardens or SeaWorld for your park day", reason: "The other big animal theme park choice on a Tampa and Orlando trip." },
    { to: "/florida-events/busch-gardens-christmas-town-2026", anchor: "Christmas Town at Busch Gardens", reason: "The park's holiday nights, for a December visit." },
  ],
  [ADVENTURE]: [
    { to: BUSCH, anchor: "Busch Gardens Tampa Bay across the street", reason: "Same area, same trip: the theme park next to the water park." },
  ],
  [SEAWORLD]: [
    { to: "/compare/busch-gardens-vs-seaworld", anchor: "SeaWorld or Busch Gardens compared", reason: "The day trip alternative an hour west in Tampa." },
    { to: "/guides/seaworld-orlando-christmas-celebration-2026", anchor: "SeaWorld Christmas Celebration guide", reason: "What the park's holiday nights add in December." },
  ],
  "/compare/busch-gardens-vs-seaworld": [
    { to: BUSCH, anchor: "Busch Gardens Tampa Bay place card", reason: "Hours, location and details for the Tampa park." },
    { to: SEAWORLD, anchor: "SeaWorld Orlando place card", reason: "Hours, location and details for the Orlando park." },
    { to: ADVENTURE, anchor: "Adventure Island water park in Tampa", reason: "The water park next to Busch Gardens for a second day." },
  ],
  "/compare/busch-gardens-vs-seaworld-christmas": [
    { to: "/florida-events/busch-gardens-christmas-town-2026", anchor: "Christmas Town at Busch Gardens", reason: "Dates and details for the Tampa holiday event." },
    { to: "/florida-events/seaworld-orlando-christmas-celebration-2026", anchor: "SeaWorld Christmas Celebration dates", reason: "Dates and details for the Orlando holiday event." },
    { to: "/florida-events/christmas-lane-plant-city-2026", anchor: "Christmas Lane in Plant City", reason: "A drive through light show between Tampa and Orlando." },
  ],
  "/guides/seaworld-orlando-christmas-celebration-2026": [
    { to: SEAWORLD, anchor: "SeaWorld Orlando place card", reason: "Hours, location and details for the park itself." },
    { to: "/florida-events/christmas-lane-plant-city-2026", anchor: "Christmas Lane in Plant City", reason: "Holiday lights on the I 4 drive between Orlando and Tampa Bay." },
    { to: "/compare/busch-gardens-vs-seaworld-christmas", anchor: "SeaWorld or Busch Gardens at Christmas", reason: "Helps pick one holiday park night." },
  ],
  "/guides/plant-city-christmas-2026": [
    { to: "/florida-events/christmas-lane-plant-city-2026", anchor: "Christmas Lane dates and details", reason: "The headline light show in Plant City." },
    { to: "/florida-events/busch-gardens-christmas-town-2026", anchor: "Christmas Town at Busch Gardens", reason: "Tampa's theme park holiday night, about 30 minutes west." },
    { to: "/guides/seaworld-orlando-christmas-celebration-2026", anchor: "SeaWorld Christmas Celebration in Orlando", reason: "The Orlando holiday park night, about an hour east." },
  ],
  "/guides/florida-theme-park-christmas-2026": [
    { to: "/compare/busch-gardens-vs-seaworld-christmas", anchor: "Busch Gardens or SeaWorld at Christmas", reason: "Side by side for the two animal park holiday events." },
    { to: "/guides/plant-city-christmas-2026", anchor: "Plant City Christmas for a quieter night", reason: "Small town lights between the Tampa and Orlando parks." },
  ],
  "/guides/orlando-in-the-rain": [
    { to: "/guides/tampa-bay-rainy-day", anchor: "Rainy day ideas around Tampa Bay", reason: "Same weather problem for the Tampa half of the trip." },
  ],
  "/guides/tampa-bay-rainy-day": [
    { to: "/guides/orlando-in-the-rain", anchor: "Rainy day ideas in Orlando", reason: "Same weather problem for the Orlando half of the trip." },
  ],
};

export function tripCrossLinksFor(path) {
  const key = String(path || "").replace(/\/$/, "");
  return (TRIP_CROSS_LINKS[key] || []).filter((l) => l.to !== key);
}
