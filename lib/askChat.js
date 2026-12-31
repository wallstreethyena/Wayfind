// lib/askChat.js: the one door into the Wayfind chat (owner 2026-12-30: chat embedded in "Search a place or city", not a
// separate Santa button). The search box on the app home and the "Ask Wayfind" pill in the top row of every other page
// both open it from here. PURE except openAskChat, which only runs in the browser.
import { openWayfindPlanner } from "./plannerCompanionBridge.js";
import { looksLikeOutingRequest } from "./searchPlannerHandoff.mjs";

export const ASK_LABEL = "Ask Wayfind";
const MAX_TEXT = 500;

const words = (q) => q.split(/\s+/).filter(Boolean).length;

// Openings only a question or a request has. A place name can start with "What" or "How" ("What the Pho", "How Sweet It
// Is"), so those need the verb a question carries.
const QUESTION = /^(?:(?:what|where|when|who|which|how)(?:'s|\s+(?:is|are|was|can|could|do|does|should|would|will|to|time|much|many|far|long|kind|places?|things?|restaurants?|events?|beach(?:es)?))|(?:can|could|should|would|do|does|is|are)\s+(?:i|you|we|there|it|they|the)|(?:find|show|get|give|tell|help|book|plan|build|suggest|recommend)\s+(?:me|us|my|our|a|an|some|the)|(?:i|we)(?:'m|'re|'d|\s+(?:am|are|want|need|would|have|like))|(?:i|we)\s+(?:love|feel)|looking\s+for|any\s+(?:good|ideas|suggestions|recommendations|fun))\b/i;

/** True for a sentence the chat should answer, false for a place, city, address or business name the search should find. */
export function looksLikeChatQuestion(input) {
  if (typeof input !== "string") return false;
  const q = input.trim().replace(/[\u2018\u2019]/g, "'");
  // Greenville, SC has its own curated search; the chat only covers Florida.
  if (!q || q.length > MAX_TEXT || /\bgreenville\b/i.test(q)) return false;
  if (words(q) >= 3 && /\?\s*$/.test(q)) return true;
  if (words(q) >= 4 && QUESTION.test(q)) return true;
  return looksLikeOutingRequest(q);
}

/**
 * Opens the chat. A typed question is sent as written, because the visitor pressed Enter or the Ask button on it.
 * Anything shorter waits in the message box unsent, so a half typed word never becomes an AI request.
 */
export function openAskChat({ surface, text = "", city = "", pathname = "" } = {}) {
  const typed = String(text || "").trim().slice(0, MAX_TEXT);
  const send = looksLikeChatQuestion(typed);
  return openWayfindPlanner({
    surface,
    voice: "wayfind",
    pathname: pathname || (typeof window !== "undefined" ? window.location.pathname : "/"),
    hello: true,
    ...(city ? { city } : {}),
    ...(typed ? (send ? { prompt: typed } : { draft: typed }) : {}),
  });
}
