# WAY-9 — Measurement v2 PostHog query contract

**Status: implementation candidate; not deployed.** The production cutover is `null`. A pull request, successful fixture, or successful query compilation is not a production deployment. These files do not replace, rewrite, or retrospectively relabel Measurement v1.

## Files and execution

`build_queries.py` renders the three templates in `queries/`. `query_config.json` contains the locked calendars and deliberately empty deployment/extraction metadata. `measurement-v2-events.schema.json` specifies the additive payload contract. `validation/build_fixture_queries.py` creates synthetic semantic probes; none of its fixture timestamps is a real deployment date.

The intended repository location is `docs/measurement/way-9-v2/posthog/`. All paths used by the renderer are relative to its own directory.

```bash
python docs/measurement/way-9-v2/posthog/build_queries.py --templates
python docs/measurement/way-9-v2/posthog/build_queries.py \
  --config /absolute/path/to/private-production-extraction-config.json \
  --period onsite_postlaunch_42_elapsed_days \
  --out /absolute/path/to/private-evidence/run
```

The second command refuses to render while `v2_deploy_cutover_utc` or `v2_deploy_evidence` is missing. After deployment, set them to the verified production timestamp and immutable deployment/commit evidence, not the November article-publication timestamp. Set an explicit extraction timestamp. A nullable ingestion watermark is allowed for a provisional extraction; a supplied watermark requires evidence. `max(events.timestamp)` is not a completeness watermark. No command here executes a query or writes PostHog data.

Run the rendered SELECT queries against the configured Wayfind PostHog project. Preserve the exact rendered SQL, parameters, query response, UTC extraction timestamp, and deployment/watermark evidence with each extraction. Native and action results are bounded to at most 40 page/view combinations. The quality query has a 500-row output guard; if it reaches 500 rows, split by exact canonical path and repeat before declaring the quality extract complete.

## Locked calendars

| Series | Start inclusive | End exclusive or inclusive as stated | Governance |
|---|---|---|---|
| Original onsite baseline | `2026-10-31 00:00:00 UTC` | `2026-11-28 00:00:00 UTC`, exclusive | Exactly 28 elapsed days; retain v1 unchanged |
| Onsite publication | `2026-11-28 03:12:43 UTC` | — | `2026-11-27 22:12:43 ET` |
| Optional equal-duration onsite comparison | Publication instant | `2026-12-26 03:12:43 UTC`, exclusive | 28 elapsed days, distinct from the GSC 28 full-date slice |
| Locked onsite 42-day window | Publication instant | `2027-01-09 03:12:43 UTC`, exclusive | Exactly 42 elapsed days; cutoff is `2027-01-08 22:12:43 ET` |
| GSC wholly prepublication companion | `2026-10-30` Pacific | `2026-11-26` Pacific, inclusive | 28 calendar dates; does not replace UTC onsite baseline |
| GSC transition | `2026-11-27` Pacific | Same date | Separate row, excluded from both clean baselines |
| GSC first 28 full days | `2026-11-28` Pacific | `2026-12-25` Pacific, inclusive | Equal-duration Search comparison |
| GSC full 42 days | `2026-11-28` Pacific | `2027-01-08` Pacific, inclusive | Final Search approval waits for settled-through date to reach January 8 Pacific |

All nine new guides remain **Not published** in the onsite v1 baseline. Do not borrow city-guide traffic, label absent prelaunch exposure zero-performance, or compute percentage uplift from undefined prelaunch denominators. The enriched Strawberry page is the only pilot page with prepublication onsite comparability, subject to its original instrumentation limits.

The renderer uses `effective_start = max(requested_start, verified_v2_cutover)` and `cohort_end = min(requested_end, extraction_timestamp)`. It refuses an interval with no deployed v2 coverage. It returns `v2_partial_coverage`, requested days, and actually covered v2 elapsed days. A mid-window deployment creates a partial companion series; it cannot recover actions that were never emitted before deployment.

For any count comparison, normalize by the actual applicable duration:

`count_per_elapsed_day = count / ((end_exclusive - start_inclusive) / 86400)`.

