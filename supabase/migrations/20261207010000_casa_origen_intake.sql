-- Owner Reel intake, December 6, 2026 (https://www.instagram.com/reel/DgTYgAGAM5b/).
-- Casa Origen Farm Kitchen, 937 Central Ave, St. Petersburg, FL 33705.
-- Identity: St. Pete Catalyst (opened October 24, 2026) and St. Pete Rising.
-- Coordinates: US Census geocoder exact address match. Wayfind ID, insert only.
-- No provider rating, review count or provider ID was observed.
do $$
declare
  spot_id constant text := 'wfadd_casa_origen_farm_kitchen_st_petersburg';
  spot_name constant text := 'Casa Origen Farm Kitchen';
  spot_lat constant double precision := 27.771218354932;
  spot_lng constant double precision := -82.647261492236;
  checked_at constant timestamptz := '2026-12-07T00:00:00Z';
begin
  if exists (
    select 1 from (
      select place_id, name, lat, lng from public.wf_inventory
      union all select place_id, name, lat, lng from public.wf_place_ids
    ) p where p.place_id <> spot_id and abs(p.lat - spot_lat) < 0.01 and abs(p.lng - spot_lng) < 0.01
      and lower(p.name) like '%casa origen%'
  ) then raise exception 'Check possible duplicate identity for %', spot_name; end if;
  insert into public.wf_inventory (
    place_id, name, lat, lng, category, primary_type, metro, locality, county,
    postal_city, postal_city_source, cuisines, google_types, tags, signals, editorial,
    independent_coords, source, status, needs_review, locked, excluded, last_verified_at, seen_at, refreshed_at
  ) values (
    spot_id, spot_name, spot_lat, spot_lng, 'food', 'restaurant', 'st-pete', 'St. Petersburg', 'Pinellas',
    'St. Petersburg', 'official_source', array[]::text[], array[]::text[], array[]::text[],
    jsonb_build_object(
      'state','FL', 'country','US',
      'identity_source','https://stpetecatalyst.com/zaps/casa-origen-farm-kitchen-opens-on-central/',
      'official_instagram','https://www.instagram.com/casa.origen/',
      'official_address','937 Central Ave, St. Petersburg, FL 33705',
      'score_status','awaiting_verified_rating_signals',
      'identity_checked_at',checked_at, 'intake_batch','owner_reel_20261206'
    ),
    'Casa Origen Farm Kitchen is a farm-to-table restaurant on Central Avenue in the EDGE District of downtown St. Petersburg. It opened in October 2026 with organic food cooked without seed oils.',
    jsonb_build_array(jsonb_build_object(
      'source','owner_verified', 'method','official-address-census-street-interpolation',
      'source_url','https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=937+Central+Ave%2C+St.+Petersburg%2C+FL+33705',
      'lat',spot_lat, 'lng',spot_lng, 'observed_at',checked_at, 'verified',true
    )), 'owner_verified_official_source', 'OPERATIONAL', false, false, false, checked_at, checked_at, checked_at
  ) on conflict (place_id) do nothing;
  if not exists (select 1 from public.wf_inventory i where i.place_id=spot_id and i.name=spot_name and abs(i.lat-spot_lat)<0.001 and abs(i.lng-spot_lng)<0.001) then
    raise exception 'Identity conflict for %', spot_id;
  end if;
end $$;
