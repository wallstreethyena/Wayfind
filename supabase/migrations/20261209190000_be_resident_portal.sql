-- Bell Estates resident portal (/bell-estates). Owner ask 2026-12-09: a private
-- page for the nine unit condo association he runs: sign in with Google or
-- Apple, claim your unit, fill in a required resident form (name, phone, email,
-- cars, pets) that is confirmed again every year, pay dues, ask for proof of
-- insurance, send requests or feedback, and post on a residents only wall.
--
-- This is NOT Wayfind product data. Every object is prefixed be_ and nothing
-- here reads or writes a wf_ table.
--
--   be_admins        board members (full read, moderation, settings).
--   be_units         the unit list. Each unit has a private claim code the
--                    board hands to that owner; a claimed unit leaves the list.
--                    Unit 55 is the board seat: claiming it makes the caller a
--                    board admin instead of a resident.
--   be_claim_fails   wrong code attempts, for the five per hour limit.
--   be_residents     one row per claimed unit: the required resident form.
--   be_vehicles      cars for a resident.
--   be_pets          pets for a resident.
--   be_posts         the wall. author_id is NULL for an anonymous post: no
--                    name or account is stored with it.
--   be_comments      comments on a wall post, same anonymous rule.
--   be_requests      requests, feedback and proof of insurance requests.
--   be_settings      board editable text: the Stripe payment link, a dues
--                    note and the insurance note.
--   storage bucket   be-wall (private): wall photos, members only.
--
-- SECURITY. RLS is on for every table. anon holds no grant on anything.
-- Residents read their own form; only the board reads everyone's. Claim codes
-- are readable by the board only. All writes that need a rule (claiming,
-- saving the form, the author label on a post) go through SECURITY DEFINER
-- functions with an empty search_path.
--
-- Additive only. Reverse:
--   drop policy if exists "be wall read" on storage.objects;
--   drop policy if exists "be wall upload" on storage.objects;
--   drop policy if exists "be wall remove" on storage.objects;
--   delete from storage.buckets where id = 'be-wall';   -- after emptying it
--   drop function if exists public.be_whoami(), public.be_open_units(),
--     public.be_claim_unit(text, text), public.be_release_unit(text),
--     public.be_save_profile(text, text, text, boolean, jsonb, jsonb),
--     public.be_is_member(), public.be_is_admin(), public.be_year() cascade;
--   drop table if exists public.be_settings, public.be_requests,
--     public.be_comments, public.be_posts, public.be_pets, public.be_vehicles,
--     public.be_residents, public.be_claim_fails, public.be_units,
--     public.be_admins cascade;

begin;

-- ── tables ──────────────────────────────────────────────────────────────────

create table if not exists public.be_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.be_units (
  unit        text primary key check (unit ~ '^[0-9]{2}$'),
  is_board    boolean not null default false,
  invite_code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
              check (invite_code ~ '^[0-9A-F]{10}$'),
  claimed_by  uuid unique references auth.users (id) on delete set null,
  claimed_at  timestamptz
);

insert into public.be_units (unit, is_board) values
  ('33', false), ('35', false), ('37', false),
  ('43', false), ('45', false), ('47', false),
  ('53', false), ('55', true),  ('57', false)
on conflict (unit) do nothing;

create table if not exists public.be_claim_fails (
  id      bigint generated always as identity primary key,
  user_id uuid not null,
  at      timestamptz not null default now()
);
create index if not exists be_claim_fails_user_idx on public.be_claim_fails (user_id, at desc);

