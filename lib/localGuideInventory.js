// Each entry is a source-reviewed activity and neighborhood pairing. Drafts
// can be recorded here without exposing a route, index link, or sitemap row.
export const LOCAL_GUIDE_INVENTORY = {
  cities: {
    melbourne: { name: "Melbourne", state: "FL" },
    "st-petersburg": { name: "St. Petersburg", state: "FL" },
  },
  neighborhoods: {
    "melbourne/eau-gallie-arts-district": "Eau Gallie Arts District",
    "st-petersburg/central-arts-district": "Central Arts District",
  },
  activities: {
    "self-guided-mural-walk": { name: "Self-guided mural walk", intent: "find a free outdoor mural route" },
  },
  guides: [
    {
      city: "melbourne",
      neighborhood: "eau-gallie-arts-district",
      activity: "self-guided-mural-walk",
      status: "published",
      reviewedOn: "2026-12-01",
      updatedOn: "2026-12-01",
      summary: "Start at the Eau Gallie library mosaic, then head to Eau Gallie Boulevard for two murals facing different streets. The route gives you a short outdoor art stop without joining a tour.",
      planning: "Use the library as your starting point and finish by Eau Gallie Square if you want a bench break. The outdoor stops are free to see. Use the district map to check for newer artwork before extending your walk.",
      official: { name: "Eau Gallie Arts District mural map", url: "https://egadlife.com/muralsoff/" },
      stops: [
        {
          id: "the-wave",
          name: "The Wave at Eau Gallie Public Library",
          address: "1521 Pineapple Avenue",
          postalCode: "32935",
          detail: "Begin at the mosaic outside the library. The district uses this as the meeting point for its guided walks, so it is an easy place for your group to find each other.",
          source: "https://egadlife.com/tour/",
          addressSource: "https://www.brevardfl.gov/LibraryServices/LocationsAndHours/EauGallie",
        },
        {
          id: "community-wall",
          name: "Community Wall",
          address: "587 W Eau Gallie Boulevard",
          postalCode: "32935",
          detail: "Look toward the east side of the wall from Guava Avenue for Chris Maslow’s piece. The boulevard address gets you to the building, and Guava gives you the viewing angle.",
          source: "https://egadlife.com/muralsoff/",
        },
        {
          id: "hoxxoh",
          name: "Hoxxoh at the Intracoastal West Building",
          address: "652 W Eau Gallie Boulevard",
          postalCode: "32935",
          detail: "Continue along Eau Gallie Boulevard and look for the mural on the building’s east wall. This is a natural endpoint before looping back toward Eau Gallie Square.",
          source: "https://egadlife.com/muralsoff/",
        },
      ],
    },
    {
      city: "st-petersburg",
      neighborhood: "central-arts-district",
      activity: "self-guided-mural-walk",
      status: "published",
      reviewedOn: "2026-12-01",
      updatedOn: "2026-12-01",
      summary: "Follow three outdoor murals around Central Avenue, from Florida CraftArt to the Morean Arts Center. This free route tells you which side of each building to look at.",
      planning: "Start on the 500 block of Central Avenue and finish on the 700 block. The art is outdoors and free to see. If you only have time for one detour, take 1st Avenue North for Ricky Watts’s mural.",
      official: { name: "Visit St. Pete–Clearwater mural map", url: "https://www.visitstpeteclearwater.com/list/murals-central-arts-district" },
      stops: [
        {
          id: "time-to-think",
          name: "Time to Think at Florida CraftArt",
          address: "501 Central Avenue",
          postalCode: "33701",
          detail: "Start at Florida CraftArt. Derek Donnelly and Sebastian Coolidge’s mural is on the rear wall, so go around the building before you continue west.",
          source: "https://www.visitstpeteclearwater.com/list/murals-central-arts-district",
        },
        {
          id: "eye-of-the-storm",
          name: "Eye of the Storm by Ricky Watts",
          address: "628 1st Avenue North",
          postalCode: "33701",
          detail: "Turn off Central Avenue for the bright spiral on 1st Avenue North. This is the most useful stop to pin separately because the route leaves Central Avenue here.",
          source: "https://www.visitstpeteclearwater.com/list/murals-central-arts-district",
        },
        {
          id: "you-are-my-sunshine",
          name: "You Are My Sunshine at the Morean Arts Center",
          address: "719 Central Avenue",
          postalCode: "33701",
          detail: "Return to Central Avenue and end on the Morean’s east side. Jeffrey Sincich and Josh Stover’s mural takes its name from the city’s official song.",
          source: "https://www.visitstpeteclearwater.com/list/murals-central-arts-district",
        },
      ],
    },
  ],
};
