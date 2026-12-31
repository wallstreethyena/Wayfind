// lib/pastMoments.js — does this text name something that is already over?
//
// WHY (owner, 2026-12-31): "Holidays at UTC" led Trending Now with "Santa's
// Grand Arrival Parade", which was on Nov 14, the first day of a run that goes
// to Jan 3. The run is real; the moment its line sells is gone. The same shape
// hides in names: "Festival of Lights & Tree Lighting" a month after the tree
// was lit.
//
// Pure text and calendar rules, no clock and no I/O. The caller passes the
// Eastern day (siteTodayStr). Precision first: a finding needs either a printed
// date that has passed, a holiday that has passed, or a one-time opening
// moment on a run that opened on an earlier day.

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RX = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DATE_RX = new RegExp(`\\b${MONTH_RX}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*[:%])(?:,?\\s+(20\\d{2}))?`, "gi");
// "Nov 14 to Jan 3", "Dec 5-23", "since Nov 14": the first date is the start of
// something that can still be running, never a finding by itself.
const RANGE_AFTER_RX = /^\s*(?:to|through|thru|until|till|and|&|-|–|—)\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?\d{1,2}\b/i;
const SINCE_BEFORE_RX = /\b(?:since|from|opened|opens|open|began|begins|starting|started|starts|running)\s+(?:on\s+)?(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?,?\s+)?$/i;

// Moments that happen once, at or near the start of a run.
const ONE_TIME_RX = /\b((?:santa(?:'|’)?s?\s+)?(?:grand\s+)?arrival(?:\s+(?:parade|party|celebration))?|parade(?!\s+of\b)|tree[\s-]lighting|lighting\s+ceremony|opening\s+(?:night|day|weekend|ceremony|party|celebration)|kick[\s-]?off(?:\s+party)?|ribbon[\s-]cutting|grand\s+opening|premiere)\b/gi;
// "nightly parade", "a parade every evening": it repeats, so it is not over.
const REPEATS_BEFORE_RX = /\b(?:nightly|daily|weekly|weekend|every\s+(?:night|day|evening|weekend|saturday|sunday|friday)|each\s+(?:night|day|evening|weekend))\s+(?:\w+\s+){0,2}$/i;
const REPEATS_AFTER_RX = /^s?\s*(?:every|each|nightly|daily|weekly|on\s+select\s+(?:nights|dates|days))\b/i;

// The last day each of these can still be offered, by month and day.
const HOLIDAY_WORDS = [
  { rx: /\bchristmas eve\b/i, last: "12-24" },
  { rx: /\bchristmas day\b/i, last: "12-25" },
  // Meeting Santa, not a name that has Santa in it ("Santa's SNOW! Adventure").
  { rx: /\b(?:pictures?|photos?|visits?|meet|breakfast|brunch|lunch) (?:and greet )?(?:with )?santa\b/i, last: "12-25" },
  { rx: /\bnew year(?:'|’)?s eve\b|\bnye\b/i, last: "12-31" },
  { rx: /\bnew year(?:'|’)?s day\b/i, last: "01-01" },
  { rx: /\bhalloween\b/i, last: "10-31" },
  { rx: /\bthanksgiving\b/i, last: "11-28" },
  { rx: /\bvalentine(?:'|’)?s day\b/i, last: "02-14" },
];

const pad = (n) => String(n).padStart(2, "0");

/** The year a bare month and day means inside a run (Nov to Jan crosses one). */
function yearFor(month, day, start, end, today) {
  const years = [...new Set([start, end, today].filter((v) => ISO.test(String(v || ""))).map((v) => Number(v.slice(0, 4))))];
  const inRun = years.map((y) => `${y}-${pad(month)}-${pad(day)}`)
    .find((iso) => ISO.test(start || "") && iso >= start && iso <= (ISO.test(end || "") ? end : start));
  if (inRun) return Number(inRun.slice(0, 4));
  // Outside the run: the nearest one to today, so "Jan 4" read on Dec 31 is
  // four days ahead and not a year old.
  const base = Number(today.slice(0, 4));
  const gap = (y) => Math.abs(Date.UTC(y, month - 1, day) - Date.UTC(base, Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10))));
  return [base - 1, base, base + 1].sort((a, b) => gap(a) - gap(b))[0];
}

/**
 * Everything in `text` that is already over on `today`.
 * @returns {Array<{phrase:string, reason:"past_date"|"past_holiday"|"one_time_moment"}>}
 */
export function pastMoments(text, { start = null, end = null, today } = {}) {
  const line = String(text || "").replace(/\s+/g, " ").trim();
  if (!line || !ISO.test(String(today || ""))) return [];
  const from = ISO.test(String(start || "").slice(0, 10)) ? String(start).slice(0, 10) : null;
  const to = ISO.test(String(end || "").slice(0, 10)) ? String(end).slice(0, 10) : from;
  const found = [];
  const add = (phrase, reason) => {
    const p = phrase.trim();
    if (!found.some((f) => f.phrase.toLowerCase() === p.toLowerCase())) found.push({ phrase: p, reason });
  };

  let futureDate = false;
  for (const m of line.matchAll(DATE_RX)) {
    const month = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1;
    const day = Number(m[2]);
    if (!month || day < 1 || day > 31) continue;
    const iso = `${m[3] ? Number(m[3]) : yearFor(month, day, from, to, today)}-${pad(month)}-${pad(day)}`;
    if (iso >= today) { futureDate = true; continue; }
    const before = line.slice(0, m.index);
    const after = line.slice(m.index + m[0].length);
    if (RANGE_AFTER_RX.test(after) || SINCE_BEFORE_RX.test(before)) continue;
    // The far end of a range that has finished ("Dec 5 to Dec 23") is a finding.
    add(m[0], "past_date");
  }

  for (const { rx, last } of HOLIDAY_WORDS) {
    const m = rx.exec(line);
    if (!m) continue;
    const [mm, dd] = last.split("-").map(Number);
    const iso = `${yearFor(mm, dd, from, to, today)}-${last}`;
    if (iso < today) add(m[0], "past_holiday");
  }

  // A one-time moment is over once the run it opened is into a later day. A
  // date still ahead in the same line can be the moment's own ("Parade Jan 2").
  if (from && from < today && to && to > from && !futureDate) {
    for (const m of line.matchAll(ONE_TIME_RX)) {
      const before = line.slice(0, m.index);
      const after = line.slice(m.index + m[0].length);
      if (REPEATS_BEFORE_RX.test(before) || REPEATS_AFTER_RX.test(after)) continue;
      add(m[0], "one_time_moment");
    }
  }
  return found;
}

/** Findings in an event's own name and in its one-line hook, kept apart. */
export function eventPastMoments(event, today) {
  const start = event?.date || event?.start_date || null;
  const end = event?.endDate || event?.end_date || start;
  const range = { start, end, today };
  return {
    name: pastMoments(event?.name || event?.event_name, range),
    hook: pastMoments(event?.hook || event?.card_hook, range),
  };
}
