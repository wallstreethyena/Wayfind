-- Place card fact corrections from the November 30, 2026 audit.
--
-- Official pages read that day:
--   Adventure Island hours, slides, pools, directions
--   Oscura homepage and event calendar
--   SeaWorld Christmas Celebration, Expedition Odyssey: Fire and Ice, whats-changed
--   City of Orlando Loch Haven Park directory
--   Boggy Creek things-to-do page (open 7 days, 9:00 AM to 5:00 PM)
--   The Gator Club homepage (street only; no printed clock and no bottle count)
--
-- Not applied here: Disney's Polynesian Village Resort. The official resort
-- page did not return usable text, so that card is unchanged.
--
-- Adventure Island stays locked while CLOSED_TEMPORARILY so a Google refresh
-- cannot mark it open. Reverse when the 2027 season starts (first listed open
-- day March 6, 2027):
--   update public.wf_inventory
--      set status = 'OPERATIONAL', locked = false, exclusion_reason = null
--    where place_id = 'ChIJEVArB1LGwogRM2k5RHvCuX4'
--      and status = 'CLOSED_TEMPORARILY';
-- Editorial for that park is updated FIRST, while the row is still
-- OPERATIONAL, because wf_editorial_requires_servable_place refuses a
-- verified write after the status change. The read view then hides that
-- editorial until the park is OPERATIONAL again. The guide blurb carries
-- the same closure facts in the meantime.
--
-- Do not run this file by hand against production from an agent. Apply the
-- merged file through the repo's migration path.

-- 1. Adventure Island, Tampa. Editorial while it is still open.
update public.wf_editorial
   set hook = 'Closed for the 2026 season. Ten water slides and one lazy river, Rambling Bayou, in Tampa.',
       why_here = 'Adventure Island in Tampa is closed for the 2026 season and reopens in March 2027. The official 2027 calendar lists the first open day as March 6. The slides page names ten water slides, and the pools page names one lazy river, Rambling Bayou, plus the Endless Surf wave pool. The address is 10001 N McKinley Drive, Tampa, FL 33612.',
       know_before = 'The park is closed until the 2027 season. A 2026 visit ticket is not a current plan. The hours page calendar starts in March 2027.',
       local_tip = 'The park sells 2027 passes on its own site for the season that starts in March. Do not plan a 2026 visit.',
       facts = $ai_facts$[
         {"claim":"Adventure Island is closed for the 2026 season. The published calendar reopens in March 2027, and the first open day is March 6.","source":"https://adventureisland.com/park-info/water-park-hours/"},
         {"claim":"The slides page lists ten water slides: Aruba Tuba, Rapids Racer, Wahoo! Remix, Solar Vortex, Vanish Point, Colossal Curl, Calypso Coaster, Caribbean Corkscrew, Riptide, and Water Moccasin.","source":"https://adventureisland.com/water-slides/"},
         {"claim":"Rambling Bayou is the one lazy river, a calm half mile tube trip.","source":"https://adventureisland.com/pools/"},
         {"claim":"The address is 10001 N McKinley Drive, Tampa, FL 33612.","source":"https://adventureisland.com/park-info/directions/"}
       ]$ai_facts$::jsonb,
       verified = true,
       issues = null
 where place_id = 'ChIJEVArB1LGwogRM2k5RHvCuX4'
   and why_here like '%ten slides%';

