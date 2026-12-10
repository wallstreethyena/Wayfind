-- Truthful partner tap counting & robot-spike filtering across all click tables
-- (wf_viator_clicks, wf_affiliate_clicks, wf_tp_clicks).
--
-- Raw click rows are NEVER deleted or modified: every issued click_token stays
-- intact so any partner sale or booking can still join its original click.
-- These read-only views classify each row with not_counted_reason (null = real
-- counted partner tap) and expose filtered counts transparently for audit:
--
--   wf_viator_click_quality / wf_viator_clicks_counted
--     - synthetic_fixture:       deterministic test/QA fixture rows
--     - burst:                   multi-offer sweep (>=3 distinct offers in a
--                                <=15s-gap run, or adjacent different offers <2s)
--     - unattached_offer_spike:  row has NO attached visitor identity
--                                (visitor_context_hash, gclid, gbraid, wbraid
--                                all NULL) AND sits inside a single-offer
--                                unattached spike:
--                                  (a) >=10 unattached rows on that offer inside
--                                      [clicked_at - 1h, clicked_at + 1h] AND
--                                      unattached share >=80% over +/-12h, OR
--                                  (b) >=25 unattached rows on that offer inside
--                                      [clicked_at - 12h, clicked_at + 12h] AND
--                                      unattached share >=85% over +/-12h, OR
--                                  (c) >=5 unattached rows on that exact offer
--                                      in one <=15s-gap run.
--                                Attached visitors and normal/viral mixed-cookie
--                                tours are never excluded by this rule.
--     - repeat:                  same provider + offer_id + surface within 5s
--
--   wf_tp_click_quality / wf_tp_clicks_counted
--     - synthetic_fixture, burst, same_offer_burst (>=10 same-offer hits in a
--       <=15s-gap run), repeat (<5s)
--
--   wf_affiliate_click_quality / wf_affiliate_clicks_counted
--     - preserves all existing columns and burst/repeat rules from
--       20261209150000_wf_affiliate_clicks_counted.sql, adding synthetic_fixture
--       and same_offer_burst (>=10 same-offer hits in a <=15s-gap run).
--
--   wf_partner_clicks_audit / wf_partner_clicks_counted
--     - unified cross-partner read-only views over all three click tables.
--
-- Additive, read-only views only; all views are security_invoker = true and
-- restricted to service_role (zero anon/authenticated/public access).
--
-- Rollback:
--   drop view if exists public.wf_partner_clicks_counted;
--   drop view if exists public.wf_partner_clicks_audit;
--   drop view if exists public.wf_viator_clicks_counted;
--   drop view if exists public.wf_viator_click_quality;
--   drop view if exists public.wf_tp_clicks_counted;
--   drop view if exists public.wf_tp_click_quality;
--   -- (and re-run 20261209150000_wf_affiliate_clicks_counted.sql for prior
--   --  wf_affiliate_click_quality / wf_affiliate_clicks_counted definitions)

