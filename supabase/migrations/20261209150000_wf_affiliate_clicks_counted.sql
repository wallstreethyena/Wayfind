-- Partner click counts that a person made (2026-12-09).
--
-- wf_affiliate_clicks keeps one row per stored click token (written by
-- /api/commerce/go and /api/ticketmaster/go, lib/affiliateClickAttribution.js).
-- Dec 7 to 9 it held 61 rows, and two kinds of row were not one person's
-- decision to buy:
--   repeat  the same offer asked for again seconds after the first request
--           (16 rows, mostly 0.4 to 1.3 s apart on the New Year's Eve page:
--           repeat taps while the first one was on its way);
--   burst   several different offers handed off seconds apart, which no one
--           tapping a phone can do (Dec 9 00:52 ET: 11 hand-offs from six
--           different comparison and weekend pages in 23 s).
-- The rows stay untouched (every token must still join a sale). These views
-- only decide what is COUNTED:
--   wf_affiliate_click_quality   every row, with not_counted_reason
--                                (null = counted, 'repeat', 'burst')
--   wf_affiliate_clicks_counted  the counted rows only
--
-- Rules, all from clicked_at alone (no visitor data is stored or needed):
--   repeat  the previous row for the same provider + offer + surface is less
--           than 5 s earlier;
--   burst   the row sits in a run of rows (any provider) whose gaps are all
--           15 s or less, and that run hands off 3 or more different offers;
--           or the row and its neighbour (the row just before or just after,
--           any provider) are different offers less than 2 s apart.
-- A repeat inside a burst is reported as a burst.
-- Additive: two views, no table change. Rollback: drop both views.

create or replace view public.wf_affiliate_click_quality
with (security_invoker = true) as
with ordered as (
  select
    k.*,
    k.provider || ':' || k.offer_id as offer_key,
    lag(k.clicked_at) over (
      partition by k.provider, k.offer_id, coalesce(k.surface, '')
      order by k.clicked_at, k.click_token
    ) as prev_same_at,
    lag(k.clicked_at) over (order by k.clicked_at, k.click_token) as prev_any_at,
    lag(k.provider || ':' || k.offer_id) over (order by k.clicked_at, k.click_token) as prev_any_offer,
    lead(k.clicked_at) over (order by k.clicked_at, k.click_token) as next_any_at,
    lead(k.provider || ':' || k.offer_id) over (order by k.clicked_at, k.click_token) as next_any_offer
  from public.wf_affiliate_clicks k
), runs as (
  select
    o.*,
    sum(case when o.prev_any_at is null or o.clicked_at - o.prev_any_at > interval '15 seconds' then 1 else 0 end)
      over (order by o.clicked_at, o.click_token rows between unbounded preceding and current row) as run_id
  from ordered o
), run_size as (
  -- Postgres has no count(distinct) window function, so size each run here.
  select r.run_id, count(distinct r.offer_key) as run_offers
  from runs r
  group by r.run_id
), sized as (
  select r.*, z.run_offers
  from runs r
  join run_size z on z.run_id = r.run_id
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
    when s.run_offers >= 3
      or (s.prev_any_at is not null and s.prev_any_offer <> s.offer_key and s.clicked_at - s.prev_any_at < interval '2 seconds')
      or (s.next_any_at is not null and s.next_any_offer <> s.offer_key and s.next_any_at - s.clicked_at < interval '2 seconds')
      then 'burst'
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

revoke all on table public.wf_affiliate_click_quality from public, anon, authenticated;
revoke all on table public.wf_affiliate_clicks_counted from public, anon, authenticated;
grant select on table public.wf_affiliate_click_quality to service_role;
grant select on table public.wf_affiliate_clicks_counted to service_role;