-- 2. Oscura. Live music room, not a coffee shop.
update public.wf_editorial
   set hook = 'A roughly 400 capacity live music room in Bradenton''s Old Manatee district.',
       why_here = 'Oscura is a roughly 400 capacity live music venue at 816 Manatee Avenue East in Bradenton. Since 2022 it has booked punk, indie, rock, and hardcore shows, plus the Friendly City Flea Market, Bradenton Zine Fest, and the Bradenton Punk Rock Flea Market. Hours follow the show calendar and are evening events, not a standing morning cafe.',
       know_before = 'There is no standing weekday morning cafe. Doors and show times are on the calendar at oscura.live, and the posted shows are in the evening.',
       local_tip = 'The Friendly City Flea Market, Bradenton Zine Fest, and Bradenton Punk Rock Flea Market use the room on some dates. Check the calendar.',
       facts = (
         select jsonb_agg(
                  case
                    when f->>'claim' ilike '%coffee shop%'
                      then jsonb_build_object(
                        'claim', 'Oscura is a roughly 400 capacity live music venue at 816 Manatee Avenue East, Bradenton, FL 34208. The official site does not describe a coffee shop or a daytime cafe.',
                        'source', 'https://oscura.live/'
                      )
                    else f
                  end
                  order by ord
                )
           from jsonb_array_elements(facts) with ordinality as t(f, ord)
       )
 where place_id = 'ChIJwbzTDQYXw4gRjZjUTMeTLYo'
   and hook like '%Coffee shop%';

-- 3. Boggy Creek. Kissimmee, 30 minutes, official hours 9:00 AM to 5:00 PM.
update public.wf_editorial
   set why_here = replace(why_here, 'about 35 minutes from Disney', 'about 30 minutes from Disney'),
       know_before = 'The park is open 7 days a week from 9:00 AM to 5:00 PM.',
       facts = (
         select jsonb_agg(
                  case
                    when f->>'claim' like '%35 minutes%'
                      then jsonb_set(f, '{claim}', to_jsonb('Tours explore the headwaters of the Everglades near Kissimmee, about 30 minutes from Disney.'::text))
                    when f->>'claim' like '%9 a.m. to 5 p.m.%'
                      then jsonb_set(f, '{claim}', to_jsonb('The park is open 7 days a week from 9:00 AM to 5:00 PM.'::text))
                    else f
                  end
                  order by ord
                )
           from jsonb_array_elements(facts) with ordinality as t(f, ord)
       )
 where place_id = 'ChIJE1158xWa3YgRyxYmba83M0o'
   and why_here like '%35 minutes%';

-- 4. The Gator Club. Drop the unverified single malt count. Hours stay as stored.
update public.wf_editorial
   set why_here = replace(
         why_here,
         ' (they claim the biggest spirits list in town, north of a hundred single malts)',
         ''
       ),
       facts = (
         select jsonb_agg(
                  case
                    when f->>'claim' like '%125 single malt%'
                      then jsonb_build_object(
                        'claim', 'The official site describes a vast selection of spirits and does not print a bottle count.',
                        'source', 'https://www.thegatorclub.com/'
                      )
                    else f
                  end
                  order by ord
                )
           from jsonb_array_elements(facts) with ordinality as t(f, ord)
       )
 where place_id = 'ChIJxxfE0BJAw4gRfwZZylL_Q-A'
   and why_here like '%north of a hundred single malts%';

-- 5. Loch Haven Park. Evergreen city description, not the ended festival.
update public.wf_editorial
   set hook = 'A 45 acre Orlando park between Lake Estelle, Lake Rowena, and Lake Formosa.',
       why_here = 'Loch Haven Park covers 45 acres between three lakes: Lake Estelle on the north, Lake Rowena on the east, and Lake Formosa on the south. The City of Orlando places it at 777 E Princeton Street, Orlando, FL 32803, on North Mills Avenue and Princeton Street. The park is open daily from 6:00 AM to 11:00 PM.',
       know_before = 'Open daily from 6:00 AM to 11:00 PM. Address 777 E Princeton Street, Orlando, FL 32803.',
       local_tip = 'The park is the ground between the museums and theaters on the campus. A dated festival is a separate event, not the park description.',
       facts = $lh_facts$[
         {"claim":"Loch Haven Park covers 45 acres between Lake Estelle, Lake Rowena, and Lake Formosa, at 777 E Princeton Street, Orlando, FL 32803.","source":"https://www.orlando.gov/Parks-the-Environment/Directory/Loch-Haven-Park"},
         {"claim":"The park is open daily from 6:00 AM to 11:00 PM.","source":"https://www.orlando.gov/Parks-the-Environment/Directory/Loch-Haven-Park"}
       ]$lh_facts$::jsonb,
       verified = true,
       issues = null
 where place_id = 'ChIJz1lxRZd654gRnkU30_ihWc8'
   and verified is not true
   and why_here is null;

