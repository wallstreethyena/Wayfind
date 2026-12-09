-- Owner request, December 9, 2026: The Breakfast Company's new Parrish location
-- (9564 Buffalo Rd, Palmetto, FL 34221, inside Gateway Commons) must list as a
-- breakfast place for Parrish and say it is new.
-- The row already exists (Google type sweep, seen 2026-12-03) but was typed
-- american_restaurant with no breakfast tag, no city and no description.
-- Identity: https://thebreakfastcompanyfl.com/ lists "Parrish, 9564 Buffalo Road,
-- Palmetto, FL 34221"; its Toast page is titled "The Breakfast Company - Parrish".
-- Update only. No rating, review count or score is written: the Wayfind Score
-- stays formula driven from provider ratings when the routine refresh brings them.
do $$
declare
  spot_id constant text := 'ChIJX8MaUgAjw4gRebBz-eMHMOE';
  checked_at constant timestamptz := '2026-12-09T00:00:00Z';
  touched integer;
begin
  update public.wf_inventory i set
    primary_type = 'breakfast_restaurant',
    tags = array['breakfast']::text[],
    cuisines = array['breakfast']::text[],
    locality = 'Parrish',
    postal_city = 'Palmetto',
    postal_city_source = 'official_source',
    editorial = 'New in Parrish. The Breakfast Company, a family owned breakfast and lunch restaurant with locations across Sarasota and Bradenton, has opened at Gateway Commons on Buffalo Road.',
    signals = coalesce(i.signals, '{}'::jsonb) || jsonb_build_object(
      'official_address','9564 Buffalo Rd, Palmetto, FL 34221',
      'official_website','https://thebreakfastcompanyfl.com/',
      'identity_source','https://order.toasttab.com/online/the-breakfast-company-parrish-9564-buffalo-road',
      'identity_checked_at',checked_at,
      'new_location_note','Owner confirmed open and new on 2026-12-09'
    ),
    last_verified_at = checked_at
  where i.place_id = spot_id
    and i.name = 'The Breakfast Company'
    and abs(i.lat - 27.5997082) < 0.001 and abs(i.lng - (-82.4985777)) < 0.001;
  get diagnostics touched = row_count;
  if touched <> 1 then raise exception 'Expected exactly one Breakfast Company Parrish row, touched %', touched; end if;
end $$;
