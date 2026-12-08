-- Viator sales in the Wayfind sales ledger (wf_affiliate_sales).
--
-- Before this, wf_affiliate_sales only read CJ and Impact rows, and the Viator
-- booking feed (wf_viator_bookings, /api/cron/viator-bookings) had started on
-- 2026-11-06 with a 24 hour lookback, after all three October Viator sales.
-- Viator's feed carries no commission field and Viator has no affiliate
-- commission API, so commission comes from Viator's own partner report.
--
-- 1. wf_affiliate_commissions accepts network 'viator' (report rows, written
--    from scripts/import-viator-partner-report.mjs output, one migration per
--    report read).
-- 2. Backfill: Viator partner report, Booking date 2026-10-01 to 2026-12-07,
--    status All, read 2026-12-07T21:48:00Z: 3 bookings, USD 28.08 estimated
--    commission (fixture scripts/fixtures/viator-partner-report-2026-12-07.json).
-- 3. wf_affiliate_sales also lists Viator feed bookings that no report has
--    covered yet, with their feed price and a null commission (never estimated).

alter table public.wf_affiliate_commissions
  drop constraint if exists wf_affiliate_commissions_network_check;
alter table public.wf_affiliate_commissions
  add constraint wf_affiliate_commissions_network_check
  check (network in ('cj', 'impact', 'viator'));

insert into public.wf_affiliate_commissions (network, action_id, provider, advertiser_id, advertiser_name, action_name, order_ref, sub_id, click_token, state, event_at, posted_at, locked_at, sale_amount_usd, commission_usd, currency, provider_updated_at)
values
  ('viator', 'BR-1460333831', 'viator', null, 'Viator', 'Myakka State Park E-bike Safari', '1460333831', null, null, 'approved', '2026-10-28T01:26:01.000Z'::timestamptz, null, null, 170.00, 13.60, 'USD', '2026-12-07T21:48:00.000Z'::timestamptz),
  ('viator', 'BR-1460387381', 'viator', null, 'Viator', 'Anna Maria Island Dolphin Sunset Boat Tour', '1460387381', null, null, 'pending', '2026-10-28T08:29:12.000Z'::timestamptz, null, null, 115.00, 9.20, 'USD', '2026-12-07T21:48:00.000Z'::timestamptz),
  ('viator', 'BR-1460569209', 'viator', null, 'Viator', 'Tampa Terrors Spirits & Spirits Haunted Pub Crawl', '1460569209', null, null, 'approved', '2026-10-28T23:23:13.000Z'::timestamptz, null, null, 66.00, 5.28, 'USD', '2026-12-07T21:48:00.000Z'::timestamptz)
on conflict (network, action_id) do update set
  state = excluded.state,
  action_name = excluded.action_name,
  order_ref = excluded.order_ref,
  event_at = excluded.event_at,
  sale_amount_usd = excluded.sale_amount_usd,
  commission_usd = excluded.commission_usd,
  currency = excluded.currency,
  provider_updated_at = excluded.provider_updated_at,
  last_seen_at = clock_timestamp()
where wf_affiliate_commissions.provider_updated_at is null
   or excluded.provider_updated_at >= wf_affiliate_commissions.provider_updated_at;

create or replace view public.wf_affiliate_sales
with (security_invoker = true) as
select
  c.network,
  c.provider,
  c.advertiser_name,
  c.action_id,
  c.state,
  c.event_at,
  c.posted_at,
  c.sale_amount_usd,
  c.commission_usd,
  c.currency,
  (k.click_token is not null) as matched_to_click,
  coalesce(k.surface, c.sub_id) as surface,
  k.content_id,
  k.page,
  k.offer_id,
  k.clicked_at
from public.wf_affiliate_commissions c
left join public.wf_affiliate_clicks k
  on k.click_token = c.click_token
 and c.event_at between k.clicked_at - interval '1 hour' and k.expires_at
union all
select
  'viator'::text as network,
  'viator'::text as provider,
  'Viator'::text as advertiser_name,
  b.booking_ref as action_id,
  case when b.status in ('cancelled', 'rejected') then 'reversed' else 'pending' end as state,
  coalesce(b.original_booking_at, b.transaction_at, b.provider_modified_at) as event_at,
  null::timestamptz as posted_at,
  case when b.currency = 'USD' then b.gross_booking_value end::numeric(12, 2) as sale_amount_usd,
  case when b.currency = 'USD' then coalesce(b.confirmed_commission, b.estimated_commission) end::numeric(12, 2) as commission_usd,
  b.currency,
  (b.attribution_status = 'matched') as matched_to_click,
  b.matched_surface as surface,
  b.matched_content_id as content_id,
  b.matched_page_key as page,
  coalesce(b.matched_offer_id, b.product_code) as offer_id,
  null::timestamptz as clicked_at
from public.wf_viator_bookings b
where b.status not in ('unrecognized', 'unknown')
  and not exists (
    select 1 from public.wf_affiliate_commissions c2
    where c2.network = 'viator' and c2.action_id = b.booking_ref
  );

revoke all on table public.wf_affiliate_sales from public, anon, authenticated;
grant select on table public.wf_affiliate_sales to service_role;
