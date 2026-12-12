-- Wayfind Phase 1: FareHarbor Distribution Network (FHDN) Closed-Loop Checkout
-- Strict RLS deny-by-default & zero raw PII storage (boolean presence flags only)
--
-- NOT APPLIED. Declared pending in scripts/migration-pending-apply.json. Nothing in
-- the app reads or writes these tables yet; the webhook route only emits analytics.
-- Rollback: drop table public.booking_conversions, public.booking_intent_clicks,
-- public.tour_booking_providers (in that order).

create table if not exists public.tour_booking_providers (
  id uuid primary key default gen_random_uuid(),
  place_id uuid null,
  event_id uuid null,
  tour_label text not null,
  provider_type text not null default 'fareharbor_fhdn'
    check (provider_type in ('fareharbor_fhdn', 'fareharbor_direct')),
  operator_shortname text not null,
  fh_item_pk bigint null,
  fh_flow_id bigint null,
  affiliate_shortname text not null default 'wayfind',
  marketplace_url text null,
  commission_rate_bps integer not null default 1500
    check (commission_rate_bps between 0 and 5000),
  currency char(3) not null default 'USD',
  is_active boolean not null default false,
  qc_verified_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (operator_shortname, fh_item_pk)
);

create index if not exists idx_tour_booking_providers_place
  on public.tour_booking_providers (place_id) where is_active = true;
create index if not exists idx_tour_booking_providers_event
  on public.tour_booking_providers (event_id) where is_active = true;

create table if not exists public.booking_intent_clicks (
  -- text, not uuid: sanitizeClientClickId (lib/commerce.js) also admits the "wf-<base36>-<base36>"
  -- fallback id, so a uuid column would reject real click ids.
  wf_click_id text primary key check (length(wf_click_id) between 8 and 128),
  provider_id uuid not null references public.tour_booking_providers(id) on delete restrict,
  anonymous_session_id text not null check (length(anonymous_session_id) between 8 and 128),
  posthog_distinct_id text null check (posthog_distinct_id is null or length(posthog_distinct_id) <= 128),
  opened_mode text not null check (opened_mode in ('lightframe', 'fallback_redirect')),
  page_path text not null check (length(page_path) <= 512),
  utm_source text null check (utm_source is null or length(utm_source) <= 128),
  utm_medium text null check (utm_medium is null or length(utm_medium) <= 128),
  utm_campaign text null check (utm_campaign is null or length(utm_campaign) <= 128),
  device_class text null check (device_class in ('mobile', 'tablet', 'desktop')),
  created_at timestamptz not null default now()
);

create index if not exists idx_booking_intent_clicks_provider_created
  on public.booking_intent_clicks (provider_id, created_at desc);

create table if not exists public.booking_conversions (
  id uuid primary key default gen_random_uuid(),
  -- A webhook may carry the booking uuid, the pk, or both (the route accepts either), so each is
  -- nullable and the check below requires at least one. Uniqueness stays on the uuid.
  fh_booking_uuid uuid null unique,
  fh_booking_pk bigint null,
  fh_display_id text null,
  wf_click_id text null check (wf_click_id is null or length(wf_click_id) between 8 and 128)
    references public.booking_intent_clicks(wf_click_id) on delete set null,
  provider_id uuid null references public.tour_booking_providers(id) on delete set null,
  operator_shortname text not null,
  affiliate_shortname text null,
  fh_item_pk bigint null,
  availability_pk bigint null,
  activity_start_at timestamptz null,
  status text not null check (status in ('booked', 'cancelled', 'rebooked')),
  rebooked_from_uuid uuid null,
  rebooked_to_uuid uuid null,
  source_type text null,
  currency char(3) not null default 'USD',
  receipt_subtotal_cents integer not null default 0,
  receipt_taxes_cents integer not null default 0,
  receipt_total_cents integer not null default 0,
  amount_paid_cents integer not null default 0,
  amount_refunded_cents integer not null default 0,
  commission_rate_bps integer not null default 1500,
  estimated_commission_cents integer not null default 0,
  customer_count integer not null default 0,
  -- Zero raw PII: boolean presence flags only
  has_saved_name boolean not null default false,
  has_saved_phone boolean not null default false,
  has_saved_email boolean not null default false,
  fh_created_at timestamptz null,
  last_webhook_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_conversions_has_booking_id check (fh_booking_uuid is not null or fh_booking_pk is not null)
);

