-- OpenTable links for 92 Florida restaurants (owner 2026-12-11: "all of the eligible restaurants need the
-- link but only if it works"). Each row gives the Reserve button and the prefilled OpenTable handoff
-- (/api/reserve/go) to one restaurant Wayfind already lists. Nothing here books a table.
--
-- How each row was checked on 2026-12-11, in the owner's own browser with his approval, one page at a time:
--   1. The restaurant's OpenTable page was opened. Its own structured data had to say it accepts reservations.
--   2. The page's coordinates had to be within 250 metres of the Wayfind place (most are within 25).
--   3. The OpenTable restaurant id read from that page had to lead back to the same page
--      (https://www.opentable.com/restaurant/profile/<id>), so the id belongs to that restaurant.
-- 121 pages were opened. 92 passed all three. The other 29 are NOT here: OpenTable listed them without online
-- reservations, the page was a different location, or no id could be confirmed.
--
-- The booking robot is not widened by this file: lib/bookingAgent/placeAllowlist.js still names one restaurant.
-- Additive and idempotent. A row is written only for a place that is still OPERATIONAL in wf_inventory.
-- Reverse: delete from public.wf_reserve_platform_links where verified_by = 'claude.exe OpenTable page check 2026-12-11';
--
-- id, restaurant, town (distance between the OpenTable page and the Wayfind place):
--     210850  STK Steakhouse, Lake Buena Vista (210 m)
--     348703  Paddlefish, Lake Buena Vista (4 m)
--      60256  Texas de Brazil - Tampa, Tampa (0 m)
--    1005418  Terra Gaucha Brazilian Steakhouse - Tampa, Tampa (34 m)
--    1008664  The H Orlando, Doctor Phillips (1 m)
--     101500  Charley's Steak House, Tampa (5 m)
--      17167  Bascom's Chop House, Feather Sound (6 m)
--       7253  Kres Chophouse, Orlando (24 m)
--       4214  The Capital Grille, Tampa (53 m)
--     152452  Del Frisco's Grille, Tampa (0 m)
--      40063  Fleming’s Prime Steakhouse & Wine Bar, Winter Park (20 m)
--       7671  Christner's Prime Steak & Lobster, Fairview Shores (6 m)
--     731179  CW's Gin Joint, Tampa (0 m)
--     110953  Rococo Steak, St. Petersburg (9 m)
--    1379380  Donovan's Meatery, Riverview (0 m)
--    1046767  Hyde Park Prime Steakhouse, Sarasota (11 m)
--      11224  Malio's, Tampa (94 m)
--      83974  Massimo's Eclectic Fine Dining, Palm Harbor (3 m)
--      23698  Rusty Pelican Tampa, Tampa (43 m)
--      28270  Ocean Prime, Tampa (3 m)
--     103732  Eddie V's Prime Seafood, Tampa (14 m)
--     112720  Eddie V's Prime Seafood, Doctor Phillips (5 m)
--    1411465  Motek Boca Raton, Boca Raton (62 m)
--      25453  Ocean Prime, Doctor Phillips (4 m)
--      30580  City Oyster & Sushi Bar, Delray Beach (17 m)
--      91180  Donatello Italian Restaurant, Tampa (5 m)
--    1380607  Oza Izakaya, Williamsburg (0 m)
--      96994  Enzo's on the Lake, Longwood (2 m)
--    1368214  Taverna Toscana, Bradenton (0 m)
--     102427  Jack Dusty, Sarasota (18 m)
--     270733  Il Ritorno, St. Petersburg (20 m)
--      63343  Christinis Ristorante Italiano, Doctor Phillips (53 m)
--    1342672  Ro Hyde Park Sushi Bar & Asian Restaurant, Tampa (0 m)
--    1345507  Valentino Ristorante Italiano, Clearwater (0 m)
--    1383466  Ocean Prime Sarasota, Sarasota (71 m)
--    1208074  AVA MediterrAegean Winter Park, Winter Park (0 m)
--     102097  Oxford Exchange, Tampa (1 m)
--    1356022  Voodoo Bayou, Doctor Phillips (0 m)
--    1372396  Adega Gaucha Brazilian Steakhouse, Four Corners (4 m)
--     191059  The Sacred Pepper, Lake Magdalene (4 m)
--    1334845  Pink Steak, West Palm Beach (62 m)
--    1343920  KaLa Rooftop Restaurant, Orlando (32 m)
--      10018  Oystercatchers, Tampa (4 m)
--     161131  The Osprey, Orlando (18 m)
--      73138  Chef's Table at the Edgewater, Winter Garden (10 m)
--     166795  Melting Pot, Sarasota (0 m)
--    1211605  Union New American, Tampa (85 m)
--    1051066  KORE STEAKHOUSE, Lakewood Ranch (0 m)
--     114775  Elevage SoHo Kitchen & Bar, Tampa (46 m)
--    1062793  Counter Culture, Tampa (22 m)
--    1143820  The Chateau Anna Maria, Holmes Beach (0 m)
--    1040512  Sage Restaurant, Sarasota (4 m)
--    1062457  Henry's Palm Beach, Palm Beach (33 m)
--    1381249  Bourbon Steak by Michael Mina, Delray Beach (42 m)
--    1068991  La Goulue Palm Beach, Palm Beach (1 m)
--     988714  Galley, West Palm Beach (37 m)
--    1374391  The Chapman, Winter Park (17 m)
--    1442923  El Toro Loco Steakhouse Kendall, Kendall (1 m)
--      37969  STK Steakhouse, Miami Beach (0 m)
--     280522  Bern's Steak House, Tampa (33 m)
--    1384252  Claudie, Miami (1 m)
--    1260262  Tanuki River Landing, Miami (88 m)
--     462244  Florida Keys Steak and Lobster House, Marathon (2 m)
--    1272637  Chima Steakhouse Orlando, Doctor Phillips (8 m)
--     758899  Connors Steak & Seafood, Sarasota (1 m)
--    1333285  STK Aventura, Aventura (120 m)
--     115207  Stonewood Grill & Tavern, Brandon (12 m)
--    1264252  La Cabrera Sunny Isles, Sunny Isles Beach (3 m)
--    1362229  Manero's Restaurant, Palm City (2 m)
--     448072  C'est La Vie - Pastries Breakfast & Dinner, Sarasota (7 m)
--    1401106  Connors Steak & Seafood, Tallahassee (116 m)
--     928513  Stubborn Seed - Miami Beach, Miami Beach (1 m)
--     791866  107 Steak & Bar, Doral (15 m)
--     111301  The Back Room Steakhouse, Apopka (6 m)
--    1242832  Oak & Ember Steakhouse, Stuart (4 m)
--    1019149  The District: Seville Steak & Seafood, Pensacola (2 m)
--    1083322  B & B Chophouse and Market, Lakewood Ranch (1 m)
--     991921  Rue Saint Marc, Jacksonville (4 m)
--    1147264  Bacchus Wine Bistro, St. Petersburg (3 m)
--     262198  The Blu Halo, Bradfordville (0 m)
--     186127  JWB Prime Steak and Seafood, Hollywood (122 m)
--     340399  CuiZine Restaurant & Lounge, Satellite Beach (9 m)
--    1064419  CLASS Soiree Steakhouse, Hollywood (0 m)
--      38179  Diplomat Prime, Hollywood (118 m)
--    1347829  La Nouvelle Bistro, St. Augustine (0 m)
--    1049038  The Fort Steakhouse, Fort Pierce (21 m)
--    1188679  The Chef's Table, Stuart (1 m)
--    1367935  Birkin's Steakhouse and Sushi Bar, Lutz (0 m)
--    1142599  Petar's Restaurant, Bonita Springs (170 m)
--    1397353  Malio's Beach House, St. Pete Beach (0 m)
--    1052761  Soya Sushi Bar, Doral (16 m)
--     193042  Tapelia, Miami Beach (112 m)

insert into public.wf_reserve_platform_links (place_id, platform, external_id, external_slug, evidence_url, verified_by, active)
select v.place_id, 'opentable', v.external_id, v.external_slug, v.evidence_url, 'claude.exe OpenTable page check 2026-12-11', true
from (values
  ('ChIJubxw-4Z_3YgRY7aYzNkTBPQ', '210850', 'stk-orlando-buena-vista', 'https://www.opentable.com/restaurant/profile/210850'),
  ('ChIJS-btWIZ_3YgRSyLaJFddtc0', '348703', 'paddlefish-lake-buena-vista', 'https://www.opentable.com/restaurant/profile/348703'),
  ('ChIJHdigC67DwogRkWjPRn8SUbQ', '60256', 'texas-de-brazil-tampa', 'https://www.opentable.com/restaurant/profile/60256'),
  ('ChIJ5XkDzRfDwogRnH0PSg_mFGk', '1005418', 'terra-gaucha-brazilian-steakhouse-tampa', 'https://www.opentable.com/restaurant/profile/1005418'),
  ('ChIJpeAVmT5_54gRfas_RU20aew', '1008664', 'the-h-orlando', 'https://www.opentable.com/restaurant/profile/1008664'),
  ('ChIJHUT6O_7CwogR5cYxe7yk5nM', '101500', 'charleys-steak-house-tampa-fl-tampa', 'https://www.opentable.com/restaurant/profile/101500'),
  ('ChIJ1wNIe6LlwogRDwbsEut7BgE', '17167', 'bascoms-chop-house-clearwater', 'https://www.opentable.com/restaurant/profile/17167'),
  ('ChIJx2A1E_5654gRvZAfgim8ETQ', '7253', 'kres-chophouse', 'https://www.opentable.com/restaurant/profile/7253'),
  ('ChIJraVcblPCwogRvPokFdglazA', '4214', 'the-capital-grille-tampa', 'https://www.opentable.com/restaurant/profile/4214'),
  ('ChIJQVpJ3q3DwogRbygyAbS6qWw', '152452', 'del-friscos-grille-tampa', 'https://www.opentable.com/restaurant/profile/152452'),
  ('ChIJn9faRWpw54gRmeXyO6mDwdU', '40063', 'flemings-steakhouse-winter-park', 'https://www.opentable.com/restaurant/profile/40063'),
  ('ChIJiUsFyoxw54gRZkdiXjdedfk', '7671', null, 'https://www.opentable.com/restaurant/profile/7671'),
  ('ChIJGQcm04vEwogR4ha20CDisDI', '731179', 'cws-gin-joint-tampa', 'https://www.opentable.com/restaurant/profile/731179'),
  ('ChIJa2X0A4ThwogRuaRMuXtTmxE', '110953', 'rococo-steak', 'https://www.opentable.com/restaurant/profile/110953'),
  ('ChIJN2WMIFrRwogRR7-0AoQth68', '1379380', null, 'https://www.opentable.com/restaurant/profile/1379380'),
  ('ChIJddWj1RJAw4gROFkKF0oPDd0', '1046767', 'hyde-park-prime-steakhouse-sarasota', 'https://www.opentable.com/restaurant/profile/1046767'),
  ('ChIJfUWpN4nEwogRN7P8m628hvQ', '11224', 'malios-prime', 'https://www.opentable.com/restaurant/profile/11224'),
  ('ChIJ23RayIDywogRoY2Svx0h5X8', '83974', 'massimos-eclectic-fine-dining', 'https://www.opentable.com/restaurant/profile/83974'),
  ('ChIJLR0ZStLpwogRN1yup67MZhU', '23698', 'rusty-pelican-tampa', 'https://www.opentable.com/restaurant/profile/23698'),
  ('ChIJIUpfJ1TCwogRDsxgDUkhIJg', '28270', 'ocean-prime-tampa', 'https://www.opentable.com/restaurant/profile/28270'),
  ('ChIJo-LUT6vDwogRUFEzrVQ_Ce8', '103732', 'eddie-vs-tampa', 'https://www.opentable.com/restaurant/profile/103732'),
  ('ChIJYRpZMKZ_54gRZmT7gL3nRuw', '112720', 'eddie-vs-orlando', 'https://www.opentable.com/restaurant/profile/112720'),
  ('ChIJg-qbknYe2YgRS0bIcr0vtOo', '1411465', 'motek-boca-raton', 'https://www.opentable.com/restaurant/profile/1411465'),
  ('ChIJO8u9Wqh_54gRb5iYbs8mFZY', '25453', 'ocean-prime-orlando-2', 'https://www.opentable.com/restaurant/profile/25453'),
  ('ChIJYY0OrNzf2IgRju0bWxyKlyg', '30580', 'city-oyster-and-sushi-bar-delray-beach', 'https://www.opentable.com/restaurant/profile/30580'),
  ('ChIJv2xtEA_DwogR0hcF-qtDwgo', '91180', 'donatello', 'https://www.opentable.com/restaurant/profile/91180'),
  ('ChIJC9BVxzZ_54gRDv2euCVKb98', '1380607', 'oza-izakaya-orlando', 'https://www.opentable.com/restaurant/profile/1380607'),
  ('ChIJMRC-I-5t54gRd6zOnNxNnes', '96994', 'enzos-on-the-lake', 'https://www.opentable.com/restaurant/profile/96994'),
  ('ChIJy29rEhkXw4gR3YJJ9Ru6PoU', '1368214', 'taverna-toscana-bradenton', 'https://www.opentable.com/restaurant/profile/1368214'),
  ('ChIJIQ2iRxBAw4gRjUzOb2f_KIE', '102427', 'jack-dusty-coastal-cuisine-and-crafted-cocktails', 'https://www.opentable.com/restaurant/profile/102427'),
  ('ChIJ3SpvbYPhwogRS17En4FSzVI', '270733', 'il-ritorno-st-petersburg', 'https://www.opentable.com/restaurant/profile/270733'),
  ('ChIJMRU3pHV_54gRi_hTsQKShnw', '63343', 'christinis-ristorante-italiano', 'https://www.opentable.com/restaurant/profile/63343'),
  ('ChIJe_sgCQTFwogRzB1ctERShiI', '1342672', 'ro-tampa', 'https://www.opentable.com/restaurant/profile/1342672'),
  ('ChIJ6foyiwXvwogRfTi_Dx7hVvY', '1345507', 'valentino-ristorante-italiano-clearwater', 'https://www.opentable.com/restaurant/profile/1345507'),
  ('ChIJh5vOBgBBw4gRsaWEpqziL28', '1383466', 'ocean-prime-sarasota', 'https://www.opentable.com/restaurant/profile/1383466'),
  ('ChIJLWQ9xoZx54gRgT08_-0eAM4', '1208074', 'ava-winter-park', 'https://www.opentable.com/restaurant/profile/1208074'),
  ('ChIJ11hsiYXEwogRjDBv39F04J8', '102097', 'oxford-exchange', 'https://www.opentable.com/restaurant/profile/102097'),
  ('ChIJiQPiybx_54gR7V_OGoKAFzM', '1356022', 'voodoo-bayou-orlando', 'https://www.opentable.com/restaurant/profile/1356022'),
  ('ChIJ_dqDIg9_3YgRC-idqf83GuM', '1372396', 'adega-gaucha-kissimmee', 'https://www.opentable.com/restaurant/profile/1372396'),
  ('ChIJxcgfe57AwogRg4iOUS-7-WY', '191059', 'sacred-pepper', 'https://www.opentable.com/restaurant/profile/191059'),
  ('ChIJgWgBc07X2IgRI6V4j9kTmLw', '1334845', 'pink-steak-west-palm-beach', 'https://www.opentable.com/restaurant/profile/1334845'),
  ('ChIJ0x4GWJx_54gRy1vLvzn_1cA', '1343920', 'kala-rooftop-restaurant-and-bar-orlando', 'https://www.opentable.com/restaurant/profile/1343920'),
  ('ChIJTwpX22TCwogRaTUt4Qe9TJU', '10018', 'oystercatchers', 'https://www.opentable.com/restaurant/profile/10018'),
  ('ChIJs8vQDkVl54gRIO2kkuGovCM', '161131', 'the-osprey-orlando', 'https://www.opentable.com/restaurant/profile/161131'),
  ('ChIJybdWzm2D54gRqrCT-iqpvx8', '73138', 'chefs-table-at-the-edgewater-winter-garden', 'https://www.opentable.com/restaurant/profile/73138'),
  ('ChIJKavKrm9Aw4gRIxS_0GRFYX4', '166795', 'melting-pot-sarasota', 'https://www.opentable.com/restaurant/profile/166795'),
  ('ChIJx-0j9jXDwogRvosVYChAHOI', '1211605', 'union-new-american-tampa', 'https://www.opentable.com/restaurant/profile/1211605'),
  ('ChIJA3JqK-Y5w4gRCkqbHYKOgxc', '1051066', 'kore-steakhouse-bradenton', 'https://www.opentable.com/restaurant/profile/1051066'),
  ('ChIJE50sgWfDwogROsOdDVlh4EE', '114775', 'elevage-soho-kitchen-and-bar-tampa', 'https://www.opentable.com/restaurant/profile/114775'),
  ('ChIJBz07X8fDwogRarosT1UjffU', '1062793', 'counter-culture-tampa', 'https://www.opentable.com/restaurant/profile/1062793'),
  ('ChIJwUIZQ0sRw4gR6KtdM11B8iM', '1143820', 'the-chateau-anna-maria-holmes-beach', 'https://www.opentable.com/restaurant/profile/1143820'),
  ('ChIJtcnZQU9Bw4gROmYnVLnl0hE', '1040512', 'sage-srq-sarasota', 'https://www.opentable.com/restaurant/profile/1040512'),
  ('ChIJHYPAqYjX2IgRhi08v8_-xuA', '1062457', 'henrys-palm-beach', 'https://www.opentable.com/restaurant/profile/1062457'),
  ('ChIJM8yp59vf2IgRb7fuySjkmE0', '1381249', null, 'https://www.opentable.com/restaurant/profile/1381249'),
  ('ChIJgT780c7X2IgR-QnWtks8ARw', '1068991', 'la-goulue-palm-beach', 'https://www.opentable.com/restaurant/profile/1068991'),
  ('ChIJL5xzP17W2IgRb-VjW0sME84', '988714', 'galley-hilton-west-palm-beach', 'https://www.opentable.com/restaurant/profile/988714'),
  ('ChIJZwpmWwVw54gRK5HD5FqlBfU', '1374391', 'the-chapman-orlando', 'https://www.opentable.com/restaurant/profile/1374391'),
  ('ChIJwZ_OzCTH2YgRhu2ty6WPdtU', '1442923', null, 'https://www.opentable.com/restaurant/profile/1442923'),
  ('ChIJaXDYCGKz2YgRqb5MFh9gVf0', '37969', null, 'https://www.opentable.com/restaurant/profile/37969'),
  ('ChIJKQXHdmfDwogRJFCLuT7eJ6I', '280522', null, 'https://www.opentable.com/restaurant/profile/280522'),
  ('ChIJZ3JrxAO32YgRbPAUfW6-19Q', '1384252', null, 'https://www.opentable.com/restaurant/profile/1384252'),
  ('ChIJeU7uMTW32YgRjmffReuy-rc', '1260262', null, 'https://www.opentable.com/restaurant/profile/1260262'),
  ('ChIJDTUi27je0IgR2CcOLyLY49o', '462244', null, 'https://www.opentable.com/restaurant/profile/462244'),
  ('ChIJA8o-I8l_54gRgGmW43pQrQk', '1272637', 'chima-steakhouse-orlando', 'https://www.opentable.com/restaurant/profile/1272637'),
  ('ChIJb7aEobJBw4gRpSE1cA2kF48', '758899', 'connors-steak-and-seafood-sarasota', 'https://www.opentable.com/restaurant/profile/758899'),
  ('ChIJB172iFis2YgR5WP_fzAg9Kg', '1333285', 'stk-aventura-miami', 'https://www.opentable.com/restaurant/profile/1333285'),
  ('ChIJtUc0bHbSwogRoeerpTwP7zs', '115207', null, 'https://www.opentable.com/restaurant/profile/115207'),
  ('ChIJ__-vNx-t2YgRneTv-60dVDw', '1264252', 'la-cabrera-sunny-isles-beach', 'https://www.opentable.com/restaurant/profile/1264252'),
  ('ChIJ5_s9sd7C3ogRqiSUNxayNAM', '1362229', 'maneros-restaurant-palm-city', 'https://www.opentable.com/restaurant/profile/1362229'),
  ('ChIJFZN0Om1Aw4gRmlx_ASRyaKQ', '448072', 'cest-la-vie-sarasota', 'https://www.opentable.com/restaurant/profile/448072'),
  ('ChIJi_G7BE9Z7IgRBZiOWqAKueU', '1401106', 'connors-steak-and-seafood-tallahassee', 'https://www.opentable.com/restaurant/profile/1401106'),
  ('ChIJkwRTevG02YgRQqy7_cHUWGQ', '928513', 'stubborn-seed-miami-beach', 'https://www.opentable.com/restaurant/profile/928513'),
  ('ChIJD_Nph62-2YgRiKRIAlxJufw', '791866', '107-steak-and-bar-doral', 'https://www.opentable.com/restaurant/profile/791866'),
  ('ChIJuc8V5vN154gRFLdGE4Vyjpg', '111301', 'the-back-room-steakhouse', 'https://www.opentable.com/restaurant/profile/111301'),
  ('ChIJwaF_zGbd3ogRacDb3BpGhq0', '1242832', 'oak-and-ember-steakhouse-downtown-stuart', 'https://www.opentable.com/restaurant/profile/1242832'),
  ('ChIJCQCwhK3AkIgR4S5pfOfypGo', '1019149', 'the-district-seville-steak-and-seafood-pensacola', 'https://www.opentable.com/restaurant/profile/1019149'),
  ('ChIJhe91ki45w4gRmI_MAV_UXTY', '1083322', 'b-and-b-chophouse-and-market-lakewood-ranch', 'https://www.opentable.com/restaurant/profile/1083322'),
  ('ChIJg6DM2au35YgRw6G-lw3oAIE', '991921', 'rue-saint-marc-jacksonville', 'https://www.opentable.com/restaurant/profile/991921'),
  ('ChIJV4bAoBLhwogRMUpJVFBsZDQ', '1147264', 'bacchus-wine-bistro-saint-petersburg', 'https://www.opentable.com/restaurant/profile/1147264'),
  ('ChIJI2LOA8hZ7IgRTwxOMtmkpM8', '262198', 'the-blu-halo-tallahassee', 'https://www.opentable.com/restaurant/profile/262198'),
  ('ChIJ9XOmkjyr2YgRzF6NfYz5weg', '186127', 'jwb-prime-steak-and-seafood-hollywood', 'https://www.opentable.com/restaurant/profile/186127'),
  ('ChIJvS_07oAQ3ogRINfA525nIRo', '340399', 'cuizine-restaurant-and-lounge-satellite-beach', 'https://www.opentable.com/restaurant/profile/340399'),
  ('ChIJxQYeUFav2YgRR-DGy3HkZhs', '1064419', 'class-soiree-steakhouse-hollywood', 'https://www.opentable.com/restaurant/profile/1064419'),
  ('ChIJhSxIfl6r2YgRv6Nae1PCc1Q', '38179', 'diplomat-prime-diplomat-resort-and-spa-hollywood', 'https://www.opentable.com/restaurant/profile/38179'),
  ('ChIJQwvjvj0n5IgRn69s4jZyggs', '1347829', 'la-nouvelle-st-augustine', 'https://www.opentable.com/restaurant/profile/1347829'),
  ('ChIJ5RbTWhvx3ogRi_ndmMUWFkQ', '1049038', 'the-fort-steakhouse-fort-pierce', 'https://www.opentable.com/restaurant/profile/1049038'),
  ('ChIJXRvRXYXd3ogRR6O0E2N4cxU', '1188679', 'the-chefs-table-stuart', 'https://www.opentable.com/restaurant/profile/1188679'),
  ('ChIJhRUc5Xa5wogRCjQVWOcQWJw', '1367935', 'birkins-steakhouse-and-sushi-bar-lutz', 'https://www.opentable.com/restaurant/profile/1367935'),
  ('ChIJDY9hh6YZ24gRY9maOt4hZfw', '1142599', 'petars-restaurant-bonita-springs', 'https://www.opentable.com/restaurant/profile/1142599'),
  ('ChIJG9pewEsDw4gRP4hMp-_3znw', '1397353', 'malios-beach-house-st-pete-beach', 'https://www.opentable.com/restaurant/profile/1397353'),
  ('ChIJ-56jVaG-2YgR5wVfAq8MMfM', '1052761', 'soya-sushi-bar-doral', 'https://www.opentable.com/restaurant/profile/1052761'),
  ('ChIJG32tA4W02YgRNAA3EGJTGro', '193042', 'tapelia', 'https://www.opentable.com/restaurant/profile/193042')
) as v(place_id, external_id, external_slug, evidence_url)
join public.wf_inventory i on i.place_id = v.place_id and i.status = 'OPERATIONAL'
on conflict (place_id, platform) do nothing;
