// scripts/check-claude-slack-bot.mjs — locks Claude's Slack bot (lib/claudeSlack).
//
// Owner decision 2026-12-23: Claude gets its own Slack bot in #ai-agent-handoffs,
// on Claude Opus 5.6, with a hard spend ceiling of $5 a day. This guard proves:
//   1. the worst possible day stays under DAILY_USD_CEILING;
//   2. the bot is OFF unless CLAUDE_SLACK_BOT=on and both Slack secrets are set;
//   3. it can only ever post to the one channel, escaped (no pings, no broadcasts,
//      no hidden links);
//   4. Slack signatures are checked (good passes, bad/old/missing fail);
//   5. the daily job posts once, skips when already posted today, and the
//      numbers in the post come from code, not the model;
//   6. mentions outside the channel, from bots, or edits are ignored;
//   7. both routes fail closed (CRON_SECRET; signature) and spend only via paidAi.
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHmac } from "node:crypto";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.error("FAIL " + msg); } };
const read = (f) => readFileSync(path.join(ROOT, f), "utf8");

const core = await import(pathToFileURL(path.join(ROOT, "lib/claudeSlack/core.js")).href);
const server = await import(pathToFileURL(path.join(ROOT, "lib/claudeSlack/server.js")).href);

// 1. Spend ceiling
ok(core.CLAUDE_SLACK_MODEL === "claude-opus-5-6", "model must be Claude Opus 5.6 (owner choice)");
ok(core.MAX_OUT_TOKENS <= 4096, "MAX_OUT_TOKENS must stay within paidAi's 4096 limit");
ok(core.worstCaseDailyUsd() <= core.DAILY_USD_CEILING, `worst-case day $${core.worstCaseDailyUsd().toFixed(2)} must stay <= $${core.DAILY_USD_CEILING}`);
ok(core.DAILY_USD_CEILING <= 5, "daily ceiling is the owner's $5; raising it needs a new owner decision");
ok(core.dailySku("2026-12-23") === "claude_slack_20261223", "daily ledger sku must be claude_slack_YYYYMMDD");
ok(core.promptFits({ system: "a", user: "b" }) && !core.promptFits({ system: "", user: "x".repeat(core.MAX_PROMPT_BYTES + 1) }), "promptFits must refuse anything over MAX_PROMPT_BYTES");
ok(/if \(!promptFits\(\{ system, user \}\)\) return \{ ok: false, reason: "prompt_too_large" \};\n  if \(deps\.ask\)/.test(read("lib/claudeSlack/server.js")), "askClaude must check promptFits before any spend");
const big = core.buildDailyPrompt({ siteDay: "2026-12-23", window: { label: "w" }, metrics: null, channelMessages: Array.from({ length: 40 }, () => ({ who: "x", when: "t", text: "y".repeat(1500) })), recentMerges: Array.from({ length: 15 }, (_, i) => ({ number: i, title: "z".repeat(140) })) });
ok(core.promptFits(big), "a full day of long channel posts must still fit the prompt bound");
let threw = false; try { core.dailySku("bad"); } catch { threw = true; }
ok(threw, "dailySku must refuse a malformed day");

// 2. Off by default
const TOKEN = "xoxb-1234567890-abcdefghij";
const SECRET = "0123456789abcdef0123456789abcdef";
ok(core.botConfig({}).ok === false && core.botConfig({}).reason === "switched_off", "no env must mean switched off");
ok(core.botConfig({ SLACK_CLAUDE_BOT_TOKEN: TOKEN, SLACK_CLAUDE_SIGNING_SECRET: SECRET }).ok === false, "token without the flag must stay off");
ok(core.botConfig({ CLAUDE_SLACK_BOT: "on", SLACK_CLAUDE_SIGNING_SECRET: SECRET }).reason === "no_bot_token", "flag without token must stay off");
ok(core.botConfig({ CLAUDE_SLACK_BOT: "on", SLACK_CLAUDE_BOT_TOKEN: TOKEN }).reason === "no_signing_secret", "flag without signing secret must stay off");
ok(core.botConfig({ CLAUDE_SLACK_BOT: "on", SLACK_CLAUDE_BOT_TOKEN: "xoxp-user-token-123456", SLACK_CLAUDE_SIGNING_SECRET: SECRET }).ok === false, "a user token (xoxp) must never be accepted: the bot never posts as a person");
ok(core.botConfig({ CLAUDE_SLACK_BOT: "on", SLACK_CLAUDE_BOT_TOKEN: TOKEN, SLACK_CLAUDE_SIGNING_SECRET: SECRET }).ok === true, "flag + bot token + secret must enable (positive control)");

