-- Leftover venue copy the place card layout exposed.
-- Timestamp is later than 20261130140000_place_card_fact_corrections.sql
-- so the two files apply in order and do not edit the same predicates.
--
-- Official page read for the Orange Beach venue: https://adventure-island.com/
-- Address 24559 Perdido Beach Blvd, Orange Beach, AL 36561. Family owned
-- amusement center: go karts, two 18 hole adventure golf courses, indoor
-- glow golf, Alligator Alley Arcade with over 100 games, and kiddie rides.
-- Bumper boats are temporarily closed. The homepage says it opens Thursday
-- to Sunday at 10:30 AM. This row is not the Tampa water park.
--
-- Boggy Creek keeps the drive time phrase untouched, so the earlier
-- migration can still match it. This file only expands the dashed duration.
--
-- The five Lakeland cards near Christmas Lane have no owned photo, only the
-- discovery placeholder. No real photo of those exact places was verified,
-- so the placeholder is cleared and the card shows no photo:
--   Silver Moon Drive-In Theatre
--   Margarita's Cocina Mexicana, Lakeland
--   Lake Parker Park
--   Scarpa's Italian Restaurant
--   SpringHill Suites by Marriott Lakeland
--
-- Do not run this file by hand against production from an agent. Apply the
-- merged file through the repo's migration path.

-- 1. Polynesian Village Resort. When to go loses the dash. The resort beach
-- phrase loses the banned word.
update public.wf_editorial
   set best_time = 'Ride the monorail to Magic Kingdom before rope drop. The Polynesian''s station beats the bus lines from other resorts.',
       hook = replace(replace(hook, 'the best resort beach', 'a sand beach'), 'best resort beach', 'sand beach'),
       why_here = replace(replace(why_here, 'the best resort beach', 'a sand beach'), 'best resort beach', 'sand beach'),
       know_before = replace(replace(know_before, 'the best resort beach', 'a sand beach'), 'best resort beach', 'sand beach'),
       local_tip = replace(replace(local_tip, 'the best resort beach', 'a sand beach'), 'best resort beach', 'sand beach')
 where place_id = 'ChIJy-qcFhl-3YgRMvawaCwY1RE'
   and best_time like '%rope drop%';

-- 2. Boggy Creek. "1-hour" becomes "one hour". The drive time phrase stays.
update public.wf_editorial
   set why_here = replace(replace(why_here, '1-hour', 'one hour'), '70-foot', '70 foot'),
       local_tip = replace(local_tip, '1-hour', 'one hour'),
       hook = replace(hook, '1-hour', 'one hour'),
       know_before = replace(know_before, '1-hour', 'one hour'),
       facts = (
         select jsonb_agg(
                  case
                    when f->>'claim' like '%1-hour%' or f->>'claim' like '%70-foot%'
                      then jsonb_set(
                        f,
                        '{claim}',
                        to_jsonb(replace(replace(f->>'claim', '1-hour', 'one hour'), '70-foot', '70 foot'))
                      )
                    else f
                  end
                  order by ord
                )
           from jsonb_array_elements(facts) with ordinality as t(f, ord)
       )
 where place_id = 'ChIJE1158xWa3YgRyxYmba83M0o'
   and (
     why_here like '%1-hour%'
     or local_tip like '%1-hour%'
     or facts::text like '%1-hour%'
   );

