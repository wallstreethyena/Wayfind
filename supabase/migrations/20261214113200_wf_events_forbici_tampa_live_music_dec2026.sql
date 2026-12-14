-- The Forbici Tampa website links to the booking calendar with these 20 dated sets.
-- December 14 through 29, 2026, verified from published artist names and local set times.
-- Reversal: remove only the event IDs in this batch after checking for subsequent edits
-- or visitor references. Remove the exact Tampa inventory row only if still batch-owned
-- and no other event or visitor data now references it.
DO $curation$
DECLARE
  venue_id constant text := 'ChIJ9fWNyY_DwogRm-LWv0s5VF4';
  venue_name constant text := 'Forbici Modern Italian';
  venue_address constant text := '1633 W Snow Ave, Tampa, FL 33606';
  venue_lat constant double precision := 27.935887864442;
  venue_lng constant double precision := -82.476309014455;
  contact_url constant text := 'https://www.eatforbici.com/contact-tampa';
  music_url constant text := 'https://www.eatforbici.com/forbici-tampa-live-music';
  calendar_url constant text := 'https://livemusictampa.com/venue/forbicimodernitalian';
  census_url constant text := 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=1633+W+Snow+Ave%2C+Tampa%2C+FL+33606&benchmark=Public_AR_Current&format=json';
  checked_at constant timestamptz := '2026-12-14T06:33:20-05:00';
  series_id constant text := 'forbici-tampa-live-music';
  booked record;
  show_id text;
  show_name text;
