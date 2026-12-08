// How many places in committed repo data would become agent eligible if the
// allowlist grew to every place that already has reservation data or a platform
// link. Pure: the caller passes the ids it read. This does not read the database
// and it does not change lib/bookingAgent/placeAllowlist.js.

export function countAgentEligibleIfWidened({ allowlist = [], platformLinkIds = [], reservationPlaceIds = [] } = {}) {
  const allow = new Set((allowlist || []).map((id) => String(id || "").trim()).filter(Boolean));
  const all = new Set();
  for (const id of [...platformLinkIds, ...reservationPlaceIds]) {
    const clean = String(id || "").trim();
    if (clean) all.add(clean);
  }
  let alreadyAllowlisted = 0;
  for (const id of all) if (allow.has(id)) alreadyAllowlisted += 1;
  return {
    total: all.size,
    alreadyAllowlisted,
    wouldBecomeEligible: all.size - alreadyAllowlisted,
  };
}
