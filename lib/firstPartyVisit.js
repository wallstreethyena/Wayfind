// lib/firstPartyVisit.js — Site-wide first-party visitor telemetry (pure validation,
// bot/private-path filtering, rate-limiting/deduplication, and POST /api/metrics/visit
// handler logic).
//
// WHY THIS EXISTS (2026-12-10):
//   • PostHog's external connector token broke on 2026-12-08 (PLAYBOOK.md §7).
//   • Previously, public.events ONLY received rows from app/home.js — standalone SSR
//     routes (/start, /guides, /florida-events, /christmas-in-florida,
//     /new-years-in-florida, /places, /reports) emitted zero first-party visit rows.
//   • Meanwhile, wf_cc_kpis & wf_cc_daily already aggregate owner-excluded active_devices
//     from public.events. Emitting one clean, bot-filtered, privacy-safe `page_view` row
//     per real human visit across ALL routes gives Command Center an always-on first-party
//     visitor denominator for `taps_per_100_visitors`.
//
// PRIVACY & HYGIENE INVARIANTS:
//   1. Bots, crawlers, synthetic monitors, QA/verifier scripts, prefetches, and known
//      stale-rotation scrapers are silently ignored (HTTP 204, zero DB writes).
//   2. Private/internal routes (/group-plans, /bell-estates, /command-center, /api,
//      /trips, /reserve/manage, /s/, /share/, /invite/, /reset/, /confirm/, /auth/)
//      are refused before any write, even when URL-encoded.
//   3. Query strings, hashes, emails, and opaque tokens are stripped; only sanitized
//      public path, anonymous device_id, optional ref_domain, and surface enter meta.
//   4. Absent Supabase service config fails loudly in server logs + HTTP 503 (AGENTS.md §5),
//      while client beacons remain fire-and-forget and never crash or block paint.

import { createHash } from "node:crypto";
import { isCrawler, isInternalVerifier, isSyntheticMonitor } from "./crawler.js";
import { isKnownBot, isStaleRotationSession, safePagePath, safeReferrerDomain } from "./browserAnalytics.js";
import { classifySyntheticTraffic, evaluateProductionWrite } from "./productionWriteFirewall.js";
import { sbAdmin } from "./commandCenter/supabaseAdmin.js";

export const FIRST_PARTY_VISIT_ACTION = "page_view";
export const FIRST_PARTY_VISIT_SOURCE = "first_party_visit";
export const VISIT_DEDUPE_WINDOW_MS = 60 * 1000;
export const VISIT_RATE_WINDOW_MS = 60 * 1000;
export const VISIT_RATE_MAX_PER_WINDOW = 30;
const MAX_BODY_BYTES = 2048;
const MAX_LIMITER_KEYS = 5000;

const PRIVATE_PREFIX_RX = /^\/(?:group-plans|bell-estates|command-center|api|_next|admin|internal|trips|reserve\/manage|s|share|invite|reset|confirm|auth)(?:\/|$)/i;
const DEVICE_ID_RX = /^[A-Za-z0-9_-]{8,80}$/;
const SURFACE_RX = /^[a-z0-9_]{1,40}$/;
const DOMAIN_RX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const OWN_HOSTS = new Set(["gowayfind.com", "www.gowayfind.com", "localhost", "127.0.0.1"]);

const NO_STORE_HEADERS = Object.freeze({
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
});

const dedupeMap = new Map(); // hash(deviceId|path) -> timestamp ms
const rateMap = new Map();   // actorKey -> { count, resetAt }

export function __resetVisitLimiter() {
  dedupeMap.clear();
  rateMap.clear();
}

function headerGet(headers, name) {
  if (!headers) return "";
  try {
    if (typeof headers.get === "function") return String(headers.get(name) || "").trim();
    const lower = name.toLowerCase();
    for (const [k, v] of Object.entries(headers)) {
      if (String(k).toLowerCase() === lower && v != null) return String(v).trim();
    }
  } catch {}
  return "";
}

function cookieValue(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of String(cookieHeader).split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(eq + 1).trim()); } catch { return null; }
  }
  return null;
}

