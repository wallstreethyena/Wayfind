-- Owner request, December 30, 2026: every place in the "Whose Table?" Reel must be on
-- Wayfind. The three hotels were already listed; their New Year's Eve nights were not.
-- Sources read December 30, 2026:
--   Fontainebleau: its own David Guetta page (9 PM to 2 AM, 21 and over, tickets online).
--   The Don CeSar: its own events page (gala, 7 PM to 1 AM, 21 and over, tickets).
--   Villa Casa Casuarina: Gianni's OpenTable page (bar package 10 PM to 1 AM, 21 and over).
-- Prices are not stored; each card sends people to the official page for the live price.
-- Coordinates are those of the hotels' existing wf_inventory rows.
-- Rollback: remove only the three event_ids below after checking for newer edits.
DO $curation$
DECLARE
  read_at constant timestamptz := TIMESTAMPTZ '2026-12-30 07:20:00-05';
  ids constant text[] := ARRAY[
    'fontainebleau-david-guetta-new-years-eve-miami-beach-2026',
    'don-cesar-golden-age-of-hollywood-new-years-eve-2026',
    'villa-casa-casuarina-new-years-eve-miami-beach-2026'];
BEGIN
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  IF EXISTS (
    SELECT 1 FROM public.wf_events e
    WHERE e.event_id <> ALL (ids)
      AND e.start_date <= DATE '2026-12-31' AND coalesce(e.end_date, e.start_date) >= DATE '2026-12-31'
      AND (e.slug = ANY (ids)
        OR lower(e.event_name) LIKE '%guetta%'
        OR lower(e.event_name) LIKE '%golden age of hollywood%'
        OR lower(e.venue) LIKE '%fontainebleau%'
        OR lower(e.venue) LIKE '%don cesar%'
        OR lower(e.venue) LIKE '%casuarina%')
  ) THEN
    RAISE EXCEPTION 'A New Year''s Eve row for one of these hotels already exists';
  END IF;

  INSERT INTO public.wf_events (
    event_id, event_series_id, event_name, short_title, year, slug,
    start_date, end_date, start_time, end_time, timezone, event_status, select_nights, schedule_note,
    venue, address, city, county, state, lat, lng, place_id, category, subcategory, tags, audience, minimum_age,
    admission_offer, is_free, official_event_url, official_ticket_url, source_url, source_type, source_tier,
    verification_confidence, last_verified_at, verify_note, hero_image, hero_image_kind, card_hook, editorial_summary
  ) VALUES
  (
    ids[1], 'fontainebleau-new-years-eve-miami-beach', 'Fontainebleau Presents David Guetta: New Year''s Eve', 'David Guetta NYE at Fontainebleau', 2026, ids[1],
    DATE '2026-12-31', DATE '2027-01-01', TIME '21:00', TIME '02:00', 'America/New_York', 'scheduled', false,
    'Opens at 9 PM, music until 2 AM. 21 and over. Tickets are sold online; the hotel says door sales are limited and not guaranteed.',
    'Fontainebleau Miami Beach', '4441 Collins Ave, Miami Beach, FL 33140', 'Miami Beach', 'Miami-Dade', 'FL', 25.8178372, -80.1227119,
    'ChIJa9H1aRWz2YgRViJgfHukwNg', 'nightlife', 'nye', ARRAY['new-years','new-years-eve','nightlife','live-music','after-dark'], ARRAY['adults'], 21,
    'paid', false, 'https://www.fontainebleau.com/nye-david-guetta/', 'https://www.fontainebleau.com/nye-david-guetta/', 'https://www.fontainebleau.com/nye-david-guetta/',
    'official-venue', 1, 'high', read_at,
    'The hotel''s own page: December 31, 2026, general admission and tables open 9 PM, entertainment 9 PM to 2 AM, 21 and over, tickets online.',
    '/api/photo?ref=places%2FChIJa9H1aRWz2YgRViJgfHukwNg%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'David Guetta plays into 2027 at the Miami Beach hotel that opened in 1954.',
    'Fontainebleau Miami Beach brings in David Guetta for New Year''s Eve, with music from 9 PM to 2 AM. It is 21 and over, with tickets sold online.'
  ),
  (
    ids[2], 'don-cesar-new-years-eve-gala', 'The Golden Age of Hollywood: A New Year''s Eve Gala', 'Don CeSar NYE Gala', 2026, ids[2],
    DATE '2026-12-31', DATE '2027-01-01', TIME '19:00', TIME '01:00', 'America/New_York', 'scheduled', false,
    '7 PM to 1 AM. 21 and over. Advance tickets; check the hotel page for what is left.',
    'The Don CeSar', '3400 Gulf Blvd, St. Pete Beach, FL 33706', 'St. Pete Beach', 'Pinellas', 'FL', 27.7093409, -82.7372652,
    'ChIJWYpZXd0Dw4gRqkbKuCLcZAE', 'nightlife', 'nye', ARRAY['new-years','new-years-eve','date-night','after-dark'], ARRAY['adults','couples'], 21,
    'paid', false, 'https://www.doncesar.com/experiences/holidays-events-and-things-to-do/?eventId=01a17efd-b4ec-734c-9b3b-9b40339681c9',
    'https://www.doncesar.com/experiences/holidays-events-and-things-to-do/?eventId=01a17efd-b4ec-734c-9b3b-9b40339681c9',
    'https://www.doncesar.com/experiences/holidays-events-and-things-to-do/?eventId=01a17efd-b4ec-734c-9b3b-9b40339681c9',
    'official-venue', 1, 'high', read_at,
    'The hotel''s own events page (loads in a browser): December 31, 2026, 7 PM to 1 AM, 21 and over, red carpet, buy tickets button.',
    '/api/photo?ref=places%2FChIJWYpZXd0Dw4gRqkbKuCLcZAE%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Walk a red carpet into 2027 at the pink palace on St. Pete Beach.',
    'The Don CeSar, the pink hotel on St. Pete Beach, goes old Hollywood for New Year''s Eve, with a red carpet gala from 7 PM to 1 AM. It is 21 and over with advance tickets.'
  ),
  (
    ids[3], 'villa-casa-casuarina-new-years-eve', 'New Year''s Eve at Gianni''s, the Former Versace Mansion', 'NYE at the Versace Mansion', 2026, ids[3],
    DATE '2026-12-31', DATE '2027-01-01', TIME '22:00', TIME '01:00', 'America/New_York', 'scheduled', false,
    'Bar package from 10 PM to 1 AM, prepaid, 21 and over. Dinner seatings are booked separately, so check with the restaurant.',
    'Gianni''s at The Villa Casa Casuarina', '1116 Ocean Dr, Miami Beach, FL 33139', 'Miami Beach', 'Miami-Dade', 'FL', 25.7819726, -80.130654,
    'ChIJPxh9HpK02YgRw4dfWY2eMpY', 'nightlife', 'nye', ARRAY['new-years','new-years-eve','date-night','after-dark'], ARRAY['adults','couples'], 21,
    'paid', false, 'https://www.opentable.com/giannis', 'https://www.opentable.com/giannis', 'https://www.opentable.com/giannis',
    'official-ticketing', 1, 'high', read_at,
    'Gianni''s OpenTable page: NYE Bar Package 10PM-1AM, December 31, 2026 only, prepaid, 21 and over, 1116 Ocean Drive.',
    '/api/photo?ref=places%2FChIJPxh9HpK02YgRw4dfWY2eMpY%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Toast 2027 inside Gianni Versace''s old mansion on Ocean Drive.',
    'Gianni''s, the restaurant inside the former Versace mansion on Ocean Drive, sells a New Year''s Eve bar package from 10 PM to 1 AM. It is prepaid and 21 and over.'
  )
  ON CONFLICT (event_id) DO NOTHING;

  IF (SELECT count(*) FROM public.wf_events s WHERE s.event_id = ANY (ids) AND s.slug = s.event_id AND s.start_date = DATE '2026-12-31') <> 3 THEN
    RAISE EXCEPTION 'Canonical identity mismatch for the hotel New Year''s Eve rows';
  END IF;
END
$curation$;
