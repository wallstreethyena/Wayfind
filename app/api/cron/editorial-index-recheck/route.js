// app/api/cron/editorial-index-recheck/route.js — nightly polite re-check of
// every venue page the Florida Experiences Editorial Index links to
// (lib/editorialIndexRecheck.js). Reads each page once as WayfindBot, honoring
// robots.txt, and writes what it saw to wf_editorial_index_watch. A closure,
// a move or changed hours or booking wording opens an alert for editorial
// review in the Command Center. It never changes the site.
//
// Fail-CLOSED auth (CRON_SECRET bearer, same contract as the other crons).
// Fail-SOFT everything else: never a 500; a blocked or slow site is "unknown".
import { sbEnv } from "../../../../lib/serverCache.js";
import { recordPulse } from "../../../../lib/jobPulse.js";
import { compareRead, readTarget, recheckTargets, runPolitely } from "../../../../lib/editorialIndexRecheck.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const JOB = "editorial-index-recheck";
const TABLE = "wf_editorial_index_watch";
const STOP_LAUNCHING_MS = 240_000;

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) return new Response("unauthorized", { status: 401 });

  const s = sbEnv();
  if (!s) {
    await recordPulse(JOB, { attempted: 0, succeeded: 0, failed: 1, note: "unavailable: storage not configured" }).catch(() => {});
    return Response.json({ ok: false, reason: "not_configured" });
  }
  const h = { apikey: s.key, Authorization: "Bearer " + s.key, "Content-Type": "application/json" };

  let prevRows = [];
  try {
    const r = await fetch(`${s.url}/rest/v1/${TABLE}?select=*`, { headers: h, cache: "no-store" });
    if (!r.ok) {
      await recordPulse(JOB, { attempted: 0, succeeded: 0, failed: 1, note: `watch table read failed: HTTP ${r.status}` }).catch(() => {});
      return Response.json({ ok: false, reason: "watch table unreadable", status: r.status });
    }
    prevRows = await r.json();
  } catch {
    await recordPulse(JOB, { attempted: 0, succeeded: 0, failed: 1, note: "watch table read failed" }).catch(() => {});
    return Response.json({ ok: false, reason: "watch table unreadable" });
  }
  const prevByUrl = new Map(prevRows.map((row) => [row.url, row]));

  // Least recently checked first, so a run cut short still rotates through all.
  const targets = recheckTargets().sort((a, b) => String(prevByUrl.get(a.url)?.last_checked_at || "").localeCompare(String(prevByUrl.get(b.url)?.last_checked_at || "")));
  const started = Date.now();
  const robotsCache = new Map();
  const results = await runPolitely(targets, (t) => (Date.now() - started > STOP_LAUNCHING_MS ? Promise.resolve(null) : readTarget(t, { robotsCache })), 6);

  const now = new Date().toISOString();
  const rows = [];
  const alerts = [];
  let ok = 0, unknown = 0;
  for (const { target, read } of results) {
    if (!read) continue;
    const prev = prevByUrl.get(target.url) || null;
    const alert = compareRead(prev, read);
    if (read.outcome === "ok") ok++; else if (read.outcome === "unknown") unknown++;
    const good = read.outcome === "ok";
    rows.push({
      url: target.url,
      venue_id: target.venueId,
      kind: target.kind,
      last_checked_at: now,
      last_outcome: read.outcome,
      http_status: read.status ?? null,
      robots_allowed: read.robotsAllowed ?? null,
      facts_hash: good ? read.factsHash : prev?.facts_hash ?? null,
      fact_count: good ? read.factCount : prev?.fact_count ?? null,
      address_found: good ? read.addressFound : prev?.address_found ?? null,
      closure_hint: good ? read.closureHint : prev?.closure_hint ?? null,
      move_hint: good ? read.moveHint : prev?.move_hint ?? null,
      last_ok_at: good ? now : prev?.last_ok_at ?? null,
      alert: alert || prev?.alert || null,
      alert_at: alert ? now : prev?.alert_at ?? null,
      note: read.note ? String(read.note).slice(0, 200) : null,
    });
    if (alert) alerts.push({ venue: target.venueName, url: target.url, alert });
  }

  let wrote = false;
  if (rows.length) {
    try {
      const w = await fetch(`${s.url}/rest/v1/${TABLE}?on_conflict=url`, { method: "POST", headers: { ...h, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows), cache: "no-store" });
      wrote = w.ok;
    } catch { wrote = false; }
  }
  await recordPulse(JOB, {
    attempted: rows.length,
    succeeded: wrote ? ok : 0,
    failed: wrote ? 0 : 1,
    note: wrote ? `${ok} read, ${unknown} unknown, ${alerts.length} new alerts for review` : "watch table write failed",
  }).catch(() => {});
  return Response.json({ ok: wrote, checked: rows.length, read: ok, unknown, skipped: targets.length - rows.length, alerts });
}
