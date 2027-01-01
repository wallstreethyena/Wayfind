// Twice an hour: measure what is really rising in Florida, store it with its date, and
// check what Trending Now is showing visitors (lib/trendEvidenceRun.js).
//
// Two pulses, because "it measured" and "what it shows is right" are separate
// facts. /api/cron/job-watch raises an incident when either one fails twice
// running. No Google Places, model or paid provider call is made here.
import { recordPulse } from "../../../../lib/jobPulse.js";
import { cget, cset, lastWrite, sbEnv } from "../../../../lib/serverCache.js";
import { siteTodayStr } from "../../../../lib/siteTime.js";
import { fetchGoogleTrendingRss } from "../../../../lib/trendSources/googleTrendsRss.js";
import { runWithTraffic, TRAFFIC } from "../../../../lib/spendGate.js";
import { SHOW_MAX_AGE_MS, isTicketedShow, TREND_DOC_KEY, TREND_SHOWS_KEY, TREND_WIKI_KEY } from "../../../../lib/trendEvidence.js";
import { currentShows } from "../../../../lib/trendShows.js";
import {
  TREND_AUDIT_AREAS, TREND_DOC_TTL_MS, TREND_WIKI_TTL_MS, auditServed, eventReader, eventsUnreadable, liveEvents, measureTrends, overTextIssues, placeReader, publicEnv, storedDoc,
} from "../../../../lib/trendEvidenceRun.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const WORK_BUDGET_MS = 36000;
const NO_STORE = { "Cache-Control": "no-store" };

// Traffic class (lib/spendGate.js human traffic reserve): a scheduled job, no visitor waiting.
export async function GET(req) {
  return runWithTraffic(TRAFFIC.BACKGROUND, () => runTrendEvidence(req));
}

async function runTrendEvidence(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== "Bearer " + secret) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const started = Date.now();
  const now = new Date(started);
  const env = sbEnv();
  if (!env) {
    await recordPulse("trend-evidence", { attempted: 1, succeeded: 0, note: "no Supabase service env" });
    return Response.json({ ok: false, error: "unconfigured" }, { status: 503, headers: NO_STORE });
  }
  try {
    const today = siteTodayStr(now);
    const [shownHit, wikiHit, events] = await Promise.all([cget(TREND_DOC_KEY), cget(TREND_WIKI_KEY), liveEvents(today, {})]);
    const shown = storedDoc(shownHit), prevWiki = storedDoc(wikiHit);
    const readPlaces = placeReader(env);

    const shows = async () => {
      const prev = storedDoc(await cget(TREND_SHOWS_KEY));
      const got = await currentShows(prev, { nowMs: now.getTime() });
      if (got.list && got.list !== prev) await cset(TREND_SHOWS_KEY, got.list, SHOW_MAX_AGE_MS);
      return got;
    };

    // What visitors have been seeing since the last run, checked before it is replaced.
    const before = await auditServed(shown, { events, readPlaces, now });
    const { doc, wiki } = await measureTrends({ env, now, prevWiki, events, deadline: started + WORK_BUDGET_MS, deps: { google: fetchGoogleTrendingRss, shows } });
    // The new document is held to the same check before anyone sees it.
    const after = await auditServed(doc, { events, readPlaces, now });
    const bad = new Set(after.violations.map((v) => v.id));
    doc.items = doc.items.filter((i) => !bad.has(i.id));
    doc.audit = { at: doc.at, areas: TREND_AUDIT_AREAS.length, checked: before.checked, violations: before.violations.slice(0, 40), byArea: after.byArea };

    if (wiki) await cset(TREND_WIKI_KEY, wiki, TREND_WIKI_TTL_MS);
    await cset(TREND_DOC_KEY, doc, TREND_DOC_TTL_MS);
    const stored = lastWrite()?.ok === true;

    // Visitors read each event's own record through the public key. If that read
    // breaks, every event quietly leaves the panel, so the job tries it too.
    const publicRead = publicEnv();
    const unread = !publicRead || await eventsUnreadable(doc, eventReader(publicRead, { today }));

    const src = Object.entries(doc.sources);
    const working = src.filter(([, s]) => s.ok).length;
    // Counts only while all is well. job-watch tells one failure from the next by
    // its note, so a number that moves every run would mail the same one hourly.
    const well = stored && working === src.length;
    const heldNames = doc.held.slice(0, 3).map((h) => `${h.name}: ${h.reasons[0]}`).join("; ");
    const sourceNote = src.map(([k, v]) => `${k}:` + (!v.ok ? v.error : well && v.read != null ? `ok=${v.read}` : "ok") + (v.namesFailed ? ` new places: ${v.namesFailed}` : "")).join(" ");
    // Counts first: a pulse note is cut at 200 characters.
    const evidenceNote = (stored ? `items=${doc.items.length} ` : "NOT STORED; ") + sourceNote + (well ? ` ms=${Date.now() - started}` : "")
      + (stored ? ` held=${doc.held.length}` + (heldNames ? ` (${heldNames})` : "") : "");
    await recordPulse("trend-evidence", { attempted: src.length, succeeded: stored ? working : 0, note: evidenceNote });
    const names = overTextIssues(events, today).filter((i) => i.where === "name");
    const wrong = before.violations.length + after.violations.length;
    // A list was stored and yet no area was served one item of it: the check
    // itself is blind, which must read as a failure and never as "0 wrong".
    const blind = !!shownHit && before.checked === 0 && (!shown || !Array.isArray(shown.items) || shown.items.length >= 5);
    const first = before.violations[0] || after.violations[0];
    const failing = !!wrong || blind || unread;
    const accuracyNote = `${TREND_AUDIT_AREAS.length} areas, ` + (failing ? "" : `shown=${before.checked}, `) + `removed=${wrong}`
      + (blind ? " BLIND: a stored list was served to nobody" : "")
      + (unread ? " BLIND: event records cannot be read, so no event is shown" : "")
      + (first ? ` first=${first.id}:${first.reasons.join("+")}` : "")
      + (names.length ? `; names to fix: ${names.map((n) => n.slug).join(", ")}` : "");
    const checkedCount = Math.max(1, before.checked);
    await recordPulse("trending-accuracy", { attempted: checkedCount, succeeded: failing ? 0 : checkedCount, note: accuracyNote });
    // The same counts in the function log, for whoever checks a release and has no
    // business reading the database.
    console.log(JSON.stringify({ tag: "trend_evidence", stored, items: doc.items.length, tickets: doc.items.filter(isTicketedShow).map((i) => i.event?.name).slice(0, 12), sources: doc.sources, served: after.byArea, removed: wrong, ms: Date.now() - started }));
    return Response.json({
      ok: stored, at: doc.at, items: doc.items.map((i) => ({ kind: i.kind, id: i.id, source: i.signal.source, growthPct: i.signal.growthPct })),
      held: doc.held, overText: doc.overText, sources: doc.sources, audit: { ...doc.audit, newViolations: after.violations },
      ms: Date.now() - started,
    }, { status: stored ? 200 : 503, headers: NO_STORE });
  } catch (error) {
    const note = String(error?.message || error).slice(0, 160);
    await recordPulse("trend-evidence", { attempted: 1, succeeded: 0, note: "FAILED: " + note });
    return Response.json({ ok: false, error: "trend evidence failed" }, { status: 503, headers: NO_STORE });
  }
}
