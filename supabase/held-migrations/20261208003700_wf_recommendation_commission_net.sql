-- HELD FOR OWNER REVIEW. Do not apply or promote automatically.
-- Repair the recommendation commission read model without altering the raw
-- affiliate rows or generating click/booking events. Earlier migration may
-- already be installed: replace the view in a new, separately reviewed migration.
-- CJ commission records are deltas: https://docs.cj.com/docs/pub-commissiondetail-api#corrections
-- For CJ we require exactly one original for the exact advertiser/order/currency/
-- tracker, and an in-window match on THAT original. Corrections have their own
-- action IDs and may arrive later without a token. No key guessing, no credit
-- from a correction-only record, and no partial USD total when amounts are unknown.
-- No trusted booking/action-type field is captured by the ledger: this is
-- commission reporting only, not a booking count or proof of payment.
-- On rollback, restore the old view logic while retaining the appended
-- commission_by_state column (NULL::jsonb); do not drop the live view or ledger.

create index if not exists wf_affiliate_commissions_cj_order_idx
  on public.wf_affiliate_commissions (advertiser_id, order_ref, currency)
  where network = 'cj';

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
  (not q.opened and not q.went_next and not q.partner_clicked and not q.returned and q.commission_usd is null) as bounce,
  q.commission_by_state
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
    money.sale_state,
    money.commission_by_state
  from public.wf_recommendations r
  left join lateral (
    -- Enforce the private ledger's attribution flag, and keep cross-network
    -- or cross-provider tokens from receiving recommendation credit.
    with matched as (
      select c.*
      from public.wf_affiliate_clicks k
      join public.wf_affiliate_commissions c
        on c.click_token = k.click_token
       and c.network = k.network
       and c.provider = k.provider
      join public.wf_affiliate_sales s
        on s.network = c.network
       and s.action_id = c.action_id
       and s.matched_to_click
      where k.client_click_id = r.rec_id
    ),
    cj_orders as (
      select
        original.state,
        net.amount,
        net.corrections,
        coalesce(
          net.originals = 1 and net.unkeyed_corrections = 0 and net.amount is not null,
          false
        ) as resolved
      from matched original
      left join lateral (
        select
          count(*) filter (where delta.action_name = original.action_name and delta.state <> 'corrected') as originals,
          count(*) filter (where delta.action_name = original.action_name and delta.state = 'corrected') as corrections,
          count(*) filter (where nullif(btrim(delta.action_name), '') is null and delta.state = 'corrected') as unkeyed_corrections,
          case when bool_and(delta.commission_usd is not null)
                     filter (where delta.action_name = original.action_name)
            then sum(delta.commission_usd) filter (where delta.action_name = original.action_name)
          end as amount
        from public.wf_affiliate_commissions delta
        where delta.network = 'cj'
          and delta.advertiser_id = original.advertiser_id
          and delta.order_ref = original.order_ref
          and delta.currency = original.currency
      ) net on nullif(btrim(original.advertiser_id), '') is not null
           and nullif(btrim(original.order_ref), '') is not null
           and nullif(btrim(original.action_name), '') is not null
           and original.currency = 'USD'
      where original.network = 'cj'
        and original.state in ('pending', 'approved', 'paid')
    ),
    outcomes as (
      select
        case when resolved then amount end as amount,
        case when not resolved then 'unresolved'
             when corrections > 0 then 'corrected'
             else state
        end as display_state,
        case when resolved then state else 'unresolved' end as settlement_state
      from cj_orders
      union all
      -- Impact's current action snapshot is already unique by (network,
      -- action_id). Never merge separate actions on Impact's order reference.
      select
        case when state = 'reversed' then 0::numeric
             when currency = 'USD' then commission_usd
        end,
        state,
        state
      from matched
      where network = 'impact' and state in ('pending', 'approved', 'paid', 'reversed')
    ),
    buckets as (
      select settlement_state,
        case when count(amount) = count(*) then sum(amount) end as amount
      from outcomes
      group by settlement_state
    )
    select
      (case when count(amount) = count(*) then sum(amount) end)::numeric(12, 2) as commission_usd,
      case when count(distinct display_state) = 1 and min(display_state) <> 'unresolved'
        then min(display_state)
      end as sale_state,
      (select jsonb_object_agg(settlement_state, amount) from buckets) as commission_by_state
    from outcomes
  ) money on true
) q;

comment on column public.wf_recommendation_outcomes.commission_by_state is
  'Net USD commissions by original normalized settlement state, not bookings; null bucket amount means unresolved or unavailable.';
revoke all on table public.wf_recommendation_outcomes from public, anon, authenticated;
grant select on table public.wf_recommendation_outcomes to service_role;
