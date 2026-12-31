#!/usr/bin/env node
// scripts/test-january-occurrence-truth-2026.mjs — regression guard for
// occurrence truth across detail stay schedules, cross-year When labels, and
// /florida-events/january (2026-12-25):
//   1. Marcello Hernandez (marcello-hernandez-hollywood-december-2026):
//      exact verified nights [2026-12-26, 2026-12-27, 2027-01-02] win over
//      weekday prose on stay & ticket-decision surfaces; /january shows Jan 2
//      (never Jan 1 open) and links Jan 2 TM ID 0D006564E8F0AE7C (never Dec 26).
//   2. Beautiful: The Carole King Musical (beautiful-carole-king-musical-fort-myers-2027):
//      comma-separated weekday chain "Tue, Wed and Fri 7:30 PM" recognizes Tue
//      without broadening unrelated notes; both stay blocks prefill Tue Jan 5 -> 6.
//   3. Slava's Snowshow (slavas-snowshow-fort-lauderdale-2026):
//      /january CTA maps to Jan 1+ exact TM performance (never Dec 30 0D00652F8D144823);
//      stay schedule honors exact multi-date TM performances (skips dark Dec 31).
//   4. Fever Candlelight Sinatra Miami Scottish Rite (164778):
//      zero January dates -> excluded from /january (Eden Roc 148153 Jan 16 stays);
//      detail When & FAQ label Feb 7 as 2027 (never 2026).
//   5. General January occurrence truth + positive preservation controls:
//      genuine continuous/daily events keep Jan 1 open; a New Year's Eve party
//      that ends after midnight is off the January page (2026-12-31: it read
//      "Jan 1 open" for a party that was over); verified events that skip Jan 1
//      show their true first January date; non-NYE December TM URLs never appear
//      on /january cards.
//
// Hermetic: zero network, zero ambient env reads, real shared modules executed.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { scheduleWeekdays, scheduleRule } from "../lib/scheduleNoteDays.js";
import { occurrenceDatesFor, occurrenceDatesLabel, eventDatesLabel } from "../lib/eventOccurrences.js";
import { FEVER_OCCURRENCES_2026_12 } from "../lib/eventOccurrencesFever202612.js";
import { VERIFIED_OCCURRENCES_2026_12 } from "../lib/eventOccurrencesVerified202612.js";
import { EVENT_TICKETMASTER_EXACT } from "../lib/eventTicketmasterExact.js";
import { eventStaySchedule, upcomingListedDays } from "../lib/eventStaySchedule.js";
import { stayOptions, stayNearbyLink } from "../lib/stayNearby.js";
import { dateRangeLabel } from "../lib/curatedEvents.js";
import { ticketDecisionLine } from "../lib/ticketDecisionLine.js";
import { buildEventFaq, eventFaqKind } from "../lib/eventFaq.js";
import { JANUARY_SURFACE, inJanuary, januaryModel } from "../lib/floridaMonthEvents.js";

let pass = 0;
const fail = [];
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else fail.push(msg);
};

const NOW_DEC25 = new Date("2026-12-25T16:00:00Z");
const TODAY_DEC25 = "2026-12-25";

function makeRow(over = {}) {
  return {
    event_id: "test-event",
    slug: "test-event",
    event_name: "Test Event",
    short_title: "Test Event",
    year: 2026,
    start_date: "2027-01-10",
    end_date: "2027-01-10",
    start_time: null,
    end_time: null,
    timezone: "America/New_York",
    select_nights: false,
    schedule_note: "",
    event_status: "scheduled",
    ticket_status: "on_sale",
    venue: "Test Hall",
    address: "100 Main St, Miami, FL 33101",
    city: "Miami",
    county: "Miami-Dade",
    state: "FL",
    lat: 25.775,
    lng: -80.195,
    category: "music",
    subcategory: "concert",
    source_tier: 1,
    verification_confidence: "high",
    is_free: false,
    price_min: null,
    card_hook: "Verified test event hook.",
    official_event_url: "https://example.org/event",
    official_ticket_url: "https://example.org/tickets",
    link_ok: true,
    last_verified_at: "2026-12-25T10:00:00Z",
    ...over,
  };
}

// Live-shaped rows for all 4 defects + preservation controls.
const MARCELLO = makeRow({
  event_id: "marcello-hernandez-hollywood-december-2026",
  slug: "marcello-hernandez-hollywood-december-2026",
  event_name: "Marcello Hernández (Hard Rock Live, Dec 26 - Jan 2)",
  short_title: "Marcello Hernández (Hard Rock Live, Dec 26 - Jan 2)",
  year: 2026,
  start_date: "2026-12-26",
  end_date: "2027-01-02",
  start_time: "20:00",
  select_nights: true,
  schedule_note: "Three nights: Spanish performance Sat Dec 26; English performances Sun Dec 27 and Sat Jan 2. Doors 7 PM. Phone-free show (Yondr pouches). Tickets from $53. Not running on weekdays.",
  venue: "Hard Rock Live at Seminole Hard Rock Hotel & Casino",
  address: "1 Seminole Way, Hollywood, FL 33314",
  city: "Hollywood",
  county: "Broward",
  lat: 26.0525048,
  lng: -80.2097681,
  category: "comedy",
  subcategory: "stand-up",
  card_hook: "SNL cast member Marcello Hernández returns to Hard Rock Live with a Spanish-language show on December 26 and English shows on December 27 and January 2.",
  official_event_url: "https://www.myhrl.com/events/detail/marcello-hernandez",
  official_ticket_url: "https://www.myhrl.com/events/detail/marcello-hernandez",
});