function decodePathForPrivacy(raw) {
  let s = String(raw || "").trim();
  if (!s) return "";
  try {
    const parsed = /^https?:\/\//i.test(s) ? new URL(s) : new URL(s, "https://www.gowayfind.com");
    s = parsed.pathname || "/";
  } catch {
    s = s.split(/[?#]/)[0];
  }
  let cur = s;
  for (let i = 0; i < 4; i++) {
    try {
      const next = decodeURIComponent(cur);
      if (next === cur) break;
      cur = next;
    } catch {
      return null; // malformed percent-encoding fails closed
    }
  }
  return cur.replace(/\/{2,}/g, "/");
}

/**
 * True when a path belongs to a private, internal, or capability-token route
 * that must never be recorded in public.events.
 */
export function isPrivateVisitPath(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) return true;
  const decoded = decodePathForPrivacy(rawPath);
  if (decoded === null || !decoded.startsWith("/")) return true;
  if (/[\u0000-\u001f\u007f\\]/.test(decoded)) return true;
  if (PRIVATE_PREFIX_RX.test(decoded)) return true;
  if (decoded.split("/").some((seg) => seg === "..")) return true;
  return false;
}

/**
 * Sanitize a page pathname for first-party visit storage.
 * Strips query/hash, rejects private routes, and delegates token redaction to safePagePath().
 */
export function sanitizeVisitPath(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) return null;
  if (isPrivateVisitPath(rawPath)) return null;
  const safe = safePagePath(rawPath, "https://www.gowayfind.com");
  if (!safe || !safe.startsWith("/") || safe.length > 200) return null;
  if (isPrivateVisitPath(safe)) return null;
  // Never store a redacted private fallback path from safePagePath either.
  if (safe.includes("/:private")) return null;
  return safe;
}

export function sanitizeDeviceId(raw) {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!DEVICE_ID_RX.test(s) || s.includes("@")) return null;
  return s;
}

export function sanitizeRefDomain(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().slice(0, 512);
  if (!trimmed || trimmed.includes("@")) return null;
  let host = null;
  if (/^https?:\/\//i.test(trimmed)) {
    host = safeReferrerDomain(trimmed);
  } else {
    host = trimmed.toLowerCase().replace(/^www\./, "").replace(/\/.*$/, "");
  }
  if (!host || host.length > 120 || OWN_HOSTS.has(host) || !DOMAIN_RX.test(host)) return null;
  return host;
}

export function inferVisitSurface(path) {
  const p = String(path || "/").toLowerCase();
  if (p === "/") return "home";
  if (p === "/start" || p.startsWith("/start/")) return "start";
  if (p === "/guides" || p.startsWith("/guides/")) return "guides";
  if (p === "/florida-events" || p.startsWith("/florida-events/")) return "florida_events";
  if (p === "/events" || p.startsWith("/events/")) return "events";
  if (p === "/christmas-in-florida" || p.startsWith("/christmas-in-florida/")) return "christmas";
  if (p === "/new-years-in-florida" || p.startsWith("/new-years-in-florida/")) return "new_years";
  if (p === "/places" || p.startsWith("/places/") || p.startsWith("/p/")) return "places";
  if (p === "/things-to-do" || p.startsWith("/things-to-do/")) return "things_to_do";
  if (p === "/restaurants" || p.startsWith("/restaurants/")) return "restaurants";
  if (p === "/beaches" || p.startsWith("/beaches/")) return "beaches";
  if (p === "/nightlife" || p.startsWith("/nightlife/")) return "nightlife";
  if (p === "/culture" || p.startsWith("/culture/")) return "culture";
  if (p === "/reports" || p.startsWith("/reports/")) return "reports";
  if (p === "/press" || p.startsWith("/press/")) return "press";
  if (p === "/florida" || p.startsWith("/florida/")) return "florida";
  if (p === "/compare" || p.startsWith("/compare/")) return "compare";
  return "other";
}

export function sanitizeVisitSurface(raw, path) {
  if (typeof raw === "string") {
    const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
    if (SURFACE_RX.test(cleaned)) return cleaned;
  }
  return inferVisitSurface(path);
}

/**
 * Determine whether a visit beacon came from a bot, crawler, synthetic monitor,
 * prefetch, or known automated rotation scraper.
 */
