# Who works on Wayfind, and what each one owns

Updated 2026-12-09 from the last two weeks of merged pull requests (283) and the open ones.
The file-level map is `areas.json`; `scripts/agent-preflight.mjs` reads it for you.

## The agents

| family | how to recognise its work | branch | exact `Lane:` line | usual work |
|---|---|---|---|---|
| Claude threads and Claude Code | Claude Duet task threads, Claude Code sessions | `claude/…` | `Lane: claude.exe (Wayfind lane)` | live bug sweep, Santa, share menu and Group Vote, booking, Bell Estates, owner tools, receipts |
| Cursor | Cursor cloud agents | `cursor/…` | `Lane: cursor (Wayfind lane)` | flagged experiments (default off), place card work, guide speed |
| Photo waves | Cursor runs that add place photos | `photos/…` | `Lane: cursor (Wayfind lane)` | photo batches only, no code |
| Codex | OpenAI Codex | `codex/…` | `Lane: codex (Wayfind lane)` | layout and search tasks |
| Event editorial agent | commits as WAYFIND LLC, no Lane line yet | `fix/…`, `editorial/…` | `Lane: editorial (Wayfind lane)` (from now on) | event facts, dates, ticket links, duplicate listings |
| SEO routine | scheduled search audits | `seo/…` | `Lane: claude.exe (Wayfind lane)` | titles, canonical links, site map |
| Grok bot | the Florida Trends pulse | `cursor/…` | `Lane: grok bot executor (Wayfind lane)` | trend data |
| Guides agent | the agent Gabe set on posts and guides | wayfind-blog repo, guide files here | its own | guides and blog: everyone else stays out (2026-11-27) |

In the last two weeks the `Lane:` line came in more than 20 spellings and the event
editorial agent wrote none, so the history could not say who changed what. Use the exact
line above.

Not repo agents, but part of the team: the main Claude chat (Gabe talks to it; it starts the
threads above), the social media channel's threads (Reels, carousels, ads), the morning
brief and check-ins, and the site's own AIs on the private AI team board (Command Center).
They do not push code; when they need a code change they start a thread that follows this
playbook.

## Areas

| area | owner | where |
|---|---|---|
| Guides and blog | guides agent | `app/guides`, `data/guides`, `Guide*` components |
| Place photos | photo waves | `public/place-photos`, `supabase/photo-batches` |
| Event listings and facts | event editorial agent, shared with the bug sweep | event pages, ticket deals, Christmas research data |
| Holiday ticket pages | shared, bug sweep leads; the holiday page standard rules | Christmas and New Year's pages and their `lib/` files |
| Group Vote and share menu | Claude threads and Cursor: one open pull request at a time | `app/group-plans`, `lib/groupPlan*`, `shareIntentSheet.js` |
| Santa chat | Claude threads | `lib/santa*`, `Santa*` components |
| Booking a table | Claude threads; Cursor for flagged tests | `services/booking-agent`, `lib/booking*` |
| Bell Estates portal | its Claude thread | `app/bell-estates`, `lib/bellEstates.js` |
| Search pages and site map | SEO routine | `app/sitemap.js` |
| Owner tools | Claude threads | `app/command-center`, `lib/aiBoard` |
| Merge, checks and builds | agent coordination; anyone may fix, nobody may weaken | guard runner, workflows, `vercel.json`, `package.json` |
| Agent rules | agent coordination, weekly review | `docs/agents`, `CLAUDE.md`, `AGENTS.md` |
| Migrations and receipts | the feature's owner; receipts tiny and first | `supabase/migrations`, receipt files |

Anything not listed is shared code: small, focused changes, preflight first.

## Claiming and releasing

- **Claim** = an open draft pull request on your branch. Preflight shows it to everyone.
- **Release** = merge it, or close it with one line saying why and where the work went.
- A draft untouched for 7 days is stale. The weekly review lists it; its owner either
  finishes it or closes it. Nobody else closes it.
- To change an area's owner, edit `areas.json` and this page in the same pull request and
  say why (an owner instruction, or the weekly review).
