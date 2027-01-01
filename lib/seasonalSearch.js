// Evergreen search destinations. Dated editions expire from promotion, never
// roll into another year automatically. No paid provider calls on these pages.
//
// 2026-10-21 outbound-link gap: ticket links come ONLY from the existing
// lib/eventTicketDeals.js registry (product-integrity checked there), routed
// through /api/commerce/go so every click is server-attributed. `sponsored`
// marks them for rel="sponsored"; `endsOn` retires each with its event.
import { eventTicketHref } from "./eventTicketDeals.js";
import { fallSkinLive } from "./fallSkin.js";
import { seoRedirectDestination } from "./seoRedirects.js";

const HUB_SURFACE = "seasonal_hub";
function ticketLink(eventId, label, endsOn) {
  const href = eventTicketHref(eventId, { surface: HUB_SURFACE });
  return href ? { href, label, endsOn, sponsored: true, ticketEvent: eventId } : null;
}
export const SEASONAL_SEARCH_HUBS = [
  {
    slug: "fall-in-florida", label: "Fall in Florida", accent: "#fdba74",
    title: "Fall in Florida: Pumpkin Patches and Festivals",
    description: "Plan fall in Florida with pumpkin patches, corn mazes, festivals and food stops. Find the right guide for your city, budget and weekend.",
    intro: "Fall in Florida is a choice between a farm day, a festival weekend and an evening out. Start with the kind of outing you want, then check the guide for your area and the exact date. Use the statewide festival guide for pumpkin patches and corn mazes, the Orlando roundup for Central Florida events, and the Halloween guide when scares are the main attraction.",
    sections: [
      { id: "pumpkins", title: "Pumpkin patches, corn mazes and farm days", text: "For a day with kids, compare what admission includes before comparing ticket prices. A pumpkin purchase, hayride or animal encounter may be separate. Choose one farm as the main stop, check its weekday opening calendar and leave time for food, shade and the drive home.", links: [
        { href: "/guides/florida-fall-festivals-2026", label: "Florida fall festivals and pumpkin patches 2026", endsOn: "2026-11-30" },
        { href: "/guides/pintos-farm-miami-2026", label: "Pinto's Farm in Miami", endsOn: "2026-11-08" }
      ] },
      { id: "festivals", title: "Fall festivals and weekend plans", text: "Decide whether you want a full festival day or a short stop before dinner. Check the event's actual operating dates, parking arrangements and admission rules. A season running through November does not mean the venue opens every weekday.", links: [
        { href: "/guides/fall-events-orlando-2026", label: "Orlando fall events, festivals and food", endsOn: "2026-11-29" },
        { href: "/florida-events", label: "Upcoming Florida events" },
        ticketLink("epcot-food-wine-2026", "EPCOT Food & Wine (included with EPCOT admission): park tickets at Undercover Tourist \u2197", "2026-11-21"),
        ticketLink("gatorland-ghosts-goblins-2026", "Gatorland Ghosts & Goblins (included with admission): park tickets at Undercover Tourist \u2197", "2026-10-25")
      ].filter(Boolean) },
      { id: "after-dark", title: "Fall after dark", text: "A haunted attraction and a relaxed fall dinner make very different nights. If anyone in your group dislikes jump scares, start with food, a market or a garden outing. For a haunt, check the age guidance and whether admission requires a separate evening ticket.", links: [
        { href: "/halloween-in-florida", label: "Halloween in Florida", endsOn: "2026-11-01" },
        { href: "/guides/orlando-halloween-food-2026", label: "Orlando Halloween food and drinks", endsOn: "2026-11-01" }
      ] },
      { id: "thanksgiving", title: "Thanksgiving weekend in Florida", text: "Thanksgiving weekend mixes morning turkey trots, the first tree lightings and a quieter Friday. Register for a race before race day, and check which tree lightings fall on Friday or Saturday so you can pair one with dinner nearby.", links: [
        { href: "/guides/florida-thanksgiving-weekend-2026", label: "Florida Thanksgiving weekend 2026", endsOn: "2026-11-29" }
      ] }
    ],
    checklist: ["Choose your city and your maximum drive before picking a festival.", "Check the date, opening hours and weather policy on the organizer's listing.", "Compare the total for admission, parking, food and optional activities."]
  },
  {
    slug: "halloween-in-florida", label: "Halloween in Florida", accent: "#F97316",
    // Last day the hub is promoted in navigation (Halloween weekend). The page itself stays live for direct links.
    endsOn: "2026-11-01",
    title: "Halloween in Florida: Haunts, Food and Family Fun",
    description: "Find your Halloween in Florida: haunted attractions, family outings and seasonal food. Compare scare levels, ticket rules and plans by destination.",
    intro: "The right Halloween plan in Florida starts with scare level. Choose haunted nights for a group that wants intensity, a daytime farm or family event for a gentler outing, or Halloween food for a night built around dinner. These guides help you compare the options and check ticket requirements before making the drive.",
    sections: [
      { id: "haunts", title: "Haunted attractions and Halloween nights", text: "Use the Orlando guide to compare the major Halloween nights and the statewide guide for other areas. Check minimum ages or recommended ages, bag and costume rules, entry times and whether regular park admission includes the event. Leave room in the budget for parking and any optional queue upgrade.", links: [
        { href: "/guides/fall-events-orlando-2026", label: "Orlando fall events, festivals and food", endsOn: "2026-11-29" },
        { href: "/guides/florida-fall-festivals-2026", label: "Florida haunted attractions and fall events", endsOn: "2026-11-30" },
        ticketLink("hhn-orlando-2026", "Halloween Horror Nights tickets at Undercover Tourist \u2197", "2026-11-01"),
        ticketLink("howl-o-scream-tampa-2026", "Howl O Scream Tampa tickets at Undercover Tourist \u2197", "2026-10-31"),
        ticketLink("howl-o-scream-seaworld-2026", "Howl O Scream SeaWorld Orlando tickets at Undercover Tourist \u2197", "2026-10-31")
      ].filter(Boolean) },
      { id: "families", title: "Halloween with kids and fewer scares", text: "Look for an event that explicitly describes its family program. A pumpkin patch during the day can become a separate haunted experience after dark. Check which activities your child's ticket includes and choose an arrival time that fits their bedtime.", links: [
        { href: "/fall-in-florida", label: "Pumpkin patches and fall family plans" },
        { href: "/guides/orlando-in-the-rain", label: "Orlando indoor backup plans" },
        // 2026-10-28 FIX MICKEY: partner party tickets are gone (see
        // NO_EXACT_AFFILIATE_PRODUCT in lib/eventTicketDeals.js); the family
        // slot points at a Halloween event that can still be booked.
        ticketLink("seaworld-spooktacular-2026", "SeaWorld Halloween Spooktacular, Oct 30 to Nov 1 (included with SeaWorld admission): park tickets at Undercover Tourist \u2197", "2026-11-01")
      ].filter(Boolean) },
      { id: "food", title: "Halloween food, drinks and a date night", text: "Keep the food stop in the same area as the rest of your night. A seasonal menu inside a ticketed park is a different commitment from dinner in a public dining district. Our food guide separates the locations and access rules so you can plan the meal before booking admission.", links: [
        { href: "/guides/orlando-halloween-food-2026", label: "Orlando Halloween food 2026", endsOn: "2026-11-01" },
        { href: "/guides/best-restaurants-disney-springs", label: "Where to eat at Disney Springs" }
      ] }
    ],
    checklist: ["Agree on the scare level before choosing the venue.", "Check costume, age and admission rules for the specific event.", "Plan your ride home and an indoor alternative before buying tickets."]
  },
  {
    slug: "christmas-in-florida", label: "Christmas in Florida", accent: "#86efac",
    // Out of the footer and the guide links after Christmas Day; the page itself stays live.
    endsOn: "2026-12-25",
    title: "Christmas in Florida 2026: Events, Lights and Things to Do",
    description: "Christmas events in Florida 2026: light shows, parades, Nutcracker ballets, zoo lights and theme parks, with dates, closed nights and tickets.",
    intro: "Christmas in Florida can mean a garden light walk, a boat parade on the coast or a full theme park day. Choose the format that fits your group, then check the exact evening. Our holiday guides separate light displays, boat parades and park celebrations so you can compare the practical details without mixing three different kinds of outing.",
    sections: [
      // 2026-11-25 (owner): the overview pages for the searches people type,
      // every listing from the statewide directory (lib/christmasTopicPages.js).
      { id: "by-type", title: "Christmas events in Florida by type", text: "Looking for one kind of holiday outing? These pages list every Christmas parade, light show, zoo lights night and Nutcracker ballet we track in Florida for 2026, grouped by region with dates, start times and tickets.", links: [
        { href: "/christmas-in-florida/parades", label: "Florida Christmas parades 2026, every town by date", endsOn: "2027-01-06" },
        { href: "/christmas-in-florida/light-shows", label: "Florida Christmas light shows 2026", endsOn: "2027-01-06" },
        { href: "/christmas-in-florida/zoo-lights", label: "Zoo lights in Florida 2026", endsOn: "2027-01-06" },
        { href: "/christmas-in-florida/nutcracker", label: "The Nutcracker in Florida 2026, every ballet by city", endsOn: "2027-01-06" }
      ] },
      { id: "lights", title: "Christmas lights and holiday nights out", text: "A garden light show is a good starting point for an evening rather than a whole day. Check timed entry, walking distance, accessibility and closed nights. Build dinner around the admission time, and check the weather policy before assuming a rainy evening can be moved.", links: [
        { href: "/christmas-in-florida/light-shows", label: "Florida Christmas lights and holiday nights 2026", endsOn: "2027-01-06" },
        { href: "/christmas-in-florida/free", label: "Free Christmas lights in Florida 2026", endsOn: "2027-01-19" },
        { href: "/christmas-in-florida/christmas-markets", label: "Florida Christmas markets and town celebrations 2026", endsOn: "2026-12-25" }
      ] },
      { id: "boat-parades", title: "Christmas boat parades and coastal traditions", text: "For a boat parade, the viewing location matters as much as the date. Compare the route, public viewing areas, parking and any reserved seating. Confirm the parade's departure time and allow for the boats to reach your part of the route later.", links: [
        { href: "/christmas-in-florida/boat-parades", label: "Florida Christmas boat parades 2026", endsOn: "2027-01-06" }
      ] },
      { id: "parks", title: "Theme park Christmas and family celebrations", text: "Choose whether you want rides with a holiday atmosphere or a specific evening celebration. Check if the holiday program comes with regular admission or needs its own ticket. Compare parking, food and opening times before choosing the cheapest advertised admission.", links: [
        { href: "/guides/florida-theme-park-christmas-2026", label: "Florida theme park Christmas guide 2026", endsOn: "2027-01-06" },
        { href: "/christmas-in-florida/snow", label: "Snow, ice rinks and ice slides in Florida 2026", endsOn: "2027-01-04" },
        { href: "/christmas-in-florida/christmas-trains", label: "Florida Santa trains and visits 2026", endsOn: "2026-12-26" },
        { href: "/guides/best-hotels-near-magic-kingdom", label: "Compare hotels near Magic Kingdom" }
      ] },
      { id: "shows", title: "Nutcracker, carols and holiday shows", text: "A holiday show is a fixed time with an assigned seat, so pick the performance first and plan dinner around the curtain. Compare the venue, the running time and whether children need their own ticket. Matinees usually suit younger children better than an evening show.", links: [
        { href: "/christmas-in-florida/nutcracker", label: "Florida Nutcracker and holiday shows 2026", endsOn: "2026-12-28" }
      ] },
      { id: "hanukkah", title: "Celebrating Hanukkah in Florida", text: "Public menorah lightings and Hanukkah festivals are usually free and held on one evening each. Check the night, the start time and the exact plaza or park, since several cities hold more than one lighting during the eight nights.", links: [
        { href: "/guides/florida-hanukkah-2026", label: "Florida Hanukkah 2026 menorah lightings and festivals", endsOn: "2026-12-13" }
      ] },
      { id: "new-year", title: "Staying through New Year's?", text: "Christmas programming and New Year's Eve admission are not interchangeable. Check December 31 separately, including restaurant reservations, event tickets and transport after midnight.", links: [
        { href: "/new-years-in-florida", label: "Plan New Year's in Florida" },
        { href: "/new-years-in-florida/tampa-bay", label: "Tampa Bay New Year's Eve 2026 fireworks and countdowns", endsOn: "2027-01-02" },
        { href: "/new-years-in-florida/orlando", label: "Orlando New Year's Eve 2026 fireworks and events", endsOn: "2027-01-02" }
      ] }
    ],
    checklist: ["Check Christmas Eve and Christmas Day separately from regular holiday opening hours.", "Book the date and time you want, not just the general holiday season.", "For boat parades, choose the viewing point before planning parking or dinner."]
  },
  {
    slug: "new-years-in-florida", label: "New Year's in Florida", accent: "#fde68a",
    title: "New Year's Eve in Florida 2026: Fireworks & Events",
    description: "Plan New Year's Eve 2026 in Florida: free fireworks, family countdowns and ticketed parties, with start times and locations by area.",
    intro: "For New Year's in Florida, choose your city and your kind of countdown first: an early family celebration, a public fireworks outing or a ticketed night out. Then plan dinner and the trip home in the same area. December 31 event details change by edition, so this page distinguishes a current announcement from general planning advice.",
    feature: {
      heading: "Announced for the countdown to 2027",
      text: "Panama City Beach's December 31 schedule lists an 8 p.m. kids' ball drop and fireworks, followed by a second drop at midnight. Both times are Central. Use the official schedule for viewing locations and any changes.",
      label: "See the official Panama City Beach schedule",
      href: "https://www.visitpanamacitybeach.com/events/holiday-events/new-years-eve/",
      checkedAt: "2026-11-30", endsOn: "2027-01-01"
    },
    sections: [
      { id: "families", title: "New Year's Eve with kids", text: "Look for an explicitly advertised early countdown and confirm whether its fireworks are separate from the midnight show. Check toilets, parking, stroller access and the walk back to your car. An early meal nearby makes the evening simpler than crossing the city between dinner and the countdown.", links: [
        { href: "/guides", label: "Choose a Florida city guide" }
      ] },
      { id: "night-out", title: "A New Year's night out", text: "For a ticketed party, compare the full offer: entry time, age restriction, seating, food, drinks and reentry. A general nightlife guide is useful for choosing an area, but it does not confirm a venue is hosting a New Year's event. Verify the December 31 program directly before paying.", links: [
        { href: "/nightlife/orlando", label: "Orlando nightlife areas to compare" },
        { href: "/nightlife/tampa", label: "Tampa nightlife areas to compare" },
        { href: "/florida-events", label: "Browse current Florida event listings" }
      ] },
      { id: "fireworks", title: "Fireworks and public countdowns", text: "Choose a designated viewing area rather than assuming any waterfront spot is open. Read the organizer's road closure, parking and weather notices. In the Panhandle, check the local time zone before coordinating with friends elsewhere in Florida. Arrange the return trip before the celebration starts.", links: [
        { href: "/new-years-in-florida/tampa-bay", label: "Tampa Bay New Year's Eve 2026 fireworks and countdowns", endsOn: "2027-01-02" },
        { href: "/new-years-in-florida/orlando", label: "Orlando New Year's Eve 2026 fireworks and shows", endsOn: "2027-01-02" },
        { href: "/new-years-in-florida/miami", label: "Miami and Fort Lauderdale New Year's Eve 2026", endsOn: "2027-01-02" },
        { href: "/guides", label: "Explore Florida destinations" }
      ] },
      { id: "new-years-day", title: "New Year's Day without a rushed start", text: "Pick one relaxed outing near where you are staying. Check January 1 opening hours directly, even if a restaurant or attraction normally opens that weekday. If you want holiday lights during the trip, use the Christmas guide to check the published end date and closed nights.", links: [
        { href: "/christmas-in-florida", label: "Christmas lights and holiday outings" },
        { href: "/florida-events/january", label: "Florida events in January 2027", endsOn: "2027-01-31" }
      ] }
    ],
    checklist: ["Confirm that the listing is for December 31 of the year you intend to visit.", "Check the event's local time zone and the difference between early and midnight countdowns.", "Compare the full ticket inclusions and arrange transport before the night begins."]
  },
  {
    // 2026-11-27 (owner: build Valentine's in Florida early so it can rank).
    // Promoted in the footer until Presidents Day, the end of the weekend.
    slug: "valentines-day-in-florida", label: "Valentine's Day in Florida", accent: "#fda4af",
    endsOn: "2027-02-15",
    title: "Valentine's Day in Florida 2027: Romantic Ideas",
    description: "Plan Valentine's Day 2027 in Florida: sunset cruises, date ideas to book, Valentine's weekend events and where to eat across Florida.",
    intro: "Valentine's Day 2027 is Sunday, February 14, and Presidents Day on Monday makes it a three day weekend for many. Choose your area, then pick a sunset on the water, a dinner for two and one event to round out the weekend.",
    sections: [
      { id: "dinner", title: "Book a Valentine's dinner early", text: "Decide on the night first: Saturday dinner, Sunday brunch or a Sunday sunset table. Ask whether the restaurant serves a set Valentine's menu, what it costs per person and whether a deposit is needed. Wayfind ranks restaurants by city so you can shortlist two or three and book the one with a table.", links: [
        { href: "/restaurants/tampa", label: "Restaurants in Tampa" },
        { href: "/restaurants/orlando", label: "Restaurants in Orlando" },
        { href: "/restaurants/miami", label: "Restaurants in Miami" },
        { href: "/restaurants/sarasota", label: "Restaurants in Sarasota" },
        { href: "/restaurants/st-augustine", label: "Restaurants in St. Augustine" }
      ] },
      { id: "sunset", title: "A sunset on the water", text: "A sunset cruise, sail or kayak is the classic Florida date. Check the departure time against that day's sunset, what drinks are included and whether the boat is private or shared. Evenings on the water in February can be cool, so bring a layer.", links: [
        { href: "/best-beaches/tampa", label: "Best beaches around Tampa Bay for sunset" },
        { href: "/best-beaches/manatee-sarasota", label: "Best beaches in Sarasota and Manatee" }
      ] },
      { id: "weekend-events", title: "Valentine's weekend events", text: "Art festivals, food festivals and fairs run across Florida on Valentine's weekend. Check the organizer's hours and parking before you go, and pair a daytime festival with dinner nearby so the evening stays relaxed.", links: [
        { href: "/florida-events", label: "Every upcoming Florida event" }
      ] },
      { id: "getaway", title: "A Valentine's getaway weekend", text: "With Monday off for many, a two night trip works well. Pick one base, such as St. Augustine, Key West or a Gulf beach town, and plan one booked experience and one dinner. Book the hotel early: February is peak season in most of Florida.", links: [
        { href: "/restaurants/st-augustine", label: "Restaurants in St. Augustine" },
        { href: "/restaurants/naples", label: "Restaurants in Naples" },
        { href: "/spring-break-in-florida", label: "Spring break 2027 in Florida" }
      ] }
    ],
    checklist: ["Valentine's Day 2027 is Sunday, February 14; Presidents Day is Monday, February 15.", "Book dinner and any sunset tour before you book anything else that weekend.", "Check each listing's price, start time and what is included before paying."]
  }
];

/** Hubs worth promoting today. Fall follows its annual display window; pages remain accessible. */
export function activeSeasonalHubs(hubs = SEASONAL_SEARCH_HUBS, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today || "")) throw new Error("activeSeasonalHubs requires an Eastern calendar date");
  return hubs.filter((hub) => (!hub.endsOn || hub.endsOn >= today)
    && (hub.slug !== "fall-in-florida" || fallSkinLive(today)));
}

export function seasonalSearchHub(slug) {
  return SEASONAL_SEARCH_HUBS.find((hub) => hub.slug === slug) || null;
}

export function seasonalSearchSections(hub, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today || "")) throw new Error("seasonalSearchSections requires an Eastern calendar date");
  return hub.sections.map((section) => ({ ...section, links: section.links.filter((link) => !link.endsOn || link.endsOn >= today) }));
}

export function seasonalHubsForGuide(slug) {
  const direct = "/guides/" + slug;
  const canonical = seoRedirectDestination(direct) || direct;
  return SEASONAL_SEARCH_HUBS.filter((hub) =>
    hub.sections.some((section) => section.links.some((link) => link.href === direct || link.href === canonical))
  );
}
