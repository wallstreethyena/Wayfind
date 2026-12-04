-- "Get alerts" on event pages (owner 2026-12-04: "Add alert buttons to popular
-- events", then made it the standard for every event page).
--
--   wf_event_alert_subscriptions  one row per (address, event). Holds only what
--                                 an alert needs: the address, which event
--                                 (event_key "wfe:<slug>" or "tm:<id>") and its
--                                 page, the consent given (exact words, where,
--                                 when), a random unsubscribe token, and the
--                                 snapshot of the event this reader was last
--                                 told about (lib/eventAlerts.js). No name, no
--                                 location, no IP.
--   wf_event_alert_sends          one row per alert email: which subscription,
--                                 which change set (change_hash). The unique
--                                 (subscription_id, change_hash) pair is the
--                                 claim a cron run takes BEFORE it mails, so two
--                                 runs can never send the same change twice; it
--                                 is also the 24 hour per address cap's count.
--
-- SECURITY. RLS is ON with NO policies, and anon/authenticated hold no grants:
-- only the service role (the subscribe/unsubscribe routes and the alerts cron)
-- reads or writes. Same shape as wf_newsletter_subscribers.
--
-- SENDING. Nothing is mailed unless EVENT_ALERTS_ENABLED is the literal "1" in
-- Vercel.
--
-- Additive only. Reverse:
--   drop table if exists public.wf_event_alert_sends;
--   drop table if exists public.wf_event_alert_subscriptions;

begin;

create table if not exists public.wf_event_alert_subscriptions (
  id                bigint generated always as identity primary key,
  email             text not null
                    check (char_length(email) between 6 and 254 and email = lower(email) and email ~ '^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$'),
  event_key         text not null
                    check (char_length(event_key) between 5 and 130 and event_key ~ '^(wfe:[a-z0-9][a-z0-9-]+|tm:tm_[A-Za-z0-9_.:-]+)$'),
  event_path        text check (event_path is null or (char_length(event_path) <= 220 and event_path ~ '^/(florida-events|events)/')),
  event_name        text check (event_name is null or char_length(event_name) <= 200),
  status            text not null default 'active'
                    check (status in ('active', 'unsubscribed', 'expired')),
  consent_text      text not null check (char_length(consent_text) between 10 and 500),
  consent_version   text not null check (char_length(consent_version) between 1 and 40),
  consent_source    text not null default 'event_page' check (char_length(consent_source) between 1 and 40 and consent_source ~ '^[a-z0-9_-]+$'),
  consent_page      text check (consent_page is null or (char_length(consent_page) <= 220 and consent_page ~ '^/')),
  consented_at      timestamptz not null default now(),
  unsubscribe_token text not null unique check (unsubscribe_token ~ '^[a-f0-9]{64}$'),
  unsubscribed_at   timestamptz,
  last_snapshot     jsonb,
  last_checked_at   timestamptz,
  last_alert_at     timestamptz,
  confirm_sent_at   timestamptz,
  expires_on        date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (email, event_key)
);

create index if not exists wf_event_alert_subscriptions_active_idx
  on public.wf_event_alert_subscriptions (status, event_key);

create table if not exists public.wf_event_alert_sends (
  id               bigint generated always as identity primary key,
  subscription_id  bigint not null references public.wf_event_alert_subscriptions (id) on delete cascade,
  email            text not null check (char_length(email) between 6 and 254),
  event_key        text not null check (char_length(event_key) between 5 and 130),
  kinds            text[] not null default '{}',
  change_hash      text not null check (change_hash ~ '^[a-f0-9]{16,64}$'),
  resend_id        text check (resend_id is null or char_length(resend_id) <= 80),
  sent_at          timestamptz not null default now(),
  unique (subscription_id, change_hash)
);

create index if not exists wf_event_alert_sends_email_idx
  on public.wf_event_alert_sends (email, sent_at desc);

alter table public.wf_event_alert_subscriptions enable row level security;
alter table public.wf_event_alert_sends enable row level security;
revoke all on table public.wf_event_alert_subscriptions from anon, authenticated;
revoke all on table public.wf_event_alert_sends from anon, authenticated;
grant all on table public.wf_event_alert_subscriptions to service_role;
grant all on table public.wf_event_alert_sends to service_role;

commit;
