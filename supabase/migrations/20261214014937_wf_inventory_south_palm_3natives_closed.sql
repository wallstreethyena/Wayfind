-- 46 S Palm Avenue, Unit 46, Sarasota. The Sarasota Herald-Tribune reported
-- the permanent closure notice on the storefront on November 30, 2026.
-- https://www.aol.com/articles/major-sarasota-restaurant-closings-openings-000238000.html
-- https://www.restaurantji.com/fl/sarasota/3natives-4/
-- Preserve the listing and all references. The lock prevents automatic
-- reactivation. Reverse only this change by restoring OPERATIONAL, null
-- exclusion_reason and locked=false on this same ID and matching reason.
do $$
declare
  target constant text := 'ChIJS3ph1cZBw4gRMN6aPhWyqWA';
  reason constant text := 'closed_permanently:sarasota_herald_tribune_2026-11-30_south_palm';
  r record;
  changed integer;
begin
  select name, metro, locality, lat, lng, status, locked, excluded, exclusion_reason
    into strict r from public.wf_inventory where place_id = target for update;
  if r.name is distinct from '3Natives' or r.metro is distinct from 'manatee-sarasota'
     or r.locality is distinct from 'Sarasota' or r.excluded is distinct from false
     or r.lat is null or abs(r.lat - 27.3348147) > 0.0001
     or r.lng is null or abs(r.lng + 82.5431691) > 0.0001 then
    raise exception 'Unexpected South Palm place identity or exclusion';
  end if;
  if r.status = 'CLOSED_PERMANENTLY' and r.locked and r.exclusion_reason = reason then
    return;
  end if;
  update public.wf_inventory
     set status = 'CLOSED_PERMANENTLY', locked = true, exclusion_reason = reason
   where place_id = target and status = 'OPERATIONAL'
     and locked = false and exclusion_reason is null;
  get diagnostics changed = row_count;
  if changed <> 1 then
    raise exception 'Expected exactly one unlocked South Palm record, changed %', changed;
  end if;
end
$$;
