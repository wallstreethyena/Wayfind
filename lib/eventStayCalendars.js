// Server only. A single schedule note may mix public dates with school
// sessions, side activities or closures. These are reviewed visitor dates
// for the named editions, never ticket or hotel availability. Dates attached
// directly to an event take precedence. Reviewed December 14, 2026.
import { addDays } from "./eventReminderCore.js";

const dec = (...numbers) => numbers.map(n => "2026-12-" + String(n).padStart(2, "0"));
function run(first, last, closed = []) {
  const days = [];
  for (let day = first; day <= last; day = addDays(day, 1)) {
    if (!closed.includes(day)) days.push(day);
  }
  return days;
}

const holidayClosures = dec(24, 25, 31);
const selbyLights = run("2026-12-05", "2027-01-03", holidayClosures); // selby.org added Jan 3 (read 2026-12-31)
const naplesLights = run("2026-11-27", "2027-01-03", holidayClosures);
const universalHolidays = run("2026-11-14", "2027-01-03");
const mckee = run("2026-11-29", "2027-01-02", [...holidayClosures, "2027-01-01"]);
// Re-read 2026-12-25: closed Christmas Eve (Thu Dec 24); open Dec 4-6, Dec 11-23, and Dec 25-27.
const portCharlotte = [...dec(4, 5, 6), ...run("2026-12-11", "2026-12-27", ["2026-12-24"])];
// Re-read 2026-12-24: Dec 28 added, Dec 14 canceled for weather.
const heathcote = dec(4, 5, 6, 11, 12, 13, 18, 19, 20, 26, 27, 28);
const weekday = d => new Date(d + "T12:00:00Z").getUTCDay();
const ben = [
  ...run("2026-11-04", "2026-12-20").filter(d => ![1, 2].includes(weekday(d))),
  ...run("2026-12-21", "2027-01-03"),
];