const BEAUTIFUL = makeRow({
  event_id: "beautiful-carole-king-musical-fort-myers-2027",
  slug: "beautiful-carole-king-musical-fort-myers-2027",
  event_name: "BEAUTIFUL: The Carole King Musical (Fort Myers)",
  short_title: "BEAUTIFUL: The Carole King Musical (Fort Myers)",
  year: 2027,
  start_date: "2027-01-05",
  end_date: "2027-01-10",
  start_time: null,
  select_nights: false,
  schedule_note: "Tue, Wed and Fri 7:30 PM; Thu and Sat 1 PM and 7:30 PM; Sun 1 PM. Tickets start at $69 including fees and tax.",
  venue: "Barbara B. Mann Performing Arts Hall at FSW",
  address: "13350 FSW Parkway, Fort Myers, FL 33919",
  city: "Fort Myers",
  county: "Lee",
  lat: 26.5567,
  lng: -81.8835,
  category: "arts",
  subcategory: "theater",
  price_min: 69,
  card_hook: "The Carole King musical plays Fort Myers January 5 to 10 in the Barbara B. Mann Broadway series.",
  official_event_url: "https://www.bbmannpah.com/events/detail/beautiful",
  official_ticket_url: "https://www.bbmannpah.com/events/detail/beautiful",
});

const SLAVA = makeRow({
  event_id: "slavas-snowshow-fort-lauderdale-2026",
  slug: "slavas-snowshow-fort-lauderdale-2026",
  event_name: "Slava's Snowshow (Fort Lauderdale)",
  short_title: "Slava's Snowshow (Fort Lauderdale)",
  year: 2026,
  start_date: "2026-12-30",
  end_date: "2027-01-03",
  start_time: null,
  select_nights: true,
  schedule_note: "Wed Dec 30 at 7:30 PM; Fri Jan 1 at 1 and 5:30 PM; Sat Jan 2 at 2 and 7:30 PM; Sun Jan 3 at 1 PM. The venue page has the full list of showings.",
  venue: "Broward Center for the Performing Arts (Au-Rene Theater)",
  address: "201 SW 5th Ave, Fort Lauderdale, FL 33312",
  city: "Fort Lauderdale",
  county: "Broward",
  lat: 26.1203,
  lng: -80.1486,
  category: "arts",
  subcategory: "theater",
  card_hook: "The Tony-nominated clown spectacle with its onstage snowstorm comes to the Broward Center over New Year week.",
  official_event_url: "https://www.browardcenter.org/events/detail/slavas-snowshow",
  official_ticket_url: "https://www.browardcenter.org/events/detail/slavas-snowshow",
});

const FEVER_164778 = makeRow({
  event_id: "fever-candlelight-the-best-of-frank-sinatra-miami-164778",
  slug: "fever-candlelight-the-best-of-frank-sinatra-miami-164778",
  event_name: "Candlelight Jazz: The Best of Frank Sinatra & Nat King Cole",
  short_title: "Candlelight Jazz: The Best of Frank Sinatra & Nat King Cole",
  year: 2026,
  start_date: "2026-12-20",
  end_date: "2027-02-07",
  select_nights: true,
  schedule_note: "Shows on December 20, 2026 at 4:30 PM and 7:00 PM; February 7, 2027 at 6:00 PM and 8:30 PM.",
  venue: "Scottish Rite Temple",
  address: "471 NW 3rd St, Miami, FL 33128",
  city: "Miami",
  county: "Miami-Dade",
  lat: 25.7770186,
  lng: -80.2026099,
  card_hook: "A jazz band plays Frank Sinatra and Nat King Cole standards at Scottish Rite Temple, lit by candles.",
  official_event_url: "https://feverup.com/m/164778",
  official_ticket_url: "https://feverup.com/m/164778",
});

const FEVER_EDEN_ROC = makeRow({
  event_id: "fever-candlelight-the-best-of-frank-sinatra-miami-beach-148153",
  slug: "fever-candlelight-the-best-of-frank-sinatra-miami-beach-148153",
  event_name: "Candlelight: The Best of Frank Sinatra & Nat King Cole",
  short_title: "Candlelight: The Best of Frank Sinatra & Nat King Cole",
  year: 2027,
  start_date: "2027-01-16",
  end_date: "2027-01-16",
  select_nights: false,
  schedule_note: "Shows on January 16, 2027 at 6:00 PM and 8:30 PM.",
  venue: "Eden Roc Miami Beach",
  address: "4525 Collins Avenue, Miami Beach, FL 33140",
  city: "Miami Beach",
  county: "Miami-Dade",
  lat: 25.819525,
  lng: -80.121904,
  card_hook: "Frank Sinatra and Nat King Cole standards by candlelight at Eden Roc Miami Beach.",
  official_event_url: "https://feverup.com/m/148153",
  official_ticket_url: "https://feverup.com/m/148153",
});

const DAILY_LIGHTS = makeRow({
  event_id: "st-augustine-nights-of-lights-2026",
  slug: "st-augustine-nights-of-lights-2026",
  event_name: "St. Augustine Nights of Lights",
  year: 2026,
  start_date: "2026-11-21",
  end_date: "2027-01-18",
  schedule_note: "Nightly dusk to midnight through January 18, 2027.",
  venue: "Historic Downtown",
  city: "St. Augustine",
  county: "St. Johns",
  is_free: true,
  card_hook: "Millions of white lights across St. Augustine's historic district every evening.",
});

