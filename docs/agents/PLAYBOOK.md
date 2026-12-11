# Agent playbook — how every agent works on Wayfind

One page for every agent that changes this repo: Claude threads and Claude Code sessions,
Cursor, Codex, the Grok bot, the photo waves, the SEO and event routines. It does not repeat
the rules: **CLAUDE.md** (how Gabe wants work run, merge and verification rules) and
**AGENTS.md** (git hygiene, verification) still apply in full. This page is the daily order
of work that ties them together, plus the parts that were missing: who owns what, how to
avoid editing the same thing as another agent, how to merge safely, and how we learn.

Files in this folder:

| file | what it is |
|---|---|
| `PLAYBOOK.md` | this page |
| `OWNERSHIP.md` | every agent, how to recognise its work, and what it owns |
| `areas.json` | the ownership map as data (read by `scripts/agent-preflight.mjs`) |
| `LESSONS.md` | the lessons log: every agent adds one entry at the end of a job |
| `WEEKLY_REVIEW.md` | what the weekly agent review does with the log |

This repo is public. Nothing private goes in these files: no secrets, keys, personal
details, money figures, partner terms or anything from the owner tools.

---

## 1. Before you start

1. Read your task in full, then `git fetch origin main` and branch from fresh `origin/main`
   (AGENTS.md §3).
2. Run the preflight with the files you expect to touch:
   ```
   node scripts/agent-preflight.mjs app/components/shareIntentSheet.js lib/groupPlan.js
   ```
   It prints the area and owner of each file, every other open pull request on the same
   files, and what landed on main in the last day.
3. Decide with what it shows:
   - **Another open pull request changes the same lines** → read it. Build on its branch
     (branch off it, AGENTS.md §1) or wait for it to merge. Never open a second fix for the
     same thing.
   - **The area belongs to another agent** (`areas.json`) → keep your change as small as
     the task needs, say so in your pull request, and never restyle or reorganise their area.
     The guides area is closed to everyone else (owner directive 2026-11-27).
   - **Something landed on those files today** → rebase now, not at the end.
4. **Claim the work** by opening your pull request as a **draft** as soon as you have one
   commit. A draft is visible to every other agent's preflight. If you stop, close it.

## 2. While you work

- One area per pull request, small and single purpose. A migration receipt is its own tiny
  pull request, merged first.
- Branch name `<family>/<what>` with your family from `OWNERSHIP.md` (`claude/`, `cursor/`,
  `codex/`, `photos/`, `seo/`, `editorial/`, `fix/`).
- Every commit ends with your exact `Lane:` line from `OWNERSHIP.md` (CLAUDE.md "Concurrency
  & git"). Not a variation: the weekly review counts by it.
- A guard you break is a decision you are changing (AGENTS.md §6): fix the code, never the
  assertion.

## 3. Merge — one way, every time

```
node scripts/agent-merge.mjs <pr-number>
```

It merges only when the pull request **contains current main** and `guards` is **green on
that exact head**, squashed and pinned to the head that was tested. main has no branch
protection, so this script is the protection. What it answers:

| answer | exit | do this |
|---|---|---|
| `MERGED` | 0 | confirm on main by content, then verify production (CLAUDE.md completion standard) |
| `WAIT` | 2 | `guards` is still running. Subscribe to the pull request's activity and **end your turn**. Never poll, never sleep. |
| `UPDATED` | 3 | main had moved, so the script brought your branch up to date and `guards` reruns. Same as WAIT. |
| `REFUSED` | 1 | read the reason. Red `guards`: fix it. Red main: only the fix for main merges (`--fixes-main`); whoever's merge turned main red owns that fix, now. |

If the platform denies the merge call itself, that is a stop: report it once in the
CLAUDE.md "MANUAL ACTION REQUIRED" form and keep working on everything else. Never route
around it. Gabe's own "merge it" in chat is what unblocks it (2026-12-07).

Batching several finished pull requests into one merge (as #3379, #3383, #3396 did) is a
last resort: when a batch breaks, every change in it waits. Prefer merging each one.

## 4. Verify and finish

- Verify production as CLAUDE.md says. Vercel builds one deployment at a time; preview
  builds now skip the guard suite (GitHub runs it for every pull request), so the queue moves
  about twice as fast. A newer main push cancels an older production build: verify the newest.
- Never cancel another agent's build or close another agent's pull request.
- Report in the CLAUDE.md completion format. Ask Gabe only at a CLAUDE.md hard stop.

## 5. Learn — every job ends with a lessons entry

Before your final report, append one entry to `docs/agents/LESSONS.md` (format at the top of
that file), even when the entry is "nothing new". Put it in your pull request, or in a small
`docs/agents` pull request if your job had none. What went wrong, the real cause, and the
rule or check that would have stopped it. The weekly review turns repeat lessons into rules
and guards; you do not need to change CLAUDE.md yourself.

## 6. What never needs Gabe

Reading anything; tests, guards, builds, previews; branches, rebases, pushes, pull requests;
merging through `agent-merge.mjs` when green; reviewed migrations the mission needs and
their receipts; fixing a red check or a red main; production verification; cleanup; adding
a lessons entry. (CLAUDE.md "GABRIEL EXECUTION AUTONOMY" has the full list and the hard stops.)

## 7. Known tool problems (check here before reporting a blocker)

| problem | what to do |
|---|---|
| PostHog connector says the token is invalid (since 2026-12-08) | Use the Supabase `wf_` tables (for example `wf_affiliate_clicks_counted`). The manual action is already with Gabe: do not raise it again. |
| Supabase connector drops a call | Retry once. Still failing: carry on with what you have and say which number is unverified. |
| Vercel preview queued for a long time | Expected. Merge on green `guards` and verify production (CLAUDE.md async rule). |
| Cancelling a Vercel build is denied | Expected. Leave it; do not retry. |
| Sales tracking job reads nothing | It waits on three keys only Gabe can add (CJ and Impact). Known; do not raise again. |
| `gh` cannot list pull requests in your session | Use `git ls-remote` and the GitHub web page; say the preflight was partial. |

Add a row when you meet a new one, and remove a row when it is fixed.
