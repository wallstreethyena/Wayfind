-- Six single-day occurrences verified December 4, 2026.
-- Organizer and parking: https://roserchurch.com/anna-maria-vintage-flea-market/
-- Venue coordinates: Roser Sanctuary's Place in the Chamber event's JSON-LD,
-- https://annamariaislandchamber.org/event/the-vintage-flea/ (Census address match in the same block).
DO $market$
DECLARE
  series CONSTANT text := 'anna-maria-vintage-flea-market';
  organizer CONSTANT text := 'https://roserchurch.com/anna-maria-vintage-flea-market/';
  venue_address CONSTANT text := '512 Pine Avenue, Anna Maria, FL 34216';
  market_day date;
  market_id text;
  conflicting_id text;
BEGIN
  -- Check aliases and insert under one lock, including when an import is already running.
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  FOREACH market_day IN ARRAY ARRAY[
    DATE '2026-12-12', DATE '2027-01-01', DATE '2027-01-16',
    DATE '2027-02-13', DATE '2027-03-20', DATE '2027-04-10'
  ] LOOP
    market_id := series || '-' || to_char(market_day, 'YYYY-MM-DD');
    SELECT e.event_id INTO conflicting_id
    FROM public.wf_events e
    CROSS JOIN LATERAL (
      SELECT regexp_replace(lower(concat_ws(' ', e.event_name, e.short_title, e.event_series_id, e.slug)), '[^a-z0-9]+', ' ', 'g') AS names,
             lower(concat_ws(' ', e.venue, e.address, e.city)) AS location
    ) normalized
    WHERE e.event_id <> market_id AND (
      e.slug = market_id OR (
        e.start_date <= market_day AND coalesce(e.end_date, e.start_date) >= market_day
        AND (
          e.event_series_id = series
          OR concat_ws(' ', e.official_event_url, e.source_url) ~* '(roserchurch[.]com/anna-maria-vintage-flea-market|annamariaislandchamber[.]org/event/the-vintage-flea)([/#?[:space:]]|$)'
          OR (
            (normalized.location ~ '(anna maria|roser|512[ ,]+pine|ginny.*jane|old iga)'
             OR normalized.names ~ '(anna maria|roser|ginny.*jane|old iga)')
            AND (normalized.names ~ '(^| )flea( |$)'
                 OR normalized.names ~ '(vintage|antique|ginny.*jane|old iga).*(market|fair|bazaar)'
                 OR normalized.names ~ '(market|fair|bazaar).*(vintage|antique|ginny.*jane|old iga)')
          )
        )
      )
    ) LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'Market occurrence % conflicts with existing event %', market_id, conflicting_id;
    END IF;

    INSERT INTO public.wf_events (
      event_id, event_series_id, slug, event_name, short_title, year,
      start_date, end_date, start_time, end_time, timezone, select_nights, event_status,
      venue, address, city, county, state, lat, lng, category, subcategory, tags, audience,
      is_free, price_min, price_max, price_band, admission_offer, official_ticket_url,
      official_event_url, source_url, source_type, source_tier, verification_confidence,
      last_verified_at, verify_note, card_hook, editorial_summary, schedule_note, parking_tip
    ) VALUES (
      market_id, series, market_id, 'Anna Maria Vintage Flea Market', 'Anna Maria Vintage Flea Market', extract(year FROM market_day)::integer,
      market_day, market_day, TIME '08:00', TIME '16:00', 'America/New_York', false, 'scheduled',
      'Roser Church Sanctuary parking lot', venue_address, 'Anna Maria', 'Manatee', 'FL', 27.5319273, -82.7330239,
      'community', 'flea-market', ARRAY['vintage','antiques','market'], ARRAY[]::text[],
      NULL, NULL, NULL, NULL, NULL, NULL,
      organizer, organizer, 'official-organizer', 1, 'high',
      TIMESTAMPTZ '2026-12-04 15:44:00+00', '2026-12-04: Roser Church confirms this market date, hours, location and parking. The island chamber corroborates the dates and venue.',
      'Shop for vintage art, jewelry and garden furniture behind Roser Church.',
      'The market that started at the old IGA with Ginny’s & Jane E’s now runs in the sanctuary parking lot on Pine Avenue. Look for antiques, coastal decor and repurposed finds.',
      'Open 8 a.m. to 4 p.m. Eastern on this date.',
      'Shop behind the sanctuary. Visitor parking is in the Fellowship Hall lot or across the road in the Thrift Shop lot.'
    ) ON CONFLICT (event_id) DO NOTHING;

    -- A replay can preserve later editorial work; a conflicting identity or schedule needs review.
    IF NOT EXISTS (
      SELECT 1 FROM public.wf_events e
      WHERE e.event_id = market_id AND e.slug = market_id AND e.event_series_id = series
        AND e.start_date = market_day AND e.end_date = market_day
        AND e.start_time = TIME '08:00' AND e.end_time = TIME '16:00'
        AND e.timezone = 'America/New_York' AND e.select_nights IS FALSE
        AND e.year = extract(year FROM market_day) AND e.venue = 'Roser Church Sanctuary parking lot'
        AND e.address = venue_address AND e.city = 'Anna Maria' AND e.state = 'FL'
        AND e.lat = 27.5319273 AND e.lng = -82.7330239 AND e.official_event_url = organizer
        AND e.is_free IS NULL AND e.price_min IS NULL AND e.price_max IS NULL
        AND e.price_band IS NULL AND e.admission_offer IS NULL AND e.official_ticket_url IS NULL
    ) THEN
      RAISE EXCEPTION 'Market identity or schedule mismatch for %', market_id;
    END IF;
  END LOOP;
END
$market$;