const UNLISTED_DAILY = makeRow({
  event_id: "holiday-continuous-display-2026",
  slug: "holiday-continuous-display-2026",
  event_name: "Continuous Holiday Light Display",
  year: 2026,
  start_date: "2026-11-27",
  end_date: "2027-01-03",
  schedule_note: "Open nightly 6 PM to 10 PM through Jan 3.",
  venue: "Riverfront Park",
  city: "Miami",
  county: "Miami-Dade",
  is_free: true,
  card_hook: "Walk-through holiday lights open nightly into January.",
});

const WINTER_VILLAGE_UNDATED = makeRow({
  event_id: "winter-village-tampa-2026",
  slug: "winter-village-tampa-2026",
  event_name: "Winter Village at Curtis Hixon Park",
  year: 2026,
  start_date: "2026-11-20",
  end_date: "2027-01-03",
  venue: "Curtis Hixon Waterfront Park",
  city: "Tampa",
  county: "Hillsborough",
  card_hook: "Outdoor ice skating, shops and riverfront lights in downtown Tampa.",
});

const NYE_SPILLOVER = makeRow({
  event_id: "downtown-sarasota-new-years-eve-pineapple-drop-2026",
  slug: "downtown-sarasota-new-years-eve-pineapple-drop-2026",
  event_name: "Downtown Sarasota New Year's Eve Pineapple Drop",
  year: 2026,
  start_date: "2026-12-31",
  end_date: "2027-01-01",
  start_time: "13:00",
  end_time: "01:00",
  venue: "Selby Five Points Park",
  city: "Sarasota",
  county: "Sarasota",
  is_free: true,
  card_hook: "The free Dec 31 block party and carnival run from 1 p.m. to 1 a.m.",
});

// Dec 31 to Jan 1 too, and really open on New Year's Day.
const NEW_YEARS_DAY_TOO = makeRow({
  ...NYE_SPILLOVER,
  event_id: "nye-and-new-years-day-control-2026",
  slug: "nye-and-new-years-day-control-2026",
  event_name: "New Year's Eve and New Year's Day Market",
  start_time: "10:00",
  end_time: "18:00",
});

const JOLLYWOOD = makeRow({
  event_id: "jollywood-nights-2026",
  slug: "disney-jollywood-nights-2026",
  event_name: "Disney Jollywood Nights",
  year: 2026,
  start_date: "2026-11-07",
  end_date: "2027-01-05",
  select_nights: true,
  venue: "Disney's Hollywood Studios",
  city: "Lake Buena Vista",
  county: "Orange",
  card_hook: "Select-night holiday party at Hollywood Studios.",
});

const STETSON = makeRow({
  event_id: "stetson-mansion-christmas-2026",
  slug: "stetson-mansion-christmas-2026",
  event_name: "Christmas Spectacular at the Stetson Mansion",
  year: 2026,
  start_date: "2026-11-01",
  end_date: "2027-01-17",
  venue: "Stetson Mansion",
  city: "DeLand",
  county: "Volusia",
  card_hook: "Guided holiday tours of the decorated historic mansion.",
});

const MCKEE = makeRow({
  event_id: "mckee-jungle-lights-2026",
  slug: "mckee-jungle-lights-2026",
  event_name: "McKee Jungle Lights",
  year: 2026,
  start_date: "2026-11-29",
  end_date: "2027-01-02",
  venue: "McKee Botanical Garden",
  city: "Vero Beach",
  county: "Indian River",
  card_hook: "Botanical garden lit up for the holidays.",
});

const DEC_ONLY_TM_MULTI = makeRow({
  event_id: "synthetic-dec-only-tm-2026",
  slug: "synthetic-dec-only-tm-2026",
  event_name: "Dec-Only TM Link Multi-Week Show",
  year: 2026,
  start_date: "2026-12-26",
  end_date: "2027-01-04",
  city: "Miami",
  county: "Miami-Dade",
  official_ticket_url: "https://www.ticketmaster.com/some-show-miami-florida-12-26-2026/event/0D00DECONLY99999",
  card_hook: "Multi-week run whose stored ticket URL is a single December Ticketmaster show.",
});

function stayPairFor(ev, today) {
  const sched = eventStaySchedule(ev, today);
  const top = stayOptions({
    surface: "florida_event_stay_top",
    homesSurface: "florida_event_stay_top_homes",
    content: ev.event_id,
    ...sched,
    lat: ev.lat,
    lng: ev.lng,
    address: `${ev.venue}, ${ev.address}`,
    city: ev.city,
  });
  const bottom = stayNearbyLink({
    surface: "florida_event_stay",
    content: ev.event_id,
    slug: ev.slug,
    ...sched,
    lat: ev.lat,
    lng: ev.lng,
    address: `${ev.venue}, ${ev.address}`,
  });
  return { sched, top, bottom };
}

