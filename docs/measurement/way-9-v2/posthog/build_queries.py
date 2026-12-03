#!/usr/bin/env python3
"""Build candidate HogQL templates and safely render only after a verified v2 cutover.

No PostHog writes, no API keys, no modification of Measurement v1. The --templates
mode is safe before deployment. Render mode refuses a null cutover or evidence.
"""
import argparse
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PATHS = [
    '/guides/angell-phelps-chocolate-daytona-beach',
    '/guides/la-segunda-bakery-ybor-seminole-heights',
    '/guides/black-point-wildlife-drive-merritt-island',
    '/guides/ding-darling-wildlife-drive-sanibel',
    '/guides/john-gorrie-museum-apalachicola',
    '/guides/gainesville-hawthorne-state-trail-boulware-springs',
    '/guides/renningers-mount-dora-antique-flea-market',
    '/guides/kermits-key-lime-pie-key-west',
    '/guides/st-augustine-lighthouse-with-kids',
    '/florida-events/florida-strawberry-festival-2027',
]
PAGE_LIST = ',\n        '.join("'" + p + "'" for p in PATHS)
CONTENT_IDS = {p: 'guide:'+p.split('/')[-1] for p in PATHS[:9]}
CONTENT_IDS[PATHS[9]] = 'wfc:florida-strawberry-festival-2027'
CONTENT_ID_CASE = 'CASE page_path ' + ' '.join("WHEN '"+p+"' THEN '"+i+"'" for p,i in CONTENT_IDS.items()) + " ELSE '' END"
VIEWS = "['raw', 'external_reader', 'unknown', 'excluded']"