create index if not exists idx_booking_conversions_wf_click_id
  on public.booking_conversions (wf_click_id) where wf_click_id is not null;
create index if not exists idx_booking_conversions_activity_start
  on public.booking_conversions (activity_start_at desc);

-- Strict RLS (deny-by-default; 100% RLS invariant)
alter table public.tour_booking_providers enable row level security;
alter table public.booking_intent_clicks enable row level security;
alter table public.booking_conversions enable row level security;

revoke all on public.tour_booking_providers from anon, authenticated;
revoke all on public.booking_intent_clicks from anon, authenticated;
revoke all on public.booking_conversions from anon, authenticated;

-- Column level grant: the public read policy below shows ACTIVE rows, but never the
-- commercial terms. commission_rate_bps and affiliate_shortname are deliberately absent.
grant select (id, place_id, event_id, tour_label, provider_type, operator_shortname, fh_item_pk,
              fh_flow_id, marketplace_url, currency, is_active, qc_verified_at, created_at, updated_at)
  on public.tour_booking_providers to anon, authenticated;
drop policy if exists "public_read_active_booking_providers" on public.tour_booking_providers;
create policy "public_read_active_booking_providers"
  on public.tour_booking_providers
  for select
  to anon, authenticated
  using (is_active = true);

-- Seed the verified Florida FareHarbor operators (is_active = false until FHDN ASN & QC are live).
-- Each row was checked against FareHarbor's own public JSON
-- (GET /api/v1/companies/<shortname>/items/<pk>/) on 2026-12-11 and labelled with FareHarbor's item name.
-- Companies whose only known item id was a Gift Card are company level rows: no item, no flow.
-- Inserted with WHERE NOT EXISTS (null-safe) instead of ON CONFLICT: the unique constraint does not
-- treat two NULL item ids as equal, so ON CONFLICT would add the company level rows again on a replay.
insert into public.tour_booking_providers
  (tour_label, operator_shortname, fh_item_pk, fh_flow_id, is_active)
select s.tour_label, s.operator_shortname, s.fh_item_pk::bigint, s.fh_flow_id::bigint, false
from (values
  ('Shell Key Preserve Clear Kayak Evening Tours', 'getupandgokayaking-tampa', 242660, 725359),
  ('Shell Key Preserve Private Clear Kayak Tour', 'getupandgokayaking-tampa', 514961, 725359),
  ('The Jungle Prada Site History Tour', 'discoverfloridatours', 254975, null),
  ('Shell Key Preserve Kayak/SUP Tour', 'coastalkayakcharters', 183556, null),
  ('Island Ferry of St. Pete', 'islandferry', null, null),
  ('Ybor City Historic Walking Tour', 'yborwalkingtours', 310098, null),
  ('Sunshine Scenic Tours', 'boattoursjohnspass-new', null, null),
  ('Dolphin Quest (Hubbard''s Marina)', 'hubbardsmarina', 694519, null),
  ('Sea Life Kayak Adventures', 'sealifekayakadventures', null, null),
  ('Wild Willy''s Airboat Tours', 'wildwillysairboattours', null, null),
  ('Private Rock Springs Clear Kayak Tour', 'getupandgokayaking', 449472, null),
  ('Kayaking SRQ', 'kayakingsrq', null, null),
  ('Mangrove Tunnel Kayak and Paddleboard Tour | Lido Key', 'surfitusa', 9230, null),
  ('Rainbow Springs Clear Kayak Tour', 'getupandgokayaking-rainbowriver', 109944, null),
  ('American Ghost Adventures', 'americanghostadventures', null, null),
  ('Kayaking Florida', 'floridakayaktours', null, null),
  ('Silver Springs Manatee Season Tour (November - March)', 'getupandgokayaking-silversprings', 267084, null),
  ('90 Minutes Airboat Tour', 'orlandoairboattours-kissimmee', 569643, null),
  ('Sarasota City Sightseeing Tour', 'discoversarasotatours', 108486, null)
) as s(tour_label, operator_shortname, fh_item_pk, fh_flow_id)
where not exists (
  select 1 from public.tour_booking_providers p
  where p.operator_shortname = s.operator_shortname
    and p.fh_item_pk is not distinct from s.fh_item_pk::bigint
);
