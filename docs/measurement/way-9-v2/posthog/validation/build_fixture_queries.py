#!/usr/bin/env python3
"""Synthetic SQL semantics validation; fixture dates ARE NOT a deployment date."""
import json
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import build_queries as b

values = {
    'period_key': 'SYNTHETIC_FIXTURE_NOT_PRODUCTION',
    'requested_start': '2026-12-01 00:00:00', 'requested_end': '2026-12-02 00:00:00',
    'effective_start': '2026-12-01 00:00:00', 'cohort_end': '2026-12-02 00:00:00',
    'cutover': '2026-12-01 00:00:00', 'extracted_at': '2026-12-03 00:00:00',
    'scan_start': '2026-11-30 00:00:00', 'observation_end': '2026-12-03 00:00:00',
    'watermark_sql': "toDateTime('2026-12-03 00:00:00', 'UTC')", 'watermark_verified': 1,
    'requested_days': 1, 'covered_days': 1, 'v2_partial_coverage': 0,
    'timing_grace': 86400, 'save_grace': 300, 'session_lookback': 86400, 'window_mature': 1,
}
path = b.PATHS[0]
defaults = dict(event_uuid='', event='', timestamp='', host='www.gowayfind.com', page_path=path,
    source_canonical='https://www.gowayfind.com'+path, visit_id='', session_id='', activation_id='',
    measurement_version='2', classification_version='2', declared_audience='external',
    classification_reason='production_browser_checks_passed', content_type='', content_id='guide:'+path.split('/')[-1], event_phase='', save_state='',
    persistence_status='', persistence_scope='', persisted=0, persisted_present=1, local_persisted=0, server_persisted=0,
    cta_kind='', monetized=0, explicitly_nonmonetized=0, active_ms=None, organic_search=0,
    known_exclusion=0, verified_external=1)
rows = []
def event(vid, name, at, **kwargs):
    row = {**defaults, 'event_uuid': f'fixture-{len(rows):03d}', 'event': name, 'timestamp': at,
           'visit_id': vid, 'session_id': 's-'+vid, **kwargs}
    rows.append(row)

