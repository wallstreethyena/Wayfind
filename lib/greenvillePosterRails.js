// Greenville poster rails. Same rail ids, titles, and decks as the Florida
// posters (locked by scripts/test-greenville-poster-rails.mjs). Picks are
// editorial reading order, not a Wayfind Score, and a spot is never for sale.
// A hook is one sourced distinction plus one physical why sit. Leave both
// empty when either beat cannot be sourced. photo stays null until a
// place-photos vault file exists. Glyphs and illustrations are not photos.

// Off until every pick has a vault photo. Turning this on earlier hides the
// poster lists, because cards without a vault photo are not shown. Greenville
// is still not the default location: it appears only when the visitor is
// within 30 miles or chooses Greenville, SC.
export const GREENVILLE_POSTER_RAILS_ON = false;

export const GREENVILLE_RAIL_COPY = Object.freeze({
  christmas: Object.freeze([
    Object.freeze({ id: "lights", title: "Lights & Glowing Gardens", deck: "Glowing gardens, light trails and drive thru displays." }),
    Object.freeze({ id: "towns-markets", title: "Towns, Markets & Festive Walks", deck: "Tree lightings, holiday markets and downtown strolls." }),
    Object.freeze({ id: "theme-parks", title: "Theme Parks, Snow, Trains & Santa", deck: "Park holidays, snow, Santa and festive train rides." }),
    Object.freeze({ id: "boat-parades", title: "Boat Parades & Coastal Traditions", deck: "Lit boats, surfing Santas and waterfront traditions." }),
    Object.freeze({ id: "parades", title: "Christmas Parades", deck: "Floats, marching bands and Santa through town." }),
    Object.freeze({ id: "shows-outings", title: "Shows, Historic Homes & Holiday Outings", deck: "Holiday shows, decorated historic homes and outings." }),
    Object.freeze({ id: "popup-bars", title: "Christmas Bars & Themed Dining", deck: "Decorated bars and themed restaurants for festive nights." }),
    Object.freeze({ id: "seasonal-food", title: "Christmas Treats & Seasonal Drinks", deck: "Christmas menus, festive treats and seasonal sips." }),
    Object.freeze({ id: "parties", title: "Christmas Parties", deck: "Santa brunches, bar crawls and holiday parties." }),
  ]),
  today: Object.freeze([
    Object.freeze({ id: "activities", title: "Top Activities", deck: "The strongest things to do nearby." }),
    Object.freeze({ id: "instagram", title: "Instagram Places", deck: "Creator-visited places with the original post." }),
    Object.freeze({ id: "springs", title: "Florida Springs", deck: "Clear-water escapes worth the whole day." }),
    Object.freeze({ id: "beaches", title: "Best Beach Today", deck: "Today's water quality leads the ranking." }),
    Object.freeze({ id: "food", title: "Best of the Best Food", deck: "Our highest-rated places to eat nearby." }),
    Object.freeze({ id: "water", title: "Water Activities", deck: "Florida adventures made for the water." }),
    Object.freeze({ id: "parks", title: "Theme Parks, Water Parks & Zoos", deck: "Big attractions that carry the whole day." }),
    Object.freeze({ id: "nature", title: "Go Explore Nature", deck: "Wild Florida places worth stepping into." }),
    Object.freeze({ id: "golf", title: "Golf", deck: "The strongest real courses and clubs." }),
    Object.freeze({ id: "pickleball", title: "Pickleball", deck: "The best courts and clubs nearby." }),
  ]),
  eat: Object.freeze([
    Object.freeze({ id: "american-contemporary", title: "American & Contemporary", deck: "Modern American cooking worth the table." }),
    Object.freeze({ id: "mexican-latin", title: "Mexican & Latin American", deck: "Bold Latin flavors across distinct traditions." }),
    Object.freeze({ id: "italian-pizza", title: "Italian & Pizza", deck: "From handmade pasta to standout pizza." }),
    Object.freeze({ id: "seafood-coastal", title: "Seafood & Coastal Florida", deck: "Florida seafood worth ordering by the coast." }),
    Object.freeze({ id: "cuban", title: "Cuban", deck: "Island flavor with unmistakable Havana roots." }),
    Object.freeze({ id: "caribbean", title: "Caribbean", deck: "Island kitchens serving bold regional flavor." }),
    Object.freeze({ id: "japanese", title: "Japanese", deck: "Precision-made sushi, ramen, and more." }),
    Object.freeze({ id: "pan-asian", title: "Chinese & Pan-Asian", deck: "Asia's best local flavors, thoughtfully ranked." }),
  ]),
  family: Object.freeze([
    Object.freeze({ id: "beach", title: "Beach Days", line: "Sand, shore and a day on Florida's coast." }),
    Object.freeze({ id: "attractions", title: "Theme Parks & Attractions", line: "Theme parks, rides and destination attractions." }),
    Object.freeze({ id: "water", title: "Water Fun", line: "Water parks, splash pads and places built for swimming." }),
    Object.freeze({ id: "animals", title: "Animals & Aquariums", line: "Aquariums, zoos and wildlife attractions." }),
    Object.freeze({ id: "outdoors", title: "Outdoors & Wildlife", line: "Parks, gardens, trails and nature preserves." }),
    Object.freeze({ id: "indoor", title: "Museums, Indoor Play & Discovery", line: "Museums, indoor play, science, aviation and space discoveries." }),
    Object.freeze({ id: "active", title: "Sports, Games & Active Fun", line: "Bowling, mini golf, skating and hands-on activity venues." }),
    Object.freeze({ id: "culture", title: "Events, Culture & History", line: "Performances, cultural sites, history and family events." }),
    Object.freeze({ id: "food", title: "Family Food & Entertainment", line: "Food halls, markets, desserts and dining built into the outing." }),
  ]),
  tonight: Object.freeze([
    Object.freeze({ id: "clubs", title: "Clubs & Dancing", deck: "Real dance floors with serious energy." }),
    Object.freeze({ id: "cocktails", title: "Bars, Cocktails & Rooftops", deck: "Elevated drinks in atmosphere-first rooms." }),
    Object.freeze({ id: "live-music", title: "Live Music & Concerts", deck: "Where the music drives the night." }),
    Object.freeze({ id: "date-dining", title: "Date-Night Dining", deck: "Tables with chemistry built into the room." }),
    Object.freeze({ id: "shows", title: "Shows, Comedy & Performing Arts", deck: "Live performances worth leaving home for." }),
    Object.freeze({ id: "districts", title: "Entertainment Districts After Dark", deck: "Walkable neighborhoods built for a full night." }),
    Object.freeze({ id: "waterfront", title: "Waterfront, Sunset & Night Cruises", deck: "Make the water part of tonight." }),
    Object.freeze({ id: "night-tours", title: "Night Tours & Something Different", deck: "Unexpected nighttime adventures with a guide." }),
    Object.freeze({ id: "social-play", title: "Social-Play Activities", deck: "Playful plans made better together." }),
  ]),
  datenight: Object.freeze([
    Object.freeze({ id: "dinner", title: "Dinner", deck: "Conversation-worthy rooms for an unhurried evening." }),
    Object.freeze({ id: "dessert", title: "Dessert", deck: "The sweet stop that completes the night." }),
    Object.freeze({ id: "speakeasies", title: "Speakeasies", deck: "Hidden doors, low light, excellent drinks." }),
    Object.freeze({ id: "livemusic", title: "Live Music", deck: "Bands that carry the night." }),
    Object.freeze({ id: "clubs", title: "Clubs", deck: "High-energy rooms made for dancing." }),
    Object.freeze({ id: "together", title: "Things To Do Together", deck: "Hands-on plans made for two." }),
    Object.freeze({ id: "beach", title: "Beach", deck: "Good weather puts sand on tonight's menu." }),
    Object.freeze({ id: "museums", title: "Museum", deck: "Beautiful indoor stops for unpredictable weather." }),
    Object.freeze({ id: "shopping", title: "Shopping", deck: "A stylish browse before or after dinner." }),
  ]),
  breakfast: Object.freeze([
    Object.freeze({ id: "breakfast-restaurants", title: "Best Breakfast", deck: "The strongest spots for a real breakfast." }),
    Object.freeze({ id: "breakfast-cafes", title: "Best Cafés", deck: "Great coffee, pastries, and easy mornings." }),
  ]),
});