export function isBotOrAutomatedVisit(req, opts = {}) {
  const headers = req && req.headers ? req.headers : req;
  const synth = classifySyntheticTraffic(req);
  if (synth.synthetic) return { skip: true, reason: `synthetic:${synth.reason}` };

  const ua = headerGet(headers, "user-agent");
  if (isSyntheticMonitor(ua)) return { skip: true, reason: "synthetic_monitor" };
  if (isInternalVerifier(ua)) return { skip: true, reason: "internal_verifier" };
  if (isCrawler(ua)) return { skip: true, reason: "crawler_ua" };
  if (isKnownBot(ua, false)) return { skip: true, reason: "known_bot_ua" };

  if (opts.viewport && isStaleRotationSession(ua, opts.viewport)) {
    return { skip: true, reason: "stale_rotation_scraper" };
  }

  const purpose = (headerGet(headers, "sec-purpose") || headerGet(headers, "purpose")).toLowerCase();
  if (/\b(?:prefetch|prerender|preview)\b/.test(purpose)) {
    return { skip: true, reason: "prefetch" };
  }
  if (headerGet(headers, "next-router-prefetch") === "1") {
    return { skip: true, reason: "next_prefetch" };
  }

  return { skip: false, reason: null };
}

export function isAllowedVisitOrigin(req) {
  const headers = req && req.headers ? req.headers : null;
  if (!headers) return true;
  const fetchSite = headerGet(headers, "sec-fetch-site").toLowerCase();
  if (fetchSite === "cross-site") return false;
  const origin = headerGet(headers, "origin");
  if (!origin) return true;
  let originHost;
  try { originHost = new URL(origin).hostname.toLowerCase(); } catch { return false; }
  if (OWN_HOSTS.has(originHost) || originHost.endsWith(".vercel.app")) return true;
  try {
    if (req.url && new URL(req.url).hostname.toLowerCase() === originHost) return true;
  } catch {}
  return false;
}

/**
 * Build the sanitized public.events insert row for a first-party page_view.
 */
export function buildFirstPartyVisitRow(input = {}, cookieHeader = "") {
  const path = sanitizeVisitPath(input.path);
  if (!path) return { ok: false, reason: "invalid_or_private_path" };

  const deviceId =
    sanitizeDeviceId(input.device_id) ||
    sanitizeDeviceId(cookieValue(cookieHeader, "wf_device"));
  if (!deviceId) return { ok: false, reason: "missing_device_id" };

  const refDomain = sanitizeRefDomain(input.ref_domain);
  const surface = sanitizeVisitSurface(input.surface, path);
  const meta = {
    path,
    ref_domain: refDomain,
    surface,
    source: FIRST_PARTY_VISIT_SOURCE,
  };

  return {
    ok: true,
    row: {
      action: FIRST_PARTY_VISIT_ACTION,
      place_id: null,
      place_name: null,
      device_id: deviceId,
      user_id: null,
      meta,
    },
  };
}

function pruneMap(map, isExpired) {
  if (map.size < MAX_LIMITER_KEYS) return;
  for (const [k, v] of map) {
    if (isExpired(v)) map.delete(k);
  }
  if (map.size >= MAX_LIMITER_KEYS) map.clear();
}

/**
 * Dedupe (same device + path within 60s) and per-IP/device rate-limit (max 30/min).
 */
export function shouldAcceptVisit({ ip = "", deviceId, path, nowMs = Date.now() } = {}) {
  const dedupeKey = createHash("sha256").update(`${deviceId}|${path}`).digest("hex").slice(0, 24);
  const lastAt = dedupeMap.get(dedupeKey);
  if (lastAt !== undefined && nowMs >= lastAt && nowMs - lastAt < VISIT_DEDUPE_WINDOW_MS) {
    return { accept: false, reason: "deduped" };
  }

  const actorKey = ip ? `ip:${ip}` : `dev:${deviceId}`;
  const bucket = rateMap.get(actorKey);
  if (bucket && nowMs < bucket.resetAt) {
    if (bucket.count >= VISIT_RATE_MAX_PER_WINDOW) {
      return { accept: false, reason: "rate_limited" };
    }
    bucket.count += 1;
  } else {
    pruneMap(rateMap, (v) => nowMs >= v.resetAt);
    rateMap.set(actorKey, { count: 1, resetAt: nowMs + VISIT_RATE_WINDOW_MS });
  }

  pruneMap(dedupeMap, (at) => nowMs - at >= VISIT_DEDUPE_WINDOW_MS);
  dedupeMap.set(dedupeKey, nowMs);
  return { accept: true, reason: null };
}

