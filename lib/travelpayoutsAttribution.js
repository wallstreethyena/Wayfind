// Server-only Travelpayouts click attribution.
//
// A provider sub_id is useful only when the exact token is durable before the
// browser leaves Wayfind. If either the mapping read or click insert fails, the
// caller keeps the already validated classic affiliate URL. Never emit a token
// that the database cannot later join to a booking.
import { createHash, randomBytes } from "node:crypto";
import { TP_PROGRAMS, TP_TRS, tpReadiness } from "./travelpayouts.js";
import { validTpShortUrl } from "./travelpayoutsProvisioning.js";
import { sbAdmin } from "./commandCenter/supabaseAdmin.js";
import { evaluateProductionWrite } from "./productionWriteFirewall.js";

const TP_PROVIDERS = new Set(["tiqets", "klook", "gocity"]);
const CLICK_TTL_MS = 30 * 86400000;
const MAX_ATTRIBUTION_MS = 1500;
export const TP_REPEAT_HANDOFF_MS = 15000;

const TP_RECENT_HANDOFFS = new Map(); // key -> { token, shortUrl, at }
const TP_RECENT_MAX = 2000;
const TP_RECENT_SALT = randomBytes(16).toString("hex");

function hget(h, k) {
  try { return h && typeof h.get === "function" ? String(h.get(k) || "").trim() : ""; } catch { return ""; }
}

/** Opaque per-instance key for (browser, provider, offer, surface), or null when browser identity is absent. */
export function tpRepeatHandoffKey(headers, { provider, offerId, surface } = {}) {
  const xff = hget(headers, "x-forwarded-for");
  const ip = (xff ? xff.split(",")[0].trim() : "") || hget(headers, "x-real-ip");
  const ua = hget(headers, "user-agent");
  if (!ip || !ua) return null;
  return createHash("sha256")
    .update([TP_RECENT_SALT, ip, ua, provider || "", offerId || "", surface || ""].join("|"))
    .digest("hex")
    .slice(0, 32);
}

function recentTpHandoff(key, nowMs) {
  if (!key) return null;
  const hit = TP_RECENT_HANDOFFS.get(key);
  if (!hit) return null;
  if (nowMs - hit.at >= 0 && nowMs - hit.at < TP_REPEAT_HANDOFF_MS) return hit;
  TP_RECENT_HANDOFFS.delete(key);
  return null;
}

function rememberTpHandoff(key, entry, nowMs) {
  if (!key) return;
  if (TP_RECENT_HANDOFFS.size >= TP_RECENT_MAX) {
    for (const [k, v] of TP_RECENT_HANDOFFS) {
      if (nowMs - v.at >= TP_REPEAT_HANDOFF_MS) TP_RECENT_HANDOFFS.delete(k);
    }
    if (TP_RECENT_HANDOFFS.size >= TP_RECENT_MAX) TP_RECENT_HANDOFFS.clear();
  }
  TP_RECENT_HANDOFFS.set(key, { ...entry, at: nowMs });
}

export function __resetTpRecentHandoffs() {
  TP_RECENT_HANDOFFS.clear();
}

export function normalizeTpSubId(value) {
  const raw = String(value || "").trim();
  const token = raw.startsWith(".") ? raw.slice(1) : raw;
  return /^wf_[0-9a-f]{32}$/.test(token) ? token : null;
}

function clean(value, max) {
  const s = String(value || "").trim();
  return s && s.length <= max && /^[A-Za-z0-9_.:-]+$/.test(s) ? s : null;
}

function headers(key, prefer) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "content-type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

/**
 * Resolve a verified short-link mapping and save its click before returning it.
 * Returns { dest, token } on success or { error } on any degraded path.
 */
