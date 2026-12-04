-- CJ and Impact sales ledger (Undercover Tourist, Ticketmaster and every other
-- advertiser on those two networks), plus the Wayfind click tokens that let a
-- sale be traced back to the page, post or card that produced it.
--
-- wf_affiliate_clicks       written by /api/commerce/go and /api/ticketmaster/go
--                           BEFORE a token leaves Wayfind (lib/affiliateClickAttribution.js)
-- wf_affiliate_commissions  written by /api/cron/affiliate-sales (lib/affiliateSales.js)
-- wf_affiliate_sales        one row per sale, joined to its click when the
--                           network returned our token
--
-- Deny-all for browser roles; the service role is the only reader and writer.

create table if not exists public.wf_affiliate_clicks (
  click_token text primary key,
  network text not null,
  provider text not null,
  offer_id text not null,
  surface text,
  content_id text,
  page text,
  client_click_id text,
  clicked_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  constraint wf_affiliate_clicks_token_check check (click_token ~ '^wf_[0-9a-f]{32}$'),
  constraint wf_affiliate_clicks_network_check check (network in ('cj', 'impact')),
  constraint wf_affiliate_clicks_provider_check check (provider ~ '^[a-z0-9_]{2,60}$'),
  constraint wf_affiliate_clicks_offer_check check (char_length(offer_id) between 1 and 300),
  constraint wf_affiliate_clicks_surface_check check (surface is null or (char_length(surface) between 1 and 60 and surface ~ '^[A-Za-z0-9_.:/-]+$')),
  constraint wf_affiliate_clicks_content_check check (content_id is null or (char_length(content_id) between 1 and 160 and content_id ~ '^[A-Za-z0-9_.:/-]+$')),
  constraint wf_affiliate_clicks_page_check check (page is null or (char_length(page) between 1 and 160 and page ~ '^[A-Za-z0-9_.:/-]+$')),
  constraint wf_affiliate_clicks_client_check check (client_click_id is null or (char_length(client_click_id) between 1 and 64 and client_click_id ~ '^[A-Za-z0-9_.:/-]+$')),
  constraint wf_affiliate_clicks_ttl_check check (expires_at > clicked_at and expires_at <= clicked_at + interval '45 days')
);

create index if not exists wf_affiliate_clicks_provider_time_idx
  on public.wf_affiliate_clicks (provider, clicked_at desc);

create table if not exists public.wf_affiliate_commissions (
  network text not null,
  action_id text not null,
  provider text not null,
  advertiser_id text,
  advertiser_name text,
  action_name text,
  order_ref text,
  sub_id text,
  click_token text,
  state text not null,
  event_at timestamptz not null,
  posted_at timestamptz,
  locked_at timestamptz,
  sale_amount_usd numeric(12, 2),
  commission_usd numeric(12, 2),
  currency text not null default 'USD',
  provider_updated_at timestamptz,
  first_seen_at timestamptz not null default clock_timestamp(),
  last_seen_at timestamptz not null default clock_timestamp(),
  primary key (network, action_id),
  constraint wf_affiliate_commissions_network_check check (network in ('cj', 'impact')),
  constraint wf_affiliate_commissions_action_check check (char_length(action_id) between 1 and 160 and action_id ~ '^[A-Za-z0-9_.:-]+$'),
  constraint wf_affiliate_commissions_provider_check check (provider ~ '^[a-z0-9_]{2,60}$'),
  constraint wf_affiliate_commissions_token_check check (click_token is null or click_token ~ '^wf_[0-9a-f]{32}$'),
  constraint wf_affiliate_commissions_state_check check (state in ('pending', 'approved', 'paid', 'reversed', 'corrected')),
  constraint wf_affiliate_commissions_currency_check check (currency ~ '^[A-Z]{3}$')
);

create index if not exists wf_affiliate_commissions_event_idx
  on public.wf_affiliate_commissions (provider, event_at desc);
create index if not exists wf_affiliate_commissions_token_idx
  on public.wf_affiliate_commissions (click_token) where click_token is not null;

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
  (k.click_token is not null) as matched_to_click,
  coalesce(k.surface, c.sub_id) as surface,
  k.content_id,
  k.page,
  k.offer_id,
  k.clicked_at
from public.wf_affiliate_commissions c
left join public.wf_affiliate_clicks k
  on k.click_token = c.click_token
 and c.event_at between k.clicked_at - interval '1 hour' and k.expires_at;

alter table public.wf_affiliate_clicks enable row level security;
alter table public.wf_affiliate_commissions enable row level security;

revoke all on table public.wf_affiliate_clicks from public, anon, authenticated;
revoke all on table public.wf_affiliate_commissions from public, anon, authenticated;
revoke all on table public.wf_affiliate_sales from public, anon, authenticated;

grant select, insert on table public.wf_affiliate_clicks to service_role;
grant select, insert, update on table public.wf_affiliate_commissions to service_role;
grant select on table public.wf_affiliate_sales to service_role;