function clientIp(headers) {
  const xff = headerGet(headers, "x-forwarded-for");
  if (xff) return xff.split(",")[0].trim().slice(0, 64);
  return headerGet(headers, "x-real-ip").slice(0, 64);
}

function isMockedFetch(fn) {
  if (typeof fn !== "function") return false;
  if (fn !== globalThis.fetch) return true;
  const src = String(fn);
  return !(src.includes("if (!fetchImpl)") || src.includes("[native code]") || fn.__wfFirewallWrapped === true);
}

/**
 * Server handler for POST /api/metrics/visit.
 * Separated into lib/ so guards can execute it directly with hermetic mocks
 * without violating Next.js route-export constraints.
 */
export async function handleFirstPartyVisit(req, deps = {}) {
  const env = deps.env || process.env;
  const fetchImpl = deps.fetchImpl || fetch;
  const log = deps.log || console.error;
  const nowMs = typeof deps.nowMs === "number" ? deps.nowMs : Date.now();

  if (!isAllowedVisitOrigin(req)) {
    return new Response(null, { status: 403, headers: NO_STORE_HEADERS });
  }

  const preCheck = isBotOrAutomatedVisit(req);
  if (preCheck.skip) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }

  let body;
  try {
    const raw = await req.text();
    if (!raw || raw.length > MAX_BODY_BYTES) {
      return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
    }
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
    }
  } catch {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }

  const vw = Number(body.vw);
  const vh = Number(body.vh);
  if (Number.isFinite(vw) && Number.isFinite(vh) && vw > 0 && vh > 0) {
    const postCheck = isBotOrAutomatedVisit(req, { viewport: { width: vw, height: vh } });
    if (postCheck.skip) {
      return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
    }
  }

  const built = buildFirstPartyVisitRow(body, headerGet(req.headers, "cookie"));
  if (!built.ok) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }

  const accept = shouldAcceptVisit({
    ip: clientIp(req.headers),
    deviceId: built.row.device_id,
    path: built.row.meta.path,
    nowMs,
  });
  if (!accept.accept) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }

  const sb = deps.sb !== undefined ? deps.sb : sbAdmin(env);
  if (!sb) {
    try {
      log(JSON.stringify({
        tag: "first_party_visit_unconfigured",
        missing: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
      }));
    } catch {}
    return new Response(JSON.stringify({ ok: false, reason: "not_configured" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8", ...NO_STORE_HEADERS },
    });
  }

  const targetUrl = `${sb.url}/rest/v1/events`;
  const hasExplicitTestDouble = Boolean(deps.sb || deps.fetchImpl || isMockedFetch(fetchImpl));
  const fw = evaluateProductionWrite({
    surface: "first_party_visit",
    table: "events",
    method: "POST",
    targetUrl,
    payload: built.row,
    req,
    env,
    hasExplicitTestDouble,
  });
  if (!fw.allowed) {
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  }

  try {
    const res = await fetchImpl(targetUrl, {
      method: "POST",
      cache: "no-store",
      signal: deps.signal || AbortSignal.timeout(3500),
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(built.row),
    });
    if (!res || !res.ok) {
      try {
        log(JSON.stringify({
          tag: "first_party_visit_write_failed",
          status: res ? res.status : "no_response",
        }));
      } catch {}
      return new Response(JSON.stringify({ ok: false, reason: "write_failed" }), {
        status: 502,
        headers: { "Content-Type": "application/json; charset=utf-8", ...NO_STORE_HEADERS },
      });
    }
    return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
  } catch (e) {
    try {
      log(JSON.stringify({
        tag: "first_party_visit_write_error",
        reason: String((e && e.name) || "network_error").slice(0, 60),
      }));
    } catch {}
    return new Response(JSON.stringify({ ok: false, reason: "write_failed" }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", ...NO_STORE_HEADERS },
    });
  }
}
