// Client-only, one-use link between place search and the existing planner.
export const SEARCH_PLANNER_PATH = "/plan-my-day?from=ai-search";
const KEY = "wf_search_planner_once_v1";
const MAX_AGE_MS = 5 * 60_000;
const MAX_NOTES = 1200;

export function looksLikeOutingRequest(input) {
  if (typeof input !== "string") return false;
  const q = input.trim();
  if (q.length < 8 || q.length > MAX_NOTES) return false;
  if (/^(?:please\s+)?(?:plan(?:\s+(?:me|us|my|our|a|an))?\s+(?:a\s+|an\s+)?(?:day|night|weekend|outing|trip|date|dinner)|build\s+(?:me\s+|us\s+)?(?:a\s+|an\s+)?(?:plan|itinerary)|make\s+(?:me\s+|us\s+)?(?:a\s+|an\s+)?(?:plan|itinerary))\b/i.test(q)) return true;
  const signals = [
    /\b(?:tonight|today|tomorrow|this weekend|saturday|sunday|monday|tuesday|wednesday|thursday|friday)\b/i,
    /\b(?:after|before|by|from|at|until)\s+\d{1,2}(?::\d{2})?\b|\b\d{1,2}(?::\d{2})?\s*[ap]\.?m\b/i,
    /\$\s*\d|\b\d+\s*(?:dollars|bucks)\b|\b(?:under|budget(?: of)?)\s+\d+\b/i,
    /\b(?:for\s+)?(?:\d+|two|three|four|five|six)\s+(?:people|adults|kids|teens|children)\b|\b(?:with|for)\s+(?:my |our |the )?(?:kids|teens|family|daughters)\b/i,
    /\b(?:rain|raining|rainy|indoors?|outdoors?|wheelchair|parking)\b/i,
  ].filter((re) => re.test(q)).length;
  return signals >= 3 || (signals >= 2 && /\b(?:things to do|what can we do|what should we do|where (?:can|should) we|dinner|date night|family outing|itinerary|day trip|activities|night out)\b/i.test(q));
}

// Greenville search is curated; Plan My Day currently plans Florida only.
export function searchOutingAction(input, greenvillePinned = false) {
  if (!looksLikeOutingRequest(input)) return null;
  const q = input.toLowerCase().replace(/\s+/g, " ");
  if (!/\bgreenville\b/.test(q)) return greenvillePinned ? null : "planner";
  if (/\bgreenville\s*,?\s+(?:n\.?\s*c\.?\b|north carolina\b|texas\b|mississippi\b|michigan\b|alabama\b|ohio\b|florida\b)/
        .test(q)
      || /\b(?:charlotte|asheville|sarasota|tampa|orlando|miami|jacksonville|florida|north carolina|either|versus|vs|or)\b/.test(q)) return null;
  return "greenville";
}

export function saveSearchPlannerDraft(storage, query, areaHint = "", now = Date.now()) {
  if (searchOutingAction(query) !== "planner" || !Number.isFinite(now)) return false;
  try {
    storage.setItem(KEY, JSON.stringify({ notes: query.trim(), areaHint: typeof areaHint === "string" ? areaHint.trim().slice(0, 100) : "", at: now }));
    return true;
  } catch {
    return false;
  }
}

export function takeSearchPlannerDraft(storage, now = Date.now()) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    storage.removeItem(KEY);
    if (raw.length > 10_000) return null;
    const saved = JSON.parse(raw);
    if (!Number.isFinite(now) || !Number.isFinite(saved?.at) || saved.at > now || now - saved.at > MAX_AGE_MS || searchOutingAction(saved.notes) !== "planner") return null;
    return { notes: saved.notes.trim(), areaHint: typeof saved.areaHint === "string" ? saved.areaHint.trim().slice(0, 100) : "" };
  } catch {
    return null;
  }
}

export function matchSearchPlannerHint(areas, hint) {
  if (!hint || !Array.isArray(areas)) return null;
  const city = (s) => String(s ?? "").split(",")[0].trim().toLowerCase();
  const exact = areas.filter((a) => city(a.name) === city(hint) || city(a.slug) === city(hint));
  return exact.length === 1 ? exact[0] : null;
}
