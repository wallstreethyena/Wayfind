-- Owner request, December 30, 2026: Cap's Place was in the "Whose Table?" Reel but not on Wayfind.
-- Cap's Place Island Restaurant, dock at 2765 NE 28th Ct, Lighthouse Point, FL 33064.
-- Identity, address, boat ride and history: https://www.capsplace.com/
-- Coordinates: US Census geocoder exact address match for the dock.
-- The place_id is the venue's own Google place ID. No rating or review count is stored.
-- Insert only. Rollback: remove this one place_id after checking for newer edits.
do $$
declare
  spot_id constant text := 'ChIJM0j_i7Pi2IgRebYATSM6YQ8';
  spot_name constant text := 'Cap''s Place Island Restaurant';
  spot_lat constant double precision := 26.267133120782;
  spot_lng constant double precision := -80.085601756731;
  checked_at constant timestamptz := '2026-12-30T12:20:00Z';
begin
  if exists (
    select 1 from (
      select place_id, name, lat, lng from public.wf_inventory
      union all select place_id, name, lat, lng from public.wf_place_ids
    ) p where p.place_id <> spot_id and abs(p.lat - spot_lat) < 0.02 and abs(p.lng - spot_lng) < 0.02
      and lower(p.name) like 'cap%s place%'
  ) then raise exception 'Check possible duplicate identity for %', spot_name; end if;
  insert into public.wf_inventory (
    place_id, name, lat, lng, category, primary_type, metro, locality, county,
    postal_city, postal_city_source, cuisines, google_types, tags, signals, editorial,
    independent_coords, source, status, needs_review, locked, excluded, last_verified_at, seen_at, refreshed_at
  ) values (
    spot_id, spot_name, spot_lat, spot_lng, 'food', 'seafood_restaurant', 'broward', 'Lighthouse Point', 'Broward',
    'Lighthouse Point', 'official_source', array[]::text[], array[]::text[], array[]::text[],
    jsonb_build_object(
      'state','FL', 'country','US',
      'identity_source','https://www.capsplace.com/',
      'official_website','https://www.capsplace.com/',
      'official_address','2765 NE 28th Ct, Lighthouse Point, FL 33064',
      'score_status','awaiting_verified_rating_signals',
      'identity_checked_at',checked_at, 'intake_batch','owner_reel_20261230'
    ),
    'Cap''s Place is a seafood restaurant on an island in Lighthouse Point that you reach on its own boat. It began in the 1920s as a casino and speakeasy, and guests still board at the dock on NE 28th Court.',
    jsonb_build_array(jsonb_build_object(
      'source','owner_verified', 'method','official-address-census-street-interpolation',
      'source_url','https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=2765+NE+28th+Ct%2C+Lighthouse+Point%2C+FL+33064',
      'lat',spot_lat, 'lng',spot_lng, 'observed_at',checked_at, 'verified',true
    )), 'owner_verified_official_source', 'OPERATIONAL', false, false, false, checked_at, checked_at, checked_at
  ) on conflict (place_id) do nothing;
  if not exists (select 1 from public.wf_inventory i where i.place_id=spot_id and i.status='OPERATIONAL' and abs(i.lat-spot_lat)<0.01 and abs(i.lng-spot_lng)<0.01) then
    raise exception 'Identity conflict for %', spot_id;
  end if;
end $$;
