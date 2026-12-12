// lib/serverEvents.js — server-side PostHog capture.
//
// WHY A SERVER EMITTER EXISTS AT ALL
// Every event in this codebase before now fired from the browser. That is fine
// for a click, and useless for a redirect: the moment we 302 the user to a
// partner we have left our own origin, so the one event that proves the handoff
// happened (provider_redirect_started, and its failure twin) can only be emitted
// from the server. Without it the funnel ends at "clicked" and we cannot tell a
// click that reached the partner from one that died in our own route.
//
// DISTINCT_ID IS READ FROM THE POSTHOG COOKIE, NOT INVENTED.
// posthog-js stores `{"distinct_id": "..."}` in a cookie named
// ph_<project_key>_posthog. Reading it is what keeps a server event on the SAME
// person timeline as the client events either side of it. Inventing a fresh id
// here would technically "record" the event while silently breaking every funnel
// it appears in — a worse failure than not recording it, because it looks fine.
// When the cookie is absent we fall back to the click_id, which keeps the event
// but marks it as an unjoined person; that is visible rather than misleading.
//
// FAIL-SOFT, ALWAYS. A measurement call must never delay or break a revenue
// redirect: no await on the hot path, no throw, and a hard timeout.

// OUR OWN SYNTHETIC MONITOR MUST NEVER COUNT AS A HUMAN.
// scripts/run-synthetic-monitor.mjs self-identifies with a fixed UA
// ("WayfindSyntheticMonitor/1.0 …") on every request, including a real,
// unrefused hit to /api/{viator,commerce,ticketmaster}/go (its "book-links"
// scenario needs a REAL partner redirect — see lib/crawler.js's
// isSyntheticMonitor doc for why it is never folded into isCrawler()). That
// means the redirect route still emits provider_redirect_started/failed for
// it unless something stops it here — this is that something, at the single
// chokepoint every server-side capture already goes through, so no go route
// has to remember to check it individually.

// GUARDS MUST NOT EMIT (2026-08-04, measured incident)
// ----------------------------------------------------
// Six guards invoke the real redirect handlers on purpose — that is the whole
// point, per CLAUDE.md: "assert on the CALL, not on the string". But the handler
// they call ends in captureServer(), and `npm run prebuild` runs the guard suite
// DURING THE VERCEL BUILD, where NEXT_PUBLIC_POSTHOG_KEY is set. So every build,
// on every lane, fired the guards' deliberately-broken fixtures into the
// PRODUCTION project as real events.
//
// Measured 2026-07-31 -> 2026-08-04:
//   provider_redirect_failed  268 events / 268 distinct "people"
//   provider_redirect_started  71
// Failures outnumbered starts almost 4:1, which is impossible for real traffic.
// The fixtures are identifiable: 26 `invalid-product-url` rows all carried
// content_id "orlando tour" (check-viator-redirect-layer's open-redirect test)
// and 26 `unknown-provider` rows carried provider "evilcorp"
// (check-commerce-redirect's refusal test).
//
// Each run also invented a NEW PERSON, because distinctId falls back to a freshly
// minted click_id when there is no cookie. So the guards inflated unique-user
// counts as well as event counts.
//
// That is worse than a missing metric: the money funnel's failure rate read as
// catastrophic when it was mostly synthetic, and no one could tell which rows
// were real. Hence a hard, explicit gate — not NODE_ENV, which is "production"
// during a Vercel build and would not have caught this.

import { waitUntil } from "@vercel/functions";
import { relayPartnerHandoff } from "./metaCapi.js";
import { serverEmitRefusal } from "./metaConsent.js";
import { withBoundedRetry } from "./captureGuard.js";

const SUPPRESS = "WF_SUPPRESS_ANALYTICS";
const CANONICAL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True when this process must not emit analytics. Set by scripts/run-guards.mjs
 * for every guard it spawns, and by each guard that invokes a route handler
 * directly. Read at CALL time, never cached, so a test can toggle it.
 */
export function analyticsSuppressed() {
  return String(process.env[SUPPRESS] || "").trim() === "1";
}

const HOST = "https://us.i.posthog.com";

/** The project key. Public by design (it is the same key the browser ships). */
function phKey() {
  return String(process.env.NEXT_PUBLIC_POSTHOG_KEY || "").trim();
}

/**
 * Pull posthog's distinct_id out of the request cookies.
 * Returns null when absent — callers decide what to do rather than getting a
 * fabricated id they cannot distinguish from a real one.
 */
export function distinctIdFromCookies(cookieHeader, key = phKey()) {
  if (!cookieHeader || !key) return null;
  // Cookie name is ph_<key>_posthog; the value is URI-encoded JSON.
  const name = "ph_" + key + "_posthog";
  for (const part of String(cookieHeader).split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    try {
      const parsed = JSON.parse(decodeURIComponent(part.slice(eq + 1).trim()));
      const id = parsed && parsed.distinct_id;
      return id ? String(id) : null;
    } catch { return null; }
  }
  return null;
}