-- 3. Adventure Island, Orange Beach, Alabama. Drop the Tampa water park copy.
update public.wf_editorial
   set hook = 'Family amusement center in Orange Beach with go karts, golf, and an arcade.',
       why_here = 'Adventure Island at 24559 Perdido Beach Blvd, Orange Beach, AL 36561 is a family owned amusement center on the Gulf Coast. The official site lists go karts, two 18 hole adventure golf courses, indoor glow golf, Alligator Alley Arcade with over 100 games, and kiddie rides. Bumper boats are temporarily closed. The homepage says it opens Thursday to Sunday at 10:30 AM. This is not the Tampa water park.',
       know_before = 'This card is the Orange Beach amusement center, not the Tampa water park. Address 24559 Perdido Beach Blvd, Orange Beach, AL 36561. The homepage says it opens Thursday to Sunday at 10:30 AM.',
       local_tip = 'Bumper boats are temporarily closed. Confirm the day on the official site before a visit.',
       best_time = null,
       facts = $ob_facts$[
         {"claim":"Adventure Island at 24559 Perdido Beach Blvd, Orange Beach, AL 36561 is a family owned amusement center.","source":"https://adventure-island.com/"},
         {"claim":"The official site lists go karts, two 18 hole adventure golf courses, indoor glow golf, Alligator Alley Arcade with over 100 games, and kiddie rides.","source":"https://adventure-island.com/"},
         {"claim":"Bumper boats are temporarily closed.","source":"https://adventure-island.com/"},
         {"claim":"The homepage says the park opens Thursday to Sunday at 10:30 AM.","source":"https://adventure-island.com/"}
       ]$ob_facts$::jsonb,
       verified = true,
       issues = null
 where place_id = 'ChIJC5cg-Y4GmogRfmvedNEA2zY'
   and (
     why_here like '%Rambling Bayou%'
     or why_here like '%Endless Surf%'
     or why_here like '%Tampa Bay%'
   );

update public.wf_inventory
   set postal_city = 'Orange Beach',
       postal_city_source = 'adventure island orange beach official homepage address city Orange Beach AL 36561, checked 2026 11 30',
       signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'official_address', '24559 Perdido Beach Blvd, Orange Beach, AL 36561',
         'website', 'https://adventure-island.com/'
       )
 where place_id = 'ChIJC5cg-Y4GmogRfmvedNEA2zY'
   and name = 'Adventure Island';

-- 3b. wf_inventory_preserve_signals treats every non-null photo_ref as an
-- owned photo and writes the old value back when an update sets it null.
-- That rolled this file back on 2026-11-30: section 4 cleared the discovery
-- placeholder, the trigger put it back, and the replay saw 0 rows.
-- The placeholder is not an owned photo. A null is allowed only when the
-- old ref is places/<id>/photos/wfplacediscovery. Any other non-null ref
-- is still restored. Price, rating, and review counts are unchanged.
-- After this, wf_inventory_queue_missing_photo_trg can enqueue an
-- operational Florida card that now has no photo source. That queue is the
-- existing free repair lane. Classifying no-source does not spend a photo
-- ledger read.
create or replace function public.wf_inventory_preserve_signals()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text;
  keep jsonb := '{}'::jsonb;
begin
  foreach k in array array['price','priceNum','rating','reviews'] loop
    if (OLD.signals ? k) and (OLD.signals->>k) is not null
       and (NEW.signals is null or not (NEW.signals ? k) or (NEW.signals->>k) is null) then
      keep := keep || jsonb_build_object(k, OLD.signals->k);
    end if;
  end loop;
  if keep <> '{}'::jsonb then
    NEW.signals := coalesce(NEW.signals, '{}'::jsonb) || keep;
  end if;
  if NEW.photo_ref is null
     and OLD.photo_ref is not null
     and OLD.photo_ref !~ '/photos/wfplacediscovery$' then
    NEW.photo_ref := OLD.photo_ref;
  end if;
  return NEW;
end
$$;

comment on function public.wf_inventory_preserve_signals() is
  'BEFORE UPDATE on wf_inventory: carries forward non-null signals.price/priceNum/rating/reviews and a real photo_ref when an incoming write would null or omit them. A places/.../photos/wfplacediscovery placeholder may be cleared. Owner law 2026-09-02, placeholder exception 2026-12-04.';

-- 4. Christmas Lane nearby Lakeland cards. Hide the discovery placeholder
-- when no owned photo exists. A real photo of the exact place was not verified.
-- Section 3b is what lets this null stick.
update public.wf_inventory
   set photo_ref = null
 where photo_ref like '%/photos/wfplacediscovery'
   and not (
     signals ? 'photos'
     and jsonb_typeof(signals->'photos') = 'array'
     and jsonb_array_length(signals->'photos') > 0
   )
   and place_id in (
     'ChIJ1dJMdEc43YgRmII076Tbhmg',
     'ChIJg2xTwHU53YgRHzUGTNiY3C0',
     'ChIJTcQGrbZA3YgR58vz0mcB0bg',
     'ChIJD9_pa-E-3YgRp7cR-2dXkgw',
     'ChIJ4cz61Mk43YgRV4-NWp80aI4'
   );

