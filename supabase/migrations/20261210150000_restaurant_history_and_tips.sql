-- Restaurant history and insider tips, owner request December 10, 2026.
--
-- The owner pasted research written by another AI. Every claim below was
-- checked against a page read on December 10, 2026; anything a page did not
-- state was dropped. Pages read that day:
--   Bern's Steak House: https://bernssteakhouse.com/our-story/
--                       https://bernssteakhouse.com/Harry-Waugh-Dessert-Room/
--                       https://bernssteakhouse.com/
--                       https://bernssteakhouse.com/what-to-expect/
--                       https://thatssotampa.com/harry-waugh-dessert-room-tampa/
--   Marina Jack:        https://www.marinajacks.com/
--                       https://www.marinajacks.com/water-front-dining/the-marina-jack-dining-room.html
--                       https://hsosc.com/2021/02/15/you-wouldnt-recognize-the-place/
--                       https://hsosc.com/the-story-of-sarasotas-municipal-pier-bayfront-park-and-marina-jack/
--   Dry Dock:           https://www.yourobserver.com/news/2015/dec/29/top-story-september-gecko-s-owners-buy-longboat-landmark/
--   Doc Ford's FMB:     https://docfords.com/fort-myers-beach/
--                       https://www.fortmyersbeachtalk.com/news/business/2023/11/doc-fords-celebrates-20-years/
--                       https://santivachronicle.com/news/doc-fords-commemorates-15th-anniversary-on-fort-myers-beach/
--   Dixie Fish Co.:     https://www.fortmyersbeach.org/blog/dixie-fish-ninth-anniversary/
--                       https://hmrestaurantgroup.com/our-story/
--   Salt Rock Grill:    https://saltrockgrill.com/
--                       https://saltrockgrill.com/about/
--
-- Dropped because no page read that day stated it: Bern's Friday and Saturday
-- booking difficulty and an upstairs dessert room; Marina Jack's two year
-- closure, its 1963 build year (the Historical Society's pier history gives a
-- 1964 lease) and O'Leary's Tiki Bar (the official site now names the Deep Six
-- Lounge and Blue Sunshine Bar & Grill); Doc Ford's Tripadvisor award, menu
-- dishes and an 18 foot surge "inside" (the Chamber says the 18 foot surge
-- closed both Dixie and Doc Ford's); Salt Rock Grill's 1997 founding, founders,
-- aging weeks, wood types and hours. No prices, no hours that change.
--
-- Sails Restaurant, Naples is not here: it has no wf_inventory row, and a
-- verified row needs an OPERATIONAL inventory row
-- (wf_editorial_requires_servable_place).
--
-- Safety: rows 1 to 5 write only when the place has no row yet, or its row is
-- still empty and unverified. Row 6 appends to Dry Dock only when the history
-- sentence is not already there. Re-running changes nothing.
--
-- Do not run this file by hand against production from an agent. Apply the
-- merged file through the repo's migration path.

-- 1. Bern's Steak House, Tampa.
insert into public.wf_editorial as e
  (place_id, hook, why_here, know_before, best_time, local_tip, facts, verified, issues, standard_version, written_at)
values (
  'ChIJKQXHdmfDwogRJFCLuT7eJ6I',
  'Prime steaks dry aged in house for 5 to 8 weeks, and a wine collection of more than half a million bottles.',
  'Bern and Gert Laxer bought a small luncheonette called The Gator Juice Bar in 1953, then bought the Beer Haven bar on Howard Avenue in 1956. They began the restaurant in what is now the Bordeaux Room and reused letters from the old sign to spell Bern''s. Steak House came later because the phone company would not list a single name. The dessert room idea came from a dinner at the home of Harry Waugh, then director of Chateau Latour, and the room opened in 1985 with private booths made from old wine casks.',
  'Every dinner reservation includes a dessert room visit. A dessert only table is booked separately, daily between 6 and 6:45 PM, and it does not include dinner. The main dining rooms ask for business casual to semi formal dress; the lounge and dessert room are more relaxed.',
  'Book well ahead and plan for a long evening; the restaurant calls it a longer dining experience.',
  'Dessert room favorites include Banana Cheese Pie, Baked Alaska, and S''mores Bread Pudding.',
  $bern_facts$[
    {"claim":"Bern and Gert Laxer bought a small luncheonette called The Gator Juice Bar in 1953. They bought the Beer Haven bar on Howard Avenue in 1956 and began the new restaurant in what is now the Bordeaux Room of Bern's Steak House.","source":"https://bernssteakhouse.com/our-story/"},
    {"claim":"They salvaged letters from the existing Beer Haven sign to spell Bern's. Steak House was added later because the phone company would not allow single name listings.","source":"https://bernssteakhouse.com/our-story/"},
    {"claim":"The Harry Waugh Dessert Room opened in 1985.","source":"https://bernssteakhouse.com/our-story/"},
    {"claim":"Bern and Gert Laxer dined at the home of Harry Waugh, then director of the French wine estate Chateau Latour. Seven years later the Harry Waugh Dessert Room was born, with private booths made from old wine casks.","source":"https://bernssteakhouse.com/Harry-Waugh-Dessert-Room/"},
    {"claim":"The Harry Waugh Dessert Room accepts dessert only reservations between 6 and 6:45 PM daily. That reservation is for the dessert room only and does not include a dinner reservation.","source":"https://bernssteakhouse.com/Harry-Waugh-Dessert-Room/"},
    {"claim":"Prime steaks are cut to order and dry aged in house for 5 to 8 weeks. Bern's stores a wine collection of over half a million bottles and 6500 labels. Address 1208 S Howard Ave., Tampa, FL 33606.","source":"https://bernssteakhouse.com/"},
    {"claim":"Attire for the main dining rooms is business casual to semi formal, and the dress code is more relaxed in the lounge and the Harry Waugh Dessert Room. The restaurant recommends reserving well in advance and notes it is a longer dining experience.","source":"https://bernssteakhouse.com/what-to-expect/"},
    {"claim":"All dinner reservations at Bern's Steak House include a dessert room experience. Favorites include Banana Cheese Pie, Baked Alaska, and S'mores Bread Pudding.","source":"https://thatssotampa.com/harry-waugh-dessert-room-tampa/"}
  ]$bern_facts$::jsonb,
  true, null, 'atlas-590-v1', now()
)
on conflict (place_id) do update
   set hook = excluded.hook, why_here = excluded.why_here, know_before = excluded.know_before,
       best_time = excluded.best_time, local_tip = excluded.local_tip, facts = excluded.facts,
       verified = true, issues = null, standard_version = excluded.standard_version, written_at = now()
 where e.verified is not true and e.hook is null and e.why_here is null;

-- 2. Marina Jack, Sarasota.
insert into public.wf_editorial as e
  (place_id, hook, why_here, know_before, best_time, local_tip, facts, verified, issues, standard_version, written_at)
values (
  'ChIJx-U-VRFAw4gR7HuX82hYW8w',
  'A downtown Sarasota waterfront restaurant with a second floor dining room over the intracoastal waterway.',
  'The site began as Marina Mar, a marina planned with a restaurant, shops, a snack bar and 143 boat slips. Marina Mar leased the property in 1964 and defaulted in 1967. Jack Graham, a car dealer from Effingham, Illinois, took over in 1968 and created Marina Jack. In 2016 Marina Jack merged with Suntex Marinas.',
  'Upstairs, The Dining Room serves dinner from a menu of locally sourced produce, dairy and seafood, with an award winning wine list. Hours change with the season, so check the official site before you go.',
  null,
  'For a more casual meal, the Deep Six Lounge and the Blue Sunshine Bar & Grill are the relaxed options.',
  $mj_facts$[
    {"claim":"Marina Jack is at 2 Marina Plaza, Sarasota, FL 34236, in downtown Sarasota, overlooking the inter coastal waterway of Sarasota.","source":"https://www.marinajacks.com/"},
    {"claim":"The Deep Six Lounge is the casual setting, open daily, and the site invites guests to relax and unwind at the Blue Sunshine Bar & Grill.","source":"https://www.marinajacks.com/"},
    {"claim":"The Dining Room is on the second floor of Marina Jack, overlooking the inter coastal waterway, with an award winning wine list and a dinner menu of fresh locally sourced produce, dairy and seafood. The page lists separate Summer Hours.","source":"https://www.marinajacks.com/water-front-dining/the-marina-jack-dining-room.html"},
    {"claim":"Marina Mar was the original name for what became Marina Jack. It soon failed and was taken over by Jack Graham in 1968, who created what is now known as Marina Jack.","source":"https://hsosc.com/2021/02/15/you-wouldnt-recognize-the-place/"},
    {"claim":"The plan was a marina that would include a restaurant, shops, snack bar and 143 boat slips. The property was leased to Marina Mar, Inc. on July 23, 1964, and Marina Mar defaulted on its lease in September 1967. Jack Graham, a car dealer and Holiday Inn owner from Effingham, Illinois, assumed tenancy on October 28, 1968. On September 27, 2016 Marina Jack merged with Suntex Marinas of Dallas.","source":"https://hsosc.com/the-story-of-sarasotas-municipal-pier-bayfront-park-and-marina-jack/"}
  ]$mj_facts$::jsonb,
  true, null, 'atlas-590-v1', now()
)
on conflict (place_id) do update
   set hook = excluded.hook, why_here = excluded.why_here, know_before = excluded.know_before,
       best_time = excluded.best_time, local_tip = excluded.local_tip, facts = excluded.facts,
       verified = true, issues = null, standard_version = excluded.standard_version, written_at = now()
 where e.verified is not true and e.hook is null and e.why_here is null;

-- 3. Doc Ford's Rum Bar & Grille, Fort Myers Beach.
insert into public.wf_editorial as e
  (place_id, hook, why_here, know_before, best_time, local_tip, facts, verified, issues, standard_version, written_at)
values (
  'ChIJXcmR7Qk824gRBAZE-WEmS3o',
  'A waterfront rum bar on Estero Bay where you can arrive by car or by boat.',
  'Doc Ford''s is named for a character in Randy Wayne White''s novels. The first one opened on Sanibel in 2003, and this Fort Myers Beach location followed in April 2009. After Hurricane Ian damaged it, the restaurant reopened in the summer of 2023 with the same look, a new deck and new tables.',
  'Expect live music and waterfront seating. The address is 708 Fishermans Wharf, Fort Myers Beach.',
  null,
  'Watch the shrimp boats head in and out of the gulf through Matanzas Pass; the restaurant says it is the largest shrimp boat fleet in the country.',
  $docford_facts$[
    {"claim":"Doc Ford's Fort Myers Beach is at 708 Fishermans Wharf, Ft Myers Beach, FL 33931, on Estero Bay on San Carlos Island. Guests can come by car or boat, and it has live music and waterfront seating.","source":"https://docfords.com/fort-myers-beach/"},
    {"claim":"The restaurant says guests can watch the largest shrimp boat fleet in the country head in and out of the gulf through Matanzas Pass.","source":"https://docfords.com/fort-myers-beach/"},
    {"claim":"Doc Ford's Rum Bar & Grille was inspired by a character in Randy Wayne White's novels, Doc Ford. The original opened on Sanibel in 2003 on Rabbit Road. HM Restaurant Group owns and operates it.","source":"https://www.fortmyersbeachtalk.com/news/business/2023/11/doc-fords-celebrates-20-years/"},
    {"claim":"In an article dated November 21, 2023, the Fort Myers Beach restaurant reopened that summer of 2023 with the same look after repairs to damage from Hurricane Ian, including a new deck and new tables.","source":"https://www.fortmyersbeachtalk.com/news/business/2023/11/doc-fords-celebrates-20-years/"},
    {"claim":"Doc Ford's opened on Fort Myers Beach in April 2009.","source":"https://santivachronicle.com/news/doc-fords-commemorates-15th-anniversary-on-fort-myers-beach/"}
  ]$docford_facts$::jsonb,
  true, null, 'atlas-590-v1', now()
)
on conflict (place_id) do update
   set hook = excluded.hook, why_here = excluded.why_here, know_before = excluded.know_before,
       best_time = excluded.best_time, local_tip = excluded.local_tip, facts = excluded.facts,
       verified = true, issues = null, standard_version = excluded.standard_version, written_at = now()
 where e.verified is not true and e.hook is null and e.why_here is null;

-- 4. Dixie Fish Co., Fort Myers Beach.
insert into public.wf_editorial as e
  (place_id, hook, why_here, know_before, best_time, local_tip, facts, verified, issues, standard_version, written_at)
values (
  'ChIJtRAj3gk824gRS2InArHtwMM',
  'An open air fish house overlooking Matanzas Pass, in a tin roofed building first built in 1937.',
  'The building went up to serve Southwest Florida''s growing commercial fishing industry and has come through many hurricanes. Storm surge from Hurricane Ian reached 18 feet and closed it, along with its sister restaurant next door, Doc Ford''s, and it reopened in February 2023. It is run by HM Restaurant Group, which started in 1997 when Marty Harrity and Mark Marinello bought The Beached Whale on Fort Myers Beach.',
  'The address is 714 Fishermans Wharf, Fort Myers Beach.',
  null,
  'Look for the catch of the day, Yucatan and Florida pink shrimp, grouper, the raw bar and seafood tacos.',
  $dixie_facts$[
    {"claim":"Originally built in 1937 as The Dixie Fish Co., the tin roofed, open air building has survived many hurricanes. It was established to support Southwest Florida's growing commercial fishing industry. Dixie Fish Company is at 714 Fishermans Wharf, Fort Myers Beach, in a waterfront setting overlooking Matanzas Pass.","source":"https://www.fortmyersbeach.org/blog/dixie-fish-ninth-anniversary/"},
    {"claim":"Storm surge during Hurricane Ian reached 18 feet, closing Dixie and its neighboring sister restaurant, Doc Ford's Rum Bar & Grille. The restaurant reopened in February 2023. HM Restaurant Group owns and operates Dixie Fish Company.","source":"https://www.fortmyersbeach.org/blog/dixie-fish-ninth-anniversary/"},
    {"claim":"Dixie is known for catch of the day specialties, Yucatan and Florida pink shrimp, grouper, raw bar and seafood tacos.","source":"https://www.fortmyersbeach.org/blog/dixie-fish-ninth-anniversary/"},
    {"claim":"HM Restaurant Group started in 1997 when Marty Harrity and Mark Marinello purchased The Beached Whale on Ft. Myers Beach.","source":"https://hmrestaurantgroup.com/our-story/"}
  ]$dixie_facts$::jsonb,
  true, null, 'atlas-590-v1', now()
)
on conflict (place_id) do update
   set hook = excluded.hook, why_here = excluded.why_here, know_before = excluded.know_before,
       best_time = excluded.best_time, local_tip = excluded.local_tip, facts = excluded.facts,
       verified = true, issues = null, standard_version = excluded.standard_version, written_at = now()
 where e.verified is not true and e.hook is null and e.why_here is null;

-- 5. Salt Rock Grill, Indian Shores. No hours: they change, and the owner
-- rule keeps hours to the official site only.
insert into public.wf_editorial as e
  (place_id, hook, why_here, know_before, best_time, local_tip, facts, verified, issues, standard_version, written_at)
values (
  'ChIJm_sXnTj5wogRdsFOovTLNSs',
  'An Indian Shores steak and seafood grill with Intracoastal views.',
  'Salt Rock Grill is part of Baystar Restaurant Group. The kitchen is known for hand cut USDA prime and choice grade beef, aged and cooked on its fire pit, along with fresh dayboat caught seafood, a raw bar and a wine cellar.',
  'The address is 19325 Gulf Blvd, Indian Shores. Reservations are taken by phone or online.',
  null,
  'The restaurant invites guests to visit by land or by sea.',
  $saltrock_facts$[
    {"claim":"Salt Rock Grill, at 19325 Gulf Blvd, Indian Shores, FL 33785, is part of Baystar Restaurant Group and is known for hand cut USDA prime and choice grade beef, fresh dayboat caught seafood, a raw bar and a wine cellar.","source":"https://saltrockgrill.com/about/"},
    {"claim":"The official site invites guests to enjoy Intracoastal views and to visit by land or by sea, says the steaks are aged and cooked on the restaurant's fire pit, and takes reservations by phone or online.","source":"https://saltrockgrill.com/"}
  ]$saltrock_facts$::jsonb,
  true, null, 'atlas-590-v1', now()
)
on conflict (place_id) do update
   set hook = excluded.hook, why_here = excluded.why_here, know_before = excluded.know_before,
       best_time = excluded.best_time, local_tip = excluded.local_tip, facts = excluded.facts,
       verified = true, issues = null, standard_version = excluded.standard_version, written_at = now()
 where e.verified is not true and e.hook is null and e.why_here is null;

-- 6. Dry Dock Waterfront Grill, Longboat Key. Keep the verified text; add the
-- history sentence and its fact once.
update public.wf_editorial
   set why_here = why_here || ' Cindy and Eric Hammersand opened it in 1989, and Gecko''s Hospitality Group bought it in 2015, keeping the name, menu and staff.',
       facts = coalesce(facts, '[]'::jsonb) || $drydock_facts$[
         {"claim":"The Dry Dock has been a Longboat mainstay since 1989, when owners Cindy and Eric Hammersand opened it. Gecko's Hospitality Group bought it in 2015 and said the Dry Dock name, menu and staff would remain the same.","source":"https://www.yourobserver.com/news/2015/dec/29/top-story-september-gecko-s-owners-buy-longboat-landmark/"}
       ]$drydock_facts$::jsonb
 where place_id = 'ChIJ38CBz8Vqw4gRg0oFYUGBU_s'
   and verified is true
   and why_here is not null
   and why_here not like '%Hammersand%'
   and coalesce(facts::text, '') not like '%Hammersand%';
