-- PROPOSED, NOT APPLIED. Lives in docs so no migration runner picks it up.
-- Move to supabase/migrations only after the owner confirms accounts and scope.
-- Rollback: drop the three tables. Nothing else reads them.
create table public.wf_social_settings (
  id boolean primary key default true check (id),
  mode text not null default 'off' check (mode in ('off','draft','live')),
  accounts jsonb not null default '{"instagram":"off","facebook":"off","tiktok":"off"}',
  changed_by text, changed_at timestamptz not null default now(), reason text
);
insert into public.wf_social_settings default values;

create table public.wf_social_queue (
  id text primary key,
  item jsonb not null,            -- the shape scripts/test-social-autopost.mjs builds in make()
  publish_at timestamptz not null,
  hold boolean not null default false,
  created_at timestamptz not null default now()
);

-- One row per item and account. The primary key is the duplicate lock: claim the row first,
-- call Metricool second.
create table public.wf_social_posts (
  item_id text not null references public.wf_social_queue(id),
  network text not null check (network in ('instagram','facebook','tiktok')),
  status text not null check (status in ('claimed','submitted','live','failed','unknown','held')),
  attempts int not null default 0,
  reasons text[], asset_sha text, caption text, subject text,
  metricool_uuid text, public_url text, error text,
  updated_at timestamptz not null default now(),
  primary key (item_id, network),
  constraint live_needs_link check (status <> 'live' or public_url is not null)
);
alter table public.wf_social_settings enable row level security;
alter table public.wf_social_queue enable row level security;
alter table public.wf_social_posts enable row level security;
revoke all on public.wf_social_settings, public.wf_social_queue, public.wf_social_posts from public, anon, authenticated;
