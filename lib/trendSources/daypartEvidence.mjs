const eastern = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", hourCycle: "h23", minute: "2-digit",
});
const slots = new Set(["06", "12", "17"]);
const kinds = new Set(["local_coverage", "search_interest", "seasonal_context"]);

export function easternRefreshSlot(at) {
  if (!(at instanceof Date) || !Number.isFinite(at.valueOf())) return null;
  const p = Object.fromEntries(eastern.formatToParts(at).map(({type,value}) => [type,value]));
  if (!slots.has(p.hour) || Number(p.minute) > 9) return null;
  return `${p.year}-${p.month}-${p.day}:${p.hour}`;
}

// The caller must supply independently verified inventory already eligible for
// this visitor and local date. A clue may annotate a match, never add a stop.
export function matchEligibleEvidence(rows, { area, localDate, eligibleIds, now }) {
  if (!Number.isFinite(now) || !(eligibleIds instanceof Set) || !area || !localDate) return [];
  const seen = new Set();
  const matches = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || row.area !== area || row.localDate !== localDate
        || !eligibleIds.has(row.id) || seen.has(row.id) || !kinds.has(row.kind)) continue;
    const verified = Date.parse(row.verifiedAt), expires = Date.parse(row.expiresAt);
    if (!Number.isFinite(verified) || !Number.isFinite(expires) || verified > now || expires <= now) continue;
    seen.add(row.id);
    matches.push({ id: row.id, kind: row.kind });
  }
  return matches;
}
