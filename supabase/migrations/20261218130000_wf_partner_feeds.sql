-- Partner feeds (2026-12-18, owner: "a comprehensive listing of events and shows" and
-- "if it is duplicate, the decision should be which one pays me more").
--
-- wf_partner_rates     each joined program's commission terms, read from the network's own
--                      advertiser lookup by /api/cron/partner-feeds (lib/partnerFeeds.js).
--                      lib/partnerChoice.js uses them to pick the best-paying seller when the
--                      same event or ticket is sold by more than one partner.
-- wf_partner_products  every product a joined ticket or attraction partner publishes in its
--                      network product feed for Florida (title, link, price, image), refreshed
--                      by the same cron. Raw feed rows: nothing here is shown on a page until a
--                      matching step verifies date, venue and link.
-- wf_partner_feed_runs one row per cron run per network: what was read, what failed, and the
--                      feed's field list, so a change in a partner's feed is visible.
--
-- Deny-all for browser roles; the service role is the only reader and writer. Partner terms
-- never reach the public repo or a browser.

create table if not exists public.wf_partner_rates (
  network text not null,
  advertiser_id text not null,
  action_id text not null,
  provider text not null,
  advertiser_name text,
  action_name text,
  action_type text,
  rate_pct numeric(6, 3),
  rate_text text,
  read_at timestamptz not null default clock_timestamp(),
  primary key (network, advertiser_id, action_id),
  constraint wf_partner_rates_network_check check (network in ('cj', 'impact', 'awin', 'manual')),
  constraint wf_partner_rates_provider_check check (provider ~ '^[a-z0-9_]{2,60}$'),
  constraint wf_partner_rates_pct_check check (rate_pct is null or (rate_pct >= 0 and rate_pct <= 100))
);

create index if not exists wf_partner_rates_provider_idx on public.wf_partner_rates (provider);

create table if not exists public.wf_partner_products (
  network text not null,
  product_id text not null,
  provider text not null,
  advertiser_id text,
  advertiser_name text,
  title text not null,
  description text,
  link text,
  click_url text,
  image_url text,
  price numeric(12, 2),
  currency text,
  keyword text,
  raw jsonb,
  first_seen_at timestamptz not null default clock_timestamp(),
  last_seen_at timestamptz not null default clock_timestamp(),
  primary key (network, product_id),
  constraint wf_partner_products_network_check check (network in ('cj', 'impact', 'awin')),
  constraint wf_partner_products_provider_check check (provider ~ '^[a-z0-9_]{2,60}$'),
  constraint wf_partner_products_title_check check (char_length(title) between 1 and 500)
);

create index if not exists wf_partner_products_provider_seen_idx
  on public.wf_partner_products (provider, last_seen_at desc);

create table if not exists public.wf_partner_feed_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default clock_timestamp(),
  network text not null,
  step text not null,
  ok boolean not null,
  detail jsonb
);

create index if not exists wf_partner_feed_runs_time_idx on public.wf_partner_feed_runs (ran_at desc);

alter table public.wf_partner_rates enable row level security;
alter table public.wf_partner_products enable row level security;
alter table public.wf_partner_feed_runs enable row level security;

revoke all on table public.wf_partner_rates from public, anon, authenticated;
revoke all on table public.wf_partner_products from public, anon, authenticated;
revoke all on table public.wf_partner_feed_runs from public, anon, authenticated;