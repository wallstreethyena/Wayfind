-- wf_event_faqs: researched FAQ items for one event page (owner standard,
-- 2026-12-04: every event page carries a FAQ of the questions people actually
-- search, answered only from the organizer's or venue's official page).
--
-- SCHEMA / DATA IMPACT: one new table. No existing table, policy or function
-- changes. Rows are written only by the service role (agents and the event
-- coverage routines, through a committed migration or the service key).
--
-- WHAT A ROW HOLDS: items is an array of
--   {"q": "...?", "a": "...", "topic": "<lib/eventFaq.js FAQ_TOPICS>", "source_url": "https://..."}
-- keyed by the event page slug (/florida-events/<event_slug>). The page reads
-- it through lib/eventFaqRead.js, drops any malformed item (lib/eventFaq.js
-- cleanStoredFaq), and fills the remaining questions from the event row's own
-- verified fields. A page with no row still shows a FAQ.
--
-- PERMISSIONS / RLS: RLS ON. One read policy for anon and authenticated (the
-- page renders with the anon key). No insert, update or delete policy: only
-- the service role writes.
--
-- ROLLBACK: drop table public.wf_event_faqs; pages fall back to the
-- field-built FAQ on their own (the read fails soft).
--
-- ORDERING: this migration first, then the code that reads it. The code also
-- tolerates the table not existing.

create table if not exists public.wf_event_faqs (
  event_slug    text primary key check (event_slug ~ '^[a-z0-9][a-z0-9-]{0,160}$'),
  items         jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 12),
  researched_at timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.wf_event_faqs enable row level security;

drop policy if exists wf_event_faqs_public_read on public.wf_event_faqs;
create policy wf_event_faqs_public_read on public.wf_event_faqs
  for select to anon, authenticated using (true);

revoke insert, update, delete on public.wf_event_faqs from anon, authenticated;
grant select on public.wf_event_faqs to anon, authenticated;
