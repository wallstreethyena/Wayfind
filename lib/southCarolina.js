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
    // Meeting points and product codes checked on Viator, 2026-12-13.
    tours: [
      ["Historic Charleston walking tour", "https://www.viator.com/tours/Charleston/Charleston-City-Walking-Tour/d4384-64269P2"],
      ["Self-guided GPS walk through the Battery and Rainbow Row", "https://www.viator.com/tours/Charleston/Historic-Downtown-Battery-Rainbow-Row-Smartphone-GPS-Walk-Tour/d4384-222222P93"],
      ["Charleston Harbor history cruise aboard the Carolina Belle", "https://www.viator.com/tours/Charleston/Charleston-Harbor-Cruise/d4384-41498P1"],
      ["Downtown Charleston food walk with tastings", "https://www.viator.com/tours/Charleston/Downtown-Charleston-Food-Tour/d4384-17255P1"],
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
    // Meeting points and product codes checked on Viator, 2026-12-13.
    tours: [
      ["Daytime dolphin cruise from Murrells Inlet", "https://www.viator.com/tours/Myrtle-Beach/Myrtle-Beach-Dolphin-Cruise-Murrells-Inlet/d5217-416589P2"],
      ["Sunset dolphin cruise from Murrells Inlet", "https://www.viator.com/tours/Myrtle-Beach/Myrtle-Beach-Sunset-Dolphin-Cruise-Murrells-Inlet/d5217-416589P3"],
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
    // Meeting points and product codes checked on Viator, 2026-12-13.
    tours: [
      ["Capital City Heritage Walk", "https://www.viator.com/tours/South-Carolina/Columbia-Historic-Guided-Walking-Tour/d294-5489042P1"],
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
    // Meeting points and product codes checked on Viator, 2026-12-13.
    tours: [
      ["Morning electric bike tour", "https://www.viator.com/tours/Greenville/Good-Morning-Greenville-Pedego-Electric-Bike-Tour/d24778-299402P3"],
      ["Guided electric bike ride with brunch", "https://www.viator.com/tours/Greenville/Bike-and-Brunch-Guided-Group-E-Bike-Ride/d24778-299402P2"],
      ["Downtown ghost walk and paranormal investigation", "https://www.viator.com/tours/Greenville/Greenville-Ghost-Tours-Downtown-Paranormal-Walking-Tour/d24778-368460P1"],
    ],
  },
  {
    id: "myrtle-beach", city: "Myrtle Beach",
    stops: [],
    // Meeting points and product codes checked on Viator, 2026-12-13.
    tours: [
      ["Polynesian Fire dinner show", "https://www.viator.com/tours/Myrtle-Beach/Polynesian-Fire-Luau-and-Dinner-Show-in-Myrtle-Beach/d5217-37177P1"],
    ],
  },
  {
    id: "hilton-head", city: "Hilton Head Island",
    stops: [],
    // Meeting points and product codes checked on Viator, 2026-12-13.
    tours: [
      ["Guided dolphin and wildlife cruise", "https://www.viator.com/tours/Hilton-Head-Island/Hilton-Head-Island-Dolphin-Tour/d31480-49854P2"],
      ["Dolphin tour with a disappearing island stop", "https://www.viator.com/tours/Hilton-Head-Island/Vanishing-Island-Dolphin-Tour/d31480-49854P13"],
    ],
  },
];

export function southCarolinaRegions(today) {
  return regions.map(({ id, city, stops, tours }) => ({
    id, city,
    stops: stops.filter(stop => !stop.end || (stop.start <= today && today <= stop.end)),
    tours: tours.filter(([, url]) => PRODUCT_CODE_RE.test(url) && !isDeniedViatorSku(url))
      .map(([name, url]) => ({
        name,
        href: viatorProductGoUrl(url, city, "tour", "guide", SC_PATH),
      })).filter(tour => tour.href),
    search: experienceGoUrl(city + ", South Carolina", city, "tour", null, {
      surface: "guide", page: SC_PATH, contentId: id,
    }),
  }));
}