-- 5. Oscura. When to go still told people to come on weekday mornings for coffee.
-- The venue is a live music room. Shows are in the evening. The calendar
-- at oscura.live is the timing. There is no standing morning cafe.
update public.wf_editorial
   set best_time = 'Shows are in the evening. Doors and set times are on the calendar at oscura.live.'
 where place_id = 'ChIJwbzTDQYXw4gRjZjUTMeTLYo'
   and (
     best_time like '%weekday mornings%'
     or best_time like '%coffee%'
   );

-- The Adventure Island Tampa "From the Wayfind guide" excerpt is not a
-- database column. lib/placePage.js renders guide.blurb from the first
-- GUIDES pick (lib/guidePlaceIndex.js). That pick is the summer Tampa
-- guide in lib/guidesSummer2026.js. The old "nine slides" and "lazy rivers"
-- sentence is already replaced there. No editorial or inventory row still
-- holds it, so this file does not rewrite a sentence the database does not
-- have.

-- Replay guard. Each correction must have landed.
do $$
declare
  n int;
begin
  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJy-qcFhl-3YgRMvawaCwY1RE'
     and best_time = 'Ride the monorail to Magic Kingdom before rope drop. The Polynesian''s station beats the bus lines from other resorts.'
     and coalesce(hook, '') not like '%best resort beach%'
     and coalesce(why_here, '') not like '%best resort beach%'
     and coalesce(know_before, '') not like '%best resort beach%'
     and coalesce(local_tip, '') not like '%best resort beach%';
  if n <> 1 then raise exception 'Polynesian when to go text did not land (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJE1158xWa3YgRyxYmba83M0o'
     and coalesce(why_here, '') not like '%1-hour%'
     and coalesce(local_tip, '') not like '%1-hour%'
     and coalesce(hook, '') not like '%1-hour%'
     and coalesce(know_before, '') not like '%1-hour%'
     and coalesce(facts::text, '') not like '%1-hour%'
     and coalesce(why_here, '') like '%one hour%';
  if n <> 1 then raise exception 'Boggy Creek duration text did not land (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJC5cg-Y4GmogRfmvedNEA2zY'
     and why_here like '%Orange Beach%'
     and why_here like '%Perdido Beach Blvd%'
     and why_here not like '%Rambling Bayou%'
     and why_here not like '%Endless Surf%'
     and why_here not like '%Tampa Bay%'
     and hook not like '%Tampa Bay%';
  if n <> 1 then raise exception 'Orange Beach Adventure Island copy did not land (% rows)', n; end if;

  select count(*) into n from public.wf_inventory
   where place_id = 'ChIJC5cg-Y4GmogRfmvedNEA2zY'
     and postal_city = 'Orange Beach'
     and signals->>'official_address' = '24559 Perdido Beach Blvd, Orange Beach, AL 36561';
  if n <> 1 then raise exception 'Orange Beach address did not land (% rows)', n; end if;

  select count(*) into n from public.wf_inventory
   where place_id in (
       'ChIJ1dJMdEc43YgRmII076Tbhmg',
       'ChIJg2xTwHU53YgRHzUGTNiY3C0',
       'ChIJTcQGrbZA3YgR58vz0mcB0bg',
       'ChIJD9_pa-E-3YgRp7cR-2dXkgw',
       'ChIJ4cz61Mk43YgRV4-NWp80aI4'
     )
     and (photo_ref is null or photo_ref not like '%wfplacediscovery%');
  if n <> 5 then raise exception 'Lakeland placeholder photos were not hidden (% rows)', n; end if;

  select count(*) into n from public.wf_editorial
   where place_id = 'ChIJwbzTDQYXw4gRjZjUTMeTLYo'
     and best_time = 'Shows are in the evening. Doors and set times are on the calendar at oscura.live.'
     and best_time not like '%coffee%'
     and best_time not like '%weekday mornings%';
  if n <> 1 then raise exception 'Oscura timing did not land (% rows)', n; end if;
end $$;