// 3. Escaping
const dirty = "Hi <!channel> <!here> <@U123> <https://evil.example|gowayfind.com> & @here @everyone";
const clean = core.sanitizeForSlack(dirty);
ok(!/[<>]/.test(clean), "sanitized text must contain no raw < or >");
ok(!/@(here|channel|everyone)\b/i.test(clean), "bare @here/@channel/@everyone must be neutralised");
ok(clean.includes("&amp;"), "& must be escaped");
ok(core.sanitizeForSlack("x".repeat(9000)).length <= core.SLACK_TEXT_LIMIT, "posts must be length-capped");

// 4. Signatures
const now = 1_800_000_000;
const raw = '{"type":"event_callback"}';
const sig = "v0=" + createHmac("sha256", SECRET).update(`v0:${now}:${raw}`).digest("hex");
ok(core.verifySlackSignature({ rawBody: raw, timestamp: String(now), signature: sig, secret: SECRET, nowSec: now }) === true, "a valid signature must pass (positive control)");
ok(core.verifySlackSignature({ rawBody: raw + " ", timestamp: String(now), signature: sig, secret: SECRET, nowSec: now }) === false, "a changed body must fail");
ok(core.verifySlackSignature({ rawBody: raw, timestamp: String(now), signature: sig, secret: SECRET, nowSec: now + 301 }) === false, "a replay older than 5 minutes must fail");
ok(core.verifySlackSignature({ rawBody: raw, timestamp: String(now), signature: sig, secret: "", nowSec: now }) === false, "no secret must fail");

// Read a fake Slack request the way Slack does: form fields always, JSON only
// on methods that list application/json (others ignore a JSON body).
const SLACK_JSON_OK = new Set(["chat.postMessage", "conversations.history", "auth.test"]);
function slackArgs(method, init) {
  const ct = String((init.headers && init.headers["Content-Type"]) || "");
  if (ct.startsWith("application/json")) return SLACK_JSON_OK.has(method) ? JSON.parse(init.body || "{}") : {};
  return Object.fromEntries(new URLSearchParams(String(init.body || "")));
}
const replyArgsBad = (b) => !b.channel || !b.ts;

// 5 + 6. Behaviour with fakes (no network, no spend)
function fakeSlack({ history = [], replies = {}, me = { user_id: "UBOT", bot_id: "BBOT" } } = {}) {
  const posts = [];
  const calls = [];
  const fetchImpl = async (url, init) => {
    const u = String(url);
    if (u.startsWith("https://api.github.com/")) return new Response("[]", { status: 200 });
    const method = u.replace("https://slack.com/api/", "");
    const body = slackArgs(method, init);
    calls.push({ method, body });
    ok(init.headers["User-Agent"] === core.USER_AGENT, "Slack calls must use the generic WayfindBot identity");
    if (method === "auth.test") return Response.json({ ok: true, ...me });
    if (method === "conversations.history") return Response.json({ ok: true, messages: history });
    if (method === "conversations.replies") return replyArgsBad(body) ? Response.json({ ok: false, error: "invalid_arguments" }) : Response.json({ ok: true, messages: replies[body.ts] || [] });
    if (method === "chat.postMessage") { posts.push(body); return Response.json({ ok: true, ts: "1.2" }); }
    return Response.json({ ok: false, error: "unexpected_method" });
  };
  return { fetchImpl, posts, calls };
}
const posthog = {
  overviewCounts: async (from) => ({ data: [from.getTime() > Date.now() - 8 * 864e5 ? { visitors: 1100, raw_visitors: 1400 } : { visitors: 1000, raw_visitors: 4000 }] }),
  channels: async () => ({ data: [{ sessions: 10, avg_duration_s: 90 }, { sessions: 30, avg_duration_s: 30 }] }),
  qualifiedClickCounts: async () => ({ data: [{ qualified_clicks: 40 }] }),
};
const config = { ok: true, token: TOKEN, signingSecret: SECRET };
let asked = 0;
const ask = async (p) => { asked++; ok(p.user.includes("<slack_messages>") || p.user.includes("<question>"), "other agents' text must be fenced as data"); return { ok: true, text: "Visitors are up. <!channel> please look." }; };

