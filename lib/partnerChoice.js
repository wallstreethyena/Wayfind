// lib/partnerChoice.js — ONE rule for every page: when the same event, show, tour or ticket
// is sold by more than one partner, Wayfind shows it once, and its button goes to the partner
// that pays Wayfind the most on that sale.
//
// Owner, 2026-12-18: "As long as it's not repetitive or duplicate. If it is duplicate, the
// decision should be which one pays me more. We're gonna go with that affiliate."
//
// HOW IT DECIDES
//   - Candidates arrive in the page's existing order (its old first-match order). The same
//     provider twice is one candidate (the first).
//   - A candidate's rate is that partner's commission percent from its program terms
//     (wf_partner_rates, read from the network by /api/cron/partner-feeds, plus terms the
//     owner recorded in the PARTNER_RATES_MANUAL server env). Terms never live in this
//     public repo.
//   - Partners whose rate is KNOWN are reordered among their own places, highest rate first.
//     A partner whose rate is UNKNOWN keeps its place: an unknown rate is never guessed, so
//     the old order still decides between it and the others.
//   - Equal rates keep the old order.
//   - No rates at all (no data yet, a failed read, a build): the old order, unchanged.
// Every surface that offers more than one seller for the same thing calls choosePartner /
// orderByPayout. Locked by scripts/test-partner-choice.mjs.

// The rates the last server read loaded (lib/partnerRatesServer.loadPartnerRates fills it).
// Surfaces that cannot await a read (sync card builders) use it through currentPartnerRates();
// until a read has happened in this server process it is empty, which means the old order.
let warmRates = new Map();
export function setWarmPartnerRates(rates) { if (rates instanceof Map) warmRates = rates; }
export function currentPartnerRates() { return warmRates; }

function cleanProvider(p) {
  return String(p || "").trim().toLowerCase();
}

/** Rate for a provider from a Map or plain object, or null when unknown. */
export function rateFor(rates, provider) {
  const key = cleanProvider(provider);
  if (!key || !rates) return null;
  const v = rates instanceof Map ? rates.get(key) : Object.hasOwn(rates, key) ? rates[key] : undefined;
  const n = typeof v === "number" ? v : v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

/**
 * Reorder candidates by what each pays. `candidates` is the existing order; each has a
 * `provider`. Returns { order, winner, decidedBy, unknown } where decidedBy is "payout"
 * when a known rate moved the winner, else "existing_order".
 */
export function orderByPayout(candidates, rates) {
  const seen = new Set();
  const list = [];
  for (const c of Array.isArray(candidates) ? candidates : []) {
    if (!c) continue;
    const key = cleanProvider(c.provider);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    list.push(c);
  }
  const known = [];
  const unknown = [];
  list.forEach((c, i) => {
    const rate = rateFor(rates, c.provider);
    if (rate == null) unknown.push(c.provider || null);
    else known.push({ c, i, rate });
  });
  const ranked = [...known].sort((a, b) => b.rate - a.rate || a.i - b.i);
  const order = list.slice();
  known.map((k) => k.i).forEach((slot, n) => { order[slot] = ranked[n].c; });
  const winner = order[0] || null;
  const decidedBy = winner && list[0] && winner !== list[0] ? "payout" : "existing_order";
  return { order, winner, decidedBy, unknown };
}

/** The one candidate the page shows (or null). */
export function choosePartner(candidates, rates) {
  return orderByPayout(candidates, rates).winner;
}

/**
 * Collapse rate rows (wf_partner_rates) and the owner's manual terms into provider -> percent.
 * A program with several sale actions at different percents is ranked by its LOWEST percent:
 * that is what every sale earns, and a higher tier is not guaranteed for this sale.
 * Non-sale actions (leads, clicks, bonuses) and flat amounts do not count.
 */
export function ratesFromRows(rows, manual = null) {
  const out = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const key = cleanProvider(r?.provider);
    const pct = r?.rate_pct == null ? NaN : Number(r.rate_pct);
    if (!key || !Number.isFinite(pct)) continue;
    const type = String(r?.action_type || "").toLowerCase();
    if (type && !/sale/.test(type)) continue;
    out.set(key, out.has(key) ? Math.min(out.get(key), pct) : pct);
  }
  if (manual && typeof manual === "object") {
    for (const [k, v] of Object.entries(manual)) {
      const key = cleanProvider(k);
      const n = Number(v);
      if (key && Number.isFinite(n) && n >= 0 && n <= 100) out.set(key, n);
    }
  }
  return out;
}

/** PARTNER_RATES_MANUAL env value (JSON object provider -> percent), or null. */
export function parseManualRates(raw) {
  if (!raw) return null;
  try {
    const v = JSON.parse(String(raw));
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}
