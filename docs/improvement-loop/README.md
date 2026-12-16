# Improvement loop

GoWayfind gets a little better every day. A routine outside this repo runs the commands below. The repo holds the contract, the backlog, the weights, the ledger, and a free read of the live site.

The score is user value only:

`score = impact × confidence / effort × category weight`

Affiliate commission never changes that score. It also never changes Wayfind Score, organic rank, or a factual recommendation. A broken partner link is a broken path for the visitor, not a revenue placement.

Weights start at 1. Learn is the only thing that moves them, and only after a measurement.

## 1. Observe

Read the live site, analytics, the guard suite, and Gabe's complaints. Turn each real problem into one backlog row.

The site read is free and read only:

```
node scripts/improvement-scan.mjs
```

It fetches `https://www.gowayfind.com/sitemap.xml`, then reads pages with two requests at a time and at least 250 ms between starts. It does not call a paid API, does not write to the database, and does not request `/api/` (those routes can record a click or spend a metered photo read).

It flags:

- cards whose server HTML shows initials or a photo placeholder (a monogram, `data-photo-fallback="unavailable"`, the fallback svg, or the words "Photo not available"), after style and script tags are removed
- images that return 404, 410, or 5xx, from a small sample
- sitemap URLs that return 404, 410, or 5xx
- pages that take longer than 4 seconds, unless so many do that the delay is the scanner's path
- events still listed on a current list whose end date is before today, US Eastern
- Viator links that do not use partner id `P00320881` (the previous partner id is retired)
- outbound links that return 404, 410, or 5xx, from a small sample
- visible body copy that says "best", "real time", "right now", or "No ads. No paid placements." A title, a meta description, or a URL that contains "best" is recorded too, with status `needs_gabe`, because changing it can change search traffic. Gabe decides those. The picker skips them.
- market pages that do not render the shared rail Florida uses (`wf-rail`, `wf-rail-heading`, and `data-rail`), the pattern Greenville is taking in pull request 3639

Today is US Eastern, from `lib/siteTime.js`, never a UTC date slice.

The scan writes `scan-latest.json` and merges new problems into `backlog.json`. The id is a hash of the rule and the page, so the same problem does not appear twice. An open row is refreshed. A shipped, measured, or dropped row is left as it was.

Exit 0 means the scan finished. Exit 2 means it stopped early (repeated HTTP 429). An unfinished scan is not a finished observe step. Exit 1 means the scan itself failed.

Analytics, a red guard, or a complaint from Gabe are added by hand as backlog rows with `source` set to `analytics`, `guards`, or `complaint`. Same fields as a scan row.

## 2. Pick

```
node scripts/improvement-pick.mjs
node scripts/improvement-pick.mjs --record
```

This scores every open row that is not blocked, sorts high score first, and prints at most 3 briefs a coding agent can paste. `--top 10` prints more, but `--record` still writes only the daily 3.

A blocked row (Greenville's rails, owned by pull request 3639) stays in the backlog and is not a pick. A `needs_gabe` row is not a pick either. The command lists those rows so Gabe can see them.

`--record` appends that day's picks to `ledger.md` once. Run it once, after the scan. A second run the same day does not append again.

The brief is one small fix. Ship that fix in its own pull request.

## 3. Ship

One small pull request per fix. Merge only when the required guards are green on that exact head:

```
node scripts/agent-merge.mjs <pr>
```

When the pull request merges, set that backlog row to `shipped`, put the pull request URL in `pr`, and set `shippedOn` to the US Eastern date. Do not put the measured result in the expected fields.

## 4. Measure

Three to seven days after `shippedOn`, compare what happened with the expected effect. Keep them apart. The expected effect stays what we hoped. The measured effect is a new ledger note.

`node scripts/improvement-pick.mjs` lists shipped rows that are due.

Write the note under a new heading. Do not edit the pick lines:

```
### Measured `id` on YYYY-MM-DD
Measured effect: <what the metric did>
Lesson: <what we will do differently>
Weight <category>: <old> -> <new>
```

## Learn

Use the measurement to move that category's weight in `weights.json`:

- the result met or beat the expected effect: add 0.1, but not above 2
- the result fell short: subtract 0.1, but not below 0.5

`nextWeight` in `scripts/lib/improvementLoop.mjs` is that rule. Append the lesson in the ledger in the same change as the weight. Do not retune a weight from a hunch, and do not retune it toward revenue.

## Backlog row

`docs/improvement-loop/backlog.json`

| field | meaning |
|---|---|
| id | stable id, so a rescan updates instead of duplicating |
| source | `scan`, `analytics`, `guards`, or `complaint` |
| page | URL or path, or an empty string |
| place | place or venue, or an empty string |
| problem | what is wrong |
| proposedFix | the change to ship |
| expectedMetric | what we will count |
| expectedEffect | what should be true after the fix |
| scoreInputs | `impact`, `confidence` (0 to 1), `effort` (greater than 0) |
| category | one of the weight keys |
| status | `open`, `shipped`, `measured`, `dropped`, or `needs_gabe` |
| pr | pull request URL, or null |

`page` or `place` must be set. Optional: `foundAt`, `lastSeen`, `shippedOn`, `measuredOn`, `measuredEffect`, `lesson`, `blockedBy`, `ruleKey`.

## Hard rules

These bind this pull request and every later pass of the loop.

- No spend. No new paid API and no new subscription.
- Affiliate commission never influences Wayfind Score, organic ranking, or a factual recommendation. Score fixes by user value.
- Visible copy: no dashes, never "best", never "real time" or "right now". Say "on merit" and "rankings are never for sale".
- No third party IP. No purple.
- No admin merges. No weakened or skipped guards. No force push to main.
- Never call a pending, cancelled, or skipped check green.
- Do not edit the draft photo wave pull requests, pull request 3585, or pull request 3639. Other agents own them.

## Files the guard locks

`node scripts/test-improvement-loop.mjs` checks the shape of `backlog.json`, `weights.json`, and `scan-latest.json`, the score math, the date and copy parsers, and the request refusals. It is in `scripts/guards.txt`. It does not touch the network. A bad edit to these files fails the build.
