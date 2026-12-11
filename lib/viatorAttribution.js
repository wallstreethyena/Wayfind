// lib/viatorAttribution.js — Server-side per-click opaque token minting,
// visitor-isolated retry idempotency, and private click-to-booking mapping for
// Viator outbound handoffs (/api/commerce/go and /api/viator/go).

import { uploadConsentBasis } from "./adConsentRegion.js";
import crypto from "node:crypto";
import { credential } from "./envPlaceholder.js";
import { viatorCampaign, withViatorTracking } from "./affiliates.js";
import { evaluateProductionWrite } from "./productionWriteFirewall.js";
import {
  AD_CTX_COOKIE,
  AD_CTX_MAX_AGE_S,
  normalizeConsentState,
  resolveGoogleCampaignObservation,
  deriveTrustedGoogleCampaignId,
  buildAdClickContext,
  encodeAdClickCookie,
  readAdClickContextFromCookieHeader,
  syncAdClickCookieFromWindow,
} from "./adClickCookie.js";

function serviceEnv(env = process.env) {
  const url = String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const key = credential(env.SUPABASE_SERVICE_ROLE_KEY);
  return url && key && !/^https:\/\/placeholder\./i.test(url)
    ? { url, key }
    : null;
}

export {
  AD_CTX_COOKIE,
  AD_CTX_MAX_AGE_S,
  normalizeConsentState,
  resolveGoogleCampaignObservation,
  deriveTrustedGoogleCampaignId,
  buildAdClickContext,
  encodeAdClickCookie,
  readAdClickContextFromCookieHeader,
  syncAdClickCookieFromWindow,
};

export const VIATOR_TOKEN_PREFIX = "wfv_";
export const VIATOR_CAMPAIGN_DELIM = "-wfv-";
export const VIATOR_CAMPAIGN_MAX_LEN = 100;
export const CLICK_ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const CLICK_REDACTION_TTL_MS = 90 * 24 * 60 * 60 * 1000;   // 90 days
export const CLICK_RETRY_WINDOW_MS = 15 * 60 * 1000;              // 15 minutes
// Same-browser rapid repeat handoff window (matching lib/affiliateClickAttribution.js):
// prevents duplicate wf_viator_clicks rows when an unattached client or rapid double-tap
// hits the exact same Viator offer again within 15 s on the same instance.
export const VIATOR_REPEAT_HANDOFF_MS = 15000;

const VIATOR_RECENT_HANDOFFS = new Map(); // key -> { clickToken, attributedCampaign, placementCampaign, at }
const VIATOR_RECENT_MAX = 2000;
const VIATOR_RECENT_SALT = crypto.randomBytes(16).toString("hex");

function hget(h, k) {
  try { return h && typeof h.get === "function" ? String(h.get(k) || "").trim() : ""; } catch { return ""; }
}

/** Opaque per-instance key for (browser, offer, visitorContext), or null when browser identity is absent. */
export function viatorRepeatHandoffKey(headers, { offerId, surface, visitorContextHash } = {}) {
  const xff = hget(headers, "x-forwarded-for");
  const ip = (xff ? xff.split(",")[0].trim() : "") || hget(headers, "x-real-ip");
  const ua = hget(headers, "user-agent");
  if (!ip || !ua) return null;
  return crypto
    .createHash("sha256")
    .update([VIATOR_RECENT_SALT, ip, ua, offerId || "", surface || "", visitorContextHash || "unattached"].join("|"))
    .digest("hex")
    .slice(0, 32);
}

function recentViatorHandoff(key, nowMs) {
  if (!key) return null;
  const hit = VIATOR_RECENT_HANDOFFS.get(key);
  if (!hit) return null;
  if (nowMs - hit.at >= 0 && nowMs - hit.at < VIATOR_REPEAT_HANDOFF_MS) return hit;
  VIATOR_RECENT_HANDOFFS.delete(key);
  return null;
}

function rememberViatorHandoff(key, entry, nowMs) {
  if (!key) return;
  if (VIATOR_RECENT_HANDOFFS.size >= VIATOR_RECENT_MAX) {
    for (const [k, v] of VIATOR_RECENT_HANDOFFS) {
      if (nowMs - v.at >= VIATOR_REPEAT_HANDOFF_MS) VIATOR_RECENT_HANDOFFS.delete(k);
    }
    if (VIATOR_RECENT_HANDOFFS.size >= VIATOR_RECENT_MAX) VIATOR_RECENT_HANDOFFS.clear();
  }
  VIATOR_RECENT_HANDOFFS.set(key, { ...entry, at: nowMs });
}