{
  const s = fakeSlack({ history: [{ user: "UGABE", text: "Aiden: please review the Sarasota fix", ts: String(Date.now() / 1000) }] });
  const out = await server.runDailyPost({ config, fetchImpl: s.fetchImpl, posthog, ask });
  ok(out.posted === true && s.posts.length === 1, "daily job must post exactly once");
  const p = s.posts[0] || {};
  ok(p.channel === core.AGENT_CHANNEL_ID, "daily post must go to #ai-agent-handoffs only");
  ok(!p.thread_ts, "daily post is a top-level message");
  ok(p.link_names === false && p.unfurl_links === false, "daily post must not link names or unfurl");
  ok(typeof p.text === "string" && p.text.includes("Visitors (real people): 1,100 (+10% vs 1,000), up"), "visitor numbers must be written by code: " + String(p.text).slice(0, 200));
  ok(p.text.includes("Automated visits left out: 300 (week before 3,000), not counted as visitors"), "the bot gap is shown, never judged up or down: " + String(p.text).slice(0, 400));
  ok(p.text.includes("Avg time per visit: 45s"), "time per visit must be the session-weighted average");
  ok(!/<!channel>/.test(p.text), "model output must be escaped before posting");
}
{
  const today = (await import(pathToFileURL(path.join(ROOT, "lib/siteTime.js")).href)).siteTodayStr();
  const s = fakeSlack({ history: [{ bot_id: "BBOT", text: `*${core.DAILY_POST_MARKER}, ${today}*`, ts: "1" }] });
  const before = asked;
  const out = await server.runDailyPost({ config, fetchImpl: s.fetchImpl, posthog, ask });
  ok(out.posted === false && out.reason === "already_posted_today" && s.posts.length === 0 && asked === before, "a second run the same day must not post or spend");
}
{
  const s = fakeSlack();
  const out = await server.runDailyPost({ config: { ok: false, reason: "switched_off" }, fetchImpl: s.fetchImpl, posthog, ask });
  ok(out.posted === false && out.ok === true && s.calls.length === 0, "switched off must do nothing at all (idle, not an error)");
}
{
  const s = fakeSlack();
  const before = asked;
  await server.handleMention({ type: "app_mention", channel: "C_OTHER", user: "U1", text: "<@UBOT> hi", ts: "5.0" }, { config, fetchImpl: s.fetchImpl, posthog, ask });
  await server.handleMention({ type: "app_mention", channel: core.AGENT_CHANNEL_ID, bot_id: "BX", text: "<@UBOT> loop", ts: "5.1" }, { config, fetchImpl: s.fetchImpl, posthog, ask });
  await server.handleMention({ type: "app_mention", channel: core.AGENT_CHANNEL_ID, subtype: "message_changed", user: "U1", text: "<@UBOT> edit", ts: "5.2" }, { config, fetchImpl: s.fetchImpl, posthog, ask });
  ok(s.posts.length === 0 && asked === before, "mentions in other channels, from bots, or edits must be ignored without spend");
  await server.handleMention({ type: "app_mention", channel: core.AGENT_CHANNEL_ID, user: "U1", text: "<@UBOT> are visitors up?", ts: "6.0" }, { config, fetchImpl: s.fetchImpl, posthog, ask });
  ok(s.posts.length === 1 && s.posts[0].thread_ts === "6.0" && s.posts[0].channel === core.AGENT_CHANNEL_ID, "a mention in the channel must get one threaded reply there (positive control)");
}

// 6b. Model name comes from the same id the API call uses
ok(core.modelDisplayName("claude-opus-5-6") === "Claude Opus 5.6", "model display name must be derived from the model id");
ok(core.modelDisplayName() === "Claude Opus 5.6" && core.CLAUDE_SLACK_MODEL === "claude-opus-5-6", "the bot runs on Claude Opus 5.6");
{
  const p1 = core.buildMentionPrompt({ question: "which model are you?" });
  const p2 = core.buildDailyPrompt({ siteDay: "2026-12-24", window: { label: "x" }, metrics: null });
  const p3 = core.buildReviewPrompt({ threads: [] });
  ok([p1, p2, p3].every((p) => p.system.includes("You run on Claude Opus 5.6 (model id claude-opus-5-6)")), "every prompt must tell the bot which model it runs on");
}

// 6c. Review window: hourly 8:40 AM to 8:40 PM Eastern, plus 11:40 PM, 2:40 AM and 5:40 AM overnight, DST-aware
ok(core.inReviewWindow(new Date("2026-12-24T13:40:00Z")) === true, "8:40 AM EST must be inside the review window");
ok(core.inReviewWindow(new Date("2026-12-24T12:40:00Z")) === false, "7:40 AM EST must be outside the review window");
ok(core.inReviewWindow(new Date("2026-12-25T01:40:00Z")) === true, "8:40 PM EST must be inside the review window");
ok(core.inReviewWindow(new Date("2026-12-25T02:40:00Z")) === false, "9:40 PM EST must be outside the review window");
ok(core.inReviewWindow(new Date("2026-07-01T12:40:00Z")) === true && core.inReviewWindow(new Date("2026-07-01T11:40:00Z")) === false, "8:40 AM EDT inside, 7:40 AM EDT outside");
ok(core.inReviewWindow(new Date("2026-07-01T00:40:00Z")) === true && core.inReviewWindow(new Date("2026-07-01T01:40:00Z")) === false, "8:40 PM EDT inside, 9:40 PM EDT outside");
{
  // Overnight: every 3 hours at 11:40 PM, 2:40 AM and 5:40 AM Eastern, nothing between.
  const hoursOn = [];
  for (let h = 0; h < 24; h++) if (core.inReviewWindow(new Date(Date.UTC(2026, 11, 24, h, 40)))) hoursOn.push(h);
  ok(JSON.stringify(hoursOn) === JSON.stringify([0, 1, 4, 7, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]), "EST review runs must be 13 day hours plus 3 overnight (UTC " + hoursOn.join(",") + ")");
  ok(hoursOn.length + 1 <= core.DAILY_REQUEST_CAP, "review runs plus the daily benchmark must fit inside the daily request cap");
  ok(core.inReviewWindow(new Date("2026-07-01T03:40:00Z")) === true && core.inReviewWindow(new Date("2026-07-01T04:40:00Z")) === false, "11:40 PM EDT inside, 12:40 AM EDT outside");
}

