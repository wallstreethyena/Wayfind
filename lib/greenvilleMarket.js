// Stable IDs from Wayfind’s existing Google Places index. Keep editorial data
// separate from expiring provider fields. Never reuse a nearby venue’s ID.
export const GREENVILLE_PLACE_IDS = Object.freeze({
  "biscuit-head": "ChIJl4xB-TEwWIgRz_8v_tciqUE",
  "blues": "ChIJWTRn2cwxWIgROhu-bK-VsBg",
  "falls": "ChIJcTkL5TIwWIgRZHZrqV-BIDA",
  "bohemian": "ChIJA8ewHx8xWIgR4t2s_p4xzdU",
  "art": "ChIJs1hbi88xWIgR3vyuNWPybPs",
  "zoo": "ChIJf6IwACsuWIgRrVM3Vw3vry8",
  "greer-park": "ChIJhcfifpkqWIgRGwYT9J4A6-c",
  "hatcher": "ChIJpbvOMeGdV4gRaSORtK79YD0",
  "haywood": "ChIJXxzrJeUuWIgRlEA-kDJhKko",
  "domestique": "ChIJeTbe6OTOWYgRQqpNf1JYeDQ",
  "jianna": "ChIJnTNs1jIwWIgRcWAhMT-8BR8",
  "methodical": "ChIJMYZ1S9AxWIgR9XUSGuyze1w",
  "paris-mountain": "ChIJo47gRIMyWIgRKWzT-3LDCkY",
  "peace": "ChIJodjBas0xWIgR8spfuGYHqe4",
  "sobys": "ChIJw5QEf80xWIgRyhhDirh9ikU",
  "tandem": "ChIJF7-yuTozWIgRRW_YPDzMV48",
  "children": "ChIJhQmL8c8xWIgRQN9UaF3dLqU",
  "westin": "ChIJr3LTv80xWIgR4ltzjFpV9EE",
  "unity": "ChIJeX60tbUxWIgRO2gnLZIiNyI"
});
export function greenvilleGoogleMaps(pick) {
  const id = GREENVILLE_PLACE_IDS[pick.id];
  if (!id || !pick.address) return null;
  const params = new URLSearchParams({ api: "1", query: pick.name + ", " + pick.address + ", SC", query_place_id: id });
  return "https://www.google.com/maps/search/?" + params;
}