// ── 1. Marcello Hernández ────────────────────────────────────────────────────
{
  const tmIds = (EVENT_TICKETMASTER_EXACT["marcello-hernandez-hollywood-december-2026"] || []).map((x) => x.url);
  ok(tmIds.some((u) => u.includes("0D0064FEC9F781D4")) && tmIds.some((u) => u.includes("0D006541E1BE60DB")) && tmIds.some((u) => u.includes("0D006564E8F0AE7C")),
    "Marcello exact Ticketmaster IDs are preserved untouched");
  const occ = occurrenceDatesFor(MARCELLO);
  ok(JSON.stringify(occ) === JSON.stringify(["2026-12-26", "2026-12-27", "2027-01-02"]),
    `Marcello verified occurrences are strictly Dec 26, Dec 27, Jan 2 (got ${JSON.stringify(occ)})`);

  for (const [today, wantIn, wantOut] of [
    ["2026-12-25", "2026-12-26", "2026-12-27"],
    ["2026-12-26", "2026-12-26", "2026-12-27"],
    ["2026-12-27", "2026-12-27", "2026-12-28"],
    ["2026-12-28", "2027-01-02", "2027-01-03"],
    ["2027-01-01", "2027-01-02", "2027-01-03"],
    ["2027-01-02", "2027-01-02", "2027-01-03"],
  ]) {
    const { top, bottom } = stayPairFor(MARCELLO, today);
    ok(top?.hotels?.dates?.checkin === wantIn && top?.hotels?.dates?.checkout === wantOut,
      `Marcello top stay on ${today} prefills ${wantIn}->${wantOut} (got ${JSON.stringify(top?.hotels?.dates)})`);
    ok(bottom?.dates?.checkin === wantIn && bottom?.dates?.checkout === wantOut,
      `Marcello bottom stay on ${today} agrees: ${wantIn}->${wantOut} (got ${JSON.stringify(bottom?.dates)})`);
    ok(top?.homes?.dates?.checkin === wantIn && top?.homes?.dates?.checkout === wantOut,
      `Marcello Vrbo homes on ${today} agrees: ${wantIn}->${wantOut}`);
  }
  const after = eventStaySchedule(MARCELLO, "2027-01-03");
  ok(Object.keys(after).length === 0, `Marcello stay schedule after Jan 2 is empty (got ${JSON.stringify(after)})`);

  const dec25Line = ticketDecisionLine(MARCELLO, "2026-12-25", { days: upcomingListedDays(MARCELLO, "2026-12-25") });
  const dec28Line = ticketDecisionLine(MARCELLO, "2026-12-28", { days: upcomingListedDays(MARCELLO, "2026-12-28") });
  ok(dec25Line === "Next Sat, Dec 26", `Marcello decision line on Dec 25 is Next Sat, Dec 26 (got ${dec25Line})`);
  ok(dec28Line && dec28Line.startsWith("Sat, Jan 2"), `Marcello decision line on Dec 28 jumps to Sat, Jan 2 (got ${dec28Line})`);

  const mWhen = eventDatesLabel(MARCELLO, dateRangeLabel(MARCELLO));
  ok(mWhen.includes("2026") && mWhen.includes("2027") && !/Jan 2,\s*2026/.test(mWhen),
    `Marcello cross-year When label carries both 2026 and 2027 (got ${mWhen})`);
}