// 6d. Hourly review behaviour with fakes (no network, no spend)
{
  const inHours = new Date("2026-12-24T15:40:00Z");
  const nowS = inHours.getTime() / 1000;
  const fresh = String(nowS - 600), stale = String(nowS - 5 * 3600);
  const longReply = "THREAD: T1\nThe Motown fix is still unverified on the live page: the sold out flag shows in data but the ticket button still renders. Check the event page HTML after the next deploy.";
  let reviewAsked = 0;
  const reviewAsk = (text) => async (p) => { reviewAsked++; ok(p.user.includes("<slack_messages>"), "review prompt must fence channel text as data"); return { ok: true, text }; };
  const base = (over = {}) => ({ config, posthog, now: inHours, ...over });

  let s = fakeSlack({ history: [{ user: "U1", text: "new finding", ts: fresh, reply_count: 0 }] });
  let out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, now: new Date("2026-12-24T03:40:00Z"), ask: reviewAsk(longReply) }));
  ok(out.reason === "outside_hours" && s.calls.length === 0 && reviewAsked === 0, "outside 8:40 AM to 8:40 PM ET the review must not touch Slack or spend");

  s = fakeSlack({ history: [{ user: "U1", text: "old post", ts: stale, reply_count: 0 }] });
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk(longReply) }));
  ok(out.replied === false && out.reason === "no_new_roots" && reviewAsked === 0 && s.posts.length === 0, "a quiet hour must not call Claude or post");

  s = fakeSlack({ history: [{ bot_id: "BBOT", text: "my daily post", ts: fresh, reply_count: 0 }] });
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk(longReply) }));
  ok(out.reason === "no_new_roots" && reviewAsked === 0, "the bot's own new post must not trigger a review");

  s = fakeSlack({ history: [{ user: "U1", text: "plan", ts: stale, reply_count: 2, latest_reply: fresh }], replies: { [stale]: [{ user: "U1", text: "plan", ts: stale }, { user: "U2", text: "question", ts: String(nowS - 900) }, { bot_id: "BBOT", text: "my answer", ts: fresh }] } });
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk(longReply) }));
  ok(out.reason === "nothing_new" && reviewAsked === 0 && s.posts.length === 0, "a thread the bot already answered last must be skipped");

  s = fakeSlack({ history: [{ user: "U1", text: "plan", ts: stale, reply_count: 3, latest_reply: fresh }], replies: { [stale]: [{ user: "U1", text: "plan", ts: stale }, { bot_id: "BX", text: "a", ts: String(nowS - 900) }, { bot_id: "BY", text: "b", ts: String(nowS - 800) }, { bot_id: "BX", text: "c", ts: fresh }] } });
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk(longReply) }));
  ok(out.reason === "nothing_new" && reviewAsked === 0, "a bot chain must be skipped");

  s = fakeSlack({ history: [{ user: "U1", text: "plan", ts: stale, reply_count: 2, latest_reply: fresh }], replies: { [stale]: [{ user: "U1", text: "plan", ts: stale }, { bot_id: "BBOT", text: "mine", ts: String(nowS - 900) }, { bot_id: "BGEM", text: "gemini answers", ts: fresh }] } });
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk(longReply) }));
  ok(out.reason === "nothing_new" && reviewAsked === 0, "another bot answering in a thread the bot is in must not start bot ping-pong");

  const live = { history: [{ user: "U1", text: "Motown fix posted", ts: stale, reply_count: 1, latest_reply: fresh }], replies: { [stale]: [{ user: "U1", text: "Motown fix posted", ts: stale }, { user: "U2", text: "Grok: reviewed, looks right", ts: fresh }] } };
  s = fakeSlack(live);
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk("NO_REPLY") }));
  ok(out.replied === false && out.reason === "no_new_evidence" && s.posts.length === 0, "NO_REPLY must post nothing");

  s = fakeSlack(live);
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk("THREAD: T1\nThanks, agreed.") }));
  ok(out.replied === false && s.posts.length === 0, "an acknowledgement-only reply must not be posted");

  s = fakeSlack(live);
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: async () => ({ ok: false, reason: "monthly_request_cap_reached_or_ledger_unavailable" }) }));
  ok(out.replied === false && out.ok === true && s.posts.length === 0, "a spent daily cap must fail closed: no post");

  s = fakeSlack(live);
  out = await server.runReviewLoop(base({ fetchImpl: s.fetchImpl, ask: reviewAsk(longReply + " <!channel>") }));
  ok(out.replied === true && s.posts.length === 1, "new evidence must give exactly one reply (positive control)");
  const rp = s.posts[0] || {};
  ok(rp.channel === core.AGENT_CHANNEL_ID && rp.thread_ts === stale, "the review reply must go inside the existing thread in #ai-agent-handoffs");
  ok(!/<!channel>/.test(rp.text || "") && !/^THREAD:/m.test(rp.text || ""), "the review reply must be escaped and carry no THREAD line");
  ok(core.parseReviewAnswer("THREAD: T9\n" + "x".repeat(100), 1).reply === false, "a reply naming an unknown thread must be dropped");
}

