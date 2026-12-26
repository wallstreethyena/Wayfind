// Guide navigation is shared across assistant hosts. This label measures the
// connector surface, NOT the identity of an assistant or a conversion.
export const GUIDE_TRACK = "utm_source=wayfind_connector&utm_medium=connector";

// Self-contained by design: the very same validator runs in the isolated card UI.
// Only owned published guide/hub path shapes, no redirects, credentials or fragments.
// A historical or unverified UTM-only query is stripped; never infer a provider.
// Our exact neutral pair alone survives. Arbitrary query keys are rejected.
export function guideLink(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  const match = /^https:\/\/www\.gowayfind\.com(\/[^?\s#\\]*)(?:\?([^#\s\\]*))?$/.exec(value);
  if (!match) return null;
  const path = match[1];
  if (!/^\/guides\/[a-z0-9][a-z0-9-]{0,159}$/.test(path) &&
      !/^\/christmas-in-florida\/[a-z0-9][a-z0-9-]{0,159}$/.test(path) &&
      !["/guides","/florida-events","/christmas-in-florida","/new-years-in-florida","/florida/this-weekend","/florida/weekend","/reports/florida-free-things-to-do-index-2027"].includes(path)) return null;
  const query = match[2];
  const base = "https://www.gowayfind.com" + path;
  if (!query) return base;
  if (query === "utm_source=wayfind_connector&utm_medium=connector") return base + "?" + query;
  if ([...new URLSearchParams(query)].every(([key]) => key === "utm_source" || key === "utm_medium")) return base;
  return null;
}
export const guideConnectorPage = path => typeof path === "string" && !/[?#]/.test(path)
  ? guideLink("https://www.gowayfind.com"+path+"?"+GUIDE_TRACK) : null;