export function __resetViatorRecentHandoffs() {
  VIATOR_RECENT_HANDOFFS.clear();
}

const TOKEN_HEX_RX = /^wf(?:v|1)_([0-9a-f]{32})$/;
const CAMPAIGN_TOKEN_RX = /(?:^|-)wf(?:v|1)-([0-9a-f]{32})(?:$|-)/i;
const CLIENT_CLICK_ID_RX = /^[A-Za-z0-9_-]{4,80}$/;

function cleanShortText(v, maxLen = 200) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > maxLen) return null;
  if (s.includes("@") || /[\r\n\t<>"]/.test(s)) return null;
  return s;
}

/** Mint an opaque, unpredictable per-click token (`wfv_<32 lowercase hex>`). */
export function mintViatorClickToken(randomBytes = crypto.randomBytes) {
  return VIATOR_TOKEN_PREFIX + randomBytes(16).toString("hex").toLowerCase();
}

export function isValidViatorClickToken(token) {
  return typeof token === "string" && TOKEN_HEX_RX.test(token);
}

/**
 * Stamp a Viator product URL with an attributed `campaign` value
 * (`wf-<page>-<placement>-<offer>-wfv-<32hex>`), replacing any placement-only
 * `campaign` parameter pre-populated earlier in the redirect pipeline while
 * preserving `pid=P00320881`, `mcid=42383`, and `medium=link` / `medium=api`.
 */
export function stampAttributedViatorUrl(destinationUrl, attributedCampaign) {
  if (!destinationUrl) return destinationUrl;
  const validCampaign =
    typeof attributedCampaign === "string" &&
    /^[A-Za-z0-9-]{1,100}$/.test(attributedCampaign)
      ? attributedCampaign
      : null;
  if (!validCampaign) {
    return withViatorTracking(destinationUrl);
  }
  try {
    const u = new URL(destinationUrl);
    u.searchParams.delete("campaign");
    return withViatorTracking(u.toString(), undefined, {
      campaign: validCampaign,
    });
  } catch {
    return withViatorTracking(destinationUrl, undefined, {
      campaign: validCampaign,
    });
  }
}

/**
 * Build a Viator-safe `campaign` parameter value combining the placement tag
 * and the opaque click token (`wf-<page>-<placement>-<offer>-wfv-<32hex>`).
 *
 * Note: The 100-char `[a-z0-9-]` bound is Wayfind's conservative URL-safe
 * encoding rule (`assertViatorRedirectShape`), preserving `pid=P00320881` and
 * `mcid=42383` on both ordinary (`medium=link`) and API (`medium=api`) links.
 */
export function viatorAttributedCampaign({ placementCampaign, clickToken } = {}) {
  const base = String(placementCampaign || "wf-direct-link-general")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "wf-direct-link-general";

  if (!isValidViatorClickToken(clickToken)) {
    return base.slice(0, VIATOR_CAMPAIGN_MAX_LEN).replace(/-$/g, "") || "wf-direct-link-general";
  }

  const hex = clickToken.slice(VIATOR_TOKEN_PREFIX.length);
  const suffix = VIATOR_CAMPAIGN_DELIM + hex; // 37 chars ("-wfv-" + 32 hex)
  const maxPrefixLen = VIATOR_CAMPAIGN_MAX_LEN - suffix.length; // 63 chars
  const prefix = base.slice(0, maxPrefixLen).replace(/-+$/g, "") || "wf";
  return prefix + suffix;
}

/**
 * Extract the canonical `wfv_<32hex>` token from a Viator `campaignValue`
 * reported by `/partner/bookings/modified-since` (or outbound URL param).
 * Supports both `wfv` and `wf1` token prefixes and normalizes to `wfv_<32hex>`.
 * Returns `null` when no exact token is present.
 */
export function extractViatorClickToken(campaignValue) {
  if (typeof campaignValue !== "string" || !campaignValue) return null;
  const trimmed = campaignValue.trim();
  const direct = trimmed.toLowerCase().match(TOKEN_HEX_RX);
  if (direct) return VIATOR_TOKEN_PREFIX + direct[1];
  const m = trimmed.match(CAMPAIGN_TOKEN_RX);
  if (!m) return null;
  return VIATOR_TOKEN_PREFIX + m[1].toLowerCase();
}

/**
 * Extract the placement prefix (`wf-<page>-<placement>-<offer>`) from a
 * Viator `campaignValue`, stripping any `-wfv-<32hex>` or `-wf1-<32hex>` suffix.
 */
export function extractPlacementFromCampaignValue(campaignValue) {
  if (typeof campaignValue !== "string" || !campaignValue.trim()) return null;
  const lower = campaignValue.trim().toLowerCase();
  const tokenMatch = lower.match(/(?:^|-)wf(?:v|1)-[0-9a-f]{32}(?:$|-)/);
  const idx = tokenMatch && tokenMatch.index > 0 ? tokenMatch.index : lower.indexOf(VIATOR_CAMPAIGN_DELIM);
  const rawPrefix = idx > 0 ? lower.slice(0, idx) : lower;
  const cleaned = rawPrefix.replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return cleaned || null;
}

/**
 * Compute a private visitor attribution fingerprint so a retry of the same
 * `client_click_id` can only reuse a `click_token` when presented by the SAME
 * visitor and ad-click context within `CLICK_RETRY_WINDOW_MS`.
 * A forged or reused `client_click_id` from another visitor never matches.
 */
export function computeVisitorContextHash({ adContext, distinctId } = {}) {
  const vid = (adContext && adContext.vid) || "";
  const gclid = (adContext && adContext.gclid) || "";
  const gbraid = (adContext && adContext.gbraid) || "";
  const wbraid = (adContext && adContext.wbraid) || "";
  const did = typeof distinctId === "string" ? distinctId.trim() : "";

  if (!vid && !gclid && !gbraid && !wbraid && !did) {
    return null;
  }
  const material = [vid, gclid, gbraid, wbraid, did].join("|");
  // wf_viator_clicks.visitor_context_hash is check-constrained to 32 hex
  // characters. A full sha256 digest is 64 and the insert is rejected, which
  // also drops the gclid on the same row. 128 bits is the column's contract.
  return crypto.createHash("sha256").update(material, "utf8").digest("hex").slice(0, 32);
}

function shouldSkipLivePersistence(deps) {
  if (deps && (deps.sb || deps.store || deps.fetch)) return false;
  if (process.env.WF_VIATOR_ATTRIBUTION_TEST === "1") return false;
  if (process.env.WF_VIATOR_TOKEN_CAPTURE === "0") return true;
  if (process.env.WF_SUPPRESS_ANALYTICS === "1") return true;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY === "guardtest-fake-service-role-key-not-real") return true;
  return false;
}