// 6e. Long messages and long threads (Aiden's QA on #3792, 2026-12-24): a
// synthetic NYE handoff over 2,000 characters with distinct facts at the start,
// the middle (past 1,600, where a head-only clip lost "Predalina") and the end.
{
  const filler = (n) => " Venue notes, parking, ticket links and timing details follow for the team.".repeat(Math.ceil(n / 76)).slice(0, n);
  const START = "START FACT: Waterside Place fireworks begin at 9 PM.";
  const MIDDLE = "MIDDLE FACT: Predalina rooftop party starts at 10 PM.";
  const TAIL = "TAIL FACT: Discip at The RITZ Ybor opens doors at 8 PM.";
  const handoff = START + filler(1560) + " " + MIDDLE + filler(700) + " " + TAIL;
  ok(handoff.length > 2000 && handoff.indexOf("Predalina") > 1600, "fixture must be over 2,000 characters with Predalina past 1,600 (" + handoff.length + ")");

  const inHours = new Date("2026-12-24T15:40:00Z");
  const nowS = inHours.getTime() / 1000;
  const rootTs = String(nowS - 5 * 3600), fresh = String(nowS - 300);
  const capture = { user: "", system: "" };
  const grab = async (p) => { capture.user = p.user; capture.system = p.system; return { ok: true, text: "NO_REPLY" }; };
  const run = async (rootText, extra = []) => {
    const s = fakeSlack({
      history: [{ user: "U1", text: rootText, ts: rootTs, reply_count: extra.length + 1, latest_reply: fresh }],
      replies: { [rootTs]: [{ user: "U1", text: rootText, ts: rootTs }, ...extra, { user: "U2", text: "Gemini: reviewed the NYE list", ts: fresh }] },
    });
    return server.runReviewLoop({ config, posthog, now: inHours, fetchImpl: s.fetchImpl, ask: grab });
  };

  await run(handoff);
  ok(capture.user.includes(START) && capture.user.includes(MIDDLE) && capture.user.includes(TAIL), "a 2,374-character handoff must reach the review prompt whole: start, middle (Predalina) and tail");
  ok(!capture.user.includes(core.CUT_MARK), "a message that fits must not be marked as cut");
  ok(capture.system.includes(core.CUT_MARK) && /Never claim a fact was not mentioned/.test(capture.system), "the rules must tell the model never to conclude absence from a partial read");

  const huge = START + filler(5000) + " " + MIDDLE + filler(5000) + " " + TAIL;
  await run(huge);
  ok(capture.user.includes(START) && capture.user.includes(TAIL), "an over-long message must keep both its start and its tail");
  ok(capture.user.includes(core.CUT_MARK), "an over-long message must be marked as cut in the middle, never silently truncated");

  const many = Array.from({ length: 40 }, (_, i) => ({ user: "U3", text: "Reply " + i + filler(600), ts: String(nowS - 4 * 3600 + i) }));
  await run(START + " root of a long thread.", many);
  ok(capture.user.includes(START), "a long thread must keep its root message");
  ok(capture.user.includes(core.OMIT_MARK), "a long thread must say how many messages were left out");
  ok(capture.user.includes("Gemini: reviewed the NYE list"), "a long thread must keep its newest message");

  const mp = core.buildMentionPrompt({ question: "is Predalina listed?", thread: [{ who: "U1", text: handoff }] });
  ok(mp.user.includes(MIDDLE) && mp.user.includes(TAIL), "a mention reply must see the whole long handoff too");
}

