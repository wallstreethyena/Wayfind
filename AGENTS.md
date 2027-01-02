# Wayfind — rules for every agent working this repo

Paste this at the start of every session, in every terminal (Claude, GWEN, DeepSeek, LLAMA, Kim).
If anything below conflicts with your own reasoning, this file wins.

**Today's agents (Claude, Cursor, Codex, the Grok bot, the photo, SEO and event routines) also follow `docs/agents/PLAYBOOK.md`:** preflight before editing (`node scripts/agent-preflight.mjs`), merge only with `node scripts/agent-merge.mjs`, ownership in `docs/agents/OWNERSHIP.md`, one entry in `docs/agents/LESSONS.md` per job. (Added 2026-12-09 without renumbering any section.)

**Kim** = CPO / product strategy + owner of the money funnel. Kim owns recommendations, specs, critiques, metrics framing, and the server-side commerce-event capture pipeline. Kim routes product-code work to lane owners and does not write product code owned by another lane, but builds the instrumentation and analytics that prove revenue changes worked.
> **⚠ SECTION NUMBERS CHANGED — 2026-07-29, in the commit that added §5.** §5 ("Absent configuration fails loudly") was
> INSERTED, which shifted every section after it by one. Any citation written before this
> commit points at the wrong section. Mapping:
>
> | Was | Is now | Title |
> |---|---|---|
> | §1–§4 | unchanged | One writer · Claim the work · Branch from main · Verify by running |
> | — | **§5** | **Absent configuration fails loudly. Never silently.** ← new |
> | §5 | §6 | Guards are the product decisions |
> | §6 | §7 | A clean merge is not a correct merge |
> | §7 | §8 | Standing product constraints |
> | §8 | §9 | Secrets |
> | §9 | §10 | Finish the same way every time |
> | §10 | **§11** | Ask before anything outward-facing |
>
> Known casualty: "§10 says I ask before a production write" — that rule is now **§11**.
> §10 is now "Finish the same way every time."
>
> **From here on, APPEND. Do not insert.** Renumbering invalidates every citation in every open
> PR, issue and agent transcript at once, and there is no way to tell a stale citation from a
> correct one by reading it.

Repo: `~/Projects/wayfind` · remote `origin` = `wallstreethyena/Wayfind` · trunk = `main`.

---

## 1. One writer at a time

`~/Projects/wayfind` is a single-writer working tree. Before you touch it, run `git status`.
If it is on a branch that is not yours, or the index is mid-`am`/mid-`rebase`/mid-`merge`, **stop
and say so.** Do not "fix" someone else's in-progress state.

If you need to work while another agent holds the tree, take a worktree instead:

```
git worktree add ../wf-<yourname> origin/main
```

Work there, and remove it when you are done. Two agents editing `app/home.js` in the same
checkout is how today's mess started.

**Worktrees live at `../wf-<yourname>` on real disk. Never `/private/tmp` or any other temp
path.** Temp directories get reaped by the OS and are not reliably visible from other
checkouts, so a worktree there can stop being readable while it still holds uncommitted
work. On 2026-07-28 a `/private/tmp` worktree held five uncommitted files — including an
untracked component that no bundle covered — and a `git worktree list` run from a different
tree reported three paths as prunable that were not. Work you cannot see is work you can
destroy by accident.

Before removing any worktree: `git worktree list`, confirm the path is the one you mean,
and confirm `git -C <path> status --porcelain` is empty. See §4 — assert the path exists
first, or that check reports clean for a directory that is simply gone.

## 2. Claim the work before doing it

Before starting anything that produces a branch or a PR:

```
git fetch origin
gh pr list --state open        # or open github.com/wallstreethyena/Wayfind/pulls
```

If an open PR already covers the task you were handed, **inspect that work instead of
stopping the task.** Do not create a duplicate implementation PR or overwrite another
writer\'s branch. Read the exact current head, its diff and CI results, and verify whether
it actually solves the user\'s problem. If the PR has merged, audit the merged commit,
current main and the deployed version under §13. An existing PR or merge is evidence to
inspect, not proof of correctness and not a reason to abandon the user\'s task.

