-- Atomic multi-unit spend grant for the Grok dollar budget (owner Gabe, 2026-11-29).
-- wf_spend_take adds one unit. Grok's $20 cap is counted in cents, so one
-- call has to add several cents or not add any. Same month key, same
-- service-role posture as wf_spend_refund.
--
-- NOT APPLIED by this pull request.
-- Reverse: drop function if exists public.wf_spend_take_n(text, integer, integer);

create or replace function public.wf_spend_take_n(p_sku text, p_cap integer, p_n integer)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  m text := to_char(now() at time zone 'utc', 'YYYY-MM');
  n int;
begin
  if p_sku is null or p_sku !~ '^[a-z0-9_]{1,64}$' then
    return false;
  end if;
  if p_cap is null or p_cap < 1 or p_cap > 100000 then
    return false;
  end if;
  if p_n is null or p_n < 1 or p_n > 500 then
    return false;
  end if;
  insert into public.wf_spend_ledger as ledger (month, sku, used, cap)
  values (m, p_sku, p_n, p_cap)
  on conflict (month, sku) do update
    set used = ledger.used + excluded.used,
        cap = excluded.cap,
        updated_at = now()
  where ledger.used + excluded.used <= excluded.cap
  returning 1 into n;
  return n is not null;
end;
$function$;

revoke all on function public.wf_spend_take_n(text, integer, integer) from public, anon, authenticated;
grant execute on function public.wf_spend_take_n(text, integer, integer) to service_role;

comment on function public.wf_spend_take_n(text, integer, integer) is
  'Adds p_n (1-500) to the current UTC-month wf_spend_ledger row for p_sku when used + p_n stays inside p_cap. Returns false when the cap would be exceeded or the arguments are invalid. Used by the Grok dollar budget (sku xai_usd_cents). service_role only.';