SOURCE = """source_events AS (
    SELECT
        toString(uuid) AS event_uuid,
        event,
        timestamp,
        ifNull(toString(properties.$host), '') AS host,
        ifNull(toString(properties.page_path), '') AS page_path,
        ifNull(toString(properties.source_canonical), '') AS source_canonical,
        ifNull(toString(properties.visit_id), '') AS visit_id,
        ifNull(toString(properties.$session_id), '') AS session_id,
        ifNull(toString(properties.activation_id), '') AS activation_id,
        ifNull(toString(properties.measurement_version), '') AS measurement_version,
        ifNull(toString(properties.classification_version), '') AS classification_version,
        ifNull(toString(properties.audience_class), '') AS declared_audience,
        ifNull(toString(properties.classification_reason), '') AS classification_reason,
        ifNull(toString(properties.content_type), '') AS content_type,
        ifNull(toString(properties.content_id), '') AS content_id,
        ifNull(toString(properties.event_phase), '') AS event_phase,
        ifNull(toString(properties.save_state), '') AS save_state,
        ifNull(toString(properties.persistence_status), '') AS persistence_status,
        ifNull(toString(properties.persistence_scope), '') AS persistence_scope,
        ifNull(properties.persisted = true, false) AS persisted,
        toInt(properties.persisted IS NOT NULL) AS persisted_present,
        ifNull(properties.local_persisted = true, false) AS local_persisted,
        ifNull(properties.server_persisted = true, false) AS server_persisted,
        ifNull(toString(properties.cta_kind), '') AS cta_kind,
        ifNull(properties.monetized = true, false) AS monetized,
        ifNull(properties.monetized = false, false) AS explicitly_nonmonetized,
        toFloatOrNull(toString(properties.active_ms)) AS active_ms,
        ifNull(session.$channel_type = 'Organic Search', false) AS organic_search,
        toInt(ifNull(
            properties.internal_traffic = true OR properties.is_preview = true
            OR properties.is_bot = true OR properties.is_headless = true
            OR properties.$internal_or_test_user = true OR properties.$virt_is_bot = true
            OR properties.audience_class IN ('internal', 'preview', 'bot', 'headless'), false
        )) AS known_exclusion,
        toInt(ifNull(
            properties.measurement_version = 2 AND properties.classification_version = 2
            AND properties.audience_class = 'external'
            AND properties.classification_reason = 'production_browser_checks_passed'
            AND properties.internal_traffic = false AND properties.is_preview = false
            AND properties.is_bot = false AND properties.is_headless = false, false
        )) AS verified_external
    FROM events
    WHERE timestamp >= toDateTime('{{scan_start}}', 'UTC')
      AND timestamp < toDateTime('{{observation_end}}', 'UTC')
),
marked AS (
    SELECT *,
        __CONTENT_ID_CASE__ AS expected_content_id,
        if(page_path = '/florida-events/florida-strawberry-festival-2027', 'event', 'guide') AS expected_content_type,
        toInt(event = 'page_visit'
            AND timestamp >= toDateTime('{{effective_start}}', 'UTC')
            AND timestamp < toDateTime('{{cohort_end}}', 'UTC')
            AND measurement_version = '2'
            AND host = 'www.gowayfind.com'
            AND page_path IN (__PAGE_LIST__)
            AND source_canonical = concat('https://www.gowayfind.com', page_path)
            AND visit_id != '') AS cohort_start_row,
        toInt(event = 'page_visit' AND host = 'www.gowayfind.com'
            AND page_path IN (__PAGE_LIST__) AND visit_id != '') AS any_native_start_row,
        if(session_id != '', concat('session:', session_id), concat('event:', event_uuid)) AS session_key
    FROM source_events
),
annotated_session AS (
    SELECT *,
        sum(cohort_start_row) OVER (PARTITION BY page_path, visit_id) AS cohort_start_rows,
        minIf(timestamp, cohort_start_row = 1) OVER (PARTITION BY page_path, visit_id) AS cohort_started_at,
        sum(any_native_start_row) OVER (PARTITION BY page_path, visit_id) AS all_native_start_rows,
        minIf(timestamp, any_native_start_row = 1) OVER (PARTITION BY page_path, visit_id) AS native_started_at,
        maxIf(verified_external, any_native_start_row = 1) OVER (PARTITION BY page_path, visit_id) AS external_at_start,
        minIf(session_id, any_native_start_row = 1) OVER (PARTITION BY page_path, visit_id) AS session_at_start,
        max(known_exclusion) OVER (PARTITION BY session_key) AS session_excluded,
        minIf(timestamp, event = 'content_save' AND event_phase = 'request')
            OVER (PARTITION BY source_canonical, page_path, visit_id, activation_id) AS save_requested_at,
        countIf(event = 'content_save' AND event_phase = 'request')
            OVER (PARTITION BY source_canonical, page_path, visit_id, activation_id) AS save_request_rows,
        minIf(save_state, event = 'content_save' AND event_phase = 'request')
            OVER (PARTITION BY source_canonical, page_path, visit_id, activation_id) AS requested_save_state,
        minIf(content_type, event = 'content_save' AND event_phase = 'request')
            OVER (PARTITION BY source_canonical, page_path, visit_id, activation_id) AS requested_content_type,
        minIf(content_id, event = 'content_save' AND event_phase = 'request')
            OVER (PARTITION BY source_canonical, page_path, visit_id, activation_id) AS requested_content_id,
        minIf(timestamp, event IN ('content_save', 'guide_saved', 'map_open', 'directions',
                'guide_cta_clicked', 'guide_official_link_clicked', 'commerce_cta_clicked'))
            OVER (PARTITION BY source_canonical, page_path, visit_id, activation_id) AS activation_started_at
    FROM marked
),
annotated AS (
    SELECT *, if(visit_id != '', max(session_excluded) OVER (PARTITION BY page_path, visit_id),
        session_excluded) AS visit_excluded
    FROM annotated_session
)""".replace('__PAGE_LIST__', PAGE_LIST).replace('__CONTENT_ID_CASE__', CONTENT_ID_CASE)

META = """'{{period_key}}' AS period_key,
    2 AS measurement_version,
    'UTC' AS timezone,
    toDateTime('{{requested_start}}', 'UTC') AS requested_start_inclusive,
    toDateTime('{{requested_end}}', 'UTC') AS requested_end_exclusive,
    toDateTime('{{effective_start}}', 'UTC') AS effective_v2_start_inclusive,
    toDateTime('{{cohort_end}}', 'UTC') AS cohort_end_exclusive,
    toDateTime('{{cutover}}', 'UTC') AS verified_v2_deploy_cutover,
    toDateTime('{{extracted_at}}', 'UTC') AS extraction_timestamp,
    {{watermark_sql}} AS ingestion_complete_before,
    {{watermark_verified}} AS ingestion_watermark_verified,
    {{requested_days}} AS requested_elapsed_days,
    {{covered_days}} AS v2_covered_elapsed_days,
    {{v2_partial_coverage}} AS v2_partial_coverage,
    toDateTime('{{observation_end}}', 'UTC') AS timing_observation_end_exclusive,
    {{timing_grace}} AS timing_grace_seconds,
    {{save_grace}} AS save_result_grace_seconds,
    {{session_lookback}} AS session_evidence_lookback_seconds,
    {{window_mature}} AS bounded_observation_window_mature"""

