-- Prepared only. Do not run until Gabe approves.
-- Clears six wf_events.hero_image values that point at /api/photo URLs
-- which answered HTTP 404 {"error":"no photo"} on 2026-12-27.
-- No replacement photo is written. Cards keep the designed no-photo tile
-- unless a later rights-cleared photo is attached through the photo lane.
--
-- Compare-and-swap: each UPDATE matches event_id AND the exact dead URL
-- AND hero_image_kind = 'venue'. A row that already changed is left alone
-- and the statement reports 0 rows for that id.
--
-- Events (live read 2026-12-27, project Wayfind):
--   fever-santas-snow-adventure-estero-814152          Santa's SNOW! Adventure
--   holiday-lights-calusa-nature-center-2026           Holiday Lights at Calusa
--   symphony-in-lights-wiregrass-2026                  Symphony in Lights at Wiregrass
--   oaks-by-the-bay-holiday-lights-panama-city-2026    Oaks by the Bay
--   roberts-christmas-wonderland-2026                  Robert's Christmas Wonderland
--   kirby-family-farm-christmas-train-2026             Kirby Family Farm Christmas Train (ended 2026-12-26)
--
-- Undo: docs/data-changes/christmas-broken-api-photo-2026-12-27.reverse.sql

BEGIN;

UPDATE public.wf_events
SET hero_image = NULL,
    hero_image_kind = NULL,
    updated_at = now()
WHERE event_id = 'fever-santas-snow-adventure-estero-814152'
  AND hero_image = '/api/photo?ref=places%2FChIJVw5hczQR24gRYBN31K3a81A%2Fphotos%2Fwfplacediscovery&w=800'
  AND hero_image_kind = 'venue';

UPDATE public.wf_events
SET hero_image = NULL,
    hero_image_kind = NULL,
    updated_at = now()
WHERE event_id = 'holiday-lights-calusa-nature-center-2026'
  AND hero_image = '/api/photo?ref=places%2FChIJocBMRq9r24gR8FeYXS2uNvk%2Fphotos%2Fwfplacediscovery&w=800'
  AND hero_image_kind = 'venue';

UPDATE public.wf_events
SET hero_image = NULL,
    hero_image_kind = NULL,
    updated_at = now()
WHERE event_id = 'symphony-in-lights-wiregrass-2026'
  AND hero_image = '/api/photo?ref=places%2FChIJHWXmMdewwogRk8JI-PK3rS0%2Fphotos%2Fwfplacediscovery&w=800'
  AND hero_image_kind = 'venue';

UPDATE public.wf_events
SET hero_image = NULL,
    hero_image_kind = NULL,
    updated_at = now()
WHERE event_id = 'oaks-by-the-bay-holiday-lights-panama-city-2026'
  AND hero_image = '/api/photo?ref=places%2FChIJlcmxZryGk4gRW9fiGV80gE0%2Fphotos%2Fwfplacediscovery&w=800'
  AND hero_image_kind = 'venue';

UPDATE public.wf_events
SET hero_image = NULL,
    hero_image_kind = NULL,
    updated_at = now()
WHERE event_id = 'roberts-christmas-wonderland-2026'
  AND hero_image = '/api/photo?ref=places%2FChIJYybWKcrvwogRT8I06QALhdI%2Fphotos%2Fwfplacediscovery&w=800'
  AND hero_image_kind = 'venue';

UPDATE public.wf_events
SET hero_image = NULL,
    hero_image_kind = NULL,
    updated_at = now()
WHERE event_id = 'kirby-family-farm-christmas-train-2026'
  AND hero_image = '/api/photo?ref=places%2FChIJBy0McjqO6IgRSpYFy6BLkAQ%2Fphotos%2Fwfplacediscovery&w=800'
  AND hero_image_kind = 'venue';

COMMIT;
