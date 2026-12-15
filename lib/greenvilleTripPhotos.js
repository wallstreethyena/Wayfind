// Card photos for the North Carolina trips and Charlotte bars on /greenville-sc.
// Section scenery in ScenicPhoto.js stays where it is. These are the cards.
const PHOTOS = {
  "winter-lights": {
    src: "/greenville/arboretum-winter-lights.webp",
    width: 1200,
    height: 800,
    credit: "Wes McFee",
    href: "https://unsplash.com/photos/a-lighted-deer-in-a-yard-at-night--XLZdIErs6U",
  },
  tweetsie: {
    src: "/greenville/nc/tweetsie.jpg",
    width: 1280,
    height: 854,
    credit: "Tweetsie Railroad",
    href: "https://tweetsie.com/special-events/tweetsie-christmas",
  },
  vinyl: {
    src: "/greenville/nc/vinyl.jpg",
    width: 1280,
    height: 854,
    credit: "VINYL",
    href: "https://www.vinylclt.com/",
  },
};

export function tripPhoto(id) {
  const key = String(id || "").replace(/^(?:trip|bar)-/, "");
  return PHOTOS[key] || null;
}

export const GREENVILLE_TRIP_PHOTO_SKIPS = {
  knights: "The team page did not publish a photograph of the light display that cleared the bar.",
  biltmore: "The official Christmas facade is 850 pixels wide. It was not enlarged.",
  speedway: "No crisp photograph of the Concord drive through was verified.",
  winterfest: "No crisp photograph of WinterFest at Carowinds was verified.",
  bryson: "The railroad page published a title treatment, not a photograph of the train.",
  spencer: "No photograph of the Spencer Polar Express was verified.",
  kersey: "No photograph of the Archdale grounds was verified.",
  lanterns: "No photograph of the Cary lanterns was verified.",
  manteo: "No photograph of WinterLights at the Elizabethan Gardens was verified.",
  hermanita: "No photograph of the Charlotte bar was verified.",
  "lost-plot": "No photograph of the Charlotte bar was verified.",
  deepcuts: "The venue page did not publish a usable room photograph.",
  goodyear: "The social image is a graphic, not a photograph of the dining room.",
};