/**
 * Mint (or reuse on a verified same-visitor retry) an opaque Viator click
 * token, persist the private mapping in `public.wf_viator_clicks`, and return
 * the stamped Viator URL.
 */
// Structured log for click-store outcomes: status and shape only, never an
// identifier (no gclid, token or visitor id) so logs carry no click data.
function logClickStore(tag, { tier, status, surface, hadGoogleClickId }) {
  try {
    console.warn(JSON.stringify({ tag, tier, status, surface, had_google_click_id: Boolean(hadGoogleClickId) }));
  } catch {}
}

// Fallback rows for a rejected wf_viator_clicks insert, most complete first.
// Tier 1 drops only the strictly typed campaign-id metadata (numeric-only
// columns and their status enums). Tier 2 keeps just the required columns,
// the Google click ids, consent, the attribution snapshots and the timestamps,
// and uses ONLY columns from the original 2026-11-03 schema, so it still lands
// if a newer column (e.g. upload_consent_basis) is not migrated yet; a missing
// consent basis falls back to the strict GRANTED-only rule (fail closed).
// Neither tier ever drops gclid / gbraid / wbraid or the campaign snapshots.
export function viatorClickFallbackRows(row) {
  const tier1 = {
    ...row,
    observed_utm_campaign: null,
    verified_google_campaign_id: null,
    google_campaign_id: null,
    campaign_metadata_provenance: "none",
    campaign_verification_status: "not_applicable",
  };
  const keep = [
    "click_token", "client_click_id", "provider", "offer_id", "surface",
    "placement_campaign", "attributed_campaign", "destination_host",
    "gclid", "gbraid", "wbraid", "consent_ad_user_data", "consent_ad_personalization",
    "session_attribution", "first_touch_attribution", "clicked_at", "expires_at", "redact_after",
  ];
  const tier2 = {};
  for (const k of keep) if (k in tier1) tier2[k] = tier1[k];
  tier2.campaign_metadata_provenance = "none";
  tier2.campaign_verification_status = "not_applicable";
  return [tier1, tier2];
}

