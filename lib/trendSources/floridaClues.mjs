// Florida RSS is statewide context, never proof of local/event demand.
// The caller supplies the existing bounded, credential-free public transport.
const FLORIDA_RSS = "https://trends.google.com/trending/rss?geo=US-FL";
const MAX_AGE = 12 * 60 * 60 * 1000;
const MAX_ITEMS = 40;
const MAX_BYTES = 128 * 1024;
const TOPICS = [
  ["holiday_lights", /\b(?:christmas|holiday|winter)\s+lights?\b|\blights?\s+(?:festival|display)\b|\blights in bloom\b/],
  ["parades", /\b(?:(?:christmas|holiday|boat)\s+parade|parade of lights)\b/],
  ["night_market", /\b(?:(?:holiday|christmas)\s+market|night market)\b/],
  ["weather_context", /^(?:weather|clima|m[ée]t[ée]o)$|\b(?:weather forecast|rain forecast|cold front)\b/],
];

export function deriveFloridaClues(items, now) {
  if (!Number.isFinite(now)) return [];
  const picked = new Map();
  for (const item of (Array.isArray(items) ? items : []).slice(0, MAX_ITEMS)) {
    const title = String(item?.title ?? "").trim().toLowerCase();
    const observed = Date.parse(item?.pubDate || "");
    if (!title || title.length > 140 || !Number.isFinite(observed) || observed > now || now - observed >= MAX_AGE) continue;
    for (const [topic, rule] of TOPICS) {
      if (!rule.test(title) || observed <= (picked.get(topic)?.timestamp ?? -Infinity)) continue;
      picked.set(topic, { topic, scope:"florida_context", source:"google_trending_rss",
        timestamp: observed, expires: observed + MAX_AGE });
    }
  }
  return [...picked.values()];
}

export async function collectFloridaClues({ getPublic, parseRss, now }) {
  if (typeof getPublic !== "function" || typeof parseRss !== "function" || !Number.isFinite(now)) return { ok:false, clues:[] };
  try {
    const response = await getPublic(FLORIDA_RSS);
    if (!response.ok || !response.body || Number(response.headers.get("content-length")) > MAX_BYTES) return { ok:false, clues:[] };
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let size = 0, payload = "";
    try {
      for (;;) {
        const {value,done} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); return { ok:false, clues:[] }; }
        payload += decoder.decode(value,{stream:true});
      }
      payload += decoder.decode();
    } finally { reader.releaseLock(); }
    if (!/<rss\b/i.test(payload) || !/<channel\b/i.test(payload)) return { ok:false, clues:[] };
    return { ok:true, clues:deriveFloridaClues(parseRss(payload),now) };
  } catch { return { ok:false, clues:[] }; }
}
