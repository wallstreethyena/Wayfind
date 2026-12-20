// lib/partnerRatesServer.js — server-only read of partner commission rates for
// lib/partnerChoice.js. Service role only (wf_partner_rates is deny-all for browsers), cached
// for an hour, and a failed read or a build returns an EMPTY map, which makes every page keep
// its existing seller order: no rate data never hides or breaks a ticket button.
import { sbAdmin } from "./commandCenter/supabaseAdmin.js";
import { ratesFromRows, parseManualRates, setWarmPartnerRates } from "./partnerChoice.js";

// True only while `next build` prerenders (same test as lib/landingInventory.isSsgBuild).
const isSsgBuild = () => process.env.NEXT_PHASE === "phase-production-build";

let memo = null;
const TTL_MS = 60 * 60 * 1000;

export async function loadPartnerRates({ env = process.env, fetchImpl = fetch, now = Date.now() } = {}) {
  if (memo && now - memo.at < TTL_MS) return memo.rates;
  const manual = parseManualRates(env.PARTNER_RATES_MANUAL);
  let rows = [];
  try {
    if (!isSsgBuild()) {
      const sb = sbAdmin(env);
      if (sb) {
        const res = await fetchImpl(`${sb.url}/rest/v1/wf_partner_rates?select=provider,action_type,rate_pct&rate_pct=not.is.null`, {
          headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` },
          next: { revalidate: 3600 },
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) rows = await res.json();
      }
    }
  } catch {
    rows = [];
  }
  const rates = ratesFromRows(rows, manual);
  memo = { at: now, rates };
  setWarmPartnerRates(rates);
  return rates;
}
