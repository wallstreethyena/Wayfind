// lib/claudeSlack/server.js — Claude's Slack bot: the daily post and mention
// replies. Rules and limits live in ./core.js; read its header first.
//
// Server-only. Callers must already be authorized: the cron route checks
// CRON_SECRET, the events route verifies Slack's signature. Nothing here posts
// anywhere but AGENT_CHANNEL_ID.
import { aiKey } from "../aiKey.js";
import { paidAnthropicRequest } from "../paidAi.js";
import { breakerOpen } from "../providerHealth.js";
import { siteTodayStr, utcCalendarDateKey } from "../siteTime.js";
import { overviewCounts, channels, qualifiedClickCounts } from "../commandCenter/sources/posthog.js";
import {
  AGENT_CHANNEL_ID, CLAUDE_SLACK_MODEL, MAX_OUT_TOKENS, DAILY_REQUEST_CAP, DAILY_POST_MARKER, USER_AGENT,
  botConfig, dailySku, promptFits, sanitizeForSlack, buildDailyPrompt, buildMentionPrompt, extractClaudeText,
  stripMention, compactMessage, inReviewWindow, reviewSinceSec, reviewCandidates, threadNeedsReview, buildReviewPrompt,
  parseReviewAnswer, REVIEW_MAX_THREADS, OMIT_MARK,
} from "./core.js";

const SLACK_API = "https://slack.com/api/";
const SLACK_TIMEOUT_MS = 10_000;
const DAY_MS = 24 * 60 * 60 * 1000;

// ── Slack ───────────────────────────────────────────────────────────────────
export const JSON_METHODS = new Set(["chat.postMessage"]);

function formBody(payload) {
  const f = new URLSearchParams();
  for (const [k, v] of Object.entries(payload || {})) if (v !== undefined && v !== null && v !== "") f.set(k, String(v));
  return f.toString();
}