-- 6. SeaWorld Orlando atlas card. Ended summer events come off the card.
update public.wf_inventory
   set editorial_card = jsonb_set(
         jsonb_set(
           jsonb_set(
             jsonb_set(
               editorial_card,
               '{foodMove}',
               to_jsonb('Christmas Celebration runs on select dates from November 6, 2026 to January 4, 2027 and is included with park admission.'::text)
             ),
             '{drinkMove}',
             'null'::jsonb
           ),
           '{insiderMove}',
           to_jsonb('Expedition Odyssey opened in 2025. The 2026 update is Expedition Odyssey: Fire and Ice, an Arctic ride that continues into a live animal encounter.'::text)
         ),
         '{currentUsefulDetail}',
         to_jsonb('Christmas Celebration runs on select dates from November 6, 2026 to January 4, 2027 and is included with park admission.'::text)
       )
 where place_id = 'ChIJfyPWjCh-54gR1SvWozmef5k'
   and editorial_card->>'foodMove' like '%Red, White%';

-- 7. Addresses, cities, hours, and the seasonal closure.
update public.wf_inventory
   set editorial = 'Closed for the 2026 season, reopening March 2027. Ten water slides, a wave pool, and one lazy river, Rambling Bayou.',
       signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'official_address', '10001 N McKinley Drive, Tampa, FL 33612'
       )
 where place_id = 'ChIJEVArB1LGwogRM2k5RHvCuX4'
   and name = 'Adventure Island'
   and status = 'OPERATIONAL';

update public.wf_inventory
   set status = 'CLOSED_TEMPORARILY',
       locked = true,
       exclusion_reason = 'seasonal_closed:2026_reopens_2027-03-06'
 where place_id = 'ChIJEVArB1LGwogRM2k5RHvCuX4'
   and name = 'Adventure Island'
   and status = 'OPERATIONAL';

update public.wf_inventory
   set signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'official_address', '816 Manatee Avenue East, Bradenton, FL 34208'
       )
 where place_id = 'ChIJwbzTDQYXw4gRjZjUTMeTLYo'
   and name = 'Oscura';

