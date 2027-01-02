-- Owner request, January 2, 2027: put the missing events from his January list on Wayfind.
-- Each row was checked on January 2, 2027 against the organizer, the venue, the city or the
-- official tourism board; the page and what it said are in verify_note. A fact no source
-- gives is left empty, never guessed.
-- Venue points and place ids are those of existing wf_inventory and wf_events rows. The Venice
-- airport grounds point is the US Census geocoder's match for 610 Airport Ave E.
-- Already listed and not touched: Lights in Bloom, Tarpon Springs Epiphany, Sarasota Seafood,
-- Tampa Bay Rodeo, Florida Manatee Festival, Forks and Corks, Coquina Beach, both Gasparillas.
-- Winter Village Tampa gets one correction: entry is free, skating is paid.
-- Rollback: remove only the event_ids below after checking for newer edits.
DO $curation$
DECLARE
  read_at constant timestamptz := TIMESTAMPTZ '2027-01-02 08:45:00-05';
  ids constant text[] := ARRAY[
    'sarasota-fine-art-festival-2027',
    'longboat-key-festival-of-the-arts-january-2027',
    'buccaneers-vs-rams-tampa-2027',
    'coachman-park-ferris-wheel-clearwater-2026',
    'mystic-pizza-van-wezel-sarasota-2027',
    'jay-leno-van-wezel-sarasota-2027',
    'manatee-county-fair-2027',
    'the-wiz-van-wezel-sarasota-2027',
    'venice-nokomis-rotary-fine-arts-and-crafts-festival-2027',
    'liquid-stranger-baycare-sound-clearwater-2027',
    'mega-lunar-new-year-festival-clearwater-2027',
    'st-armands-circle-art-festival-january-2027',
    'downtown-venice-craft-festival-january-2027'];