// ── 2. Beautiful: The Carole King Musical + scheduleNoteDays comma chains ────
{
  const wd = (note) => { const s = scheduleWeekdays(note); return s ? [...s].sort().join("") : null; };
  ok(wd(BEAUTIFUL.schedule_note) === "023456",
    `Beautiful schedule_note recognizes Tue, Wed, Thu, Fri, Sat, Sun (got ${wd(BEAUTIFUL.schedule_note)})`);
  const { sched, top, bottom } = stayPairFor(BEAUTIFUL, TODAY_DEC25);
  ok(sched.eligibleDates?.[0] === "2027-01-05",
    `Beautiful first eligible stay date is opening night Tue 2027-01-05 (got ${sched.eligibleDates?.[0]})`);
  ok(top?.hotels?.dates?.checkin === "2027-01-05" && top?.hotels?.dates?.checkout === "2027-01-06",
    `Beautiful top stay prefills 2027-01-05->2027-01-06 (got ${JSON.stringify(top?.hotels?.dates)})`);
  ok(bottom?.dates?.checkin === "2027-01-05" && bottom?.dates?.checkout === "2027-01-06",
    `Beautiful bottom stay prefills 2027-01-05->2027-01-06 (got ${JSON.stringify(bottom?.dates)})`);

  // Shared-cause comma / & chains + leading weekday before timed range + strict negative controls.
  ok(wd("Dec 3 to 23 2026: Thu, Fri, Sat 7:30pm; Sat and Sun matinees 3pm") === "456",
    `comma-only weekday chain "Thu, Fri, Sat 7:30pm" captures Thu/Fri/Sat (got ${wd("Dec 3 to 23 2026: Thu, Fri, Sat 7:30pm; Sat and Sun matinees 3pm")})`);
  ok(wd("Tue, Wed, and Fri 7:30 PM") === "235", `Oxford comma chain "Tue, Wed, and Fri 7:30 PM" -> 235 (got ${wd("Tue, Wed, and Fri 7:30 PM")})`);
  ok(wd("Fri & Sat 7 PM") === "56", `ampersand chain "Fri & Sat 7 PM" -> 56 (got ${wd("Fri & Sat 7 PM")})`);
  ok(wd("Tue, Thu–Sat 7:30 PM") === "2456", `leading weekday before timed range "Tue, Thu–Sat 7:30 PM" -> 2456 (got ${wd("Tue, Thu–Sat 7:30 PM")})`);
  ok(wd("Mon, Wed–Sun 12pm–9pm; closed Tuesday") === "013456",
    `leading weekday before timed range "Mon, Wed–Sun 12pm–9pm; closed Tuesday" -> 013456 (got ${wd("Mon, Wed–Sun 12pm–9pm; closed Tuesday")})`);
  ok(wd("Mon, Wed–Sat 11am–8pm; Sun noon–8pm; closed Tue") === "013456",
    `leading weekday before timed range "Mon, Wed–Sat 11am–8pm; Sun noon–8pm; closed Tue" -> 013456 (got ${wd("Mon, Wed–Sat 11am–8pm; Sun noon–8pm; closed Tue")})`);
  ok(wd("Fri, Mon-Wed 7 PM") === "1235", `leading weekday before timed range "Fri, Mon-Wed 7 PM" -> 1235 (got ${wd("Fri, Mon-Wed 7 PM")})`);
  ok(wd("Select Thu-Fri, Sat 7pm") === "6", `negative control: hinted range before comma does not leak Thu/Fri or drop Sat (got ${wd("Select Thu-Fri, Sat 7pm")})`);
  ok(wd("Sat. Mon-Wed 7pm") === "123", `negative control: sentence stop before timed range does not promote untimed Sat (got ${wd("Sat. Mon-Wed 7pm")})`);
  ok(wd("Select Thursdays (Oct 8, 15, 22, 29, 11am-7pm), Fridays 11am-8pm, Saturdays 9am-8pm, Sundays 9am-7pm, September 26 - November 22, plus Monday October 12 (11am-5pm).") === "056",
    "negative control: Select Thursdays + parenthetical before comma never widens to Thu or drops Fri");
  ok(wd("Sat, Nov 14") === null && wd("Saturday, November 14") === null,
    "negative control: weekday + comma + month remains a date label, never a cadence");
  ok(wd("Not on weekdays") === null && wd("No weekday shows; no weekdays") === null && wd("Select weekends only") === null,
    `negative control: negated/select weekday/weekend prose never invents Mon-Fri or Sat-Sun (got ${wd("Not on weekdays")}, ${wd("No weekday shows; no weekdays")}, ${wd("Select weekends only")})`);
  ok(wd(MARCELLO.schedule_note) === null,
    `negative control: "Not running on weekdays." never produces Mon-Fri cadence (got ${wd(MARCELLO.schedule_note)})`);
  ok(wd("No shows on weekdays except listed holidays; see Broward Center calendar.") === null,
    `negative control: "No shows on weekdays..." never produces Mon-Fri cadence (got ${wd("No shows on weekdays except listed holidays; see Broward Center calendar.")})`);
  ok(wd("Not open on weekdays.") === null && wd("Does not run on weekdays.") === null && wd("Doesn't operate on weekdays.") === null &&
     wd("No performances on weekdays.") === null && wd("No events on weekends.") === null && wd("Weekdays are dark.") === null,
    "negative control: verb/noun-gapped weekday/weekend negations never invent Mon-Fri or Sat-Sun");
  ok(wd("Open on weekends 10am-6pm; no shows on weekdays.") === "06" && wd("No reservation required; open weekdays 10am-5pm.") === "12345",
    "positive control: genuine weekend/weekday schedules survive alongside negation clauses");
  const unregMarcelloLike = makeRow({
    event_id: "unregistered-three-nights-2026",
    slug: "unregistered-three-nights-2026",
    start_date: "2026-12-26",
    end_date: "2027-01-02",
    select_nights: true,
    schedule_note: "Three nights: Sat Dec 26; Sun Dec 27 and Sat Jan 2. Not running on weekdays.",
  });
  const unregRule = scheduleRule(unregMarcelloLike);
  const unregStay = eventStaySchedule(unregMarcelloLike, TODAY_DEC25);
  ok(unregRule.kind === "list" && JSON.stringify(unregRule.days) === JSON.stringify(["2026-12-26", "2026-12-27", "2027-01-02"]),
    `unregistered event with "Not running on weekdays." preserves its explicit date list (got ${JSON.stringify(unregRule)})`);
  ok(unregStay.eligibleDates?.[0] === "2026-12-26",
    `unregistered event with "Not running on weekdays." prefills Dec 26, never Mon Dec 28 (got ${JSON.stringify(unregStay.eligibleDates)})`);
  ok(wd("Open Fri, Sat. Sun 10am") === "0",
    `negative control: sentence stop breaks chain so untimed Fri/Sat is not promoted (got ${wd("Open Fri, Sat. Sun 10am")})`);
  ok(scheduleRule(BEAUTIFUL).kind === "weekdays", "Beautiful scheduleRule resolves cleanly to weekdays");
}

