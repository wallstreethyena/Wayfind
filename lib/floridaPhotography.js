// Full-resolution licensed sources; Next Image delivers responsive derivatives.
const photo = (file, width, height, alt, caption) => ({ src: '/florida-photos/' + file, width, height, alt, caption });
export const SPRINGS_PHOTO = photo('springs-istock-2253526833.jpg',8064,5803,'A yellow kayak on clear water surrounded by trees in Florida','Florida springs · iStock · Licensed photograph');
// Photos supplied and selected by the owner for this landing page.
// Keep these exact subjects scoped to their matching event or park.
export const FLORIDA_EVENT_PHOTOS = {
  'brick-or-treat-2026': photo('owner-brick-or-treat.png',480,358,'LEGO Halloween characters and a pumpkin at Brick-or-Treat'),
  'hhn-orlando-2026': photo('owner-halloween-horror-nights.png',462,352,'Terrifier haunted house at Halloween Horror Nights'),
  // Photo audit 2026-12-24: 'howl-o-scream-seaworld-2026' was SeaWorld promo artwork with
  // "VOTED #1" and date text baked in, a flyer with no recorded licence. Removed; the
  // ended event's card shows no photo rather than an ad.
  'seaworld-spooktacular-2026': photo('owner-seaworld-spooktacular.png',456,298,'Halloween characters beside a giant pumpkin at SeaWorld Spooktacular'),
  'epcot-food-wine-2026': photo('owner-epcot-food-wine.png',460,320,'Food and drinks in front of Spaceship Earth at EPCOT'),
  'mnsshp-2026': photo('owner-mickey-halloween-v2.png',482,334,'Disney characters in Halloween costumes in front of Cinderella Castle'),
};
export const FLORIDA_PARK_PHOTOS = {
  'winterhaven-hook-peppa-pig': photo('owner-peppa-pig.png',462,320,'Rainbow entrance to Peppa Pig Theme Park'),
  'tampa-hook-busch-gardens': photo('owner-busch-gardens.png',472,316,'Riders on a roller coaster at Busch Gardens Tampa Bay'),
  // Photo audit 2026-12-24: 'orlando-hook-seaworld' was a screenshot of a Google Images
  // result (size badge and Lens button baked in) with no known licence. Removed; the card
  // uses the SeaWorld partner offer's own image, or the no-photo fallback.
  'orlando-hook-aquatica': photo('owner-aquatica.png',474,370,'Water slides and splash play area at Aquatica'),
};