BEGIN
  LOCK TABLE public.wf_events IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  IF EXISTS (
    SELECT 1 FROM public.wf_events e
    WHERE e.event_id <> ALL (ids)
      AND e.start_date <= DATE '2027-01-31' AND coalesce(e.end_date, e.start_date) >= DATE '2027-01-02'
      AND (e.slug = ANY (ids)
        OR (lower(e.city) IN ('sarasota','longboat key','venice','palmetto','clearwater','tampa')
          AND (lower(e.event_name) LIKE '%fine art%' OR lower(e.event_name) LIKE '%festival of the arts%'
            OR lower(e.event_name) LIKE '%art festival%' OR lower(e.event_name) LIKE '%craft%'
            OR lower(e.event_name) LIKE '%rams%' OR lower(e.event_name) LIKE '%ferris%'
            OR lower(e.event_name) LIKE '%mystic pizza%' OR lower(e.event_name) LIKE '%leno%'
            OR lower(e.event_name) LIKE '%county fair%' OR lower(e.event_name) LIKE '%the wiz%'
            OR lower(e.event_name) LIKE '%liquid stranger%' OR lower(e.event_name) LIKE '%lunar%')))
  ) THEN
    RAISE EXCEPTION 'A row for one of these January events already exists';
  END IF;

  INSERT INTO public.wf_events (
    event_id, event_series_id, event_name, short_title, year, slug,
    start_date, end_date, start_time, end_time, timezone, event_status, select_nights, schedule_note,
    venue, address, city, county, state, lat, lng, place_id, category, subcategory, tags, audience,
    admission_offer, is_free, price_min, price_max, ticket_status,
    official_event_url, official_ticket_url, source_url, source_type, source_tier,
    verification_confidence, last_verified_at, verify_note, hero_image, hero_image_kind, card_hook, editorial_summary
  ) VALUES
  (
    'sarasota-fine-art-festival-2027', 'sarasota-fine-art-festival', 'Sarasota Fine Art Festival', NULL, 2027, 'sarasota-fine-art-festival-2027',
    DATE '2027-01-02', DATE '2027-01-03', TIME '10:00', TIME '17:00', 'America/New_York', 'scheduled', false,
    'Saturday and Sunday, January 2 and 3, 10 AM to 5 PM each day.',
    'J.D. Hamel Park', 'Bayfront Dr, Sarasota, FL 34236', 'Sarasota', 'Sarasota', 'FL', 27.3344769, -82.5441888, 'ChIJP1g9lhRAw4gRJYp7mlN06SE',
    'arts', 'art-festival', ARRAY['art','festival','family','free','outdoors'], ARRAY['families','adults'],
    'free_admission', true, NULL, NULL, NULL,
    'https://www.paragonfestivals.com/festival/sarasota-fine-art-festival-2027/', NULL, 'https://www.paragonfestivals.com/festival/sarasota-fine-art-festival-2027/', 'official-organizer', 1, 'high', read_at,
    'Organizer page read January 2, 2027: Saturday January 2 and Sunday January 3, 2027, 10 AM to 5 PM both days, J.D. Hamel Park, Bayfront Drive, free admission.',
    '/api/photo?ref=places%2FChIJP1g9lhRAw4gRJYp7mlN06SE%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Free outdoor art show on the Sarasota bayfront, with painting, glass, jewelry and the artists who made it.',
    'J.D. Hamel Park turns into an outdoor gallery for two days, with painting, sculpture, jewelry, photography, glass and ceramics sold by the people who made them. Walking through is free.'
  ),
  (
    'longboat-key-festival-of-the-arts-january-2027', 'longboat-key-festival-of-the-arts-january', 'Longboat Key Festival of the Arts', 'Longboat Key Arts Festival', 2027, 'longboat-key-festival-of-the-arts-january-2027',
    DATE '2027-01-02', DATE '2027-01-03', TIME '10:00', TIME '17:00', 'America/New_York', 'scheduled', false,
    'Saturday and Sunday, January 2 and 3, 10 AM to 5 PM each day. A separate show is listed for February 20 and 21.',
    'Longboat Key Town Center Green', '600 Bay Isles Rd, Longboat Key, FL 34228', 'Longboat Key', 'Sarasota', 'FL', 27.3681818, -82.626156, NULL,
    'arts', 'art-festival', ARRAY['art','festival','family','free','outdoors'], ARRAY['families','adults'],
    'free_admission', true, NULL, NULL, NULL,
    'https://www.artfestival.com/festivals/longboat-key-festival-arts', NULL, 'https://www.artfestival.com/festivals/longboat-key-festival-arts', 'official-organizer', 1, 'high', read_at,
    'Organizer listing (Howard Alan Events, artfestival.com) as shown in search January 2, 2027: January 2 and 3, 2027, 10 AM to 5 PM both days, 600 Bay Isles Rd, free admission. The organizer''s sponsored notice in the Longboat Observer, December 9, 2026, gives the same.',
    NULL, NULL,
    'Start the year with a free art walk on Longboat Key: sculpture, paintings, jewelry and ceramics on the Town Center Green.',
    'Howard Alan Events fills the Town Center Green, near the Publix on Bay Isles Road, with sculpture, paintings, photography, jewelry and ceramics. Entry is free both days.'
  ),
  (
    'buccaneers-vs-rams-tampa-2027', 'buccaneers-vs-rams-tampa', 'Tampa Bay Buccaneers vs. Los Angeles Rams', 'Bucs vs. Rams', 2027, 'buccaneers-vs-rams-tampa-2027',
    DATE '2027-01-03', DATE '2027-01-03', TIME '13:00', NULL, 'America/New_York', 'scheduled', false,
    'Kickoff 1 PM. Week 17 of the NFL regular season. Single game tickets are sold through the team site.',
    'Raymond James Stadium', '4201 N Dale Mabry Hwy, Tampa, FL 33607', 'Tampa', 'Hillsborough', 'FL', 27.977834, -82.505424, NULL,
    'sports', 'pro-football', ARRAY['sports','football','nfl'], ARRAY['adults','families'],
    'paid', false, NULL, NULL, 'on_sale',
    'https://www.buccaneers.com/news/how-to-watch-buccaneers-vs-rams-week-17-2026', 'https://www.buccaneers.com/tickets/single-game', 'https://www.buccaneers.com/news/how-to-watch-buccaneers-vs-rams-week-17-2026', 'official-organizer', 1, 'high', read_at,
    'Team site read January 2, 2027: Sunday, January 3, 2027, 1:00 PM ET, Raymond James Stadium, Week 17; single game tickets on the team''s ticket page.',
    NULL, NULL,
    'The Bucs host the Rams at Raymond James Stadium on Sunday, January 3 at 1 PM.',
    NULL
  ),
  (
    'coachman-park-ferris-wheel-clearwater-2026', 'coachman-park-ferris-wheel', 'Coachman Park Ferris Wheel', NULL, 2026, 'coachman-park-ferris-wheel-clearwater-2026',
    DATE '2026-12-30', DATE '2027-01-04', NULL, NULL, 'America/New_York', 'scheduled', false,
    'Saturday January 2 and Sunday January 3, 11 AM to 10 PM. Monday January 4, 3 PM to 9 PM. No later dates are on the city''s page yet. Rides are $8 per person.',
    'Coachman Park', '300 Cleveland St, Clearwater, FL 33756', 'Clearwater', 'Pinellas', 'FL', 27.9656029, -82.8023259, 'ChIJ9_6n_N7wwogR0_89wCluWV0',
    'community', 'rides', ARRAY['rides','waterfront','family'], ARRAY['families','kids','couples'],
    'paid', false, 8, 8, NULL,
    'https://www.myclearwater.com/Visit-Coachman-Park/Coachman-Park-Ferris-Wheel', NULL, 'https://www.myclearwater.com/Visit-Coachman-Park/Coachman-Park-Ferris-Wheel', 'official-government', 2, 'high', read_at,
    'City of Clearwater page as shown in search January 2, 2027: daily dates December 30, 2026 to January 4, 2027; weekends 11 AM to 10 PM, weekdays 3 PM to 9 PM; $8 per person, run by an independent contractor.',
    '/api/photo?ref=places%2FChIJ9_6n_N7wwogR0_89wCluWV0%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'See Clearwater Harbor from the top of the Ferris wheel at Coachman Park, $8 a ride.',
    NULL
  ),
  (
    'mystic-pizza-van-wezel-sarasota-2027', 'mystic-pizza-van-wezel-sarasota', 'Mystic Pizza (Sarasota)', 'Mystic Pizza', 2027, 'mystic-pizza-van-wezel-sarasota-2027',
    DATE '2027-01-06', DATE '2027-01-08', TIME '19:00', NULL, 'America/New_York', 'scheduled', false,
    'Three performances: Wednesday January 6, Thursday January 7 and Friday January 8, each at 7 PM. Doors open one hour before.',
    'Van Wezel Performing Arts Hall', '777 N Tamiami Trl, Sarasota, FL 34236', 'Sarasota', 'Sarasota', 'FL', 27.3427563, -82.5504342, 'ChIJew4bcA9Aw4gR3bU-SA7qAgU',
    'arts', 'musical', ARRAY['broadway','musical','theater','date-night'], ARRAY['adults','couples'],
    'paid', false, 56, 116, 'on_sale',
    'https://www.vanwezel.org/events/detail/mystic-pizza', 'https://www.vanwezel.org/events/detail/mystic-pizza', 'https://www.vanwezel.org/events/detail/mystic-pizza', 'official-venue', 2, 'high', read_at,
    'Venue page read January 2, 2027: January 6, 7 and 8, 2027 at 7:00 PM; $56 to $116 with fees and taxes.',
    '/api/photo?ref=places%2FChIJew4bcA9Aw4gR3bU-SA7qAgU%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'The 1988 movie is now a musical packed with 80s and 90s hits, three nights on the Sarasota bayfront.',
    'Three young women run a small town pizza place in this stage version of the 1988 film, and the score is hit songs from the 80s and 90s. It plays the Van Wezel for three nights.'
  ),
  (
    'jay-leno-van-wezel-sarasota-2027', 'jay-leno-van-wezel-sarasota', 'Jay Leno (Sarasota)', 'Jay Leno', 2027, 'jay-leno-van-wezel-sarasota-2027',
    DATE '2027-01-14', DATE '2027-01-14', TIME '19:00', NULL, 'America/New_York', 'scheduled', false,
    'Thursday, January 14, 7 PM. Doors open one hour before.',
    'Van Wezel Performing Arts Hall', '777 N Tamiami Trl, Sarasota, FL 34236', 'Sarasota', 'Sarasota', 'FL', 27.3427563, -82.5504342, 'ChIJew4bcA9Aw4gR3bU-SA7qAgU',
    'arts', 'comedy', ARRAY['comedy','stand-up','date-night'], ARRAY['adults'],
    'paid', false, 56, 141, 'on_sale',
    'https://www.vanwezel.org/events/detail/jay-leno', 'https://mpv.tickets.com/?agency=VANV_SNG_MPV&orgid=42849&eventid=4454', 'https://www.vanwezel.org/events/detail/jay-leno', 'official-venue', 2, 'high', read_at,
    'Venue page read January 2, 2027: Thursday, January 14, 2027, 7:00 PM; $56 to $141 with fees and taxes; on sale.',
    '/api/photo?ref=places%2FChIJew4bcA9Aw4gR3bU-SA7qAgU%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'The former Tonight Show host does a night of stand-up at the Van Wezel in Sarasota on Thursday, January 14.',
    NULL
  ),
  (
    'manatee-county-fair-2027', 'manatee-county-fair', 'Manatee County Fair', NULL, 2027, 'manatee-county-fair-2027',
    DATE '2027-01-14', DATE '2027-01-24', NULL, NULL, 'America/New_York', 'scheduled', false,
    'Gates open 5 PM to 10 PM on January 14, 15, 19, 21 and 22; noon to 10 PM on January 16, 17, 18, 20 and 23; noon to 7 PM on closing day, January 24. Gate entry is free on opening day, January 14. Some nights the rides run later than the gates.',
    'Manatee County Fairgrounds', '1402 14th Ave W, Palmetto, FL 34221', 'Palmetto', 'Manatee', 'FL', 27.5268135, -82.5800323, 'ChIJvws8C-0Xw4gRELNqwreQM6I',
    'festival', 'county-fair', ARRAY['family','festival','fair','rides','livestock'], ARRAY['families','kids','adults'],
    'paid', false, 6, 10, NULL,
    'https://www.manateecountyfair.com/p/about/hours-admissions--policies', 'https://www.manateecountyfair.com/p/tickets--deals', 'https://www.manateecountyfair.com/p/about/hours-admissions--policies', 'official-organizer', 1, 'high', read_at,
    'The fair''s own hours and admissions page read January 2, 2027: January 14 to 24, 2027; adults 13 and up $10, ages 6 to 12 $6, 5 and under free, parking $10; free gate January 14; ride armbands $25 or $30 by day; Kid''s Day January 18, Senior Day January 20.',
    '/api/photo?ref=places%2FChIJvws8C-0Xw4gRELNqwreQM6I%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Eleven days of rides, livestock and fair food in Palmetto, with a free gate on opening day, January 14.',
    'Palmetto''s county fair runs eleven days with a midway, livestock barns and fair food. Adults pay $10, ages 6 to 12 pay $6 and kids 5 and under get in free. Ride armbands are $25 or $30 depending on the day, and parking is $10.'
  ),
  (
    'the-wiz-van-wezel-sarasota-2027', 'the-wiz-van-wezel-sarasota', 'The Wiz (Sarasota)', 'The Wiz', 2027, 'the-wiz-van-wezel-sarasota-2027',
    DATE '2027-01-15', DATE '2027-01-16', TIME '19:00', NULL, 'America/New_York', 'scheduled', false,
    'Three performances: Friday January 15 at 7 PM, and Saturday January 16 at 1:30 PM and 7 PM. Doors open one hour before.',
    'Van Wezel Performing Arts Hall', '777 N Tamiami Trl, Sarasota, FL 34236', 'Sarasota', 'Sarasota', 'FL', 27.3427563, -82.5504342, 'ChIJew4bcA9Aw4gR3bU-SA7qAgU',
    'arts', 'musical', ARRAY['broadway','musical','theater','family','date-night'], ARRAY['adults','families'],
    'paid', false, 56, 126, 'on_sale',
    'https://www.vanwezel.org/events/detail/the-wiz', 'https://www.vanwezel.org/events/detail/the-wiz', 'https://www.vanwezel.org/events/detail/the-wiz', 'official-venue', 2, 'high', read_at,
    'Venue page read January 2, 2027: January 15 at 7:00 PM, January 16 at 1:30 PM and 7:00 PM; $56 to $126 with fees and taxes.',
    '/api/photo?ref=places%2FChIJew4bcA9Aw4gR3bU-SA7qAgU%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'The Broadway tour of The Wiz brings its soul and funk trip to Oz to Sarasota for three shows, January 15 and 16.',
    'Dorothy''s trip to Oz gets soul, gospel, rock and 70s funk in this touring Broadway musical. There are three shows in Sarasota, including a Saturday matinee.'
  ),
  (
    'venice-nokomis-rotary-fine-arts-and-crafts-festival-2027', 'venice-nokomis-rotary-fine-arts-and-crafts-festival', 'Venice-Nokomis Rotary Fine Arts & Crafts Festival (35th Annual)', 'Venice Rotary Art Festival', 2027, 'venice-nokomis-rotary-fine-arts-and-crafts-festival-2027',
    DATE '2027-01-16', DATE '2027-01-17', NULL, NULL, 'America/New_York', 'scheduled', false,
    'Saturday January 16, 9 AM to 6 PM. Sunday January 17, 10 AM to 4 PM. Check the gate price with the Rotary club before you go.',
    'Venice Airport Festival Grounds', '610 Airport Ave E, Venice, FL 34285', 'Venice', 'Sarasota', 'FL', 27.078572, -82.436539, NULL,
    'arts', 'art-festival', ARRAY['art','crafts','festival','family','outdoors'], ARRAY['families','adults'],
    'unknown', NULL, NULL, NULL, NULL,
    'https://www.visitvenicefl.org/annual-community-events/', NULL, 'https://www.visitvenicefl.org/annual-community-events/', 'official-tourism', 3, 'medium', read_at,
    'Visit Venice FL community events page and calendar read January 2, 2027: January 16 and 17, 2027, Airport Festival Grounds; calendar shows Saturday 9 AM to 6 PM and Sunday 10 AM to 4 PM. Gate price not stored: outside listings disagree ($3 and $5).',
    NULL, NULL,
    'Artists and crafters set up at the Venice airport grounds for the Rotary club''s 35th annual show.',
    NULL
  ),
  (
    'liquid-stranger-baycare-sound-clearwater-2027', 'liquid-stranger-baycare-sound-clearwater', 'Liquid Stranger Presents: Electric Helix', 'Liquid Stranger', 2027, 'liquid-stranger-baycare-sound-clearwater-2027',
    DATE '2027-01-23', DATE '2027-01-23', TIME '18:00', NULL, 'America/New_York', 'scheduled', false,
    'Saturday, January 23, 6 PM. Outdoor show with Sully, Twopercent and Chozen.',
    'The BayCare Sound', '255 Drew St, Clearwater, FL 33755', 'Clearwater', 'Pinellas', 'FL', 27.9675165, -82.8027306, 'ChIJnW4wY-TxwogRQku5XIBxGao',
    'music', 'concert', ARRAY['concert','live-music','electronic','outdoors'], ARRAY['adults'],
    'paid', false, NULL, NULL, NULL,
    'https://www.visitstpeteclearwater.com/event/liquid-stranger-presents-electric-helix-baycare-sound/62291', 'https://www.rutheckerdhall.com/events/detail/liquid-stranger', 'https://www.visitstpeteclearwater.com/event/liquid-stranger-presents-electric-helix-baycare-sound/62291', 'official-tourism', 3, 'high', read_at,
    'Visit St. Pete/Clearwater listing read January 2, 2027: Saturday, January 23, 2027, 6:00 PM, The BayCare Sound; the City of Clearwater''s downtown events page gives the same date and time.',
    '/api/photo?ref=places%2FChIJnW4wY-TxwogRQku5XIBxGao%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Bass producer Liquid Stranger brings Electric Helix to the waterfront stage at The BayCare Sound on Saturday, January 23.',
    NULL
  ),
  (
    'mega-lunar-new-year-festival-clearwater-2027', 'mega-lunar-new-year-festival-clearwater', 'Mega Lunar New Year Lantern, Food & Music Festival', 'Mega Lunar New Year Festival', 2027, 'mega-lunar-new-year-festival-clearwater-2027',
    DATE '2027-01-29', DATE '2027-01-31', NULL, NULL, 'America/New_York', 'scheduled', false,
    'Friday January 29, 5 PM to 11 PM. Saturday January 30, 1 PM to 11 PM. Sunday January 31, noon to 9 PM.',
    'Coachman Park', '300 Cleveland St, Clearwater, FL 33756', 'Clearwater', 'Pinellas', 'FL', 27.9656029, -82.8023259, 'ChIJ9_6n_N7wwogR0_89wCluWV0',
    'festival', 'cultural-festival', ARRAY['festival','food','lanterns','live-music','family','free'], ARRAY['families','adults','couples'],
    'free_admission_paid_activities', true, NULL, NULL, NULL,
    'https://www.myclearwater.com/Events-and-Meetings/Mega-Lunar-New-Year-Lantern-Food-Music-Festival', NULL, 'https://www.myclearwater.com/Events-and-Meetings/Mega-Lunar-New-Year-Lantern-Food-Music-Festival', 'official-government', 2, 'high', read_at,
    'City of Clearwater page read January 2, 2027: January 29 (5 PM to 11 PM), January 30 (1 PM to 11 PM) and January 31 (noon to 9 PM), Coachman Park, admission listed as free; the organizer''s site gives the same hours.',
    '/api/photo?ref=places%2FChIJ9_6n_N7wwogR0_89wCluWV0%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Lanterns, street food and live music take over Coachman Park for three days of Lunar New Year, free to enter.',
    'A night market sets up on the Clearwater waterfront for Lunar New Year, with lanterns, live music and food stalls. The city lists admission as free.'
  ),
  (
    'st-armands-circle-art-festival-january-2027', 'st-armands-circle-art-festival-january', 'St. Armands Circle Art Festival (24th Annual)', 'St. Armands Circle Art Festival', 2027, 'st-armands-circle-art-festival-january-2027',
    DATE '2027-01-30', DATE '2027-01-31', TIME '10:00', TIME '17:00', 'America/New_York', 'scheduled', false,
    'Saturday and Sunday, January 30 and 31, 10 AM to 5 PM each day.',
    'St. Armands Circle', '1 St. Armands Circle, Sarasota, FL 34236', 'Sarasota', 'Sarasota', 'FL', 27.3183915, -82.5772805, 'ChIJ3VLBF5Jqw4gRkT1TfU3ULd8',
    'arts', 'art-festival', ARRAY['art','festival','family','free','outdoors'], ARRAY['families','adults'],
    'free_admission', true, NULL, NULL, NULL,
    'https://www.artfestival.com/festivals/st-armands-circle-art-festival', NULL, 'https://www.artfestival.com/festivals/st-armands-circle-art-festival', 'official-organizer', 1, 'high', read_at,
    'Organizer listing (Howard Alan Events, artfestival.com) as shown in search January 2, 2027: January 30 and 31, 2027, 10 AM to 5 PM both days, 1 St. Armands Circle, free admission.',
    '/api/photo?ref=places%2FChIJ3VLBF5Jqw4gRkT1TfU3ULd8%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Browse sculpture, glass, paintings and jewelry around St. Armands Circle, steps from the shops and free to enter.',
    NULL
  ),
  (
    'downtown-venice-craft-festival-january-2027', 'downtown-venice-craft-festival-january', 'Downtown Venice Craft Festival (19th Annual)', 'Downtown Venice Craft Festival', 2027, 'downtown-venice-craft-festival-january-2027',
    DATE '2027-01-30', DATE '2027-01-31', TIME '10:00', TIME '17:00', 'America/New_York', 'scheduled', false,
    'Saturday and Sunday, January 30 and 31, 10 AM to 5 PM each day.',
    'Downtown Venice, 200 to 300 W Venice Ave', '200 W Venice Ave, Venice, FL 34285', 'Venice', 'Sarasota', 'FL', 27.0996748, -82.4444279, 'ChIJHYWhzLpbw4gR-dyWVALZtfw',
    'arts', 'craft-festival', ARRAY['crafts','art','festival','family','free','outdoors'], ARRAY['families','adults'],
    'free_admission', true, NULL, NULL, NULL,
    'https://www.artfestival.com/festivals/downtown-venice-craft-festival', NULL, 'https://www.artfestival.com/festivals/downtown-venice-craft-festival', 'official-organizer', 1, 'high', read_at,
    'Organizer listing (Howard Alan Events, artfestival.com) as shown in search January 2, 2027, and Visit Venice FL: January 30 and 31, 2027, 10 AM to 5 PM, 200 to 300 West Venice Avenue, free admission.',
    '/api/photo?ref=places%2FChIJHYWhzLpbw4gR-dyWVALZtfw%2Fphotos%2Fwfplacediscovery&w=800', 'venue',
    'Handmade pottery, jewelry and stained glass line West Venice Avenue, a short walk from the shops and free to browse.',
    NULL
  )
  ON CONFLICT (event_id) DO NOTHING;

  IF (SELECT count(*) FROM public.wf_events s WHERE s.event_id = ANY (ids) AND s.slug = s.event_id AND s.event_status = 'scheduled') <> 13 THEN
    RAISE EXCEPTION 'Canonical identity mismatch for the January 2027 rows';
  END IF;

  UPDATE public.wf_events
  SET is_free = true,
      admission_offer = 'free_admission_paid_activities',
      schedule_note = 'Free to enter. Skating is $17, or $15 under 12, with rentals included for 75 minutes; reserve online. Rink, shop and café hours are posted on the Winter Village Facebook page.',
      last_verified_at = read_at,
      verify_note = '2027-01-02 OWNER LIST: general admission is free (Tampa Bay 28, December 9, 2026); skating prices unchanged from the official site. || ' || coalesce(verify_note, '')
  WHERE event_id = 'winter-village-tampa-2026' AND is_free IS NULL;
END
$curation$;