Keep overlapping implementation coordinated; perform read-only review or use an isolated
worktree while another writer owns the branch. Report actionable findings with evidence
and continue authorized verification or narrowly scoped follow-up work.

## 3. Branch from `origin/main`, and stay close to it

```
git fetch origin
git checkout -B <branch> origin/main
```

Never branch from another branch. Never resume a branch you have not re-fetched.
Before you finish, run this and read it:

```
git log --oneline HEAD..origin/main
```

Anything listed there landed *underneath* you while you worked. If it touches your files,
rebase before you push. PR #393 sat open long enough that `main` merged #395 under it and
six of its ten "new" test suites already existed upstream — it had partly reinvented work
that had already shipped.

Branch lifetime is measured in **hours**, not versions.

## 4. Verify by running. Never by reasoning.

The truth of this repo is:

```
node scripts/run-guards.mjs      # the full guard suite (= npm run prebuild)
npm run check:jsx
npx next build
```

with these placeholders exported (they are not secrets, they are shaped like keys so the
build type-checks):

```
NEXT_PUBLIC_GOOGLE_MAPS_KEY=e2e-placeholder-not-a-real-key
NEXT_PUBLIC_SUPABASE_URL=https://e2eplaceholder.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=e2e-placeholder-anon-key-not-real
```

Do not report a risk you have not reproduced. Today an agent reported "green build, four
guards silently dead" as a blocking finding. It was false: `scripts/check-guard-manifest.mjs`
already fails the build when a `check-*.mjs` / `test-*.mjs` file is not listed in
`scripts/guards.txt`. Deleting the four lines and running it takes eleven seconds and would
have shown that. **If you can test a claim, test it before you report it.**

### A verification must prove it ran before it reports

The most expensive failure on this repo is not a check that fails. It is a check that
returns a reassuring answer it did not earn. Four distinct shapes have hit us, and they
need different defences — a guard against one does not catch the others:

**(a) Ran against nothing, reported success.**
A `/private/tmp` worktree probed at a stale path: `git -C` errored, the error was
suppressed, `wc -l` counted zero lines, and the report read "0 uncommitted changes" for a
directory that did not exist — the real tree had five uncommitted files. A `zsh` loop that
did not word-split, so five deletions silently no-oped and the verification block printed
OK comparing two empty strings. `git worktree list` run from the wrong tree, calling three
live paths prunable.

- Assert the target exists before probing it.
- Never suppress an error on the command whose output becomes your answer.
- Assert both sides of a comparison are non-empty before comparing. Two empty strings are
  equal; that is absence, not agreement.
- Count loop iterations against the input count and fail when they differ. A loop that ran
  zero times exits 0.

**(b) Silently did not achieve the stated condition.**
A pane asked Chrome to resize to 390px. macOS clamped it to 506. The check reported the
width it had *requested*, not the width it *got*.

- Re-read the achieved state from the source of truth, never from your own input.
- If you asked for X, assert X is now true — do not assert that you asked.

**(c) Ran correctly, answered a different question.**
`git diff HEAD origin/main -- <paths>` ran fine and reported honestly. It answers "which
files differ between these refs", not "which files did #401 touch". Every rule in (a)
passes here: the command existed, ran, and returned real output. It was simply not the
question.

- State the question in words first, then check the command actually answers *that*.
- Prefer a command scoped to the claim: to ask what a commit touched, ask the commit
  (`git show --name-only <sha>`), not a diff between two refs.
- This is the shape that survives every "did my check run" guard. Assume you are making it.

**(d) False negative — reported absent for something present.**
A line-oriented `grep` for a phrase that wrapped across a newline returned 0. The text was
there.

- Match the tool to the shape of the data: line tools find line-shaped things.
- Before trusting an absence, prove the probe can find a positive — search for something
  you know is present in the same file, the same way.

**(e) Stopped early, reported done.**
A sweep that stops when a measured condition is met can stop for the wrong reason and still
report success. A census sweep watched marginal yield over the last 12 queries and declared
saturation — but the window sat entirely inside one district's exhausted phrasing, so a
local trough read as metro-wide completion. It stopped in a district that had reached 154
place_ids where every other district reached 685–841, and the district visited immediately
before it had just contributed 223 place_ids nobody else reached. The verdict said "done";
the sweep had run out of plan, not out of venues.

