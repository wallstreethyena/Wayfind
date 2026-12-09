-- Bell Estates resident portal: let the board update a request from the page.
--
-- 20261209190000_be_resident_portal.sql gave `authenticated` UPDATE on only
-- three columns of be_requests (status, board_note, updated_at). That is
-- correct in PostgreSQL, but wf_client_permissions() (the contract
-- lib/policySnapshot.json is generated from, and what
-- scripts/check-client-writes-have-policies.mjs reads) models role x command
-- at table level, so it cannot see a column grant and the board's update from
-- the page would look unpoliced.
--
-- Same rule, expressed where the contract can see it: a table level UPDATE
-- grant, the existing board only UPDATE policy, and a trigger that refuses any
-- change to the resident's own words or identity.
--
-- Additive only. Reverse:
--   drop trigger if exists be_requests_guard on public.be_requests;
--   drop function if exists public.be_guard_request_update();
--   revoke update on table public.be_requests from authenticated;
--   grant update (status, board_note, updated_at) on table public.be_requests to authenticated;

begin;

create or replace function public.be_guard_request_update() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.user_id is distinct from old.user_id
     or new.unit is distinct from old.unit or new.kind is distinct from old.kind
     or new.body is distinct from old.body or new.created_at is distinct from old.created_at then
    raise exception 'be_request_locked';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists be_requests_guard on public.be_requests;
create trigger be_requests_guard before update on public.be_requests
  for each row execute function public.be_guard_request_update();

revoke all on function public.be_guard_request_update() from public, anon, authenticated;
grant update on table public.be_requests to authenticated;

commit;