const FACE = ["name", "town", "address", "schedule", "price", "note", "distinction", "whySit"];

export const GREENVILLE_POSTER_PICKS = Object.freeze([
  {
    id: "christmas-market",
    name: "Greenville Christmas Market",
    town: "Greenville",
    address: "44 E Camperdown Way, Greenville, SC 29601",
    end: "2026-12-27",
    schedule: "Select days through Dec. 27. Closed Christmas Day.",
    price: "Free entry",
    href: "https://www.greenvillechristmasmarket.com/",
    sources: ["https://www.greenvillechristmasmarket.com/"],
    distinction: "A European style market blended with Southern vendors",
    whySit: "rooms inside the lodge beside the Reedy River",
    rails: { christmas: "towns-markets" },
    photo: null,
  },
  {
    id: "zoo-lights",
    name: "Holidays at the Zoo",
    town: "Greenville",
    address: "150 Cleveland Park Drive, Greenville, SC 29601",
    end: "2027-01-03",
    schedule: "Dec. 17 to 23, Dec. 26 to 30, and Jan. 2 to 3. Entry 4 to 8 p.m.",
    price: "$12 for members. $15 for everyone else. Ages 2 and under are free.",
    href: "https://www.greenvillezoo.com/holidays-at-the-zoo",
    sources: ["https://www.greenvillezoo.com/holidays-at-the-zoo"],
    distinction: "The zoo's sixth year of holiday lights",
    whySit: "a walk on the paths after dark",
    rails: { christmas: "lights" },
    photo: null,
  },
  {
    id: "upstate-lights",
    name: "Upstate Holiday Light Show",
    town: "Easley",
    address: "148 Crumpton Lane, Easley, SC 29640",
    end: "2026-12-31",
    schedule: "Through Dec. 31. Opens at 6 p.m. Closing time changes by the day.",
    price: "$35 for a car, minivan, truck, or SUV.",
    href: "https://www.districtparksc.com/upstate-holiday-light-show",
    sources: ["https://www.districtparksc.com/upstate-holiday-light-show"],
    distinction: "32 million dancing Christmas lights",
    whySit: "a drive through the track at District Park",
    rails: { christmas: "lights" },
    photo: null,
  },
  {
    id: "festival-of-trees",
    name: "Festival of Trees",
    town: "Greenville",
    address: "220 N Main St, Greenville, SC 29601",
    end: "2026-12-26",
    schedule: "Through Dec. 26, from 8 a.m. to 10 p.m.",
    price: "Free entry",
    note: "Also on view at the Courtyard by Marriott, 50 W Broad St.",
    href: "https://givebsmh.org/event/festival-of-trees-greenville-sc/",
    sources: [
      "https://givebsmh.org/event/festival-of-trees-greenville-sc/",
      "https://upcountrysc.com/holiday-light-shows-in-the-upcountry/",
    ],
    distinction: "Nearly 100 themed trees, free since 1986",
    whySit: "a stroll through both hotel lobbies",
    rails: { christmas: "shows-outings" },
    photo: null,
  },
  {
    id: "nutcracker",
    name: "International Ballet's The Nutcracker",
    town: "Greenville",
    address: "300 S Main St, Greenville, SC 29601",
    end: "2026-12-20",
    schedule: "Dec. 19 at 2 p.m. and 7 p.m. Dec. 20 at 2 p.m.",
    price: "From $30.80",
    href: "https://www.peacecenter.org/events/detail/27-the-nutcracker",
    sources: ["https://www.peacecenter.org/events/detail/27-the-nutcracker"],
    distinction: "Tchaikovsky played live by the Greenville Symphony Orchestra",
    whySit: "seats in the Peace Concert Hall",
    rails: { christmas: "shows-outings", tonight: "shows" },
    photo: null,
  },
  {
    id: "ice-on-main",
    name: "United Community Ice on Main",
    town: "Greenville",
    address: "206 S Main St, Greenville, SC 29601",
    end: "2027-01-18",
    schedule: "Through Jan. 18. Closed Christmas Day.",
    price: "Each ticket is one hour. The city page lists that day's price.",
    note: "Outdoor rink on the Village Green. Holiday session prices are on the city page.",
    href: "https://www.greenvillesc.gov/united-community-ice-on-main",
    sources: [
      "https://www.greenvillesc.gov/united-community-ice-on-main",
      "https://www.greenvillesc.gov/location",
    ],
    distinction: "The city's outdoor skating rink",
    whySit: "the Village Green in front of the Courtyard on South Main",
    rails: { christmas: "shows-outings" },
    photo: null,
  },
  {
    id: "trailblazer-market",
    name: "Trailblazer Christmas Market",
    town: "Travelers Rest",
    address: "235 Trailblazer Drive, Travelers Rest, SC 29690",
    end: "2026-12-19",
    schedule: "Dec. 19 from 11 a.m. to 3 p.m.",
    price: "Free entry",
    note: "One afternoon market at Trailblazer Park.",
    href: "https://www.visittravelersrest.com/events-calendar/trailblazer-christmas-market",
    sources: ["https://www.visittravelersrest.com/events-calendar/trailblazer-christmas-market"],
    rails: { christmas: "towns-markets" },
    photo: null,
  },
  {
    id: "jingle-bell",
    name: "Jingle Bell Express",
    town: "Simpsonville",
    address: "861 SE Main St, Simpsonville, SC 29681",
    end: "2026-12-22",
    schedule: "Dec. 18 from 5 to 9 p.m. Dec. 19 to 22 from 1 to 9 p.m. Santa from 6 to 9 p.m.",
    note: "Closed Dec. 13 because of the weather. Rides resume Dec. 18.",
    href: "https://www.simpsonville.com/parks-and-recreation/heritage-park-railway/",
    sources: ["https://www.simpsonville.com/parks-and-recreation/heritage-park-railway/"],
    distinction: "A holiday ride on the park's miniature steam train",
    whySit: "the tracks inside Heritage Park",
    rails: { christmas: "theme-parks" },
    photo: null,
  },
  {
    id: "falls",
    name: "Falls Park on the Reedy",
    town: "Greenville",
    address: "601 S Main St, Greenville, SC 29601",
    href: "https://www.scpictureproject.org/greenville-county/liberty-bridge.html",
    sources: ["https://www.scpictureproject.org/greenville-county/liberty-bridge.html"],
    distinction: "The Liberty Bridge is a curved pedestrian span of 355 feet",
    whySit: "a view down onto the Reedy River falls",
    rails: { today: "activities", family: "outdoors" },
    photo: null,
  },
  {
    id: "greer-city-park",
    name: "Greer City Park",
    town: "Greer",
    address: "301 E Poinsett St, Greer, SC 29651",
    note: "Open 7 a.m. to 11 p.m. daily.",
    href: "https://www.cityofgreer.org/page/parks-trails-facilities",
    sources: ["https://www.cityofgreer.org/page/parks-trails-facilities"],
    distinction: "A 12 acre park in downtown Greer",
    whySit: "a gazebo that overlooks the pond",
    rails: { today: "activities", family: "outdoors" },
    photo: null,
  },
  {
    id: "zoo",
    name: "Greenville Zoo",
    town: "Greenville",
    address: "150 Cleveland Park Drive, Greenville, SC 29601",
    note: "City zoo. Holiday light nights are a separate ticket.",
    href: "https://www.greenvillezoo.com/",
    sources: ["https://www.greenvillezoo.com/", "https://www.greenvillezoo.com/holidays-at-the-zoo"],
    rails: { today: "parks", family: "animals" },
    photo: null,
  },
  {
    id: "greer-golf",
    name: "Greer Golf",
    town: "Greer",
    address: "2299 Gap Creek Rd, Greer, SC 29651",
    href: "https://www.cityofgreer.org/page/parks-trails-facilities",
    sources: ["https://www.cityofgreer.org/page/parks-trails-facilities"],
    distinction: "An 18 hole public course run by the city",
    whySit: "rolling hills beside the South Tyger River",
    rails: { today: "golf" },
    photo: null,
  },
  {
    id: "tryon-pickleball",
    name: "Tryon Park pickleball courts",
    town: "Greer",
    address: "226 Oakland Avenue, Greer, SC 29650",
    note: "Open from dawn until 10 p.m. when lessons and leagues are not using a court.",
    href: "https://www.cityofgreer.org/page/parks-trails-facilities",
    sources: ["https://www.cityofgreer.org/page/parks-trails-facilities"],
    distinction: "Ten pickleball courts",
    whySit: "the tennis courts beside them at Tryon Park",
    rails: { today: "pickleball" },
    photo: null,
  },
  {
    id: "kids-planet",
    name: "Benson Automotive Kids Planet",
    town: "Greer",
    address: "3605 Brushy Creek Road, Greer, SC 29651",
    note: "Open 7 a.m. to dusk. Closed Wednesday morning for maintenance.",
    href: "https://www.cityofgreer.org/page/parks-trails-facilities",
    sources: ["https://www.cityofgreer.org/page/parks-trails-facilities"],
    distinction: "Zip lines and hillside slides",
    whySit: "fenced play zones at Century Park",
    rails: { family: "active" },
    photo: null,
  },
  {
    id: "heritage-park",
    name: "Heritage Park",
    town: "Simpsonville",
    address: "861 SE Main St, Simpsonville, SC 29681",
    href: "https://www.simpsonville.com/parks-and-recreation/parks-and-facilities/",
    sources: ["https://www.simpsonville.com/parks-and-recreation/parks-and-facilities/"],
    distinction: "A working miniature steam train",
    whySit: "playgrounds and paved trails in the park",
    rails: { family: "outdoors" },
    photo: null,
  },
  {
    id: "childrens-museum",
    name: "The Children's Museum of the Upstate",
    town: "Greenville",
    address: "300 College St, Greenville, SC 29601",
    href: "https://tcmupstate.org/greenville",
    sources: ["https://tcmupstate.org/greenville"],
    distinction: "Eighty thousand square feet dedicated to play based learning",
    whySit: "three floors of hands on exhibits",
    rails: { family: "indoor" },
    photo: null,
  },
  {
    id: "mauldin-cultural",
    name: "Mauldin Cultural Center",
    town: "Mauldin",
    address: "101 East Butler Road, Mauldin, SC 29662",
    note: "City cultural center. Office hours are Monday through Friday, 8:30 a.m. to 5 p.m.",
    href: "https://mauldinculturalcenter.org/about-us/contact/",
    sources: ["https://mauldinculturalcenter.org/about-us/contact/"],
    rails: { family: "culture" },
    photo: null,
  },
  {
    id: "biscuit-head",
    name: "Biscuit Head",
    town: "Greenville",
    address: "823 S Church St, Suite C, Greenville, SC 29601",
    note: "Open daily from 8 a.m. to 2 p.m. for dine in and takeout.",
    href: "https://greenvillelocaltoday.com/brunch/",
    sources: ["https://greenvillelocaltoday.com/brunch/"],
    rails: { breakfast: "breakfast-restaurants" },
    photo: null,
  },
].map((row) => Object.freeze(row)));

