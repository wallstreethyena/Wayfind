-- Five wf_events rows that told visitors the wrong thing (2026-12-31).
-- Owner asked on 2026-12-31 for the flagged listings to be corrected before that
-- evening. Each fact was read on the organizer's own page that day; the Red Shoe
-- rider comes from Keys Weekly (2026-10-20), and the pub's page confirms that the
-- 2026 contest winner rides. Every statement checks the old value, so a row that
-- someone has corrected since is left alone, and a second run changes nothing.
-- Old values and the way back:
--   supabase/data-fixes/20261231160000_wf_events_new_years_fact_fixes_REVERSE.sql

-- 1. Central Florida Zoo lantern festival. centralfloridazoo.org/lanterns (updated
--    2026-12-28): "REOPENING JANUARY 2", "Extended thru February 14".
update public.wf_events
set event_status = 'scheduled',
    start_date = date '2027-01-02',
    year = 2027, -- the table keeps year equal to the start date's year
    schedule_note = 'Reopens Saturday, January 2, 2027 and runs on select nights through February 14, 6 to 10 p.m. Timed entry at 6, 7 and 8 p.m.; last admission 9:15 p.m. Tickets are sold online only. Some nights are for adults only.',
    why_go = 'Seventh year running, and the zoo extended it through February 14.',
    recheck_on = date '2027-01-02',
    recheck_reason = 'Reopening night after the flood closure; confirm on the zoo page that it opened.',
    last_verified_at = timestamptz '2026-12-31 15:50:00+00',
    verify_note = '2026-12-31 OWNER FIX: postponed -> scheduled, start_date 2026-11-13 -> 2027-01-02. T1 centralfloridazoo.org/lanterns (updated 2026-12-28): "REOPENING JANUARY 2", "Extended thru February 14"; T1 zoo-closure-flooding-faq (12/28/2026): festival returns Saturday, January 2. || ' || coalesce(verify_note, '')
where event_id = 'asian-lantern-festival-central-florida-zoo-2026'
  and event_status = 'postponed' and start_date = date '2026-11-13';

-- 2. Key West Red Shoe Drop. Sushi has retired; Jada Pinkett Fox rides this year.
update public.wf_events
set editorial_summary = 'At midnight, Jada Pinkett Fox descends over a packed Duval Street in an oversized red high heel at the Bourbon St Pub, in a costume designed by Sushi, the original and now retired queen of the drop.',
    last_verified_at = timestamptz '2026-12-31 15:50:00+00',
    verify_note = '2026-12-31 OWNER FIX: summary named the retired rider. T4 keysweekly.com (2026-10-20): Jada Pinkett Fox won on Oct 10 and rides the red shoe into 2027, costume designed by Sushi, "now retired"; T2 bourbonstpub.com: the contest winner "will be in the High Heel Shoe Drop". || ' || coalesce(verify_note, '')
where event_id = 'key-west-red-shoe-drop-2026'
  and editorial_summary like 'Key West rings in the new year by lowering performer Sushi%';

-- 3. Selby Gardens Lights in Bloom. selby.org: "December 5, 2026 through January 3, 2027".
update public.wf_events
set end_date = date '2027-01-03',
    schedule_note = 'December 5, 2026 through January 3, 2027, every night except Christmas Eve, Christmas Day and New Year''s Eve. Early entry 5:30pm to 9pm; general entry 6:30pm to 9pm; no entry after 8pm. Downtown Sarasota campus, 1534 Mound St.',
    last_verified_at = timestamptz '2026-12-31 15:50:00+00',
    verify_note = '2026-12-31 OWNER FIX: end_date 2027-01-02 -> 2027-01-03. T1 selby.org/dsc/dsc-special-events/lights-in-bloom: "December 5, 2026 through January 3, 2027"; "Open every night except Christmas Eve, Christmas Day, and New Year''s Eve." || ' || coalesce(verify_note, '')
where event_id = 'selby-lights-in-bloom-2026' and end_date = date '2027-01-02';

-- 4. Kissimmee Festival of Lights. The tree lighting was one night, November 28;
--    the lights run nightly from dusk through January 6. 6:30 PM was the ceremony.
update public.wf_events
set event_name = 'Kissimmee Festival of Lights',
    card_hook = 'Free lights shine every night from dusk in downtown Kissimmee through January 6.',
    schedule_note = 'Downtown lights shine nightly from dusk until late evening through Wednesday, January 6, 2027.',
    start_time = null,
    subcategory = 'holiday-lights',
    tags = array_remove(tags, 'tree-lighting'),
    source_url = 'https://www.kissimmee.gov/Parks-Recreation-Events/Events-Festivals/Festival-of-Lights',
    last_verified_at = timestamptz '2026-12-31 15:50:00+00',
    verify_note = '2026-12-31 OWNER FIX: "& Tree Lighting" and the 18:30 ceremony clock removed; the ceremony was Nov 28 only. T3 kissimmee.gov Festival-of-Lights: "from November 28 through January 6"; "The lights shine nightly from dusk until late evening all season long." || ' || coalesce(verify_note, '')
where event_id = 'kissimmee-festival-of-lights-2026'
  and event_name = 'Kissimmee Festival of Lights & Tree Lighting';

-- 5. Putt the Pier. stpetepier.org: "Tickets are $13 plus taxes and fees"; "Kids ages
--    3 and under are free with a paying adult". The Jan 3 close is printed two ways.
update public.wf_events
set price_min = 13,
    price_max = 13,
    schedule_note = 'Hours vary by day: Dec 31 11am-midnight; Jan 1-2 11am-10pm; Jan 3, the last day, opens at 11am. The Pier prints both 6pm and 8pm as the Jan 3 close, so check before an evening visit. Tickets $13 plus taxes and fees, reserved by tee-time slot; ages 3 and under are free with a paying adult.',
    last_verified_at = timestamptz '2026-12-31 15:50:00+00',
    verify_note = '2026-12-31 OWNER FIX: price_min/max null -> 13, paying adult rule added, Jan 3 close conflict stated. T2 stpetepier.org: "Tickets are $13 plus taxes and fees"; "Kids ages 3 and under are free with a paying adult"; header ends Jan 3 6:00 PM, daily schedule says 11am-8pm. || ' || coalesce(verify_note, '')
where event_id = 'putt-the-pier-holiday-edition-st-petersburg-2026' and price_min is null;