NATIVE = """WITH
__SOURCE__,
visit_rows AS (
    SELECT
        source_canonical, page_path, visit_id,
        max(cohort_start_rows) AS cohort_start_rows,
        max(all_native_start_rows) AS all_native_start_rows,
        max(visit_excluded) AS excluded_session,
        max(external_at_start) AS external_at_start,
        min(session_at_start) AS session_at_start,
        maxIf(toInt(organic_search), cohort_start_row = 1) AS organic_search_visit,
        countIf(event IN ('page_exit', 'page_active_time') AND timestamp >= cohort_started_at) AS timing_event_rows,
        uniqExactIf(event_uuid, event IN ('page_exit', 'page_active_time') AND timestamp >= cohort_started_at) AS unique_timing_event_uuids,
        countIf(event = 'page_exit' AND timestamp >= cohort_started_at
            AND active_ms IS NOT NULL AND active_ms >= 0) AS valid_exit_rows,
        countIf(event = 'page_active_time' AND timestamp >= cohort_started_at
            AND active_ms IS NOT NULL AND active_ms >= 0) AS valid_flush_rows,
        maxIf(active_ms, event = 'page_exit' AND timestamp >= cohort_started_at
            AND active_ms IS NOT NULL AND active_ms >= 0) AS cumulative_exit_ms,
        sumIf(active_ms, event = 'page_active_time' AND timestamp >= cohort_started_at
            AND active_ms IS NOT NULL AND active_ms >= 0) AS incremental_flush_ms,
        countIf(event IN ('page_exit', 'page_active_time') AND timestamp >= cohort_started_at
            AND (active_ms IS NULL OR active_ms < 0)) AS invalid_timing_rows,
        countIf(event IN ('page_exit', 'page_active_time')
            AND timestamp >= toDateTime('{{cohort_end}}', 'UTC')
            AND timestamp >= cohort_started_at) AS timing_rows_after_cohort_end,
        countIf(event IN ('page_exit', 'page_active_time') AND timestamp < cohort_started_at) AS timing_rows_before_start
    FROM annotated
    WHERE annotated.cohort_start_rows > 0 AND visit_id != ''
      AND measurement_version = '2' AND host = 'www.gowayfind.com'
      AND source_canonical = concat('https://www.gowayfind.com', page_path)
      AND page_path IN (__PAGE_LIST__)
      AND event IN ('page_visit', 'page_active_time', 'page_exit')
    GROUP BY source_canonical, page_path, visit_id
),
classified_visits AS (
    SELECT *,
        toInt(cohort_start_rows = 1 AND all_native_start_rows = 1) AS eligible,
        if(excluded_session = 1, 'excluded',
            if(external_at_start = 1 AND session_at_start != ''
                AND cohort_start_rows = 1 AND all_native_start_rows = 1,
                'external_reader', 'unknown')) AS audience_class,
        if(timing_event_rows != unique_timing_event_uuids, NULL,
            if(valid_exit_rows > 0, cumulative_exit_ms,
                if(valid_flush_rows > 0, incremental_flush_ms, NULL))) AS observed_active_ms
    FROM visit_rows
),
expanded AS (
    SELECT *, arrayJoin(__VIEWS__) AS audience_view
    FROM classified_visits
),
metrics AS (
    SELECT source_canonical, page_path, audience_view,
        count() AS started_visit_keys_raw,
        countIf(eligible = 1) AS eligible_started_visits,
        countIf(eligible = 0) AS quarantined_ambiguous_visit_keys,
        countIf(eligible = 1 AND observed_active_ms IS NOT NULL) AS visits_with_time_observation,
        countIf(eligible = 1 AND observed_active_ms >= 30000) AS visits_with_30s_observed,
        countIf(eligible = 1 AND organic_search_visit = 1) AS onsite_organic_search_visits,
        countIf(eligible = 1 AND organic_search_visit = 1 AND observed_active_ms >= 30000) AS onsite_organic_visits_with_30s,
        countIf(eligible = 1 AND valid_exit_rows > 0) AS visits_with_cumulative_exit,
        countIf(eligible = 1 AND valid_exit_rows = 0 AND valid_flush_rows > 0) AS visits_using_incremental_fallback,
        countIf(eligible = 1 AND valid_exit_rows = 0) AS visits_still_right_censored,
        sum(invalid_timing_rows) AS invalid_timing_rows,
        sum(timing_event_rows - unique_timing_event_uuids) AS duplicate_timing_uuid_rows,
        sum(timing_rows_before_start) AS timing_rows_before_start,
        sum(timing_rows_after_cohort_end) AS timing_rows_admitted_after_cohort_end,
        sumIf(observed_active_ms, eligible = 1 AND observed_active_ms IS NOT NULL) AS observed_active_ms_lower_bound
    FROM expanded
    WHERE audience_view = 'raw' OR audience_view = audience_class
    GROUP BY source_canonical, page_path, audience_view
),
scaffold AS (
    SELECT arrayJoin([__PAGE_LIST__]) AS page_path, arrayJoin(__VIEWS__) AS audience_view
)
SELECT
    __META__,
    concat('https://www.gowayfind.com', scaffold.page_path) AS source_canonical,
    scaffold.page_path AS page_path,
    scaffold.audience_view AS audience_view,
    ifNull(m.started_visit_keys_raw, 0) AS started_visit_keys_raw,
    ifNull(m.eligible_started_visits, 0) AS eligible_started_visits,
    ifNull(m.quarantined_ambiguous_visit_keys, 0) AS quarantined_ambiguous_visit_keys,
    ifNull(m.visits_with_time_observation, 0) AS visits_with_time_observation,
    ifNull(m.visits_with_30s_observed, 0) AS visits_with_30s_observed,
    ifNull(m.onsite_organic_search_visits, 0) AS onsite_organic_search_visits,
    ifNull(m.onsite_organic_visits_with_30s, 0) AS onsite_organic_visits_with_30s,
    ifNull(m.visits_with_cumulative_exit, 0) AS visits_with_cumulative_exit,
    ifNull(m.visits_using_incremental_fallback, 0) AS visits_using_incremental_fallback,
    ifNull(m.visits_still_right_censored, 0) AS visits_still_right_censored,
    ifNull(m.invalid_timing_rows, 0) AS invalid_timing_rows,
    ifNull(m.duplicate_timing_uuid_rows, 0) AS duplicate_timing_uuid_rows,
    ifNull(m.timing_rows_before_start, 0) AS timing_rows_before_start,
    ifNull(m.timing_rows_admitted_after_cohort_end, 0) AS timing_rows_admitted_after_cohort_end,
    if(m.visits_with_time_observation > 0, m.observed_active_ms_lower_bound, NULL) AS observed_active_ms_lower_bound,
    ifNull(m.eligible_started_visits, 0) / {{covered_days}} AS eligible_visits_per_v2_elapsed_day,
    m.visits_with_30s_observed / nullIf(m.eligible_started_visits, 0) AS engaged_share_lower_bound,
    m.visits_with_30s_observed / nullIf(m.visits_with_time_observation, 0) AS engaged_share_of_observed_visits,
    m.visits_with_time_observation / nullIf(m.eligible_started_visits, 0) AS timing_observation_coverage
FROM scaffold
LEFT JOIN metrics AS m ON scaffold.page_path = m.page_path AND scaffold.audience_view = m.audience_view
ORDER BY page_path, audience_view
LIMIT 100
"""