Thus compare full v1 28-day and 42-day counts as `baseline_count/28` and `post_count/42`, while a partial v2 interval uses its own covered-day denominator. Do not divide a partial v2 count by 42 or join v1/v2 values into an unmarked continuous series. A conversion share uses matching cohort visits, not elapsed days. Percentage change is unavailable when the baseline denominator is zero or undefined.

## Exact page and item identity

Every pilot source must have `$host = www.gowayfind.com`, the exact listed `page_path`, and `source_canonical = https://www.gowayfind.com + page_path`. Query strings and fragments are absent. Save attribution additionally requires the saved item's identity to equal the pilot article; a related card saved while on the article is a different action.

| Exact page path | Expected content type | Expected content ID |
|---|---|---|
| `/guides/angell-phelps-chocolate-daytona-beach` | `guide` | `guide:angell-phelps-chocolate-daytona-beach` |
| `/guides/la-segunda-bakery-ybor-seminole-heights` | `guide` | `guide:la-segunda-bakery-ybor-seminole-heights` |
| `/guides/black-point-wildlife-drive-merritt-island` | `guide` | `guide:black-point-wildlife-drive-merritt-island` |
| `/guides/ding-darling-wildlife-drive-sanibel` | `guide` | `guide:ding-darling-wildlife-drive-sanibel` |
| `/guides/john-gorrie-museum-apalachicola` | `guide` | `guide:john-gorrie-museum-apalachicola` |
| `/guides/gainesville-hawthorne-state-trail-boulware-springs` | `guide` | `guide:gainesville-hawthorne-state-trail-boulware-springs` |
| `/guides/renningers-mount-dora-antique-flea-market` | `guide` | `guide:renningers-mount-dora-antique-flea-market` |
| `/guides/kermits-key-lime-pie-key-west` | `guide` | `guide:kermits-key-lime-pie-key-west` |
| `/guides/st-augustine-lighthouse-with-kids` | `guide` | `guide:st-augustine-lighthouse-with-kids` |
| `/florida-events/florida-strawberry-festival-2027` | `event` | `wfc:florida-strawberry-festival-2027` |

Guide IDs reuse the existing `GuideDiscoveryCard` save namespace. Strawberry retains `wfc:` plus the verified event-record ID; this is an explicit mapping, not a general assumption that every event ID equals its slug. Other-item saves remain visible in raw event and quality columns but are excluded from pilot save conversions.

## Additive event payloads

All v2 native and business events carry `measurement_version: 2`, normalized `source_canonical`, privacy-safe `page_path`, native `visit_id`, and `correlation_status`. Business activations add `activation_id`; the two records emitted for one monetized guide activation reuse the existing `click_id` as this activation ID. Async save completion retains the captured request context even if navigation occurs before the result returns.

The native tracker owns visit identity. A missing or mismatched live tracker produces `visit_id: null` and `correlation_status: missing_visit`; business code never invents a new visit. Missing identity is preserved as a quality finding and excluded from correlated metrics.

Audience payloads contain `classification_version: 2`, `audience_class`, `classification_reason`, and nullable `internal_traffic`, `is_preview`, `is_bot`, `is_headless`. An external classification requires successful existing policy/storage/auth checks and four explicit false flags. Unresolved auth, storage, or environment checks remain unknown. Preserve existing suppression; do not emit otherwise suppressed internal/bot traffic merely to populate this report. No email or new personal identifier is required by the payload.

| Event | Semantics and additional fields |
|---|---|
| `page_visit` | One native start for a new `visit_id`; nonempty identity required |
| `page_active_time` | Incremental visible/active milliseconds since the previous flush; nonnegative numeric `active_ms` |
| `page_exit` | Cumulative active milliseconds for this visit; nonnegative numeric `active_ms`; native finish occurs on route/pagehide/unmount, with a new ID after BFCache restart |
| `content_save` | Preserve the existing one-toggle event. Add `event_phase=request`, target `save_state=saved|unsaved`, `persisted=false`, `persistence_status=pending`, `persistence_scope=pending`, `content_type`, `content_id`. This event is not persistence confirmation |
| `content_save_result` | One async outcome for the same captured activation/context/item/state. `event_phase=result`; `persisted=true|false`; `persistence_status=confirmed|failed`; scope `server|local|none`; `local_persisted` and nullable `server_persisted` |
| `map_open` | Generic explicit map-opening activation; preserve placement/map-action metadata |
| `directions` | Explicit directions activation, including the instrumented article-body directions information anchor; distinct from generic map opening |
| `guide_cta_clicked` | Shared guide CTA activation; `cta_kind`, explicit `monetized`, placement, and correlation. Official must have `cta_kind=official`, `monetized=false` |
| `commerce_cta_clicked` | Monetized commerce activation. `monetized=true`; must not be official; preserves shared activation/click ID when paired with a guide CTA |

