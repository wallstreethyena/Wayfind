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

// Geographic gate also applies to a saved/manual center and a real local fix.
export function isGreenvilleCenter(point) {
  if (!Number.isFinite(point?.lat) || !Number.isFinite(point?.lng)) return false;
  const rad = Math.PI / 180;
  const a = Math.sin((point.lat - GREENVILLE_CENTER.lat) * rad / 2) ** 2
    + Math.cos(point.lat * rad) * Math.cos(GREENVILLE_CENTER.lat * rad)
      * Math.sin((point.lng - GREENVILLE_CENTER.lng) * rad / 2) ** 2;
  return 2 * 3958.76 * Math.asin(Math.min(1, Math.sqrt(a))) <= GREENVILLE_RADIUS_MI;
}

const HOME_POSTERS = {
  christmas: ["Greenville Christmas", "Markets, lights and winter outings"],
  today: ["Explore Greenville", "Parks, museums and local favorites"],
  breakfast: ["Breakfast Picks", "Biscuits, crêpes and coffee"],
  eat: ["Worth Eating", "Greenville restaurants and cafés"],
  family: ["Family Day", "Family outings around Greenville"],
  tonight: ["Night Out", "Live music and evening spots"],
  datenight: ["Date Night", "Dinner and a night downtown"],
  events: ["Greenville Events", "Shows, games and local calendars"],
};

export function greenvilleHomePosters(rails) {
  return rails.filter((rail) => HOME_POSTERS[rail.id]).map((rail) => {
    const [title, short] = HOME_POSTERS[rail.id];
    return { ...rail, title, short, sub: short, href: null, opensPage: false,
      // The Florida Christmas poster, with the place name set to Greenville. Same ornament, string, script, and gold line.
      ...(rail.id === "christmas" ? { livePosterSrc: "/cards-v8/greenville-christmas.webp" } : {}) };
  });
}
