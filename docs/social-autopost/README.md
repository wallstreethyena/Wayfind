# Social posting agent (SWITCHED OFF)

Posts finished Wayfind Reels to Wayfind's own accounts through the Metricool connection that
already exists. It never makes content, replies, messages, boosts or spends.

**State today:** rules and tests only. No table, no scheduled task, no cron, no key. Default mode is `off`.
**Draft only:** `LIVE_UNLOCKED` is `false` in the code, so no database setting can make it post publicly.
A draft also has automatic publishing off, so taking it out of draft in Metricool still does not post it.

## Accounts (exact)

| Network | Handle | Locked to |
|---|---|---|
| Instagram | @gowayfind.app | Metricool brand 6668336, `gowayfind.app` |
| Facebook | GoWayfind page | page id 478918782165084 |
| TikTok | @wayfind.app | Metricool brand 6668336, `wayfind.app` |

If Metricool shows any other handle, every post is held. YouTube @gowayfind exists but is not in
Metricool and is out of scope.

## Content

In: finished true Florida story Reels, and dated Florida event Reels. Out: ads, paid partnerships,
partner offers, business pitches, politics, stories, comments, messages, anything unfinished.

## Schedule

One item a week, Wednesday. Facebook 12:00 PM, Instagram 6:00 PM, TikTok 6:00 PM ET (from
Metricool's audience hours, week of Dec 28 2026). Allowed hours 9 AM to 9 PM.

**Limit found:** November 2026 published 20 posts, then five failed with "You have reached your
Metricool account limit". The daily blog job uses most of those, so 16 are reserved for it. One item
uses three, so the rules allow one item a month until the limit is raised or the blog job posts another way.
An item needs room for all three accounts or it is held on all three. December 2026 on the 26th: 17 of
20 used, so nothing more fits this month. The 20 is what we saw happen, not a number Metricool confirmed.

## Each run (three times a day once enabled)

1. Read settings. `off` stops here.
2. Read the connected handles, every Metricool post for the last and next 30 days, and recent posts
   from analytics (that catches posts made by hand on a phone). A failed read means hold.
3. Take the next due item. Run `evaluate()` per account.
4. Claim the `(item, network)` row, then call Metricool once, then store its id.
5. Check submitted posts. `live` is written only with the platform's own link (`confirmLive`).
6. Write a `wf_job_pulse` row, job `social-autopost`.

## What every item must carry

- **Facts:** each claim, its source page, "confirmed", checked within 48 hours of posting.
- **Rights:** each clip, photo, voice and song: basis, proof, commercial use yes, and the accounts it covers by name.
- **Music:** default is an original track made for the Reel. A platform's own library song counts
  only for that platform. No record means the version is held.
- **Files:** 1080x1920, fingerprint, cover, public link opened, voice transcribed with the music on.
- **AI voice label** on Instagram and TikTok. Facebook has no such switch in Metricool.

## Duplicates

Database lock per item and account, plus: same video fingerprint, same caption (emoji and tags
ignored), same subject within 30 days, any post on that account within 3 hours.

## When something fails

| Case | What happens |
|---|---|
| Timeout or no answer | Look in Metricool first. Found: adopt it. Not found: retry, two tries at most |
| Account limit, login or permission error | Pause that account, tell Gabe once |
| Rejected post | Hold that item, tell Gabe once |
| "Published" but no link | Marked unknown, never called live, never resent |
| Two failures in a row | That account pauses itself |

## Pause and roll back

- Stop everything: `update wf_social_settings set mode='off';` or pause the scheduled task.
- Stop one account: set it to `off` in `accounts`. Stop one item: `hold = true`.
- Already scheduled in Metricool: turn it back into a draft.
- Already live: Metricool cannot delete it. It has to be deleted in the app by the owner.
- Remove the agent: delete the task, drop three tables, revert the pull request.

## Turning it on (each step needs the owner's yes)

1. Confirm the accounts, content and schedule above.
2. Apply `schema.sql` as a migration.
3. Create the scheduled task with `task-prompt.md`, mode `draft`: it makes Metricool drafts only.
4. After two clean draft weeks and the owner's separate yes: a reviewed pull request sets
   `LIVE_UNLOCKED` to `true`, then accounts go `live` one at a time.

## Test

`node scripts/test-social-autopost.mjs` and `node scripts/social-autopost-dry-run.mjs <item.json>`.
Neither can reach the network.