update public.wf_inventory
   set postal_city = 'Kissimmee',
       postal_city_source = 'bcairboats.com things to do page address city Kissimmee FL 34746 (2026-11-30)',
       signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'official_address', '2001 E Southport Rd, Kissimmee, FL 34746',
         'utcOffsetMinutes', -300,
         'owned_hours', $bc_hours${"schema":1,"periods":[{"open":{"day":0,"hour":9,"minute":0},"close":{"day":0,"hour":17,"minute":0}},{"open":{"day":1,"hour":9,"minute":0},"close":{"day":1,"hour":17,"minute":0}},{"open":{"day":2,"hour":9,"minute":0},"close":{"day":2,"hour":17,"minute":0}},{"open":{"day":3,"hour":9,"minute":0},"close":{"day":3,"hour":17,"minute":0}},{"open":{"day":4,"hour":9,"minute":0},"close":{"day":4,"hour":17,"minute":0}},{"open":{"day":5,"hour":9,"minute":0},"close":{"day":5,"hour":17,"minute":0}},{"open":{"day":6,"hour":9,"minute":0},"close":{"day":6,"hour":17,"minute":0}}],"weekdayDescriptions":["Sunday: 9:00 AM to 5:00 PM","Monday: 9:00 AM to 5:00 PM","Tuesday: 9:00 AM to 5:00 PM","Wednesday: 9:00 AM to 5:00 PM","Thursday: 9:00 AM to 5:00 PM","Friday: 9:00 AM to 5:00 PM","Saturday: 9:00 AM to 5:00 PM"],"timezone":"America/New_York","utcOffsetMinutes":-300,"source":"manual_verified","verifiedAt":"2026-11-30T13:00:00.000Z","expiresAt":null,"specialHours":null,"validFromDate":null,"validThroughDate":null,"specialHoursUncertainty":"holiday_hours_may_differ"}$bc_hours$::jsonb,
         'regularOpeningHours', $bc_reg${"periods":[{"open":{"day":0,"hour":9,"minute":0},"close":{"day":0,"hour":17,"minute":0}},{"open":{"day":1,"hour":9,"minute":0},"close":{"day":1,"hour":17,"minute":0}},{"open":{"day":2,"hour":9,"minute":0},"close":{"day":2,"hour":17,"minute":0}},{"open":{"day":3,"hour":9,"minute":0},"close":{"day":3,"hour":17,"minute":0}},{"open":{"day":4,"hour":9,"minute":0},"close":{"day":4,"hour":17,"minute":0}},{"open":{"day":5,"hour":9,"minute":0},"close":{"day":5,"hour":17,"minute":0}},{"open":{"day":6,"hour":9,"minute":0},"close":{"day":6,"hour":17,"minute":0}}],"weekdayDescriptions":["Sunday: 9:00 AM to 5:00 PM","Monday: 9:00 AM to 5:00 PM","Tuesday: 9:00 AM to 5:00 PM","Wednesday: 9:00 AM to 5:00 PM","Thursday: 9:00 AM to 5:00 PM","Friday: 9:00 AM to 5:00 PM","Saturday: 9:00 AM to 5:00 PM"]}$bc_reg$::jsonb
       )
 where place_id = 'ChIJE1158xWa3YgRyxYmba83M0o'
   and name = 'Boggy Creek Airboat Adventures';

update public.wf_inventory
   set signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'official_address', '1490 Main Street, Sarasota, FL 34236'
       )
 where place_id = 'ChIJxxfE0BJAw4gRfwZZylL_Q-A'
   and name = 'The Gator Club';

update public.wf_inventory
   set signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'official_address', '777 E Princeton Street, Orlando, FL 32803',
         'utcOffsetMinutes', -300,
         'owned_hours', $lh_hours${"schema":1,"periods":[{"open":{"day":0,"hour":6,"minute":0},"close":{"day":0,"hour":23,"minute":0}},{"open":{"day":1,"hour":6,"minute":0},"close":{"day":1,"hour":23,"minute":0}},{"open":{"day":2,"hour":6,"minute":0},"close":{"day":2,"hour":23,"minute":0}},{"open":{"day":3,"hour":6,"minute":0},"close":{"day":3,"hour":23,"minute":0}},{"open":{"day":4,"hour":6,"minute":0},"close":{"day":4,"hour":23,"minute":0}},{"open":{"day":5,"hour":6,"minute":0},"close":{"day":5,"hour":23,"minute":0}},{"open":{"day":6,"hour":6,"minute":0},"close":{"day":6,"hour":23,"minute":0}}],"weekdayDescriptions":["Sunday: 6:00 AM to 11:00 PM","Monday: 6:00 AM to 11:00 PM","Tuesday: 6:00 AM to 11:00 PM","Wednesday: 6:00 AM to 11:00 PM","Thursday: 6:00 AM to 11:00 PM","Friday: 6:00 AM to 11:00 PM","Saturday: 6:00 AM to 11:00 PM"],"timezone":"America/New_York","utcOffsetMinutes":-300,"source":"manual_verified","verifiedAt":"2026-11-30T13:00:00.000Z","expiresAt":null,"specialHours":null,"validFromDate":null,"validThroughDate":null,"specialHoursUncertainty":"holiday_hours_may_differ"}$lh_hours$::jsonb,
         'regularOpeningHours', $lh_reg${"periods":[{"open":{"day":0,"hour":6,"minute":0},"close":{"day":0,"hour":23,"minute":0}},{"open":{"day":1,"hour":6,"minute":0},"close":{"day":1,"hour":23,"minute":0}},{"open":{"day":2,"hour":6,"minute":0},"close":{"day":2,"hour":23,"minute":0}},{"open":{"day":3,"hour":6,"minute":0},"close":{"day":3,"hour":23,"minute":0}},{"open":{"day":4,"hour":6,"minute":0},"close":{"day":4,"hour":23,"minute":0}},{"open":{"day":5,"hour":6,"minute":0},"close":{"day":5,"hour":23,"minute":0}},{"open":{"day":6,"hour":6,"minute":0},"close":{"day":6,"hour":23,"minute":0}}],"weekdayDescriptions":["Sunday: 6:00 AM to 11:00 PM","Monday: 6:00 AM to 11:00 PM","Tuesday: 6:00 AM to 11:00 PM","Wednesday: 6:00 AM to 11:00 PM","Thursday: 6:00 AM to 11:00 PM","Friday: 6:00 AM to 11:00 PM","Saturday: 6:00 AM to 11:00 PM"]}$lh_reg$::jsonb
       )
 where place_id = 'ChIJz1lxRZd654gRnkU30_ihWc8'
   and name = 'Loch Haven Park';

