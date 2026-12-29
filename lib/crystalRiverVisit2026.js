// Visitor information verified December 4 against the refuge, City and festival organizer.
const refuge = 'https://www.fws.gov/locations/crystal-river-national-wildlife-refuge';
const citySprings = 'https://www.crystalriverfl.org/1318/Three-Sisters-Springs';
const cityTickets = 'https://www.crystalriverfl.org/1327/Ticket-Information';
const cityParking = 'https://www.crystalriverfl.org/1323/Parking';
const festival = 'https://www.gomanateefest.com/';
const openHouse = 'https://www.gomanateefest.com/visit-three-sisters-springs/';

// These fields are also valid wf_events columns used by the original seasonal seed.
export const CRYSTAL_RIVER_SEASON_VISIT = {
  start_time: '08:30:00',
  end_time: '16:30:00',
  venue: 'Three Sisters Springs Center (tickets and trolley)',
  address: '917 Three Sisters Springs Trail, Crystal River, FL 34429',
  // The City embeds this destination under Directions on its parking page.
  lat: 28.890796844784,
  lng: -82.586001455784,
  card_hook: 'November 15 to March 31 is the refuge’s winter protection season. Colder waters can draw manatees into Three Sisters Springs.',
  wayfind_verdict: 'Choose the boardwalk for a view of the springs from dry land. Manatee sightings vary with water temperature.',
  schedule_note: 'Three Sisters Springs boardwalk hours are 8:30 a.m. to 4:30 p.m. Eastern, with last entry at 3:30 p.m. Closed December 25, 2026.',
  editorial_summary: 'The boardwalk winds through the trees above the springs. On colder days, look down into the spring runs for resting manatees. On warmer days they may spread out into Kings Bay.',
  why_go: 'The boardwalk gives families a way to watch wildlife without booking a boat or entering the water. Leave time to pause at the overlooks even if the manatees are elsewhere.',
  skip_if: 'If you want to swim or paddle, plan a separate water outing. A boardwalk ticket gives you land access only.',
  insider_tip: 'Walking or cycling? Use the front gate at 601 Three Sisters Springs Trail, Crystal River, FL 34429. Pay by card at this entrance. There is no general public parking at the gate. The six accessible spaces are first come, first served for vehicles with a valid permit.',
  parking_tip: 'Driving? Start at the Three Sisters Springs Center, 917 Three Sisters Springs Trail, Crystal River, FL 34429, for tickets and the trolley. Use the signed spaces or the overflow lot behind the center by the Bank of America drive-through ATM. Keep the neighboring shopping plaza clear.',
  source_url: citySprings,
  verify_note: '2026-12-04: USFWS confirms the winter protection season. The City of Crystal River ticket and parking pages confirm boardwalk hours, last entry, the December 25 closure, separate entrances and the ticket-center directions pin.',
};

export const CRYSTAL_RIVER_SEASON_DETAILS = {
  ...CRYSTAL_RIVER_SEASON_VISIT,
  visit_schedule: {
    timezone: 'America/New_York',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    closed_dates: ['2026-11-26', '2026-12-25'],
  },
  visit_restrictions: ['Last entry at 3:30 p.m. Eastern. Closed December 25, 2026.'],
  parking_links: [
    { label: 'City boardwalk hours and holiday closures', url: citySprings },
    { label: 'City tickets and winter rates', url: cityTickets },
    { label: 'City parking and front gate directions', url: cityParking },
    { label: 'Walking directions to the bicycle and pedestrian gate at 601 Three Sisters Springs Trail', url: 'https://maps.apple.com/?daddr=601%20Three%20Sisters%20Springs%20Trail%2C%20Crystal%20River%2C%20FL%2034429&dirflg=w' },
    { label: 'Refuge manatee season and wildlife viewing', url: refuge },
  ],
};

export const CRYSTAL_RIVER_FESTIVAL_VISIT = {
  card_hook: 'Visit downtown Crystal River for live music and vendors on January 16–17, 2027. A free festival shuttle also serves the open house.',
  why_go: 'The festival pairs a downtown music and vendor visit with a wildlife stop. At the Three Sisters Springs open house, walk the boardwalk for free. The refuge Visitor Center has exhibits on manatees and the aquifer.',
  parking_tip: 'For the open house, take the free shuttle from the festival to Three Sisters Springs and the Crystal River National Wildlife Refuge Visitor Center.',
  schedule_note: 'The downtown festival runs Saturday, January 16, 9 a.m. to 5 p.m., and Sunday, January 17, 9 a.m. to 4 p.m. Eastern.',
  visit_schedule: {
    timezone: 'America/New_York', dates_only: true,
    date_hours: { '2027-01-16': [['09:00', '17:00']], '2027-01-17': [['09:00', '16:00']] },
  },
  visit_cost: { currency: 'USD', free: false, entry: 10, fees_note: 'adult downtown admission · children 12 and under free' },
  parking_links: [
    { label: 'Downtown festival dates, hours and admission', url: festival },
    { label: 'Free shuttle and open-house stops', url: openHouse },
  ],
};