ACTIONS = """WITH
__SOURCE__,
action_rows AS (
    SELECT *,
        toInt(timestamp >= toDateTime('{{effective_start}}', 'UTC')
            AND timestamp < toDateTime('{{cohort_end}}', 'UTC')) AS event_inside_window,
        toInt(activation_started_at >= toDateTime('{{effective_start}}', 'UTC')
            AND activation_started_at < toDateTime('{{cohort_end}}', 'UTC')
            AND all_native_start_rows = 1 AND activation_started_at >= native_started_at) AS activation_inside_window,
        toInt(save_request_rows = 1
            AND save_requested_at >= toDateTime('{{effective_start}}', 'UTC')
            AND save_requested_at < toDateTime('{{cohort_end}}', 'UTC')
            AND timestamp >= save_requested_at
            AND timestamp < save_requested_at + INTERVAL {{save_grace}} SECOND
            AND save_state = requested_save_state
            AND content_type = requested_content_type
            AND content_id = requested_content_id
            AND content_type = expected_content_type AND content_id = expected_content_id
            AND expected_content_id != ''
            AND all_native_start_rows = 1 AND activation_started_at >= native_started_at) AS save_result_in_grace,
        toInt(content_type = expected_content_type AND content_id = expected_content_id
            AND expected_content_id != '') AS is_pilot_content,
        toInt(cohort_start_rows = 1 AND all_native_start_rows = 1
            AND activation_started_at >= cohort_started_at
            AND activation_started_at < toDateTime('{{cohort_end}}', 'UTC')) AS cohort_eligible
    FROM annotated
    WHERE measurement_version = '2' AND host = 'www.gowayfind.com'
      AND source_canonical = concat('https://www.gowayfind.com', page_path)
      AND page_path IN (__PAGE_LIST__)
      AND visit_id != '' AND activation_id != ''
      AND event IN ('content_save', 'content_save_result', 'guide_saved', 'map_open', 'directions',
          'guide_cta_clicked', 'guide_official_link_clicked', 'commerce_cta_clicked')
),
activation_rows AS (
    SELECT source_canonical, page_path, visit_id, activation_id,
        max(visit_excluded) AS excluded_session,
        max(external_at_start) AS external_at_start,
        min(session_at_start) AS session_at_start,
        max(all_native_start_rows) AS all_native_start_rows,
        max(cohort_eligible) AS cohort_eligible,
        countIf(event_inside_window = 1) AS raw_in_window_events,
        countIf(event_inside_window = 1 AND action_rows.all_native_start_rows > 0
            AND activation_started_at < native_started_at) AS before_start_action_rows,
        countIf(event_inside_window = 1 AND (action_rows.all_native_start_rows != 1
            OR activation_started_at < native_started_at)) AS invalid_action_correlation_rows,
        countIf(event IN ('guide_cta_clicked', 'commerce_cta_clicked') AND event_inside_window = 1
            AND cta_kind = 'official' AND monetized = true) AS official_monetized_contract_rows,
        countIf(event = 'commerce_cta_clicked' AND event_inside_window = 1
            AND (explicitly_nonmonetized = true OR cta_kind = 'official')) AS invalid_commerce_contract_rows,
        countIf(event = 'content_save' AND event_phase = 'request' AND activation_inside_window = 1 AND is_pilot_content = 1) AS save_requests,
        countIf(event = 'content_save' AND event_phase = 'request' AND activation_inside_window = 1 AND is_pilot_content = 1 AND save_state = 'saved') AS saved_requests,
        countIf(event = 'content_save' AND event_phase = 'request' AND activation_inside_window = 1 AND is_pilot_content = 1 AND save_state = 'unsaved') AS unsaved_requests,
        countIf(event = 'content_save' AND event_phase = 'request' AND activation_inside_window = 1 AND is_pilot_content = 0) AS other_content_save_requests,
        countIf(event = 'content_save_result' AND activation_inside_window = 1 AND is_pilot_content = 0) AS other_content_save_results,
        uniqExactIf(concat(save_state, '|', persistence_status, '|', persistence_scope, '|', toString(persisted)),
            event = 'content_save_result' AND event_phase = 'result' AND save_result_in_grace = 1) AS result_outcomes,
        countIf(event = 'content_save_result' AND event_phase = 'result' AND save_result_in_grace = 1
            AND save_state = 'saved' AND persistence_status = 'confirmed' AND persisted = true
            AND persistence_scope = 'server' AND server_persisted = true) AS saved_server_results,
        countIf(event = 'content_save_result' AND event_phase = 'result' AND save_result_in_grace = 1
            AND save_state = 'saved' AND persistence_status = 'confirmed' AND persisted = true
            AND persistence_scope = 'local' AND local_persisted = true) AS saved_local_results,
        countIf(event = 'content_save_result' AND event_phase = 'result' AND save_result_in_grace = 1
            AND save_state = 'unsaved' AND persistence_status = 'confirmed' AND persisted = true
            AND persistence_scope = 'server' AND server_persisted = true) AS unsaved_server_results,
        countIf(event = 'content_save_result' AND event_phase = 'result' AND save_result_in_grace = 1
            AND save_state = 'unsaved' AND persistence_status = 'confirmed' AND persisted = true
            AND persistence_scope = 'local' AND local_persisted = true) AS unsaved_local_results,
        countIf(event = 'content_save_result' AND event_phase = 'result' AND save_result_in_grace = 1
            AND persistence_status = 'failed' AND persisted = false AND persisted_present = 1) AS failed_results,
        countIf(event = 'content_save_result' AND event_phase = 'result' AND save_result_in_grace = 1
            AND (persisted_present = 0 OR NOT (
                (persistence_status = 'failed' AND persisted = false)
                OR (persistence_status = 'confirmed' AND persisted = true
                    AND ((persistence_scope = 'server' AND server_persisted = true)
                        OR (persistence_scope = 'local' AND local_persisted = true)))))) AS invalid_persistence_contract_results,
        countIf(event = 'content_save_result' AND save_result_in_grace = 0 AND is_pilot_content = 1) AS unmatched_late_or_conflicting_results,
        countIf(event = 'map_open' AND activation_inside_window = 1) AS map_open_rows,
        countIf(event = 'directions' AND activation_inside_window = 1) AS directions_rows,
        countIf(event = 'guide_cta_clicked' AND cta_kind = 'map' AND activation_inside_window = 1) AS guide_cta_map_rows,
        countIf(event = 'guide_cta_clicked' AND cta_kind = 'directions' AND activation_inside_window = 1) AS guide_cta_directions_rows,
        countIf(event = 'guide_cta_clicked' AND cta_kind = 'official' AND explicitly_nonmonetized = true
            AND activation_inside_window = 1) AS official_planning_rows,
        countIf(event = 'guide_cta_clicked' AND monetized = true AND cta_kind != 'official'
            AND activation_inside_window = 1) AS monetized_guide_cta_rows,
        countIf(event = 'commerce_cta_clicked' AND monetized = true AND cta_kind != 'official'
            AND activation_inside_window = 1) AS commerce_cta_rows,
        countIf(event = 'guide_official_link_clicked' AND activation_inside_window = 1) AS legacy_official_rows,
        countIf(event = 'guide_saved' AND activation_inside_window = 1) AS legacy_guide_saved_rows
    FROM action_rows
    GROUP BY source_canonical, page_path, visit_id, activation_id
),
classified_activations AS (
    SELECT *,
        if(excluded_session = 1, 'excluded',
            if(external_at_start = 1 AND session_at_start != '' AND all_native_start_rows = 1,
                'external_reader', 'unknown')) AS audience_class,
        toInt(save_requests = 1 AND result_outcomes = 1 AND invalid_persistence_contract_results = 0) AS unambiguous_save_result
    FROM activation_rows
    WHERE raw_in_window_events > 0
),
expanded AS (
    SELECT *, arrayJoin(__VIEWS__) AS audience_view
    FROM classified_activations
),
metrics AS (
    SELECT source_canonical, page_path, audience_view,
        sum(raw_in_window_events) AS raw_correlated_action_events,
        sum(before_start_action_rows) AS before_start_action_rows,
        sum(invalid_action_correlation_rows) AS invalid_action_correlation_rows,
        sum(official_monetized_contract_rows) AS official_monetized_contract_rows,
        sum(invalid_commerce_contract_rows) AS invalid_commerce_contract_rows,
        countIf(saved_requests > 0) AS save_requested_activations,
        countIf(unsaved_requests > 0) AS unsave_requested_activations,
        countIf(unambiguous_save_result = 1 AND saved_server_results > 0) AS saved_server_activations,
        countIf(unambiguous_save_result = 1 AND saved_local_results > 0) AS saved_local_activations,
        countIf(unambiguous_save_result = 1 AND unsaved_server_results > 0) AS unsaved_server_activations,
        countIf(unambiguous_save_result = 1 AND unsaved_local_results > 0) AS unsaved_local_activations,
        countIf(unambiguous_save_result = 1 AND failed_results > 0) AS persistence_failed_activations,
        countIf(save_requests > 0 AND result_outcomes = 0) AS pending_or_unobserved_save_results,
        countIf(save_requests > 1 OR result_outcomes > 1) AS ambiguous_save_activations,
        sum(other_content_save_requests) AS other_content_save_request_rows,
        sum(other_content_save_results) AS other_content_save_result_rows,
        sum(invalid_persistence_contract_results) AS invalid_persistence_contract_result_rows,
        sum(unmatched_late_or_conflicting_results) AS unmatched_late_or_conflicting_result_rows,
        countIf(map_open_rows > 0) AS generic_map_open_activations,
        countIf(directions_rows > 0) AS explicit_directions_activations,
        countIf(guide_cta_map_rows > 0) AS guide_cta_map_activations,
        countIf(guide_cta_directions_rows > 0) AS guide_cta_directions_activations,
        countIf(official_planning_rows > 0) AS official_nonmonetized_planning_activations,
        countIf(monetized_guide_cta_rows > 0) AS monetized_guide_cta_activations,
        countIf(commerce_cta_rows > 0) AS commerce_cta_activations,
        countIf(monetized_guide_cta_rows > 0 AND commerce_cta_rows > 0) AS monetized_guide_commerce_overlap_activations,
        countIf(legacy_official_rows > 0) AS legacy_guide_official_link_activations,
        countIf(legacy_guide_saved_rows > 0) AS legacy_guide_saved_activations,
        uniqExactIf(visit_id, cohort_eligible = 1 AND unambiguous_save_result = 1
            AND (saved_server_results > 0 OR saved_local_results > 0)) AS cohort_visits_with_persisted_save,
        uniqExactIf(visit_id, cohort_eligible = 1 AND directions_rows > 0) AS cohort_visits_with_explicit_directions,
        uniqExactIf(visit_id, cohort_eligible = 1 AND monetized_guide_cta_rows > 0) AS cohort_visits_with_monetized_guide_cta
    FROM expanded
    WHERE audience_view = 'raw' OR audience_view = audience_class
    GROUP BY source_canonical, page_path, audience_view
)
SELECT
    __META__,
    source_canonical, page_path, audience_view,
    raw_correlated_action_events,
    before_start_action_rows, invalid_action_correlation_rows,
    official_monetized_contract_rows, invalid_commerce_contract_rows,
    save_requested_activations, unsave_requested_activations,
    saved_server_activations, saved_local_activations,
    unsaved_server_activations, unsaved_local_activations,
    persistence_failed_activations, pending_or_unobserved_save_results,
    ambiguous_save_activations, unmatched_late_or_conflicting_result_rows,
    other_content_save_request_rows, other_content_save_result_rows, invalid_persistence_contract_result_rows,
    generic_map_open_activations, explicit_directions_activations,
    guide_cta_map_activations, guide_cta_directions_activations,
    official_nonmonetized_planning_activations,
    monetized_guide_cta_activations, commerce_cta_activations,
    monetized_guide_commerce_overlap_activations,
    legacy_guide_official_link_activations, legacy_guide_saved_activations,
    cohort_visits_with_persisted_save,
    cohort_visits_with_explicit_directions,
    cohort_visits_with_monetized_guide_cta,
    (saved_server_activations + saved_local_activations) / {{covered_days}} AS persisted_saves_per_v2_elapsed_day,
    explicit_directions_activations / {{covered_days}} AS explicit_directions_per_v2_elapsed_day,
    monetized_guide_cta_activations / {{covered_days}} AS monetized_guide_cta_per_v2_elapsed_day
FROM metrics
ORDER BY page_path, audience_view
LIMIT 100
"""

