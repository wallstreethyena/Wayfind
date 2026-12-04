-- One number that moves whenever a place list could look different: a place
-- added or deleted, or a change to its name, location, category, status,
-- exclusion, photo or write-up. Servers remember area lists for up to six
-- hours (lib/inventoryAreaCache.js) and read this number about once a minute;
-- when it moves, every remembered list is thrown away at once.
-- Rating and review-count refreshes (signals) do not move it, so the steady
-- signal refresh crons do not empty the cache.
-- A sequence, not a counter row: nextval never blocks, so concurrent writers
-- to wf_inventory never queue behind each other. A rolled-back write may move
-- it too, which only costs one extra fresh read.
-- Additive only. Reverse: drop the two triggers, both functions and the sequence.
create sequence if not exists public.wf_inventory_list_version_seq;
revoke all on sequence public.wf_inventory_list_version_seq from public, anon, authenticated;

create or replace function public.wf_inventory_bump_list_version()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform nextval('public.wf_inventory_list_version_seq');
  return null;
end $$;
revoke all on function public.wf_inventory_bump_list_version() from public, anon, authenticated;

-- Read by the server (service role) through PostgREST: POST /rest/v1/rpc/wf_inventory_list_version
create or replace function public.wf_inventory_list_version()
returns bigint language sql stable security definer set search_path = public as $$
  select last_value from public.wf_inventory_list_version_seq
$$;
revoke all on function public.wf_inventory_list_version() from public, anon, authenticated;
grant execute on function public.wf_inventory_list_version() to service_role;

drop trigger if exists wf_inventory_list_version_ins_del on public.wf_inventory;
create trigger wf_inventory_list_version_ins_del
  after insert or delete on public.wf_inventory
  for each statement execute function public.wf_inventory_bump_list_version();

drop trigger if exists wf_inventory_list_version_upd on public.wf_inventory;
create trigger wf_inventory_list_version_upd
  after update on public.wf_inventory
  for each row
  when (old.name is distinct from new.name
     or old.lat is distinct from new.lat or old.lng is distinct from new.lng
     or old.category is distinct from new.category
     or old.secondary_categories is distinct from new.secondary_categories
     or old.primary_type is distinct from new.primary_type
     or old.status is distinct from new.status
     or old.excluded is distinct from new.excluded
     or old.locality is distinct from new.locality
     or old.photo_ref is distinct from new.photo_ref
     or old.editorial is distinct from new.editorial
     or old.editorial_card is distinct from new.editorial_card)
  execute function public.wf_inventory_bump_list_version();