export function greenvilleRailHeld(rail) {
  return /\bFlorida\b/.test(`${rail?.title || ""} ${rail?.deck || ""} ${rail?.line || ""}`);
}

export function greenvilleHook(pick) {
  const distinction = String(pick?.distinction || "").trim();
  const whySit = String(pick?.whySit || "").trim();
  if (!distinction || !whySit) return "";
  return `${distinction}, with ${whySit}`;
}

export function greenvilleHasVaultPhoto(pick) {
  const photo = String(pick?.photo || "");
  return photo.includes("/place-photos/") || photo.startsWith("/api/photo/stored/");
}

export function greenvillePickLive(pick, today) {
  if (!pick?.end) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(today || ""))) return false;
  return String(pick.end) >= String(today);
}

export function greenvilleMapLink(pick) {
  const query = `${pick.name}, ${pick.address}`;
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
}

export function greenvillePosterRails(posterId, today) {
  const defs = GREENVILLE_RAIL_COPY[posterId] || [];
  return defs.filter((rail) => !greenvilleRailHeld(rail)).map((rail) => {
    const picks = GREENVILLE_POSTER_PICKS.filter((row) => row.rails[posterId] === rail.id && greenvillePickLive(row, today));
    return { ...rail, picks, visible: picks.filter(greenvilleHasVaultPhoto) };
  });
}

export function greenvilleRailCensus(today) {
  const rows = [];
  for (const [poster, defs] of Object.entries(GREENVILLE_RAIL_COPY)) {
    for (const rail of defs) {
      const picks = GREENVILLE_POSTER_PICKS.filter((row) => row.rails[poster] === rail.id && greenvillePickLive(row, today));
      rows.push({
        poster, id: rail.id, title: rail.title, held: greenvilleRailHeld(rail),
        count: picks.length, visible: picks.filter(greenvilleHasVaultPhoto).length,
        names: picks.map((row) => row.name),
      });
    }
  }
  return rows;
}

export function greenvillePhotoGaps() {
  return GREENVILLE_POSTER_PICKS.filter((row) => !greenvilleHasVaultPhoto(row)).map((row) => row.name);
}

export function greenvilleEmptyHooks() {
  return GREENVILLE_POSTER_PICKS.filter((row) => !greenvilleHook(row)).map((row) => row.name);
}

export const GREENVILLE_FACE_FIELDS = Object.freeze(FACE);