QUALITY = """WITH
__SOURCE__
SELECT
    __META__,
    page_path, event,
    count() AS raw_v2_event_rows,
    uniqExact(event_uuid) AS unique_event_uuids,
    countIf(source_canonical != concat('https://www.gowayfind.com', page_path)) AS invalid_canonical_rows,
    countIf(visit_id = '') AS missing_visit_id_rows,
    countIf(event NOT IN ('page_visit', 'page_active_time', 'page_exit', '$pageview', 'guide_impression', 'guide_cta_impression')
        AND activation_id = '') AS missing_action_activation_id_rows,
    countIf(session_id = '') AS missing_session_id_rows,
    countIf(verified_external = 1) AS declared_verified_external_rows,
    countIf(known_exclusion = 1 OR visit_excluded = 1) AS rows_with_exclusion_evidence,
    countIf(verified_external = 0 AND known_exclusion = 0 AND visit_excluded = 0) AS unclassified_rows,
    countIf(event = 'page_visit' AND cohort_start_rows > 1) AS duplicate_or_reused_visit_start_rows,
    countIf(event IN ('page_active_time', 'page_exit') AND (active_ms IS NULL OR active_ms < 0)) AS invalid_active_ms_rows,
    countIf(event = 'content_save_result' AND (save_request_rows != 1
        OR save_state NOT IN ('saved', 'unsaved')
        OR persistence_status NOT IN ('confirmed', 'failed')
        OR event_phase != 'result')) AS invalid_save_result_contract_rows,
    countIf(event IN ('content_save', 'content_save_result')
        AND (content_type != expected_content_type OR content_id != expected_content_id)) AS other_content_save_rows,
    countIf(event = 'guide_cta_clicked' AND cta_kind = 'official' AND monetized = true) AS official_monetized_contract_violations
FROM annotated
WHERE timestamp >= toDateTime('{{effective_start}}', 'UTC')
  AND timestamp < toDateTime('{{cohort_end}}', 'UTC')
  AND measurement_version = '2' AND host = 'www.gowayfind.com'
  AND page_path IN (__PAGE_LIST__)
GROUP BY page_path, event
ORDER BY page_path, event
LIMIT 500
"""

