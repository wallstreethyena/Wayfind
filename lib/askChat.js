// lib/askChat.js: the one door into the Wayfind chat (owner 2026-12-30: chat embedded in "Search a place or city", not a
// separate Santa button). The search box on the app home and the "Ask Wayfind" pill in the top row of every other page
// both open it from here. PURE except openAskChat, which only runs in the browser.
import { openWayfindPlanner } from "./plannerOpen.js";
import { looksLikeOutingRequest } from "./searchPlannerHandoff.mjs";

export const ASK_LABEL = "Ask Wayfind";
const MAX_TEXT = 500;

const words = (q) => q.split(/\s+/).filter(Boolean).length;

// Sending a business name to the chat is worse than searching a question, so a sentence needs BOTH a question's opening and
// something a visitor asks about. "Build A Bear Workshop Orlando", "Can You Escape Orlando" and "Who's On First Sports Bar"
// open like a question and ask nothing.
const OPENING = /^(?:(?:what|where|when|who|which|how)(?:'s|\s+(?:is|are|was|can|could|do|does|should|would|will|to|time|much|many|far|long|late|kind|places?|things?|restaurants?|events?|beach(?:es)?))|(?:can|could|should|would|will|do|does|is|are)\s+(?:i|you|we|there|it|they|the)|(?:find|show|get|give|tell|help|suggest|recommend)\s+(?:me|us)|(?:plan|build)\s+(?:me|us|my|our|a|an)|book\s+(?:me|us|my|our|a\s+table)|(?:somewhere|someplace|anywhere)\s+(?:(?:good|nice|fun|cheap|quiet|new)\s+)?(?:for|to|with|near|in|by|on)|a\s+(?:good\s+|nice\s+|fun\s+)?(?:place|spot|restaurant)\s+(?:for|to|with)|(?:i|we)(?:'m|'re|'d|\s+(?:am|are|want|need|would|have|like))|looking\s+for|any\s+(?:good|ideas|suggestions|recommendations))\b/i;
const ASKS = /\b(?:tonight|today|tomorrow|(?:this|next)\s+week(?:end)?|weekend|morning|afternoon|evening|night|right now|near(?:by)?|around|close|open|eat|hungry|dinner|lunch|breakfast|brunch|drinks?|coffee|tacos|pizza|sushi|seafood|music|beach(?:es)?|kids?|family|date|trip|day|itinerary|things|fun|quiet|romantic|cheap|free|rain|weather|tickets?|events?|table|restaurants?|places?|spots?|shows?|good|best)\b/i;

/** True for a sentence the chat should answer, false for a place, city, address or business name the search should find. */
export function looksLikeChatQuestion(input) {
  if (typeof input !== "string") return false;
  const q = input.trim().replace(/[\u2018\u2019]/g, "'");
  // Greenville, SC has its own curated search; the chat only covers Florida.
  if (!q || q.length > MAX_TEXT || /\bgreenville\b/i.test(q)) return false;
  if (words(q) >= (/\?\s*$/.test(q) ? 3 : 4) && OPENING.test(q) && ASKS.test(q.replace(OPENING, " $& "))) return true;
  if (words(q) >= 4 && /\?\s*$/.test(q) && ASKS.test(q) && !/^\S*[A-Z]\S*(?:\s+\S*[A-Z]\S*)+\s*\?$/.test(q)) return true;
  return looksLikeOutingRequest(q);
}

const plain = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** True when autocomplete already shows a place whose name starts the way the visitor's words do: they typed a name. */
export function namesASuggestion(input, suggestions) {
  const start = plain(input).split(" ").slice(0, 3).join(" ");
  if (start.split(" ").length < 3) return false;
  return (Array.isArray(suggestions) ? suggestions : []).some((s) => s && s.kind === "place" && plain(s.text).startsWith(start));
}

/**
 * Opens the chat. A typed question is sent as written, because the visitor pressed Enter or the Ask button on it.
 * Anything shorter waits in the message box unsent, so a half typed word never becomes an AI request. `submitted` is for
 * words the visitor already sent to the search, which found nothing.
 */
export function openAskChat({ surface, text = "", city = "", pathname = "", submitted = false } = {}) {
  const typed = String(text || "").trim().slice(0, MAX_TEXT);
  const send = submitted || looksLikeChatQuestion(typed);
  return openWayfindPlanner({
    surface,
    voice: "wayfind",
    pathname: pathname || (typeof window !== "undefined" ? window.location.pathname : "/"),
    hello: true,
    ...(city ? { city } : {}),
    ...(typed ? (send ? { prompt: typed } : { draft: typed }) : {}),
  });
}
