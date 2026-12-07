// Extra table phrasings for the booking visibility flag. The existing reader
// (lib/guestReserveIntent.js) is unchanged. This wrapper only adds phrases it
// misses, and it refuses bookstore, "booked solid", Facebook, and tickets.
import {
  normalizeGenericTypos,
  parseReserveIntent,
  resolveReserveDate,
  resolveReserveParty,
  resolveReserveTime,
} from "./guestReserveIntent.js";

const NOT_TABLE = /\b(?:tickets?|tours?|hotels?|rooms?|flights?|rides?|boats?|cruises?)\b/i;
const BOOKED_SOLID = /\bbooked\s+solid\b/i;
const BOOKSTORE = /\bbook\s*stores?\b/i;
const BOOK_NOUN = /\b(?:a|the|my|your|this|that)\s+books?\b|\b(?:read|reading|reads|wrote|write|buy|bought)\b/i;
const FACEBOOK = /\bfacebook\b/i;
const TABLE_WORD = /\b(?:tables?|reservations?|reserve)\b/i;
const GET_IN = /\bget\s+(?:us|me)\s+in\b/i;
const BOOK_MEAL = /\b(?:book|reserve)\s+(?:a\s+|us\s+)?(?:dinner|lunch|brunch)\b/i;

function pack(text, today) {
  const out = {};
  const date = resolveReserveDate(text, today);
  const time = resolveReserveTime(text);
  const partySize = resolveReserveParty(text);
  if (date) out.date = date;
  if (time) out.time = time;
  if (partySize) out.partySize = partySize;
  return out;
}

function matchedByFor(intent) {
  if (intent && intent.query) return "named_place";
  if (intent && intent.cuisine) return "cuisine";
  if (intent && (intent.partySize || intent.date || intent.time)) return "party_time";
  return "reader";
}

/** { intent, matchedBy } or null. Intent fields are only date, time, party, and what the shared reader already allows. */
export function matchBookingReserveIntent(message, today) {
  const text = normalizeGenericTypos(String(message || "").slice(0, 300));
  if (!text.trim()) return null;
  if (NOT_TABLE.test(text) || BOOKED_SOLID.test(text)) return null;
  if (BOOKSTORE.test(text) && !TABLE_WORD.test(text)) return null;
  if (BOOK_NOUN.test(text) && !TABLE_WORD.test(text) && !/\b(?:dinner|lunch|brunch)\b/i.test(text) && !GET_IN.test(text)) return null;
  if (FACEBOOK.test(text) && !TABLE_WORD.test(text)) return null;

  const parsed = parseReserveIntent(text, today);
  if (parsed) return { intent: parsed, matchedBy: matchedByFor(parsed) };

  if (GET_IN.test(text)) return { intent: pack(text, today), matchedBy: "get_in" };
  if (BOOK_MEAL.test(text)) return { intent: pack(text, today), matchedBy: "dinner" };
  if (/\breservations?\b/i.test(text) && (resolveReserveParty(text) || resolveReserveDate(text, today))) {
    return { intent: pack(text, today), matchedBy: "party_time" };
  }
  if (/\b(?:book|reserve)\b/i.test(text) && TABLE_WORD.test(text)) {
    return { intent: pack(text, today), matchedBy: "phrase" };
  }
  return null;
}