async function slackCall(method, payload, token, deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SLACK_TIMEOUT_MS);
  try {
    // Slack ignores a JSON body on methods that don't list application/json
    // (conversations.replies is one; it then answers invalid_arguments), so
    // only chat.postMessage goes as JSON and every read goes form-encoded.
    const asJson = JSON_METHODS.has(method);
    const r = await fetchImpl(SLACK_API + method, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": asJson ? "application/json; charset=utf-8" : "application/x-www-form-urlencoded",
        "User-Agent": USER_AGENT,
      },
      body: asJson ? JSON.stringify(payload) : formBody(payload),
      cache: "no-store",
      signal: ctrl.signal,
    });
    const d = await r.json().catch(() => null);
    if (!d || d.ok !== true) {
      const out = { ok: false, error: String((d && d.error) || "http_" + r.status) };
      const ra = Number(r.headers && typeof r.headers.get === "function" ? r.headers.get("retry-after") : NaN);
      if (Number.isFinite(ra) && ra > 0) out.retryAfter = ra;
      return out;
    }
    return d;
  } catch (e) {
    return { ok: false, error: e && e.name === "AbortError" ? "timeout" : "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

/** Who the bot is (bot user id + bot id), to skip its own messages. */
async function whoAmI(token, deps) {
  const d = await slackCall("auth.test", {}, token, deps);
  return d.ok ? { userId: d.user_id || null, botId: d.bot_id || null } : { userId: null, botId: null, error: d.error };
}

function authorOf(m) {
  return compactMessage((m.bot_profile && m.bot_profile.name) || m.username || (m.user ? "member " + m.user : "unknown"), 60);
}

function whenOf(ts) {
  const ms = Number(ts) * 1000;
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "";
}

/** The channel's last day, oldest first, own posts and joins left out. */
async function recentChannelMessages(token, me, deps, { days = 1, limit = 40 } = {}) {
  const oldest = String(Math.floor((Date.now() - days * DAY_MS) / 1000));
  const d = await slackCall("conversations.history", { channel: AGENT_CHANNEL_ID, oldest, limit }, token, deps);
  if (!d.ok) return { ok: false, error: d.error, messages: [], raw: [] };
  const raw = Array.isArray(d.messages) ? d.messages : [];
  const messages = raw
    .filter((m) => m && !m.subtype && typeof m.text === "string" && m.text.trim())
    .filter((m) => !(me.botId && m.bot_id === me.botId) && !(me.userId && m.user === me.userId))
    .slice(0, 25)
    .reverse()
    .map((m) => ({ who: authorOf(m), when: whenOf(m.ts), text: compactMessage(m.text, 1500) }));
  return { ok: true, messages, raw };
}

export const REPLY_PAGE_LIMIT = 200;
export const REPLY_MAX_PAGES = 3;
// Longest single wait for Slack's Retry-After inside one review run (the cron
// route allows 180 s: one wait, one Claude call of at most 50 s, Slack calls).
export const RATELIMIT_MAX_WAIT_S = 61;

/**
 * A thread's raw messages, root first. Slack pages long threads
 * (has_more / response_metadata.next_cursor); follow up to REPLY_MAX_PAGES
 * pages and report `incomplete` when Slack still had more, never a silent cut.
 */
async function threadRaw(token, threadTs, deps) {
  const messages = [];
  let cursor = "";
  for (let page = 0; page < REPLY_MAX_PAGES; page++) {
    const body = { channel: AGENT_CHANNEL_ID, ts: threadTs, limit: REPLY_PAGE_LIMIT };
    if (cursor) body.cursor = cursor;
    const d = await slackCall("conversations.replies", body, token, deps);
    if (!d.ok || !Array.isArray(d.messages)) {
      return messages.length ? { ok: true, messages, incomplete: true } : { ok: false, error: d.error || "no_messages", retryAfter: d.retryAfter };
    }
    // Later pages repeat the root; keep it once.
    for (const m of d.messages) if (!messages.length || !m || m.ts !== messages[0].ts) messages.push(m);
    cursor = (d.response_metadata && d.response_metadata.next_cursor) || "";
    if (!d.has_more && !cursor) return { ok: true, messages, incomplete: false };
    if (!cursor) return { ok: true, messages, incomplete: true };
  }
  return { ok: true, messages, incomplete: true };
}

async function threadMessages(token, me, threadTs, deps) {
  // Whole thread, root first; core.fitThread keeps the root, cuts long
  // messages in the middle and marks anything left out.
  const t = await threadRaw(token, threadTs, deps);
  if (!t.ok) return [];
  const out = t.messages
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .map((m) => ({
      who: (me.botId && m.bot_id === me.botId) || (me.userId && m.user === me.userId) ? "Claude (you)" : authorOf(m),
      text: stripMention(m.text, me.userId),
    }));
  if (t.incomplete) out.push({ who: "(note)", text: `[... ${OMIT_MARK}: Slack had more replies than were read, so the newest ones may be missing ...]` });
  return out;
}

async function postToChannel(token, text, threadTs, deps) {
  const payload = { channel: AGENT_CHANNEL_ID, text, unfurl_links: false, unfurl_media: false, link_names: false, parse: "none" };
  if (threadTs) payload.thread_ts = threadTs;
  return slackCall("chat.postMessage", payload, token, deps);
}

// ── data ────────────────────────────────────────────────────────────────────
function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Weighted average session length across channels, in seconds. */
function avgSessionSec(rows) {
  if (!Array.isArray(rows)) return null;
  let sessions = 0, total = 0;
  for (const r of rows) {
    const s = num(r.sessions), d = num(r.avg_duration_s);
    if (s && d != null) { sessions += s; total += s * d; }
  }
  return sessions ? total / sessions : null;
}

/**
 * The 7 most recent full UTC days against the 7 before. Every number comes
 * from the Command Center's PostHog helpers, which already drop bots, test
 * accounts and Wayfind's own server events.
 */
export async function gatherBenchmark(now = new Date(), deps = {}) {
  const ph = deps.posthog || { overviewCounts, channels, qualifiedClickCounts };
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const mid = new Date(end.getTime() - 7 * DAY_MS);
  const start = new Date(mid.getTime() - 7 * DAY_MS);
  // The windows are whole UTC days, matching the PostHog query bounds; the label names those same UTC days.
  const label = `${utcCalendarDateKey(mid)} to ${utcCalendarDateKey(end.getTime() - DAY_MS)} (UTC) vs the 7 days before`;
  const [ovC, ovP, chC, chP, qC, qP] = await Promise.all([
    ph.overviewCounts(mid, end), ph.overviewCounts(start, mid),
    ph.channels(mid, end), ph.channels(start, mid),
    ph.qualifiedClickCounts(mid, end), ph.qualifiedClickCounts(start, mid),
  ].map((p) => Promise.resolve(p).catch(() => null)));
  const first = (r, k) => (r && Array.isArray(r.data) && r.data[0] ? num(r.data[0][k]) : null);
  const missing = [ovC, ovP, chC, chP, qC, qP].some((r) => !r || !Array.isArray(r.data));
  const reason = [ovC, chC, qC].map((r) => r && r.source && r.source.connected === false ? (r.source.reason === "not_configured" ? "PostHog key not set" : "a PostHog query failed") : null).find(Boolean);
  return {
    label,
    // People only (lib/commandCenter/sources/posthog.js automatedSessionIdsSql);
    // the raw count rides along so a bot wave shows as a gap, never as growth.
    visitors: { cur: first(ovC, "visitors"), prev: first(ovP, "visitors") },
    rawVisitors: { cur: first(ovC, "raw_visitors"), prev: first(ovP, "raw_visitors") },
    avgSessionSec: { cur: avgSessionSec(chC && chC.data), prev: avgSessionSec(chP && chP.data) },
    partnerTaps: { cur: first(qC, "qualified_clicks"), prev: first(qP, "qualified_clicks") },
    note: missing ? (reason || "some numbers could not be read") : null,
  };
}

/** Titles of pull requests merged in the last day (public repo, read only). */
async function recentMerges(deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const headers = { Accept: "application/vnd.github+json", "User-Agent": USER_AGENT };
  const gh = String(process.env.GITHUB_TOKEN || "").trim();
  if (gh) headers.Authorization = "Bearer " + gh;
  try {
    const r = await fetchImpl("https://api.github.com/repos/wallstreethyena/wayfind/pulls?state=closed&sort=updated&direction=desc&per_page=30", { headers, cache: "no-store" });
    if (!r.ok) return [];
    const rows = await r.json();
    const since = Date.now() - DAY_MS;
    return (Array.isArray(rows) ? rows : [])
      .filter((p) => p && p.merged_at && Date.parse(p.merged_at) >= since)
      .slice(0, 15)
      .map((p) => ({ number: p.number, title: compactMessage(p.title, 140) }));
  } catch {
    return [];
  }
}

// ── Claude ──────────────────────────────────────────────────────────────────
/** One capped request. The day's ledger row refuses past DAILY_REQUEST_CAP. */
async function askClaude({ system, user }, deps = {}) {
  // Fail closed above the byte bound the daily spend ceiling is built on.
  if (!promptFits({ system, user })) return { ok: false, reason: "prompt_too_large" };
  if (deps.ask) return deps.ask({ system, user });
  if (!aiKey()) return { ok: false, reason: "no_key" };
  if (await breakerOpen("anthropic")) return { ok: false, reason: "breaker_open" };
  const r = await paidAnthropicRequest({
    method: "POST",
    headers: { "x-api-key": aiKey(), "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: CLAUDE_SLACK_MODEL,
      max_tokens: MAX_OUT_TOKENS,
      output_config: { effort: "medium" },
      system,
      messages: [{ role: "user", content: user }],
    }),
  }, { sku: dailySku(siteTodayStr()), cap: DAILY_REQUEST_CAP, timeoutMs: 50_000 });
  const raw = await r.text();
  if (!r.ok) {
    let reason = "provider_" + r.status;
    try { const j = JSON.parse(raw); if (j && j.reason) reason = j.reason; } catch {}
    return { ok: false, reason };
  }
  let data = null; try { data = JSON.parse(raw); } catch {}
  const text = extractClaudeText(data);
  return text ? { ok: true, text } : { ok: false, reason: data && data.stop_reason === "refusal" ? "refused" : "empty_answer" };
}

// ── jobs ────────────────────────────────────────────────────────────────────
/**
 * The once-a-day post. Skips (never errors) when switched off, and posts at
 * most once per site day even if the cron is retried.
 * @returns {Promise<{ ok: boolean, posted: boolean, reason?: string }>}
 */
export async function runDailyPost(deps = {}) {
  const cfg = deps.config || botConfig();
  if (!cfg.ok) return { ok: true, posted: false, reason: cfg.reason };
  const me = await whoAmI(cfg.token, deps);
  if (!me.userId && !me.botId) return { ok: false, posted: false, reason: "slack_" + (me.error || "auth_failed") };

  const history = await recentChannelMessages(cfg.token, me, deps);
  if (!history.ok) return { ok: false, posted: false, reason: "slack_" + history.error };
  const siteDay = siteTodayStr();
  const already = history.raw.some((m) => m && ((me.botId && m.bot_id === me.botId) || (me.userId && m.user === me.userId))
    && typeof m.text === "string" && m.text.includes(DAILY_POST_MARKER) && m.text.includes(siteDay));
  if (already) return { ok: true, posted: false, reason: "already_posted_today" };

  const [metrics, merges] = await Promise.all([gatherBenchmark(new Date(), deps), recentMerges(deps)]);
  const prompt = buildDailyPrompt({ siteDay, window: { label: metrics.label }, metrics, channelMessages: history.messages, recentMerges: merges });
  const answer = await askClaude(prompt, deps);

  const header = `*${DAILY_POST_MARKER}, ${siteDay}* (${metrics.label})\n${prompt.bench.map((b) => b.line).join("\n")}`
    + (metrics.note ? `\nData note: ${metrics.note}` : "");
  const body = answer.ok ? answer.text : `My analysis could not run today (${answer.reason}). The numbers above are still current.`;
  const posted = await postToChannel(cfg.token, sanitizeForSlack(header + "\n\n" + body), null, deps);
  if (!posted.ok) return { ok: false, posted: false, reason: "slack_" + posted.error };
  return { ok: answer.ok, posted: true, reason: answer.ok ? undefined : answer.reason };
}

/**
 * Reply in a thread when someone mentions the bot in #ai-agent-handoffs.
 * Anything else (another channel, a bot's own message, an edit) is ignored.
 */
export async function handleMention(event, deps = {}) {
  const cfg = deps.config || botConfig();
  if (!cfg.ok) return { ok: true, replied: false, reason: cfg.reason };
  if (!event || event.type !== "app_mention" || event.channel !== AGENT_CHANNEL_ID) return { ok: true, replied: false, reason: "not_this_channel" };
  if (event.bot_id || event.subtype) return { ok: true, replied: false, reason: "ignored_bot_or_edit" };
  const me = await whoAmI(cfg.token, deps);
  if (me.userId && event.user === me.userId) return { ok: true, replied: false, reason: "own_message" };
  const question = compactMessage(stripMention(event.text, me.userId), 2000);
  if (!question) return { ok: true, replied: false, reason: "empty_question" };

  const threadTs = event.thread_ts || event.ts;
  const [thread, metrics] = await Promise.all([
    event.thread_ts ? threadMessages(cfg.token, me, event.thread_ts, deps) : Promise.resolve([]),
    gatherBenchmark(new Date(), deps).catch(() => null),
  ]);
  const answer = await askClaude(buildMentionPrompt({ question, thread: thread.slice(0, -1), metrics }), deps);
  const text = answer.ok ? answer.text
    : answer.reason === "monthly_request_cap_reached_or_ledger_unavailable"
      ? "I've used today's reply budget, so I'll pick this up tomorrow."
      : `I couldn't answer just now (${answer.reason}).`;
  const posted = await postToChannel(cfg.token, sanitizeForSlack(text), threadTs, deps);
  return { ok: posted.ok && answer.ok, replied: posted.ok, reason: posted.ok ? answer.reason : "slack_" + posted.error };
}

/**
 * The hourly peer review (owner decision 2026-12-24). Runs only 8:40 AM to
 * 8:40 PM Eastern. Asks Claude only when a thread has new activity from
 * someone else, and replies at most once per run, inside an existing thread,
 * only when Claude's answer clears the new-evidence bar. Never posts top level.
 * @returns {Promise<{ ok: boolean, replied: boolean, reason?: string, threadTs?: string }>}
 */
export async function runReviewLoop(deps = {}) {
  const now = deps.now || new Date();
  const cfg = deps.config || botConfig();
  if (!cfg.ok) return { ok: true, replied: false, reason: cfg.reason };
  if (!deps.force && !inReviewWindow(now)) return { ok: true, replied: false, reason: "outside_hours" };
  const me = await whoAmI(cfg.token, deps);
  if (!me.userId && !me.botId) return { ok: false, replied: false, reason: "slack_" + (me.error || "auth_failed") };

  // A week of thread roots, so a reply today under an older thread still counts as new.
  const history = await recentChannelMessages(cfg.token, me, deps, { days: 7, limit: 100 });
  if (!history.ok) return { ok: false, replied: false, reason: "slack_" + history.error };
  // One window for both filters: from the previous scheduled slot (5-minute overlap).
  const since = reviewSinceSec(now.getTime());
  const roots = reviewCandidates(history.raw, me, now.getTime(), since);
  // Aggregate counts only (no message content), so "nothing new" can be told
  // apart from a read error or a partial thread (Skynet's QA, Dec 24).
  const counts = { roots: roots.length, read_errors: 0, read_error_codes: {}, incomplete: 0, skipped: {} };
  const sleep = deps.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  let waited = false;
  if (!roots.length) return { ok: true, replied: false, reason: "no_new_roots", counts };

  const threads = [];
  for (const ts of roots) {
    if (threads.length >= REVIEW_MAX_THREADS) break;
    let t = await threadRaw(cfg.token, ts, deps);
    // Slack may limit thread reads for this app (conversations.replies can be
    // one request a minute). Wait once, as Slack's Retry-After asks, then read
    // again; never hammer, never spend Claude on an unread thread.
    if (!t.ok && t.error === "ratelimited" && !waited) {
      waited = true;
      await sleep(Math.min(Math.max(Number(t.retryAfter) || 60, 1), RATELIMIT_MAX_WAIT_S) * 1000);
      t = await threadRaw(cfg.token, ts, deps);
    }
    if (!t.ok) {
      counts.read_errors++;
      counts.read_error_codes[t.error] = (counts.read_error_codes[t.error] || 0) + 1;
      if (t.error === "ratelimited") break;
      continue;
    }
    // Fail closed: a thread Slack did not hand over in full may hide its newest
    // replies, so it is never reviewed on a partial read.
    if (t.incomplete) { counts.incomplete++; continue; }
    const need = threadNeedsReview(t.messages, me, now.getTime(), since);
    if (!need.ok) { counts.skipped[need.reason] = (counts.skipped[need.reason] || 0) + 1; continue; }
    threads.push({
      ts,
      messages: t.messages
        .filter((m) => m && !m.subtype && typeof m.text === "string" && m.text.trim())
        // Whole thread, root first; buildReviewPrompt (core.fitThread) keeps the
        // root, cuts long messages in the middle and marks anything left out.
        .map((m) => ({
          who: (me.botId && m.bot_id === me.botId) || (me.userId && m.user === me.userId) ? "Claude (you)" : authorOf(m),
          when: whenOf(m.ts),
          text: stripMention(m.text, me.userId),
        })),
    });
  }
  if (!threads.length) {
    // Every candidate failed to read: that is an error, not "no news".
    if (counts.read_error_codes.ratelimited) return { ok: false, replied: false, reason: "slack_ratelimited", counts };
    if (counts.read_errors && counts.read_errors === roots.length) return { ok: false, replied: false, reason: "slack_thread_read_failed", counts };
    return { ok: true, replied: false, reason: counts.incomplete ? "threads_incomplete" : "nothing_new", counts };
  }

  const metrics = await gatherBenchmark(now, deps).catch(() => null);
  const answer = await askClaude(buildReviewPrompt({ threads, metrics }), deps);
  // Fail closed: no answer (cap reached, no key, breaker open, refusal) means no post.
  counts.reviewed = threads.length;
  if (!answer.ok) return { ok: answer.reason === "monthly_request_cap_reached_or_ledger_unavailable", replied: false, reason: answer.reason, counts };
  const parsed = parseReviewAnswer(answer.text, threads.length);
  if (!parsed.reply) return { ok: true, replied: false, reason: parsed.reason, counts };

  const threadTs = threads[parsed.index].ts;
  const posted = await postToChannel(cfg.token, sanitizeForSlack(parsed.text), threadTs, deps);
  if (!posted.ok) return { ok: false, replied: false, reason: "slack_" + posted.error };
  return { ok: true, replied: true, threadTs };
}
