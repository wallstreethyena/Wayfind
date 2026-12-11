-- Nightly polite re-check of the Florida Experiences Editorial Index
-- (app/api/cron/editorial-index-recheck, lib/editorialIndexRecheck.js).
--
-- One row per venue web page the index links to (the venue's own site, the page
-- that confirmed it, and its reservations or ordering page). Each night the job
-- reads the page once as WayfindBot, honoring robots.txt, and stores a small
-- fingerprint of the hours, closure and booking wording. A change opens an
-- alert for editorial review in the Command Center. Nothing here publishes or
-- edits anything on the site.
--
-- IMPACT: one new table. RLS on, no policies: anon and authenticated read and
-- write nothing; the service role (server code only) bypasses RLS. Stores public
-- venue URLs, HTTP status codes, a hash and short alert sentences. No user data.
--
-- Reverse:
--   drop table if exists public.wf_editorial_index_watch;

create table if not exists public.wf_editorial_index_watch (
  url text primary key check (url ~ '^https://' and char_length(url) <= 500),
  venue_id text not null check (char_length(venue_id) between 2 and 120),
  kind text not null check (kind in ('official', 'booking')),
  last_checked_at timestamptz,
  last_outcome text check (last_outcome is null or last_outcome in ('ok', 'gone', 'unknown', 'skipped')),
  http_status integer,
  robots_allowed boolean,
  facts_hash text check (facts_hash is null or char_length(facts_hash) <= 64),
  fact_count integer,
  address_found boolean,
  closure_hint text check (closure_hint is null or char_length(closure_hint) <= 120),
  move_hint text check (move_hint is null or char_length(move_hint) <= 120),
  last_ok_at timestamptz,
  alert text check (alert is null or char_length(alert) <= 300),
  alert_at timestamptz,
  note text check (note is null or char_length(note) <= 200)
);

create index if not exists wf_editorial_index_watch_alert_idx
  on public.wf_editorial_index_watch (alert_at desc) where alert is not null;

alter table public.wf_editorial_index_watch enable row level security;
revoke all on public.wf_editorial_index_watch from anon;
revoke all on public.wf_editorial_index_watch from authenticated;
-- No policies: service role only.
