// The inventory caller owns event/venue verification and request eligibility.
// This module cannot upgrade a feed clue into proof or an event-level demand claim.
const TOPIC = new Set(['holiday_lights', 'parades', 'night_market']);
const REASONS = new Set(['seasonal_context', 'local_coverage', 'local_demand', 'search_interest']);
const DEVIATIONS = new Set(['over_budget', 'outside_time', 'price_unknown', 'availability_unknown']);
const HREF = /^\/(?:p|places|florida-events|events)\/[A-Za-z0-9_-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function buildPlannerCardEvidence({ request, inventory = [], snapshot, now }) {
  if (!request?.area || !DATE.test(request.date) || !Number.isFinite(now) || !Array.isArray(inventory)) return null;
  const topics = new Map((Array.isArray(snapshot?.clues) ? snapshot.clues : []).filter(clue =>
    TOPIC.has(clue?.topic) && clue.scope === 'florida_context' && clue.source === 'google_trending_rss' &&
    Number.isFinite(clue.timestamp) && clue.timestamp <= now && Number.isFinite(clue.expires) &&
    clue.expires > now && clue.expires <= clue.timestamp + 12 * 3600000
  ).map(clue => [clue.topic, clue.expires]));
  const contested = new Set();
  for (const row of inventory) {
    if (row?.area === request.area && row.date === request.date && row.status === 'conflict') contested.add(row.id);
  }
  const valid = inventory.filter(row => row && row.area === request.area && row.date === request.date &&
    typeof row.id === 'string' && row.id && !contested.has(row.id) && typeof row.name === 'string' && row.name.trim() &&
    typeof row.href === 'string' && HREF.test(row.href) && row.status === 'verified' &&
    Number.isFinite(row.verifiedAt) && row.verifiedAt <= now && Number.isFinite(row.expiresAt) && row.expiresAt > now);
  const wire = ({ id, href, name, date, verifiedAt, expiresAt, venue, timeLabel, priceLabel }) =>
    ({ id, href, name, date, verifiedAt, expiresAt, ...(typeof venue === 'string' && { venue }),
      ...(typeof timeLabel === 'string' && { timeLabel }), ...(typeof priceLabel === 'string' && { priceLabel }) });
  const hasBudget = request.budget != null;
  const best = valid.find(row => row.intentFit === true && row.timeFit === true && row.availability === 'available' &&
    (!hasBudget || row.budgetFit === true));
  const ids = new Set(best ? [best.id] : []);
  const links = new Set(best ? [best.href] : []);
  const nearby = [];
  for (const row of valid) {
    if (!row.distinctOption || ids.has(row.id) || links.has(row.href) || row.availability === 'sold_out') continue;
    const proof = row.localEvidence;
    const asserted = proof?.id === row.id && proof?.area === row.area && proof?.date === row.date &&
      REASONS.has(proof?.reason) && Number.isFinite(proof?.observedAt) && proof.observedAt <= now &&
      Number.isFinite(proof.expiresAt) && proof.expiresAt > now;
    // A generic Florida topic can only surface an independently verified seasonal option.
    const contextual = topics.has(row.catalogTopic) && row.seasonal === true;
    if (!asserted && !contextual) continue;
    const deviations = new Set(Array.isArray(row.deviations) ? row.deviations.filter(d => DEVIATIONS.has(d)) : []);
    if (row.timeFit !== true) deviations.add('outside_time');
    if (row.availability !== 'available') deviations.add('availability_unknown');
    if (hasBudget && row.budgetFit !== true) deviations.add(row.budgetFit === false ? 'over_budget' : 'price_unknown');
    const details = wire(row);
    if (asserted) details.expiresAt = Math.min(details.expiresAt, proof.expiresAt);
    else details.expiresAt = Math.min(details.expiresAt, topics.get(row.catalogTopic));
    nearby.push({ ...details, reason: asserted ? proof.reason : 'seasonal_context',
      observedAt: asserted ? proof.observedAt : row.verifiedAt,
      ...(deviations.size ? { deviations: [...deviations] } : {}) });
    ids.add(row.id);
    links.add(row.href);
  }
  return { ...(best ? { bestMatch: wire(best) } : { noVerifiedMatch: true }), nearby };
}
