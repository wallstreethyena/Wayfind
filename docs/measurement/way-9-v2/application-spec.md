# WAY-9 — Measurement v2 application implementation

Status: candidate for a draft PR; not deployed. Production cutover UTC: **null** until the actual production deployment is verified. The companion v2 SQL must refuse execution without that verified cutover and deployment evidence. Provisional extraction can use an explicit extraction timestamp while the ingestion watermark remains unverified, with `window_mature=0`; final bounded-observation sign-off requires a verified ingestion watermark. This specification accompanies the application diff; it does not alter Measurement v1 definitions, queries, stored baseline evidence or the locked calendar.

Base: `wallstreethyena/Wayfind` commit `72d572986da1adcf5c1dee774ef02d4a2d22353b`. All changed existing source blobs are verified against the GitHub-reported blob hashes in the private evidence package. Apply the candidate on this base or rebase and review the resulting diff. No database migration is needed for the existing shared save type.

## Files and behavior

| File | Implementation |
| --- | --- |
| `app/components/FieldGuideArticle.js` | Mount the shared `SaveContentButton` beside Share in the existing actions slot. Use the existing guide-card identity `guide:${slug}`, type `guide`, canonical URL, title and image. |
| `app/components/SaveContentButton.js` | Extract the existing event save button with its current styles, accessible pressed state and real `useContentCardActions` hook. Parameterize content type/title. No second persistence store. |
| `app/florida-events/[slug]/SaveEventButton.js` | Keep the public `id`, `name`, `image`, `url` props and existing event identity; delegate to the shared button. |
| `lib/contentCardActions.js` | Keep the same localStorage key and backend helpers. Confirm local writes by readback; serialize server writes per content key; preserve one `content_save` per activation; add result event only after persistence finishes. Freeze source and item URL at activation, including across navigation. |
| `lib/browserAnalytics.js` | Add v2 common fields, observed audience classification and shared access to the native page-visit identity. Keep native visit start/end, cumulative exit time, incremental active-time flushes and all existing suppression behavior. |
| `lib/track.js` | Send the action through the shared capture path once. PostHog receives the measurement fields at capture or enqueue time. The local re-engagement hook and advertising bridges keep their established payloads. |
| `app/components/PostHogProvider.js` | Record whether auth classification resolved successfully; failed/missing auth is unknown for the external-reader view. Owner/bot suppression is preserved. |
| `lib/commerce.js` | Allow v2 correlation/audience fields in the existing schema; derive activation from the existing click ID; reject official/nonmonetized planning actions from commerce metrics. |
| `app/components/GuideDayAction.js` | Share one activation context among the guide click, commerce click and redirect ID; preserve repeat suppression; force official planning CTA monetization false. |
| `lib/articleLinkMeasurement.js` | Classify Maps searches, explicit route URLs and explicitly labelled directions information links separately. No raw destination query enters analytics. |
| `app/components/MeasuredArticleLink.js` | Explicit client click handler emits exactly `map_open` or `directions`, with article placement and activation context. |
| `app/components/FloridaFieldArticle.js` | Route matching plan/source anchors through the measured link. Other links retain their existing anchors. This covers the shared field-guide and Strawberry article renderer. |
| `scripts/test-measurement-v2.mjs` | Executable behavioral regression coverage for actual hook/persistence, native tracker, commerce emitter and real component click callbacks. |
| `scripts/guards.txt` | Register the v2 test in the existing prebuild guard list. |
| `scripts/test-event-experience.mjs` | Resolve the extracted shared save control in the existing real-component renderer fixture. |
| `scripts/test-guide-day-action.mjs` | Preserve existing assertions while recognizing the explicitly normalized `monetized` variable. |

The shared field renderer fixes every page using that renderer. The WAY-9 SQL cohort remains exactly the nine specified guide canonicals and the Strawberry canonical. Its broader rendering reuse must not expand the reporting cohort.

## Identity and layout

The current guide discovery card already passes `id: guide:${slug}`, `type: guide` to the shared content store. Its full local storage key is therefore `guide:guide:${slug}`. Keep that exact shape; using a bare slug would create a separate saved item. Backend identity remains the unique `(user_id, item_type, item_id)` tuple, with `item_type=guide` and `item_id=guide:${slug}`. The existing Saved screen recognizes `guide`, labels it Guide, and opens `item_url` in the same tab.

