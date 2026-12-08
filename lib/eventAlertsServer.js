// lib/eventAlertsServer.js — SERVER-ONLY side of "Get alerts" on event pages
// (lib/eventAlerts.js holds the pure rules, the copy and the templates).
//
//   eventAlertState          what an event page shows right now, as a snapshot
//   subscribeToEventAlerts   store one address for one event (+ the weekly list
//                            only when the reader ticked that box)
//   unsubscribeAlertByToken  turn one event's alerts off (idempotent)
//   runEventAlerts           the cron: compare, hold, rate limit, send
//
// Reads: wf_events through the event page's own loader chain, and for a
// Ticketmaster page ONE live by-id Discovery read (never the feed cache: a
// cached row carries no status, and a stale read must never look like news).
// Nothing here calls a metered Google API. Sending is Resend, from
// hello@gowayfind.com, and only when EVENT_ALERTS_ENABLED is "1".
import { randomBytes, createHash } from "node:crypto";
import { sbEnv } from "./serverCache.js";
import { SITE_URL } from "./site.js";
import { siteTodayStr } from "./siteTime.js";
import { eventDetailTicketAction } from "./curatedEvents.js";
import { christmasAwareEventBySlug } from "./christmasEventPage.js";
import { withTampaPassFacts } from "./eventPageImage.js";
import { withVerifiedEventFacts } from "./eventOverviewCopy.js";
import { noSaleKind } from "./ticketAvailability.js";
import { ticketmasterGoUrl } from "./affiliates.js";
import { eventEmailPhoto, eventVenueEmailPhoto, subscribeToNewsletter } from "./newsletterServer.js";
import { isValidEmail, normalizeEmail, normalizeRegion } from "./newsletter.js";
import {
  ALERTS_FROM, ALERTS_REPLY_TO, ALERTS_SURFACE, eventAlertConsent, BULK_CHANGE_HOLD,
  MAX_ACTIVE_PER_EMAIL, buildAlertEmail, buildConfirmEmail, clockText, curatedSnapshot, datesText, diffAlertSnapshots,
  inSendWindow, isOurRedirect, isSnapshot, mayAlert, parseEventAlertKey, safeEventPath, ticketmasterSnapshot,
} from "./eventAlerts.js";

const SUBS = "wf_event_alert_subscriptions";
const SENDS = "wf_event_alert_sends";
const WEEKLY = "wf_newsletter_subscribers";

export function alertsEnabled(env = process.env) {
  return String(env.EVENT_ALERTS_ENABLED || "") === "1";
}