create or replace view public.wf_viator_click_quality
with (security_invoker = true) as
with base as (
  select
    k.click_token,
    k.client_click_id,
    k.visitor_context_hash,
    k.provider,
    k.offer_id,
    k.page_key,
    k.surface,
    k.content_id,
    k.placement_campaign,
    k.attributed_campaign,
    k.destination_host,
    k.clicked_at,
    k.expires_at,
    (
      k.visitor_context_hash is not null
      or k.gclid is not null
      or k.gbraid is not null
      or k.wbraid is not null
    ) as has_visitor,
    (
      upper(k.offer_id) = '1234P5'
      or lower(k.surface) = 'qa'
      or k.offer_id ~* '^(guardtest|fixture|test_offer)[-_]'
      or k.placement_campaign ~* '(^|-)1234p5$|guardtest'
      or coalesce(k.content_id, '') ~* '^(guardtest|claude-verify|codex-verify|synthetic-probe)'
    ) as is_synthetic
  from public.wf_viator_clicks k
), ordered as (
  select
    b.*,
    lag(b.clicked_at) over (
      partition by b.provider, b.offer_id, coalesce(b.surface, '')
      order by b.clicked_at, b.click_token
    ) as prev_same_at,
    lag(b.clicked_at) over (order by b.clicked_at, b.click_token) as prev_any_at,
    lag(b.offer_id) over (order by b.clicked_at, b.click_token) as prev_any_offer,
    lead(b.clicked_at) over (order by b.clicked_at, b.click_token) as next_any_at,
    lead(b.offer_id) over (order by b.clicked_at, b.click_token) as next_any_offer,
    count(*) filter (where not b.has_visitor and not b.is_synthetic) over (
      partition by b.offer_id
      order by b.clicked_at
      range between interval '1 hour' preceding and interval '1 hour' following
    ) as unattached_2h,
    count(*) filter (where not b.has_visitor and not b.is_synthetic) over (
      partition by b.offer_id
      order by b.clicked_at
      range between interval '12 hours' preceding and interval '12 hours' following
    ) as unattached_24h,
    count(*) filter (where not b.is_synthetic) over (
      partition by b.offer_id
      order by b.clicked_at
      range between interval '12 hours' preceding and interval '12 hours' following
    ) as total_24h
  from base b
), runs as (
  select
    o.*,
    sum(case when o.prev_any_at is null or o.clicked_at - o.prev_any_at > interval '15 seconds' then 1 else 0 end)
      over (order by o.clicked_at, o.click_token rows between unbounded preceding and current row) as run_id
  from ordered o
), run_stats as (
  select
    r.run_id,
    count(distinct r.offer_id) filter (where not r.is_synthetic) as run_offers
  from runs r
  group by r.run_id
), run_same_stats as (
  select
    r.run_id,
    r.offer_id,
    count(*) filter (where not r.has_visitor and not r.is_synthetic) as run_unattached_same
  from runs r
  group by r.run_id, r.offer_id
), classified as (
  select
    r.*,
    rs.run_offers,
    rss.run_unattached_same,
    case
      when r.is_synthetic then 'synthetic_fixture'
      when rs.run_offers >= 3
        or (r.prev_any_at is not null and r.prev_any_offer <> r.offer_id and r.clicked_at - r.prev_any_at < interval '2 seconds')
        or (r.next_any_at is not null and r.next_any_offer <> r.offer_id and r.next_any_at - r.clicked_at < interval '2 seconds')
        then 'burst'
      when (not r.has_visitor)
        and (
          (r.unattached_2h >= 10 and r.total_24h > 0 and (r.unattached_24h::numeric / r.total_24h::numeric) >= 0.80)
          or (r.unattached_24h >= 25 and r.total_24h > 0 and (r.unattached_24h::numeric / r.total_24h::numeric) >= 0.85)
          or rss.run_unattached_same >= 5
        )
        then 'unattached_offer_spike'
      when r.prev_same_at is not null and r.clicked_at - r.prev_same_at < interval '5 seconds'
        then 'repeat'
      else null
    end as not_counted_reason
  from runs r
  join run_stats rs on rs.run_id = r.run_id
  join run_same_stats rss on rss.run_id = r.run_id and rss.offer_id = r.offer_id
)
select
  c.click_token,
  c.client_click_id,
  c.visitor_context_hash,
  c.provider,
  c.offer_id,
  c.page_key,
  c.surface,
  c.content_id,
  c.placement_campaign,
  c.attributed_campaign,
  c.destination_host,
  c.clicked_at,
  c.expires_at,
  c.has_visitor,
  c.not_counted_reason,
  (c.not_counted_reason is null) as counted
from classified c;

create or replace view public.wf_viator_clicks_counted
with (security_invoker = true) as
select
  q.click_token,
  q.client_click_id,
  q.visitor_context_hash,
  q.provider,
  q.offer_id,
  q.page_key,
  q.surface,
  q.content_id,
  q.placement_campaign,
  q.attributed_campaign,
  q.destination_host,
  q.clicked_at,
  q.expires_at,
  q.has_visitor
from public.wf_viator_click_quality q
where q.not_counted_reason is null;