const calendars = new Map(Object.entries({
  // Garden calendars. The dark dates are exclusions, not the schedule.
  // flamingogardens.org/winter-wonderland/ • selby.org/events/lights-in-bloom-2026/
  // naplesgarden.org/series/johnsonville-night-lights-in-the-garden/
  // mckeegarden.org/events/jungle-lights/ • heathcotebotanicalgardens.org/garden-of-lights-2/
  "winter-wonderland-flamingo-gardens-davie-2026": run("2026-11-21", "2026-12-30", ["2026-11-26", ...dec(24, 25)]),
  "selby-gardens-lights-in-bloom-2026": selbyLights,
  "selby-lights-in-bloom-2026": selbyLights,
  "naples-botanical-garden-night-lights-2026": naplesLights,
  "naples-night-lights-2026": naplesLights,
  "mckee-jungle-lights-2026": mckee,
  "mckee-jungle-lights-vero-beach-2026": mckee,
  "heathcote-garden-of-lights-2026": heathcote,
  "garden-of-lights-heathcote-fort-pierce-2026": heathcote,

  // The nightly display has its own calendar, independent of carriages,
  // Elf Night, Santa, circus performances or live entertainment.
  "utc-holidays-2026": run("2026-11-14", "2027-01-03"), // utcsarasota.com/event/holidays-at-utc-home-for-the-holidays/
  "holiday-light-display-dorothy-b-oven-park-2026": run("2026-11-26", "2027-01-01"), // visittallahassee.com/events/holiday-light-display-at-dorothy-b-oven-park/
  "season-of-glow-cityplace-2026": run("2026-11-14", "2026-12-31"), // cityplace.com/west-palm-beach-events/nightly-snowfall
  "enchanted-holiday-experience-port-charlotte-2026": portCharlotte, // enchantedholidayexperience.com
  "enchanted-holiday-experience-port-charlotte-2026-christmas": portCharlotte,
  // Bonus dates Dec 26 & 27; closed Dec 24 & Dec 25; Dec 28-30 VR is separate, not a lights extension.
  "wec-winter-wonderland-2026": ["2026-11-27", "2026-11-28", "2026-11-29", ...dec(2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22, 23, 26, 27)], // worldequestriancenter.com/ocala-fl/events/winter-wonderland-2/
  // thebenevents.com/event-details/winter-wonderland-at-the-ben-west-palm-2026
  "winter-wonderland-at-the-ben-west-palm-beach-2026": ben,
  "the-ben-winter-wonderland-2026": ben,
  "delray-beach-100-ft-christmas-tree-holiday-village-2026": [...dec(3, 4, 5, 6, 10, 11, 12, 13), ...run("2026-12-17", "2026-12-27")], // delraybeachfl.gov/our-city/things-to-do/100-ft-christmas-tree
  "weirsdale-cottom-farm-christmas-village-2026": [...dec(4, 5, 6), ...run("2026-12-11", "2026-12-24")], // eventbrite.com/e/2000483410733
  "lights-4-hope-drive-thru-light-show-2026": ["2026-11-27", "2026-11-28", "2026-11-29", ...dec(4, 5, 6, 11, 12, 13, 18, 19, 20, 21, 22, 23, 26, 27)], // lights4hope.org/about/

  // Dated performances, public tours and brunches.
  "baytowne-grinchmas-2026": dec(11, 18), // baytownewharf.com/what_to_do.php?month=12
  "merry-in-mizner-2026": dec(8, 15), // myboca.us/2074/Merry-in-Mizner
  "yacht-starship-tampa-santa-brunch-cruise-2026": dec(13, 20), // yachtstarship.com/event/tampa-santa-brunch-cruise/
  "galuppis-christmas-character-brunch-2026": dec(6, 20, 22), // galuppis.com/kids-events/
  "firstcoastnutcracker-jaxsymphony-2026": dec(18, 19, 20), // my.jaxsymphony.org/nutcracker-26 (public performances)
  "villa-zorayda-candlelight-2026": ["2026-11-28", ...dec(4, 5, 8, 11, 12, 14, 18, 19, 21, 26, 28, 30), "2027-01-02"], // villazorayda.com/holidaytours/
  "christmas-survival-guide-winter-park-playhouse-2026": run("2026-11-20", "2026-12-20").filter(d => [0, 4, 5, 6].includes(weekday(d))), // winterparkplayhouse.org/2627Series.html
  "tamparep-miracle-on-34th-street-2026": dec(3, 4, 5, 6, 10, 11, 12, 13, 17, 18, 19, 20, 23), // tamparep.org/miracle/
  "seminolegulf-northpolenoir-fortmyers-2026": [...run("2026-11-18", "2026-11-22"), "2026-11-25", ...run("2026-11-27", "2026-11-29"), ...dec(2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 23)], // semgulf.com/murder-mysteries/
  "kirby-family-farm-christmas-train-2026": ["2026-11-27", "2026-11-28", ...dec(4, 5, 11, 12, 18, 19, 20, 21, 22, 23, 26)], // kirbyfarm.com/the-christmas-express
  "the-wonderland-of-lights-2026": [...dec(3, 4, 5, 6, 10, 11, 12, 13), ...run("2026-12-17", "2026-12-27")], // thewonderlandoflights.com/locationsoverview
  "christmas-experience-ancient-city-farmstead-st-augustine-2026": dec(12, 13, 18, 19, 20, 21, 22), // ancientcitychristmas.com
  "conch-train-holiday-lights-tour-2026": [...dec(8, 9, 11, 12, 13, 14), ...run("2026-12-16", "2026-12-27")], // conchtourtrain.com/key-west-christmas-holiday-tours/
  "st-pete-santa-in-the-park-2026": dec(12, 13, 18, 19, 20, 21, 22, 23), // stpeteparksrec.org/programs___events/events/holidayevents.php
  "oh-what-fun-holiday-festival-lake-nona-2026": dec(4, 5, 6, 11, 12, 13, 18, 19, 20), // orlando.gov/Events/Oh-What-Fun-Holiday-Festival
  "flagler-museum-holiday-evening-tours-2026": dec(18, 19, 20, 21, 22, 23, 26, 27), // flaglermuseum.org/programs/holidays-at-whitehall
  "hoggetowne-medieval-faire-2027": ["2027-01-16", "2027-01-17", "2027-01-22", "2027-01-23", "2027-01-24"], // hoggetownemedfaire.com
  "florida-keys-latin-festival-2027": ["2027-03-20", "2027-03-21"], // floridakeyslatinfestival.com
  "south-gulf-coast-florida-vintage-market-days-2027": run("2027-01-29", "2027-01-31"), // vintagemarketdays.com/market/south-gulf-coast-florida/
  "vero-beach-blues-festival-2027": ["2027-02-27", "2027-02-28"], // verobluesfest.com

  // Visit dates left in these runs as of December 14. A field trip, an
  // appointment or an exhibition in a closed museum is not a public visit.
  "a-dickens-christmas-appleton-museum-2026": run("2026-11-07", "2027-01-10", ["2026-11-26", "2026-12-25", "2027-01-01"]).filter(d => weekday(d) !== 1), // appletonmuseum.org/visit/plan-your-visit/
  "hidden-cypress-farm-christmas-2026": run("2026-11-21", "2026-12-24").filter(d => weekday(d) !== 1), // hiddencypressfarm.com/activities/christmas-lights-display
  "asolo-wonderful-life-2026": [...dec(15, 16, 17, 18, 19, 20, 22, 23, 24, 26, 27, 29, 30, 31), "2027-01-01", "2027-01-02", "2027-01-03"], // asolorep.org/show/wonderful-life-live-radio-play/
  "charlie-brown-christmas-orlando-family-stage-2026": dec(18, 19, 20, 21, 22, 26, 27), // orlandofamilystage.com/show/a-charlie-brown-christmas/
  "fst-blunderful-life-2026": dec(19), // visitsarasota.com/events-festivals/its-blunderful-life-0
  "fst-deck-the-halls-2026": dec(19, 20), // visitsarasota.com/events-festivals/deck-halls-1
  // Published runs without a complete, confirmed remaining service calendar.
  "gainesville-hippodrome-christmas-carol-2026": [],
  "titusville-playhouse-christmas-carol-2026": [],

  // The ordinary range alone cannot validate a chosen day. For these
  // editions the source explicitly includes every day of the stated run.
  "allison-christmas-spectacular-2026": run("2026-11-26", "2027-01-01"), // www.allisonchristmasspectacular.com/schedule.html
  "candy-cane-lane-mccarty-park-2026": run("2026-12-05", "2026-12-20"), // www.talgov.com/parks/winter_festival
  "christmas-reflections-defuniak-springs-2026": run("2026-11-27", "2026-12-31"), // www.defuniaksprings.net/1097/Christmas-Reflections
  "fantasy-lights-festival-palm-coast-2026": run("2026-11-28", "2026-12-30"), // www.palmcoast.gov/events/home/details/starlight-parade
  "fishermens-village-holiday-festival-of-lights-2026": run("2026-11-15", "2026-12-31"), // www.fishermensvillage.com/event/holiday-festival-of-lights-2026-11-15
  "holiday-fantasy-of-lights-2026": run("2026-11-21", "2027-01-02"), // holidaylightsdrivethru.com/tickets
  "holiday-history-home-tour-bok-tower-2026": run("2026-11-27", "2027-01-10"), // boktowergardens.org/events/
  "holiday-lights-florida-botanical-gardens-2026": run("2026-11-27", "2027-01-03"), // flbgfoundation.org/holiday-lights
  "luminary-green-park-holiday-projection-orlando-2026": run("2026-11-26", "2027-01-08"), // www.orlando.gov/Events/Luminary-Green-Park-Holiday-Projection-2026
  "magic-of-lights-daytona-2026": run("2026-11-20", "2027-01-02"), // magicoflights.com/daytona
  "misfit-bar-wink-wink-holiday-2026": run("2026-11-13", "2026-12-31"), // www.winkwinkmodernlounge.com/misfit
  "palma-sola-winter-nights-2026": run("2026-12-17", "2026-12-20"), // palmasolabp.org/winter-nights-under-the-lights-dec-17-20-26/
  "pensacola-christmas-market-2026": run("2026-12-14", "2026-12-23"), // pensacolachristmasmarket.com/
  "pensacola-downtown-first-city-lights-2026": run("2026-11-05", "2027-01-16"), // visitpensacola.com/events/signature-events/
  "st-andrews-oaks-by-the-bay-lighting-2026": run("2026-11-27", "2027-01-02"), // panamacity.gov/Calendar.aspx?EID=7733
  "pslinlights-at-the-port-2026": run("2026-11-27", "2026-12-31"), // www.cityofpsl.com/Government/Your-City-Government/Departments/Communications/Community-Engagement/PSLinLights/PSLinLights-at-The-Port
  "ripleys-christmas-park-hialeah-2026": run("2026-11-12", "2027-01-03"), // ripleyschristmaspark.com/pageserver/faq
  "st-augustine-nights-of-lights-2026": run("2026-11-21", "2027-01-18"), // www.visitstaugustine.com/event/nights-lights
  "suwannee-lights-2026": run("2026-11-24", "2026-12-30"), // www.suwanneelights.com/
  "tampa-bay-festival-of-lights-dover-2026": run("2026-11-26", "2026-12-27"), // www.hillsboroughcountyfair.com/events/2026/fol-2026-fol
  "celebration-now-snowing-2026": run("2026-11-28", "2026-12-31"), // celebrationtowncenter.com/events/now-snowing-nightly-2026
  "old-town-trolley-nol-2026": run("2026-11-22", "2027-01-18"), // www.visitstaugustine.com/event/old-town-trolleys-famous-nights-lights-tour
  "ripleys-red-train-nol-2026": run("2026-11-22", "2027-01-18"), // www.visitstaugustine.com/event/ripleys-red-trains-nights-lights-tours
  "florida-water-tours-nol-2026": run("2026-11-21", "2027-01-18"), // www.visitstaugustine.com/event/florida-water-tours-nights-lights-tours
  "baytowne-nights-of-lights-2026": run("2026-12-01", "2026-12-31"), // baytownewharf.com/what_to_do.php?month=12
  "cityplace-wpb-nightly-snowfall-2026": run("2026-11-14", "2026-12-31"), // www.cityplace.com/west-palm-beach-events/nightly-snowfall
  "ergle-christmas-tree-farm-2026": run("2026-11-14", "2026-12-20"), // www.ergletrees.com/
  "cape-san-blas-bayside-holiday-trail-of-lights-2026": run("2026-12-05", "2027-01-03"), // www.floridastateparks.org/events/bayside-winter-wonderland-trail-lights
  "sopchoppy-charlie-brown-christmas-concert-2026": run("2026-12-19", "2026-12-20"), // www.sopchoppyevents.com/events/vince-guaraldis-a-charlie-brown-christmas-2026-12-19-19-00

  // Reviewed daily displays and existing explicit daily or nightly schedules.
  "christmas-at-gaylord-palms-2026": run("2026-11-13", "2027-01-03"),
  "deck-the-chairs-jacksonville-beach-2026": run("2026-11-27", "2027-01-01"), // www.deckthechairs.org/contact-us
  "enchanted-forest-of-trees-clermont-2026": run("2026-11-21", "2027-01-02"),
  "epcot-international-festival-of-the-holidays-2026": run("2026-11-27", "2026-12-30"), // disneyparksblog.com/wdw/epcot-festival-of-the-holidays-dates-details/
  "fort-pierce-holiday-lights-spectacular-2026": run("2026-12-06", "2027-01-08"),
  "holiday-lights-in-largo-central-park-2026": run("2026-11-26", "2027-01-03"),
  "king-fisher-christmas-light-canal-cruise-2026": run("2026-12-01", "2026-12-31"),
  "kissimmee-festival-of-lights-2026": run("2026-11-28", "2027-01-06"),
  "parade-of-trees-green-cove-springs-2026": run("2026-12-01", "2026-12-31"),
  "symphony-in-lights-wiregrass-2026": run("2026-11-15", "2026-12-31"), // www.theshopsatwiregrass.com/event/32537-symphony-in-lights
  "epcot-candlelight-2026": run("2026-11-27", "2026-12-30"), // disneyparksblog.com/wdw/epcot-festival-of-the-holidays-dates-details/
  "wdw-holiday-season-2026": run("2026-11-13", "2027-01-06"),
  "disney-springs-christmas-tree-stroll-2026": run("2026-11-11", "2027-01-03"),
  "staug-tasting-tours-santa-ride-2026": run("2026-11-21", "2026-12-24"),
  "seaside-photos-with-santa-2026": run("2026-12-12", "2026-12-20"), // seasidefl.com/christmas-seaside/
  "stranahan-victorian-christmas-2026": run("2026-12-16", "2026-12-20"),
  "key-west-harbor-walk-of-lights-2026": run("2026-11-25", "2026-12-31"),
  "merritt-island-light-up-magnolia-2026": run("2026-12-05", "2026-12-31"), // www.fbcmi.com/lightupmagnolia
  "bonita-holiday-in-the-park-stroll-2026": run("2026-12-01", "2027-01-01"),
  "gasparilla-inn-12-days-of-christmas-2026": run("2026-12-19", "2026-12-31"),
  "st-pete-holiday-lights-displays-2026": run("2026-11-28", "2027-01-01"),
  "caribe-royale-chocolate-wonderland-2026": run("2026-11-23", "2027-01-02"), // www.cariberoyale.com/holiday-events-orlando

  // The organizers exclude particular closed days inside these runs.
  "christmas-market-grande-lakes-orlando-2026": run("2026-11-25", "2027-01-02", ["2026-12-07", "2026-12-08"]), // www.grandelakes.com/christmas-market
  "christmas-wonderland-at-tropical-park-2026": run("2026-11-12", "2027-01-03", ["2026-11-16", "2026-11-30", "2026-12-07"]), // miamiwonderland.com/faqs/
  "colorful-christmas-crayola-experience-orlando-2026": run("2026-11-21", "2027-01-03", ["2026-12-25"]), // www.crayolaexperience.com/orlando/plan-your-visit/hours
  "christmas-palace-hialeah-gardens-2026": run("2026-11-01", "2027-01-06", ["2026-12-25"]), // thechristmaspalace.com/pages/miami-location

  // Named service dates. Only Orlando’s performance is at the Orlando point.
  "ballet-pensacola-nutcracker-2026": dec(18, 19, 20), // www.pensacolasaenger.com/event/ballet-pensacolas-nutcracker/
  "grinch-musical-kravis-center-west-palm-beach-2026": dec(22, 23, 24, 26, 27), // www.kravis.org/events/how-the-grinch-stole-christmas/
  "irish-christmas-in-america-orlando-2026": dec(15, 16), // www.drphillipscenter.org/group-tickets-njnf
  "santas-wonderland-festival-2026": dec(19, 20),
  "south-brooksville-avenue-christmas-stroll-2026": dec(18, 19), // floridasadventurecoast.com/e/the-fifth-annual-south-brooksville-avenue-christmas-stroll-6aa94c56f4f53a064b237da1/
  "orlando-phil-messiah-2026": dec(16), // orlandophil.org/event/handels-messiah/
  "wekiva-island-winter-wonderland-2026": dec(14, 16, 17, 18, 19, 20, 21, 24, 25), // wekivaisland.com/winter-wonderland/
  "florida-ballet-nutcracker-2026": dec(18, 19, 20), // floridaballet.org/thenutcracker
  "cocoa-village-hot-cocoa-holidays-2026": dec(18), // visitcocoavillage.com/events/volunteer
  "breakers-christmas-dining-2026": dec(24, 25), // thebreakers.com/special-offers/dining-events
  "evermore-christmas-2026": dec(24, 25, 26), // evermoreresort.com/experiences/christmas-at-evermore
  "classic-christmas-candlelight-jupiter-2026": dec(17, 18), // www.jupitertheatre.org/productions/classic-christmas-by-candlelight
  "gulf-breeze-christmas-zoobilee-2026": dec(19, 20), // gbzoo.com/event/christmas-zoobilee/
  "newberry-spirit-of-the-horse-christmas-show-2026": dec(18, 19, 20),
  "alva-sanctuary-christmas-magic-and-smores-2026": dec(25, 26),
  "fernandina-how-the-big-band-stole-christmas-2026": dec(18, 19, 20),

  // Rechecked against the operators' public calendars and date selectors.
  "universal-orlando-holidays-2026": universalHolidays, // universalorlando.com/web/en/us/things-to-do/events/holidays-at-universal
  "universal-holidays-2026": universalHolidays,
  "universal-studios-holiday-parade-2026": universalHolidays, // universalorlando.com/web/en/us/things-to-do/events/universals-holiday-parade
  "islands-adventure-grinchmas-2026": universalHolidays, // universalorlando.com/web/en/us/holidays/islands-of-adventure
  "titusville-pritchard-house-victorian-christmas-2026": run("2026-12-01", "2026-12-31"), // pritchardhouse.com/events/2612-Christmas-Tours.pdf (appointments)
  "babcock-ranch-holiday-lit-path-2026": dec(25), // babcockranch.com: Hometown Holidays rink 3–10 p.m.
  "nightgarden-fairchild-2026": run("2026-12-14", "2027-01-03"), // fairchildgarden.org/events/nightgardenatfairchild/ links Fever plan 803732
  "luminosa-jungle-island-miami-2026": run("2026-12-14", "2027-01-10"), // luminosamiami.com links Fever plan 788189
  "margaritaville-orlando-hot-chocolate-bar-2026": run("2026-12-01", "2026-12-31"), // resort event-calendar/ical daily recurrence

  // Season-only, appointment-only or unclear service days. Keep the area link undated.
  "berry-farm-winter-festival-2026": [],
  "holiday-house-and-stroll-fort-myers-2026": [],
  "santa-workshop-icon-park-2026": [],
  "winter-village-tampa-2026": [],
  "winter-wonderland-st-augustine-secret-garden-2026": [],
  "homestead-winter-wonderland-2026": [],
  "marges-specialties-christmas-2026": [],
  "disney-days-of-christmas-shop-2026": [],
  "wob-brandon-christmas-pop-up-2026": [],
}));

export function reviewedStayDates(event) {
  // A research listing folded into a wf_events page (CHRISTMAS_DB_RESEARCH_IDS)
  // keeps its reviewed calendar through the research id the merge carries
  // (December 25, 2026 duplicate sweep: the Conch Tour Train page lost its nights).
  return calendars.get(event.slug) || calendars.get(event.event_id) || (event.christmas_research_id && calendars.get(event.christmas_research_id)) || null;
}