const UA_MAX = 512;
const IP_MAX = 64;

/**
 * Read one request header. Accepts a Fetch Headers instance or any `{ get }`.
 * Missing / unreadable headers are empty string — never an invented value.
 */
function headerGet(headers, name) {
  if (!headers || typeof headers.get !== "function") return "";
  try {
    const v = headers.get(name);
    return v == null ? "" : String(v).trim();
  } catch {
    return "";
  }
}

/**
 * PostHog visitor-identity props derived from the incoming request.
 *
 * WHY THESE LIVE HERE, NOT IN commercePayload.
 * commercePayload is a CONTEXT_FIELDS whitelist. $raw_user_agent and $ip are
 * PostHog *system* properties, not commerce schema fields — stuffing them into
 * ctx would be silently dropped. Attach them AFTER the whitelist, here.
 *
 * $raw_user_agent is what PostHog uses (with $user_agent from the JS SDK) to
 * compute the query-time virtual $virt_is_bot. An empty UA falls through to
 * Automation / no_user_agent → every server event looks like a bot. We forward
 * the visitor UA when the request has one; we never invent a browser UA, and
 * we never set $virt_is_bot ourselves.
 */
function visitorPropsFromHeaders(headers) {
  const out = {};
  const ua = headerGet(headers, "user-agent").slice(0, UA_MAX);
  if (ua) out.$raw_user_agent = ua;
  const xff = headerGet(headers, "x-forwarded-for");
  const firstHop = xff ? xff.split(",")[0].trim() : "";
  const ip = (firstHop || headerGet(headers, "x-real-ip")).slice(0, IP_MAX);
  if (ip) out.$ip = ip;
  return out;
}

/**
 * Capture one event server-side. Fire-and-forget: returns a promise that always
 * resolves, and callers are free to not await it.
 *
 * `headers` is the incoming request Headers (or `{ get }`). When present, the
 * visitor User-Agent and first forwarded IP are copied onto PostHog system
 * props. Pass headers here — never through commercePayload.
 *
 * `personless: true` when `distinctId` is NOT the visitor's PostHog id (the
 * click-id fallback): the event is sent with $process_person_profile:false so
 * it never creates a person, and therefore never counts as a visitor.
 *
 * @returns {Promise<boolean>} true only when PostHog accepted the event.
 */
export async function captureServer(event, { distinctId, properties, headers, personless = false, uuid } = {}) {
  // One shared predicate (lib/metaConsent.js serverEmitRefusal), also used by
  // the Meta PartnerHandoff branch, so Meta can never be more permissive than
  // PostHog. Checked BEFORE the key: a guard runs with a real key present.
  // Covers WF_SUPPRESS_ANALYTICS, the synthetic monitor UA, x-wf-synthetic and,
  // when fetch is not a unit-test mock, the fail-closed production write firewall.
  if (serverEmitRefusal({ headers })) return false;
  const key = phKey();
  if (!key || !event || !distinctId) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const r = await fetch(HOST + "/capture/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: ctrl.signal,
      body: JSON.stringify({
        api_key: key,
        event: String(event),
        distinct_id: String(distinctId),
        // OPTIONAL caller-supplied event id (a canonical UUID only), sent as the event
        // uuid and as $insert_id so a re-sent webhook collapses into one event. Absent
        // for every other caller, which leaves their payload unchanged.
        ...(CANONICAL_UUID.test(String(uuid || "")) ? { uuid: String(uuid) } : {}),
        properties: {
          ...(properties || {}),
          ...(CANONICAL_UUID.test(String(uuid || "")) ? { $insert_id: String(uuid) } : {}),
          ...visitorPropsFromHeaders(headers),
          $lib: "wayfind-server",
          // personless (2026-10-02): the caller had no PostHog cookie and fell
          // back to the click id. Without this flag PostHog minted a new person
          // per click, inflating visitor counts. The event is still recorded
          // (commerce panels count it); it just creates no person profile.
          ...(personless ? { $process_person_profile: false } : {}),
        },
      }),
    });
    return r.ok;
  } catch {
    return false; // network, abort, anything — a lost event never breaks a redirect
  } finally {
    clearTimeout(timer);
  }
}

/**
 * meta_capi_result: one PII-free PostHog event per Meta attempt or consent skip,
 * so the dated funnel can count consent-eligible attempts and Meta-accepted
 * events. Safe fields ONLY (outcome, reason, lane, provider, surface, http status,
 * events_received, fbtrace_id, attempts, consent basis, LDU). No headers are
 * passed (so no IP or UA is copied), no click or event id, no token. Personless:
 * it never creates a visitor. Goes through captureServer, so the same shared
 * suppression applies.
 */