create or replace view public.wf_tp_click_quality
with (security_invoker = true) as
with base as (
  select
    k.*,
    k.provider || ':' || k.offer_id as offer_key,
    (
      lower(coalesce(k.surface, '')) = 'qa'
      or k.offer_id ~* '^(1234p5|guardtest|fixture|test_offer)'
      or coalesce(k.content_id, '') ~* '^(guardtest|claude-verify|codex-verify|synthetic-probe)'
    ) as is_synthetic
  from public.wf_tp_clicks k
), ordered as (
  select
    b.*,
    lag(b.clicked_at) over (
      partition by b.provider, b.offer_id, coalesce(b.surface, '')
      order by b.clicked_at, b.click_token
    ) as prev_same_at,
    lag(b.clicked_at) over (order by b.clicked_at, b.click_token) as prev_any_at,
    lag(b.offer_key) over (order by b.clicked_at, b.click_token) as prev_any_offer,
    lead(b.clicked_at) over (order by b.clicked_at, b.click_token) as next_any_at,
    lead(b.offer_key) over (order by b.clicked_at, b.click_token) as next_any_offer
  from base b
), runs as (
  select
    o.*,
    sum(case when o.prev_any_at is null or o.clicked_at - o.prev_any_at > interval '15 seconds' then 1 else 0 end)
      over (order by o.clicked_at, o.click_token rows between unbounded preceding and current row) as run_id
  from ordered o
), run_stats as (
  select
    r.run_id,
    count(distinct r.offer_key) filter (where not r.is_synthetic) as run_offers
  from runs r
  group by r.run_id
), run_same_stats as (
  select
    r.run_id,
    r.offer_key,
    count(*) filter (where not r.is_synthetic) as run_same_offer
  from runs r
  group by r.run_id, r.offer_key
), classified as (
  select
    r.*,
    case
      when r.is_synthetic then 'synthetic_fixture'
      when rs.run_offers >= 3
        or (r.prev_any_at is not null and r.prev_any_offer <> r.offer_key and r.clicked_at - r.prev_any_at < interval '2 seconds')
        or (r.next_any_at is not null and r.next_any_offer <> r.offer_key and r.next_any_at - r.clicked_at < interval '2 seconds')
        then 'burst'
      when rss.run_same_offer >= 10 then 'same_offer_burst'
      when r.prev_same_at is not null and r.clicked_at - r.prev_same_at < interval '5 seconds'
        then 'repeat'
      else null
    end as not_counted_reason
  from runs r
  join run_stats rs on rs.run_id = r.run_id
  join run_same_stats rss on rss.run_id = r.run_id and rss.offer_key = r.offer_key
)
select
  c.click_token,
  c.network,
  c.provider,
  c.campaign_id,
  c.offer_id,
  c.content_id,
  c.surface,
  c.client_click_id,
  c.clicked_at,
  c.expires_at,
  c.created_at,
  c.not_counted_reason,
  (c.not_counted_reason is null) as counted
from classified c;

create or replace view public.wf_tp_clicks_counted
with (security_invoker = true) as
select
  q.click_token,
  q.network,
  q.provider,
  q.campaign_id,
  q.offer_id,
  q.content_id,
  q.surface,
  q.client_click_id,
  q.clicked_at,
  q.expires_at,
  q.created_at
from public.wf_tp_click_quality q
where q.not_counted_reason is null;

create or replace view public.wf_affiliate_click_quality
with (security_invoker = true) as
with base as (
  select
    k.*,
    k.provider || ':' || k.offer_id as offer_key,
    (
      lower(coalesce(k.surface, '')) = 'qa'
      or k.offer_id ~* '^(guardtest|fixture|test_offer)[-_]'
      or coalesce(k.content_id, '') ~* '^(guardtest|claude-verify|codex-verify|synthetic-probe)'
    ) as is_synthetic
  from public.wf_affiliate_clicks k
), ordered as (
  select
    b.*,
    lag(b.clicked_at) over (
      partition by b.provider, b.offer_id, coalesce(b.surface, '')
      order by b.clicked_at, b.click_token
    ) as prev_same_at,
    lag(b.clicked_at) over (order by b.clicked_at, b.click_token) as prev_any_at,
    lag(b.offer_key) over (order by b.clicked_at, b.click_token) as prev_any_offer,
    lead(b.clicked_at) over (order by b.clicked_at, b.click_token) as next_any_at,
    lead(b.offer_key) over (order by b.clicked_at, b.click_token) as next_any_offer
  from base b
), runs as (
  select
    o.*,
    sum(case when o.prev_any_at is null or o.clicked_at - o.prev_any_at > interval '15 seconds' then 1 else 0 end)
      over (order by o.clicked_at, o.click_token rows between unbounded preceding and current row) as run_id
  from ordered o
), run_size as (
  select
    r.run_id,
    count(distinct r.offer_key) filter (where not r.is_synthetic) as run_offers
  from runs r
  group by r.run_id
), run_same_size as (
  select
    r.run_id,
    r.offer_key,
    count(*) filter (where not r.is_synthetic) as run_same_offer
  from runs r
  group by r.run_id, r.offer_key
), sized as (
  select r.*, z.run_offers, ss.run_same_offer
  from runs r
  join run_size z on z.run_id = r.run_id
  join run_same_size ss on ss.run_id = r.run_id and ss.offer_key = r.offer_key
)
select
  s.click_token,
  s.network,
  s.provider,
  s.offer_id,
  s.surface,
  s.content_id,
  s.page,
  s.client_click_id,
  s.clicked_at,
  s.expires_at,
  s.created_at,
  case
    when s.is_synthetic then 'synthetic_fixture'
    when s.run_offers >= 3
      or (s.prev_any_at is not null and s.prev_any_offer <> s.offer_key and s.clicked_at - s.prev_any_at < interval '2 seconds')
      or (s.next_any_at is not null and s.next_any_offer <> s.offer_key and s.next_any_at - s.clicked_at < interval '2 seconds')
      then 'burst'
    when s.run_same_offer >= 10 then 'same_offer_burst'
    when s.prev_same_at is not null and s.clicked_at - s.prev_same_at < interval '5 seconds'
      then 'repeat'
    else null
  end as not_counted_reason
