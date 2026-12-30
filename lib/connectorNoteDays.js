// lib/connectorNoteDays.js: does an event's own written schedule SAY it runs
// on a given day? Used by the connector (lib/connectorTools.js dayConfirmed)
// when the event has no structured day list or sessions.
//
// WHY (2026-12-26, Wayfind fix request): the connector told assistants
// "Wayfind has not confirmed the exact days" for Wonderland Circus on Sat
// Dec 26, though its saved schedule lists "Sat Dec 26 ... at 2 PM and 7 PM",
// and for Holidays in Paradise ("Saturdays only, Nov 21 – Dec 26") on that
// Saturday. Only a structured schedule counted; the written one never did.
//
// It must NOT undo the 2026-12-23 rule (scripts/test-claude-connector.mjs): a
// Dec 2 to Jan 3 show written "7:30 PM Tue to Sat; not every date is a
// performance" was answered as running on Christmas Day. So:
//   1. A date written out as a listed day ("Sat Dec 26", "Dec 18 and 19")
//      confirms it. A season edge ("Nov 21 – Dec 26", "through Jan 2") does
//      not. A weekday written with a single date must be that date's weekday.
//   2. A stated weekday cadence ("Saturdays only", "Fri and Sat 7 PM") or an
//      every-day one ("nightly", "daily"), read by the site's own parser
//      (lib/scheduleNoteDays.js scheduleRule), confirms the day, but never
//      when the note hedges ("select dates", "not every", "varies", "check the
//      schedule"), never on Thanksgiving, Christmas Day or New Year's Day, and
//      never for an every-day reading of a select-nights row.
//   3. A day the note rules out ("No show Jan 1", "closed Dec 25", a run's
//      "except" dates) is never confirmed, whatever else it says.
// Locked by scripts/test-claude-connector.mjs (and scripts/test-connector-note-days.mjs).
import { scheduleRule, scheduleWeekdays } from "./scheduleNoteDays.js";

const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
const WEEKDAYS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
const MONTH_RX = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAYNUM = "\\d{1,2}(?:st|nd|rd|th)?\\b(?!\\s*(?::\\d|a\\.?m\\b|p\\.?m\\b))";
// A month and its listed days: "Dec 26", "Dec 18 and 19", "Dec 26, 28 and 30", then an optional year.
const DATE_LIST_RX = new RegExp(`\\b(${MONTH_RX})\\.?\\s+(${DAYNUM}(?:\\s*(?:,|and|&)\\s*${DAYNUM})*)(?:,?\\s+(\\d{4})\\b)?`, "gi");
// A season edge or a night that only spills past midnight ("7 PM Dec 31 to 1 AM
// Jan 1", "ends 1 AM Jan 1", "into Jan 1"), never a day of its own.
const RANGE_BEFORE_RX = /(?:\b(?:to|through|thru|until|till|til|from|between|into|ends?|ending)\s+|[–—-]\s*)(?:(?:\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)|noon|midnight),?\s+)?(?:(?!(?:and|or)\b)[a-z]{3,9}\.?,?\s+)?$/i;
const RANGE_AFTER_RX = /^\s*(?:[–—-]|\b(?:to|through|thru|until|till)\b)/i;
const NEGATION_RX = /\b(?:no\s+(?:shows?|performances?|events?|sessions?|tours?|market|dates?)|closed|dark|except|excluding|cancel+ed|not\s+(?:open|on|held|running|performing))\b/i;
// A clause about early closing, late opening or a rain date: its dates say nothing either way.
const SIDE_CLAUSE_RX = /\bclos(?:es|ing)\s+(?:at|early)\b|\bopens?\s+(?:at|late)\b|\b(?:rain|weather|backup|make-?up)\s+date\b|\binclement\b/i;
const HEDGE_RX = /\bnot\s+confirmed\b|\bcheck\s+(?:with|before|for|holiday)\b|\bholiday\s+exceptions\b|\bblackout\b|\bselect(?:ed)?\s+(?:dates|days|nights|evenings|weekends)\b|\bsome\s+(?:dates|days|nights)\b|\bnot\s+every\b|\bnot\s+a\s+continuous\b|\bdates\s+vary\b|\bvar(?:y|ies)\b|\bmay\s+(?:change|vary|close)\b|\bsubject\s+to\b|\bweather\s+permitting\b|\bcheck\s+(?:the\s+|their\s+)?(?:schedule|calendar|dates|website|listing|availability)\b|\btb[ad]\b|\bto\s+be\s+(?:announced|determined)\b|\bby\s+appointment\b/i;

