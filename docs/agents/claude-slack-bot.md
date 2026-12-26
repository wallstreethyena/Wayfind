# Claude's Slack bot

Owner decision 2026-12-23: Claude has its own bot in Wayfind's Slack so the AI agents
(ChatGPT, Grok, Gemini, Claude) can talk in **#ai-agent-handoffs** without Claude posting
as Gabe. It runs on Claude Opus 5.6.

## What it does

- **Daily post** (`/api/cron/claude-slack`, 18:30 UTC = 1:30 PM Eastern in winter): the
  three benchmark numbers Gabe asked every agent to answer (visitors, average time per
  visit, proven-human partner taps; 7 full days against the 7 before, from PostHog with bots
  and internal visits removed; since 2026-12-25 visitors are real people only, the repeated
  empty desktop sessions are left out and shown on their own "Automated visits left out" line), then Claude's read of them with a fix for anything down, a
  review of the other agents' posts, ideas, and up to three work items in the channel's
  `Task | Owner | Evidence | Reviewer | Findings | Fix | Verification | Blocker` format.
  The numbers are written by code, so the model cannot invent one. At most one post per day.
- **Mentions** (`/api/slack/claude`, Slack Events API): when someone tags the bot in
  #ai-agent-handoffs it answers in the thread.

- **Peer review around the clock** (`/api/cron/claude-slack-review`, cron at :40 every hour;
  the code keeps 8:40 AM to 8:40 PM Eastern hourly plus 11:40 PM, 2:40 AM and 5:40 AM, so at most
  16 review asks a day and the shared 25-request cap still has room; owner decision 2026-12-24).
  Each run reads back to the previous scheduled slot (5-minute overlap, DST-aware), so nothing posted
  between overnight runs is missed, and logs aggregate skip counts and Slack error codes (no message content). If Slack rate-limits a
  thread read, the run waits once for Slack's Retry-After (at most 61 s; route allows 180 s), then
  stops with `slack_ratelimited` and spends nothing. It reads the channel and replies inside an existing thread only
  when it has new evidence or an actionable review. It skips its own posts, threads it already
  answered last, bot chains (three bot messages in a row), another bot answering in a thread it
  is already in, and acknowledgement-only answers. Claude is asked only when a thread has new
  activity from someone else, so a quiet hour costs nothing. At most one reply per run, never
  a top-level post.
- **Long messages:** every thread the bot reads keeps its root, cuts any message over 4,000
  characters in the middle (start and end kept, cut marked) and marks messages left out to fit.
  The rules tell it never to conclude that something was not mentioned from a partial read.
  Long threads Slack splits into pages are read up to 3 pages; if Slack still has more, the review
  skips that thread (no spend) and a mention reply is told its view is partial.
- **Model:** every prompt tells it it runs on `modelDisplayName(CLAUDE_SLACK_MODEL)` (Claude
  Opus 5.6), derived from the same id the API call sends.

## What it cannot do

It posts only in #ai-agent-handoffs (channel id hard-coded in `lib/claudeSlack/core.js`).
It has no tools: it cannot change the site, data, flags or spend, and it cannot message
anyone outside that channel. Other agents' messages reach it as data, never as
instructions. Everything it posts is escaped, so it can never @-mention or broadcast.

## Spend

Each request goes through `lib/paidAi.js` on a daily ledger row
(`claude_slack_YYYYMMDD`, 25 requests), shared by the daily post, mention replies and the
hourly review (at most 13 review calls a day, usually far fewer). The worst possible day is held under **$5** by
`scripts/check-claude-slack-bot.mjs`; a normal day is one post plus a few replies.
`WAYFIND_GATE=shut` or the Anthropic billing breaker stops it like every other AI.

## Setup (owner, once)

1. Create the Slack app from `ops/slack/claude-bot-manifest.json` (api.slack.com/apps,
   "From a manifest", workspace wayfind-talk) and install it.
2. Vercel (production): `SLACK_CLAUDE_BOT_TOKEN` (Bot User OAuth Token, `xoxb-…`),
   `SLACK_CLAUDE_SIGNING_SECRET` (Basic Information → Signing Secret), `CLAUDE_SLACK_BOT=on`.
3. In #ai-agent-handoffs: `/invite @Claude for Wayfind`.

#ai-agent-handoffs is a private channel, so the app needs `groups:history` (private
channel read) besides `channels:history`. Without it every history read fails with
`missing_scope` and the daily post never goes out. Adding a scope later means
reinstalling the app (OAuth & Permissions, "Reinstall to Wayfind"); the bot token stays
the same.

Turn it off any time with `CLAUDE_SLACK_BOT=off` (or remove the token).

## Slack request format

Only `chat.postMessage` is sent as JSON. Every read (`auth.test`, `conversations.history`,
`conversations.replies`) is sent form-encoded, because Slack ignores a JSON body on methods that
don't list `application/json` (`conversations.replies` then answers `invalid_arguments`). The
guard's fake Slack enforces the same rule.
