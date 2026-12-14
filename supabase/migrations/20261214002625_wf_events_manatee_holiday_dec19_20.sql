-- Two Manatee County events rechecked against their organizers on December 13, 2026.
-- Rollback, if required: remove only the two exact event IDs after confirming
-- neither row has received newer editorial corrections or linked visitor data.
DO $curation$
DECLARE
  event_row record;
BEGIN
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  FOR event_row IN
    SELECT * FROM (VALUES
      (
        'robinson-preserve-light-festival-2026', 'robinson-preserve-light-festival', 'Robinson Preserve Light Festival',
        DATE '2026-12-19', TIME '18:00', TIME '20:00',
        'Robinson Preserve South Entrance', '10299 9th Ave NW, Bradenton, FL 34209',
        27.507181, -82.663617, NULL::text, 'outdoor', 'candlelit trail walk',
        ARRAY['outdoor','all-ages','winter-solstice'], ARRAY['families','kids'],
        0, false, '$', NULL::text, 5::numeric,
        'https://www.mymanatee.org/connect/news-and-information/news-and-information/article-detail/education-and-volunteer-division-posts/2026/11/25/december-2026-ecoevents',
        'https://parks.mymanatee.org/webtrac/web/search.html?display=detail&Interfaceparameter=WebTrac_NaturalResources&module=PST&keyword=Robinson%20Preserve%20Light%20Festival&keywordoption=Match%20One',
        'Walk a candlelit trail at Robinson Preserve for the winter solstice.',
        'Use the South Entrance. Advance tickets cost $5 per person, and children age 3 and under enter free. A lantern kit is optional at $20. The walk runs rain or shine, and tickets are nonrefundable.',
        'Manatee County confirms the date, time, age policy and advance admission. The exact county registration item lists $5 admission. The county preserve page confirms the South Entrance address, and Manatee Audubon identifies the Expansion coordinates.'
      ),
      (
        'mixon-farms-holiday-market-2026', 'mixon-farms-holiday-market', 'Mixon Farms Holiday Market',
        DATE '2026-12-20', TIME '09:00', TIME '14:00',
        'Mixon Farms', '2525 27th Street East, Bradenton, FL 34208',
        27.47736, -82.52976, 'ChIJC-_r_q89w4gRDYRrBTY8euM', 'holiday', 'holiday market',
        ARRAY['holiday','market','santa','family'], ARRAY['families','kids'],
        NULL::integer, true, 'free', 'free_admission', NULL::numeric,
        'https://www.mymanatee.org/connect/meetings-and-events/event-detail/2026/12/20/special-events/mixon-farms-fall-harvest-market',
        NULL::text,
        'Browse the holiday market and visit Santa at the Mixon Farms gazebo.',
        'The Sunday market runs from 9 a.m. to 2 p.m. on the county''s Mixon Farms property. The Manatee Chamber lists free admission. The county lists seasonal treats and a visit with Santa at the gazebo.',
        'The county event page uses an older URL slug and confirms the December 20 Holiday Market. The county location page gives the venue address and pin. The Manatee Chamber lists free admission. No separate registration link or Santa hours were published.'
      )
    ) AS reviewed(event_id, series_id, name, day, starts, ends, venue, address, lat, lng, place_id,
                  category, subcategory, tags, audience, minimum_age, is_free, price_band, admission_offer,
                  price_min, event_url, ticket_url, hook, summary, note)
  LOOP
    IF EXISTS (
      SELECT 1 FROM public.wf_events existing
      WHERE existing.event_id IS DISTINCT FROM event_row.event_id
        AND (existing.slug = event_row.event_id OR (
          existing.start_date = event_row.day AND (
            existing.event_series_id = event_row.series_id
            OR (existing.official_event_url = event_row.event_url
                AND lower(trim(existing.venue)) = lower(event_row.venue))
            OR (event_row.ticket_url IS NOT NULL AND existing.official_ticket_url = event_row.ticket_url)
            OR (lower(trim(existing.city)) = 'bradenton' AND lower(trim(existing.event_name)) = lower(event_row.name))
          )
        ))
    ) THEN
      RAISE EXCEPTION 'Conflicting catalog event for %', event_row.event_id;
    END IF;

    INSERT INTO public.wf_events (
      event_id, event_series_id, event_name, short_title, year, slug,
      start_date, end_date, start_time, end_time, timezone, select_nights, event_status,
      venue, address, city, county, state, lat, lng, place_id, category, subcategory, tags, audience,
      minimum_age, is_free, price_band, admission_offer, price_min, official_event_url, official_ticket_url,
      source_url, source_type, source_tier, verification_confidence, last_verified_at,
      verify_note, card_hook, editorial_summary
    ) VALUES (
      event_row.event_id, event_row.series_id, event_row.name, event_row.name, 2026, event_row.event_id,
      event_row.day, event_row.day, event_row.starts, event_row.ends, 'America/New_York', false, 'scheduled',
      event_row.venue, event_row.address, 'Bradenton', 'Manatee', 'FL', event_row.lat, event_row.lng,
      event_row.place_id, event_row.category, event_row.subcategory, event_row.tags, event_row.audience,
      event_row.minimum_age, event_row.is_free, event_row.price_band, event_row.admission_offer,
      event_row.price_min, event_row.event_url, event_row.ticket_url, event_row.event_url, 'official', 1,
      'high', TIMESTAMPTZ '2026-12-13 19:25:00-05', event_row.note, event_row.hook, event_row.summary
    ) ON CONFLICT (event_id) DO NOTHING;

    -- A replay keeps subsequent editorial work. A different occurrence fails atomically.
    IF NOT EXISTS (
      SELECT 1 FROM public.wf_events stored
      WHERE stored.event_id = event_row.event_id AND stored.slug = event_row.event_id
        AND stored.event_series_id = event_row.series_id AND stored.start_date = event_row.day
        AND stored.official_event_url = event_row.event_url
    ) THEN
      RAISE EXCEPTION 'Canonical identity mismatch for %', event_row.event_id;
    END IF;
  END LOOP;
END
$curation$;
