-- Viator catalog rows for Florida tour companies' OWN products (2026-12-22).
-- Each product page was read on viator.com and its "Supplied by" line names
-- the company whose Wayfind place page now carries this Book pin
-- (lib/placePartnerPicks.js, block of 2026-12-22). /api/commerce/go resolves
-- Viator offers from wf_experiences, and these 13 codes were outside the
-- nightly per-destination slice. The nightly Viator refresh only upserts, so it
-- never removes a row; the link-health sweep probes them like any other row.
-- from_price is the page's "from" price rounded down; duration_min is the
-- page's approximate duration (null where the page gives none).
-- No categories: these rows exist to resolve the place pins, not to join rails.
-- Rollback: delete from public.wf_experiences where product_code in (
--   '49250P3','64829P1','35834P1','3587ISLQUESS','5096MIAHOHO','316001',
--   '6273PIRATE','191317P1','246569P4','104184P1','107016P1','317011','5046STA_GG');
insert into public.wf_experiences
  (product_code, provider, dest_id, city, categories, title, product_url, from_price, duration_min, flags, selling_out, affiliate_provider)
values
  ('49250P3', 'viator', '666', 'Tampa', '{}',
   'Zip Line Adventure over Tampa Bay',
   'https://www.viator.com/tours/Tampa/Tampa-Bay-Zip-Line-Adventure/d666-49250P3?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   94, 120, '{}', false, 'viator'),
  ('64829P1', 'viator', '22381', 'Naples', '{}',
   'Manatee Sightseeing and Wildlife Boat Tour',
   'https://www.viator.com/tours/Naples/Manatee-Sightseeing-Eco-Tourism-Adventure/d22381-64829P1?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   69, 90, '{}', false, 'viator'),
  ('35834P1', 'viator', '662', 'Miami', '{}',
   'Speedboat Sightseeing Adventure of Miami',
   'https://www.viator.com/tours/Miami/Speedboat-Sightseeing-Tour-in-Miami/d662-35834P1?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   61, 45, '{}', false, 'viator'),
  ('3587ISLQUESS', 'viator', '662', 'Miami', '{}',
   'Miami Millionaire''s Row Sightseeing Cruise',
   'https://www.viator.com/tours/Miami/Millionaires-Row-Cruise/d662-3587ISLQUESS?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   35, 90, '{}', false, 'viator'),
  ('5096MIAHOHO', 'viator', '662', 'Miami', '{}',
   'Miami: Hop-on Hop-off Tour with 10 Stops and Bay Cruise Option',
   'https://www.viator.com/tours/Miami/Big-Bus-Miami-Hop-On-Hop-Off-Tour/d662-5096MIAHOHO?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   45, 120, '{}', false, 'viator'),
  ('316001', 'viator', '660', 'Fort Lauderdale', '{}',
   'All You Can Eat BBQ Dinner and Show at Tropical Isle with Sightseeing Cruise',
   'https://www.viator.com/tours/Fort-Lauderdale/Jungle-Queen-Riverboat-Dinner-Cruise-and-Show/d660-316001?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   85, null, '{}', false, 'viator'),
  ('6273PIRATE', 'viator', '660', 'Fort Lauderdale', '{}',
   '1-Hour Interactive Pirate Cruise',
   'https://www.viator.com/tours/Fort-Lauderdale/Fort-Lauderdale-Family-Pirate-Cruise/d660-6273PIRATE?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   35, 60, '{}', false, 'viator'),
  ('191317P1', 'viator', '23475', 'Key Largo', '{}',
   'Key Largo Coral Reef Glass Bottom Boat Adventure',
   'https://www.viator.com/tours/Key-Largo/Key-Largo-Glass-Bottom-Boat-Daily-Cruise/d23475-191317P1?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   66, 120, '{}', false, 'viator'),
  ('246569P4', 'viator', '23475', 'Key Largo', '{}',
   'Key Largo Two Reef Snorkel Tour - All Snorkel Equipment Included!',
   'https://www.viator.com/tours/Key-Largo/Snorkel-2-Gorgeous-Reefs-on-a-NEW-2022-Snorkel-boat-All-Equipment-Included/d23475-246569P4?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   78, 180, '{}', false, 'viator'),
  ('104184P1', 'viator', '22318', 'Crystal River', '{}',
   '3hr Manatee Swim Tour + In-Water Guide!',
   'https://www.viator.com/tours/Crystal-River/Manatee-Snorkeling-Tours/d22318-104184P1?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   76, 180, '{}', false, 'viator'),
  ('107016P1', 'viator', '22318', 'Crystal River', '{}',
   'Morning Swim and Snorkel with Manatees-Guided Crystal River Tour',
   'https://www.viator.com/tours/Crystal-River/Manatee-swim-and-snorkel-Guided-Crystal-River-Tour/d22318-107016P1?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   75, 210, '{}', false, 'viator'),
  ('317011', 'viator', '663', 'Orlando', '{}',
   'Orlando City Highlights Tour with Hotel Pickup',
   'https://www.viator.com/tours/Orlando/Orlando-City-Sightseeing-Tour/d663-317011?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   109, 420, '{}', false, 'viator'),
  ('5046STA_GG', 'viator', '823', 'St. Augustine', '{}',
   'Haunted Trolley Tour of St Augustine',
   'https://www.viator.com/tours/St-Augustine/Ghosts-and-Gravestones-St-Augustine/d823-5046STA_GG?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   37, 60, '{}', false, 'viator')
on conflict (product_code) do nothing;