# Weekly agent review

Once a week a Claude session reviews how the agents worked and makes the system better. It
is how the playbook learns: lessons that repeat become rules, and rules that can be checked
become guards. The routine's prompt lives below so any session can run it the same way.

## What it does

1. **Read** `docs/agents/LESSONS.md` (entries since the last review), the last 7 days of
   merged and closed pull requests, every failed `guards` run on main and every production
   Vercel build that ended in ERROR, and the open pull requests.
2. **Group** what went wrong by real cause, not by symptom.
3. **For a cause seen twice or more:** write the smallest lasting fix, best first:
   a guard or a script change that makes the mistake impossible; else a line in
   `PLAYBOOK.md`, `OWNERSHIP.md` or `areas.json`; else a line in CLAUDE.md, only when it is
   a rule for every Claude session. Mark each lesson `PROMOTED → <where>`.
4. **Tidy:** list drafts untouched for 7 days with their owner (never close another
   agent's draft); remove rows from PLAYBOOK §7 "Known tool problems" that are fixed; fix
   `areas.json` rows whose files moved.
5. **Ship** it as one pull request on `claude/agent-review-<date>`, merged with
   `scripts/agent-merge.mjs`, and add its own lessons entry.
6. **Report** in the CLAUDE.md completion format, at most 8 lines: what repeated, what
   changed, numbers (merges, red main runs, failed production builds, preview queue), and
   `Gabriel action: NONE` unless a CLAUDE.md hard stop truly needs him.

It never weakens a guard, never closes another agent's work, never changes repository or
Vercel settings, spends nothing and writes nothing private into this public repo.

## The routine's prompt

```
Weekly Wayfind agent review. Repository wallstreethyena/wayfind. Work as the Claude lane
(branch claude/agent-review-<YYYY-MM-DD>, Lane: claude.exe (Wayfind lane)).

Read docs/agents/WEEKLY_REVIEW.md and follow it exactly, with docs/agents/PLAYBOOK.md and
CLAUDE.md. Window: the last 7 days.

1. Read docs/agents/LESSONS.md entries in the window; merged and closed pull requests in the
   window; failed "guards" runs on main; production Vercel builds (project wayfind) that
   ended ERROR; open pull requests and drafts with no push for 7 days.
2. Group failures by root cause. For each cause seen at least twice, ship the smallest
   lasting fix: a guard or script first, then PLAYBOOK.md / OWNERSHIP.md / areas.json, then
   CLAUDE.md only for a rule every Claude session needs. Red-prove any new guard. Mark the
   lessons PROMOTED with where they went.
3. Tidy: list stale drafts and their owners (do not close them), drop fixed rows from
   PLAYBOOK §7, fix areas.json rows whose files moved (scripts/test-agent-merge.mjs must
   stay green).
4. One pull request; merge it only with node scripts/agent-merge.mjs; verify on main by
   content. Append this run's own entry to LESSONS.md.
5. Report in at most 8 lines: DONE / what repeated / what changed / numbers (merges, red
   main runs, failed production builds, longest preview queue) / remaining risk /
   Gabriel action: NONE unless a CLAUDE.md hard stop needs him.

Never weaken or delete a guard, close another agent's pull request, change GitHub or
Vercel settings, spend money, or put private data (keys, personal details, money figures,
owner tool content) in the repo. If nothing repeated this week, say so in one line, add the
lessons entry, and stop.
```