- Scope the stopping condition to the axis it claims to cover. A per-metro claim cannot be
  measured on a window that only ever sees one district.
- **A stopping condition you cannot audit afterward is a stopping condition you have to
  trust. Persist the curve, not just the verdict.** The bad stop above survived only because
  the run saved its conclusion and threw away the per-query series behind it.
- A budget or cap that binds must say so loudly. A truncated run must never render as a
  completed one.

**And for all five: prove the check can fail.** Break the thing on purpose, watch it go
red, put it back. A guard that has never failed in front of you is a guard you are guessing
about.

**A check that cannot fail is worse than no check, because it launders an unknown into a
green.** When you report a verification, say what you ran and what it returned — not that
it passed.

**A known-weak check blocks the headline claim. It does not footnote it.** Disclosing that
an instrument is weak and then leading with its number is the same failure as not
disclosing it — the caveat and the result travel separately, and one report later only the
result survives. A coverage measurement was published with "this category has no shipped
predicate, so volume alone (stated, not hidden)" attached, and its number became the
report's headline anyway. If a check is too weak to carry a claim, it is too weak to
publish the claim beside.

**A wrong metric does not merely mismeasure — it misdirects the fix.** This is a distinct
failure from a weak check, and more expensive. The same measurement ranked restaurants by
review volume and scored the page 0/20; the venues it said were "missing" were Rainforest
Cafe, McDonald's and IHOP, which the page is correct to omit. Had that been reported as a
coverage defect, the remedy would have been to make the product surface McDonald's. Before
acting on a gap, check that the yardstick's definition of "right answer" is the product's
definition of "right answer" — a number can be arithmetically correct, reproducible, and
still be pointing at the wrong repair.

Assertions written before a rule exists are the ones the rule cannot reach retroactively. When a
§4-class rule lands, a repo-wide sweep for prior violations is mandatory, not optional.
## 5. Absent configuration fails loudly. Never silently.

A missing or empty required value is an error, not a default. The failure names the variable and
stops the process. It never falls back to a placeholder, never substitutes a literal, and never
degrades into output that looks like a normal answer.

The failure shapes this prevents:

(a) **The silent fallback.** `process.env.X || "some-literal"`. A hardcoded default makes the
    resulting behaviour unfalsifiable — you cannot tell "configured correctly" from "configured not
    at all" by looking at the output.
(b) **The plausible empty.** A missing data-source key that yields an empty pool, rendered to users
    as an ordinary "nothing found" state. A misconfiguration wearing the costume of a product state
    is undiagnosable from the outside.
(c) **The unlabelled build.** Placeholder config is legitimate for e2e. A build made with it that is
    indistinguishable from a production build is not.

**Corollary:** a zero has two causes and they get opposite treatment. Zero because the source is
unconfigured is an operator error and must be loud. Zero because everything was filtered is a
product state and gets product handling. Code that cannot tell them apart is the bug.

Recorded instances, 2026-07-28: `DEFAULT_ADS_ID` made "0 conversions" unfalsifiable;
`NEXT_PUBLIC_SUPABASE_URL` fell through to a nonexistent placeholder host; a production build with
`GOOGLE_MAPS_SERVER_KEY` at length 0 compiled, booted, and rendered "0 curated picks."

## 6. Guards are the product decisions. Do not route around them.

A failing guard is far more likely to be right than your change is. If a guard blocks you,
find the decision it encodes — the comment above it says why it exists — and either honour it
or explain to the owner why it should change. Never delete, skip, weaken, or `EXCLUDED`-list
a guard to get green.

New guard file ⇒ add it to `scripts/guards.txt` in the **same commit**. That is what
`check-guard-manifest.mjs` enforces and why it exists.

## 7. A clean merge is not a correct merge

