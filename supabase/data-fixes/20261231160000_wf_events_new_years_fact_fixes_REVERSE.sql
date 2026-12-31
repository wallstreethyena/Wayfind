-- Puts back the exact values that 20261231160000_wf_events_new_years_fact_fixes.sql replaced.
-- verify_note keeps its history. Run only on purpose; nothing runs this file.
-- Every statement matches the check stamp that the fix wrote, so a row that anyone
-- has verified or corrected since is left alone. Expect five rows, one each.
update public.wf_events set event_status = 'postponed', start_date = date '2026-11-13', year = 2026,
  schedule_note = 'Select nights, 6-10 p.m. Timed entry at 6, 7 and 8 p.m.; last admission 9:15 p.m.',
  why_go = 'Seventh year running, and it stays open deep into January after everything else has closed.',
  recheck_on = date '2026-12-28', recheck_reason = 'Zoo: cancelled through Dec 27, reopening ~new year but no firm date; NYE Dec 31 nights listed. Keep postponed until a dated reopening is printed.',
  last_verified_at = timestamptz '2026-12-23 12:14:41.524918+00'
where event_id = 'asian-lantern-festival-central-florida-zoo-2026'
  and last_verified_at = timestamptz '2026-12-31 15:50:00+00';
update public.wf_events set editorial_summary = 'Key West rings in the new year by lowering performer Sushi down the front of the Bourbon St Pub in an oversized red high heel as the clock strikes twelve, watched by a packed Duval Street.',
  last_verified_at = timestamptz '2026-12-26 21:44:38.922941+00'
where event_id = 'key-west-red-shoe-drop-2026'
  and last_verified_at = timestamptz '2026-12-31 15:50:00+00';
update public.wf_events set end_date = date '2027-01-02',
  schedule_note = 'December 5, 2026 through January 2, 2027. Early entry 5:30pm to 9pm; general entry 6:30pm to 9pm. Downtown Sarasota campus, 1534 Mound St.',
  last_verified_at = timestamptz '2026-12-26 11:44:43.112156+00'
where event_id = 'selby-lights-in-bloom-2026'
  and last_verified_at = timestamptz '2026-12-31 15:50:00+00';
update public.wf_events set event_name = 'Kissimmee Festival of Lights & Tree Lighting',
  card_hook = 'Downtown Kissimmee lights its tree at City Hall on Nov 28, starting a free nightly lights display that runs through Three Kings Day.',
  schedule_note = 'Opens with the Tree Lighting Ceremony at Kissimmee City Hall on Sat Nov 28, 2026, 6:30–9:30 PM; downtown lights then run nightly through Three Kings Day (Jan 6). Snow falls at Lakefront Park on select nights. Parade (Dec 12) is a separate listing. Nightly lights end time not printed.',
  start_time = time '18:30', subcategory = 'tree-lighting',
  tags = array['holiday','christmas','holiday-lights','tree-lighting','free','family','after-dark'],
  source_url = 'https://www.kissimmee.gov/Parks-Recreation-Events/Events-Festivals/Tree-Lighting-Ceremony',
  last_verified_at = timestamptz '2026-12-26 11:44:43.112156+00'
where event_id = 'kissimmee-festival-of-lights-2026'
  and last_verified_at = timestamptz '2026-12-31 15:50:00+00';
update public.wf_events set price_min = null, price_max = null,
  schedule_note = 'Hours vary by day: Dec 18-19 and Dec 26 11am-10pm; Dec 20-23 and Dec 27-30 11am-9pm; Dec 24 11am-6pm; Dec 25 11am-8pm; Dec 31 11am-midnight; Jan 1-2 11am-10pm; Jan 3 11am-8pm. Tickets $13 plus taxes and fees, reserved by tee-time slot; ages 3 and under free.',
  last_verified_at = timestamptz '2026-12-26 11:44:43.112156+00'
where event_id = 'putt-the-pier-holiday-edition-st-petersburg-2026'
  and last_verified_at = timestamptz '2026-12-31 15:50:00+00';