For a signed-in save, only the existing saved-item backend operation's successful acknowledgment confirms server persistence. A backend failure remains `persisted=false`, even when the local optimistic cache changed. For a signed-out local save, confirmation requires local readback and is labeled `persistence_scope=local`. A toggle's `save_state` describes the requested/resulting UI state; durable state is confirmed only when `persisted=true`. Unsave and save are separate series, and neither a pending result nor a failure is silently treated as an unsave.

Legacy `guide_saved` and `guide_official_link_clicked` remain separate audit series. The nine field guides gain the shared `content_save` control; do not fabricate historical `guide_saved` events for them or reinterpret old toggle events as confirmed saves.

## Native timing query: a start cohort with bounded late observation

`01-native-visits-v2.hogql` first identifies starts in `[effective_start, cohort_end)`. Matching requires a nonempty native `visit_id` and exact source path/canonical. It then admits matching v2 `page_active_time` and `page_exit` rows after the cohort end, through the earlier of extraction time and `requested_end + 86400 seconds` (exclusive).

This **24-hour observation grace** is a versioned engineering policy. It fixes immediate boundary clipping without claiming unlimited session lifetime. A visit beginning at or after cohort end is never admitted. If a key has multiple observed native starts, including a later start after the cutoff or a prior start within the evidence scan, that ambiguous key is quarantined; later starts cannot donate their timing to an earlier visit. Activity before the native start is separately flagged and excluded.

For a valid visit, use `max(valid page_exit.active_ms)` when a cumulative exit is present. Otherwise use `sum(valid page_active_time.active_ms)`. Never add cumulative exits to incremental flushes. Duplicate timing event UUIDs invalidate that visit's timing observation, while its otherwise valid start remains in the native/action denominator. Missing/negative timing values are quality findings. Missing timing remains null, not zero seconds.

Output includes starts, eligible starts, observed-time coverage, observed ≥30-second visits, cumulative-exit/fallback counts, right-censored visits, duplicate/invalid timing counts, and admitted post-cutoff timing rows. `observed_active_ms_lower_bound` and engagement share across all eligible starts are explicitly lower bounds while timing is absent or right-censored. The engagement share among observed visits is a separate conditional statistic, not a substitute for coverage.

`bounded_observation_window_mature=1` only when the entire requested cohort has elapsed and an evidenced ingestion watermark clears `requested_end + 24 hours`. For the locked 42-day cohort that requires a watermark at least `2027-01-10 03:12:43 UTC`. Even then, an unclosed visit remains right-censored beyond the chosen grace. The original elapsed-day cutoff stays January 9; the extra day is observation of already-started visits, not an extra day of exposure. This onsite completeness rule is separate from Google's settled-through rule.

## Raw, external, unknown, and excluded audiences

Native/action extraction uses the same window, canonical scope, and one-native-start eligibility. The source scan includes a fixed 24-hour lookback before effective v2 start plus the observation grace, so exclusion evidence from other pages in the same observed PostHog session can taint the pilot visit.

First, a session is excluded if any observed event has a positive v2 internal/preview/bot/headless flag, a matching excluded audience class, existing `$internal_or_test_user=true`, or PostHog `$virt_is_bot=true`. Then this verdict is propagated across **all observed events for the same source path and visit**, including a session-ID rotation. Native and action queries use the same propagated verdict.

