// Winter strawberry U-pick in Florida. Farm pages were read on 2026-12-23.
// Ranking is not for sale. No partner booking links.

const PUBLISHED = "2026-12-23";
const BY = "Gabriel Pereira is the creator of Wayfind. His work focuses on helping people choose what to do in Florida based on where they are, who they are with, and the time they have.";
const FIELD_NOTE = "Winter hours can change quickly with cold weather or picked-out fields, so confirm with the farm before driving out.";

export const WINTER_STRAWBERRY_UPICK_FLORIDA_GUIDES = {
  "winter-strawberry-u-pick-florida": {
    endsOn: "2027-03-31",
    neutralPickFallback: true,
    teaser: "Hunsader Farms is open now, but Southern Hill Farms opens December 26: which field should you call first?",
    region: "Florida",
    cluster: "nature-coast",
    title: "Winter Strawberry U Pick in Florida",
    seoTitle: "Florida Strawberry U Pick Farms",
    description: "Winter strawberry U pick farms in Bradenton, Clermont and Eustis. Call each farm before you drive, because fields can close.",
    keyword: "winter strawberry u pick florida",
    published: PUBLISHED,
    updated: PUBLISHED,
    authorBio: BY,
    methodology: "Hunsader Farms hours and strawberry prices were read on hunsaderfarms.com on December 23, 2026. Southern Hill Farms dates were read on southernhillfarms.com the same day. Amber Brooke Farms dates were read on amberbrookefarms.com the same day. Ranking is not for sale.",
    intro: "Florida strawberry U-pick is a winter crop, and the fields do not all open on the same day. Hunsader Farms in Bradenton lists strawberry U-pick from December through March and is open now. Southern Hill Farms in Clermont opens winter U-pick on December 26, 2026. Amber Brooke Farms in Eustis lists strawberry U-pick on December 26 through 30. " + FIELD_NOTE,
    picks: [
      {
        name: "Hunsader Farms",
        eyebrow: "Bradenton · open now · strawberries December through March",
        city: "Bradenton",
        when: "December through March",
        indoor: false,
        appQuery: "Hunsader Farms",
        exactNames: ["Hunsader Farms"],
        placeId: "ChIJuSnFvF8xw4gRt0WOWL_cqRc",
        address: "5500 County Road 675, Bradenton, FL 34211",
        hook: "U-pick strawberries from December through March, with a petting zoo on the farm.",
        blurb: "Hunsader Farms in Bradenton lists U-pick strawberries at $4.00 a pound. The farm is open 8 a.m. to 5 p.m. Monday through Saturday and 10 a.m. to 4 p.m. on Sunday. U-pick fields close at 4 p.m. Monday through Saturday and at 3 p.m. on Sunday. The farm says U-pick always closes 1 hour before the produce market, and that dates are approximate. Call the U-pick hotline at 941-331-1212. The address is 5500 County Road 675, Bradenton. " + FIELD_NOTE,
        tip: FIELD_NOTE + " Arrive at least 30 minutes before the posted field close.",
      },
      {
        name: "Southern Hill Farms",
        eyebrow: "Clermont · opens December 26, 2026 · 10 a.m. to 4 p.m.",
        city: "Clermont",
        when: "Dec 26, 2026",
        indoor: false,
        appQuery: "Southern Hill Farms",
        exactNames: ["Southern Hill Farms"],
        placeId: "ChIJ-aI9NvSI54gRrVByB84z-AY",
        address: "16651 Schofield Road, Clermont, FL 34714",
        hook: "Winter strawberry and sunflower U-pick, with a rooftop deck on the farm grounds.",
        blurb: "Southern Hill Farms in Clermont opens winter U-pick on Saturday, December 26, 2026, from 10 a.m. to 4 p.m., with more dates on December 27 and 28 and January 2 through 4. The farm lists strawberry, sunflower and seasonal vegetable picking, first come first served. Admission and parking are complimentary. U-pick strawberries are $5 a pound. The farm is cashless. Pets are not permitted. Entry ends at 3:30 p.m. The address is 16651 Schofield Road, Clermont. The farm page also lists a rooftop deck. " + FIELD_NOTE,
        tip: FIELD_NOTE + " Check the farm website on the day you plan to visit.",
      },
      {
        name: "Amber Brooke Farms",
        eyebrow: "Eustis · December 26 to 30, 2026 · 10 a.m. to 4 p.m.",
        city: "Eustis",
        when: "Dec 26, 2026",
        indoor: false,
        appQuery: "Amber Brooke Farms",
        exactNames: ["Amber Brooke Farms"],
        placeId: "ChIJkyg5UW6654gRECAKyCherD8",
        address: "36111 N County Road 44A, Eustis, FL 32736",
        hook: "Winter strawberry U-pick, with a tree house playground on the Eustis farm.",
        blurb: "Amber Brooke Farms lists strawberry U-pick at its Eustis farm, 36111 N County Road 44A, Eustis, on December 26, 27, 28, 29 and 30, 2026, from 10 a.m. to 4 p.m. The calendar also lists January 2, 3 and 4, 2027. Admission is free. U-pick strawberries are $4.95 a pound. The farm says picking availability depends on weather and crop conditions. The Eustis farm is a separate visit from the Mount Dora headquarters. " + FIELD_NOTE,
        tip: FIELD_NOTE + " Use the Eustis address, not the Mount Dora headquarters.",
      },
    ],
    faq: [
      { q: "Which Florida strawberry U-pick farm is open now?", a: "Hunsader Farms in Bradenton lists strawberry U-pick from December through March and posts current farm hours. Call the U-pick hotline before you drive, because fields can close for weather or picked-out rows." },
      { q: "When does Southern Hill Farms open for winter strawberries?", a: "Southern Hill Farms in Clermont lists winter U-pick starting Saturday, December 26, 2026, from 10 a.m. to 4 p.m." },
      { q: "Why do these farm cards say to call first?", a: "Winter hours can change quickly with cold weather or picked-out fields. Each farm asks visitors to confirm before driving out." },
      { q: "Is Berry Sweet Acres in Plant City open for winter U-pick right now?", a: "Berry Sweet Acres lists strawberry U-pick from January 7 through March 29. It is not listed here as a current December field." },
    ],
    sources: [
      { label: "Hunsader Farms home page", url: "https://www.hunsaderfarms.com/" },
      { label: "Hunsader Farms market and U-pick", url: "https://www.hunsaderfarms.com/farm-market-u-pick" },
      { label: "Southern Hill Farms winter U-pick", url: "https://southernhillfarms.com/event/winter-fun-zone/" },
      { label: "Southern Hill Farms events", url: "https://southernhillfarms.com/events/" },
      { label: "Amber Brooke Farms events", url: "https://amberbrookefarms.com/events/" },
      { label: "Berry Sweet Acres", url: "https://www.berrysweetacres.com/" },
    ],
  },
};