function rest(env, path, init = {}) {
  return fetch(`${env.url}/rest/v1/${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    ...init,
    headers: { apikey: env.key, Authorization: `Bearer ${env.key}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
}

export function newAlertToken() {
  return randomBytes(32).toString("hex");
}

export function alertUnsubscribeUrl(token) {
  return `${SITE_URL}/event-alerts/stop?t=${token}`;
}

export function alertOneClickUrl(token) {
  return `${SITE_URL}/api/event-alerts/unsubscribe?t=${token}`;
}

// ── what the page shows now ─────────────────────────────────────────────────

// The SAME chain app/florida-events/[slug]/page.js runs, so an alert can never
// describe a different row than the page it links to.
export async function loadEventPageRow(slug) {
  const row = await christmasAwareEventBySlug(slug);
  return withVerifiedEventFacts(withTampaPassFacts(row));
}

function whenText(snap, row) {
  if (!snap || !snap.dated) return row && row.when_label ? String(row.when_label) : "";
  const d = datesText(snap.start, snap.end);
  const t = clockText(snap.time);
  return t ? `${d}, starts ${t}` : d;
}

async function curatedState(slug, { loadRow = loadEventPageRow, photos = true } = {}) {
  const row = await loadRow(slug); // throws on a failed read: never "no change"
  if (!row) return { ok: false, reason: "not_listed" };
  const ticket = eventDetailTicketAction(row, { surface: ALERTS_SURFACE });
  const snapshot = curatedSnapshot(row, { noSale: noSaleKind(row), ticket });
  let photo = null;
  if (photos) {
    photo = eventEmailPhoto(row);
    if (!photo) { try { photo = await eventVenueEmailPhoto(row); } catch { photo = null; } }
  }
  return {
    ok: true,
    snapshot,
    name: row.short_title || row.event_name,
    path: "/florida-events/" + encodeURIComponent(row.slug || slug),
    whenText: whenText(snapshot, row),
    photo,
    ticket: snapshot?.free !== true && ticket && isOurRedirect(ticket.href) ? { href: ticket.href, label: "Get tickets" } : null,
  };
}

/** One LIVE Ticketmaster read. { ok, event } | { ok:false, reason }. No cache fallback, on purpose. */
export async function liveTicketmasterEvent(providerId, { key = process.env.TICKETMASTER_API_KEY, fetchImpl = fetch } = {}) {
  const raw = String(providerId || "").replace(/^tm_/, "");
  if (!raw || !String(key || "").trim()) return { ok: false, reason: "unconfigured" };
  try {
    const r = await fetchImpl(`https://app.ticketmaster.com/discovery/v2/events/${encodeURIComponent(raw)}.json?apikey=${encodeURIComponent(key)}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (r.status === 404 || r.status === 410) return { ok: false, reason: "gone" };
    if (!r.ok) return { ok: false, reason: `http_${r.status}` };
    const e = await r.json();
    if (!e || !e.id) return { ok: false, reason: "empty" };
    const start = (e.dates && e.dates.start) || {};
    const venue = e._embedded && e._embedded.venues && e._embedded.venues[0];
    return {
      ok: true,
      event: {
        id: "tm_" + e.id, name: e.name || "", date: start.localDate || "", time: start.localTime || "",
        status: (e.dates && e.dates.status && e.dates.status.code) || "", url: e.url || "",
        venue: venue ? venue.name || "" : "", city: venue && venue.city ? venue.city.name || "" : "",
      },
    };
  } catch (err) {
    return { ok: false, reason: "fetch_error" };
  }
}

async function ticketmasterState(providerId, path, deps = {}) {
  const live = await liveTicketmasterEvent(providerId, deps);
  if (!live.ok) return live;
  const e = live.event;
  const snapshot = ticketmasterSnapshot(e);
  if (!snapshot) return { ok: false, reason: "undated" };
  return {
    ok: true,
    snapshot,
    name: e.name,
    path,
    whenText: [whenText(snapshot), e.venue].filter(Boolean).join(", "),
    photo: null, // a Ticketmaster image is not Wayfind's to email; the season's licensed photo stands in
    ticket: snapshot.buyable && e.url ? { href: ticketmasterGoUrl(e.url, { surface: ALERTS_SURFACE, contentId: e.id, offerId: e.id }), label: "Get tickets" } : null,
  };
}

/** { ok, snapshot, name, path, whenText, photo, ticket } for one alert key. Never throws. */
export async function eventAlertState(key, path = null, deps = {}) {
  const k = parseEventAlertKey(key);
  if (!k) return { ok: false, reason: "bad_key" };
  try {
    if (k.kind === "wfe") return await curatedState(k.slug, deps);
    return await ticketmasterState(k.providerId, path, deps);
  } catch (err) {
    return { ok: false, reason: "read_failed" };
  }
}

/** The path must be the page the key names (no alert for one event linking to another). */
export function pathMatchesKey(key, path) {
  const k = parseEventAlertKey(key);
  const p = safeEventPath(path);
  if (!k || !p) return false;
  if (k.kind === "wfe") return p === "/florida-events/" + k.slug;
  const m = /^\/events\/[A-Za-z0-9%._~:-]+\/([A-Za-z0-9%._~:-]+)$/.exec(p);
  if (!m) return false;
  const slug = m[1];
  const i = slug.lastIndexOf("--");
  if (i === -1) return false;
  try { return decodeURIComponent(slug.slice(i + 2)) === k.providerId; } catch { return false; }
}

// ── sending ─────────────────────────────────────────────────────────────────

export async function sendOne({ to, mail, token, idempotency, tags = [] }, { key = process.env.RESEND_API_KEY, fetchImpl = fetch } = {}) {
  const k = String(key || "").trim();
  if (!k) throw new Error("RESEND_API_KEY missing");
  const r = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json", "Idempotency-Key": idempotency },
    body: JSON.stringify({
      from: ALERTS_FROM,
      to: [to],
      reply_to: ALERTS_REPLY_TO,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: { "List-Unsubscribe": `<${alertOneClickUrl(token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      tags,
    }),
  });
  if (!r.ok) throw new Error(`Resend refused: HTTP ${r.status}`);
  const j = await r.json().catch(() => ({}));
  return (j && j.id) || null;
}

function statusLineFor(state) {
  const s = state && state.snapshot;
  if (!isSnapshot(s)) return "";
  if (s.free !== true && s.status === "sold_out") return "Right now it's listed as sold out. We'll tell you if tickets come back.";
  if (!s.dated) return "The dates aren't out yet. We'll tell you when they are.";
  if (s.buyable) return "Tickets are on sale now.";
  return "";
}

// ── signup ──────────────────────────────────────────────────────────────────

/**
 * Turn alerts on for one address and one event. Returns { ok, reason?, created }.
 * Never throws. Sends at most ONE confirmation email, only for a new or
 * reactivated subscription, and only when sending is enabled.
 */
export async function subscribeToEventAlerts({ email, eventKey, path, weekly = false, region = null, source = "event_page", consentVersion }, { env = sbEnv(), now = new Date(), stateFor = eventAlertState, send = sendOne, joinWeekly = subscribeToNewsletter } = {}) {
  try {
    const e = normalizeEmail(email);
    if (!isValidEmail(e)) return { ok: false, reason: "bad_email" };
    if (!parseEventAlertKey(eventKey) || !pathMatchesKey(eventKey, path)) return { ok: false, reason: "bad_event" };
    if (!env) return { ok: false, reason: "unconfigured" };
    const src = String(source || "event_page").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "event_page";
    const state = await stateFor(eventKey, path);
    // A page we cannot read right now still takes the signup; the first cron
    // run records the baseline. A cancelled event takes none.
    if (state.ok && state.snapshot && state.snapshot.status === "cancelled") return { ok: false, reason: "cancelled" };
    const snap = state.ok ? state.snapshot : null;
    const name = String((state.ok && state.name) || "").slice(0, 200) || null;
    const nowIso = now.toISOString();

    const existingRes = await rest(env, `${SUBS}?select=id,status,unsubscribe_token,event_name&email=eq.${encodeURIComponent(e)}&event_key=eq.${encodeURIComponent(eventKey)}&limit=1`);
    if (!existingRes.ok) return { ok: false, reason: "read_failed" };
    const existing = (await existingRes.json().catch(() => []))[0] || null;
    if (!existing) {
      const countRes = await rest(env, `${SUBS}?select=id&email=eq.${encodeURIComponent(e)}&status=eq.active&limit=${MAX_ACTIVE_PER_EMAIL + 1}`);
      const active = countRes.ok ? await countRes.json().catch(() => []) : [];
      if (Array.isArray(active) && active.length >= MAX_ACTIVE_PER_EMAIL) return { ok: false, reason: "too_many" };
    }
    const wording = eventAlertConsent(consentVersion);
    const consent = {
      status: "active", consent_text: wording.text, consent_version: wording.version, consent_source: src,
      consent_page: safeEventPath(path), consented_at: nowIso, unsubscribed_at: null, updated_at: nowIso,
      event_path: safeEventPath(path), ...(name ? { event_name: name } : {}),
      // What the reader saw when they signed up is what they "know": changes are measured from here.
      last_snapshot: snap, last_checked_at: snap ? nowIso : null,
      expires_on: snap && snap.dated ? snap.end : null,
    };
    let token, wasActive = false, id;
    if (existing) {
      wasActive = existing.status === "active";
      token = existing.unsubscribe_token;
      id = existing.id;
      // Re-pressing the button on an active alert keeps the old baseline (a
      // change already in flight still gets told).
      const patch = wasActive ? { consented_at: nowIso, updated_at: nowIso, consent_page: consent.consent_page } : consent;
      const up = await rest(env, `${SUBS}?id=eq.${existing.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(patch) });
      if (!up.ok) return { ok: false, reason: "write_failed" };
    } else {
      token = newAlertToken();
      const ins = await rest(env, SUBS, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ email: e, event_key: eventKey, unsubscribe_token: token, ...consent }),
      });
      if (!ins.ok) return { ok: false, reason: "write_failed" };
      id = ((await ins.json().catch(() => []))[0] || {}).id;
    }

    // The weekly list, only when the reader ticked its box (its own consent
    // words, CONSENT_TEXT, are what the box says), and never over an earlier
    // "unsubscribe" from the weekly email.
    let weeklyJoined = false;
    const r = normalizeRegion(region);
    if (weekly && r) {
      const w = await rest(env, `${WEEKLY}?select=status&email=eq.${encodeURIComponent(e)}&limit=1`).catch(() => null);
      const wRow = w && w.ok ? (await w.json().catch(() => []))[0] : null;
      if (!wRow || wRow.status !== "unsubscribed") {
        const jr = await joinWeekly({ email: e, region: r, source: "event_alert", page: safeEventPath(path) }, { env });
        weeklyJoined = !!(jr && jr.ok);
      }
    }

    // One confirmation, for a new or reactivated alert only, at most one per
    // address per ten minutes (a form spammed with someone else's address
    // reaches them once, with the way out on it).
    let confirmed = false;
    if (!wasActive && id && alertsEnabled() && state.ok) {
      const since = new Date(now.getTime() - 10 * 60000).toISOString();
      const recent = await rest(env, `${SUBS}?select=id&email=eq.${encodeURIComponent(e)}&confirm_sent_at=gte.${encodeURIComponent(since)}&limit=1`).catch(() => null);
      const recentRows = recent && recent.ok ? await recent.json().catch(() => []) : [{ blocked: true }];
      if (!recentRows.length) {
        const mail = buildConfirmEmail({
          event: { name: state.name, path: state.path, photo: state.photo, whenText: state.whenText },
          today: siteTodayStr(now), siteUrl: SITE_URL, unsubscribeUrl: alertUnsubscribeUrl(token), statusLine: statusLineFor(state), free: snap?.free === true,
        });
        if (mail) {
          try {
            await send({ to: e, mail, token, idempotency: `alert-confirm/${id}/${nowIso.slice(0, 13)}`, tags: [{ name: "kind", value: "event_alert_confirm" }] });
            await rest(env, `${SUBS}?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ confirm_sent_at: nowIso }) });
            confirmed = true;
          } catch (err) {
            console.error("[event-alerts] confirm send failed", err && err.message);
          }
        }
      }
    }
    return { ok: true, created: !existing, reactivated: !!existing && !wasActive, weeklyJoined, confirmed };
  } catch (err) {
    console.error("[event-alerts] subscribe error", err && err.message);
    return { ok: false, reason: "error" };
  }
}