from sized s;

create or replace view public.wf_affiliate_clicks_counted
with (security_invoker = true) as
select
  q.click_token, q.network, q.provider, q.offer_id, q.surface, q.content_id,
  q.page, q.client_click_id, q.clicked_at, q.expires_at, q.created_at
from public.wf_affiliate_click_quality q
where q.not_counted_reason is null;

create or replace view public.wf_partner_clicks_audit
with (security_invoker = true) as
select
  'wf_viator_clicks'::text as source_table,
  'viator'::text as network,
  v.provider,
  v.click_token,
  v.offer_id,
  v.surface,
  v.content_id,
  v.clicked_at,
  v.has_visitor,
  v.counted,
  v.not_counted_reason
from public.wf_viator_click_quality v
union all
select
  'wf_affiliate_clicks'::text as source_table,
  a.network,
  a.provider,
  a.click_token,
  a.offer_id,
  a.surface,
  a.content_id,
  a.clicked_at,
  null::boolean as has_visitor,
  (a.not_counted_reason is null) as counted,
  a.not_counted_reason
from public.wf_affiliate_click_quality a
union all
select
  'wf_tp_clicks'::text as source_table,
  t.network,
  t.provider,
  t.click_token,
  t.offer_id,
  t.surface,
  t.content_id,
  t.clicked_at,
  null::boolean as has_visitor,
  t.counted,
  t.not_counted_reason
from public.wf_tp_click_quality t;

create or replace view public.wf_partner_clicks_counted
with (security_invoker = true) as
select
  p.source_table,
  p.network,
  p.provider,
  p.click_token,
  p.offer_id,
  p.surface,
  p.content_id,
  p.clicked_at,
  p.has_visitor
from public.wf_partner_clicks_audit p
where p.counted = true;

revoke all on table public.wf_viator_click_quality from public, anon, authenticated;
revoke all on table public.wf_viator_clicks_counted from public, anon, authenticated;
revoke all on table public.wf_tp_click_quality from public, anon, authenticated;
revoke all on table public.wf_tp_clicks_counted from public, anon, authenticated;
revoke all on table public.wf_affiliate_click_quality from public, anon, authenticated;
revoke all on table public.wf_affiliate_clicks_counted from public, anon, authenticated;
revoke all on table public.wf_partner_clicks_audit from public, anon, authenticated;
revoke all on table public.wf_partner_clicks_counted from public, anon, authenticated;

grant select on table public.wf_viator_click_quality to service_role;
grant select on table public.wf_viator_clicks_counted to service_role;
grant select on table public.wf_tp_click_quality to service_role;
grant select on table public.wf_tp_clicks_counted to service_role;
grant select on table public.wf_affiliate_click_quality to service_role;
grant select on table public.wf_affiliate_clicks_counted to service_role;
grant select on table public.wf_partner_clicks_audit to service_role;
grant select on table public.wf_partner_clicks_counted to service_role;
