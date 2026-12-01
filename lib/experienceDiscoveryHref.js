import { experienceFacet, experienceProfile } from "./experienceCatalog.js";
import { safeUrl } from "./links.js";
import { nearestOwnedCityName } from "./locationHonesty.js";
import { resolveSearchCity } from "./searchIntent.js";
import { experienceSearchParams, searchSharePath } from "./searchShareUrl.js";

export function cardExperienceFacet(key, label) {
  if (key === "type") return experienceFacet(label)?.id || cardExperienceFacet("cuisine", label);
  if (key !== "cuisine") return experienceFacet(key)?.id || null;
  if (typeof label !== "string") return null;
  return experienceFacet(`cuisine:${label}`)?.id || null;
}

export function experienceDiscoveryNear(row) {
  const locality = row?.postal_city || row?.postalCity || row?.locality || row?.city || row?.city_slug;
  const query = locality && row.state && !String(locality).includes(",") ? `${locality}, ${row.state}` : locality;
  const { city, text } = resolveSearchCity({ query });
  if (city.source === "query" && !text) return `${city.name}, ${city.state}`;
  return nearestOwnedCityName(Number(row?.lat ?? NaN), Number(row?.lng ?? NaN));
}

export function experienceDiscoveryHref({ facet, title, near, similar } = {}) {
  const normalized = experienceSearchParams({ facet, similar });
  if (!normalized.facets.length && !normalized.similar) return null;
  const query = (typeof title === "string" && title.trim()) || experienceFacet(normalized.facets[0])?.query;
  return query ? searchSharePath({ q: query, facet: normalized.facets, near, similar: normalized.similar }) : null;
}

const EVENT_SCHEDULE_CHIPS = new Set(["schedule", "undated", "nights", "closing", "timed", "overnight"]);

export function eventDiscoveryChips(chips, event) {
  const { facets } = event.experienceProfile || experienceProfile(event, { kind: "event" });
  const detailHref = safeUrl(event.detailHref);
  const scheduleSource = event.link_ok !== false
    ? [event.visit_source_url, event.official_event_url, event.event_page_url, event.source_url, event.url].map(safeUrl).find(Boolean)
    : null;
  const schedule = detailHref?.startsWith("/") ? detailHref.split("#")[0] + "#event-schedule" : scheduleSource;
  const near = experienceDiscoveryNear(event);

  return chips.map((chip) => {
    if (EVENT_SCHEDULE_CHIPS.has(chip.key) && schedule) return { ...chip, href: schedule };
    let facet = cardExperienceFacet(chip.key, chip.label);
    if (chip.key === "price") facet = /^free(?: admission| entry)?$/i.test(String(chip.label || "").trim()) ? "free" : null;
    if (chip.key === "age") facet = experienceFacet(chip.label)?.id;
    if (!facets.includes(facet)) return chip;
    const href = experienceDiscoveryHref({ facet, near });
    return href ? { ...chip, href } : chip;
  });
}
