import { buildPlannerCardEvidence } from './plannerCardEvidence.mjs';

const DAY = 86400000;
const MINUTES = /^([01]\d|2[0-3]):([0-5]\d)(?::00)?$/;
const minute = value => {
  const m = MINUTES.exec(value ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const normalize = value => String(value ?? '').trim().toLowerCase();
const TOPICS = new Set(['holiday_lights', 'parades', 'night_market']);

// Limited first pass: exact one-day public free events with recent first-party
// checks. No inference from price_min, date envelopes, or marketing copy.
export function plannerCatalogCardFacts(rows, { request, now, classify, interestFits, firstParty, detail, budgetFits }) {
  if (!Array.isArray(rows) || !Number.isFinite(now) || !request?.area || !request.date ||
      !Number.isInteger(request.startMinute) || request.startMinute < 0 || request.startMinute >= 1440 ||
      (request.endMinute != null && (!Number.isInteger(request.endMinute) || request.endMinute <= request.startMinute))) return [];
  return rows.flatMap(row => {
    if (!row || !row.event_id || normalize(row.city) !== normalize(request.area) || row.start_date !== request.date) return [];
    const id = String(row.event_id), area = request.area, date = request.date;
    if (['cancelled', 'canceled', 'postponed', 'conflict'].includes(row.event_status)) return [{id,area,date,status:'conflict'}];
    const checked = Date.parse(row.last_verified_at);
    const start = minute(row.start_time), end = minute(row.end_time);
    if (row.event_status !== 'scheduled' || row.ticket_status === 'sold_out' ||
        row.end_date && row.end_date !== date || row.select_nights || row.schedule_note ||
        row.timezone !== 'America/New_York' || row.source_tier !== 1 || row.verification_confidence !== 'high' ||
        row.link_ok === false || firstParty(row) !== true || !Number.isFinite(checked) || checked > now ||
        checked <= now - DAY || row.is_free !== true || row.admission_offer !== 'free_admission' ||
        !['free', 'not_required'].includes(row.ticket_status) || start == null || end == null || end <= start) return [];
    const topic = classify(row);
    return [{id,area,date,name:row.event_name,href:detail(row),venue:row.venue,priceLabel:'Free admission',
      verifiedAt:checked,expiresAt:checked+DAY,status:'verified',availability:'available',
      intentFit:interestFits(row) === true,
      timeFit:start >= request.startMinute && (request.endMinute == null || end <= request.endMinute),
      budgetFit:request.budget == null ? undefined : budgetFits?.(row,request.budget), distinctOption:true, seasonal:TOPICS.has(topic), catalogTopic:topic}];
  });
}

// Load from injected, bounded readers; catalog or clue outages cannot crash
// the baseline itinerary. The caller provides the existing Wayfind readers.
export async function loadPlannerCatalogCards({ request, now, readInventory, readClues, ...proof }) {
  const [rows, snapshot] = await Promise.all([
    Promise.resolve().then(() => readInventory(request)).catch(() => null),
    Promise.resolve().then(() => readClues()).catch(() => null),
  ]);
  if (!Array.isArray(rows)) return null;
  return buildPlannerCardEvidence({ request, snapshot, now,
    inventory:plannerCatalogCardFacts(rows,{ request, now, ...proof }) });
}