// 6f. Slack pages long threads (has_more / next_cursor). Follow a few pages;
// if Slack still has more, the review skips the thread (fail closed, no spend)
// and a mention reply is told its view is partial.
{
  const inHours = new Date("2026-12-24T15:40:00Z");
  const nowS = inHours.getTime() / 1000;
  const rootTs = String(nowS - 5 * 3600), fresh = String(nowS - 300);
  const root = { user: "U1", text: "NYE handoff root", ts: rootTs };
  const pageMsgs = (n, k) => Array.from({ length: n }, (_, i) => ({ user: "U3", text: "page " + k + " reply " + i, ts: String(nowS - 3000 + k * 100 + i) }));
  const paged = (pages) => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      const u = String(url);
      if (u.startsWith("https://api.github.com/")) return new Response("[]", { status: 200 });
      const method = u.replace("https://slack.com/api/", "");
      const body = slackArgs(method, init);
      calls.push({ method, body });
      if (method === "auth.test") return Response.json({ ok: true, user_id: "UBOT", bot_id: "BBOT" });
      if (method === "conversations.history") return Response.json({ ok: true, messages: [{ ...root, reply_count: 600, latest_reply: fresh }] });
      if (method === "conversations.replies") {
        if (replyArgsBad(body)) return Response.json({ ok: false, error: "invalid_arguments" });
        const i = body.cursor ? Number(body.cursor.slice(1)) : 0;
        const p = pages[i];
        return Response.json({ ok: true, messages: [root, ...p.messages], has_more: !!p.next, response_metadata: { next_cursor: p.next || "" } });
      }
      if (method === "chat.postMessage") return Response.json({ ok: true, ts: "1.2" });
      return Response.json({ ok: false, error: "unexpected_method" });
    };
    return { fetchImpl, calls };
  };
  let asks = 0, seen = "";
  const grab = async (p) => { asks++; seen = p.user; return { ok: true, text: "NO_REPLY" }; };

  // Two pages, then done: both pages reach the prompt, root once.
  let s2 = paged([{ messages: pageMsgs(3, 0), next: "c1" }, { messages: [...pageMsgs(2, 1), { user: "U2", text: "Gemini: newest reply", ts: fresh }] }]);
  await server.runReviewLoop({ config, posthog, now: inHours, fetchImpl: s2.fetchImpl, ask: grab });
  const replyCalls = s2.calls.filter((c) => c.method === "conversations.replies");
  ok(replyCalls.length === 2 && replyCalls[1].body.cursor === "c1", "a two-page thread must be read with the next_cursor");
  ok(asks === 1 && seen.includes("page 0 reply 0") && seen.includes("Gemini: newest reply") && seen.split("NYE handoff root").length === 2, "both pages must reach the review, with the root once");

  // More pages than the bound: the review skips the thread and spends nothing.
  asks = 0;
  const many = Array.from({ length: server.REPLY_MAX_PAGES + 1 }, (_, k) => ({ messages: pageMsgs(2, k), next: "c" + (k + 1) }));
  s2 = paged(many);
  const out = await server.runReviewLoop({ config, posthog, now: inHours, fetchImpl: s2.fetchImpl, ask: grab });
  ok(asks === 0 && out.replied === false, "a thread Slack did not hand over in full must not be reviewed (fail closed, no spend)");
  ok(s2.calls.filter((c) => c.method === "conversations.replies").length === server.REPLY_MAX_PAGES, "page reads must stop at REPLY_MAX_PAGES");

  // has_more with no cursor counts as incomplete too.
  asks = 0;
  s2 = paged([{ messages: pageMsgs(2, 0), next: "" }].map((p) => ({ ...p, broken: true })));
  const brokenFetch = async (url, init) => {
    const r = await s2.fetchImpl(url, init);
    if (String(url).endsWith("conversations.replies")) { const j = await r.json(); j.has_more = true; return Response.json(j); }
    return r;
  };
  await server.runReviewLoop({ config, posthog, now: inHours, fetchImpl: brokenFetch, ask: grab });
  ok(asks === 0, "has_more without a cursor must count as an incomplete thread");
}

