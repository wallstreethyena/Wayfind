# CLAUDE.md — Wayfind working rules

Rules for any Claude session in this repo. Two Claude sessions (this one + "Cowork-Claude")
and the owner (Gabriel) commit concurrently — non-collision beats speed.

**These are the rules only.** The incident behind each one (dates, PR numbers, measurements,
reproductions) is in **`docs/claude-lessons.md`** — read the matching section there before
changing, relaxing or arguing with a rule, and whenever a script comment cites "CLAUDE.md".
Revenue-audit detail: `docs/POSTMORTEM_2026-08-25_REVENUE_PATH.md`.

**Working alongside other agents (2026-12-09):** follow `docs/agents/PLAYBOOK.md`. Before
editing, run `node scripts/agent-preflight.mjs <files>` (who owns the area, who else has an
open pull request on the same files). Merge only with `node scripts/agent-merge.mjs <pr>`
(it requires current main and `guards` green on that exact head; main has no branch
protection). End every job with an entry in `docs/agents/LESSONS.md`.

---

## GABRIEL EXECUTION AUTONOMY (owner operating mode, 2026-11-12, extended 2026-11-13)

The loop for every mission: investigate, fix the root cause, search for siblings, protect,
test, ship, verify, clean up, short report. Keep all the rigor. Drop the narration, the
babysitting and the repeated approvals. The standard is quiet competence.

### Missions, not screwdriver turns

Once Gabriel approves a mission, that approval covers every normal, safe, reversible,
deterministic and reasonably necessary engineering step needed to finish it. That includes:
repository inspection; tests; database reads; transaction tests that roll back; reversible
test data; reviewed additive migrations and approved cleanup migrations, plus their receipts;
guard runs, builds and previews; rebases, conflict resolution that keeps approved behavior,
branch updates and pushes; opening and updating PRs; merging when already authorized and
required checks are green; preview and production smoke tests; telemetry and read-only
production inspection; cache and stale-data cleanup; regression and bug fixes found inside
the approved scope; safe retries; routine cron/job verification; documentation the change
needs; removing temporary infrastructure; and applying an already-reviewed migration the
mission requires. If the mission covers it, do it: never ask "should I continue?", "should I
run the tests / merge / verify production?", or ask him to type "go" or paste an approval again.

**Approval follows meaning, not the commit hash.** Gabriel approves a scope, behavior and risk
envelope. Rebasing, main advancing, a new merge SHA, mechanical conflict resolution that keeps
behavior, generated guard metadata, migration receipts, formatting and CI metadata carry the
approval forward. Fresh approval only for a material change: new product behavior, expanded
scope, more production mutation, destructive behavior, more spend, a new vendor or
integration, auth/privacy/security changes, a weakened safety control, new sensitive data
use, or materially different risk. Never weaken owner protection to avoid an approval, and
keep an auditable trail. There is no owner comment gate: no file needs an
`/owner-approve` comment, and agents never ask Gabriel for one (owner decision 2026-11-18).

**Hardware-key / YubiKey approval is rejected (owner decision, 2026-11-18).** Never propose, build, or add hardware-key, YubiKey, commit-signature or comment requirements for owner approval; the owner approval gate itself was removed the same day.

**A tool confirmation dialog is not a new decision.** If the platform lets the agent confirm
using the approval already given, proceed. Before asking Gabriel to do anything, check in
order: can I do it; does the mission already cover it; does approval persistence cover it; is
there a safe alternative. Only when all four fail and the platform literally requires his
account, ask for that one action, in this form, then keep working on everything else:

> MANUAL ACTION REQUIRED
> Action: <exact click or step> · Link: <direct link, if any>
> Reason: <one sentence: why only Gabriel can do it> · Previously approved scope changed: YES / NO

Never send vague asks ("two clicks are waiting on you") or re-explain the mission.
Never bypass, imitate or work around a denied action or a platform safety gate: a refusal is
surfaced as the exact manual action needed, never routed around.

**Hard stops.** Ask Gabriel for a NEW decision only when the next action would:
1. spend money or materially increase recurring cost;
2. permanently delete valuable production data outside an approved cleanup;
3. weaken auth, privacy, security, legal, compliance or safety controls;
4. need credentials, MFA, CAPTCHA or a login only Gabriel can provide;
5. materially change user-facing behavior beyond the approved mission;
6. choose between genuinely different product directions where his preference can't be inferred;
7. materially expand the mission;
8. create significant irreversible risk;
9. send external communication he has not authorized;
10. technically require his own identity or account (ask for only that action, as above).
Everything else is execution. This section never relaxes any other rule in this file
(full prebuild green before merge).

