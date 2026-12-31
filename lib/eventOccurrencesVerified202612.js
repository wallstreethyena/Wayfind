// lib/eventOccurrencesVerified202612.js — exact performance days for holiday runs whose
// record only carried a run envelope or a weekly pattern, read from each organizer's own
// calendar on 2026-12-23.
//
// WHY (2026-12-23, flagged on /events/sarasota/this-weekend): the page listed Asolo Rep's
// It's a Wonderful Life and A Motown Christmas on Friday, Christmas Day. Neither theatre has
// a Christmas Day performance. Their records said "Run Dec 2 to Jan 3" and "7:30 PM Tue to
// Sat", so every surface placed them on any day of the run, holidays included. A weekly
// pattern from a tourism listing is not a performance calendar. These lists are the days
// each organizer's own ticket calendar shows. A day no organizer lists is never placed.
//
// Days before the check are kept only where a reviewed list already had them; the lists are
// bounded by each row's own start and end (lib/eventOccurrences.js), so nothing outside the
// run can appear. Recheck each with its organizer before reusing it for another edition.
function run(first, last, closed = []) {
  const skip = new Set(closed);
  const out = [];
  const cur = new Date(`${first}T12:00:00Z`);
  const stop = new Date(`${last}T12:00:00Z`);
  while (cur <= stop) {
    const iso = `${cur.getUTCFullYear()}-${String(cur.getUTCMonth() + 1).padStart(2, "0")}-${String(cur.getUTCDate()).padStart(2, "0")}`;
    if (!skip.has(iso)) out.push(iso);
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

// asolorep.org/show/wonderful-life-live-radio-play/ (Show Times, 2026-12-23): Dec 23 1:30
// and 7:30 PM, Dec 24 1:30 PM, Dec 26 and 27 1:30 and 7:30 PM, Dec 29 7:30 PM, Dec 30 1:30
// and 7:30 PM, Dec 31 1:30 PM, Jan 1 7:30 PM, Jan 2 1:30 and 7:30 PM, Jan 3 1:30 PM.
// No performance on Dec 25 or Dec 28. Dec 15 to 22 are the reviewed earlier nights
// (lib/eventStayCalendars.js, 2026-12-14), so the hotel box keeps its dates.
export const ASOLO_WONDERFUL_LIFE_2026_DAYS = Object.freeze([
  "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-22",
  "2026-12-23", "2026-12-24", "2026-12-26", "2026-12-27", "2026-12-29", "2026-12-30", "2026-12-31",
  "2027-01-01", "2027-01-02", "2027-01-03",
]);

// westcoastblacktheatre.org/productions/a-motown-christmas-2/ (Buy Tickets, 2026-12-23): the
// organizer's list starts Sun Dec 27 (2 PM and 7:30 PM), then Tue Dec 29 and Wed Dec 30
// (7:30 PM), Sat Jan 2 (2 PM and 7:30 PM) and Sun Jan 3 (2 PM). Every one reads "Sold Out".
// It lists nothing on Dec 24, 25, 26, 31 or Jan 1.
export const WBTT_MOTOWN_CHRISTMAS_2026_DAYS = Object.freeze([
  "2026-12-27", "2026-12-29", "2026-12-30", "2027-01-02", "2027-01-03",
]);

// selby.org/dsc/dsc-special-events/lights-in-bloom/ (2026-12-23): "Open every night except
// Christmas Eve, Christmas Day, and New Year's Eve". Re-read 2026-12-31: the organizer added
// a night, "December 5, 2026 through January 3, 2027"; the three closures are unchanged.
export const SELBY_LIGHTS_IN_BLOOM_2026_DAYS = Object.freeze(
  run("2026-12-05", "2027-01-03", ["2026-12-24", "2026-12-25", "2026-12-31"]),
);

// arshtcenter.org Miami City Ballet The Nutcracker (2026-12-23): Dec 23 1 PM and 7 PM, Dec 24
// noon, Dec 26 2 PM and 7 PM, Dec 27 noon and 5 PM; none on Dec 25. The earlier nights are the
// ones the wf_events row's verified note lists (Dec 11 to 13, 17 to 20, 22).
export const MIAMI_CITY_BALLET_NUTCRACKER_2026_DAYS = Object.freeze([
  "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
  "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-26", "2026-12-27",
]);

// orlandofamilystage.com/show/a-charlie-brown-christmas/ (Show Times, 2026-12-23): Sat Dec 26
// 2 PM and Sun Dec 27 5:30 PM remain; none on Dec 23, 24 or 25. Dec 18 to 22 are the reviewed
// earlier nights (lib/eventStayCalendars.js, 2026-12-14).
export const CHARLIE_BROWN_ORLANDO_FAMILY_STAGE_2026_DAYS = Object.freeze([
  "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-26", "2026-12-27",
]);

// Hard Rock Live at Seminole Hard Rock Hotel & Casino, Hollywood + Ticketmaster exact shows
// (2026-12-25): only three performances — Sat Dec 26, 2026 (Spanish), Sun Dec 27, 2026 (English),
// and Sat Jan 2, 2027 (English); 7 PM doors, 8 PM show. Mon Dec 28 and Tue Dec 29 are Maroon 5.
export const MARCELLO_HERNANDEZ_HOLLYWOOD_2026_DAYS = Object.freeze([
  "2026-12-26", "2026-12-27", "2027-01-02",
]);

// naplesgarden.org Johnsonville Night Lights in the Garden (2026-12-31): "November 27, 2026 -
// January 3, 2027, 6 - 10pm", and it "will not take place on December 24, 25 & 31".
export const NAPLES_NIGHT_LIGHTS_2026_DAYS = Object.freeze(
  run("2026-11-27", "2027-01-03", ["2026-12-24", "2026-12-25", "2026-12-31"]),
);

// dazzlingorlando.com/tickets, "Prices & Dates" calendar. Read 2026-12-31: Dec 31 and Jan 1, 2
// and 3 are priced nights, Jan 4 on is closed. The earlier nights are the ones read from the same
// calendar on 2026-12-13 (data/christmas-2026-research.json; Dec 13 and 14 closed for weather).
export const DAZZLING_NIGHTS_2026_DAYS = Object.freeze(
  run("2026-12-02", "2027-01-03", ["2026-12-07", "2026-12-13", "2026-12-14"]),
);

export const VERIFIED_OCCURRENCES_2026_12 = Object.freeze([
  { event_id: "asolo-wonderful-life-2026", occurrence_dates: ASOLO_WONDERFUL_LIFE_2026_DAYS },
  // The wf_events listing and its Christmas research twin are one show (lib/christmasResearch.js claim).
  { event_id: "a-motown-christmas-wbtt-sarasota-2026", occurrence_dates: WBTT_MOTOWN_CHRISTMAS_2026_DAYS },
  { event_id: "wbtt-motown-christmas-2026", occurrence_dates: WBTT_MOTOWN_CHRISTMAS_2026_DAYS },
  { event_id: "selby-lights-in-bloom-2026", slug: "selby-gardens-lights-in-bloom-2026", occurrence_dates: SELBY_LIGHTS_IN_BLOOM_2026_DAYS },
  // Each run under its research id and slug, then its wf_events id (a cached feed row carries only that).
  { event_id: "naples-night-lights-2026", occurrence_dates: NAPLES_NIGHT_LIGHTS_2026_DAYS },
  { event_id: "dazzling-nights-leu-2026", occurrence_dates: DAZZLING_NIGHTS_2026_DAYS },
  { event_id: "naples-botanical-night-lights-2026", slug: "naples-botanical-garden-night-lights-2026", occurrence_dates: NAPLES_NIGHT_LIGHTS_2026_DAYS },
  { event_id: "dazzlingnights-leu-2026", slug: "dazzling-nights-leu-gardens-2026", occurrence_dates: DAZZLING_NIGHTS_2026_DAYS },
  { event_id: "miami-city-ballet-nutcracker-2026", occurrence_dates: MIAMI_CITY_BALLET_NUTCRACKER_2026_DAYS },
  { event_id: "charlie-brown-christmas-orlando-family-stage-2026", occurrence_dates: CHARLIE_BROWN_ORLANDO_FAMILY_STAGE_2026_DAYS },
  { event_id: "marcello-hernandez-hollywood-december-2026", slug: "marcello-hernandez-hollywood-december-2026", occurrence_dates: MARCELLO_HERNANDEZ_HOLLYWOOD_2026_DAYS },
]);