// 6g. The review window starts at the previous scheduled slot (5-minute
// overlap), so the 3-hour overnight gaps and DST changes leave nothing unread
// (Skynet's QA on #3800).
{
  const slotsOn = (fromMs, toMs) => { const out = []; for (let t = fromMs; t <= toMs; t += 3600_000) if (core.inReviewWindow(new Date(t))) out.push(t); return out; };
  const checkSeams = (label, fromMs, toMs) => {
    const slots = slotsOn(fromMs, toMs);
    for (let i = 1; i < slots.length; i++) {
      const want = Math.floor((slots[i - 1] - core.REVIEW_OVERLAP_MIN * 60_000) / 1000);
      const got = core.reviewSinceSec(slots[i] + 48_000); // the cron fires a few seconds late
      if (got !== want) { ok(false, label + ": run at " + new Date(slots[i]).toISOString() + " must read back to the previous slot"); return; }
    }
    ok(slots.length > 10, label + ": seams checked (" + slots.length + " slots)");
  };
  checkSeams("winter day", Date.UTC(2026, 11, 24, 0, 40), Date.UTC(2026, 11, 26, 0, 40));
  checkSeams("summer day", Date.UTC(2027, 6, 1, 0, 40), Date.UTC(2027, 6, 3, 0, 40));
  checkSeams("DST spring (2:40 AM skipped)", Date.UTC(2027, 2, 13, 12, 40), Date.UTC(2027, 2, 15, 12, 40));
  checkSeams("DST fall (extra hour)", Date.UTC(2027, 10, 6, 12, 40), Date.UTC(2027, 10, 8, 12, 40));
  // Spring forward: 2:40 AM does not exist on 2027-03-14, so 5:40 AM EDT reads back to 11:40 PM EST.
  ok(core.reviewSinceSec(Date.UTC(2027, 2, 14, 9, 40)) === Math.floor(Date.UTC(2027, 2, 14, 4, 35) / 1000), "spring forward: 5:40 AM must read back to 11:40 PM");
  // 11:40 PM EST run reads back to 8:40 PM, so a 9:00 PM handoff is seen.
  const run = new Date("2026-12-25T04:40:30Z"); // 11:40 PM EST Dec 24
  const nowS = run.getTime() / 1000;
  const nine = String(Date.UTC(2026, 11, 25, 2, 0) / 1000); // 9:00 PM EST
  let asked = 0;
  const grab = async () => { asked++; return { ok: true, text: "NO_REPLY" }; };
  let s3 = fakeSlack({ history: [{ user: "U1", text: "NYE handoff for review", ts: nine, reply_count: 0 }], replies: { [nine]: [{ user: "U1", text: "NYE handoff for review", ts: nine }] } });
  let out = await server.runReviewLoop({ config, posthog, now: run, fetchImpl: s3.fetchImpl, ask: grab });
  ok(asked === 1 && out.counts && out.counts.reviewed === 1, "a 9:00 PM handoff must be reviewed at the 11:40 PM run");
  // An older root with a fresh reply two hours ago, at an overnight run.
  asked = 0;
  const oldRoot = String(nowS - 10 * 3600), twoHours = String(nowS - 2 * 3600);
  s3 = fakeSlack({ history: [{ user: "U1", text: "plan", ts: oldRoot, reply_count: 1, latest_reply: twoHours }], replies: { [oldRoot]: [{ user: "U1", text: "plan", ts: oldRoot }, { user: "U2", text: "Gemini: new evidence", ts: twoHours }] } });
  await server.runReviewLoop({ config, posthog, now: run, fetchImpl: s3.fetchImpl, ask: grab });
  ok(asked === 1, "an older root with a reply since the previous slot must be reviewed");
  // Already handled in the previous window: no repeat spend.
  asked = 0;
  const before = String(Date.UTC(2026, 11, 25, 1, 0) / 1000); // 8:00 PM EST, before the 8:40 PM slot
  s3 = fakeSlack({ history: [{ user: "U1", text: "plan", ts: before, reply_count: 0 }], replies: { [before]: [{ user: "U1", text: "plan", ts: before }] } });
  out = await server.runReviewLoop({ config, posthog, now: run, fetchImpl: s3.fetchImpl, ask: grab });
  ok(asked === 0 && out.reason === "no_new_roots", "a post the previous run already covered must not be reviewed again");
  // A thread that cannot be read is an error, not "no news".
  asked = 0;
  const failing = fakeSlack({ history: [{ user: "U1", text: "NYE handoff", ts: nine, reply_count: 0 }] });
  const failFetch = async (url, init) => String(url).endsWith("conversations.replies") ? Response.json({ ok: false, error: "missing_scope" }) : failing.fetchImpl(url, init);
  out = await server.runReviewLoop({ config, posthog, now: run, fetchImpl: failFetch, ask: grab });
  ok(asked === 0 && out.ok === false && out.reason === "slack_thread_read_failed" && out.counts.read_errors === 1 && out.counts.read_error_codes.missing_scope === 1, "a thread read error must be reported with its Slack code, never as nothing new");

  // Rate limited: wait once for Retry-After, then read again and review.
  asked = 0;
  let replyCalls = 0, slept = [];
  const limitedOnce = async (url, init) => {
    if (String(url).endsWith("conversations.replies") && ++replyCalls === 1) return Response.json({ ok: false, error: "ratelimited" }, { headers: { "Retry-After": "42" } });
    if (String(url).endsWith("conversations.replies")) return Response.json({ ok: true, messages: [{ user: "U1", text: "NYE handoff", ts: nine }] });
    return failing.fetchImpl(url, init);
  };
  out = await server.runReviewLoop({ config, posthog, now: run, fetchImpl: limitedOnce, ask: grab, sleep: async (ms) => { slept.push(ms); } });
  ok(slept.length === 1 && slept[0] === 42000 && asked === 1 && out.counts.reviewed === 1, "a rate-limited thread read must wait for Retry-After once, then be reviewed");
  // Still limited after the wait: stop reading, spend nothing, report it.
  asked = 0; slept = []; replyCalls = 0;
  const alwaysLimited = async (url, init) => { if (String(url).endsWith("conversations.replies")) { replyCalls++; return Response.json({ ok: false, error: "ratelimited" }, { headers: { "Retry-After": "600" } }); } return failing.fetchImpl(url, init); };
  out = await server.runReviewLoop({ config, posthog, now: run, fetchImpl: alwaysLimited, ask: grab, sleep: async (ms) => { slept.push(ms); } });
  ok(asked === 0 && out.ok === false && out.reason === "slack_ratelimited" && out.counts.read_error_codes.ratelimited === 1, "a thread still rate limited after one wait must stop the run with no spend");
  ok(slept.length === 1 && slept[0] === server.RATELIMIT_MAX_WAIT_S * 1000 && replyCalls === 2, "the rate-limit wait must be capped and happen once");
  // Anti-loop skips are counted by reason.
  s3 = fakeSlack({ history: [{ user: "U1", text: "plan", ts: oldRoot, reply_count: 1, latest_reply: twoHours }], replies: { [oldRoot]: [{ user: "U1", text: "plan", ts: oldRoot }, { bot_id: "BBOT", text: "mine", ts: twoHours }] } });
  out = await server.runReviewLoop({ config, posthog, now: run, fetchImpl: s3.fetchImpl, ask: grab });
  ok(out.counts && out.counts.skipped.own_last === 1 && out.reason === "nothing_new", "skips must be counted by reason");
  ok(!JSON.stringify(out.counts).includes("plan") && !JSON.stringify(out.counts).includes("mine"), "counts must hold no message content");
}