/** Idempotent. { ok, found, name }. Never throws. */
export async function unsubscribeAlertByToken(token, { env = sbEnv(), now = new Date() } = {}) {
  try {
    if (!/^[a-f0-9]{64}$/.test(String(token || "")) || !env) return { ok: false, found: false };
    const nowIso = now.toISOString();
    const r = await rest(env, `${SUBS}?unsubscribe_token=eq.${token}&select=id,event_name`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status: "unsubscribed", unsubscribed_at: nowIso, updated_at: nowIso }),
    });
    if (!r.ok) return { ok: false, found: false };
    const rows = await r.json().catch(() => []);
    return { ok: true, found: Array.isArray(rows) && rows.length > 0, name: rows && rows[0] ? rows[0].event_name : null };
  } catch {
    return { ok: false, found: false };
  }
}

// ── the cron ────────────────────────────────────────────────────────────────

export function changeHash(changes, snapshot) {
  // The display-only free marker must not re-key already claimed updates.
  const state = snapshot?.free === true ? Object.fromEntries(Object.entries(snapshot).filter(([k]) => k !== "free")) : snapshot;
  return createHash("sha256").update(JSON.stringify({ c: changes, s: state })).digest("hex").slice(0, 40);
}

const MAX_SUBS_PER_RUN = 5000;
const MAX_SENDS_PER_RUN = 1000;
const READ_CONCURRENCY = 4;

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const j = i++; out[j] = await fn(items[j]); }
  }));
  return out;
}

