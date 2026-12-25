// Owner-requested date recheck, December 16, 2026 (Gabe: "get it rechecked right now").
// Every upcoming Christmas listing that the site shows from data/christmas-2026-research.json
// was rechecked against its organizer, venue, city or tourism page on this day. This file holds
// only what that recheck changed: dates, times, run status and the check day. It is applied
// after CHRISTMAS_RESEARCH_UPDATES_2026 in lib/christmasResearch.js (visitFacts merged, not
// replaced). Evidence for each row (tier, host, dated quote): the event-truth task notes for
// December 16, 2026. Rows the recheck could not prove for 2026 move to the watchlist state,
// which keeps their pages up but honestly labelled and out of the listings.
const CHECKED = "2026-12-16";
const RECHECKED_DEC25 = "2026-12-25";
const miracleLocations = "https://www.miraclepopup.com/locations-2026";
const WEC_2026_NIGHTS = [
  "2026-11-27", "2026-11-28", "2026-11-29",
  "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06",
  "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13",
  "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
  "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-26", "2026-12-27",
];
const PORT_CHARLOTTE_2026_DATES = [
  "2026-12-04", "2026-12-05", "2026-12-06",
  "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15",
  "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
  "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-25", "2026-12-26", "2026-12-27",
];

export const CHRISTMAS_RESEARCH_RECHECK_2026_12_16 = Object.freeze({
  // Claimed by wf_events rows: the research dates are what the page shows, so they must match.
  // Rechecked Dec 25, 2026: final bonus dates are Sat Dec 26 & Sun Dec 27 (special event pricing
  // $14 advance / $16 day-of, tax & fees included, prices may vary; ages 4 & under free; closed
  // Dec 24 & Dec 25; Santa ended Dec 23; Dec 28-30 VR is separate, not a lights extension).
  "ocala-wec-winter-wonderland-2026": {
    last_checked: RECHECKED_DEC25,
    end_date: "2026-12-27",
    schedule: "Closed Dec 24 and Dec 25. Final bonus dates are Sat Dec 26 and Sun Dec 27 (special event dates): admission 3 to 9 PM, lights and bonus entertainment 5 to 9 PM ET. Santa visits ended Dec 23. Separate Dec 28 to 30 VR rides are not a lights extension",
    times: "Admission 3:00 PM to 9:00 PM; lights and bonus entertainment 5:00 PM to 9:00 PM ET",
    price: "Dec 26 and 27 special event dates: $14 advance / $16 day-of per person (tax and fees included, prices may vary); ages 4 and under free",
    why: "Over four million lights across the World Equestrian Center Grand Plaza on bonus nights Dec 26 and 27. Admission opens at 3 PM, with lights and bonus entertainment 5 to 9 PM; Santa visits ended Dec 23.",
    visitFacts: {
      select_nights: true,
      occurrence_dates: WEC_2026_NIGHTS,
      santa_end_date: "2026-12-23",
      price_min: 14,
      price_max: 16,
      schedule_note: "Closed Dec 24 and Dec 25. Final bonus dates are Sat Dec 26 and Sun Dec 27 (special event dates): admission 3 to 9 PM, lights and bonus entertainment 5 to 9 PM ET. Santa visits ended Dec 23. Separate Dec 28 to 30 VR rides are not a lights extension.",
      card_hook: "Over four million lights across the World Equestrian Center Grand Plaza on bonus nights Dec 26 and 27. Admission opens at 3 PM, with lights and bonus entertainment 5 to 9 PM; Santa visits ended Dec 23.",
      editorial_summary: null,
      why_go: "Walk four million twinkling lights across the Grand Plaza on the Dec 26 and 27 bonus weekend. Admission is $14 advance or $16 day-of per person (taxes and fees included; actual prices may vary), ages 4 and under enter free, and general parking is free. Santa visits ended Dec 23, and the Dec 28 to 30 VR experience is sold separately rather than as a lights extension.",
      parking_tip: "General and accessible parking at World Equestrian Center Ocala is complimentary; paid VIP parking is also offered.",
    },
  },
  "pinecrest-gardens-nights-of-lights-2026": {
    last_checked: CHECKED,
    end_date: "2026-12-27",
    // Worded without "select" so the night parser does not read only Dec 4 and Dec 27 as the run.
    schedule: "On chosen nights from December 4 through December 27. Tickets are date specific, so check the ticket calendar for open nights",
    visitFacts: { select_nights: true },
  },
  "fort-myers-holiday-house-stroll-2026": {
    last_checked: CHECKED,
    end_date: "2026-12-17",
    schedule: "Holiday House runs Tuesday Dec 1 to the closing on Thursday Dec 17. Downtown window decorations run from November until after Christmas; the Davis Art Center display runs Nov 27 to Dec 25",
  },

  // Research-only listings: dates or times the organizer changed or published.
  "seaside-photos-with-santa-2026": {
    last_checked: CHECKED, start_date: "2026-12-05", end_date: "2026-12-23",
    schedule: "Dec 5, 6 and 12 to 18 from 4 to 6 PM; Dec 19 to 23 from 4 to 7 PM",
    times: "4:00 PM to 6:00 PM CT (to 7 PM Dec 19 to 23)",
  },
  "light-up-sistrunk-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-12-04", end_date: "2026-12-04",
    schedule: "Friday Dec 4, 2026", times: "5 PM to 8 PM ET",
  },
  "inverness-light-up-liberty-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-12-05", end_date: "2026-12-05",
    schedule: "Saturday Dec 5, 2026 at Liberty Park", times: "5 PM to 8 PM ET",
  },
  "miracle-barmezzo-stpete-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-23", end_date: "2026-12-31",
    overnight: true, schedule: "Nightly Nov 23 to Dec 31", times: "Mon to Thu 5 PM to midnight; Fri 5 PM to 2 AM; Sat noon to 2 AM; Sun noon to midnight",
    official_url: miracleLocations,
  },
  "winter-park-christmas-cruise-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-30", end_date: "2026-12-18",
    schedule: "Select nights: Mon Nov 30, Mon Dec 7, Wed Dec 9, Fri Dec 11, Mon Dec 14, Wed Dec 16 and Fri Dec 18",
    times: "Departs 6:30 PM sharp ET; check in by 6:15 PM",
    visitFacts: { select_nights: true, occurrence_dates: ["2026-11-30", "2026-12-07", "2026-12-09", "2026-12-11", "2026-12-14", "2026-12-16", "2026-12-18"] },
  },
  "doncesar-christmas-brunch-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-12-25", end_date: "2026-12-25",
    schedule: "Christmas Day brunch, Friday Dec 25, 2026; hours not published",
  },
  "miracle-at-the-daytrader-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-23", end_date: "2026-12-31",
    schedule: "Daily Nov 23 to Dec 31", times: "11 AM to 9 PM CT", official_url: miracleLocations,
  },
  "miracle-sidecar-san-marco-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-23", end_date: "2026-12-31",
    overnight: true, schedule: "Daily Nov 23 to Dec 31", times: "3 PM to 2 AM daily", official_url: miracleLocations,
  },
  "utc-rink-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-18", end_date: "2027-01-03",
    schedule: "Nov 18 to Jan 3; hours change by day", official_url: "https://utcsarasota.com/holidays/the-rink/",
  },
  "san-marco-luminaria-2026": { last_checked: CHECKED, times: "6 PM ET" },
  "bok-tower-holidays-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-27", end_date: "2027-01-10",
    schedule: "Holiday season Nov 27 to Jan 10. Carols and Carillon Dec 20 at 4 PM",
  },
  "key-west-holiday-historic-inn-tours-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-12-11", end_date: "2026-12-18",
    schedule: "Two nights: Friday Dec 11 and Friday Dec 18", times: "6:00 PM to 8:00 PM ET",
    visitFacts: { select_nights: true, occurrence_dates: ["2026-12-11", "2026-12-18"] },
  },
  "miracle-forgotten-tonic-staug-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-21", end_date: "2026-12-31",
    schedule: "Daily Nov 21 to Dec 31", times: "Sun to Thu 11 AM to 11 PM; Fri and Sat 11 AM to midnight", official_url: miracleLocations,
  },
  "miracle-at-sauvage-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-20", end_date: "2026-12-31",
    schedule: "Daily Nov 20 to Dec 31; hours vary by day", official_url: miracleLocations,
  },
  "key-west-harbor-walk-of-lights-2026": {
    last_checked: CHECKED, start_date: "2026-11-27",
    schedule: "Nightly from the lighting on Friday Nov 27 (moved from Thanksgiving eve) into the new year",
  },
  "titusville-pritchard-house-victorian-christmas-2026": {
    last_checked: CHECKED, end_date: "2026-12-31",
    schedule: "Victorian Christmas tours daily in December",
  },
  "manatee-pac-ibf-nutcracker-2026": { last_checked: CHECKED, schedule: "Tuesday Dec 22, two shows", times: "2:00 PM and 6:00 PM ET" },
  "chipley-christmas-fest-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-12-11", end_date: "2026-12-11",
    schedule: "Friday Dec 11, 2026 with the lighted parade at 5:30 PM",
  },
  "sippin-santa-nsb-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-27", end_date: "2027-01-03",
    schedule: "Nov 27 to Jan 3 at Outriggers Tiki Bar and Grille", official_url: "https://www.sippinsantapopup.com/locations-2026",
  },
  "cocoa-village-hot-cocoa-holidays-2026": {
    last_checked: CHECKED, end_date: "2026-12-23",
    schedule: "Nov 28 to Dec 23 with dated events: Sip and Shop Nov 28; Moonlight Music Dec 4; Hot Cocoa Crawl Dec 12 at noon; Holiday Bike Parade Dec 18 (check in 5 PM, ride 6:30 PM)",
  },
  // Rechecked Dec 25, 2026 directly on enchantedholidayexperience.com:
  // Circus ($20 adult, $12 kids 3-12, $35 VIP, under 2 free lap seat; Dec 25 6:30 PM, Dec 26 3:30 & 6:30 PM, Dec 27 3:00 PM only),
  // Trail of Lights ($20/car + fee, 6-9 PM nightly, separate ticket), Santa's Village (free entry, paid activities; Dec 25 6-9 PM,
  // Dec 26 3:30-9 PM, Dec 27 3-9 PM; Photos with Santa $20/family Dec 11-23 & Dec 25 6:30-8:30 PM; closed Dec 24).
  "enchanted-holiday-experience-port-charlotte-2026": {
    last_checked: RECHECKED_DEC25,
    schedule: "Closed Dec 24. Circus (separate ticket): Fri Dec 25 6:30 PM; Sat Dec 26 3:30 PM & 6:30 PM; Sun Dec 27 3:00 PM only. Trail of Lights (separate car pass): 6 to 9 PM nightly. Santa's Village (free entry, paid activities): Fri Dec 25 6 to 9 PM; Sat Dec 26 3:30 to 9 PM; Sun Dec 27 3 to 9 PM",
    times: "unannounced",
    price: "Santa's Village free entry (paid activities); Circus $20 adult, $12 kids 3 to 12, $35 VIP; Trail of Lights $20/car plus fee",
    why: "Three separate experiences at Charlotte County Fairgrounds through Dec 27: Big Top Holiday Circus ($20 adult, $12 kids 3 to 12, $35 VIP), drive-through Trail of Lights ($20/car plus fee), and free-entry Santa's Village (paid activities inside).",
    visitFacts: {
      occurrence_dates: PORT_CHARLOTTE_2026_DATES,
      santa_end_date: "2026-12-25",
      start_time: null,
      end_time: null,
      when_label: "Dec 4 to 6 and Dec 11 to 27, 2026 (closed Dec 24)",
      price_min: 12,
      price_max: 35,
      schedule_note: "Closed Dec 24. Circus (separate ticket): Fri Dec 25 6:30 PM; Sat Dec 26 3:30 PM & 6:30 PM; Sun Dec 27 3:00 PM only. Trail of Lights (separate car pass): 6 to 9 PM nightly. Santa's Village (free entry, paid activities): Fri Dec 25 6 to 9 PM; Sat Dec 26 3:30 to 9 PM; Sun Dec 27 3 to 9 PM.",
      card_hook: "Three separate experiences at Charlotte County Fairgrounds through Dec 27: Big Top Holiday Circus ($20 adult, $12 kids 3 to 12, $35 VIP), drive-through Trail of Lights ($20/car plus fee), and free-entry Santa's Village (paid activities inside).",
      editorial_summary: null,
      why_go: "Combine all three or pick one: drive the Trail of Lights ($20 per car plus ticket fee, 6 to 9 PM nightly), stroll free-entry Santa's Village for s'mores, petting zoo, vendors, and foam snow (activities inside are paid; Santa photos $20 per family Dec 11 to 23 and Dec 25, 6:30 to 8:30 PM), or book seats under the Big Top for the Enchanted Holiday Circus ($20 adult, $12 kids 3 to 12, $35 VIP; under 2 free lap seat).",
      parking_tip: "Parking is free at Charlotte County Fairgrounds, 2333 El Jobean Rd, Port Charlotte, FL 33948.",
      insider_tip: "Photos with Santa are $20 per family (one 4x6 print and digital copy) on Dec 11 to 23 and Dec 25, 6:30 to 8:30 PM in Santa's Village; no circus or Trail of Lights ticket is required. Circus children under 2 sit free on a lap. Circus and Trail of Lights are sold separately; confirm current ticket availability on the official site.",
    },
  },
  "miracle-on-main-tavares-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-13", end_date: "2027-01-03",
    schedule: "Nov 13 to Jan 3 at Crafted Concoctions", official_url: miracleLocations,
  },
  "jingle-bar-jacksonville-2026": { last_checked: CHECKED, start_date: "2026-12-15", times: "5:00 PM to 8:30 PM ET" },
  "bonita-christmas-eve-candlelight-2026": { last_checked: CHECKED, times: "6:00 PM to 8:00 PM ET" },
  "miracle-bonita-springs-naples-coastal-kitchen-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-27", end_date: "2026-12-31",
    schedule: "Daily Nov 27 to Dec 31", times: "12 PM to 8:30 PM ET", official_url: miracleLocations,
  },
  "mount-dora-tour-of-homes-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-12-11", end_date: "2026-12-13",
    schedule: "47th annual Holiday Tour of Homes, Dec 11 to 13, 2026",
  },
  "festival-of-giving-childrens-museum-treasure-coast-2026": {
    state: "confirmed_dated", last_checked: CHECKED, start_date: "2026-11-08", end_date: "2026-11-22",
    schedule: "The museum hosted the 3rd annual Festival of Giving from Nov 8 to Nov 22, 2026",
  },

  // Closed (the farm's own page, Dec 16): sold out of trees. The farm gives no
  // closing day, so no end date is invented. The schedule avoids the open run
  // words, so the listing reads as ended (end = start) and serves the ended page.
  "blue-acres-christmas-tree-farm-2026": {
    last_checked: CHECKED,
    schedule: "Opened Nov 20, 2026 and has now closed: the farm reports it sold out of Christmas trees for the year.",
  },

  // No organizer, venue, city or tourism page confirms a 2026 run: watchlist, not a listing.
  "key-west-waterfront-winter-wonderland-2026": { state: "recurring_unconfirmed", last_checked: CHECKED, exclusion_reason: "Dec 16, 2026 recheck: the official site would not load and every dated source is from 2024." },
  "wob-brandon-christmas-pop-up-2026": { state: "recurring_unconfirmed", last_checked: CHECKED, exclusion_reason: "Dec 16, 2026 recheck: only a listicle mentions it; no venue page confirms 2026." },
  "cocos-naughty-village-2026": { state: "recurring_unconfirmed", last_checked: CHECKED, exclusion_reason: "Dec 16, 2026 recheck: only a listicle mentions it; no venue page confirms 2026." },
  "santas-cove-morgans-cove-2026": { state: "recurring_unconfirmed", last_checked: CHECKED, exclusion_reason: "Dec 16, 2026 recheck: only a listicle mentions it; no venue page confirms 2026." },
  "high-springs-tree-lighting-2026": { state: "recurring_unconfirmed", last_checked: CHECKED, exclusion_reason: "Dec 16, 2026 recheck: the city lists it as the day after Thanksgiving with no 2026 date; the Dec 5 date was third party only." },
});

/** Apply the December 16 recheck to one merged research row (visitFacts merged, not replaced). */
export function withChristmasRecheck20261216(row) {
  const patch = row && CHRISTMAS_RESEARCH_RECHECK_2026_12_16[row.id];
  if (!patch) return row;
  const out = { ...row, ...patch };
  if (row.visitFacts || patch.visitFacts) out.visitFacts = { ...(row.visitFacts || {}), ...(patch.visitFacts || {}) };
  return out;
}