export const GREENVILLE_CATEGORIES = [
  ["christmas", "Christmas nearby", "Markets, lights, skating and seasonal shows."],
  ["breakfast", "Breakfast & brunch", "Biscuits, crêpes and a good first cup."],
  ["food", "Food & coffee", "Southern cooking, oysters, crêpes and coffee."],
  ["nightlife", "Night out", "Jazz, theater and a night downtown."],
  ["attractions", "Things to do", "Riverfront parks, gardens, museums and sports."],
  ["family", "Family", "Hands-on museums, animals and room to run."],
  ["hotels", "Stays", "Downtown hotels near the places on this list."],
  ["shopping", "Shopping", "A mall, a market and downtown shopping."],
  ["events", "Events & planning", "Official calendars, visitor information and getting around."],
];
export const GREENVILLE_PLACES = [
  ["sobys", ["food"], "Soby’s New South Cuisine", "207 S Main St, Greenville", "Southern cooking in downtown Greenville.", "https://sobys.com/reservations/", "Restaurant details"],
  ["jianna", ["food", "nightlife"], "Jianna", "600 S Main St, Suite 2, Greenville", "Modern Italian and oysters overlooking Falls Park.", "https://jiannagreenville.com/eat-with-us/", "Restaurant details"],
  ["methodical", ["food", "breakfast"], "Methodical Coffee", "101 N Main St, Suite D, Greenville", "Locally roasted coffee at One City Plaza.", "https://methodicalcoffee.com/pages/downtown", "Café details"],
  ["tandem", ["food", "breakfast"], "Tandem Crêperie and Coffeehouse", "2 S Main St, Travelers Rest", "Crêpes and coffee in downtown Travelers Rest.", "https://www.tandemcc.com/", "Café details"],
  ["biscuit-head", ["food", "breakfast"], "Biscuit Head", "823 S Church St, Suite C, Greenville", "Breakfast biscuits, eggs and Southern sides.", "https://biscuitheads.com/", "Breakfast menu"],
  ["blues", ["nightlife"], "Blues Boulevard Jazz", "300 River St, Suite 203, Greenville", "Check the club’s calendar for live jazz.", "https://bluesboulevardjazzgreenville.com/", "Jazz calendar"],
  ["peace", ["nightlife", "attractions", "events"], "Peace Center", "300 S Main St, Greenville", "Concerts, theater and performances on the Reedy.", "https://www.peacecenter.org/events", "Show calendar"],
  ["falls", ["attractions", "family"], "Falls Park on the Reedy", "601 S Main St, Greenville", "See the falls from the pedestrian Liberty Bridge.", "https://www.greenvillesc.gov/visitor-information", "Park details"],
  ["unity", ["attractions", "family"], "Unity Park", "320 S Hudson St, Greenville", "Riverfront park with play areas and accessible paths.", "https://www.greenvillesc.gov/getting-here-parking", "Park access"],
  ["art", ["attractions", "family"], "Greenville County Museum of Art", "420 College St, Greenville", "Free admission. Check the museum’s holiday hours before going.", "https://gcma.org/visit/", "Museum details"],
  ["greer-park", ["attractions", "family"], "Greer City Park", "301 E Poinsett St, Greer", "Public park and promenade in downtown Greer.", "https://www.cityofgreer.org/page/parks-trails-facilities", "Park details"],
  ["heritage", ["attractions", "family"], "Heritage Park", "861 SE Main St, Simpsonville", "City park and recreation grounds. Special events have separate schedules.", "https://www.simpsonville.com/parks-and-recreation/parks-and-facilities/", "Park details"],
  ["children", ["attractions", "family"], "The Children’s Museum of the Upstate", "300 College St, Greenville", "Hands-on play indoors in the Heritage Green district.", "https://tcmupstate.org/greenville", "Museum details"],
  ["zoo", ["attractions", "family"], "Greenville Zoo", "150 Cleveland Park Dr, Greenville", "Regular zoo admission and schedules are separate from its holiday nights.", "https://www.greenvillezoo.com/", "Zoo details"],
  ["hatcher", ["attractions"], "Hatcher Garden & Woodland Preserve", "820 John B. White Sr. Blvd., Spartanburg", "Free woodland garden near the eastern side of the Greenville area.", "https://www.hatchergarden.org/", "Garden details"],
  ["fluor", ["attractions", "events"], "Fluor Field", "935 S Main St, Greenville", "Greenville Drive ballpark. Check the team calendar for scheduled games.", "https://www.milb.com/greenville/ballpark", "Ballpark details"],
  ["paris-mountain", ["attractions", "family"], "Paris Mountain State Park", "2401 State Park Rd, Greenville", "Hiking and lake views. Swimming is seasonal, not a winter beach outing.", "https://southcarolinaparks.com/paris-mountain", "State park details"],
  ["swamp-rabbits", ["attractions", "family", "events"], "Greenville Swamp Rabbits hockey", "650 N Academy St, Greenville", "Check the arena calendar for the next home game.", "https://www.bonsecoursarena.com/events/detail/swamp-rabbits-greenville-sc-tickets-2026", "Hockey schedule"],
  ["domestique", ["hotels"], "Hotel Domestique", "10 Road of Vines, Travelers Rest", "Boutique hotel in the foothills north of Greenville.", "https://hoteldomestique.com/contact/", "Hotel details"],
  ["westin", ["hotels"], "The Westin Poinsett", "120 S Main St, Greenville", "Historic downtown hotel. Check the property for rates and availability.", "https://www.marriott.com/en-us/hotels/gspwi-the-westin-poinsett-greenville/overview/", "Hotel details"],
  ["bohemian", ["hotels"], "Grand Bohemian Lodge Greenville", "44 E Camperdown Way, Greenville", "Stay next to Falls Park. Festival entry is separate from hotel reservations.", "https://www.grandbohemiangreenville.com/", "Hotel details"],
  ["haywood", ["shopping"], "Haywood Mall", "700 Haywood Rd, Greenville", "Indoor shopping. Check the center’s current hours.", "https://www.simon.com/mall/haywood-mall/about", "Shopping details"],
  ["city-calendar", ["events", "shopping"], "Greenville’s city event calendar", "", "Official dates for local markets, public events and seasonal programs.", "https://www.greenvillesc.gov/city-permitted-events-listing", "City calendar"],
  ["greenlink", ["events"], "Greenlink downtown trolley", "", "The downtown trolley is free when running. Check routes and hours.", "https://www.greenvillesc.gov/passes-fares", "Transit details"],
].map(([id, categories, name, address, description, href, action]) => ({ id, categories, name, address, description, href, action }));
export const GREENVILLE_CHRISTMAS = [
  ["christmas-market", "Greenville Christmas Market", "44 E Camperdown Way, Greenville", "2026-11-20", "2026-12-27", "Select dates through Dec. 27. Closed Dec. 14 and 25.", "Free entry", "Holiday vendors and music at Grand Bohemian Lodge. Use the organizer’s posted hours.", "https://www.greenvillechristmasmarket.com/", "Market details"],
  ["zoo-lights", "Holidays at the Zoo", "150 Cleveland Park Dr, Greenville", null, "2027-01-03", "Dec. 13, 17–23, 26–30 and Jan. 2–3. Entry 4–8 p.m. ET.", "$12 members · $15 nonmembers · ages 2 and under free", "Walk the light trail until 9 p.m. For Santa photos Dec. 18 to 23, bring a camera and join the line by 7 p.m.", "https://www.greenvillezoo.com/holidays-at-the-zoo", "Zoo tickets & details"],
  ["ice-on-main", "United Community Ice on Main", "206 S Main St, Greenville", "2026-11-18", "2027-01-18", "Through Jan. 18. Closed Christmas Day; holiday hours vary.", "Paid skating", "Book an hour on the ice at Village Green. Even with an online ticket, stop at the ticket shed first.", "https://www.greenvillesc.gov/united-community-ice-on-main", "Skating times & tickets"],
  ["upstate-lights", "Upstate Holiday Light Show", "148 Crumpton Ln, Easley", null, "2026-12-31", "Through Dec. 31. Opens 6 p.m. ET; closing time varies.", "$35 per regular vehicle", "Drive-through lights at District Park. Rides cost extra.", "https://www.districtparksc.com/upstate-holiday-light-show", "Light show details"],
  ["trees", "Festival of Trees", "220 N Main St, Greenville", null, "2026-12-26", "Through Dec. 26. Check display locations before you go.", "Free entry", "Self-guided tree displays at the Hyatt Regency and Courtyard downtown.", "https://givebsmh.org/event/festival-of-trees-greenville-sc/", "Display details"],
  ["big-ice", "Skating on the Big Ice", "650 N Academy St, Greenville", "2026-12-19", "2026-12-30", "Dec. 19–23 and 28–30. Select noon and 3 p.m. sessions.", "$16.88 including skate rental", "Skate indoors at Bon Secours Wellness Arena. No ticket needed to watch.", "https://www.bonsecoursarena.com/events/detail/skating-on-the-big-ice-greenville-sc-tickets-2026", "Big Ice sessions"],
  ["nutcracker", "International Ballet’s The Nutcracker", "300 S Main St, Greenville", "2026-12-19", "2026-12-20", "Dec. 19 at 2 and 7 p.m.; Dec. 20 at 2 p.m. ET.", "From $30.80", "Full-length ballet at the Peace Concert Hall.", "https://www.peacecenter.org/events/detail/27-the-nutcracker", "Nutcracker tickets"],
  ["unicorns", "Yuletide Unicorn Festival", "108 Hidden Pasture Trail, Fountain Inn", "2026-12-19", "2026-12-20", "Dec. 19–20, 11 a.m.–4 p.m. ET. Gate closes at 3:45 p.m.", "$14 ages 3 and up · buy at the gate", "Santa is included. Rides cost extra.", "https://hiddenpasture.com/event/yuletide-unicorn-festival/", "Festival details"],
  ["train", "Jingle Bell Express", "861 SE Main St, Simpsonville", "2026-12-18", "2026-12-22", "Dec. 18, 5–9 p.m.; Dec. 19–22, 1–9 p.m. ET.", "Check holiday fare", "Heritage Park Railway’s holiday train. Santa is listed for 6–9 p.m. on these dates.", "https://www.simpsonville.com/parks-and-recreation/heritage-park-railway/", "Train details"],
  ["hollywild", "Magic of Lights at Hollywild", "2325 Hampton Rd, Wellford", null, "2027-01-02", "Through Jan. 2. Opens 5:30 p.m. ET; closing time varies.", "Tickets per person", "Use the Hampton Road visitor entrance. Check the price for your date.", "https://magicoflights.com/locations/greenville-sc/", "Light show tickets"],
  ["trailblazer", "Trailblazer Christmas Market", "235 Trailblazer Dr, Travelers Rest", "2026-12-19", "2026-12-19", "Dec. 19, 11 a.m.–3 p.m. ET.", "Check market details", "An outdoor market at Trailblazer Park.", "https://www.visittravelersrest.com/events-calendar/trailblazer-christmas-market", "Market details"],
].map(([id, name, address, start, end, schedule, price, description, href, action]) =>
  ({ id, name, address, start, end, schedule, price, description, href, action }));
export function greenvilleDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function greenvilleHolidayPicks(today) {
  return GREENVILLE_CHRISTMAS.filter(({ end }) => end >= today);
}
export function greenvilleDirections(address, state = "SC") {
  return "https://maps.apple.com/?daddr=" + encodeURIComponent(address + ", " + state);
}
