-- Booking page finder cache (lib/bookingPageFinder.js, flag BOOKING_PAGE_FINDER_ENABLED=1).
--
-- One row per restaurant place_id, so each restaurant costs at most one paid web search lookup.
-- found=true: url is a booking page the code accepted (https, an allowed provider host, name and
-- city checked). found=false: nothing acceptable was found; the finder rechecks only after 30 days
-- (a lookup that failed for a provider error is rechecked after one day).
--
-- NOT APPLIED. Do not run this file from a session. The owner applies it with
-- scripts/apply-migration.mjs after review. Until it is applied the finder cannot read its cache,
-- and a cache that cannot be read means NO paid call (the guest sees today's answer unchanged).
--
-- IMPACT: one new table, one check constraint set. RLS on, no policies: anon and authenticated
-- read and write nothing; the service role (server code only) bypasses RLS. Stores a place id, a
-- public booking page URL, a platform name and small evidence json. No user data.
--
-- Reverse (not run here):
--   drop table if exists public.wf_reserve_booking_pages;

create table if not exists public.wf_reserve_booking_pages (
  place_id text primary key check (char_length(place_id) between 5 and 200),
  url text check (url is null or (url ~ '^https://' and char_length(url) <= 400)),
  platform text check (platform is null or platform in ('resy', 'tock', 'sevenrooms', 'toast', 'opentable')),
  found boolean not null,
  checked_at timestamptz not null default now(),
  method text not null check (char_length(method) between 1 and 80),
  evidence jsonb,
  constraint wf_reserve_booking_pages_found_has_url check (not found or (url is not null and platform is not null))
);

alter table public.wf_reserve_booking_pages enable row level security;
revoke all on public.wf_reserve_booking_pages from anon;
revoke all on public.wf_reserve_booking_pages from authenticated;
-- No policies: service role only.