// ── 3. Slava's Snowshow ──────────────────────────────────────────────────────
{
  const tmIds = (EVENT_TICKETMASTER_EXACT["slavas-snowshow-fort-lauderdale-2026"] || []).map((x) => x.url);
  ok(tmIds.some((u) => u.includes("0D00652F8D144823")) && tmIds.some((u) => u.includes("0D00652F8D024803")) &&
     tmIds.some((u) => u.includes("0D00652F8D07480E")) && tmIds.some((u) => u.includes("0D00652F8D10481B")),
    "Slava exact Ticketmaster IDs are preserved untouched");
  const slavaDec30 = stayPairFor(SLAVA, "2026-12-30");
  ok(slavaDec30.top?.hotels?.dates?.checkin === "2026-12-30", `Slava stay on Dec 30 prefills Dec 30 (got ${slavaDec30.top?.hotels?.dates?.checkin})`);
  // Dec 31 is dark (no Slava performance): exact TM dates must skip Dec 31 even with noisy weekday prose.
  const slavaNoisy = { ...SLAVA, schedule_note: "No shows on weekdays except listed holidays; see Broward Center calendar." };
  const slavaDec31 = stayPairFor(slavaNoisy, "2026-12-31");
  ok(slavaDec31.top?.hotels?.dates?.checkin === "2027-01-01" && slavaDec31.bottom?.dates?.checkin === "2027-01-01",
    `Slava stay on dark Dec 31 skips to Fri Jan 1 even under noisy weekday prose (got ${slavaDec31.top?.hotels?.dates?.checkin})`);
}

// ── 4. Fever 164778 When year + cross-year occurrenceDatesLabel ──────────────
{
  const when164778 = eventDatesLabel(FEVER_164778, dateRangeLabel(FEVER_164778));
  ok(when164778 === "Dec 20, 2026 & Feb 7, 2027",
    `Fever 164778 When label names both years: "Dec 20, 2026 & Feb 7, 2027" (got ${JSON.stringify(when164778)})`);
  ok(!/Feb 7,\s*2026/.test(when164778) && /\b2027\b/.test(when164778),
    "Fever 164778 When label never mislabels Feb 7 as 2026");

  // Replicate page.js whenLine & FAQ assembly.
  const dateYearSuffix = FEVER_164778.when_label || /\b\d{4}\b/.test(when164778) ? "" : `, ${FEVER_164778.year}`;
  const whenLine = `${when164778}${dateYearSuffix}`;
  ok(whenLine === "Dec 20, 2026 & Feb 7, 2027", `Fever 164778 page whenLine does not append ", 2026" (got ${whenLine})`);
  const faq = buildEventFaq({
    name: FEVER_164778.short_title,
    kind: eventFaqKind(FEVER_164778),
    multiDay: true,
    when: whenLine,
    scheduleNote: FEVER_164778.schedule_note,
  });
  const whenFaq = faq.find((item) => item.topic === "when");
  ok(whenFaq && whenFaq.a.includes("Feb 7, 2027") && !whenFaq.a.includes("Feb 7, 2026"),
    `Fever 164778 FAQ When answer shows Feb 7, 2027 and never Feb 7, 2026 (got ${whenFaq?.a})`);

  // Same-year occurrenceDatesLabel unchanged; EVERY cross-year short list names both years.
  ok(occurrenceDatesLabel(["2026-10-10", "2026-10-11", "2026-10-24", "2026-10-25"]) === "Oct 10, 11, 24 & 25",
    "same-year occurrenceDatesLabel format stays unchanged");
  ok(occurrenceDatesLabel(["2026-10-31", "2026-11-01"]) === "Oct 31 & Nov 1",
    "same-year cross-month occurrenceDatesLabel format stays unchanged");
  const allShortCross = [...FEVER_OCCURRENCES_2026_12, ...VERIFIED_OCCURRENCES_2026_12].filter((r) => {
    const d = r.occurrence_dates || [];
    return d.length > 0 && d.length <= 6 && new Set(d.map((x) => x.slice(0, 4))).size > 1;
  });
  ok(allShortCross.length >= 19, `PROBE: found ${allShortCross.length} cross-year short occurrence entries`);
  for (const r of allShortCross) {
    const lbl = occurrenceDatesLabel(r.occurrence_dates);
    ok(lbl && lbl.includes("2026") && lbl.includes("2027"), `${r.event_id}: cross-year label carries both 2026 and 2027 (got ${lbl})`);
  }
}