Strawberry retains `content_type=event` and `content_id=wfc:florida-strawberry-festival-2027`. The event route mounts `EventFieldArticle` for that exact article slug; `EventFieldArticle` calls `fieldArticleSections`, so its inline map and official directions resource reach the new handler. SQL must match both this content identity and the exact source canonical; a nearby event/card save on the article is not a save of the article itself.

`GuideStandardShell` forwards its actions into `EditorialStandard` and `EventDetailShell`. The existing `.wf-event-actions` layout is a column with gaps, `min-width:0`, and child `max-width:100%`; buttons permit normal wrapping. Adding the same existing control fits this structure without new shell/CSS rules. This is a source-level layout verification. A rendered 390×844 preview remains a release check, not a claimed completed test.

The live schema read confirmed `wf_saved_items.item_type` is plain text without an enum/domain/check restriction; the existing unique key supports the current guide identity. No live saves, schema changes, policy changes or user-row writes were performed for this verification. Raw database receipts remain in the private evidence package.

## Common event schema

These fields are additive on captured v2 events. Existing event names/counting semantics stay available for v1 replay.

```json
{
  "measurement_version": 2,
  "source_canonical": "https://www.gowayfind.com/guides/example-slug",
  "page_path": "/guides/example-slug",
  "visit_id": "native-page-visit-id-or-null",
  "correlation_status": "joined_visit",
  "activation_id": "one-user-activation-id",
  "classification_version": 2,
  "audience_class": "external",
  "internal_traffic": false,
  "is_preview": false,
  "is_bot": false,
  "is_headless": false,
  "classification_reason": "production_browser_checks_passed"
}
```

`activation_id` is for the action families, not an invented action on a lifecycle event. `visit_id` comes only from `createPageVisitTracker` and must match the source path. Before the tracker starts, or after it finishes, it is null and `correlation_status=missing_visit`. Do not fabricate a page visit to improve join coverage. Missing correlations remain visible as quality exclusions.

The canonical and page path are privacy sanitized and strip query/fragment values, including when a caller supplies them. The canonical always uses the required `www` host. Async save results retain the activation's original path, visit and classification instead of being attributed to the page visible when the network response arrives. Guide and commerce click events share their existing redirect `click_id` as `activation_id`; they are overlapping records of the same activation.

### Audience fields

`audience_class` is one of `external`, `internal`, `preview`, `bot`, `headless`, `unknown`. Each Boolean classifier field can also be null. A negative internal classification requires readable internal-browser and test-marker stores plus a successfully resolved auth check that was not the owner. Missing/failed auth or inaccessible policy stores does not mean external. Preview classification uses the observed hostname: only the production hosts `www.gowayfind.com` and `gowayfind.com` qualify as production. Bot/headless classification reuses the existing UA, webdriver and stale-rotation/viewport observations. It describes available signals; it does not prove that undetected automation is human.

Existing suppression still emits nothing for known owner/internal-browser/bot sessions. The raw parity view is therefore raw **captured** traffic, not all physical traffic. The external-reader view additionally requires the positive v2 classification and applies monotonic session exclusions from observed internal/test/bot/preview signals. Unknowns must remain separate. No emails, raw UA, coordinates, destination query strings or auth identifiers are added to this payload.

## Save request and persistence result

The legacy `content_save` stays once per tap, including unsave taps. It gains:

```json
{
  "event_phase": "request",
  "content_type": "guide",
  "content_id": "guide:example-slug",
  "save_state": "saved",
  "persisted": false,
  "persistence_status": "pending",
  "persistence_scope": "pending",
  "local_persisted": true,
  "server_persisted": null
}
```

`save_state` is the state requested by this activation (`saved` or `unsaved`), not a claim that a durable write completed. `local_persisted` records the immediate local readback outcome. The separate `content_save_result` has the same common/content/activation fields and `event_phase=result` after the relevant async work finishes:

| Outcome | persisted | scope | local_persisted | server_persisted | status |
| --- | --- | --- | --- | --- | --- |
| Signed-in backend helper returns literal true | true | server | Actual readback Boolean | true | confirmed |
| Signed-in backend helper returns false | false | server | Actual readback Boolean | false | failed |
| Verified signed-out/missing auth session and local readback succeeds | true | local | true | null | confirmed |
| Signed-out and local write/readback fails | false | local | false | null | failed |
| Missing client, unverifiable auth or thrown persistence call | false | none | Actual readback Boolean | null | failed |

