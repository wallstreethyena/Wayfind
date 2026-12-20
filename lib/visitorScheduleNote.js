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
const internal = (text) => FIELD_OR_EMPTY.test(text) || NAN.test(text) || COMING_SOON.test(text) || BOOKKEEPING.test(text);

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
  // 1. "(start_time left null because it varies)" -> gone, the rest of the sentence stays.
  text = text.replace(/\s*\(([^()]*)\)/g, (whole, inner) => (internal(inner) ? "" : whole));
  const out = [];
  for (const raw of text.match(SENTENCE) || []) {
    const sentence = raw.trim();
    if (!sentence || PLACEHOLDER.test(sentence)) continue;
    if (!internal(sentence)) { out.push(sentence); continue; }
    // 2. Only the clauses that carry the bookkeeping go.
    const end = /[.!?]$/.test(sentence) ? sentence.slice(-1) : ".";
    const body = sentence.replace(/[.!?]+$/, "");
    const kept = body.split(";").map((c) => c.trim()).filter((c) => c && !internal(c));
    if (kept.length) out.push(kept.join("; ") + end);
  }
  return out.join(" ").replace(/\s{2,}/g, " ").trim();
}
