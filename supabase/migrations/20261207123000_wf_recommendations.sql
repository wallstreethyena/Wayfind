-- Outcome loop impressions (2026-12-07). One row per pick Wayfind showed.
-- Outcomes are NOT stored here. They already live in public.events (meta
-- rec_id), wf_affiliate_clicks (client_click_id = rec_id when the existing
-- click id slot is free), wf_affiliate_commissions, and wf_affiliate_sales.
-- wf_recommendation_outcomes is the read-only join. A row with no open, next,
-- partner click, return, or commission is a bounce. Nothing in this file
-- writes a conversion; affiliate postbacks already fill wf_affiliate_commissions
-- and this view only reads them.
--
-- TODO(affiliate postback): when a network reports a sale that did not carry
-- our click token, leave commission_usd null. Do not invent a booking.
--
-- Retention: these rows are analytics, not a customer record. Plan to drop
-- rows older than 180 days once a reviewed cleanup is approved. This migration
-- does not delete anything.
--
-- Deny-all for browser roles. The service role is the only reader and writer.
-- The capture route uses SUPABASE_SERVICE_ROLE_KEY. There is no anon insert.
--
-- Reverse:
--   drop view if exists public.wf_recommendation_outcomes;
--   drop table if exists public.wf_recommendations;

create table if not exists public.wf_recommendations (
  id bigint generated always as identity primary key,
  rec_id text not null,
  surface text not null,
  distinct_id text,
  device_id text,
  item_type text not null,
  item_id text not null,
  rank integer,
  context jsonb not null default '{}'::jsonb,
  cta_partner text,
  flag_variant text,
  created_at timestamptz not null default clock_timestamp(),
  constraint wf_recommendations_rec_check check (rec_id ~ '^rec_[0-9a-f]{32}$'),
  constraint wf_recommendations_surface_check check (surface ~ '^[a-z][a-z0-9_]{1,31}$'),
  constraint wf_recommendations_distinct_check check (distinct_id is null or (char_length(distinct_id) between 1 and 200 and distinct_id !~ '@' and distinct_id ~ '^[A-Za-z0-9_.:-]+$')),
  constraint wf_recommendations_device_check check (device_id is null or (char_length(device_id) between 1 and 80 and device_id ~ '^[A-Za-z0-9_.:-]+$')),
  constraint wf_recommendations_item_type_check check (item_type ~ '^[a-z][a-z0-9_]{1,23}$'),
  constraint wf_recommendations_item_id_check check (char_length(item_id) between 1 and 160 and item_id ~ '^[A-Za-z0-9_.:/-]+$'),
  constraint wf_recommendations_rank_check check (rank is null or (rank >= 1 and rank <= 50)),
  constraint wf_recommendations_context_check check (jsonb_typeof(context) = 'object' and octet_length(context::text) <= 2000),
  constraint wf_recommendations_partner_check check (cta_partner is null or (char_length(cta_partner) between 2 and 40 and cta_partner ~ '^[a-z0-9_]{2,40}$')),
  constraint wf_recommendations_variant_check check (flag_variant is null or (char_length(flag_variant) between 1 and 40 and flag_variant ~ '^[A-Za-z0-9_.:-]+$'))
);

create index if not exists wf_recommendations_distinct_idx
  on public.wf_recommendations (distinct_id);
create index if not exists wf_recommendations_device_idx
  on public.wf_recommendations (device_id);
create index if not exists wf_recommendations_rec_idx
  on public.wf_recommendations (rec_id);
create index if not exists wf_recommendations_created_idx
  on public.wf_recommendations (created_at desc);

-- Return visits and opens join public.events on the same rec_id or device.
-- Partial, so the index stays empty until impressions actually carry rec_id.
create index if not exists events_outcome_rec_idx
  on public.events ((meta->>'rec_id'))
  where meta ? 'rec_id';

create index if not exists wf_affiliate_clicks_client_rec_idx
  on public.wf_affiliate_clicks (client_click_id)
  where client_click_id is not null;

-- One impression row in, one outcome row out. Bounce means none of the
-- joined signals fired. Return is a later events row for the same device,
-- at least 12 hours later and within 7 days, so the same session is not a
-- return visit. Partner clicks match client_click_id = rec_id (the click id
-- the beacon already mints; the partner URL is not rebuilt here).
create or replace view public.wf_recommendation_outcomes
with (security_invoker = true) as
select
  q.rec_id,
  q.surface,
  q.device_id,
  q.distinct_id,
  q.item_type,
  q.item_id,
  q.rank,
  q.cta_partner,
  q.flag_variant,
  q.shown_at,
  q.opened,
  q.went_next,
  q.partner_clicked,
  q.returned,
  q.commission_usd,
  q.sale_state,
  (not q.opened and not q.went_next and not q.partner_clicked and not q.returned and q.commission_usd is null) as bounce
from (
  select
    r.rec_id,
    r.surface,
    r.device_id,
    r.distinct_id,
    r.item_type,
    r.item_id,
    r.rank,
    r.cta_partner,
    r.flag_variant,
    r.created_at as shown_at,
    exists (
      select 1 from public.events e
      where e.meta->>'rec_id' = r.rec_id
        and e.action = 'detail_open'
    ) as opened,
    exists (
      select 1 from public.events e
      where e.meta->>'rec_id' = r.rec_id
        and e.action = 'one_move_next'
    ) as went_next,
    (
      exists (
        select 1 from public.wf_affiliate_clicks k
        where k.client_click_id = r.rec_id
      )
      or exists (
        select 1 from public.events e
        where e.meta->>'rec_id' = r.rec_id
          and e.action in (
            'one_move_cta_click',
            'boo_companion_cta_click',
            'santa_dock_cta_click',
            'commerce_cta_clicked',
            'partner_click'
          )
      )
    ) as partner_clicked,
    exists (
      select 1 from public.events e
      where r.device_id is not null
        and e.device_id = r.device_id
        and e.created_at > r.created_at + interval '12 hours'
        and e.created_at <= r.created_at + interval '7 days'
    ) as returned,
    money.commission_usd,
    money.sale_state
  from public.wf_recommendations r
  left join lateral (
    select s.commission_usd, s.state as sale_state
    from public.wf_affiliate_clicks k
    join public.wf_affiliate_commissions c on c.click_token = k.click_token
    join public.wf_affiliate_sales s
      on s.network = c.network and s.action_id = c.action_id
    where k.client_click_id = r.rec_id
    order by c.event_at desc
    limit 1
  ) money on true
) q;

alter table public.wf_recommendations enable row level security;

revoke all on table public.wf_recommendations from public, anon, authenticated;
revoke all on table public.wf_recommendation_outcomes from public, anon, authenticated;

grant select, insert on table public.wf_recommendations to service_role;
grant usage, select on sequence public.wf_recommendations_id_seq to service_role;
grant select on table public.wf_recommendation_outcomes to service_role;
