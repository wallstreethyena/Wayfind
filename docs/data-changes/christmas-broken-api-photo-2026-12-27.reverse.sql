-- Undo for docs/data-changes/christmas-broken-api-photo-2026-12-27.sql
-- Restores the six hero_image / hero_image_kind values read from production
-- on 2026-12-27, and only while the forward clear is still in place
-- (hero_image IS NULL AND hero_image_kind IS NULL).
-- Prepared only. Do not run unless the forward SQL was applied and Gabe
-- asks to reverse it.

BEGIN;

UPDATE public.wf_events
SET hero_image = '/api/photo?ref=places%2FChIJVw5hczQR24gRYBN31K3a81A%2Fphotos%2Fwfplacediscovery&w=800',
    hero_image_kind = 'venue',
    updated_at = now()
WHERE event_id = 'fever-santas-snow-adventure-estero-814152'
  AND hero_image IS NULL
  AND hero_image_kind IS NULL;

UPDATE public.wf_events
SET hero_image = '/api/photo?ref=places%2FChIJocBMRq9r24gR8FeYXS2uNvk%2Fphotos%2Fwfplacediscovery&w=800',
    hero_image_kind = 'venue',
    updated_at = now()
WHERE event_id = 'holiday-lights-calusa-nature-center-2026'
  AND hero_image IS NULL
  AND hero_image_kind IS NULL;

UPDATE public.wf_events
SET hero_image = '/api/photo?ref=places%2FChIJHWXmMdewwogRk8JI-PK3rS0%2Fphotos%2Fwfplacediscovery&w=800',
    hero_image_kind = 'venue',
    updated_at = now()
WHERE event_id = 'symphony-in-lights-wiregrass-2026'
  AND hero_image IS NULL
  AND hero_image_kind IS NULL;

UPDATE public.wf_events
SET hero_image = '/api/photo?ref=places%2FChIJlcmxZryGk4gRW9fiGV80gE0%2Fphotos%2Fwfplacediscovery&w=800',
    hero_image_kind = 'venue',
    updated_at = now()
WHERE event_id = 'oaks-by-the-bay-holiday-lights-panama-city-2026'
  AND hero_image IS NULL
  AND hero_image_kind IS NULL;

UPDATE public.wf_events
SET hero_image = '/api/photo?ref=places%2FChIJYybWKcrvwogRT8I06QALhdI%2Fphotos%2Fwfplacediscovery&w=800',
    hero_image_kind = 'venue',
    updated_at = now()
WHERE event_id = 'roberts-christmas-wonderland-2026'
  AND hero_image IS NULL
  AND hero_image_kind IS NULL;

UPDATE public.wf_events
SET hero_image = '/api/photo?ref=places%2FChIJBy0McjqO6IgRSpYFy6BLkAQ%2Fphotos%2Fwfplacediscovery&w=800',
    hero_image_kind = 'venue',
    updated_at = now()
WHERE event_id = 'kirby-family-farm-christmas-train-2026'
  AND hero_image IS NULL
  AND hero_image_kind IS NULL;

COMMIT;
