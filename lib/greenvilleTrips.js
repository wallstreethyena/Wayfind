// The North Carolina outings are editorial side trips, never local SC inventory.
// The end date controls retirement, not daily availability. All dates are Eastern.
const trips = [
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
    end: "2027-01-03", schedule: "Select dates through Jan. 3, 2027, including Christmas Eve.", price: "Shows & rides · Park admission",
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
    id: "spencer", town: "Spencer", name: "The Polar Express in Spencer",
    end: "2026-12-23", schedule: "Dec. 10 through 23, 2026.", price: "Museum train · Reserved seats",
    description: "This one boards at the N.C. Transportation Museum. Trains A and B run at different times with the same show. Compare both calendars before ruling out a date.",
    address: "1 Samuel Spencer Drive, Spencer",
    href: "https://www.nctransportationmuseum.org/the-polar-express-train-ride/", action: "Spencer trains",
  },
  {
    id: "tweetsie", town: "Blowing Rock", name: "Tweetsie Christmas",
    end: "2026-12-30", schedule: "Dec. 11 to 13, 18 to 23 and 26 to 30, 2026. Park opens at 5 p.m.",
    price: "Open air train · Park ticket",
    description: "Bundle up for 20 minutes on the train. The time on your ticket is when the train leaves, so come early for the rides. Santa’s last night is Dec. 23.",
    address: "300 Tweetsie Railroad Lane, Blowing Rock",
    href: "https://tweetsie.com/special-events/tweetsie-christmas", action: "Choose a train",
  },
];

export function greenvilleTrips(today) {
  if (today < "2026-11-27") return [];
  return trips.filter(({ end }) => today <= end);
}