// ── 5. /florida-events/january model + rendered DOM truth ────────────────────
{
  ok(inJanuary(MARCELLO, 2027) === true, "Marcello runs in January 2027 (Jan 2)");
  ok(inJanuary(SLAVA, 2027) === true, "Slava runs in January 2027 (Jan 1-3)");
  ok(inJanuary(BEAUTIFUL, 2027) === true, "Beautiful runs in January 2027 (Jan 5-10)");
  ok(inJanuary(FEVER_164778, 2027) === false, "Fever 164778 (Dec 20 & Feb 7) has ZERO January dates -> excluded");
  ok(inJanuary(FEVER_EDEN_ROC, 2027) === true, "Fever Eden Roc 148153 (Jan 16) stays in January");
  ok(inJanuary(makeRow({ start_date: "2026-12-15", end_date: "2027-02-15", occurrence_dates: ["2026-12-15", "2027-02-15"] }), 2027) === false,
    "any row with verified occurrence_dates containing zero January dates is excluded from January");
  ok(inJanuary(DAILY_LIGHTS, 2027) === true && inJanuary(UNLISTED_DAILY, 2027) === true && inJanuary(WINTER_VILLAGE_UNDATED, 2027) === true,
    "positive control: genuine continuous/daily and undated-season holiday events stay in January");
  for (const [label, party] of [
    ["1 PM to 1 AM", NYE_SPILLOVER],
    ["8 PM, no stored close", { ...NYE_SPILLOVER, start_time: "20:00", end_time: null }],
    ["no stored hours", { ...NYE_SPILLOVER, start_time: null, end_time: null }],
    ["Central time", { ...NYE_SPILLOVER, event_name: "Baytowne NYE Countdown", city: "Miramar Beach", timezone: "America/Chicago", start_time: "18:00" }],
  ]) ok(inJanuary(party, 2027) === false, `a New Year's Eve party that ends after midnight is not a January event (${label})`);
  ok(inJanuary(NEW_YEARS_DAY_TOO, 2027) === true, "positive control: a Dec 31 to Jan 1 row that is open on New Year's Day stays in January");
  ok(inJanuary({ ...NYE_SPILLOVER, end_date: "2027-01-02" }, 2027) === true, "positive control: a run from Dec 31 through Jan 2 stays in January");

  // All 5 Dec+Feb Fever catalog plans with zero January dates are excluded.
  const zeroJanFever = FEVER_OCCURRENCES_2026_12.filter((r) => {
    const d = r.occurrence_dates;
    return d[0] < "2027-01-01" && d[d.length - 1] > "2027-01-31" && !d.some((x) => x >= "2027-01-01" && x <= "2027-01-31");
  });
  ok(zeroJanFever.length === 5, `PROBE: 5 Dec+Feb Fever plans have zero January dates (got ${zeroJanFever.length})`);
  for (const z of zeroJanFever) {
    const r = makeRow({ event_id: z.event_id, slug: z.event_id, start_date: z.occurrence_dates[0], end_date: z.occurrence_dates[z.occurrence_dates.length - 1], select_nights: true });
    ok(inJanuary(r, 2027) === false, `${z.event_id}: excluded from January`);
  }

  const model = januaryModel([
    MARCELLO, BEAUTIFUL, SLAVA, FEVER_164778, FEVER_EDEN_ROC,
    DAILY_LIGHTS, UNLISTED_DAILY, WINTER_VILLAGE_UNDATED, NYE_SPILLOVER, NEW_YEARS_DAY_TOO,
    JOLLYWOOD, STETSON, MCKEE, DEC_ONLY_TM_MULTI,
  ], TODAY_DEC25, { now: NOW_DEC25 });

  const byId = (id) => model.events.find((c) => c.id === id);

  // Marcello card on /january
  const mc = byId(MARCELLO.event_id);
  ok(mc && mc.shown === "2027-01-02" && mc.badge.top === "Jan 2" && mc.badge.bottom !== "open",
    `Marcello /january card shows Jan 2 (never Jan 1 open) (got shown=${mc?.shown}, badge=${JSON.stringify(mc?.badge)})`);
  ok(mc?.ticket?.href?.includes("0D006564E8F0AE7C"),
    `Marcello /january CTA uses Jan 2 exact TM ID 0D006564E8F0AE7C (got ${mc?.ticket?.href})`);
  ok(!mc?.ticket?.href?.includes("0D0064FEC9F781D4") && !mc?.ticket?.href?.includes("0D006541E1BE60DB"),
    `Marcello /january CTA never emits a December TM ID (got ${mc?.ticket?.href})`);

  // Slava card on /january (Dec 25 and Jan 2)
  const sc = byId(SLAVA.event_id);
  ok(sc && sc.shown === "2027-01-01" && sc.badge.top === "Jan 1" && sc.badge.bottom === "open",
    `Slava /january card shows Jan 1 open (runs Jan 1-3) (got ${JSON.stringify(sc?.badge)})`);
  ok(sc?.ticket?.href?.includes("0D00652F8D024803") && !sc?.ticket?.href?.includes("0D00652F8D144823"),
    `Slava /january CTA on Dec 25 uses Jan 1 exact TM ID 0D00652F8D024803, never Dec 30 (got ${sc?.ticket?.href})`);
  const slavaOnJan2 = januaryModel([SLAVA], "2027-01-02", { now: new Date("2027-01-02T16:00:00Z") }).events[0];
  ok(slavaOnJan2?.ticket?.href?.includes("0D00652F8D07480E") && !slavaOnJan2?.ticket?.href?.includes("0D00652F8D144823"),
    `Slava /january CTA on Jan 2 advances to Jan 2 exact TM ID 0D00652F8D07480E (got ${slavaOnJan2?.ticket?.href})`);

  // Fever 164778 out; Eden Roc Jan 16 in
  ok(!byId(FEVER_164778.event_id), "Fever 164778 is excluded from /january model");
  const er = byId(FEVER_EDEN_ROC.event_id);
  ok(er && er.shown === "2027-01-16" && er.badge.top === "Jan 16" && er.badge.bottom === "2027",
    `Eden Roc 148153 stays intact in /january as Jan 16 / 2027 (got ${JSON.stringify(er?.badge)})`);

  // Verified events that skip Jan 1 show their true first January date (never Jan 1 open)
  const jw = byId(JOLLYWOOD.event_id);
  ok(jw && jw.shown === "2027-01-03" && jw.badge.top === "Jan 3" && jw.badge.bottom === "to Jan 5",
    `Disney Jollywood Nights shows Jan 3 to Jan 5, never Jan 1 open (got ${JSON.stringify(jw?.badge)})`);
  const st = byId(STETSON.event_id);
  ok(st && st.shown === "2027-01-02" && st.badge.top === "Jan 2" && st.badge.bottom === "to Jan 17",
    `Stetson Mansion (closed Jan 1) shows Jan 2 to Jan 17, never Jan 1 open (got ${JSON.stringify(st?.badge)})`);
  const mk = byId(MCKEE.event_id);
  ok(mk && mk.shown === "2027-01-02" && mk.badge.top === "Jan 2" && mk.badge.bottom === "2027",
    `McKee Jungle Lights (closed Jan 1, ends Jan 2) shows Jan 2 / 2027, never Jan 1 open (got ${JSON.stringify(mk?.badge)})`);

  // Positive controls: continuous daily events and a real New Year's Day opening preserved
  for (const ev of [DAILY_LIGHTS, UNLISTED_DAILY, WINTER_VILLAGE_UNDATED, NEW_YEARS_DAY_TOO]) {
    const c = byId(ev.event_id);
    ok(c && c.ongoing === true && c.shown === "2027-01-01" && c.badge.top === "Jan 1" && c.badge.bottom === "open",
      `positive control (${ev.event_id}): continuous/daily event keeps Jan 1 open (got ${JSON.stringify(c?.badge)})`);
  }
  ok(!byId(NYE_SPILLOVER.event_id), "last night's New Year's Eve party never shows as Jan 1 open on /january");
  const nyeStay = stayPairFor(NYE_SPILLOVER, "2026-12-31");
  ok(nyeStay.top?.hotels?.dates?.checkin === "2026-12-31" && nyeStay.top?.hotels?.dates?.checkout === "2027-01-01",
    `positive control (NYE spillover stay): Dec 31 midnight-crossing event prefills Dec 31->Jan 1 (got ${JSON.stringify(nyeStay.top?.hotels?.dates)})`);

  // Shared-cause guard: December-dated TM URL on a non-NYE multi-week row is suppressed on /january
  const decOnly = byId(DEC_ONLY_TM_MULTI.event_id);
  ok(decOnly && decOnly.ticket === null && decOnly.detailHref === "/florida-events/" + DEC_ONLY_TM_MULTI.slug,
    `non-NYE December-dated TM URL falls back to Details on /january (got ticket=${JSON.stringify(decOnly?.ticket)})`);

  // Real SSR render of NewYearsEveListings for /florida-events/january
  const root = fileURLToPath(new URL("../", import.meta.url));
  const { default: Listings } = await loadComponent(fileURLToPath(new URL("../app/components/NewYearsEveListings.js", import.meta.url)), root);
  const html = renderToStaticMarkup(createElement(Listings, {
    model,
    regionLinks: false,
    surface: JANUARY_SURFACE,
    id: "jan-listings",
    note: false,
    heading: (r) => "January 2027 events in " + r.label,
  }));
  const doc = new JSDOM(html).window.document;
  const cardBySlug = (slug) => [...doc.querySelectorAll("article[data-nye-card]")].find((el) => el.querySelector(`a[href="/florida-events/${slug}"]`));
  const mcEl = cardBySlug(MARCELLO.slug);
  ok(mcEl && mcEl.textContent.includes("Jan 2") && !/Jan 1\s*open/.test(mcEl.textContent),
    "rendered Marcello /january card shows Jan 2 and not Jan 1 open");
  ok(mcEl?.querySelector("a[data-nye-ticket]")?.getAttribute("href")?.includes("0D006564E8F0AE7C"),
    "rendered Marcello /january card CTA points to Jan 2 exact TM ID");
  const scEl = cardBySlug(SLAVA.slug);
  ok(scEl?.querySelector("a[data-nye-ticket]")?.getAttribute("href")?.includes("0D00652F8D024803") &&
     !scEl?.querySelector("a[data-nye-ticket]")?.getAttribute("href")?.includes("0D00652F8D144823"),
    "rendered Slava /january card CTA points to Jan 1 exact TM ID and never Dec 30");
  ok(!cardBySlug(FEVER_164778.slug) && Boolean(cardBySlug(FEVER_EDEN_ROC.slug)),
    "rendered /january DOM omits Fever 164778 and keeps Eden Roc 148153");
  ok(Boolean(cardBySlug(UNLISTED_DAILY.slug)) && Boolean(cardBySlug(NEW_YEARS_DAY_TOO.slug)) && !cardBySlug(NYE_SPILLOVER.slug),
    "rendered /january DOM keeps the genuine daily event and the New Year's Day opening, and drops the party");
  const allTmHrefs = [...doc.querySelectorAll("a[href*='/api/ticketmaster/go']")].map((a) => a.getAttribute("href") || "");
  ok(allTmHrefs.length >= 2 && allTmHrefs.every((h) => !h.includes("0D0064FEC9F781D4") && !h.includes("0D00652F8D144823") && !h.includes("0D00DECONLY99999")),
    "rendered /january DOM emits zero December Ticketmaster IDs");

  // Wiring sanity: page.js still computes datesLabel via eventDatesLabel and guard-free when year suffix.
  const detailSrc = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
  ok(/const datesLabel = eventDatesLabel\(e, dateRangeLabel\(e\)\)/.test(detailSrc),
    "detail page builds datesLabel via eventDatesLabel");
}

if (fail.length) {
  console.error(`test-january-occurrence-truth-2026: ${fail.length} FAILED of ${pass + fail.length}`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-january-occurrence-truth-2026: OK - ${pass} assertions (Marcello, Beautiful, Slava, Fever 164778/Eden Roc, cross-year When, January truth & preservation controls)`);