def template(text):
    return text.replace('__SOURCE__', SOURCE).replace('__PAGE_LIST__', PAGE_LIST).replace('__VIEWS__', VIEWS).replace('__META__', META)

QUERIES = {
    '01-native-visits-v2.hogql': template(NATIVE),
    '02-action-series-v2.hogql': template(ACTIONS),
    '03-event-quality-v2.hogql': template(QUALITY),
}

def dt(s):
    if not isinstance(s, str):
        raise ValueError('UTC timestamp must be a string')
    value = datetime.fromisoformat(s.replace('Z', '+00:00'))
    if value.utcoffset() != timedelta(0):
        raise ValueError('Timestamp must explicitly identify UTC')
    return value.astimezone(timezone.utc)

def stamp(d):
    return d.strftime('%Y-%m-%d %H:%M:%S')

def render_values(config, period_key):
    cutover = config.get('v2_deploy_cutover_utc')
    if not cutover or not config.get('v2_deploy_evidence'):
        raise ValueError('STOP: verified production v2 cutover timestamp and deployment evidence are required; v2 is not deployed in this package')
    if not config.get('extraction_timestamp_utc'):
        raise ValueError('STOP: explicit extraction_timestamp_utc is required')
    start = dt(config['windows'][period_key]['start'])
    end = dt(config['windows'][period_key]['end_exclusive'])
    cutover_dt = dt(cutover)
    extracted_at = dt(config['extraction_timestamp_utc'])
    effective_start = max(start, cutover_dt)
    cohort_end = min(end, extracted_at)
    if effective_start >= cohort_end:
        raise ValueError('STOP: no deployed v2 coverage in this period; use frozen v1 and label v2 Not available')
    watermark = config.get('ingestion_complete_before_utc')
    watermark_dt = dt(watermark) if watermark else None
    verified = bool(watermark_dt and config.get('ingestion_watermark_evidence'))
    if watermark_dt and not verified:
        raise ValueError('STOP: an ingestion watermark requires evidence; max(event.timestamp) is not proof of completeness')
    if watermark_dt and watermark_dt > extracted_at:
        raise ValueError('STOP: ingestion watermark cannot be later than extraction')
    timing_grace = int(config['native_timing_grace_seconds'])
    save_grace = int(config['save_result_grace_seconds'])
    session_lookback = int(config['session_evidence_lookback_seconds'])
    if timing_grace != 86400 or save_grace != 300 or session_lookback != 86400:
        raise ValueError('STOP: observation policy changed; version the definition before changing grace/lookback')
    observation_end = min(end + timedelta(seconds=timing_grace), extracted_at)
    scan_start = effective_start - timedelta(seconds=session_lookback)
    mature = verified and cohort_end == end and watermark_dt >= end + timedelta(seconds=timing_grace)
    return {
        'period_key': period_key,
        'requested_start': stamp(start), 'requested_end': stamp(end),
        'effective_start': stamp(effective_start), 'cohort_end': stamp(cohort_end),
        'cutover': stamp(cutover_dt), 'extracted_at': stamp(extracted_at),
        'scan_start': stamp(scan_start), 'observation_end': stamp(observation_end),
        'watermark_sql': "toDateTime('" + stamp(watermark_dt) + "', 'UTC')" if verified else 'NULL',
        'watermark_verified': int(verified),
        'requested_days': (end-start).total_seconds()/86400,
        'covered_days': (cohort_end-effective_start).total_seconds()/86400,
        'v2_partial_coverage': int(effective_start != start or cohort_end != end),
        'timing_grace': timing_grace, 'save_grace': save_grace, 'session_lookback': session_lookback,
        'window_mature': int(mature),
    }