export async function attributedTravelpayoutsDestination({
  provider, offerId, destinationUrl, surface, contentId, clientClickId, trafficClass = "human",
}, deps = {}) {
  if (!TP_PROVIDERS.has(provider)) return { error: "provider-not-supported" };
  if (!offerId || !destinationUrl) return { error: "missing-attribution-identity" };
  if (trafficClass && trafficClass !== "human") return { error: "non-human-traffic" };

  const hasExplicitTestDouble = Boolean(deps && (deps.sb || deps.fetch));

  const env = deps.sb || sbAdmin(deps.env);
  if (!env || !env.url || !env.key) return { error: "no-service-env" };

  const fw = evaluateProductionWrite({
    surface: "travelpayouts_attribution",
    table: "wf_tp_clicks",
    method: "POST",
    targetUrl: `${env.url}/rest/v1/wf_tp_clicks`,
    payload: {
      offer_id: offerId,
      surface,
      content_id: contentId,
      client_click_id: clientClickId,
      destination_url: destinationUrl,
    },
    headers: deps.headers || null,
    hasExplicitTestDouble,
  });
  if (!fw.allowed) return { error: `firewall-blocked:${fw.reason}` };
  const doFetch = deps.fetch || fetch;
  const now = deps.now instanceof Date ? deps.now : new Date();
  if (!Number.isFinite(now.getTime())) return { error: "invalid-attribution-time" };
  const signal = deps.signal || AbortSignal.timeout(MAX_ATTRIBUTION_MS);
  const query = new URLSearchParams({
    select: "provider,offer_id,campaign_id,destination_url,short_url,marker,trs,enabled",
    provider: `eq.${provider}`,
    offer_id: `eq.${offerId}`,
    destination_url: `eq.${destinationUrl}`,
    enabled: "eq.true",
    limit: "2",
  });

  let mapping;
  try {
    const read = await doFetch(`${env.url}/rest/v1/wf_tp_links?${query}`, {
      headers: headers(env.key), cache: "no-store", signal,
    });
    if (!read.ok) return { error: `mapping-${read.status}` };
    const rows = await read.json();
    if (!Array.isArray(rows)) return { error: "mapping-invalid" };
    if (rows.length === 0) return { error: "mapping-missing" };
    if (rows.length !== 1 || !rows[0] || typeof rows[0] !== "object") return { error: "mapping-invalid" };
    mapping = rows[0];
  } catch (e) {
    return { error: e && e.name === "TimeoutError" ? "mapping-timeout" : "mapping-read-failed" };
  }

  const program = TP_PROGRAMS[provider];
  const readiness = tpReadiness();
  if (mapping.enabled !== true || mapping.provider !== provider || mapping.offer_id !== offerId ||
      mapping.destination_url !== destinationUrl || !validTpShortUrl(mapping.short_url) ||
      !program || String(mapping.campaign_id) !== String(program.campaignId) ||
      String(mapping.marker) !== String(readiness.marker) || String(mapping.trs) !== String(TP_TRS)) {
    return { error: "mapping-invalid" };
  }

  const repeatKey = tpRepeatHandoffKey(deps.headers, { provider, offerId, surface: clean(surface, 60) });
  const earlier = recentTpHandoff(repeatKey, now.getTime());
  if (earlier && earlier.shortUrl === mapping.short_url) {
    const out = new URL(mapping.short_url);
    out.searchParams.set("sub_id", earlier.token);
    return { dest: out.toString(), token: earlier.token, repeat: true };
  }

  const token = "wf_" + randomBytes(16).toString("hex");
  const clickedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + CLICK_TTL_MS).toISOString();
  const row = {
    click_token: token,
    network: "travelpayouts",
    provider,
    campaign_id: Number(mapping.campaign_id),
    offer_id: offerId,
    content_id: clean(contentId, 160),
    surface: clean(surface, 60),
    client_click_id: clean(clientClickId, 64),
    clicked_at: clickedAt,
    expires_at: expiresAt,
  };

  try {
    const write = await doFetch(`${env.url}/rest/v1/wf_tp_clicks`, {
      method: "POST",
      headers: headers(env.key, "return=minimal"),
      body: JSON.stringify(row),
      cache: "no-store",
      signal,
    });
    if (!write.ok) return { error: `click-${write.status}` };
  } catch (e) {
    return { error: e && e.name === "TimeoutError" ? "click-timeout" : "click-write-failed" };
  }

  rememberTpHandoff(repeatKey, { token, shortUrl: mapping.short_url }, now.getTime());
  const out = new URL(mapping.short_url);
  out.searchParams.set("sub_id", token);
  return { dest: out.toString(), token };
}