`failure_reason` is null on confirmation, otherwise a bounded code: `client_unavailable`, `auth_unverified`, `local_write_failed`, `server_write_failed` or `persistence_exception`. Never attach raw provider errors. A signed-in server failure cannot become a successful server save merely because optimistic local state succeeded. Local-only confirmations remain a separate persistence series. A request without an observed result is pending/unobserved, not a failed save or an unsave. A confirmed unsave is not a new saved item. This is an event metric, not a current inventory of all saved items.

Per-item queuing preserves the user's save/unsave order even when requests complete at different speeds. It reuses the existing verified-auth call and savedItems helpers; no new storage backend or credential flow is introduced. The UI retains the existing optimistic toggle behavior; result telemetry honestly describes its persistence outcome.

## Map and CTA series

The current article `directions` data points at Google Maps `/maps/search/` URLs. Those are directly tracked as `map_open`, `map_action=map_search`, `placement=article_inline`. A `/maps/dir/` URL or Maps destination parameter emits `directions`, `map_action=navigation`. A labelled official directions resource emits `directions`, `map_action=information`. These are intent clicks, not verified navigation starts or completed visits.

An inline map/directions anchor emits only its explicit event family. It does not also emit `guide_cta_clicked` or commerce. Existing generic `map_open` activity remains distinguishable by its context/placement. Hero/sticky guide actions remain `guide_cta_clicked` and retain their `cta_kind`; `cta_kind=official` always has `monetized=false`. Only monetized actions enter `commerce_cta_clicked`. Count these separate series. Never sum `guide_cta_clicked(monetized=true)` and `commerce_cta_clicked` into a total affiliate count; their shared activation is deliberate overlap.

The pinned pilot data contains ten Google Maps search anchors and three labelled directions-information resources: Strawberry's `/information/directions/`, the FWS Merritt Island location page, and Renninger's Mount Dora contact page. The latter two are exact allowlisted resources because their paths do not contain `directions`; they remain `map_action=information`. All thirteen are covered by a data-driven assertion. No pilot uses `maps.google.com` or a Maps shortlink; those unverified shapes are deliberately not guessed by this classifier.

## Timing and calendar

No application clock or v1 time semantics change. `page_visit` defines the cohort start. Visibility hidden flushes incremental `page_active_time` without ending that visit. Route change, pagehide or unmount emits the residual incremental active time and a cumulative `page_exit`, then clears native context. BFCache return starts a new visit.

The companion v2 SQL admits later lifecycle observations for eligible starts, subject to its explicit observation grace and ingestion watermark. Do not prefilter later exit/time events to the reporting cutoff. Do not add cumulative exit time to incremental flushes. Keep the locked onsite UTC and Search Console Pacific calendars, including the exact 42-elapsed-day onsite cutoff, in the companion query parameters. Cutover stays null until production deployment evidence exists; pre-v2 records cannot be retrospectively assigned v2 persistence or audience fields.

## Validation and release boundary

Completed locally: `node scripts/test-measurement-v2.mjs` (63 behavioral assertions), existing `node scripts/test-browser-analytics.mjs` (99 assertions), and whitespace validation of the unified diff. The new regression was red-proven by changing an actual false backend result into `persisted=true`; the test failed on the intended persistence assertion, then the code was restored and the suite passed. An independent reviewer executed the focused suite and native analytics guard, checked the extraction/import boundaries and resolved the guide identity and Strawberry reachability concerns.

The focused test executes the production hook with deterministic auth/storage boundaries, the actual native tracker, the actual commerce emitter, and the verbatim component callback bodies. It does not claim a rendered full application test. Full `npm run prebuild`, repository `check:jsx`, Next.js build, renderer guards and real preview smoke are still required in a complete checkout/CI. The local mirror lacks the full source tree and TypeScript/React/Next dependencies. The existing commerce guard reaches its whole-repository source scan and cannot finish in this partial mirror. No omitted gate is reported green.

Open this as a draft PR while those gates run. Required preview checks: guide-card save and article save agree for the same guide; Strawberry save/unsave state is visible; signed-in success/failure and signed-out local-only results are correctly scoped; map search and explicit directions produce distinct events; official actions never enter commerce; monetized click/product/redirect IDs agree; late lifecycle events retain the native visit; mobile controls fit at a measured 390×844 viewport. Test traffic must use the existing QA marker and must stay outside the external-reader series.

After a separately authorized deployment, record the real production commit and UTC cutover, verify representative v2 event payloads and populate the companion manifest. A PR/merge timestamp is not a production cutover. Rollback is the inverse application change, leaving v1 historical evidence and v2 result rows intact; do not reinterpret already captured rows after rollback.