export async function attributedViatorDestination(
  {
    offerId,
    destinationUrl,
    pageHint,
    surface,
    contentId,
    clientClickId,
    cookieHeader,
    adContext,
    distinctId,
    trafficClass = "human",
    visitorCountry = null,
    gpc = false,
  } = {},
  deps = {},
) {
  const cleanOffer = cleanShortText(offerId || "direct", 64) || "direct";
  const cleanSurface = cleanShortText(surface || "direct", 64) || "direct";
  const cleanPage = cleanShortText(pageHint || "", 120) || "";
  const cleanContent = cleanShortText(contentId || "", 200) || null;
  const cleanClientClickId =
    typeof clientClickId === "string" && CLIENT_CLICK_ID_RX.test(clientClickId.trim())
      ? clientClickId.trim()
      : null;

  const placementCampaign = viatorCampaign({
    page: cleanPage,
    surface: cleanSurface,
    offerId: cleanOffer,
  });

  if (trafficClass && trafficClass !== "human") {
    return { error: "non-human-traffic", placementCampaign };
  }

  if (shouldSkipLivePersistence(deps)) {
    return { error: "suppressed-or-guard-env", placementCampaign };
  }

  const sb = deps.sb !== undefined ? deps.sb : serviceEnv();
  if (!sb) {
    return { error: "no-service-env", placementCampaign };
  }

  const hasExplicitTestDouble = Boolean(
    (deps && (deps.sb || deps.fetch || deps.store)) ||
      process.env.WF_VIATOR_ATTRIBUTION_TEST === "1",
  );
  const fw = evaluateProductionWrite({
    surface: "viator_attribution",
    table: "wf_viator_clicks",
    method: "POST",
    targetUrl: `${sb.url}/rest/v1/wf_viator_clicks`,
    payload: {
      offer_id: cleanOffer,
      placement_campaign: placementCampaign,
      surface: cleanSurface,
      content_id: cleanContent,
      client_click_id: cleanClientClickId,
      destination_url: destinationUrl,
    },
    headers: deps.headers || null,
    hasExplicitTestDouble,
  });
  if (!fw.allowed) {
    return { error: `firewall-blocked:${fw.reason}`, placementCampaign };
  }

  const f = deps.fetch || globalThis.fetch;
  const nowDate = deps.now ? new Date(deps.now) : new Date();
  const nowMs = nowDate.getTime();
  const clickedAt = nowDate.toISOString();
  const expiresAt = new Date(nowMs + CLICK_ATTRIBUTION_TTL_MS).toISOString();
  const redactAfter = new Date(nowMs + CLICK_REDACTION_TTL_MS).toISOString();

  const parsedCtx =
    adContext ||
    readAdClickContextFromCookieHeader(cookieHeader) || {
      vid: null,
      gclid: null,
      gbraid: null,
      wbraid: null,
      observed_utm_campaign: null,
      verified_google_campaign_id: null,
      google_campaign_id: null,
      campaign_metadata_provenance: "none",
      campaign_verification_status: "unverified",
      consent_ad_user_data: "UNKNOWN",
      consent_ad_personalization: "UNKNOWN",
      session_attribution: null,
      first_touch_attribution: null,
    };

  const visitorContextHash = computeVisitorContextHash({
    adContext: parsedCtx,
    distinctId,
  });

  // 0. Per-instance repeat-handoff deduplication (same IP + UA + offer + surface +
  //    visitorContextHash inside VIATOR_REPEAT_HANDOFF_MS): reuses the stored token
  //    without writing a duplicate wf_viator_clicks row. Scoped by visitorContextHash
  //    so distinct cookied/gclid visitors behind shared Wi-Fi never collide.
  const repeatKey = viatorRepeatHandoffKey(deps.headers, {
    offerId: cleanOffer,
    surface: cleanSurface,
    visitorContextHash,
  });
  const earlierHandoff = recentViatorHandoff(repeatKey, nowMs);
  if (earlierHandoff && isValidViatorClickToken(earlierHandoff.clickToken)) {
    const existingCampaign =
      earlierHandoff.attributedCampaign ||
      viatorAttributedCampaign({ placementCampaign, clickToken: earlierHandoff.clickToken });
    return {
      url: stampAttributedViatorUrl(destinationUrl, existingCampaign),
      clickToken: earlierHandoff.clickToken,
      placementCampaign,
      attributedCampaign: existingCampaign,
      reused: true,
      repeat: true,
    };
  }

  const baseHeaders = {
    apikey: sb.key,
    Authorization: `Bearer ${sb.key}`,
    "Content-Type": "application/json",
  };

  let effectiveClientClickId = cleanClientClickId;

  // 1. Visitor-isolated retry check: reuse existing click_token ONLY when
  //    (provider, offer_id, client_click_id) exists AND belongs to the exact
  //    same visitor_context_hash within CLICK_RETRY_WINDOW_MS (15 minutes).
  //    A forged or reused client_click_id from another visitor NEVER retrieves,
  //    overwrites, or rebinds the original visitor's attribution.
  if (effectiveClientClickId) {
    try {
      const lookupUrl =
        `${sb.url}/rest/v1/wf_viator_clicks` +
        `?provider=eq.viator` +
        `&offer_id=eq.${encodeURIComponent(cleanOffer)}` +
        `&client_click_id=eq.${encodeURIComponent(effectiveClientClickId)}` +
        `&select=click_token,placement_campaign,attributed_campaign,visitor_context_hash,clicked_at` +
        `&limit=1`;
      const res = await f(lookupUrl, {
        method: "GET",
        headers: baseHeaders,
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      });
      if (res && res.ok) {
        const rows = await res.json();
        const existing = Array.isArray(rows) ? rows[0] : null;
        if (existing && isValidViatorClickToken(existing.click_token)) {
          const existingClickedMs = Date.parse(existing.clicked_at || "");
          const withinRetryWindow =
            Number.isFinite(existingClickedMs) &&
            nowMs >= existingClickedMs &&
            nowMs - existingClickedMs <= CLICK_RETRY_WINDOW_MS;
          const sameVisitor =
            Boolean(visitorContextHash) &&
            Boolean(existing.visitor_context_hash) &&
            existing.visitor_context_hash === visitorContextHash;

          if (sameVisitor && withinRetryWindow) {
            const existingToken = existing.click_token;
            const existingCampaign =
              existing.attributed_campaign ||
              viatorAttributedCampaign({ placementCampaign, clickToken: existingToken });
            const url = stampAttributedViatorUrl(destinationUrl, existingCampaign);
            return {
              url,
              clickToken: existingToken,
              placementCampaign,
              attributedCampaign: existingCampaign,
              reused: true,
            };
          }
          // Collision from a different visitor or outside the retry window:
          // detach effectiveClientClickId so this new click mints its own
          // isolated token without colliding with or overwriting the first row.
          effectiveClientClickId = null;
        }
      }
    } catch (e) {}
  }

  // 2. Mint a fresh opaque token and persist the private mapping before redirect.
  const clickToken = (deps.mintToken || mintViatorClickToken)();
  if (!isValidViatorClickToken(clickToken)) {
    return { error: "invalid-token", placementCampaign };
  }

  const attributedCampaign = viatorAttributedCampaign({
    placementCampaign,
    clickToken,
  });

  const campaignObs = resolveGoogleCampaignObservation({
    sessionAttribution: parsedCtx.session_attribution,
    authoritativeCampaignId: parsedCtx.verified_google_campaign_id,
  });

  const row = {
    click_token: clickToken,
    client_click_id: effectiveClientClickId,
    visitor_context_hash: visitorContextHash,
    provider: "viator",
    offer_id: cleanOffer,
    page_key: cleanPage || null,
    surface: cleanSurface,
    content_id: cleanContent,
    placement_campaign: placementCampaign,
    attributed_campaign: attributedCampaign,
    destination_host: "www.viator.com",
    gclid: parsedCtx.gclid || null,
    gbraid: parsedCtx.gbraid || null,
    wbraid: parsedCtx.wbraid || null,
    observed_utm_campaign:
      parsedCtx.observed_utm_campaign ?? campaignObs.observed_utm_campaign,
    verified_google_campaign_id:
      parsedCtx.verified_google_campaign_id ?? campaignObs.verified_google_campaign_id,
    google_campaign_id:
      parsedCtx.verified_google_campaign_id ?? campaignObs.verified_google_campaign_id,
    campaign_metadata_provenance:
      parsedCtx.campaign_metadata_provenance || campaignObs.campaign_metadata_provenance,
    campaign_verification_status:
      parsedCtx.campaign_verification_status || campaignObs.campaign_verification_status,
    consent_ad_user_data: normalizeConsentState(parsedCtx.consent_ad_user_data),
    consent_ad_personalization: normalizeConsentState(parsedCtx.consent_ad_personalization),
    // Whether a later booking from this click may go to Google (owner rule,
    // lib/adConsentRegion.js). Only the label is stored, never the country.
    upload_consent_basis: uploadConsentBasis({
      country: visitorCountry,
      gpc: gpc === true,
      adUserData: normalizeConsentState(parsedCtx.consent_ad_user_data),
    }),
    session_attribution: parsedCtx.session_attribution || null,
    first_touch_attribution: parsedCtx.first_touch_attribution || null,
    clicked_at: clickedAt,
    expires_at: expiresAt,
    redact_after: redactAfter,
  };

  try {
    const res = await f(`${sb.url}/rest/v1/wf_viator_clicks`, {
      method: "POST",
      headers: {
        ...baseHeaders,
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });

    if (!res || !res.ok) {
      if (effectiveClientClickId && res && res.status === 409) {
        const retryRes = await f(
          `${sb.url}/rest/v1/wf_viator_clicks` +
            `?provider=eq.viator` +
            `&offer_id=eq.${encodeURIComponent(cleanOffer)}` +
            `&client_click_id=eq.${encodeURIComponent(effectiveClientClickId)}` +
            `&select=click_token,attributed_campaign,visitor_context_hash,clicked_at&limit=1`,
          { method: "GET", headers: baseHeaders, cache: "no-store", signal: AbortSignal.timeout(1500) },
        );
        if (retryRes && retryRes.ok) {
          const rows = await retryRes.json();
          const winner = Array.isArray(rows) ? rows[0] : null;
          if (
            winner &&
            isValidViatorClickToken(winner.click_token) &&
            visitorContextHash &&
            winner.visitor_context_hash === visitorContextHash
          ) {
            const winnerToken = winner.click_token;
            const winnerCampaign =
              winner.attributed_campaign ||
              viatorAttributedCampaign({ placementCampaign, clickToken: winnerToken });
            return {
              url: stampAttributedViatorUrl(destinationUrl, winnerCampaign),
              clickToken: winnerToken,
              placementCampaign,
              attributedCampaign: winnerCampaign,
              reused: true,
            };
          }
        }
      }
      // A rejected insert must never silently drop the click's Google click
      // id or its attribution (2026-11-12: a campaign NAME in a numeric column
      // made Postgres reject every ad visitor's row for a week). Log it, then
      // retry with fallback rows that keep the identity, click ids, consent
      // and attribution snapshots and drop only the strictly typed metadata.
      const hadGoogleClickId = Boolean(parsedCtx.gclid || parsedCtx.gbraid || parsedCtx.wbraid);
      logClickStore("viator_click_store_failed", { tier: 0, status: res ? res.status : "no-res", surface: cleanSurface, hadGoogleClickId });
      if (res && res.status >= 400 && res.status < 500 && res.status !== 409) {
        for (const [tier, fallbackRow] of viatorClickFallbackRows(row).entries()) {
          let r2 = null;
          try {
            r2 = await f(`${sb.url}/rest/v1/wf_viator_clicks`, {
              method: "POST",
              headers: { ...baseHeaders, Prefer: "return=minimal" },
              body: JSON.stringify(fallbackRow),
              cache: "no-store",
              signal: AbortSignal.timeout(1500),
            });
          } catch {}
          if (r2 && r2.ok) {
            logClickStore("viator_click_store_recovered", { tier: tier + 1, status: r2.status, surface: cleanSurface, hadGoogleClickId });
            rememberViatorHandoff(repeatKey, { clickToken, attributedCampaign, placementCampaign }, nowMs);
            return {
              url: stampAttributedViatorUrl(destinationUrl, attributedCampaign),
              clickToken,
              placementCampaign,
              attributedCampaign,
              degraded: true,
            };
          }
          logClickStore("viator_click_store_failed", { tier: tier + 1, status: r2 ? r2.status : "no-res", surface: cleanSurface, hadGoogleClickId });
        }
      }
      return { error: `click-store-${res ? res.status : "no-res"}`, placementCampaign };
    }
  } catch (e) {
    logClickStore("viator_click_store_failed", {
      tier: 0,
      status: "exception",
      surface: cleanSurface,
      hadGoogleClickId: Boolean(parsedCtx.gclid || parsedCtx.gbraid || parsedCtx.wbraid),
    });
    return { error: e?.message || "click-store-exception", placementCampaign };
  }

  rememberViatorHandoff(repeatKey, { clickToken, attributedCampaign, placementCampaign }, nowMs);
  const url = stampAttributedViatorUrl(destinationUrl, attributedCampaign);
  return {
    url,
    clickToken,
    placementCampaign,
    attributedCampaign,
    reused: false,
  };
}
