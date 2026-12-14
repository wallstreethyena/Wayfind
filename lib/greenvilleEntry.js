// A curated regional entry, not a claim that the metered inventory market is live.
export const GREENVILLE_HREF = "/greenville-sc";
export const GREENVILLE_CENTER = Object.freeze({ lat: 34.8526, lng: -82.394 });
export const GREENVILLE_RADIUS_MI = 30;
const exact = new Set(["greenville", "greenville sc", "greenville south carolina", "greenville sc usa", "greenville south carolina usa"]);
function normalize(value) {
  const text = String(value || "").toLowerCase().replace(/[,.]/g, " ").trim().replace(/\s+/g, " ");
  // Accept a split name, a missing L or a swapped final pair. Keep the
  // entire suffix so a different state or venue can never become a city hit.
  return text.replace(/^green ?v ?il(?:le|el|e)(?= |$)/, "greenville")
    .replace(/\bs c\b/, "sc").replace(/\bu s a\b/, "usa");
}
export function isGreenvilleArea(s) { return exact.has(normalize(s)); }
export function greenvilleAreaSuggestion(s) {
  const q = normalize(s);
  if (q.length < 4 || !Array.from(exact).some((form) => form.startsWith(q))) return null;
  return {
    kind: "area", placeId: "city:greenville-sc", text: "Greenville, SC",
    city: { name: "Greenville, SC, USA", ...GREENVILLE_CENTER, isArea: true, curatedMarketHref: GREENVILLE_HREF },
  };
}
