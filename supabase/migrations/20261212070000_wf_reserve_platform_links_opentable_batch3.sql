-- OpenTable links, batch 3: 48 more Florida restaurants (owner 2026-12-12: "more").
-- Same three checks as batches 1 and 2, made on 2026-12-12 in the owner's browser under his standing approval:
-- the restaurant's OpenTable page says it accepts reservations, its coordinates are within 250 metres of the
-- Wayfind place, and the OpenTable id read from the page leads back to the same page.
-- 79 pages were opened for this batch. 48 passed. The other 31 are not here.
-- Additive and idempotent. A row is written only for a place that is still OPERATIONAL in wf_inventory.
-- The booking robot is not widened: lib/bookingAgent/placeAllowlist.js still names one restaurant.
-- Reverse: delete from public.wf_reserve_platform_links where verified_by = 'claude.exe OpenTable page check 2026-12-12 batch 3';

insert into public.wf_reserve_platform_links (place_id, platform, external_id, external_slug, evidence_url, verified_by, active)
select v.place_id, 'opentable', v.external_id, v.external_slug, v.evidence_url, 'claude.exe OpenTable page check 2026-12-12 batch 3', true
from (values
  ('ChIJJ13SCI3EwogRcX2q5Fs_HkU', '1234228', 'harpoon-harrys-crab-house-tampa-2', 'https://www.opentable.com/restaurant/profile/1234228'),
  ('ChIJ-VB9B1PEwogRAR_8Q9lKsqQ', '458221', 'casa-santo-stefano-ybor-city', 'https://www.opentable.com/restaurant/profile/458221'),
  ('ChIJUTH1jc8Tw4gR-umE91wTrtk', '1265380', 'mar-vista-dockside-restaurant-and-pub-longboat-key', 'https://www.opentable.com/restaurant/profile/1265380'),
  ('ChIJi0rn0YJx54gRC9ByTcXBEWs', '106216', 'cafe-murano', 'https://www.opentable.com/restaurant/profile/106216'),
  ('ChIJD9Xl7lT8wogRJxFfsfNLji4', '1241698', 'sculleys-seafood-restaurant-madeira-beach', 'https://www.opentable.com/restaurant/profile/1241698'),
  ('ChIJv6M5H1cA2YgRid-mKKE1_7w', '109408', 'lobster-bar-sea-grille', 'https://www.opentable.com/restaurant/profile/109408'),
  ('ChIJ_yZIUJym2YgR0TXi4D3F8s8', '270109', 'casa-espana-tapas-y-vinos-pembroke-pines', 'https://www.opentable.com/restaurant/profile/270109'),
  ('ChIJl83fqzOB3YgRdvs-AVoBTKU', '276301', 'bonefish-grill-kissimmee', 'https://www.opentable.com/restaurant/profile/276301'),
  ('ChIJWQsQPQK12YgRf5z23EaDs2Y', '1273111', 'kanoli-miami-beach', 'https://www.opentable.com/restaurant/profile/1273111'),
  ('ChIJs4D09yF83YgRmy2WAucp0Nw', '1107976', 'the-wharf-at-sunset-walk-kissimmee-2', 'https://www.opentable.com/restaurant/profile/1107976'),
  ('ChIJ9412hNW32YgRVKwVwwEJsW8', '1352527', 'la-pata-gorda-coral-gables', 'https://www.opentable.com/restaurant/profile/1352527'),
  ('ChIJSd0K6Qtbw4gR3HGprcbDdZY', '1068715', 'captain-eddies-seafood-nokomis', 'https://www.opentable.com/restaurant/profile/1068715'),
  ('ChIJmQV87I232YgRSwYnFMm_PmQ', '1332742', 'motek-brickell-miami', 'https://www.opentable.com/restaurant/profile/1332742'),
  ('ChIJi81WzOul2YgRC-gQ2MzmQpo', '1319365', 'cucina-moderna-miramar', 'https://www.opentable.com/restaurant/profile/1319365'),
  ('ChIJ72M-4FdDkYgRn3BIT3FJYO0', '732940', 'pazzo-italiano-destin', 'https://www.opentable.com/restaurant/profile/732940'),
  ('ChIJDfnW5BQF2YgRYehZAeoRx-c', '216106', 'bonefish-grill-coral-springs', 'https://www.opentable.com/restaurant/profile/216106'),
  ('ChIJFSjnKAW35YgRNr8IliS-va0', '11857', 'chart-house-restaurant-jacksonville', 'https://www.opentable.com/restaurant/profile/11857'),
  ('ChIJj1fp_IK22YgRmWi2_JOAaxk', '49996', 'trulucks-oceans-finest-seafood-and-crab-miami', 'https://www.opentable.com/restaurant/profile/49996'),
  ('ChIJgSSOgDnx3ogRQZ4m2tnMRQM', '1273933', 'casa-pasta-fort-pierce', 'https://www.opentable.com/restaurant/profile/1273933'),
  ('ChIJ6Ys5B_as2YgRihEWr1CZ4po', '1001398', 'serafina-miami-aventura', 'https://www.opentable.com/restaurant/profile/1001398'),
  ('ChIJ7Zot7xJAw4gRTlkd8qgkX-Y', '80479', 'duvals-fresh-local-seafood-sarasota', 'https://www.opentable.com/restaurant/profile/80479'),
  ('ChIJZ0sbcO3AwogR2mOYYtjN7xo', '331120', 'bonefish-grill-carrollwood-tampa', 'https://www.opentable.com/restaurant/profile/331120'),
  ('ChIJw1ja0qF_54gRIuUhCcLF0iY', '46750', 'dragonfly-robata-grill-and-sushi', 'https://www.opentable.com/restaurant/profile/46750'),
  ('ChIJ__8_-dMB2YgRXRYlZksvuEk', '984631', 'takato-restaurant-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/984631'),
  ('ChIJUd_-naTX2IgRvAt7vBeysU0', '1272376', 'la-vie-mediterranean-restaurant-palm-beach-west-palm-beach', 'https://www.opentable.com/restaurant/profile/1272376'),
  ('ChIJOY2mJVID2YgRbK1PzucGWj0', '1124029', 'anthonys-clam-house-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1124029'),
  ('ChIJaXDYCGKz2YgRZcbuI00YQuY', '168598', 'watr-at-the-1-rooftop-miami', 'https://www.opentable.com/restaurant/profile/168598'),
  ('ChIJ6-MUNie92YgRSfOVjOoPlwI', '1020892', 'aprile-doral', 'https://www.opentable.com/restaurant/profile/1020892'),
  ('ChIJk05EA_Ko2YgRfjb7v1E2-8Q', '31696', 'capriccio-ristorante-pembroke-pines', 'https://www.opentable.com/restaurant/profile/31696'),
  ('ChIJg7FbHLJBw4gRopVXpogJqQ4', '331171', 'bonefish-grill-sarasota', 'https://www.opentable.com/restaurant/profile/331171'),
  ('ChIJpYAvZNEB2YgRD2QR1GGbN9k', '1081936', 'eddie-vs-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1081936'),
  ('ChIJzawLFPG02YgRRXt65Y9OOWw', '992365', 'call-me-gaby-miami-beach', 'https://www.opentable.com/restaurant/profile/992365'),
  ('ChIJh3g0Ea7kwogRKS-mh1IIhI4', '274255', 'da-sesto-pinellas-park', 'https://www.opentable.com/restaurant/profile/274255'),
  ('ChIJ92EvdHrtwogRrQJ6U8SXaaw', '4830', 'mystic-fish', 'https://www.opentable.com/restaurant/profile/4830'),
  ('ChIJ6QiaDACn2YgR27VyEWRtltk', '1450333', 'adrian-fish-market-and-restaurant-southwest-ranches', 'https://www.opentable.com/restaurant/profile/1450333'),
  ('ChIJt4oIIPK02YgReTQ4FTkATH0', '343303', 'forte-dei-marmi-miami-beach', 'https://www.opentable.com/restaurant/profile/343303'),
  ('ChIJ931lzp222YgRAr83muJb5so', '64912', 'fratelli-milano-downtown-miami', 'https://www.opentable.com/restaurant/profile/64912'),
  ('ChIJLZiNmga12YgRXIkJRMXyu2c', '1461376', 'casa-amore-miami-beach', 'https://www.opentable.com/restaurant/profile/1461376'),
  ('ChIJc3YAA3NDw4gRCZktbUu7rb8', '1246696', 'deep-lagoon-seafood-and-oyster-house-osprey', 'https://www.opentable.com/restaurant/profile/1246696'),
  ('ChIJxfCzy3LDwogRyzNtZY4Ecw0', '284683', 'soho-sushi-tampa', 'https://www.opentable.com/restaurant/profile/284683'),
  ('ChIJ65_JWdit2YgR_Jckch6ILto', '1309015', 'abbale-telavivian-kitchen-aventura', 'https://www.opentable.com/restaurant/profile/1309015'),
  ('ChIJxVsrZXmx2YgRb6IYwMK7bX4', '1185766', 'pastamarket-miami', 'https://www.opentable.com/restaurant/profile/1185766'),
  ('ChIJk2KzY8UB2YgRCIB9I5A9ZGI', '1277761', 'trulucks-oceans-finest-seafood-and-crab-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1277761'),
  ('ChIJcVLs-Gm52YgRYcO7qbRw2mY', '247846', 'kokai-sushi-and-lounge-doral', 'https://www.opentable.com/restaurant/profile/247846'),
  ('ChIJH_khEQC15YgRc4UOzHmEniU', '1425010', 'dolce-vita-jacksonville', 'https://www.opentable.com/restaurant/profile/1425010'),
  ('ChIJ1WZIXhjFwogR1M-_3DXnG6Y', '1121800', 'rocca-tampa', 'https://www.opentable.com/restaurant/profile/1121800'),
  ('ChIJn4UOoAi62YgRLOwKgliE00A', '1210870', 'pacos-way-miami-springs', 'https://www.opentable.com/restaurant/profile/1210870'),
  ('ChIJ20ByLKCr2YgRZpgj1tODoQw', '1210339', 'villa-romana-italian-and-romanian-restaurant-hollywood', 'https://www.opentable.com/restaurant/profile/1210339')
) as v(place_id, external_id, external_slug, evidence_url)
join public.wf_inventory i on i.place_id = v.place_id and i.status = 'OPERATIONAL'
on conflict (place_id, platform) do nothing;