Git preserving a block of code is evidence about *text*, not about *intent*. When a change is
"remove X", a 3-way merge will happily keep someone else's newer copy of X, because it looks
like an unrelated addition. That is exactly how #392's home-feed taste editor — the surface
the owner explicitly asked to delete — nearly shipped back.

After any merge/rebase/`am`, grep for the thing the change was supposed to remove and confirm
it is gone. Zero, not "probably".

## 8. Standing product constraints — never negotiate these

- **Affinity may reorder results. It must NEVER feed a displayed Wayfind Score.**
- **No scraping, polling, or automated requests** against `disneyworld.disney.go.com`,
  the My Disney Experience app, or any Disney reservation endpoint. Google Places is the only
  source of identifiers. DeepSeek output is prose/enums only, enforced by the regex validator
  that rejects URLs, domains, emails and phone numbers.
- **Google Places ToS:** Place IDs may be stored indefinitely; all other place content must
  not be cached beyond 30 days.
- Do not weaken `geoConfirms()` or the `isTicketyPlace()` beach exclusion.
  `scripts/test-booking-integrity.mjs` stays green.
- Personalization is **signed-in only**, and lives at the bottom of Favorites — never in the
  home feed. Locked by `scripts/test-taste.mjs`.

## 9. Secrets

Never print, commit, echo, or paste a real key. Never read `.env*` into your output. If you
need a value to make something run, use the placeholders in §4.

## 10. Finish the same way every time

State: **what changed, why, risks, follow-ups.** No "should work". If you did not run it, say
you did not run it.

## 11. Ask before anything outward-facing

Outside an owner-approved mission, confirm with the owner first before pushing to a shared
branch, opening or merging a PR, deploying, writing production data, deleting remote refs or
force-pushing. Reading, building, testing and branching locally never need asking.

Inside a mission the owner has approved, the normal steps to finish it are already approved:
pushing your own lane's branch, opening and updating its PR, merging when the merge is
authorized and required checks are green, deploying through the normal pipeline, and
production writes the mission names (reviewed migrations included). Do not ask again for
each step (CLAUDE.md "GABRIEL EXECUTION AUTONOMY").

Still ask first, even inside a mission, for anything on CLAUDE.md's hard-stop list (spend,
deleting valuable data, weaker security or privacy, his credentials, user-facing change or
production writes beyond the mission, a real product fork, a bigger mission, significant
irreversible risk, outside communication he has not authorized, his own account). Never
force-push a shared branch except through `scripts/safe-force-push.sh`, never delete another
lane's remote refs, and never ask him for an `/owner-approve` comment (the gate is gone).

## 12. Geographic relevance and CTA correctness are trust

A wrong-city result is worse than no result. A mismatched CTA is worse than no CTA.

- **A Sarasota deal shown to an Orlando visitor teaches the user that nothing on the page is
  trustworthy.** Trust and revenue are the same number measured at different lags. Every
  geo-scoped card, filter, deal, or recommendation must gate on the visitor's actual
  location/metro before rendering.
- **A cafe showing "Check rates" or a hotel showing "Book tickets" makes Wayfind look like it
  does not understand the place.** Users forgive thin results; they do not forgive dumb ones.
  Every primary CTA must match the place type and available action. When no correct action
  exists, fall back to Directions or hide the CTA — never render a null or wrong CTA.
- If the data needed to make a correct CTA or location match is missing, the failure must be
  distinguishable from a legitimate empty state.


## 13. Verify existing and merged work before declaring completion

When a requested task overlaps an existing, merged or reportedly deployed change:

1. Identify the PR, exact head or merge SHA, current main, and production deployment SHA.
   Distinguish open, merged, deployed and verified; never infer one from another.
2. Inspect the actual diff and relevant callers, including browser/server deadlines,
   response completeness, photo identity, cache behavior and shared consumers as applicable.
3. Read CI results for the exact revision. Run focused checks that exercise the original
   failure and healthy controls. Reproduce suspected defects before reporting them as facts.
   A green build or HTTP 200 alone does not prove complete, usable results.
4. If deployed, run the narrow production checks that prove the user-facing behavior and
   inspect relevant telemetry. If not deployed or access is unavailable, state the missing
   verification explicitly; do not label the work complete.
