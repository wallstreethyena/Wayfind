// The North Carolina outings are editorial side trips, never local SC inventory.
// The end date controls retirement, not daily availability. All dates are Eastern.
// Sweep 5a (2026-12-29): trips that ended before Dec. 29 and the Charlotte bar
// roundup (ended Dec. 25) were dropped. Instagram Reels stay off this page, since
// a creator video must play inside Wayfind, never as a link out.
const trips = [
  {
    id: "knights", town: "Charlotte", name: "Light the Knights at Truist Field",
    end: "2027-01-03", schedule: "Select dates Nov. 25, 2026 through Jan. 3, 2027.",
    price: "Ballpark lights · Two ticket types",
    description: "Right field trades fly balls for a snow tubing hill with ten lanes. Choose general admission for the lights and market, or the All Activities Pass for tubing and skating.",
    address: "324 S Mint St, Charlotte",
    href: "https://www.milb.com/charlotte-knights/ballpark/christmas", action: "Festival passes",
  },
  {
    id: "biltmore", town: "Asheville", name: "Candlelight Christmas Evenings at Biltmore",
    end: "2027-01-09", schedule: "Select evenings through Jan. 9, 2027.", price: "Date night · Timed house entry",
    description: "For a dressed up evening, follow the live music from room to room at Biltmore House. Choose Candlelight when booking. A daytime visit is a separate experience.",
    address: "1 Lodge Street, Asheville",
    href: "https://www.biltmore.com/things-to-do/events/christmas/candlelight-christmas-evenings/", action: "Evening admission",
  },
  {
    id: "winter-lights", town: "Asheville", name: "Winter Lights at the North Carolina Arboretum",
    end: "2027-01-03", schedule: "Nightly through Jan. 3, 2027", price: "Garden walk · Pay by car",
    description: "One standard car ticket covers the whole crew. Park first, then walk the gardens. Compare value and peak nights before you pick a date.",
    address: "20 Frederick Law Olmsted Way, Asheville",
    href: "https://ncarboretum.org/winter-lights/tickets-to-winter-lights/", action: "Compare dates",
  },
  {
    id: "speedway", town: "Concord", name: "Speedway Christmas",
    end: "2027-01-03", schedule: "6 to 10 p.m. through Jan. 3, 2027. Closed Dec. 24.", price: "Drive through · Vehicle pass",
    description: "Four miles of lights, zero requests to carry the kids. Tune to 101.3 FM. Directions lead to general admission. Express Lane drivers use 5197 Morehead Road instead.",
    address: "5555 Concord Parkway S, Concord",
    href: "https://www.charlottemotorspeedway.com/events/speedway-christmas/faq/", action: "Gates & passes",
  },
  {
    id: "winterfest", town: "Charlotte", name: "WinterFest at Carowinds",
    end: "2027-01-03", schedule: "Select dates through Jan. 3, 2027.", price: "Shows & rides · Park admission",
    description: "Pick a show first, then see which coasters are running. WinterFest comes with admission. Leave room in the budget for cookie decorating or s’mores.",
    address: "14523 Carowinds Blvd, Charlotte",
    href: "https://www.sixflags.com/carowinds/events/winterfest", action: "Park schedule",
  },
  {
    id: "bryson", town: "Bryson City", name: "The Polar Express in Bryson City",
    end: "2027-01-03", schedule: "Select departures through Jan. 3, 2027.", price: "Mountain train · Reserved seats",
    description: "The Great Smoky Mountains Railroad packs cocoa, a story and Santa into a round trip of 75 minutes. Directions take you to parking across from the depot. Check that your ticket says Bryson City.",
    address: "45 Mitchell St, Bryson City",
    href: "https://gsmr.com/the-polar-express/", action: "Bryson City trains",
  },
  {
    id: "tweetsie", town: "Blowing Rock", name: "Tweetsie Christmas",
    end: "2026-12-30", schedule: "Dec. 11 to 13, 18 to 23 and 26 to 30, 2026. Park opens at 5 p.m.",
    price: "Open air train · Park ticket",
    description: "Bundle up for 20 minutes on the train. The time on your ticket is when the train leaves, so come early for the rides.",
    address: "300 Tweetsie Railroad Lane, Blowing Rock",
    href: "https://tweetsie.com/special-events/tweetsie-christmas", action: "Choose a train",
  },
  {
    id: "lanterns", town: "Cary", name: "North Carolina Chinese Lantern Festival",
    end: "2027-01-10", schedule: "Through Jan. 10, 2027. Usually 6 to 10 p.m. Closed Christmas Day. Holiday hours vary.",
    price: "Weekend trip · Ticketed",
    description: "Go early to see the giant lanterns at Koka Booth Amphitheatre, then catch the performers on the main stage. Look for Twilight tickets for a quieter walk.",
    address: "8003 Regency Parkway, Cary",
    href: "https://www.boothamphitheatre.com/nc-chinese-lantern-festival/", action: "Compare sessions",
  },
  {
    id: "manteo", town: "Manteo", name: "WinterLights at the Elizabethan Gardens",
    end: "2026-12-29", schedule: "Select nights through Dec. 29, 2026, 6 to 9 p.m.",
    price: "Outer Banks getaway · Adults $22 · Ages 3 to 12 $14",
    description: "Save this one for an overnight on Roanoke Island. Look for glowing animals along the garden paths. There’s no daytime admission during WinterLights, so check the weather before you set off.",
    address: "1411 National Park Drive, Manteo",
    href: "https://www.elizabethangardens.org/winterlights/", action: "Garden calendar",
  },
];

export function greenvilleTrips(today) {
  if (today < "2026-11-27") return [];
  return trips.filter(({ end }) => today <= end);
}
