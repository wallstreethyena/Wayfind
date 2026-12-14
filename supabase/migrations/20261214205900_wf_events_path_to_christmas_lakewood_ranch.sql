-- Peace Presbyterian Church confirms this exact 2026 occurrence.
-- Rollback, if required: confirm no newer editorial changes or linked visitor
-- data, then remove only the-path-to-christmas-lakewood-ranch-2026.
DO $curation$
DECLARE
  canonical_id constant text := 'the-path-to-christmas-lakewood-ranch-2026';
  series_id constant text := 'the-path-to-christmas-lakewood-ranch';
  event_day constant date := DATE '2026-12-20';
  organizer_url constant text := 'https://peacepcusa.com/the-path-to-christmas';
BEGIN
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  IF EXISTS (
    SELECT 1
    FROM public.wf_events existing
    WHERE existing.event_id <> canonical_id
      AND (
        existing.slug = canonical_id
        OR (existing.start_date = event_day AND (
          existing.event_series_id = series_id
          OR lower(rtrim(existing.official_event_url, '/')) = organizer_url
          OR (
            lower(btrim(existing.venue)) = 'peace presbyterian church'
            AND lower(btrim(existing.event_name)) IN ('the path to christmas', 'christmas on the path', 'path to christmas')
          )
        ))
      )
  ) THEN
    RAISE EXCEPTION 'Conflicting catalog event for %', canonical_id;
  END IF;

  INSERT INTO public.wf_events (
    event_id, event_series_id, event_name, short_title, year, slug,
    start_date, end_date, start_time, end_time, timezone, event_status,
    venue, address, city, county, state, lat, lng, category, subcategory, tags, audience,
    official_event_url, source_url, source_type, source_tier, verification_confidence,
    last_verified_at, verify_note, card_hook, editorial_summary
  ) VALUES (
    canonical_id, series_id, 'The Path to Christmas', 'The Path to Christmas', 2026, canonical_id,
    event_day, event_day, TIME '16:00', TIME '18:00', 'America/New_York', 'scheduled',
    'Peace Presbyterian Church', '12705 SR 64 E, Lakewood Ranch, FL 34212',
    'Lakewood Ranch', 'Manatee', 'FL', 27.4866646, -82.4149383, 'holiday', 'Christmas woodland walk',
    ARRAY['christmas','outdoor','carols','nativity','santa','family'], ARRAY['families','kids'],
    organizer_url, organizer_url, 'official', 1, 'high',
    TIMESTAMPTZ '2026-12-14 15:58:00-05',
    'The event-specific organizer page confirms December 20, 2026 and the scheduled times. The PC(USA) congregation directory confirms the address and coordinates. Admission and registration are unspecified.',
    'Follow a woodland path with Christmas carols and nativity scenes.',
    'Peace Presbyterian Church hosts an illuminated woodland walk in Lakewood Ranch. Children can make an ornament or write a letter to Santa, and families can stop for cookies and cider.'
  ) ON CONFLICT (event_id) DO NOTHING;

  IF NOT EXISTS (
    SELECT 1 FROM public.wf_events stored
    WHERE stored.event_id = canonical_id AND stored.slug = canonical_id
      AND stored.event_series_id = series_id AND stored.start_date = event_day
      AND stored.official_event_url = organizer_url
  ) THEN
    RAISE EXCEPTION 'Canonical identity mismatch for %', canonical_id;
  END IF;
END
$curation$;
