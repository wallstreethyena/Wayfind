-- Forbici Tampa's own booking calendar, rechecked December 14, 2026.
-- Daniel B. Marshall replaces Joe Hite on December 14. The December 30 and 31
-- bookings were outside the original published window.
-- If reversal is needed, remove only the three inserted IDs after checking
-- for newer edits or references. Restore Joe Hite only with new venue proof.
DO $curation$
DECLARE
  venue_id constant text := 'ChIJ9fWNyY_DwogRm-LWv0s5VF4';
  series_id constant text := 'forbici-tampa-live-music';
  calendar_url constant text := 'https://livemusictampa.com/venue/forbicimodernitalian';
  checked_at constant timestamptz := '2026-12-14 15:58:00-05';
  previous_id constant text := 'forbici-tampa-live-music-2026-12-14-joe-hite';
  replacement_note constant text := 'Forbici now lists Daniel B. Marshall for this Dec 14 set, from 6 to 10 p.m. Eastern.';
  previous public.wf_events%ROWTYPE;
  booked record;
  show_id text;
BEGIN
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  SELECT old.* INTO previous
  FROM public.wf_events old
  WHERE old.event_id = previous_id AND old.slug = previous_id
    AND old.event_series_id = series_id AND old.place_id = venue_id
    AND old.venue = 'Forbici Modern Italian' AND old.city = 'Tampa'
    AND old.address = '1633 W Snow Ave, Tampa, FL 33606'
    AND old.start_date = DATE '2026-12-14' AND old.end_date = DATE '2026-12-14'
    AND old.short_title = 'Joe Hite' AND old.start_time = TIME '18:00' AND old.end_time = TIME '22:00'
    AND old.timezone = 'America/New_York' AND old.official_event_url = calendar_url;

  IF NOT FOUND OR (previous.event_status IS DISTINCT FROM 'scheduled'
      AND (previous.event_status IS DISTINCT FROM 'paused'
           OR previous.schedule_note IS DISTINCT FROM replacement_note)) THEN
    RAISE EXCEPTION 'Canonical identity or state mismatch for %', previous_id;
  END IF;

  -- Preserve the old record without claiming the venue cancelled the slot.
  IF previous.event_status = 'scheduled' THEN
    UPDATE public.wf_events
    SET event_status = 'paused', schedule_note = replacement_note,
        verify_note = concat_ws(' ', previous.verify_note, 'December 14 recheck:', replacement_note),
        last_verified_at = checked_at, updated_at = now()
    WHERE event_id = previous_id;
  END IF;

  FOR booked IN
    SELECT * FROM (VALUES
      (DATE '2026-12-14', TIME '18:00', TIME '22:00', 'Daniel B. Marshall', 'daniel-b-marshall',
       'The venue calendar lists Daniel B. Marshall for this slot, booking_01M9TYG7YD9PW7E115H92NNABZ.'),
      (DATE '2026-12-30', TIME '18:00', TIME '22:00', 'Evan Taylor Jones', 'evan-taylor-jones',
       'The venue calendar confirms this set, booking_01M468415M0G6CSY9839XTM05X.'),
      (DATE '2026-12-31', TIME '19:00', TIME '23:00', 'Ken Apperson', 'ken-apperson',
       'The venue calendar confirms this set, booking_01M7NKDWW4YERET808XRNZQY4N.')
    ) AS schedule(day, starts, ends, artist, artist_slug, note)
  LOOP
    show_id := series_id || '-' || to_char(booked.day, 'YYYY-MM-DD') || '-' || booked.artist_slug;

    IF EXISTS (
      SELECT 1 FROM public.wf_events existing
      WHERE existing.event_id <> show_id
        AND (existing.slug = show_id OR (
          existing.event_status IN ('scheduled', 'sold_out')
          AND existing.start_date = booked.day AND existing.start_time = booked.starts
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
      show_id, series_id, booked.artist || ' Live', booked.artist, 2026, show_id,
      booked.day, booked.day, booked.starts, booked.ends, previous.timezone, false, 'scheduled',
      previous.venue, previous.address, previous.city, previous.county, previous.state,
      previous.lat, previous.lng, venue_id, 'music', 'live music', ARRAY['live-music'],
      NULL, NULL, calendar_url, calendar_url, 'official', 1, 'high', checked_at, booked.note,
      'Hear ' || booked.artist || ' live at Forbici in Hyde Park Village.'
    ) ON CONFLICT (event_id) DO NOTHING;

    IF NOT EXISTS (
      SELECT 1 FROM public.wf_events stored
      WHERE stored.event_id = show_id AND stored.slug = show_id AND stored.event_series_id = series_id
        AND stored.place_id = venue_id AND stored.start_date = booked.day AND stored.end_date = booked.day
        AND stored.start_time = booked.starts AND stored.end_time = booked.ends
        AND stored.short_title = booked.artist AND stored.event_status = 'scheduled'
        AND stored.timezone = previous.timezone AND stored.official_event_url = calendar_url
    ) THEN
      RAISE EXCEPTION 'Canonical occurrence identity mismatch for %', show_id;
    END IF;
  END LOOP;
END
$curation$;