BEGIN
  LOCK TABLE public.wf_inventory, public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  IF EXISTS (
    SELECT 1 FROM (
      SELECT place_id, name, lat, lng FROM public.wf_inventory
      UNION ALL
      SELECT place_id, name, lat, lng FROM public.wf_place_ids
    ) existing
    WHERE existing.place_id <> venue_id AND existing.name ILIKE '%forbici%'
      AND abs(existing.lat - venue_lat) < 0.01 AND abs(existing.lng - venue_lng) < 0.01
  ) THEN
    RAISE EXCEPTION 'Possible duplicate Forbici Tampa inventory identity';
  END IF;

  INSERT INTO public.wf_inventory (
    place_id, name, lat, lng, category, primary_type, metro, locality, county, postal_city, postal_city_source,
    google_types, tags, signals, independent_coords, source, status, needs_review, locked, excluded,
    last_verified_at, seen_at, refreshed_at
  ) VALUES (
    venue_id, venue_name, venue_lat, venue_lng, 'food', 'italian_restaurant', 'tampa', 'Tampa', 'Hillsborough',
    'Tampa', 'official_source', ARRAY['italian_restaurant','restaurant'], ARRAY['live-music'],
    jsonb_build_object(
      'state', 'FL', 'country', 'US', 'official_address', venue_address, 'identity_source', contact_url,
      'website', contact_url, 'live_music_source', music_url, 'identity_checked_at', checked_at
    ),
    jsonb_build_array(jsonb_build_object(
      'source', 'owner_verified', 'method', 'official-address-census-street-interpolation',
      'source_url', census_url, 'lat', venue_lat, 'lng', venue_lng, 'observed_at', checked_at, 'verified', true
    )), 'owner_verified_official_source', 'OPERATIONAL', false, false, false, checked_at, checked_at, checked_at
  ) ON CONFLICT (place_id) DO NOTHING;

  IF NOT EXISTS (
    SELECT 1 FROM public.wf_inventory existing
    WHERE existing.place_id = venue_id AND existing.name = venue_name
      AND existing.category = 'food' AND existing.metro = 'tampa' AND existing.locality = 'Tampa'
      AND existing.status = 'OPERATIONAL' AND existing.excluded IS NOT TRUE
      AND abs(existing.lat - venue_lat) < 0.001 AND abs(existing.lng - venue_lng) < 0.001
  ) THEN
    RAISE EXCEPTION 'Forbici Tampa inventory identity conflict';
  END IF;

  FOR booked IN
    SELECT * FROM (VALUES
      (DATE '2026-12-14', TIME '18:00', TIME '22:00', 'Joe Hite', 'joe-hite', 'booking_01M4685H6FJT5QSQFXWKG8QX71'),
      (DATE '2026-12-15', TIME '18:00', TIME '22:00', 'Daniel B. Marshall', 'daniel-b-marshall', 'booking_01KQAK6CV91TG6SHSFB4P7V7XK'),
      (DATE '2026-12-16', TIME '18:00', TIME '22:00', 'Evan Taylor Jones', 'evan-taylor-jones', 'booking_01M46837ERRRB1EVY8BJDX7C55'),
      (DATE '2026-12-17', TIME '18:00', TIME '22:00', 'Joe Hite', 'joe-hite', 'booking_01KTD00D8M1VWK1E41VGQ8FFM7'),
      (DATE '2026-12-18', TIME '16:00', TIME '19:00', 'Julian Negron', 'julian-negron', 'booking_01M5QA8YX13NE3TD2HSA54RDNP'),
      (DATE '2026-12-18', TIME '19:30', TIME '23:30', 'Elliot Dickinson', 'elliot-dickinson', 'booking_01M0AW2RTCTS2T7Z8TBEGWQFSW'),
      (DATE '2026-12-19', TIME '11:30', TIME '15:30', 'Andy Heath', 'andy-heath', 'booking_01M84KFG04FY8VGC8WQRAV64JX'),
      (DATE '2026-12-19', TIME '19:30', TIME '23:30', 'Ken Apperson', 'ken-apperson', 'booking_01M9AZ3B5GQQN9F7FDAJGZTVXH'),
      (DATE '2026-12-20', TIME '12:00', TIME '16:00', 'Mylon Shamble', 'mylon-shamble', 'booking_01M9F05PVR4P60DMNAT7WJRGXR'),
      (DATE '2026-12-20', TIME '18:00', TIME '22:00', 'Joe Hite', 'joe-hite', 'booking_01M4687EWFRVMPW62BTGYX1NG7'),
      (DATE '2026-12-21', TIME '18:00', TIME '22:00', 'Joe Hite', 'joe-hite', 'booking_01M46860X48M664FMGZMHQG0GV'),
      (DATE '2026-12-22', TIME '18:00', TIME '22:00', 'Daniel B. Marshall', 'daniel-b-marshall', 'booking_01KQAK6CVAMT313F4CHH6S44PX'),
      (DATE '2026-12-23', TIME '18:00', TIME '22:00', 'Evan Taylor Jones', 'evan-taylor-jones', 'booking_01M4683NNSP1KJYEHQVFCK5ETY'),
      (DATE '2026-12-24', TIME '18:00', TIME '22:00', 'Joe Hite', 'joe-hite', 'booking_01M61KYF9CHM0C9JB3A7P04SAF'),
      (DATE '2026-12-26', TIME '11:30', TIME '15:30', 'Matt Capps', 'matt-capps', 'booking_01M6KHTV36W5F2KMFNFRKS07GP'),
      (DATE '2026-12-26', TIME '19:30', TIME '23:30', 'Ken Apperson', 'ken-apperson', 'booking_01M0ATQ2TTD92M9K77RH7PAQFA'),
      (DATE '2026-12-27', TIME '12:00', TIME '16:00', 'Katie Lombardo', 'katie-lombardo', 'booking_01M6KPZHYZ6V5GP626G5E0DMFF'),
      (DATE '2026-12-27', TIME '18:00', TIME '22:00', 'Joe Hite', 'joe-hite', 'booking_01M4686Y6NPQ47RPYGCS8Z1QQ4'),
      (DATE '2026-12-28', TIME '18:00', TIME '22:00', 'Joe Hite', 'joe-hite', 'booking_01M4686FVA20V7E7PT5TR5NE8B'),
      (DATE '2026-12-29', TIME '18:00', TIME '22:00', 'Daniel B. Marshall', 'daniel-b-marshall', 'booking_01KQAK6CVBCR2M35ARV1S30086')
    ) AS schedule(day, starts, ends, artist, artist_slug, booking_id)
  LOOP
    show_id := series_id || '-' || to_char(booked.day, 'YYYY-MM-DD') || '-' || booked.artist_slug;
    show_name := booked.artist || ' Live';

    IF EXISTS (
      SELECT 1 FROM public.wf_events existing
      WHERE existing.event_id <> show_id
        AND (existing.slug = show_id OR (
          existing.start_date = booked.day AND existing.start_time = booked.starts
          AND (existing.place_id = venue_id OR existing.official_event_url = calendar_url
               OR (existing.city = 'Tampa' AND existing.venue ILIKE '%forbici%'))
        ))
    ) THEN
      RAISE EXCEPTION 'Conflicting catalog occurrence for %', show_id;
    END IF;

    INSERT INTO public.wf_events (
      event_id, event_series_id, event_name, short_title, year, slug,
      start_date, end_date, start_time, end_time, timezone, select_nights, event_status,
      venue, address, city, county, state, lat, lng, place_id, category, subcategory, tags,
      is_free, price_band, official_event_url, source_url, source_type, source_tier, verification_confidence,
      last_verified_at, verify_note, card_hook
    ) VALUES (
      show_id, series_id, show_name, booked.artist, 2026, show_id,
      booked.day, booked.day, booked.starts, booked.ends, 'America/New_York', false, 'scheduled',
      venue_name, venue_address, 'Tampa', 'Hillsborough', 'FL', venue_lat, venue_lng, venue_id,
      'music', 'live music', ARRAY['live-music'],
      NULL, NULL, calendar_url, calendar_url, 'official', 1, 'high', checked_at,
      'Forbici Tampa links to this booking calendar. Dated set ' || booked.booking_id ||
        ' confirms the performer and local start and end times. No admission price was published.',
      'Hear ' || booked.artist || ' live at Forbici in Hyde Park Village.'
    ) ON CONFLICT (event_id) DO NOTHING;

    IF NOT EXISTS (
      SELECT 1 FROM public.wf_events stored
      WHERE stored.event_id = show_id AND stored.slug = show_id AND stored.event_series_id = series_id
        AND stored.place_id = venue_id AND stored.start_date = booked.day AND stored.end_date = booked.day
        AND stored.start_time = booked.starts AND stored.end_time = booked.ends
        AND stored.timezone = 'America/New_York' AND stored.short_title = booked.artist
        AND stored.official_event_url = calendar_url
    ) THEN
      RAISE EXCEPTION 'Canonical occurrence identity mismatch for %', show_id;
    END IF;
  END LOOP;
END
$curation$;
