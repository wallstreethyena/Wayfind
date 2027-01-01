// lib/verifiedEventCorrections2026.js: organizer-checked corrections for a few
// curated wf_events rows whose stored schedule left the reader with the wrong
// picture (event truth, Slack #ai-agent-handoffs, Dec 23, 2026).
//
//   - Downtown Sarasota Pineapple Drop: the row kept the city calendar's
//     multi-day listing window and no start time, so every card said "TBA" and
//     the detail page printed "Dec 29, 11 AM to Jan 1, 1 AM". The carnival
//     operator (Dreamland Amusements) and Visit Sarasota County both list the
//     Dec 31 block party and midway from 1 p.m. to 1 a.m., with Dec 31 unlimited
//     ride wristbands good only from 1 to 5 p.m. The city's Dec 16 announcement
//     lists the wider downtown celebration from 11 a.m.; that stays its own line
//     and is never presented as ride hours.
//   - Dave & Buster's Tampa: its own Fever listing gives the Dec 31 early family
//     session (4 to 7 p.m.) and the late 21+ session (9 p.m. to 1 a.m.).
//   - Light Up BSP: bonnetspringspark.com lists free parking outside the gates,
//     paid preferred parking inside, and park entry closing at 8 p.m.
//
// Applied in lib/curatedEvents.js reviewedEventRow, so browse cards, detail
// pages and reminders read the same occurrence. Each correction is keyed by slug
// AND the stored start_date, so a re-dated or re-used row is left alone.
// Facts the organizer does not state (Waterside admission, Predalina prices)
// are never added here.

export const VERIFIED_EVENT_CORRECTIONS_CHECKED_AT = "2026-12-27";

