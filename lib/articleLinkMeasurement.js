// Explicit link intent, independent of React. A Maps search is a map open;
// only a route URL or an explicitly labelled directions resource is directions.
// Never infer a completed journey, and never emit both series for one link.
const DIRECTIONS_INFORMATION_URLS = new Set([
  "https://www.fws.gov/locations/merritt-island-national-wildlife-refuge",
  "https://renningers.net/mt-dora/contact",
]);
export function articleLinkMeasurement(href, label = "") {
  let url;
  try { url = new URL(href); } catch { return null; }
  if (url.protocol !== "https:") return null;
  const google = /^(?:www\.)?google\.com$/.test(url.hostname) && /^\/maps(?:\/|$)/.test(url.pathname);
  const apple = url.hostname === "maps.apple.com";
  if (google || apple) {
    const route = /\/maps\/dir(?:\/|$)/.test(url.pathname) || url.searchParams.has("daddr") || url.searchParams.has("destination");
    return { event: route ? "directions" : "map_open", map_action: route ? "navigation" : "map_search", outbound_domain: url.hostname };
  }
  if (/\bdirections\b/i.test(label) && (/(?:^|\/)directions(?:\/|$)/i.test(url.pathname)
    || DIRECTIONS_INFORMATION_URLS.has(url.origin + url.pathname.replace(/\/$/, "")))) {
    return { event: "directions", map_action: "information", outbound_domain: url.hostname };
  }
  return null;
}