def render(sql, values):
    for key, value in values.items():
        sql = sql.replace('{{' + key + '}}', str(value))
    if re.search(r'\{\{.*?\}\}', sql):
        raise ValueError('Unresolved SQL parameter')
    return sql.rstrip() + '\n'

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--templates', action='store_true')
    p.add_argument('--config', type=Path, default=ROOT/'query_config.json')
    p.add_argument('--period', default='onsite_postlaunch_42_elapsed_days')
    p.add_argument('--out', type=Path)
    args = p.parse_args()
    out = args.out or (ROOT/'queries' if args.templates else ROOT/'rendered'/args.period)
    if args.templates:
        out.mkdir(parents=True, exist_ok=True)
        for name, sql in QUERIES.items():
            (out/name).write_text(sql)
        print(json.dumps({'mode': 'candidate_templates', 'files': list(QUERIES), 'cutover': None}))
        return
    config = json.loads(args.config.read_text())
    values = render_values(config, args.period)
    out.mkdir(parents=True, exist_ok=True)
    for name, sql in QUERIES.items():
        (out/name).write_text(render(sql, values))
    (out/'extraction-manifest.json').write_text(json.dumps({'project_id': config['project_id'], 'parameters': values, 'deployment_evidence': config['v2_deploy_evidence'], 'watermark_evidence': config.get('ingestion_watermark_evidence'), 'warning': 'Query execution results must be saved separately; this renderer does not execute SQL'}, indent=2)+'\n')
    print(json.dumps({'mode': 'rendered', 'out': str(out), 'files': list(QUERIES)}))

if __name__ == '__main__':
    main()
