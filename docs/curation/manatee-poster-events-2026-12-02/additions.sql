-- Reviewed official listings, December 2, 2026. Both dated events are in Manatee County.
-- Existing rows, place pins, venue operating status and image rights are left to their owners.
DO $curation$
DECLARE
  event_row record;
BEGIN
  -- Keep the duplicate check and both inserts atomic against competing catalog writes.
  -- NOWAIT lets the caller retry if an ingestion job is already writing.
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;
  FOR event_row IN
    SELECT * FROM (VALUES
      (
        'christmas-in-cortez-2026', 'christmas-in-cortez', 'Christmas in Cortez',
        DATE '2026-12-12', TIME '12:00', TIME '15:00',
        'Florida Maritime Museum grounds', '4415 119th Street West, Cortez, FL 34215', 'Cortez',
        27.46775, -82.68078, 'holiday', 'family festival',
        ARRAY['christmas','holiday','2026','all-ages'], ARRAY['families','kids'],
        NULL::integer, true, 'free', 'free_admission',
        'https://www.floridamaritimemuseum.org/christmas-in-cortez',
        'https://www.floridamaritimemuseum.org/upcoming-events',
        'Free holiday crafts and Santa visits in historic Cortez.',
        'The museum grounds host a free afternoon festival with holiday crafts and lawn games. Santa visits take place inside the Cortez Cultural Center. The museum building stays closed for rehabilitation.',
        'The organizer confirms the date, times, free entry and parking. No reservations are required.'
      ),
      (
        'teen-wild-trails-rye-preserve-2026-12-09', 'teen-wild-trails-manatee', 'Teen Wild Trails at Rye Preserve',
        DATE '2026-12-09', TIME '09:00', TIME '11:30',
        'Rye Preserve, Woodstock Road NE meeting point', 'Woodstock Road NE, Parrish, FL 34219', 'Parrish',
        27.506157, -82.366278, 'outdoor', 'teen outdoor program',
        ARRAY['nature','teen-program'], ARRAY['families','teens'],
        13, NULL::boolean, NULL::text, NULL::text,
        'https://events.humanitix.com/teen-wild-trails-december2026',
        'https://events.humanitix.com/teen-wild-trails-december2026',
        'A county-led archery program for teens ages 13–17.',
        'Manatee County Natural Resources hosts this drop-off program for ages 13–17. Teens practice archery and play games. Registration is required. Meet at the Woodstock Road NE entrance to Rye Preserve.',
        'The county organizer confirms the date, times, ages and meeting-point coordinates. Price and remaining availability are unverified.'
      )
    ) AS reviewed(event_id, series_id, name, day, starts, ends, venue, address, city, lat, lng,
                  category, subcategory, tags, audience, minimum_age, is_free, price_band,
                  admission_offer, event_url, source_url, hook, summary, note)
  LOOP
    -- Reject a competing natural identity, including a renamed same-day organizer listing.
    IF EXISTS (
      SELECT 1 FROM public.wf_events current_event
      WHERE current_event.event_id IS DISTINCT FROM event_row.event_id
        AND (current_event.slug = event_row.event_id OR (
          current_event.start_date = event_row.day AND (
            current_event.event_series_id = event_row.series_id OR
            current_event.official_event_url = event_row.event_url OR
            (lower(trim(current_event.city)) = lower(event_row.city)
             AND lower(trim(current_event.event_name)) = lower(event_row.name))
          )
        ))
    ) THEN
      RAISE EXCEPTION 'Conflicting existing event for %; review before adding', event_row.event_id;
    END IF;

    INSERT INTO public.wf_events (
      event_id, event_series_id, event_name, short_title, year, slug,
      start_date, end_date, start_time, end_time, timezone, select_nights, event_status,
      venue, address, city, county, state, lat, lng, category, subcategory, tags, audience,
      minimum_age, is_free, price_band, admission_offer, official_event_url, source_url,
      source_type, source_tier, verification_confidence, last_verified_at, verify_note,
      card_hook, editorial_summary
    ) VALUES (
      event_row.event_id, event_row.series_id, event_row.name, event_row.name, 2026, event_row.event_id,
      event_row.day, event_row.day, event_row.starts, event_row.ends, 'America/New_York', false, 'scheduled',
      event_row.venue, event_row.address, event_row.city, 'Manatee', 'FL', event_row.lat, event_row.lng,
      event_row.category, event_row.subcategory, event_row.tags, event_row.audience, event_row.minimum_age,
      event_row.is_free, event_row.price_band, event_row.admission_offer, event_row.event_url,
      event_row.source_url, 'official', 1, 'high', TIMESTAMPTZ '2026-12-02 00:00:00-05',
      event_row.note, event_row.hook, event_row.summary
    ) ON CONFLICT (event_id) DO NOTHING;

    -- An existing canonical row may have newer copy or status. A different identity must roll back both additions.
    IF NOT EXISTS (
      SELECT 1 FROM public.wf_events stored
      WHERE stored.event_id = event_row.event_id AND stored.slug = event_row.event_id
        AND stored.event_series_id = event_row.series_id AND stored.start_date = event_row.day
        AND stored.official_event_url = event_row.event_url
    ) THEN
      RAISE EXCEPTION 'Canonical identity mismatch for %; review before adding', event_row.event_id;
    END IF;
  END LOOP;
END
$curation$;