// "closed Dec 23-25", "no shows Dec 28 to Jan 2": every day of a range ruled out.
const RANGE_RX = new RegExp(`\\b(${MONTH_RX})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|—|to|through|thru|until)\\s*(?:(${MONTH_RX})\\.?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b`, "gi");
const pad = (n) => String(n).padStart(2, "0");
const weekdayOf = (day) => new Date(`${day}T12:00:00Z`).getUTCDay();
const DAY_RX = /^\d{4}-\d{2}-\d{2}$/;

/** Thanksgiving (fourth Thursday of November), Christmas Day and New Year's Day. */
export function isMajorHoliday(day) {
  const md = String(day).slice(5);
  if (md === "12-25" || md === "01-01") return true;
  const d = Number(md.slice(3));
  return md.slice(0, 2) === "11" && weekdayOf(day) === 4 && d >= 22 && d <= 28;
}

/**
 * The dates a note writes out as listed days, and the dates it rules out, as
 * { named: [{ md, year, weekday }], ruledOut: [{ md, year }] }. md is "MM-DD".
 */
export function writtenDates(note) {
  const out = { named: [], ruledOut: [] };
  const text = String(note || "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  for (const clause of text.split(/(?<=[.;!?])\s+|;\s*/)) {
    if (SIDE_CLAUSE_RX.test(clause)) continue;
    // Dates after a ruling-out word are ruled out ("except Christmas Day",
    // "No show Jan 1"); dates before it in that clause ("Nightly Dec 20-30
    // ... except Christmas Day") are neither listed nor ruled out.
    const neg = NEGATION_RX.exec(clause);
    const negative = Boolean(neg);
    const negAt = neg ? neg.index : Infinity;
    if (negative) {
      for (const m of clause.matchAll(RANGE_RX)) {
        if (m.index < negAt) continue;
        let month = MONTHS[m[1].toLowerCase()], d = Number(m[2]);
        const lastMonth = m[3] ? MONTHS[m[3].toLowerCase()] : month, lastDay = Number(m[4]);
        for (let i = 0; i < 62 && (month !== lastMonth || d <= lastDay); i++) {
          out.ruledOut.push({ md: `${pad(month)}-${pad(d)}`, year: null, weekday: null });
          if (++d > 31) { d = 1; month = month === 12 ? 1 : month + 1; }
        }
      }
    }
    for (const m of clause.matchAll(DATE_LIST_RX)) {
      const month = MONTHS[m[1].toLowerCase()];
      const days = m[2].split(/\s*(?:,|and|&)\s*/).map((x) => Number(x.replace(/\D+$/, ""))).filter((d) => d >= 1 && d <= 31);
      const year = m[3] ? Number(m[3]) : null;
      const before = clause.slice(0, m.index);
      const edge = RANGE_BEFORE_RX.test(before) || RANGE_AFTER_RX.test(clause.slice(m.index + m[0].length));
      const lastWord = /([a-z]+)\.?,?\s*$/i.exec(before);
      const stated = lastWord ? WEEKDAYS[lastWord[1].toLowerCase()] : undefined;
      for (const d of days) {
        const entry = { md: `${pad(month)}-${pad(d)}`, year, weekday: days.length === 1 && stated != null ? stated : null };
        if (negative) { if (m.index > negAt) out.ruledOut.push(entry); }
        else if (!edge) out.named.push(entry);
      }
    }
  }
  return out;
}