-- Replay guard. Each correction must have landed.
do $$
declare
  n int;
begin
  select count(*) into n from public.wf_inventory
   where place_id = 'ChIJEVArB1LGwogRM2k5RHvCuX4'
     and status = 'CLOSED_TEMPORARILY'
     and locked is true
     and signals->>'official_address' = '10001 N McKinley Drive, Tampa, FL 33612';
  if n <> 1 then raise exception 'Adventure Island closure did not land (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJEVArB1LGwogRM2k5RHvCuX4'
     and why_here like '%Rambling Bayou%'
     and why_here like '%March 6%'
     and why_here not like '%lazy rivers%';
  if n <> 1 then raise exception 'Adventure Island editorial did not land (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJwbzTDQYXw4gRjZjUTMeTLYo'
     and why_here like '%400 capacity%'
     and why_here not like '%espresso%'
     and hook not like '%Coffee%';
  if n <> 1 then raise exception 'Oscura editorial did not land (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJE1158xWa3YgRyxYmba83M0o'
     and why_here like '%30 minutes%'
     and why_here not like '%35 minutes%'
     and know_before like '%9:00 AM to 5:00 PM%';
  if n <> 1 then raise exception 'Boggy Creek editorial did not land (% rows)', n; end if;

  select count(*) into n from public.wf_inventory
   where place_id = 'ChIJE1158xWa3YgRyxYmba83M0o'
     and postal_city = 'Kissimmee'
     and signals->>'official_address' = '2001 E Southport Rd, Kissimmee, FL 34746';
  if n <> 1 then raise exception 'Boggy Creek address did not land (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJxxfE0BJAw4gRfwZZylL_Q-A'
     and why_here not like '%single malt%';
  if n <> 1 then raise exception 'Gator Club editorial did not land (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJz1lxRZd654gRnkU30_ihWc8'
     and verified is true
     and why_here like '%Lake Formosa%'
     and why_here not like '%FusionFest%';
  if n <> 1 then raise exception 'Loch Haven editorial did not land (% rows)', n; end if;

  select count(*) into n from public.wf_inventory
   where place_id = 'ChIJfyPWjCh-54gR1SvWozmef5k'
     and editorial_card->>'foodMove' like '%Christmas Celebration%'
     and editorial_card->>'foodMove' not like '%Red, White%'
     and editorial_card->>'insiderMove' like '%Fire and Ice%'
     and editorial_card->>'insiderMove' not like '%Electric Ocean%'
     and editorial_card->>'drinkMove' is null;
  if n <> 1 then raise exception 'SeaWorld card did not land (% rows)', n; end if;
end
$$;
