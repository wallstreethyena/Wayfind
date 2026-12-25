// lib/visitorScheduleNote.js: the schedule note a visitor reads.
//
// wf_events.schedule_note is written by the verifier and often ends with the
// verifier's own bookkeeping: "start_time left null because show times vary",
// "price_min left null", "Ticket link left null until the official product
// page is confirmed", "(confidence medium)". That line is for the next
// verifier, not a reader. The event page printed the note word for word, so
// an SEO crawl (2026-12-04) found a literal "null" in the visible text of
// NADA Miami, A Beautiful Noise, Luminosa and the Ballet Palm Beach
// Nutcracker (37 wf_events rows carried such a sentence, 16 of them current).
//
// This keeps every visitor sentence word for word and removes only the
// bookkeeping (and a "coming soon" placeholder clause): a parenthetical that carries it, then the clause (split on
// ";") or sentence that carries it. Nothing is reworded and nothing is added.
// Pure; safe in any runtime (no lookbehind).

// A stored field name (start_time, is_free, price_min) or a literal empty
// value is never visitor copy. NaN is matched case sensitive so a name like
// "Nan" is never touched.
const FIELD_OR_EMPTY = /\b(?:null|undefined)\b|\b[a-z]+_[a-z][a-z_]*\b|\bconfidence (?:low|medium|high)\b/i;
const NAN = /\bNaN\b/;
// "Tickets coming soon", "market details coming soon": a promise of content
// the page does not have reads as an empty state (SEO crawl 2026-12-04, Palm
// Beach International Boat Show and the 5th Avenue South Christmas Walk). The
// clause goes; the facts around it stay.
const COMING_SOON = /\bcoming soon\b/i;
// The same bookkeeping in plain words (2026-12-16, found on 10 current rows once
// the note also answers the FAQ's hours): "Start time left blank because it
// varies by day", "This row is 2026-12-26", "(organizer page per scout)".
const BOOKKEEPING = /\bleft blank\b|\bthis row is\b|\bper scout\b/i;
// The researcher's own reading notes (2026-12-24, Gemini live audit in
// #ai-agent-handoffs: "Snowfall times for 2026 are not published, so none are
// stored", "Season was already underway", "the shorter Dec 31 date is stored
// until that conflict is resolved" were printed on Now Snowing Celebration and
// Sunset Walk Holiday Nights, both ranking for "celebration holiday"). What a
// page did not print, which page was read, and what was stored are notes for
// the next verifier, never visitor copy.
// 2026-12-24 (owner "FIX IT"): the Christmas research file has its own words for
// the same thing ("day by day availability not read", "end date not stated",
// "individual showtimes not shown") and wf_events had three more ("Page meta still
// says ... (stale line)", "Page prints no start time", "is labeled 2024 and is not
// used for 2026"). Uncertainty a visitor can act on ("prices not confirmed",
// "not announced yet") stays.
const RESEARCH = /\bnot (?:printed|recorded|captured|read|stated|shown|fetched)\b|\bstale (?:line|field)\b|\bfield stale\b|^page meta\b|\bpage prints no\b|\bno [\w ]{1,30} printed\b|\bmetadata\b|\bnot used for \d{4}\b|\bon an operator page\b|\bdoes(?: not|n't) print\b|\bpages? (?:read|fetched|checked)\b|\b(?:on|from) the page\b|\balready underway\b|^per\b/i;
const internal = (text) => FIELD_OR_EMPTY.test(text) || NAN.test(text) || COMING_SOON.test(text) || BOOKKEEPING.test(text) || RESEARCH.test(text);

// A sentence that weighs sources against each other ("is stored until that
// conflict is resolved", "says ... without a year; 2026 dates rest on the CVB
// listing", "its festival page says May 18-31; its contact page says May
// 18-30") is research from end to end: every clause of it goes, not only the
// clause that names the bookkeeping.
const SOURCE_DEBATE = /\bstored\b|\bconflict(?:s|ing)?\b|\bwithout a year\b|\byear (?:is )?not printed\b|\bprints? no year\b|\byear printed\b|\brests? on the\b|\bpage says\b.*\bpage says\b/i;

// "per the Town Center page (\"From November 28 ...\")", "per the city release",
// "per CVB listing", "(organizer registration page)": where the researcher
// read a fact. The fact stays, the
// citation goes.
const CITATION = /,?\s+per (?:the )?(?:[\w'&.-]+ ){0,3}?(?:page|listing|release|site|calendar|schedule)\b(?:\s*\("[^"]*"\))?/gi;

// A research placeholder standing alone ("unannounced") says nothing a reader can use.
const PLACEHOLDER = /^(?:unannounced|tbd|unknown|n\/a)\.?$/i;

// Sentences: a run of text up to terminal punctuation that is followed by
// whitespace or the end, so "$33.90", "p.m." mid sentence and a quoted "!"
// stay inside their sentence.
const SENTENCE = /(?:[^.!?]|[.!?](?!\s|$))+[.!?]*/g;

export function visitorScheduleNote(note) {
  if (typeof note !== "string") return "";
  let text = note.trim();
  if (!text) return "";
  // A month abbreviation before a day ("Dec. 26", "Jan. 2") is not the end of a
  // sentence; hold its stop aside so a dropped research sentence never leaves
  // half of a date behind.
  const MONTH_STOP = "\u0001";
  text = text.replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.(?=\s+\d)/g, "$1" + MONTH_STOP);
  // 0. "..., per the city release." -> "...". A doubled stop left behind is folded.
  text = text.replace(CITATION, "").replace(/([^.])\.\.(?!\.)/g, "$1.");
  // 1. "(start_time left null because it varies)" -> gone, the rest of the sentence stays.
  text = text.replace(/\s*\(([^()]*)\)/g, (whole, inner) => (internal(inner.trim()) || SOURCE_DEBATE.test(inner) || /\bpage\b/i.test(inner) ? "" : whole));
  const out = [];
  for (const raw of text.match(SENTENCE) || []) {
    const sentence = raw.trim();
    if (!sentence || PLACEHOLDER.test(sentence) || SOURCE_DEBATE.test(sentence)) continue;
    if (!internal(sentence)) { out.push(sentence); continue; }
    // 2. Only the clauses that carry the bookkeeping go.
    const end = /[.!?]$/.test(sentence) ? sentence.slice(-1) : ".";
    const body = sentence.replace(/[.!?]+$/, "");
    const kept = body.split(";").map((c) => c.trim()).filter((c) => c && !internal(c));
    if (!kept.length) continue;
    const joined = kept.join("; ");
    // The first clause went: the sentence now starts on the next one.
    out.push(joined.charAt(0).toUpperCase() + joined.slice(1) + end);
  }
  return out.join(" ").replace(/\s{2,}/g, " ").split(MONTH_STOP).join(".").trim();
}