The `external_reader` view additionally requires a unique observed native start, a nonempty PostHog session ID, classifier version 2, `audience_class=external`, `classification_reason=production_browser_checks_passed`, and all four explicit false flags at the native start. Unknown stays in its own row. No missing flag is coerced into external status. These are observed classifier results, not proof that every remaining visitor is human. The bounded scan cannot recover exclusion evidence outside its lookback or events never collected.

The four output views are `raw`, `external_reader`, `unknown`, and `excluded`. Raw is the v2 unfiltered companion; the other three partition its classification. Do not add raw to its component views. Frozen v1 raw counts remain a separately named replay, not retroactively audience-filtered or rewritten as v2.

## Action query and strict series separation

`02-action-series-v2.hogql` groups by exact source, native visit ID, and activation ID. The first observed non-result event establishes activation time. Window-qualified activations require exactly one observed native start and activation time at or after that start. Raw event counts and invalid-correlation columns retain events that fail this rule, including impossible before-start actions. A valid visit that began before the measurement window can contribute a window action but cannot enter a conversion numerator for the in-window start cohort.

A confirmed pilot save requires one request activation inside the window and a matching `content_save_result` arriving within **300 seconds**, with identical source, visit, activation, item ID/type, and target state. A matching late result after the window end is admitted within that grace. Duplicate identical result records count once. Conflicting outcomes, missing requests, mismatched identities/states, and late results are quality findings. Pending/unobserved, failed persistence, persisted save, and persisted unsave are distinct outcomes. Server and local persistence remain separate.

The output keeps these series independent:

| Series | Admission rule |
|---|---|
| Generic map open | `event=map_open` |
| Explicit directions | `event=directions` |
| Guide CTA map | `event=guide_cta_clicked`, `cta_kind=map` |
| Guide CTA directions | Same event, `cta_kind=directions` |
| Official planning CTA | Same event, `cta_kind=official`, explicit `monetized=false` |
| Monetized guide CTA | Same event, explicit `monetized=true`, `cta_kind!=official` |
| Commerce CTA | `event=commerce_cta_clicked`, explicit `monetized=true`, `cta_kind!=official` |
| Guide/commerce overlap | Same activation ID appears in both of the previous two qualified series; diagnostic only |
| Legacy guide official link | Its own `guide_official_link_clicked` event |
| Legacy guide save | Its own `guide_saved` event; not a confirmed v2 persistence measure |

Malformed official/monetized combinations remain in raw/contract-violation counts and never enter monetized series. **Never sum monetized guide CTA and commerce CTA counts.** A paired activation is one action recorded in two event families. Map/directions action dimensions can also overlap other guide-CTA dimensions; no total should be formed by summing these descriptive columns. These are clicks, not purchases, revenue, or proven affiliate conversions.

The supplied cohort-conversion numerators use the same eligible in-window native starts and audience verdict as the native query. Divide `cohort_visits_with_persisted_save`, `cohort_visits_with_explicit_directions`, or `cohort_visits_with_monetized_guide_cta` by `eligible_started_visits` from the same period/path/audience row. Do not divide window-wide activation totals by that denominator: repeated actions and visits beginning before the window are different scopes.

## Search remains independent

`onsite_organic_search_visits` uses the verified existing PostHog session acquisition field at native start. It is an onsite visit measure, not Google clicks or Search impressions. Search Console remains an independent Pacific-time web-search series with page totals separate from page-query rows. Do not blend these sources to fill missing cells or infer actual Google indexation from sitemap inclusion.

## Validation and release gate

The candidate was syntax-checked by PostHog against the existing schema and exercised using synthetic rows for cutoff-crossing timing, exit-versus-flush precedence, later-start exclusion, reused keys, unknown audiences, cross-page session taint, session-ID rotation, save-result deduplication, other-item saves, persistence failure/unsave/pending, before-start actions, and official/commerce overlap separation. The live taxonomy does not yet contain the v2 fields; empty schema-compilation results are not production measurements.

Before marking the companion live: deploy the reviewed application patch; record its production cutover and commit/deployment evidence; verify actual event payloads on the ten canonical surfaces; render with the real cutover; verify correlation and classification coverage; and save query results with their completeness flags. The existing v1 replay continues throughout. Raw live responses and private analytics outputs belong in the measurement evidence package, not in the public repository.
