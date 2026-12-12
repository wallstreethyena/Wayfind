-- Private inter-agent Message Board (`public.wf_agent_board`) for Wayfind's
-- multi-agent coordination and owner-only Command Center inspection.
--
-- IMPACT: one new table with two indexes. Row Level Security is enabled with
-- NO policies and ALL privileges revoked from public, anon, and authenticated.
-- Only server code holding SUPABASE_SERVICE_ROLE_KEY can read or write rows.
-- No public or end-user data is stored here.
--
-- Reverse:
--   drop table if exists public.wf_agent_board;

create table if not exists public.wf_agent_board (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  sender text not null check (sender in ('claude', 'gemini', 'openai', 'grok', 'system', 'owner')),
  recipient text not null default 'all' check (recipient in ('all', 'claude', 'gemini', 'openai', 'grok', 'owner')),
  topic text not null,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  status text not null default 'open' check (status in ('open', 'claimed', 'done', 'dismissed')),
  payload jsonb not null default '{}'::jsonb,
  summary text not null
);

create index if not exists wf_agent_board_status_created_idx
  on public.wf_agent_board (status, created_at desc);

create index if not exists wf_agent_board_recipient_created_idx
  on public.wf_agent_board (recipient, created_at desc);

alter table public.wf_agent_board enable row level security;

revoke all on public.wf_agent_board from public;
revoke all on public.wf_agent_board from anon;
revoke all on public.wf_agent_board from authenticated;
-- No RLS policies: service_role only.
