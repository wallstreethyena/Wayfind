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

export const VERIFIED_EVENT_CORRECTIONS_CHECKED_AT = "2026-12-23";

const CORRECTIONS = Object.freeze({
  "downtown-sarasota-new-years-eve-pineapple-drop-2026": {
    start_date: "2026-12-31",
    fields: {
      start_time: "13:00",
      end_date: "2027-01-01",
      end_time: "01:00",
      card_hook: "The free Dec 31 block party and carnival run from 1 p.m. to 1 a.m. The pineapple drops at midnight at Main Street and Lemon Avenue, followed by fireworks over the bayfront. Rides cost extra, and Dec 31 unlimited ride wristbands work only from 1 to 5 p.m.",
      schedule_note: "Thursday, Dec 31: the block party and carnival midway run from 1 p.m. to 1 a.m., with the pineapple drop at midnight and fireworks over the bayfront. Admission is free and rides are paid separately. Dec 31 unlimited ride wristbands work only from 1 to 5 p.m., although rides keep running later. The city's announcement lists the wider downtown celebration starting at 11 a.m. Guests under 18 need an adult 21 or older with them.",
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
});

/** The row with its organizer-checked correction applied, or the row unchanged. */
export function withVerifiedEventCorrections(row) {
  const fix = row && typeof row === "object" ? CORRECTIONS[row.slug] : null;
  if (!fix || row.start_date !== fix.start_date) return row;
  return { ...row, ...fix.fields };
}

export const VERIFIED_EVENT_CORRECTION_SLUGS = Object.freeze(Object.keys(CORRECTIONS));
