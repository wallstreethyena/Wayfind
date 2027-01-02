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
--   3. keeps a known report row when the feed status is unknown;
--   4. reports a cancellation as reversed, a separate stage from pending;
--   5. keeps unknown commission null (never coerced to 0);
--   6. marks a sale matched only when a stored click joins and the offer/SKU
--      is the same. A click token on the sale row is not enough.
--   7. marks a CJ or Impact sale matched only when one stored click joins on
--      the token and the existing time window, both sides name the same offer,
--      and that token is used once. A token-and-time join stays unresolved.
--   8. on a Viator cancellation, reports confirmed commission only. An
--      estimate is not treated as confirmed, and a missing amount stays null.
--
-- The known stale report row for BR-1460387381 may change state to reversed
-- only when that row is still pending AND the booking feed records the same
-- booking as cancelled or rejected, with a cancellation time at least as new
-- as the report. The stored commission amount is left unchanged.
--
-- Rollback: restore the view from 20261207220000_wf_viator_sales_ledger.sql
-- and leave the commission row as the founder decides.

alter table public.wf_affiliate_commissions
  add column if not exists offer_id text;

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
  (
    k.click_token is not null
    and c.offer_id is not null
    and k.offer_id is not null
    and c.offer_id = k.offer_id
    and (
      select count(*)
        from public.wf_affiliate_commissions c2
       where c2.network in ('cj', 'impact')
         and c2.click_token = c.click_token
    ) = 1
  ) as matched_to_click,
  case
    when k.click_token is null then 'unmatched'
    when (
      c.offer_id is not null
      and k.offer_id is not null
      and c.offer_id = k.offer_id
      and (
        select count(*)
          from public.wf_affiliate_commissions c2
         where c2.network in ('cj', 'impact')
           and c2.click_token = c.click_token
      ) = 1
    ) then 'confirmed'
    else 'unresolved'
  end as match_status,
  case
    when k.click_token is not null
     and not (
       c.offer_id is not null
       and k.offer_id is not null
       and c.offer_id = k.offer_id
       and (
         select count(*)
           from public.wf_affiliate_commissions c2
          where c2.network in ('cj', 'impact')
            and c2.click_token = c.click_token
       ) = 1
     ) then k.click_token
    else null
  end as candidate_click_token,
  coalesce(case
    when k.click_token is not null
     and c.offer_id is not null
     and k.offer_id is not null
     and c.offer_id = k.offer_id
     and (
       select count(*)
         from public.wf_affiliate_commissions c2
        where c2.network in ('cj', 'impact')
          and c2.click_token = c.click_token
     ) = 1
    then k.surface
  end, c.sub_id) as surface,
  case
    when k.click_token is not null
     and c.offer_id is not null
     and k.offer_id is not null
     and c.offer_id = k.offer_id
     and (
       select count(*)
         from public.wf_affiliate_commissions c2
        where c2.network in ('cj', 'impact')
          and c2.click_token = c.click_token
     ) = 1
    then k.content_id
  end as content_id,
  case
    when k.click_token is not null
     and c.offer_id is not null
     and k.offer_id is not null
     and c.offer_id = k.offer_id
     and (
       select count(*)
         from public.wf_affiliate_commissions c2
        where c2.network in ('cj', 'impact')
          and c2.click_token = c.click_token
     ) = 1
    then k.page
  end as page,
  case
    when k.click_token is not null
     and c.offer_id is not null
     and k.offer_id is not null
     and c.offer_id = k.offer_id
     and (
       select count(*)
         from public.wf_affiliate_commissions c2
        where c2.network in ('cj', 'impact')
          and c2.click_token = c.click_token
     ) = 1
    then k.offer_id
    else c.offer_id
  end as offer_id,
  case
    when k.click_token is not null
     and c.offer_id is not null
     and k.offer_id is not null
     and c.offer_id = k.offer_id
     and (
       select count(*)
         from public.wf_affiliate_commissions c2
        where c2.network in ('cj', 'impact')
          and c2.click_token = c.click_token
     ) = 1
    then k.clicked_at
  end as clicked_at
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
        when b.currency = 'USD' then b.confirmed_commission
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
    b.attribution_status = 'matched'
    and vk.click_token is not null
    and vk.offer_id is not null
    and b.product_code is not null
    and vk.offer_id = b.product_code
  ) as matched_to_click,
  case
    when (
      b.attribution_status = 'matched'
      and vk.click_token is not null
      and vk.offer_id is not null
      and b.product_code is not null
      and vk.offer_id = b.product_code
    ) then 'confirmed'
    when b.matched_click_token is not null then 'unresolved'
    else 'unmatched'
  end as match_status,
  case
    when b.matched_click_token is not null
     and not (
       b.attribution_status = 'matched'
       and vk.click_token is not null
       and vk.offer_id is not null
       and b.product_code is not null
       and vk.offer_id = b.product_code
     ) then b.matched_click_token
    else null
  end as candidate_click_token,
  coalesce(b.matched_surface, c.sub_id) as surface,
  b.matched_content_id as content_id,
  b.matched_page_key as page,
  b.product_code as offer_id,
  vk.clicked_at
from public.wf_affiliate_commissions c
full outer join public.wf_viator_bookings b
  on c.network = 'viator' and c.action_id = b.booking_ref
left join public.wf_viator_clicks vk
  on vk.click_token = b.matched_click_token
where (c.network = 'viator' or c.network is null)
  and (
    c.action_id is not null
    or (b.booking_ref is not null and b.status not in ('unrecognized', 'unknown'))
  )
  and coalesce(c.action_id, b.booking_ref) is not null;

revoke all on table public.wf_affiliate_sales from public, anon, authenticated;
grant select on table public.wf_affiliate_sales to service_role;

-- Known stale row: Dec 7 report left this pending; the booking feed recorded
-- the Dec 17 cancellation. Change only that identity's state, only while
-- pending, and only when the feed cancellation is present and at least as new
-- as the report. Do not rewrite the stored commission amount.
update public.wf_affiliate_commissions c
   set state = 'reversed',
       last_seen_at = clock_timestamp()
 where c.network = 'viator'
   and c.action_id = 'BR-1460387381'
   and c.state = 'pending'
   and exists (
     select 1
       from public.wf_viator_bookings b
      where b.booking_ref = c.action_id
        and b.status in ('cancelled', 'rejected')
        and b.cancellation_at is not null
        and b.cancellation_at >= coalesce(c.provider_updated_at, c.event_at)
   );
