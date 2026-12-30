// Accept only the server's verified, traveler-facing DTO. Never put raw signals here.
const OWNED_DETAIL = /^\/(?:p|places|florida-events|events)\/(?:[A-Za-z0-9._~:-]|%[A-Fa-f0-9]{2})+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const REASON = Object.freeze({
  seasonal_context: "Local seasonal pick",
  local_coverage: "Featured in local coverage",
  search_interest: "Search interest is rising",
  local_demand: "Getting more attention on Wayfind",
});
const DEVIATION = Object.freeze({
  over_budget: "Over your budget",
  outside_time: "Outside your requested time",
  price_unknown: "Price not confirmed",
  availability_unknown: "Availability not confirmed",
});

/** @typedef {{id:string,href:string,name:string,date:string,venue?:string,timeLabel?:string,priceLabel?:string,verifiedAt:number,expiresAt:number}} VerifiedCard */
/** @typedef {VerifiedCard & { reason: keyof typeof REASON, observedAt:number, deviations?:Array<keyof typeof DEVIATION> }} ContextCard */
/** @typedef {{bestMatch?: VerifiedCard, noVerifiedMatch?:true, nearby?:ContextCard[]}} RecommendationCards */

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function pickSafeCard(value, dates, now) {
  if (!value || typeof value !== "object" || !dates.has(value.date)) return null;
  const id = text(value.id, 150);
  const name = text(value.name, 120);
  const href = text(value.href, 350);
  if (!id || !name || !OWNED_DETAIL.test(href) || !Number.isFinite(value.verifiedAt) ||
      value.verifiedAt > now || !Number.isFinite(value.expiresAt) || value.expiresAt <= now) return null;
  try {
    if (/[/\\]/.test(decodeURIComponent(href.split("/").at(-1))) ||
        [".", ".."].includes(decodeURIComponent(href.split("/").at(-1)))) return null;
  } catch { return null; }
  return {
    id, name, href, date: value.date, expiresAt: value.expiresAt,
    venue: text(value.venue, 100), timeLabel: text(value.timeLabel, 48), priceLabel: text(value.priceLabel, 72),
  };
}

/** @param {RecommendationCards|null|undefined} payload */
export function prepareDayRecommendations(payload, { dates, now = Date.now() } = {}) {
  const validDates = new Set(Array.isArray(dates) ? dates.filter(x => typeof x === "string" && DATE.test(x)) : []);
  const result = { bestMatch: null, noVerifiedMatch: false, nearby: [], nextExpiry: null };
  if (!payload || !validDates.size || !Number.isFinite(now)) return result;

  // Only the server can say there was no verified fit. Missing data is not that verdict.
  if (payload.noVerifiedMatch === true) result.noVerifiedMatch = true;
  else if (!payload.bestMatch?.deviations?.length) result.bestMatch = pickSafeCard(payload.bestMatch, validDates, now);
  const seenIds = new Set(result.bestMatch ? [result.bestMatch.id] : []);
  const seenLinks = new Set(result.bestMatch ? [result.bestMatch.href] : []);
  for (const raw of Array.isArray(payload.nearby) ? payload.nearby : []) {
    const card = pickSafeCard(raw, validDates, now);
    if (!card || seenIds.has(card.id) || seenLinks.has(card.href) ||
        !Object.hasOwn(REASON, raw.reason) || !Number.isFinite(raw.observedAt) ||
        raw.observedAt > now) continue;
    const deviations = raw.deviations == null ? [] : raw.deviations;
    if (!Array.isArray(deviations) || deviations.some(value => !Object.hasOwn(DEVIATION, value))) continue;
    result.nearby.push({
      ...card,
      reason: REASON[raw.reason],
      deviations: [...new Set(deviations)].map(value => DEVIATION[value]),
    });
    seenIds.add(card.id);
    seenLinks.add(card.href);
  }
  const expiries = [result.bestMatch, ...result.nearby].filter(Boolean).map(card => card.expiresAt);
  if (expiries.length) result.nextExpiry = Math.min(...expiries);
  return result;
}