5. Preserve another writer's work. Do not create a competing implementation or replay an
   already merged patch. Continue review and authorized verification; where a defect is
   proven, prepare a focused follow-up on current main or coordinate the existing branch.
   Existing authorization persists; honor §11 for outward actions not already authorized.
6. Report what was verified, the exact revision, remaining defects or verification gaps,
   and the next concrete action. “Already merged” is a starting point for this audit,
   never a substitute for it.

## 14. One place card standard across the entire site

Owner instruction, 2026-09-12: all place cards on every page must use the same
size, dimensions, and established look. This is a product rule, not a suggestion.

- `lib/placeCardStandard.js` owns the sizing values. `WF_PLACE_CARD_CSS` in
  `app/components/css.js` owns the card's geometry, typography, spacing, media,
  frame, and controls. The standard card body is **268px high**. Its shared
  responsive width is capped at **440px** and fits narrower containers.
- Use the existing shared place card components and their supported slots.
  This includes home/menu/poster results, event and place recommendations,
  maps, favorites, itineraries, creator place picks, sponsored places, guides,
  and city/category result pages. A new page is not a new design system.
- New UI must compose the site's established navigation, rail headings,
  cards, buttons, loading components, and design tokens. Reuse the existing
  look and feel; a feature request does not authorize a different visual
  language. A genuinely new visual pattern requires explicit owner direction.
- Never introduce a local card height, width formula, media geometry, title
  style, action sizing, or duplicate card renderer to make one surface fit.
  Do not override the shared sizing variables in a route, wrapper, inline
  style, or separate stylesheet. Fix a content-fit problem in the shared
  contract while retaining visible, usable controls and truthful disclosures.
- Wrappers may arrange cards using the shared rail, list, and slot classes.
  Verified booking details and required disclosures may accompany the card;
  they must not change its body dimensions. Existing seasonal treatments and
  meaningful state badges do not authorize a new layout.
- `scripts/check-place-card-standard.mjs` must run in the guard suite. New raw
  card renderers require a registered real-render fixture in the same change.
  Do not add exclusions, weaken a measurement, or bypass the required browser
  check to ship a private design. Missing browser evidence is not a pass.
- Verify achieved phone, tablet, and desktop widths, actual card dimensions,
  style parity, and control containment. Reintroducing the historical 340px
  event override must make the protection fail. Update all affected fixtures
  whenever the shared contract changes.
- Changing the sitewide visual standard itself requires the owner's explicit
  design direction. Updating a feature alone does not grant that permission.

See `docs/ui/place-card-standard.md` for the contract and
`docs/ui/place-card-audit.md` for the surfaces audited when this rule was added.

## 15. Keep photo credits compact across Wayfind

Gabriel's visual reference is the “Photo: UTC Sarasota official website” line
in the Holidays at UTC gallery. Apply this rule to every new or changed
photo credit, on phones and desktops.

- Use `PhotoCredit` for place photos. Other compact attributions use
  `font: var(--wf-photo-credit-font)` from `app/placeCardPhoto.css`.
  Use 9.5px type, weight 500 and a 12px line height for the whole credit,
  including its links. Never inherit a heading or disclosure size.
- On a photo, use muted white at 60% with a soft dark shadow. Keep the
  credit at the bottom right of the photo (owner rule, 2026-12-10), clear of
  controls. Every photo shows one: a card that draws a saved file uses
  `SavedPhotoCredit`, and a photo on file with no credit is not shown. No pill, panel or badge.
  Use a contrasting muted dark color on light surfaces.
- In every place detail sheet, page and drawer use `<PhotoCredit inline>`
  directly below the full place name. Let both wrap. Keep the attribution
  with the active photo and omit it for a placeholder or missing credit.
- Preserve author, source, license, links and keyboard access. Keep full
  viewer captions, venue context and booking disclosures readable at
  their existing sizes. Never shrink a whole caption to size its credit.
- Run `node scripts/check-photo-credit-under-headline.mjs`. Verify actual
  link and text styles, long names, wrapping and viewer controls on mobile
  and desktop. Extend the guard for any new renderer.