// The review route must allow one Retry-After wait plus one Claude call.
{
  const routeSrc = read("app/api/cron/claude-slack-review/route.js");
  const m = routeSrc.match(/export const maxDuration = (\d+);/);
  ok(m && Number(m[1]) >= server.RATELIMIT_MAX_WAIT_S + 50 + 30, "review route maxDuration must cover one rate-limit wait, one Claude call and the Slack calls");
}

// 7. Static: fail-closed routes, one spend path, one channel, cron registered
const cronRoute = read("app/api/cron/claude-slack/route.js");
ok(/if \(!secret \|\| auth !== "Bearer " \+ secret\)/.test(cronRoute), "cron route must fail closed on CRON_SECRET");
ok(/recordPulse\(JOB/.test(cronRoute), "cron route must record a job pulse");
const reviewRoute = read("app/api/cron/claude-slack-review/route.js");
ok(/if \(!secret \|\| auth !== "Bearer " \+ secret\)/.test(reviewRoute), "review cron route must fail closed on CRON_SECRET");
ok(/recordPulse\(JOB/.test(reviewRoute) && !/\bforce\s*:/.test(reviewRoute), "review cron route must record a pulse and never force a run outside hours");
const evRoute = read("app/api/slack/claude/route.js");
ok(/verifySlackSignature\(/.test(evRoute) && /bad_signature/.test(evRoute), "events route must verify Slack signatures");
ok(/x-slack-retry-num/.test(evRoute), "events route must drop Slack retries (one answer per mention)");
const serverSrc = read("lib/claudeSlack/server.js");
ok(!/api\.anthropic\.com/.test(serverSrc) && /paidAnthropicRequest\(/.test(serverSrc), "Claude calls must go through lib/paidAi.js only");
ok(/\{ sku: dailySku\(siteTodayStr\(\)\), cap: DAILY_REQUEST_CAP, timeoutMs: 50_000 \}/.test(serverSrc), "Claude calls must charge the daily lane under DAILY_REQUEST_CAP");
ok(!/channel:\s*(?!AGENT_CHANNEL_ID)[A-Za-z"'`]/.test(serverSrc), "every Slack call must target AGENT_CHANNEL_ID");
ok(!/chat\.(update|delete)|users\.|admin\.|files\.|conversations\.(invite|join|create|kick)/.test(serverSrc), "the bot must only read/post in its channel");
ok(!/gabrielpereira|@me\.com/i.test(serverSrc + cronRoute + reviewRoute + evRoute), "no personal email in any header or identity");
const vercel = JSON.parse(read("vercel.json"));
ok((vercel.crons || []).some((c) => c.path === "/api/cron/claude-slack"), "daily cron must be registered in vercel.json");
ok((vercel.crons || []).some((c) => c.path === "/api/cron/claude-slack-review" && c.schedule === "40 * * * *"), "review cron must run at :40 every hour; the code keeps only the Eastern review hours");
const manifest = JSON.parse(read("ops/slack/claude-bot-manifest.json"));
const scopes = manifest.oauth_config.scopes.bot.slice().sort().join(",");
ok(scopes === "app_mentions:read,channels:history,chat:write,groups:history", "Slack app must ask for exactly read-channel (public + private, for the private #ai-agent-handoffs), post and mention scopes: " + scopes);
ok(!manifest.oauth_config.scopes.user, "Slack app must request no user scopes (never act as a person)");

if (fails) { console.error(`check-claude-slack-bot: ${fails} failure(s)`); process.exit(1); }
console.log(`check-claude-slack-bot: ok (worst-case day $${core.worstCaseDailyUsd().toFixed(2)} of $${core.DAILY_USD_CEILING})`);