const hotWorksCalendar = "https://hotworks.org/events-hot-works/";
const CORRECTIONS = Object.freeze({
  // Jan 1, 2027: the old page returns 404. The organizer's public calendar
  // lists Sarasota on Apr 3 and 4. Coastland Center lists only Dec 5 and 6.
  // Keep the Naples permalink without declaring a cancellation or a move.
  "naples-fine-art-show-2027": {
    start_date: "2027-04-03",
    replaces: "https://hotworks.org/art-show/naples-fine-art-show-april-3-4-2027/",
    fields: {
      source_url: hotWorksCalendar, official_event_url: hotWorksCalendar, official_ticket_url: null,
      last_verified_at: "2027-01-01",
      schedule_pending: true, season_undated: true, when_label: "2027 dates unconfirmed",
      start_date: null, end_date: null, start_time: null, end_time: null, occurrence_dates: null,
      venue_pending: true, venue: null, address: null, lat: null, lng: null, place_id: null,
      is_free: null, admission_offer: null, price_kind: "unannounced", price_min: null, price_max: null,
      price_band: null, price_note: null, visit_cost: null, ticket_status: null,
      card_hook: "Hot Works has no confirmed 2027 Naples Fine Art Show on its public calendar. Check for a Naples listing before you make travel plans.",
      schedule_note: "The April 3 and 4 show on the Hot Works calendar is in Sarasota. Dates and admission for Naples are unconfirmed.",
      faq_where: "Naples, Florida. Hot Works has yet to confirm a venue for 2027",
      editorial_summary: null, why_go: "Check the city on the organizer’s calendar before choosing a show. Hot Works also runs art shows elsewhere in Florida.",
    },
  },
  "downtown-sarasota-new-years-eve-pineapple-drop-2026": {
    start_date: "2026-12-31",
    fields: {
      start_time: "13:00",
      end_date: "2027-01-01",
      end_time: "01:00",
      card_hook: "The free Dec 31 block party and carnival run from 1 p.m. to 1 a.m. The pineapple drops at midnight at Main Street and Lemon Avenue, followed by fireworks over the bayfront. Rides cost extra, and Dec 31 unlimited ride wristbands work only from 1 to 5 p.m.",
      schedule_note: "Thursday, Dec 31: the block party and carnival midway run from 1 p.m. to 1 a.m., with the pineapple drop at midnight and fireworks over the bayfront. Admission is free and rides are paid separately. Dec 31 unlimited ride wristbands work only from 1 to 5 p.m., although rides keep running later. The city's announcement lists the wider downtown celebration starting at 11 a.m. Guests under 18 need an adult 21 or older with them.",
      parking_tip: "The City of Sarasota suspends paid parking on Dec 31 and Jan 1, both on-street and in city garages. Posted time limits still apply. Temporary downtown road closures run Dec 29 through Jan 1, including portions of First Street, Pineapple Avenue, Central Avenue, Main Street, Lemon Avenue and Second Street.",
    },
  },
  "bradenton-alive-new-years-eve-celebration-2026": {
    start_date: "2026-12-31",
    fields: {
      start_time: "20:00",
      end_date: "2027-01-01",
      end_time: "00:30",
      card_hook: "The party runs from 8 p.m. to 12:30 a.m. Eastern, with fireworks planned at midnight. City Centre Parking Garage closes to drivers and pedestrians shortly before and during the fireworks.",
      schedule_note: "Thursday, Dec 31: Bradenton Alive lists the Old Main Street party from 8 p.m. to 12:30 a.m. Eastern. Fireworks are planned at midnight. Check admission with the organizer; free entry is not confirmed on Bradenton Alive's own page.",
      parking_tip: "City Centre Parking Garage closes to drivers and pedestrians shortly before and during the fireworks, so arrive early. The Gulf Islands Ferry's last standard ride from Bridge Street Pier to Bradenton Riverwalk is 8:30 p.m. No later New Year's Eve sailing is confirmed.",
      insider_tip: "Fireworks are planned at midnight. The city garage closes just before and during the show.",
    },
  },
  "fever-new-years-eve-at-dave-tampa-864995": {
    start_date: "2026-12-31",
    fields: {
      start_time: "16:00",
      card_hook: "Pick the early family session from 4 to 7 p.m. or the late session for ages 21 and older from 9 p.m. to 1 a.m., each with arcade play and food.",
      schedule_note: "Thursday, Dec 31: early family session from 4 to 7 p.m.; late session for ages 21 and older from 9 p.m. to 1 a.m.",
    },
  },
  "light-up-bsp-2026": {
    start_date: "2026-12-18",
    fields: {
      schedule_note: "Open 5 to 8 p.m. nightly through Dec 31, closed Dec 25. Entry to the park, including on foot, closes at 8 p.m., so arrive before then.",
      parking_tip: "Free parking is outside the gates at the Tree Lot and across the street, with no tram from those lots. Preferred parking inside the park is $10 per car, card only, or $12.19 prepaid online, and has no re-entry.",
    },
  },
  // Rechecked Dec 25, 2026 on enchantedholidayexperience.com: remove expired $6 Dec 17 opening-night
  // floor and distinguish Dec 25-27 Circus, Trail of Lights, and free-entry Santa's Village.
  "enchanted-holiday-experience-port-charlotte-2026": {
    start_date: "2026-12-04",
    fields: {
      end_date: "2026-12-27",
      start_time: null,
      end_time: null,
      occurrence_dates: [
        "2026-12-04", "2026-12-05", "2026-12-06",
        "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15",
        "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
        "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-25", "2026-12-26", "2026-12-27",
      ],
      price_min: 12,
      price_max: 35,
      card_hook: "Three separate experiences at Charlotte County Fairgrounds through Dec 27: Big Top Holiday Circus ($20 adult, $12 kids 3 to 12, $35 VIP), drive-through Trail of Lights ($20/car plus fee), and free-entry Santa's Village (paid activities inside).",
      editorial_summary: null,
      why_go: "Combine all three or pick one: drive the Trail of Lights ($20 per car plus ticket fee, 6 to 9 PM nightly), stroll free-entry Santa's Village for s'mores, petting zoo, vendors, and foam snow (activities inside are paid; Santa photos $20 per family Dec 11 to 23 and Dec 25, 6:30 to 8:30 PM), or book seats under the Big Top for the Enchanted Holiday Circus ($20 adult, $12 kids 3 to 12, $35 VIP; under 2 free lap seat).",
      schedule_note: "Closed Dec 24. Circus (separate ticket): Fri Dec 25 6:30 PM; Sat Dec 26 3:30 PM & 6:30 PM; Sun Dec 27 3:00 PM only. Trail of Lights (separate car pass): 6 to 9 PM nightly. Santa's Village (free entry, paid activities): Fri Dec 25 6 to 9 PM; Sat Dec 26 3:30 to 9 PM; Sun Dec 27 3 to 9 PM.",
      parking_tip: "Parking is free at Charlotte County Fairgrounds, 2333 El Jobean Rd, Port Charlotte, FL 33948.",
      insider_tip: "Photos with Santa are $20 per family (one 4x6 print and digital copy) on Dec 11 to 23 and Dec 25, 6:30 to 8:30 PM in Santa's Village; no circus or Trail of Lights ticket is required. Circus children under 2 sit free on a lap. Circus and Trail of Lights are sold separately; confirm current ticket availability on the official site.",
    },
  },
  // Rechecked Dec 25, 2026 on worldequestriancenter.com facts: final bonus nights are Sat Dec 26 &
  // Sun Dec 27 at special-event pricing ($14 advance / $16 day-of, tax & fees included, prices may
  // vary; ages 4 & under free; closed Dec 25; Santa ended Dec 23; Dec 28-30 VR is separate).
  "wec-winter-wonderland-2026": {
    start_date: "2026-11-27",
    fields: {
      end_date: "2026-12-27",
      select_nights: true,
      occurrence_dates: [
        "2026-11-27", "2026-11-28", "2026-11-29",
        "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06",
        "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13",
        "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
        "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-26", "2026-12-27",
      ],
      price_min: 14,
      price_max: 16,
      card_hook: "Over four million lights across the World Equestrian Center Grand Plaza on bonus nights Dec 26 and 27. Admission opens at 3 PM, with lights and bonus entertainment 5 to 9 PM; Santa visits ended Dec 23.",
      editorial_summary: null,
      why_go: "Walk four million twinkling lights across the Grand Plaza on the Dec 26 and 27 bonus weekend. Admission is $14 advance or $16 day-of per person (taxes and fees included; actual prices may vary), ages 4 and under enter free, and general parking is free. Santa visits ended Dec 23, and the Dec 28 to 30 VR experience is sold separately rather than as a lights extension.",
      schedule_note: "Closed Dec 24 and Dec 25. Final bonus dates are Sat Dec 26 and Sun Dec 27 (special event dates): admission 3 to 9 PM, lights and bonus entertainment 5 to 9 PM ET. Santa visits ended Dec 23. Separate Dec 28 to 30 VR rides are not a lights extension.",
      parking_tip: "General and accessible parking at World Equestrian Center Ocala is complimentary; paid VIP parking is also offered.",
    },
  },
  // Rechecked Dec 26, 2026 on wonderlandcircus.com/the-show: the stored note still listed the
  // Dec 17 to 24 week, so the page and the AI feed stopped at Christmas Eve. Remaining shows:
  // Dec 26, 28, 29 and 30 at 2 and 7 PM; Sun Dec 27 at 1 and 5 PM; Thu Dec 31 at 2 PM only;
  // final shows Sat Jan 2 at 2 and 7 PM (no Jan 1 or Jan 3 show listed). "Starts at: $20,
  // excluding tax".
  "wonderland-circus-sarasota-2026": {
    start_date: "2026-11-21",
    fields: {
      price_min: 20,
      schedule_note: "Select dates through Sat Jan 2. Remaining shows: Sat Dec 26, Mon Dec 28, Tue Dec 29 and Wed Dec 30 at 2 PM and 7 PM; Sun Dec 27 at 1 PM and 5 PM; New Year's Eve, Thu Dec 31, at 2 PM; final shows Sat Jan 2 at 2 PM and 7 PM. No show Jan 1. Tickets start at $20 before tax. Map pin is approximate (University Town Center).",
    },
  },
  // Broward Center lists the Dec 29 performance under Holiday Family Ball.
  "christmas-family-ball-fort-lauderdale-2026": {
    start_date: "2026-12-29",
    fields: { official_event_url: "https://www.browardcenter.org/events/detail/holiday-family-ball-2026" },
  },
  // Rechecked Dec 26, 2026 on browardcenter.org: two shows, Wed Dec 30 at 8 PM and Thu Dec 31 at
  // 9 PM, Lillian S. Wells Hall at The Parker, doors one hour before showtime. The stored row had
  // one 8 PM start for both nights, so the page read as an 8 PM show on Dec 31 too.
  "grahame-lesh-and-friends-fort-lauderdale-2026": {
    start_date: "2026-12-30",
    fields: {
      occurrence_dates: ["2026-12-30", "2026-12-31"],
      schedule_note: "Two shows: Wed Dec 30 at 8 PM and New Year's Eve, Thu Dec 31, at 9 PM. Doors open one hour before showtime.",
      when_line: "Wed, Dec 30 at 8 PM and Thu, Dec 31 at 9 PM, 2026",
      card_hook: "Grahame Lesh & Friends featuring The Wolfpack! play The Parker twice: Wed Dec 30 at 8 PM and New Year's Eve at 9 PM.",
    },
  },
});

/** The row with its organizer-checked correction applied, or the row unchanged. */
export function withVerifiedEventCorrections(row) {
  const fix = row && typeof row === "object" ? CORRECTIONS[row.slug] : null;
  if (!fix || row.start_date !== fix.start_date) return row;
  if (fix.replaces && (row.source_url !== fix.replaces || (row.official_event_url && row.official_event_url !== fix.replaces))) return row;
  return { ...row, ...fix.fields };
}

export const VERIFIED_EVENT_CORRECTION_SLUGS = Object.freeze(Object.keys(CORRECTIONS));
