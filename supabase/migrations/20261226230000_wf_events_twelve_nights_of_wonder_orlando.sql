-- Orlando World Center Marriott's own fall and winter page confirms this exact
-- 2026 run: December 20-31, 6-9 PM, fireworks 12/26, 12/28, 12/30 at 9 PM and
-- 12/31 at 11:59 PM. The hotel names no price and does not say whether people
-- who are not staying at the hotel can attend, so admission stays unknown and
-- the schedule note tells visitors to check with the hotel.
-- Rollback, if required: confirm no newer editorial changes or linked visitor
-- data, then remove only twelve-nights-of-wonder-orlando-2026.
DO $curation$
DECLARE
  canonical_id constant text := 'twelve-nights-of-wonder-orlando-2026';
  series_id constant text := 'twelve-nights-of-wonder-orlando-world-center-marriott';
  first_day constant date := DATE '2026-12-20';
  last_day constant date := DATE '2026-12-31';
  organizer_url constant text := 'https://www.marriott.com/en-us/hotels/mcowc-orlando-world-center-marriott/experiences/explore-orlando/fall-winter/';
BEGIN
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  IF EXISTS (
    SELECT 1
    FROM public.wf_events existing
    WHERE existing.event_id <> canonical_id
      AND (
        existing.slug = canonical_id
        OR (existing.start_date <= last_day AND coalesce(existing.end_date, existing.start_date) >= first_day AND (
          existing.event_series_id = series_id
          OR lower(rtrim(existing.official_event_url, '/')) = rtrim(organizer_url, '/')
          OR lower(btrim(existing.event_name)) IN ('twelve nights of wonder', '12 nights of wonder')
          OR (
            lower(btrim(existing.venue)) = 'orlando world center marriott'
            AND lower(existing.event_name) LIKE '%wonder%'
          )
        ))
      )
  ) THEN
    RAISE EXCEPTION 'Conflicting catalog event for %', canonical_id;
  END IF;

  INSERT INTO public.wf_events (
    event_id, event_series_id, event_name, short_title, year, slug,
    start_date, end_date, start_time, end_time, timezone, event_status, select_nights, schedule_note,
    venue, address, city, county, state, lat, lng, category, subcategory, tags, audience,
    admission_offer, official_event_url, source_url, source_type, source_tier, verification_confidence,
    last_verified_at, verify_note, card_hook, editorial_summary
  ) VALUES (
    canonical_id, series_id, 'Twelve Nights of Wonder', 'Twelve Nights of Wonder', 2026, canonical_id,
    first_day, last_day, TIME '18:00', TIME '21:00', 'America/New_York', 'scheduled', false,
    'Fireworks on December 26, 28 and 30 at 9 PM, and on December 31 at 11:59 PM. Entry for people who are not staying at the hotel is not confirmed, so check with the hotel before you go.',
    'Orlando World Center Marriott', '8701 World Center Drive, Orlando, FL 32821',
    'Orlando', 'Orange', 'FL', 28.3600860, -81.5085820, 'holiday', 'Holiday village and fireworks',
    ARRAY['christmas','holiday','winter-village','carousel','fireworks','family'], ARRAY['families','kids'],
    'unknown', organizer_url, organizer_url, 'official', 1, 'high',
    TIMESTAMPTZ '2026-12-26 17:45:00-05',
    'The hotel''s own fall and winter page confirms Twelve Nights of Wonder on December 20-31, 2026, 6-9 PM, with fireworks on 12/26, 12/28 and 12/30 at 9 PM and 12/31 at 11:59 PM. The hotel information page confirms the address and coordinates. Admission and access for non-guests are unspecified.',
    'Stroll a winter village with a holiday carousel, a train trail and roaming performers.',
    'Orlando World Center Marriott turns part of its resort into a winter village of themed houses from 6 to 9 PM every night through December 31. There is a holiday carousel, a train trail, roaming holiday performers and characters, festive music, and treats and drinks, with fireworks on select nights.'
  ) ON CONFLICT (event_id) DO NOTHING;

  IF NOT EXISTS (
    SELECT 1 FROM public.wf_events stored
    WHERE stored.event_id = canonical_id AND stored.slug = canonical_id
      AND stored.event_series_id = series_id AND stored.start_date = first_day
      AND stored.end_date = last_day AND stored.official_event_url = organizer_url
  ) THEN
    RAISE EXCEPTION 'Canonical identity mismatch for %', canonical_id;
  END IF;
END
$curation$;
