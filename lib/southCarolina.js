import curatedTours from "../data/southCarolinaTours.json" with { type: "json" };
import { experienceGoUrl, viatorProductGoUrl } from "./affiliates.js";
import { isDeniedViatorSku, PRODUCT_CODE_RE } from "./viatorDenylist.js";

export const SC_PATH = "/south-carolina";

// Region labels are trip bases. Directions use the attraction's own town.
// Organizer links are independent of the optional partner activities below.
const regions = [
  {
    id: "charleston", city: "Charleston",
    stops: [
      {
        name: "Historic Charleston",
        tip: "Start at City Market for sweetgrass baskets, then follow King Street to the local shops. Save the waterfront for the last light of the day.",
        destination: "Charleston City Market, Charleston, SC",
        label: "Plan the walk", url: "https://www.charlestoncvb.com/itineraries/amp/24-hours-in-charleston/",
      },
      {
        name: "Rainbow Row and The Battery",
        tip: "Start at White Point Garden, walk the Battery and follow East Bay Street past the pastel houses to Waterfront Park.",
        destination: "White Point Garden, Charleston, SC",
        label: "See the route", url: "https://www.charlestoncvb.com/itineraries/amp/24-hours-in-charleston/",
      },
      {
        name: "Holiday Festival of Lights",
        tip: "Drive three miles of displays at James Island County Park, then park for a carousel ride or toasted marshmallows. Nightly from 5:30 to 10 PM through Dec. 31, 2026. Standard tickets are per vehicle.",
        destination: "James Island County Park, Charleston, SC",
        label: "Check dates and vehicle prices", url: "https://www.ccprc.com/holiday-festival-of-lights/tickets/",
        start: "2026-11-13", end: "2026-12-31",
      },
    ],
  },
  {
    id: "murrells-inlet", city: "Murrells Inlet",
    stops: [
      {
        name: "Huntington Beach State Park",
        tip: "Stop at the causeway for a look at the freshwater pond on one side and the salt marsh on the other. Winter is a particularly good time to bring binoculars.",
        destination: "Huntington Beach State Park, Murrells Inlet, SC",
        label: "Birding guide", url: "https://southcarolinaparks.com/huntington-beach/birding",
      },
      {
        name: "Nights of a Thousand Candles",
        tip: "Arrive at Brookgreen Gardens before dusk and watch more than 2,700 candles take over the paths. The tree lighting starts at 6 PM. Select nights from 4 to 9 PM through Jan. 3, 2027. No performances Dec. 21 through 28.",
        destination: "Brookgreen Gardens, Murrells Inlet, SC",
        label: "Check event tickets", url: "https://www.brookgreen.org/events/nights-thousand-candles",
        start: "2026-11-27", end: "2027-01-03",
      },
    ],
  },
  {
    id: "columbia", city: "Columbia",
    stops: [
      {
        name: "Congaree National Park",
        tip: "Head to the Harry Hampton Visitor Center in Hopkins for the 2.6 mile boardwalk loop through cypress and tupelo forest. Check trail conditions before the drive.",
        destination: "Harry Hampton Visitor Center, Hopkins, SC",
        label: "Check trail conditions", url: "https://www.nps.gov/cong/planyourvisit/trail-information.htm",
      },
      {
        name: "Wild Lights at Riverbanks Zoo",
        tip: "Walk among more than 60 wildlife lantern displays. The evening event runs on select nights from 5 to 9 PM through Jan. 10, 2027. Check the zoo’s calendar for your night.",
        destination: "Riverbanks Zoo and Garden, Columbia, SC",
        label: "Check Wild Lights dates", url: "https://www.riverbanks.org/events/wild-lights",
        start: "2026-11-20", end: "2027-01-10",
        placeId: "ChIJryFyj1Wj-IgRuAteGx02lFE",
      },
    ],
  },
  {
    id: "greenville", city: "Greenville",
    stops: [
      {
        name: "Falls Park on the Reedy",
        tip: "Take Liberty Bridge for a view straight over the falls. Then head down to the river paths for a second angle before dinner on Main Street.",
        destination: "Falls Park on the Reedy, Greenville, SC",
        label: "Explore the park", url: "https://www.visitgreenvillesc.com/things-to-do/attractions/downtown/falls-park-on-the-reedy/",
        placeId: "ChIJcTkL5TIwWIgRZHZrqV-BIDA",
      },
      {
        name: "United Community Ice on Main",
        tip: "Skate outdoors at Village Green, 206 S Main Street. The rink runs through Jan. 18, 2027 and closes on Christmas Day. Prices and hours vary by session.",
        destination: "206 S Main St, Greenville, SC",
        label: "Check skating sessions", url: "https://www.greenvillesc.gov/united-community-ice-on-main",
        start: "2026-11-18", end: "2027-01-18",
      },
      {
        name: "Caesars Head State Park",
        tip: "Make a separate drive up to Cleveland for the mountain overlook. Parking is first come, first served. Check winter trail advisories before setting out.",
        destination: "Caesars Head State Park Visitor Center, Cleveland, SC",
        label: "Check park advisories", url: "https://southcarolinaparks.com/caesars-head/area-info",
      },
    ],
  },
  {
    id: "myrtle-beach", city: "Myrtle Beach",
    stops: [],
  },
  {
    id: "hilton-head", city: "Hilton Head Island",
    stops: [],
  },
];

export function southCarolinaRegions(today) {
  return regions.map(({ id, city, stops }) => ({
    id, city,
    stops: stops.filter(stop => !stop.end || (stop.start <= today && today <= stop.end)),
    tours: (curatedTours[city] || [])
      .filter(({ url, code, meetingCity }) => meetingCity === city + ", SC"
        && PRODUCT_CODE_RE.exec(url)?.[2] === code && !isDeniedViatorSku(code))
      .map(({ name, url }) => ({
        name,
        href: viatorProductGoUrl(url, city, "tour", "guide", SC_PATH),
      })).filter(tour => tour.href),
    search: experienceGoUrl(city + ", South Carolina", city, "tour", null, {
      surface: "guide", page: SC_PATH, contentId: id,
    }),
  }));
}
