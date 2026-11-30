-- Taxonomy suggestions (needs review). OpenAI may propose one shared
-- category for a place, an event, or a guide. The row waits here.
-- Nothing in this table changes a card, an event, or a guide.
--
-- SECURITY. Row level security is ON with NO policies. anon and
-- authenticated are revoked. Only the service role, from the flagged
-- server route, can read or write.
--
-- Additive only. Reverse:
--   drop table if exists public.wf_taxonomy_suggestions;

create table if not exists public.wf_taxonomy_suggestions (
  id           bigint generated always as identity primary key,
  kind         text not null check (kind in ('place', 'event', 'guide')),
  subject_id   text not null check (subject_id ~ '^[A-Za-z0-9_.:-]{1,160}$'),
  subject_name text not null check (char_length(subject_name) between 2 and 140),
  category     text not null check (category in ('food', 'nightlife', 'attractions', 'beach', 'hotels', 'shopping', 'family')),
  status       text not null default 'needs_review' check (status in ('needs_review', 'approved', 'declined')),
  created_at   timestamptz not null default now()
);

create unique index if not exists wf_taxonomy_suggestions_one_open
  on public.wf_taxonomy_suggestions (kind, subject_id)
  where status = 'needs_review';

create index if not exists wf_taxonomy_suggestions_created_idx
  on public.wf_taxonomy_suggestions (created_at desc);

alter table public.wf_taxonomy_suggestions enable row level security;

revoke all on table public.wf_taxonomy_suggestions from anon, authenticated;

do $$
begin
  if (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname = 'wf_taxonomy_suggestions') is not true then
    raise exception 'wf_taxonomy_suggestions: row level security is not on; rolled back';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'wf_taxonomy_suggestions') then
    raise exception 'wf_taxonomy_suggestions: a policy exists; the queue must stay service-role only';
  end if;
end $$;
