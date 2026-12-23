-- Viator catalog rows for Florida attractions' OWN products (2026-12-23).
-- Each product page was read on viator.com and its "Supplied by" line names
-- the venue (or its owner, Historic Tours of America, for the aquarium) whose
-- Wayfind place page now carries this Book pin (lib/placePartnerPicks.js,
-- block of 2026-12-23). /api/commerce/go resolves Viator offers from
-- wf_experiences, and these 5 codes were outside the nightly per-destination
-- slice. The nightly Viator refresh only upserts, so it never removes a row;
-- the link-health sweep probes them like any other row.
-- from_price is the page's "from" price rounded down; duration_min is the
-- page's approximate duration.
-- No categories: these rows exist to resolve the place pins, not to join rails.
-- Rollback: delete from public.wf_experiences where product_code in (
--   '5046AQUA','227144P1','73780P1','15115P9','56105P3');
insert into public.wf_experiences
  (product_code, provider, dest_id, city, categories, title, product_url, from_price, duration_min, flags, selling_out, affiliate_provider)
values
  ('5046AQUA', 'viator', '661', 'Key West', '{}',
   'Key West Aquarium Admission',
   'https://www.viator.com/tours/Key-West/Key-West-Aquarium/d661-5046AQUA?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   17, 60, '{}', false, 'viator'),
  ('227144P1', 'viator', '662', 'Miami', '{}',
   'Airboat Tour of the Everglades National Park',
   'https://www.viator.com/tours/Miami/Airboat-Tour/d662-227144P1?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   37, 120, '{}', false, 'viator'),
  ('73780P1', 'viator', '276', 'Miami', '{}',
   'Skip the Line: Coral Castle Admission Ticket',
   'https://www.viator.com/tours/Florida/Coral-Castle/d276-73780P1?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   27, 60, '{}', false, 'viator'),
  ('15115P9', 'viator', '663', 'Orlando', '{}',
   'The Escape Game Orlando: Epic 60-Minute Adventures on I-Drive',
   'https://www.viator.com/tours/Orlando/The-Escape-Game-Orlando-Epic-60-Minute-Adventures/d663-15115P9?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   46, 75, '{}', false, 'viator'),
  ('56105P3', 'viator', '823', 'St. Augustine', '{}',
   'Medieval Torture Museum with Ghost Hunting and Tiny Art Gallery',
   'https://www.viator.com/tours/St-Augustine/Supersaver-Medieval-Torture-Museum-and-Micro-Masterpieces-Art-Gallery/d823-56105P3?pid=P00320881&mcid=42383&medium=api&api_version=2.0',
   24, 60, '{}', false, 'viator')
on conflict (product_code) do nothing;