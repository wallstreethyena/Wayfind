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
  knights: {
    src: "/greenville/nc/knights.jpg",
    width: 1280,
    height: 852,
    credit: "Wikimedia Commons",
    href: "https://commons.wikimedia.org/wiki/File:BB%26T_Ballpark_2.jpg",
  },
  biltmore: {
    src: "/greenville/nc/biltmore.jpg",
    width: 1280,
    height: 850,
    credit: "Wikimedia Commons",
    href: "https://commons.wikimedia.org/wiki/File:Biltmore_Estate,_2012.jpg",
  },
  speedway: {
    src: "/greenville/nc/speedway.jpg",
    width: 1200,
    height: 600,
    credit: "NC Tripping",
    href: "https://www.nctripping.com/speedway-christmas/",
  },
  winterfest: {
    src: "/greenville/nc/winterfest.jpg",
    width: 1280,
    height: 854,
    credit: "Carowinds",
    href: "https://www.sixflags.com/carowinds/events/winterfest",
  },
  bryson: {
    src: "/greenville/nc/bryson.jpg",
    width: 1280,
    height: 960,
    credit: "Wikimedia Commons",
    href: "https://commons.wikimedia.org/wiki/File:Great_Smoky_Mountains_Railroad_Steam_Engine_No._1702_in_Bryson_City,_NC_-_July_2021_-_04.jpg",
  },
  spencer: {
    src: "/greenville/nc/spencer.jpg",
    width: 1280,
    height: 622,
    credit: "Wikimedia Commons",
    href: "https://commons.wikimedia.org/wiki/File:Bob_Julian_Roundhouse.jpg",
  },
  tweetsie: {
    src: "/greenville/nc/tweetsie.jpg",
    width: 1280,
    height: 854,
    credit: "Tweetsie Railroad",
    href: "https://tweetsie.com/special-events/tweetsie-christmas",
  },
  kersey: {
    src: "/greenville/nc/kersey.jpg",
    width: 1280,
    height: 960,
    credit: "Kersey Valley Christmas",
    href: "https://www.kerseyvalleychristmas.com/christmas-experience/",
  },
  lanterns: {
    src: "/greenville/nc/lanterns.jpg",
    width: 1280,
    height: 640,
    credit: "Koka Booth Amphitheatre",
    href: "https://www.boothamphitheatre.com/nc-chinese-lantern-festival/",
  },
  manteo: {
    src: "/greenville/nc/manteo.jpg",
    width: 1280,
    height: 852,
    credit: "Wes Snyder",
    href: "https://www.elizabethangardens.org/winterlights/",
  },
  vinyl: {
    src: "/greenville/nc/vinyl.jpg",
    width: 1280,
    height: 854,
    credit: "VINYL",
    href: "https://www.vinylclt.com/",
  },
  deepcuts: {
    src: "/greenville/nc/deepcuts.jpg",
    width: 1280,
    height: 856,
    credit: "DeepCuts HiFi",
    href: "https://deepcutshifi.com/",
  },
  goodyear: {
    src: "/greenville/nc/goodyear.jpg",
    width: 1280,
    height: 778,
    credit: "The Goodyear House",
    href: "https://www.thegoodyearhouse.com/",
  },
};

export function tripPhoto(id) {
  const key = String(id || "").replace(/^(?:trip|bar)-/, "");
  return PHOTOS[key] || null;
}

export const GREENVILLE_TRIP_PHOTO_SKIPS = {
  hermanita: "The bar site published portraits and drink photos, not a sharp photograph of the room.",
  "lost-plot": "The bar site published illustrations and a prop closeup, not a photograph of the room.",
};
