-- Additive idempotency key for outcome loop impressions.
-- Used only when WF_CAPTURE_HARDENING=1. Flag off inserts omit this column.
-- Nullable so existing rows and the unhardened writer stay valid.
-- NOT APPLIED. Do not run this file from a session. The owner applies it
-- with scripts/apply-migration.mjs after review, and only after
-- 20261207123000_wf_recommendations.sql.
--
-- Reverse (not run here):
--   drop index if exists public.wf_recommendations_idempotency_uidx;
--   alter table public.wf_recommendations drop constraint if exists wf_recommendations_idempotency_check;
--   alter table public.wf_recommendations drop column if exists idempotency_key;

alter table public.wf_recommendations
  add column if not exists idempotency_key text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'wf_recommendations_idempotency_check'
  ) then
    alter table public.wf_recommendations
      add constraint wf_recommendations_idempotency_check
      check (idempotency_key is null or idempotency_key ~ '^[a-f0-9]{64}$');
  end if;
end $$;

create unique index if not exists wf_recommendations_idempotency_uidx
  on public.wf_recommendations (idempotency_key)
  where idempotency_key is not null;