create table if not exists public.be_residents (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  unit           text not null unique references public.be_units (unit),
  full_name      text not null check (char_length(full_name) between 2 and 120),
  phone          text not null check (phone ~ '^[0-9+() .-]{7,25}$'),
  email          text not null check (char_length(email) between 6 and 254 and email ~ '^[^\s@<>,;]+@[^\s@<>,;]+\.[A-Za-z]{2,}$'),
  has_pets       boolean not null default false,
  confirmed_year integer not null check (confirmed_year between 2026 and 2200),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.be_vehicles (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.be_residents (user_id) on delete cascade,
  make_model text not null check (char_length(make_model) between 2 and 80),
  color      text not null check (char_length(color) between 2 and 40),
  plate      text not null check (plate ~ '^[A-Za-z0-9 -]{2,12}$')
);
create index if not exists be_vehicles_user_idx on public.be_vehicles (user_id);

create table if not exists public.be_pets (
  id      bigint generated always as identity primary key,
  user_id uuid not null references public.be_residents (user_id) on delete cascade,
  kind    text not null check (char_length(kind) between 2 and 60)
);
create index if not exists be_pets_user_idx on public.be_pets (user_id);

create table if not exists public.be_posts (
  id          bigint generated always as identity primary key,
  author_id   uuid references auth.users (id) on delete set null,
  author_name text check (author_name is null or char_length(author_name) <= 160),
  body        text not null check (char_length(body) between 1 and 2000),
  photo_path  text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$'),
  created_at  timestamptz not null default now()
);
create index if not exists be_posts_created_idx on public.be_posts (created_at desc);

create table if not exists public.be_comments (
  id          bigint generated always as identity primary key,
  post_id     bigint not null references public.be_posts (id) on delete cascade,
  author_id   uuid references auth.users (id) on delete set null,
  author_name text check (author_name is null or char_length(author_name) <= 160),
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index if not exists be_comments_post_idx on public.be_comments (post_id, created_at);

create table if not exists public.be_requests (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  unit       text,
  kind       text not null check (kind in ('request', 'feedback', 'insurance')),
  body       text not null check (char_length(body) between 1 and 3000),
  status     text not null default 'open' check (status in ('open', 'in_progress', 'done')),
  board_note text check (board_note is null or char_length(board_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists be_requests_user_idx on public.be_requests (user_id, created_at desc);

create table if not exists public.be_settings (
  key        text primary key check (key in ('pay_url', 'dues_note', 'insurance_note')),
  value      text not null check (char_length(value) <= 2000),
  updated_at timestamptz not null default now(),
  -- The pay button only ever opens a Stripe hosted payment link.
  check (key <> 'pay_url' or value ~ '^https://buy\.stripe\.com/[A-Za-z0-9_/-]{6,120}$')
);

-- ── helpers ─────────────────────────────────────────────────────────────────

create or replace function public.be_year() returns integer
language sql stable set search_path = ''
as $$ select extract(year from (now() at time zone 'America/New_York'))::integer $$;

create or replace function public.be_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.be_admins a where a.user_id = (select auth.uid())) $$;

-- A member is the board, or a resident whose form is confirmed for this year.
create or replace function public.be_is_member() returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.be_is_admin() or exists (
    select 1 from public.be_residents r
    where r.user_id = (select auth.uid()) and r.confirmed_year >= public.be_year()
  )
$$;

create or replace function public.be_whoami() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'signed_in', (select auth.uid()) is not null,
    'is_admin', public.be_is_admin(),
    'unit', (select u.unit from public.be_units u where u.claimed_by = (select auth.uid()) and not u.is_board),
    'has_profile', exists (select 1 from public.be_residents r where r.user_id = (select auth.uid())),
    'is_member', public.be_is_member(),
    'year', public.be_year()
  )
$$;

-- The unit dropdown: resident units nobody has claimed yet. Never the codes.
create or replace function public.be_open_units() returns setof text
language sql stable security definer set search_path = ''
as $$
  select u.unit from public.be_units u
  where u.claimed_by is null and not u.is_board and (select auth.uid()) is not null
  order by u.unit
$$;

create or replace function public.be_claim_unit(p_unit text, p_code text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_row  public.be_units%rowtype;
  v_fail integer;
begin
  if v_uid is null then raise exception 'be_sign_in_required'; end if;
  if exists (select 1 from public.be_units u where u.claimed_by = v_uid) then
    raise exception 'be_already_claimed';
  end if;
  select count(*) into v_fail from public.be_claim_fails f
   where f.user_id = v_uid and f.at > now() - interval '1 hour';
  if v_fail >= 5 then raise exception 'be_too_many_tries'; end if;

  select * into v_row from public.be_units u where u.unit = p_unit for update;
  if not found or v_row.claimed_by is not null
     or v_row.invite_code <> upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')) then
    insert into public.be_claim_fails (user_id) values (v_uid);
    -- The failed attempt must survive, so report by value, not by exception.
    return 'be_wrong_code';
  end if;

  update public.be_units set claimed_by = v_uid, claimed_at = now() where unit = v_row.unit;
  if v_row.is_board then
    insert into public.be_admins (user_id) values (v_uid) on conflict do nothing;
    return 'board';
  end if;
  return v_row.unit;
end $$;

-- Board only: free a unit (owner sold, wrong person claimed) and issue a new code.
create or replace function public.be_release_unit(p_unit text) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_code text;
begin
  if not public.be_is_admin() then raise exception 'be_board_only'; end if;
  delete from public.be_residents r where r.unit = p_unit;
  update public.be_units
     set claimed_by = null, claimed_at = null,
         invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
   where unit = p_unit and not is_board
   returning invite_code into v_code;
  if v_code is null then raise exception 'be_unknown_unit'; end if;
  return v_code;
end $$;

-- The required resident form. Replaces cars and pets, and stamps this year.
create or replace function public.be_save_profile(
  p_full_name text, p_phone text, p_email text, p_has_pets boolean, p_vehicles jsonb, p_pets jsonb
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_unit text;
  v_item jsonb;
begin
  if v_uid is null then raise exception 'be_sign_in_required'; end if;
  select u.unit into v_unit from public.be_units u where u.claimed_by = v_uid and not u.is_board;
  if v_unit is null then raise exception 'be_claim_unit_first'; end if;
  if jsonb_typeof(coalesce(p_vehicles, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_vehicles, '[]'::jsonb)) > 6
     or jsonb_typeof(coalesce(p_pets, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_pets, '[]'::jsonb)) > 8 then
    raise exception 'be_bad_list';
  end if;
  if coalesce(p_has_pets, false) and jsonb_array_length(coalesce(p_pets, '[]'::jsonb)) = 0 then
    raise exception 'be_pet_type_required';
  end if;

  insert into public.be_residents (user_id, unit, full_name, phone, email, has_pets, confirmed_year)
  values (v_uid, v_unit, btrim(p_full_name), btrim(p_phone), lower(btrim(p_email)), coalesce(p_has_pets, false), public.be_year())
  on conflict (user_id) do update
    set full_name = excluded.full_name, phone = excluded.phone, email = excluded.email,
        has_pets = excluded.has_pets, confirmed_year = excluded.confirmed_year, updated_at = now();

  delete from public.be_vehicles v where v.user_id = v_uid;
  for v_item in select * from jsonb_array_elements(coalesce(p_vehicles, '[]'::jsonb)) loop
    insert into public.be_vehicles (user_id, make_model, color, plate)
    values (v_uid, btrim(v_item->>'make_model'), btrim(v_item->>'color'), upper(btrim(v_item->>'plate')));
  end loop;

  delete from public.be_pets p where p.user_id = v_uid;
  if coalesce(p_has_pets, false) then
    for v_item in select * from jsonb_array_elements(coalesce(p_pets, '[]'::jsonb)) loop
      insert into public.be_pets (user_id, kind) values (v_uid, btrim(v_item->>'kind'));
    end loop;
  end if;
end $$;

-- The name shown on a post or comment is set here, never by the browser.
-- Anonymous (author_id NULL) stores no account and no name.
create or replace function public.be_stamp_author() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_label text;
begin
  if new.author_id is null then
    new.author_name := null;
    return new;
  end if;
  if v_uid is null or not public.be_is_member() then raise exception 'be_members_only'; end if;
  new.author_id := v_uid;
  select r.full_name || ', Unit ' || r.unit into v_label from public.be_residents r where r.user_id = v_uid;
  new.author_name := coalesce(v_label, 'Bell Estates Board');
  return new;
end $$;

drop trigger if exists be_posts_stamp on public.be_posts;
create trigger be_posts_stamp before insert on public.be_posts
  for each row execute function public.be_stamp_author();
drop trigger if exists be_comments_stamp on public.be_comments;
create trigger be_comments_stamp before insert on public.be_comments
  for each row execute function public.be_stamp_author();

create or replace function public.be_stamp_request() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.user_id := (select auth.uid());
  new.unit := (select r.unit from public.be_residents r where r.user_id = new.user_id);
  new.status := 'open';
  new.board_note := null;
  return new;
end $$;

drop trigger if exists be_requests_stamp on public.be_requests;
create trigger be_requests_stamp before insert on public.be_requests
  for each row execute function public.be_stamp_request();

-- ── row level security ──────────────────────────────────────────────────────

alter table public.be_admins      enable row level security;
alter table public.be_units       enable row level security;
alter table public.be_claim_fails enable row level security;
alter table public.be_residents   enable row level security;
alter table public.be_vehicles    enable row level security;
alter table public.be_pets        enable row level security;
alter table public.be_posts       enable row level security;
alter table public.be_comments    enable row level security;
alter table public.be_requests    enable row level security;
alter table public.be_settings    enable row level security;

revoke all on table public.be_admins, public.be_units, public.be_claim_fails, public.be_residents,
  public.be_vehicles, public.be_pets, public.be_posts, public.be_comments, public.be_requests,
  public.be_settings from anon, authenticated;
grant all on table public.be_admins, public.be_units, public.be_claim_fails, public.be_residents,
  public.be_vehicles, public.be_pets, public.be_posts, public.be_comments, public.be_requests,
  public.be_settings to service_role;

grant select on table public.be_units, public.be_residents, public.be_vehicles, public.be_pets to authenticated;
grant select, insert, delete on table public.be_posts, public.be_comments to authenticated;
grant select, insert on table public.be_requests to authenticated;
grant update (status, board_note, updated_at) on table public.be_requests to authenticated;
grant select, insert, update on table public.be_settings to authenticated;

drop policy if exists be_units_board_read on public.be_units;
create policy be_units_board_read on public.be_units for select to authenticated
  using (public.be_is_admin());

drop policy if exists be_residents_read on public.be_residents;
create policy be_residents_read on public.be_residents for select to authenticated
  using (user_id = (select auth.uid()) or public.be_is_admin());

drop policy if exists be_vehicles_read on public.be_vehicles;
create policy be_vehicles_read on public.be_vehicles for select to authenticated
  using (user_id = (select auth.uid()) or public.be_is_admin());

drop policy if exists be_pets_read on public.be_pets;
create policy be_pets_read on public.be_pets for select to authenticated
  using (user_id = (select auth.uid()) or public.be_is_admin());

drop policy if exists be_posts_read on public.be_posts;
create policy be_posts_read on public.be_posts for select to authenticated
  using (public.be_is_member());
drop policy if exists be_posts_write on public.be_posts;
create policy be_posts_write on public.be_posts for insert to authenticated
  with check (public.be_is_member() and (author_id is null or author_id = (select auth.uid())));
drop policy if exists be_posts_remove on public.be_posts;
create policy be_posts_remove on public.be_posts for delete to authenticated
  using (public.be_is_admin() or author_id = (select auth.uid()));

drop policy if exists be_comments_read on public.be_comments;
create policy be_comments_read on public.be_comments for select to authenticated
  using (public.be_is_member());
drop policy if exists be_comments_write on public.be_comments;
create policy be_comments_write on public.be_comments for insert to authenticated
  with check (public.be_is_member() and (author_id is null or author_id = (select auth.uid())));
drop policy if exists be_comments_remove on public.be_comments;
create policy be_comments_remove on public.be_comments for delete to authenticated
  using (public.be_is_admin() or author_id = (select auth.uid()));

drop policy if exists be_requests_read on public.be_requests;
create policy be_requests_read on public.be_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.be_is_admin());
drop policy if exists be_requests_write on public.be_requests;
create policy be_requests_write on public.be_requests for insert to authenticated
  with check (public.be_is_member());
drop policy if exists be_requests_board_update on public.be_requests;
create policy be_requests_board_update on public.be_requests for update to authenticated
  using (public.be_is_admin()) with check (public.be_is_admin());

drop policy if exists be_settings_read on public.be_settings;
create policy be_settings_read on public.be_settings for select to authenticated
  using (public.be_is_member());
drop policy if exists be_settings_board_insert on public.be_settings;
create policy be_settings_board_insert on public.be_settings for insert to authenticated
  with check (public.be_is_admin());
drop policy if exists be_settings_board_update on public.be_settings;
create policy be_settings_board_update on public.be_settings for update to authenticated
  using (public.be_is_admin()) with check (public.be_is_admin());

-- Functions: signed in people only. Trigger functions are not callable directly.
revoke all on function public.be_year(), public.be_is_admin(), public.be_is_member(), public.be_whoami(),
  public.be_open_units(), public.be_claim_unit(text, text), public.be_release_unit(text),
  public.be_save_profile(text, text, text, boolean, jsonb, jsonb),
  public.be_stamp_author(), public.be_stamp_request() from public, anon;
grant execute on function public.be_year(), public.be_is_admin(), public.be_is_member(), public.be_whoami(),
  public.be_open_units(), public.be_claim_unit(text, text), public.be_release_unit(text),
  public.be_save_profile(text, text, text, boolean, jsonb, jsonb) to authenticated, service_role;

-- ── wall photos: a private bucket, members only ─────────────────────────────

insert into storage.buckets (id, name, public) values ('be-wall', 'be-wall', false)
on conflict (id) do nothing;

drop policy if exists "be wall read" on storage.objects;
create policy "be wall read" on storage.objects for select to authenticated
  using (bucket_id = 'be-wall' and public.be_is_member());
drop policy if exists "be wall upload" on storage.objects;
create policy "be wall upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'be-wall' and public.be_is_member());
drop policy if exists "be wall remove" on storage.objects;
create policy "be wall remove" on storage.objects for delete to authenticated
  using (bucket_id = 'be-wall' and public.be_is_admin());

commit;