/**
 * One pass. Returns a plain report; the route turns it into a pulse.
 *   { events, readOk, readFailed, baselines, pending, sent, held, deferred, quiet, bulkHold, expired }
 */
export async function runEventAlerts({ env = sbEnv(), now = new Date(), stateFor = eventAlertState, send = sendOne, sendWindow = inSendWindow } = {}) {
  if (!env) throw new Error("Supabase is not configured");
  const today = siteTodayStr(now);
  const nowIso = now.toISOString();
  const report = { events: 0, readOk: 0, readFailed: 0, missing: 0, baselines: 0, pending: 0, sent: 0, deferred: 0, quiet: false, bulkHold: false, expired: 0, sendErrors: 0 };

  // 1. Past events stop.
  const exp = await rest(env, `${SUBS}?status=eq.active&expires_on=lt.${today}&select=id`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "expired", updated_at: nowIso }),
  });
  if (exp.ok) report.expired = (await exp.json().catch(() => [])).length;

  // 2. Everyone still waiting.
  const subsRes = await rest(env, `${SUBS}?select=id,email,event_key,event_path,event_name,last_snapshot,last_alert_at,unsubscribe_token&status=eq.active&order=id.asc&limit=${MAX_SUBS_PER_RUN}`);
  if (!subsRes.ok) throw new Error(`subscription read failed: HTTP ${subsRes.status}`);
  const subs = await subsRes.json();
  const byKey = new Map();
  for (const s of subs) {
    if (!byKey.has(s.event_key)) byKey.set(s.event_key, []);
    byKey.get(s.event_key).push(s);
  }
  const keys = [...byKey.keys()];
  report.events = keys.length;

  // 3. One read per event (not per subscriber).
  const states = new Map();
  await pool(keys, READ_CONCURRENCY, async (key) => {
    const st = await stateFor(key, byKey.get(key)[0].event_path);
    states.set(key, st);
    // "Not listed" / "gone" is an honest answer (an ended or removed listing),
    // not a failure; only a read that could not complete counts as failed.
    if (st && st.ok && isSnapshot(st.snapshot)) report.readOk++;
    else if (st && (st.reason === "not_listed" || st.reason === "gone" || st.reason === "undated")) report.missing++;
    else report.readFailed++;
  });

  // 4. Diff each subscriber against what THEY were last told.
  const pending = [];
  const quietUpdates = [];
  const changedEvents = new Set();
  for (const [key, list] of byKey) {
    const st = states.get(key);
    if (!st || !st.ok || !isSnapshot(st.snapshot)) continue; // a failed read is never news
    for (const s of list) {
      if (!isSnapshot(s.last_snapshot)) { quietUpdates.push({ s, st, baseline: true }); continue; }
      const changes = diffAlertSnapshots(s.last_snapshot, st.snapshot);
      if (changes.length) { pending.push({ s, st, changes }); changedEvents.add(key); }
      else if (JSON.stringify(s.last_snapshot) !== JSON.stringify(st.snapshot)) quietUpdates.push({ s, st, baseline: false });
    }
  }
  report.pending = pending.length;

  // Quiet bookkeeping: baselines and non-alert drift (a ticket link that went
  // away, an end time). These never mail anyone.
  for (const { s, st, baseline } of quietUpdates) {
    const up = await rest(env, `${SUBS}?id=eq.${s.id}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ last_snapshot: st.snapshot, last_checked_at: nowIso, expires_on: st.snapshot.dated ? st.snapshot.end : null, ...(st.name ? { event_name: String(st.name).slice(0, 200) } : {}) }),
    });
    if (up.ok && baseline) report.baselines++;
  }

  // 5. A run where many different events "changed" at once is a data rewrite,
  // not news: hold every send and leave each baseline untouched for review.
  if (changedEvents.size >= BULK_CHANGE_HOLD) {
    report.bulkHold = true;
    report.heldEvents = changedEvents.size;
    return report;
  }

  // 6. Quiet hours: nothing goes out, nothing is marked told, so the next
  // in-hours run carries it.
  if (pending.length && !sendWindow(now)) {
    report.quiet = true;
    report.deferred = pending.length;
    return report;
  }
  if (!pending.length) return report;

  // 7. Per address cap over the last 24 hours.
  const since = new Date(now.getTime() - 24 * 3600000).toISOString();
  const emails = [...new Set(pending.map((p) => p.s.email))];
  const counts = new Map();
  for (let i = 0; i < emails.length; i += 50) {
    const chunk = emails.slice(i, i + 50);
    const r = await rest(env, `${SENDS}?select=email&sent_at=gte.${encodeURIComponent(since)}&email=in.${encodeURIComponent(`(${chunk.map((e) => `"${e.replace(/"/g, "")}"`).join(",")})`)}`);
    if (!r.ok) throw new Error(`send log read failed: HTTP ${r.status}`);
    for (const row of await r.json()) counts.set(row.email, (counts.get(row.email) || 0) + 1);
  }

  // Most important first, so a daily cap never drops a cancellation for a date tweak.
  pending.sort((a, b) => Number(!a.changes.some((c) => c.kind === "cancelled" || c.kind === "postponed")) - Number(!b.changes.some((c) => c.kind === "cancelled" || c.kind === "postponed")));
  for (const { s, st, changes } of pending) {
    if (report.sent >= MAX_SENDS_PER_RUN) { report.deferred++; continue; }
    const gate = mayAlert({ changes, lastAlertAt: s.last_alert_at, sentToday: counts.get(s.email) || 0, now });
    if (!gate.ok) { report.deferred++; continue; }
    const mail = buildAlertEmail({
      event: { name: st.name || s.event_name, path: st.path || s.event_path, photo: st.photo, whenText: st.whenText },
      changes, ticket: st.ticket, today, siteUrl: SITE_URL, unsubscribeUrl: alertUnsubscribeUrl(s.unsubscribe_token),
      campaign: `alert-${today}`,
    });
    if (!mail) { report.deferred++; continue; }
    const hash = changeHash(changes, st.snapshot);
    // The send log row is written FIRST (unique per subscription + change), so
    // two overlapping runs can never both mail the same change.
    const claim = await rest(env, SENDS, {
      method: "POST", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ subscription_id: s.id, email: s.email, event_key: s.event_key, kinds: changes.map((c) => c.kind), change_hash: hash, sent_at: nowIso }),
    });
    if (!claim.ok) {
      // 409: an earlier run already claimed (and mailed) this exact change but
      // stopped before marking it told. Mark it now so it is never re-sent,
      // and so the next real change is not mailed with this one bundled in.
      if (claim.status === 409) {
        await rest(env, `${SUBS}?id=eq.${s.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_snapshot: st.snapshot, last_checked_at: nowIso }) });
      }
      report.deferred++;
      continue;
    }
    try {
      const id = await send({ to: s.email, mail, token: s.unsubscribe_token, idempotency: `alert/${s.id}/${hash}`, tags: [{ name: "kind", value: "event_alert" }, { name: "change", value: changes[0].kind }] });
      if (id) await rest(env, `${SENDS}?subscription_id=eq.${s.id}&change_hash=eq.${hash}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ resend_id: String(id).slice(0, 80) }) });
    } catch (err) {
      // Not sent: release the claim so the next run retries.
      await rest(env, `${SENDS}?subscription_id=eq.${s.id}&change_hash=eq.${hash}`, { method: "DELETE" });
      report.sendErrors++;
      continue;
    }
    counts.set(s.email, (counts.get(s.email) || 0) + 1);
    report.sent++;
    await rest(env, `${SUBS}?id=eq.${s.id}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ last_snapshot: st.snapshot, last_checked_at: nowIso, last_alert_at: nowIso, expires_on: st.snapshot.dated ? st.snapshot.end : null }),
    });
  }
  return report;
}