function recordMetaCapiResult(r) {
  try {
    const props = {
      outcome: r.outcome, reason: r.reason || null, lane: r.lane || "live", provider: r.provider || null, surface: r.surface || null,
      http_status: r.http_status == null ? null : r.http_status, events_received: r.events_received == null ? null : r.events_received,
      fbtrace_id: r.fbtrace_id || null, attempts: r.attempts || 0, consent_basis: r.consent_basis || null, ldu: !!r.ldu,
    };
    const p = captureServer("meta_capi_result", { distinctId: "wf-meta-capi", personless: true, properties: props }).catch(() => false);
    try { waitUntil(p); } catch (e) {}
  } catch (e) {}
}

/**
 * captureServer for a handler that RETURNS before the POST finishes (every
 * /api/<provider>/go redirect). Vercel freezes a function once its response is sent, so
 * an un-awaited fetch can be dropped: production 2026-10-29, three marked test
 * taps on /halloween-in-florida each produced a client commerce_cta_clicked and
 * a 302, but two of the three provider_redirect_started events never arrived.
 * waitUntil keeps the function alive for the (2.5 s capped) POST without
 * delaying the redirect. Outside Vercel waitUntil is a no-op / throws, so the
 * promise simply runs as before. Never throws; returns the capture promise.
 */
export function captureServerInBackground(event, opts) {
  let p;
  try { p = captureServer(event, opts).catch(() => false); } catch (e) { p = Promise.resolve(false); }
  try { waitUntil(p); } catch (e) { /* not on Vercel: best effort, unchanged */ }
  // Meta PartnerHandoff (lib/metaCapi.js): every partner redirect route emits
  // provider_redirect_started through here, so this is the single choke point
  // for the one Meta conversion. relayPartnerHandoff itself applies the shared
  // suppression predicate (strict mode) and the consent gate, and is dormant
  // without META_CAPI_ACCESS_TOKEN. Independent promise: it can never affect the
  // PostHog capture above or the redirect.
  try {
    const o = opts || {};
    if (event === "provider_redirect_started") {
      const m = relayPartnerHandoff({ event, properties: o.properties, headers: o.headers, onResult: recordMetaCapiResult });
      try { waitUntil(m); } catch (e) {}
    }
  } catch (e) {}
  // Re-engagement conversion (lib/reengageOrchestrate.js suppressOnConversion): a HUMAN outbound partner
  // click stops that visitor's pending follow ups. Same choke point as the Meta block above, so no /api/*/go
  // route is touched and no redirect target or affiliate param can change. NEVER awaited, never changes the
  // promise returned below, each step in its own try. Reads only the wf_anon_id cookie and the Referer.
  // The module is imported lazily so the go routes' load graph is unchanged and this costs nothing when
  // re-engagement is off. The wf_anon_id shape is re-checked inside suppressOnConversion.
  try {
    const o = opts || {};
    const props = o.properties || {};
    if (event === "provider_redirect_started" && props.traffic_class === "human" && process.env.WF_REENGAGE_ENABLED === "1") {
      const cookie = headerGet(o.headers, "cookie");
      const m = /(?:^|;\s*)wf_anon_id=([^;\s]*)/.exec(cookie);
      if (m && /^[0-9a-f-]{36}$/.test(m[1])) {
        const referer = headerGet(o.headers, "referer");
        const r = import("./reengageOrchestrate.js").then((mod) => mod.suppressOnConversion(m[1], { referer })).catch(() => false);
        try { waitUntil(r); } catch (e) {}
      }
    }
  } catch (e) {}
  return p;
}

/**
 * captureServer with at most two retries. captureServer itself is unchanged:
 * this helper calls it and retries only when that call returns false after
 * the same refusal and key checks have already passed. A suppressed process,
 * a missing key, or a missing distinct id returns false with no retry.
 * Never throws. The outcome-loop route does not call this.
 */
export async function captureServerReliable(event, opts = {}) {
  const o = opts || {};
  try {
    if (serverEmitRefusal({ headers: o.headers })) return false;
    if (!phKey() || !event || !o.distinctId) return false;
    const send = typeof o.attempt === "function"
      ? () => o.attempt()
      : () => captureServer(event, {
        distinctId: o.distinctId,
        properties: o.properties,
        headers: o.headers,
        personless: o.personless === true,
      });
    const accepted = await withBoundedRetry(async () => {
      const ok = await send();
      if (ok === true) return true;
      const err = new Error("capture_not_accepted");
      err.transient = true;
      throw err;
    }, {
      isTransient: (value, error) => value !== true && !!(error && error.transient),
      random: o.random,
      sleep: o.sleep,
    });
    return accepted === true;
  } catch (e) {
    return false;
  }
}
