-- Cached Florida buzzing rail (owner Gabe, 2026-11-29).
-- One row, written by the cron, read by /buzzing. The page never calls xAI.
-- RLS on, no policies, anon and authenticated revoked. Service role only.
--
-- NOT APPLIED by this pull request.
-- Reverse: drop table if exists public.wf_grok_buzz;

create table if not exists public.wf_grok_buzz (
  id         text primary key check (id = 'current'),
  payload    jsonb not null default '{}'::jsonb,
  written_at timestamptz not null default now()
);

alter table public.wf_grok_buzz enable row level security;
revoke all on table public.wf_grok_buzz from anon, authenticated;

do $$
begin
  if not (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relname = 'wf_grok_buzz') then
    raise exception 'wf_grok_buzz: row level security is not on; rolled back';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'wf_grok_buzz') then
    raise exception 'wf_grok_buzz: a policy exists; the cache must stay service-role only';
  end if;
end $$;
