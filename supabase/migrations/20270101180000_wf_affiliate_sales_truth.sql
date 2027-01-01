-- NOT EXECUTED. Founder review required before apply.
-- Do not run this file from an agent session. Apply only through the reviewed
-- migration path after this pull request is accepted.
--
-- wf_affiliate_sales told the truth only when no partner-report row existed.
-- The Dec 7 Viator report stored BR-1460387381 as pending with USD 9.20.
-- The live booking feed later recorded that booking as cancelled. The view
-- preferred the report row and hid the feed row, so sales and reports still
-- showed the cancellation as pending.
--
-- This replacement view:
--   1. lists each Viator booking once;
--   2. lets a feed cancellation or rejection win over a stale pending report;
--   3. reports that sale as reversed, a separate stage from pending;
--   4. keeps unknown commission null (never coerced to 0);
--   5. marks a Viator sale matched when the booking feed matched its campaign
--      click token to a stored wf_viator_clicks row.
--
-- Also corrects the known stale report row for BR-1460387381 when that row is
-- still pending. The feed is the cancellation source. Commission is set to 0
-- only for this booking, which the feed recorded as cancelled with USD 0.
-- Readers of wf_affiliate_commissions then agree with the view.
--
-- Rollback: restore the view from 20261207220000_wf_viator_sales_ledger.sql
-- and leave the commission row as the founder decides.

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
where c.network in ('cj', 'impact')
union all
select
  'viator'::text as network,
  'viator'::text as provider,
  'Viator'::text as advertiser_name,
  coalesce(c.action_id, b.booking_ref) as action_id,
  case
    when b.status in ('cancelled', 'rejected') or c.state = 'reversed' then 'reversed'
    else coalesce(c.state, 'pending')
  end as state,
  coalesce(c.event_at, b.original_booking_at, b.transaction_at, b.provider_modified_at) as event_at,
  c.posted_at,
  case
    when b.status in ('cancelled', 'rejected') and b.currency = 'USD' and b.gross_booking_value is not null
      then b.gross_booking_value
    else coalesce(c.sale_amount_usd, case when b.currency = 'USD' then b.gross_booking_value end)
  end::numeric(12, 2) as sale_amount_usd,
  case
    when b.status in ('cancelled', 'rejected') then
      case
        when b.currency = 'USD' then coalesce(b.confirmed_commission, b.estimated_commission)
        else null
      end
    when c.state = 'reversed' then c.commission_usd
    else coalesce(
      c.commission_usd,
      case when b.currency = 'USD' then coalesce(b.confirmed_commission, b.estimated_commission) end
    )
  end::numeric(12, 2) as commission_usd,
  coalesce(c.currency, b.currency, 'USD') as currency,
  (
    (b.attribution_status = 'matched' and b.matched_click_token is not null)
    or c.click_token is not null
  ) as matched_to_click,
  coalesce(b.matched_surface, c.sub_id) as surface,
  b.matched_content_id as content_id,
  b.matched_page_key as page,
  coalesce(b.matched_offer_id, b.product_code) as offer_id,
  null::timestamptz as clicked_at
from public.wf_affiliate_commissions c
full outer join public.wf_viator_bookings b
  on c.network = 'viator' and c.action_id = b.booking_ref
where (c.network = 'viator' or c.network is null)
  and (b.booking_ref is null or b.status not in ('unrecognized', 'unknown'))
  and coalesce(c.action_id, b.booking_ref) is not null;

revoke all on table public.wf_affiliate_sales from public, anon, authenticated;
grant select on table public.wf_affiliate_sales to service_role;

-- Known stale row: Dec 7 report left this pending; the booking feed recorded
-- the Dec 17 cancellation. Only rewrite a row that is still pending.
update public.wf_affiliate_commissions
   set state = 'reversed',
       commission_usd = 0,
       last_seen_at = clock_timestamp()
 where network = 'viator'
   and action_id = 'BR-1460387381'
   and state = 'pending';