event('a','page_visit','2026-12-01 23:59:50',organic_search=1)
event('a','page_active_time','2026-12-01 23:59:59',active_ms=20000)
event('a','page_active_time','2026-12-02 00:00:10',active_ms=15000)
event('a','page_exit','2026-12-02 00:00:15',active_ms=35000)
event('b','page_visit','2026-12-02 00:00:05')
event('b','page_exit','2026-12-02 00:00:50',active_ms=45000)
event('c','page_visit','2026-12-01 12:00:00')
event('c','page_active_time','2026-12-01 12:01:00',active_ms=20000)
event('d','page_visit','2026-12-01 13:00:00',verified_external=0,declared_audience='unknown',classification_reason='auth_or_storage_unverified')
event('d','page_active_time','2026-12-01 13:01:00',active_ms=31000,verified_external=0,declared_audience='unknown')
event('e','page_visit','2026-12-01 14:00:00')
event('e','page_exit','2026-12-01 14:01:00',active_ms=60000)
event('other-page','page_visit','2026-12-01 14:02:00',session_id='s-e',page_path='/about',source_canonical='https://www.gowayfind.com/about',known_exclusion=1,verified_external=0,declared_audience='internal')
event('f','page_visit','2026-12-01 15:00:00')
event('f','page_visit','2026-12-02 01:00:00')
event('f','page_exit','2026-12-02 01:01:00',active_ms=60000)
event('g','page_visit','2026-12-01 16:00:00')
event('a','content_save','2026-12-01 23:59:58',activation_id='save-local',content_type='guide',event_phase='request',save_state='saved',persistence_status='pending',persistence_scope='pending')
event('a','content_save_result','2026-12-02 00:00:02',activation_id='save-local',content_type='guide',event_phase='result',save_state='saved',persisted=1,local_persisted=1,persistence_status='confirmed',persistence_scope='local')
event('a','content_save_result','2026-12-02 00:00:02',activation_id='save-local',content_type='guide',event_phase='result',save_state='saved',persisted=1,local_persisted=1,persistence_status='confirmed',persistence_scope='local')
event('a','content_save','2026-12-01 23:59:55',activation_id='unsave-server',content_type='guide',event_phase='request',save_state='unsaved',persistence_status='pending',persistence_scope='pending')
event('a','content_save_result','2026-12-01 23:59:56',activation_id='unsave-server',content_type='guide',event_phase='result',save_state='unsaved',persisted=1,local_persisted=1,server_persisted=1,persistence_status='confirmed',persistence_scope='server')
event('a','content_save','2026-12-01 23:59:57',activation_id='save-failed',content_type='guide',event_phase='request',save_state='saved',persistence_status='pending',persistence_scope='pending')
event('a','content_save_result','2026-12-02 00:00:01',activation_id='save-failed',content_type='guide',event_phase='result',save_state='saved',persisted=0,local_persisted=1,server_persisted=0,persistence_status='failed',persistence_scope='server')
event('a','content_save','2026-12-01 23:59:59',activation_id='save-pending',content_type='guide',event_phase='request',save_state='saved',persistence_status='pending',persistence_scope='pending')
event('a','directions','2026-12-01 23:59:51',activation_id='dir')
event('a','map_open','2026-12-01 23:59:52',activation_id='map')
event('a','guide_cta_clicked','2026-12-01 23:59:53',activation_id='cta-dir',cta_kind='directions',explicitly_nonmonetized=1)
event('a','guide_cta_clicked','2026-12-01 23:59:54',activation_id='official',cta_kind='official',explicitly_nonmonetized=1)
event('a','guide_cta_clicked','2026-12-01 23:59:59',activation_id='paid',cta_kind='ticket',monetized=1)
event('a','commerce_cta_clicked','2026-12-01 23:59:59',activation_id='paid',cta_kind='ticket',monetized=1)
event('a','content_save','2026-12-01 23:59:51',activation_id='other-guide',content_type='guide',content_id='guide:not-this-article',event_phase='request',save_state='saved',persistence_status='pending',persistence_scope='pending')
event('a','content_save_result','2026-12-01 23:59:52',activation_id='other-guide',content_type='guide',content_id='guide:not-this-article',event_phase='result',save_state='saved',persisted=1,local_persisted=1,persistence_status='confirmed',persistence_scope='local')
event('a','guide_cta_clicked','2026-12-01 23:59:59',activation_id='invalid-official',cta_kind='official',monetized=1)
event('a','commerce_cta_clicked','2026-12-01 23:59:59',activation_id='invalid-official',cta_kind='official',monetized=1)
event('e','directions','2026-12-01 14:03:00',session_id='s-e-rotated-clean',activation_id='tainted-visit-directions')
event('g','directions','2026-12-01 15:59:59',activation_id='impossible-before-start')
event('','page_visit','2026-12-01 10:00:00',session_id='missing-id-internal',known_exclusion=1,verified_external=0,declared_audience='internal')
event('','page_visit','2026-12-01 11:00:00',session_id='missing-id-external',known_exclusion=0,verified_external=1,declared_audience='external')

def literal(value, key):
    if key == 'timestamp':
        return "toDateTime('" + value + "', 'UTC')"
    if value is None:
        return 'NULL'
    if isinstance(value, (int,float)):
        return str(value)
    return "'" + value.replace("'", "''") + "'"
fixture_source = 'source_events AS (\n' + '\nUNION ALL\n'.join(
    'SELECT ' + ', '.join(literal(r[k],k)+' AS '+k for k in defaults) for r in rows
) + '\n),\n' + b.SOURCE[b.SOURCE.index('marked AS ('):]

out = ROOT/'validation'
for name, sql in b.QUERIES.items():
    fixture_sql = b.render(sql.replace(b.SOURCE,fixture_source),values)
    if name.startswith('01-'):
        fixture_sql = fixture_sql.replace('ORDER BY page_path, audience_view', "WHERE scaffold.page_path = '"+path+"'\nORDER BY page_path, audience_view")
    (out/('fixture-'+name)).write_text('-- SYNTHETIC CONSTANT ROWS ONLY. Fixture cutover is NOT a real v2 deployment.\n'+fixture_sql)

compile_values = {**values, 'period_key':'SCHEMA_COMPILATION_ONLY_NOT_MEASUREMENT',
    'scan_start':'2026-12-01 00:00:00', 'observation_end':'2026-12-01 00:01:00',
    'cohort_end':'2026-12-01 00:01:00', 'extracted_at':'2026-12-01 00:01:00',
    'watermark_sql':'NULL', 'watermark_verified':0, 'window_mature':0, 'covered_days':1/1440}
for name, sql in b.QUERIES.items():
    (out/('compile-'+name)).write_text('-- SCHEMA COMPILATION ONLY; do not report resulting zero scaffolds as deployed v2 measurements.\n'+b.render(sql,compile_values))
(out/'fixture-input.json').write_text(json.dumps({'warning':'Synthetic rows only. No real deploy date.','parameters':values,'rows':rows},indent=2)+'\n')
print(json.dumps({'synthetic_rows':len(rows),'queries':6,'production_cutover_config':None}))
