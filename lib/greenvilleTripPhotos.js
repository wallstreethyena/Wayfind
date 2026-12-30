// Card photos for the North Carolina road trips on /greenville-sc.
// Same slide shape as lib/greenvillePhotos.js: cover is index 0.
//
// A trip gets a photo only when the file is a real photograph of that exact
// place under a license Wayfind can use. Everything else renders the clean
// no-photo tile. Sweep 5a (2026-12-29) kept only the photo whose license and
// location were checked (Unsplash page lists The North Carolina Arboretum,
// Asheville). Organizer site photos were dropped: a credit is not a license.
export const GREENVILLE_TRIP_PHOTOS = {
  "winter-lights": [
    {
      src: "/greenville/arboretum-winter-lights.webp",
      credit: "Wes McFee, Unsplash",
      license: "Unsplash License",
      href: "https://unsplash.com/photos/a-lighted-deer-in-a-yard-at-night--XLZdIErs6U",
    },
  ],
};

// Why a live trip shows the no-photo tile instead of a picture.
export const GREENVILLE_TRIP_PHOTO_SKIPS = {
  knights: "Wikimedia Commons file; author and license not yet confirmed for the credit line.",
  biltmore: "Wikimedia Commons file; author and license not yet confirmed for the credit line.",
  bryson: "Wikimedia Commons file; author and license not yet confirmed for the credit line.",
  speedway: "Only an unlicensed travel blog photo was found.",
  winterfest: "Only the park's own site photo was found, with no license to reuse it.",
  tweetsie: "Only the railroad's own site photo was found, with no license to reuse it.",
  lanterns: "Only the amphitheatre's own site photo was found, with no license to reuse it.",
  manteo: "Only the garden's own site photo was found, with no license to reuse it.",
};

export function greenvilleTripPhotos(id) {
  const key = String(id || "").replace(/^trip-/, "");
  return GREENVILLE_TRIP_PHOTOS[key] || [];
}