**Blocked does not mean stop.** Name the blocker and decide whether it really blocks the
mission. Continue every independent part, try safe lawful alternatives, leave the blocked step
ready, and ask only for the minimum action genuinely required. One provider saying no or one
confirmation prompt never halts a whole project.

### Talking to Gabriel

**No implementation diary.** Do not narrate ("now reading…", "main moved again", "checks are
running", "trying another window", "say go and I'll…"). Speak during a mission only for a
material discovery, a material change to the mission, a genuine Gabriel-only action, a real
incident, or completion. Do not repeat an unresolved condition unless its severity changed.
Plain English, calm and decisive; no timestamps unless timing matters.

**Classify before notifying.** EXPECTED (known result of undeployed, disabled, expired, queued
or intentionally pending work: an undeployed route 404s, a preview is queued, CI is waiting, a
PR is open, a cron ran healthy, no new Instagram posts, an intended exclusion fired, a
migration is intentionally pending, a known blocker is unchanged): say nothing. INFORMATIONAL:
final report only. ACTIONABLE: the manual action request above. INCIDENT (unexpected
production failure in availability, revenue, security, privacy, data integrity or major
product behavior): notify now. An error code alone is not an incident; context sets severity.

**Completion report.** Default shape, readable in 30 seconds:
```
DONE
What changed: <1–3 short bullets>
Verification: <key evidence>
Production: LIVE + VERIFIED | NOT YET VERIFIED: <reason>
Remaining risk: NONE | <one meaningful risk>
Gabriel action: NONE | <exact unavoidable action>
```
Go deeper only for high-risk incidents, migrations, revenue failures or security work.
Concise never means hiding failed tests, an incomplete deploy, an unresolved regression,
material uncertainty, a security or privacy concern, destructive risk or a real blocker.

### Async infrastructure and temporary automation

Vercel and CI queues, GitHub checks and provider processing are not babysat. When something is
queued, record its ID, continue independent work, and check it when the mission reaches
verification; no repeated polling, no "still queued" messages, and no timers or check-in jobs
unless monitoring is itself the mission. If it is still unavailable then, use the strongest
safe alternative verification and never call preview-dependent behavior passed until it was
seen. A queued preview alone does not freeze a release: when required CI is green, guards
pass, the diff is understood and in scope, and rollback is available, decide whether to ship
with production verification right after deploy; if yes, ship and verify at once; if no, leave
it ready and report one real blocker.

**Temporary automation must die.** Watchers, polling scripts, keep-awake processes, temporary
crons and debugging automation each need an explicit cleanup condition and are removed when
the mission ends or the durable fix exists. Gabriel's Mac is not production infrastructure.
If repeated rebases or watchers are needed because of how the repo is set up, fix that class
of problem (merge queue, approval carry-forward) instead of babysitting it. GitHub's merge queue
is not offered to personal-account repos, so `.github/workflows/merge-train.yml` is ours: to get a
PR merged, turn on auto-merge and let the train bring it up to date and test it; never run your
own update or rebase loop.

### Rigor that matches the risk

**TESTED, DEPLOYED, VERIFIED are different words.** TESTED: tests passed. DEPLOYED: the target
version is live. VERIFIED: the required behavior was observed in the right environment. "The
database looks correct" is not "the feature works"; "CI green" is not "production works";
"deploy READY" is not "the user flow is verified". Verify in this order of preference:
deterministic test, integration/browser test, preview, isolated canary, production observation
without behavior change, and only when genuinely necessary and authorized a temporary
production behavior change. Never disable a live safeguard just to prove its off switch works.

**Fix systems, not symptoms.** Trace symptom, failing invariant, root cause, enabling
condition, missing protection; search for the same failure class elsewhere; add regression
protection that is wired into CI/build/deploy and red-proved where practical. Match rigor to
risk: revenue, auth, privacy, destructive data and core infrastructure get heavy protection; a
copy change does not. Choose the smallest robust solution, not the smallest hack and not the
biggest project. Sort discoveries: REQUIRED and REGRESSION are fixed now; a small, safe,
directly related fix is made if sensible; a future opportunity gets one line and you move on.

**Brand assets.** Before making any Wayfind-branded visual, check the canonical vault
(`public/brand/wayfind/` and its `manifest.json`, shipped in PR #2547). Never redraw, recolor or
regenerate the Wayfind logo when an approved asset exists, and never leave the only copy of a
supplied asset in chat, /tmp, a worktree or an output folder.

**Completion standard.** A mission is done when its acceptance criteria are met or a genuine
hard stop remains: code → tests → guards → build → migration → PR → merge → deploy →
production verification, as far as authorization and tooling allow.

BAD: "The migration is additive, reviewed, idempotent and required. Say 'go' and I'll apply it."
GOOD: "The reviewed migration is required for the approved mission. Applying it now."

Locked by `scripts/check-claude-md-owner-sections.mjs` (this section and every top-level
safety section must stay present).

---

## Booking integrity (no frozen lanes — these files are normal code)

- **Never weaken `geoConfirms()`** in `lib/bookingResolver.js` — it stops wrong-place
  redirects (Dalí → Barcelona, Ringling → Houston).
- **Never weaken the beach exclusion** in `isTicketyPlace()` (`lib/affiliates.js`):
  beach-typed / `natural_feature` / `category === "beach"` is NEVER bookable.
- `scripts/test-booking-integrity.mjs` must stay green — it locks both.
- `isTicketyPlace` / `viatorApiProductUrl` already exist — fold into them, never re-add.

## Revenue-path rules (2026-08-25 audit)

1. **Env-gated branches need a static guard or a CI run with the flag ON.** Keep
   `scripts/check-response-imports.mjs` green; give every new env-flag branch the same.
2. **Deterministic provider failures (billing/quota) never retry.** `lib/providerHealth.js`
   classifies + breaks the circuit; `billing:`/`quota:` pulse notes page after ONE dead run.
   Keep the Anthropic account on auto-reload — the breaker limits blast radius, it can't add credits.
3. **Every fallback rung keeps attribution; "degraded" ≠ "failed".** Redirect events carry
   `resolver_path`; `provider_redirect_failed` means unattributable, nothing else.
4. **Commercial links go through our `/api/*/go` routes**, never a client-built
   `NEXT_PUBLIC_*` template href (`Aff.uberEatsGoUrl` / `experienceGoUrl` are the pattern).
   Fixing a bake-time-env bug → grep for its siblings.
5. **New public content ships WITH sitemap + schema; new tables ship WITH RLS.** Read the
   Supabase advisor output on a schedule.

## Owner Approval Persistence

Gabriel approves a defined scope, behavior and risk envelope, not merely a transient commit hash.

- Routine rebases, synchronization with main, mechanical conflict resolution, generated
  metadata, migration receipts, guard-registry updates and other non-material changes must
  not cause repeated owner approval requests. The agent verifies that the approved
  semantics are unchanged and carries the approval forward wherever the platform permits.
- **Never ask Gabriel to repeat an approval solely because main advanced or a branch SHA changed.**
- Fresh approval is required only for a material change to behavior, scope, risk, spend,
  privacy, security or production data mutation.
- If a platform physically requires Gabriel's account to perform an action, request ONLY
  that action.
- The owner comment gate was removed (owner decision 2026-11-18). Never build, propose or ask for
  a replacement approval ritual (comments, signatures, hardware keys).

## Wayfind Brand Assets

**Before creating any Wayfind-branded visual, inspect the Wayfind Brand Asset Vault
(`public/brand/wayfind/`) and `public/brand/wayfind/manifest.json`.** Guide: `docs/brand-assets.md`.

- Official Wayfind logos, marks and brand assets supplied by Gabriel are stored in and
  reused from that library.
- Before generating, recreating or searching for a Wayfind logo, check the library and
  manifest first. Never redraw, approximate, substitute, recolor or regenerate the Wayfind
  logo when an approved canonical asset exists; use the actual asset.
- Temporary worktrees, /tmp, chat attachments and generated-output folders are not
  canonical storage.
- When Gabriel supplies a new official brand asset, preserve the original, add it to the
  library, update the manifest, and make it available for future Wayfind work.
- Do not create duplicate copies throughout the repository when the canonical asset can be
  referenced directly. `scripts/check-brand-vault.mjs` enforces the core masters.

## Concurrency & git

> **🔒 The shared clone is infrastructure, not a workspace (owner directive, 2026-09-29).**
> `/Users/gabrielpereira/Projects/wayfind` is shared infrastructure only — it hosts every
> lane's worktrees. **Never use it as an active development workspace. Never commit, stash,
> reset, clean, apply patches, or create PRs from that shared clone.** Every new development
> lane must start from a **fresh `origin/main` in its own isolated worktree**
> (`git worktree add -b <lane> <path-outside-the-clone> origin/main`). Editing directly in
> the shared tree risks sweeping another lane's uncommitted work into your commit — the
> merge-#346 contamination failure.

- **Never assume your base is current.** `git fetch origin main` and diff immediately before
  every commit; branch every fix off fresh `origin/main`. `git fetch --prune --all` before
  trusting `git branch -r`.
- **Work in an isolated worktree**, never a shared one. `git status` must show only your
  files before you commit. Leave other lanes' branches/worktrees alone.
- **One lane owns one remote branch.** To build on another lane's branch, branch off it.
- **Force-push only as a pinned compare-and-swap** — a bare `--force-with-lease` after a
  fetch silently deletes other lanes' commits. Use `scripts/safe-force-push.sh <branch>`
  (refuses `main`; needs `--accept-loss <sha>` to discard anything). Owner's rule: no force
  push to a shared PR branch unless you fetched that exact branch immediately before and the
  push is conditional on the exact SHA observed. Keep `rescue/<branch>-<sha8>` until settled.
- **Per-lane identity, per worktree** (a bare `git config` in a worktree relabels the owner):
  ```
  git config --local extensions.worktreeConfig true   # once per clone
  git config --worktree user.name "<lane name>"       # every new worktree
  ```
  Verify the owner clone's `user.name` is unchanged. This lane is `claude.exe (Wayfind lane)`.
- **Every commit ends with a `Lane:` trailer** directly above `Co-Authored-By` (which stays
  last), e.g. `Lane: claude.exe (Wayfind lane)` then `Co-Authored-By: …`.
  Squash-merge rewrites authors; only the body survives. Query with
  `git log origin/main --grep='Lane: '` — `%(trailers:key=Lane)` returns EMPTY on `main`.
  A custom squash `--body` drops the trailer; carry it by hand if you override.
- **Authorship is answered by git (`--grep='Lane: '` / `%an`), never from memory.**

## How to ship a fix

1. Branch per fix off fresh `origin/main`; many small single-purpose PRs; sequence PRs that
   touch the same anchor (rebuild the 2nd on the merged 1st).
2. Assertion-guarded splice + a lock test wired into `npm run prebuild`.
3. Full `npm run prebuild` green before commit. Anything red → report-only, do not merge.
4. Squash-merge + delete branch. No file is owner-only and no owner comment is needed
   (owner decision 2026-11-18): every change, including CLAUDE.md, AGENTS.md and `.github/**`,
   ships as a normal PR with green guards, then squash-merge.
5. After merge: confirm the merged union is prebuild-green and the Vercel deploy is green.

`gh`/merge traps:
- `--delete-branch` from a detached HEAD (or a branch held by a worktree): **the merge
  succeeded**, only cleanup was skipped. Merge from a real branch that is not the PR's own.
- `mergeable=CONFLICTING` / "not mergeable" right after a push is often lag — poll until it
  leaves `UNKNOWN`, confirm with a real rebase.
- **Never trust an exit code or a SHA check in this squash-merge repo — verify by content**
  (`git show origin/main:<file>` + grep; diff branch vs main; grep the subject on main).
  `git branch --merged` / `--contains` are correct about ancestry and useless about shipping.
- **Pipes swallow exit codes.** `guard | tail && merge` merges on red. Use
  `set -o pipefail` / `${PIPESTATUS[0]}`, or `cmd; echo "rc=$?"`. No merge without a green
  verified on the actual exit code.
- **A red guard is not a red repo.** Reproduce on a clean tree (`rm -rf .next && npx next
  build`) before reporting a broken `main`.

## Production database changes — a repo file first, then the canonical apply

- **No schema or data change reaches production without a committed
  `supabase/migrations/<ts>_<name>.sql` on a PR.** The Supabase connector
  (`apply_migration`, a writing `execute_sql`) and the Management API migrations
  endpoint are an apply PATH, not a review: use them only to apply a merged file's
  exact bytes, then commit the receipt (`scripts/migration-apply-log.jsonl`) or the
  pending declaration (`scripts/migration-pending-apply.json`).
- Scheduled and automation sessions follow the same rule. A production-only ledger
  row turns the canary's `check-migration-reconciliation` red and can only be
  accepted afterwards as a reviewed hash pin in `scripts/migration-historical-exceptions.json`
  (2026-10-29/30: 14 rows, #2122; 2026-11-03 19:33Z: 3 `event_truth_integrity_*` rows, #2165).

## Writing guards & assertions — the check must answer the question you asked

- **Assert the syntactic role, not the substring:** declaration →
  `/(?:const|export const)\s+NAME\s*=/`; prop → inside the destructuring; rendered component
  → `/<Name[\s/>]/`; N occurrences → count them and assert N; an absence → prove the probe
  finds a known positive first (AGENTS.md §4d).
- **Stronger: assert on the CALL, not the string.** Prefer `import()` + invoke + assert the
  return over `readFileSync` + regex. Off-box (partner URL, webhook, RPC) → assert on the
  response **body**, never the status code (soft-404s return 200). If you can't execute it,
  say so in the assertion message.
- **Assert the invariant, not the file path.** Check the union of plausible locations or the
  export; count things that must exist exactly once. When a guard goes red because code
  moved, follow the code — never delete the assertion.
- **Strip comments (and string contents) before position/presence checks** — raw-source
  greps fail on their own explanatory comments.
- **Red-prove by breaking the protected thing, not the assertion** — and prove the mutation
  applied: use python (assert the target exists, print what changed), not `sed` (BSD sed
  ignores GNU `0,/re/` and reports success). Never accept a red-prove you didn't watch go red.
- **A guard that fires on correct code is worse than none.** Run it against the whole tree;
  model scope fully (default+named imports, destructured locals/params; code only). Carry a
  positive and negative control; state the false-positive surface in the success line
  (e.g. "331 files scanned against 612 lib export names").

## Verification

- **Cached data → warm-cache test + cache-key bump.** If a fix changes what goes INTO a cache,
  bump `CACHE_EPOCH` in `app/home.js` (locked by `scripts/check-cache-epoch.mjs`). Verify on a
  clean profile AND with the pre-fix cache seeded, plus a known-good control under the new key.
- **Mobile = a real 390×844 viewport.** `resize_window` can silently no-op; render the page
  into a 390px iframe and read `innerWidth` back:
  ```js
  document.body.style.cssText = "margin:0;background:#222";
  document.body.innerHTML = '<iframe src="' + url + '" style="width:390px;height:844px;border:0;display:block;margin:0 auto"></iframe>';
  ```
  Check sticky / absolute / overlaid elements first. A 1512px screenshot is not mobile evidence.
- **Reachability is transitive.** Trace to a user-visible trigger (nav button, URL param,
  card tap); for gating state enumerate every write (`grep -n "setFoo("`) and what renders
  each call site; confirm with a click. A surface with no door is OK only while something
  tracks it (`docs/KIMI_QUEUE.md`).
- **Verify on a surface that actually mounts what you changed.**

## Extraction PRs (moving a function between modules) — run BOTH

| guard | catches |
|---|---|
| `test-detail-render-smoke` — renders the component via `scripts/lib/jsxLoad.mjs` across variants × data shapes | anything that throws on an exercised path |
| `check-lib-call-imports` — static, every source file vs every `lib/` export | an unbound call no test renders |

`check:jsx` and `next build` do NOT catch unbound identifiers. Cheap artifact check: grep
`.next/static/chunks` for the helper's literal name — **production chunks only** (exclude
`_app-pages-browser_*`, `app-pages-internals*`, `*_ssr_*` dev artifacts) and assert at least
one production chunk was swept.

## Code gotchas — do NOT re-break

- **Dates/"today"** → `lib/siteTime.siteTodayStr()` (US Eastern, DST-aware). Never
  `new Date().toISOString().slice(0,10)`.
- **`placeAllowed` (`lib/placeFilter.js`)**: service/category vetoes run before the positive
  allow and are identity-protected (truthy `primaryCategory`). Fix leaks by adding to
  `CAT_EXCLUDE`, never by loosening the identity guard or reordering.
- **Cross-device sync** (`app/home.js` sign-in effect): reconcile via
  `lib/syncReconcile.reconcileIds` against per-collection base snapshots (`wf_fav_base`,
  `wf_liked_base`, `wf_disliked_base`, `wf_shared_base`). Never push all local rows up.
- **Wayfind Score**: stored 0–100, shown `/10` via `toDisplayScore`; null stays null
  ("Score pending"), never 0. `scoreLabel` routes through `toDisplayScore`.
- **Order In location**: `wf_center` → URL params → geolocation → default; `nearestMetro`
  uses haversine miles (~75mi).
- **Extra ticket sellers (owner rule 2026-11-18, global)**: when a card already has a main
  buy button, any other seller (Ticketmaster, StubHub, …) is one small "Also on <seller>" link
  INSIDE that yellow button box, never its own big chip or pill. Locked in
  `scripts/test-christmas-ticketmaster.mjs`; any new card surface follows the same pattern.
- **Holiday page standard (owner rule 2026-12-04, global)**: `/christmas-in-florida` is the
  layout for every "<holiday> in Florida" ticket page (New Year's Eve, Halloween, Valentine's,
  every future one). A holiday page changes its theme only (background, colors, its own art and
  animation) and reuses the Christmas page's shared pieces: header, opening with Tickets /
  Filters, top picks row, photo on top listing card. Never resize, move or rearrange them, and
  never give phones a smaller card. Since 2026-12-24 (owner: "we will simply change the theme and
  recommendation but appearance and function it should leverage" the Christmas page) every holiday
  page and every area page under one also has the Christmas menu, Filters, Map, AI chat and Group
  Vote. Build one with `app/components/HolidayPage.js`: pass a theme (`lib/holidayThemes.js`), the
  words and the picks, nothing else. Rules and page list: `lib/holidayPageStandard.js`; locked by
  `scripts/check-holiday-page-standard.mjs` and `scripts/test-holiday-page.mjs`. The home page is
  not a holiday page.
- **Stay nearby on every event page (owner rule 2026-12-04, global)**: every event page
  (`/events/[city]/[slug]`, `/florida-events/[slug]` and any future event template) passes
  `stay={{ surface, start, end, content }}` to `<EventWhere>`, which draws the "Hotels near
  <venue>" box (`app/components/StayNearbyBox.js`): an area link through `/api/hotels/go?mode=area`
  to Stay22 Allez roam with the event point and night prefilled (`lib/stayNearby.js`). No place
  known means no box, never a broken one. Campaign values use `_` only (Stay22 splits on `-`).
  Since 2026-12-16 (owner: "let's add our VRBOs") the box also offers Vrbo whole homes when a
  verified market covers the venue (`lib/vrboMarkets.nearestVrboMarket`, 30 miles), each event page
  repeats both under its ticket button (`app/components/StayNearbyStrip.js`), Florida
  `/things-to-do/[city]` pages carry "Where to stay in <city>", and the statewide holiday pages carry
  trip-base picks: Christmas through `app/components/StayCityPicks.js` (`lib/stayCities.js`), New Year's
  through its own booking box (`app/components/NewYearsBookNight.js`, Dec 31 hotels plus Vrbo homes).
  Since 2026-12-22 (owner: "Can we do that in more places?") Florida place pages for attractions,
  beaches and parks carry "Where to stay near <place>" (`lib/placeStay.js`; never on a hotel, food,
  nightlife, closed or out-of-state place), every `/christmas-in-florida/<topic>` page carries trip-base
  picks (region pages use their own towns, `lib/stayCities.christmasTopicStayBases`), and guide stay
  sections add Vrbo homes beside hotels (`lib/guideStays.js`).
  Since 2026-12-22 (owner: "i want the place card on Wayfind with deep links ... globally") a hotel
  button never leaves Wayfind first: `stayNearbyLink().href` opens `/hotels-nearby`, our own hotel
  cards for that point and night, and each card's Check rates opens THAT hotel's page
  (`lib/hotelBookingLinksData.js`, by Google place id). The partner area search is `partnerHref`,
  offered last on that page, and goes to Booking.com, never Stay22 roam (it can pick Expedia's human
  check). Add a hotel only with proof it is the same property, then run
  `node scripts/gen-hotel-link-keys.mjs`. Locked by `scripts/test-hotel-exact-links.mjs`.
  Locked by `scripts/test-stay-nearby-box.mjs`.
- **Event page standards (owner rule 2026-12-04, global)**: every event page, current and future
  (`/florida-events/[slug]` and `/events/[city]/[slug]`), carries (1) a FAQ of the questions people
  actually search (time, where to watch, free or price, parking, best night, kids, worth it),
  answered only from verified data: researched items in `wf_event_faqs` (one row per event slug,
  each item with its official source URL), then the event row's own fields; an unknown answer is
  left out, never guessed (`lib/eventFaq.js`, `app/components/EventFaq.js`, FAQPage markup built
  from the same visible list); and (2) a Save to calendar button (Apple .ics, Google, Outlook) from
  the verified date, time and place, linking back to the event page, hidden when the date is
  unknown (`lib/eventCalendar.js`, `app/components/SaveToCalendar.js`, `/api/events/calendar`).
  New events get both automatically; the event coverage routines add researched FAQ rows for new
  events. Locked by `scripts/test-event-page-standards.mjs`.
- **Event pages give first, ask last (owner standard 2026-12-23, global)**: "we're asking them to do
  things too soon ... adding as much value as you can possibly provide." Every event template reads:
  the event (photos, tickets, facts, why go), planning tips, more to do near here with tickets, the
  map with places and stays, the FAQ, then `<EventNextSteps>`, the only place for an ask (Group Vote,
  Get alerts, weekly email, log a visit, the closing share). Never put a signup above it. Nearby
  shelves are full, not three cards: `fillOutingSlots(..., { topUp: true })` fills the map shelf up
  to 12 from what is nearby, and a partner shelf under `EVENT_SHELF_MIN` shows the wider list.
  Order: `lib/eventPageFlow.js`. Locked by `scripts/test-event-page-flow.mjs`.
- **Event detail page standard (owner 2026-12-24, global)**: "this details page feels crowded ...
  it is valuable." One block per purpose: the hotel cards render INSIDE the stay box (one heading,
  one `id="event-stays"`), never as a second block beside it. One way home per event header (no
  logo next to "Back to Wayfind", no second back pill). Photo, name, dates and the ticket button own
  the first phone screen. Rules: `docs/event-detail-page-standard.md`. Locked by
  `scripts/test-event-detail-standard.mjs`.
- **Still happening near you (owner rule 2026-12-16, global)**: a page people find for an event
  that has ended, been cancelled or postponed (event truth system), or sold out (confirmed by the
  authoritative source only; missing partner inventory is never "sold out") is never a dead end.
  It keeps its URL live and indexable (no 404, no redirect away unless a newer edition exists),
  says plainly that the event ended with its dates, and leads, above the fold, with live options
  near it (same area first, next two weeks): real stored photos (no blank photo box), each
  option's own dates, and its own ticket button, approved partner first through our `/go` route,
  else the official page, else its Wayfind event page. Options, never orders: distance then name,
  never commission; never a sold out or called off option. One builder for every template:
  `endedEventStillOn` / `loadEndedEventStillOn` in `lib/eventNearbyPicks.js` (ISR safe reads),
  drawn by `app/components/EventNearbyPicks.js` in `EndedEvent.js`; the sold out live page uses
  the same heading. Locked by `scripts/test-ended-event-still-on.mjs`.
- **This weekend row and more to book (owner 2026-12-18, global)**: every document page (not "/",
  `/p/<id>`, embeds, API or email routes) draws the slim, non-sticky `app/components/SiteQuickNav.js`
  row above `<main>`: "This weekend" first (opens `/this-weekend`, the same selling page a fresh
  visitor gets at "/", canonical "/"), then each holiday ticket page until its day has passed
  (`lib/siteQuickNav.js`). Add a new season there, never a second menu. A live event page whose
  partner shelf is thin shows "More to do near here, with tickets" from the same builder as Still
  happening near you, with its own surface `event_more_nearby`. Measure taps by `element_click` on
  `data-wf-quick-nav` and by that surface. Locked by `scripts/test-site-quick-nav.mjs`.
- **Best-paying partner wins a duplicate (owner rule 2026-12-18, global)**: "As long as it's not
  repetitive or duplicate. If it is duplicate, the decision should be which one pays me more."
  When the same event, show, tour or ticket is sold by more than one partner, Wayfind lists it
  ONCE and its button goes to the partner with the highest known commission rate. Every surface
  that can offer more than one seller for the same thing picks through
  `lib/partnerChoice.js` (`choosePartner` / `orderByPayout`), never its own order. Rates come
  from the partners' own terms: `wf_partner_rates`, read from the network by
  `/api/cron/partner-feeds` (`lib/partnerFeeds.js`), plus owner-recorded terms in the
  `PARTNER_RATES_MANUAL` server env. Partner terms never go in this public repo. An unknown
  rate is never guessed: that partner keeps its place in the old order. Server pages pass
  `rates: await loadPartnerRates()` (`lib/partnerRatesServer.js`). Locked by
  `scripts/test-partner-choice.mjs`.
- **Get alerts on every event page (owner standard 2026-12-04)**: every event page template
  renders `app/components/EventAlertSignup.js` (zero JS form, off until `EVENT_ALERTS_ENABLED=1`).
  An alert email only goes out for a verified change read from the page's own data (on sale,
  dates announced or moved, start time moved, sold out, cancelled, postponed); never prices,
  never "almost sold out", never on a failed read, and Ticketmaster "offsale" is never "sold
  out". Rules in `lib/eventAlerts.js`; locked by `scripts/test-event-alerts.mjs`.
- **No stand in photo on any card (owner rule 2026-10-08, restated 2026-12-24 after #3803, global)**:
  a place or event card shows a real, rights cleared photo of that exact place or event, or the
  designed tile (`lib/eventPlaceholder.js`, the holiday card tile). Never a stock "Illustrative
  photo", a picture chosen by kind of outing, a city "Area photo" standing in for an event, or a
  photo of another place. "No blank photo box" is met by the tile, never by a stand in. Locked by
  `scripts/check-no-stand-in-photos.mjs`. Guide pages keep their own disclosed policy.
- **Nothing but a short credit on a photo (owner rule 2026-12-22, global)**: no rank or list number
  is drawn on a picture; a card listed beside a numbered map keeps its pin number in the heading
  (`mapNumbered`). A photo credit is one short line at the bottom of the picture, author and licence
  only, through `lib/shortPhotoCredit.js` ("DanTD · CC BY-SA 4.0"), never a paragraph under it.
  Locked by `scripts/check-house-card.mjs` and `scripts/check-photo-credit-under-headline.mjs`.
- **No commission line on cards (owner rule 2026-12-05, global)**: place and event cards print
  no "Wayfind may earn a commission" sentence under the buy button ("Remove it fully"). Never add
  a per-card commission line back; the footer disclosure in `app/layout.js` and `/privacy` stay.
  Locked by `scripts/test-no-card-commission-line.mjs`.
- **Paid API proxies** are guarded in `middleware.js` (`lib/apiGuard.js`); add any new
  metered/scrape proxy to the matcher. `/api/eats/go` is GET-302 → `rateLimitOnly`.

## Notifications — Expected-State Rule (owner directive, 2026-11-13)

Before ANY push notification, email or alert to Gabriel (agent run, scheduled task or
monitoring code), classify the condition first. An error code alone never decides it;
context does.

| class | meaning | action |
|---|---|---|
| **EXPECTED** | known consequence of undeployed, intentionally disabled, scheduled, expired, unavailable or explicitly pending work (an unmerged PR's route 404s, a migration not applied yet, preview queued, CI waiting) | **do not notify** |
| **INFORMATIONAL** | useful, needs no decision (no new posts, healthy reconciliation, routine cron done, expected exclusion) | final report / logs only, **no push** |
| **ACTIONABLE** | something only Gabriel can do (owner-account action the agent literally cannot perform) | ask for the ONE smallest exact manual action |
| **INCIDENT** | unexpected production failure, material regression, security/privacy issue, revenue or booking path broken, data corruption, major unexpected inventory loss, critical job repeatedly failing, an owner-only action blocking a time-sensitive release | **notify** |

- **Never notify because unfinished work is unfinished.** An open PR or its undeployed
  surface is a task to finish (fix, merge-ready, or retire), not an alert.
- **Never re-notify the same unresolved condition** unless its severity materially changes.
  An already-known blocker with no change stays silent.
- **Data health ≠ UI health.** "Table/DB counts are right" never becomes "the feature
  works"; verify the user-facing surface separately and report the two separately.
- Scheduled-task prompts must encode this rule; never write a "notify when the endpoint is
  down" step for an endpoint that is not deployed yet.

## Housekeeping

- The July 2026 "AI Operating System" block lives in `docs/history/AI_OPERATING_SYSTEM_2026-07.md`.
  It is history, not instructions: no reports, emails, alerts or org chart without the
  owner's explicit approval in-session.
- Three backup tables had RLS enabled 2026-08-25 — drop them once confirmed unreferenced.