/** A written month-day as a day of this run: its own year, else the run's, rolled past the start. */
function isoIn(e, entry) {
  const start = DAY_RX.test(String(e.start_date || "")) ? e.start_date : null;
  if (entry.year != null) return `${entry.year}-${entry.md}`;
  if (!start) return null;
  const y = Number(start.slice(0, 4));
  const iso = `${y}-${entry.md}`;
  // Only a month before the run's own month rolls over ("Jan 2" of a Nov 21 run).
  return iso < start && entry.md.slice(0, 2) < start.slice(5, 7) ? `${y + 1}-${entry.md}` : iso;
}

/**
 * True only when the event's own schedule text plainly says it runs on `day`
 * (YYYY-MM-DD, inside the event's run). False when the text is silent, hedged,
 * rules the day out, or pairs the date with another weekday.
 */
export function noteConfirmsDay(e, day) {
  const note = String(e?.schedule_note || "");
  if (!note.trim() || !DAY_RX.test(String(day || ""))) return false;
  if (DAY_RX.test(String(e.start_date || "")) && day < e.start_date) return false;
  if (DAY_RX.test(String(e.end_date || "")) && day > e.end_date) return false;
  const { named, ruledOut, rule, everyDay, hedged } = readNote(e, note);
  if (ruledOut.includes(day)) return false;
  if (rule.closedDates && rule.closedDates.has(day)) return false;
  const listed = named.filter((x) => x.iso === day);
  if (listed.length) return listed.every((x) => x.weekday == null || x.weekday === weekdayOf(day));
  // A note that writes out its coming days ("Sat Dec 26; Sun Dec 27 and Sat
  // Jan 2") is a list: any weekday words in it ("prints weekdays without a
  // year") never add the days between. One date in passing prose is not a list.
  if (named.length > 1 && named.some((x) => x.iso > day)) return false;
  if (hedged || isMajorHoliday(day)) return false;
  if (rule.kind === "weekdays") return rule.weekdays.has(weekdayOf(day));
  // "open" also means "the note states nothing": only a written every-day cadence counts.
  return rule.kind === "open" && !e.select_nights && everyDay;
}

/**
 * True when the event's own schedule text rules `day` out: "Closed Dec 24, 25,
 * 31 and Jan 1", "No show Jan 1", a run's "except" dates. The same closed-day
 * reading the site's event lists use (lib/scheduleNoteDays.js scheduleRule
 * closedDates), plus the dates noteConfirmsDay already refuses.
 *
 * WHY (2026-12-30, Wayfind fix request): find_events listed McKee Jungle Lights
 * for Dec 31 and Jan 1 as "not confirmed" while its own schedule in the same
 * answer said "Closed Dec 24, 25, 31 and Jan 1". Unconfirmed means "may run";
 * a written closure means it does not, so the connector leaves it out.
 */
export function noteRulesOutDay(e, day) {
  const note = String(e?.schedule_note || "");
  if (!note.trim() || !DAY_RX.test(String(day || ""))) return false;
  const { ruledOut, rule } = readNote(e, note);
  return ruledOut.includes(day) || Boolean(rule.closedDates && rule.closedDates.has(day));
}

// One reading per distinct note and run start: a find_events call may ask about
// every day of a 92 day window for hundreds of events.
const readings = new Map();
function readNote(e, note) {
  const key = `${e.start_date || ""}|${e.select_nights ? 1 : 0}|${note}`;
  let r = readings.get(key);
  if (!r) {
    // "Daily hours are not published" describes hours, not an every-day run.
    const cadenceText = note.replace(/\b(?:daily|nightly)\s+(?:operating\s+|opening\s+)?(?:hours|prices|schedule|times)\b/gi, " ");
    const cadence = scheduleWeekdays(cadenceText);
    const written = writtenDates(note);
    r = {
      named: written.named.map((x) => ({ iso: isoIn(e, x), weekday: x.weekday })).filter((x) => x.iso),
      ruledOut: written.ruledOut.map((x) => isoIn(e, x)).filter(Boolean),
      rule: scheduleRule({ start_date: e.start_date, schedule_note: cadenceText, select_nights: e.select_nights }),
      everyDay: Boolean(cadence && cadence.size === 7),
      hedged: HEDGE_RX.test(note),
    };
    if (readings.size >= 4000) readings.clear();
    readings.set(key, r);
  }
  return r;
}
