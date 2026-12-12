-- OpenTable links, batch 2: 69 more Florida restaurants (owner 2026-12-11: "once that is done get more").
-- Same three checks as batch 1 (20261211210000), made on 2026-12-11 in the owner's browser with his approval:
-- the restaurant's OpenTable page says it accepts reservations, its coordinates are within 250 metres of the
-- Wayfind place, and the OpenTable id read from the page leads back to the same page.
-- 91 pages were opened for this batch. 69 passed. The other 22 are not here.
-- Additive and idempotent. A row is written only for a place that is still OPERATIONAL in wf_inventory.
-- The booking robot is not widened: lib/bookingAgent/placeAllowlist.js still names one restaurant.
-- Reverse: delete from public.wf_reserve_platform_links where verified_by = 'claude.exe OpenTable page check 2026-12-11 batch 2';

insert into public.wf_reserve_platform_links (place_id, platform, external_id, external_slug, evidence_url, verified_by, active)
select v.place_id, 'opentable', v.external_id, v.external_slug, v.evidence_url, 'claude.exe OpenTable page check 2026-12-11 batch 2', true
from (values
  ('ChIJtVeKwi3f2IgRdB3aGBks1Wc', '1379323', 'gabriellas-modern-italian-delray-beach', 'https://www.opentable.com/restaurant/profile/1379323'),
  ('ChIJ4XgRcoOJ3YgRVoLu0wGrykM', '1321594', 'nami-orlando', 'https://www.opentable.com/restaurant/profile/1321594'),
  ('ChIJ2-X1Ai1754gRd-9BDGZQU48', '1402456', 'june-orlando', 'https://www.opentable.com/restaurant/profile/1402456'),
  ('ChIJZwIA9SHFwogR8jYXbbv_q7g', '1229404', 'lilac-tampa', 'https://www.opentable.com/restaurant/profile/1229404'),
  ('ChIJmxy8WJ3f2IgR_xXfTIs_2Lk', '1179622', 'akira-back-the-ray-hotel-delray-beach', 'https://www.opentable.com/restaurant/profile/1179622'),
  ('ChIJNccS3uW12YgRteOfnGQyHow', '1071157', 'ole-ole-steakhouse-miami-beach', 'https://www.opentable.com/restaurant/profile/1071157'),
  ('ChIJ7zs-Bwu12YgRsANsU6aGqCY', '1204174', 'klaw-miami', 'https://www.opentable.com/restaurant/profile/1204174'),
  ('ChIJCzA1Mgpqw4gR6e_WJwx_jfM', '90535', 'cafe-gabbiano', 'https://www.opentable.com/restaurant/profile/90535'),
  ('ChIJT9z0HsPD3ogRbIfNS_7uxjs', '1085284', 'oak-and-ember-steakhouse-becker-road-psl-port-st-lucie', 'https://www.opentable.com/restaurant/profile/1085284'),
  ('ChIJdzYJqDsC2YgR370i6y2gpg0', '1506658', 'escargot-bistro-oakland-park', 'https://www.opentable.com/restaurant/profile/1506658'),
  ('ChIJAQDAec-32YgRySDTpAaweyk', '1430875', 'chop-steakhouse-and-bar-coconut-grove-miami', 'https://www.opentable.com/restaurant/profile/1430875'),
  ('ChIJAQDkgY1654gRYSk9yx0ipgA', '1081720', 'russells-on-lake-ivanhoe-orlando', 'https://www.opentable.com/restaurant/profile/1081720'),
  ('ChIJfR_kCAE5w4gRKGcb5lwcc9Q', '280588', 'paris-bistrot-lakewood-rch', 'https://www.opentable.com/restaurant/profile/280588'),
  ('ChIJWWdM7FvH2YgRMvhckj65Kkc', '1209100', 'platea-prime-steakhouse-and-ceviche-bar-pinecrest', 'https://www.opentable.com/restaurant/profile/1209100'),
  ('ChIJPTbmmmL92IgRX7z1EK7hAx0', '170932', 'cafe-maxx-reservations-pompano-beach', 'https://www.opentable.com/restaurant/profile/170932'),
  ('ChIJmSuujNu72YgRieZswLNZ1VA', '214756', 'bulla-gastrobar-doral', 'https://www.opentable.com/restaurant/profile/214756'),
  ('ChIJc2PcMM612YgR_kdEdDDuTrQ', '23725', 'rusty-pelican-miami-key-biscayne', 'https://www.opentable.com/restaurant/profile/23725'),
  ('ChIJqSUo67K12YgR3T5kOxPXdF0', '1071238', 'il-pastaiolo-miami-beach', 'https://www.opentable.com/restaurant/profile/1071238'),
  ('ChIJtbpSAuZx54gRwmZZTHX15Hk', '1017505', 'kobe-japanese-steakhouse-altamonte-springs', 'https://www.opentable.com/restaurant/profile/1017505'),
  ('ChIJzXMD72bDwogRUmY0GaY63xI', '732652', 'bulla-gastrobar-tampa', 'https://www.opentable.com/restaurant/profile/732652'),
  ('ChIJwUL1-HrH2YgRjP3qmfHDa_Y', '1070320', 'bulla-gastrobar-the-falls-miami', 'https://www.opentable.com/restaurant/profile/1070320'),
  ('ChIJ1bgx61u12YgRC6hfGKv_0sU', '1207810', 'limoncello-miami-beach-miami-beach', 'https://www.opentable.com/restaurant/profile/1207810'),
  ('ChIJSYtxdm1w54gRH6JHHKcW16c', '268711', 'bulla-gastrobar-winter-park', 'https://www.opentable.com/restaurant/profile/268711'),
  ('ChIJ49bn4Vm32YgRh9MeU2fSIy0', '1304860', 'casa-neos-miami', 'https://www.opentable.com/restaurant/profile/1304860'),
  ('ChIJ8xR18JUn5IgRfwJJByM-quU', '13528', 'columbia-restaurant-st-augustine', 'https://www.opentable.com/restaurant/profile/13528'),
  ('ChIJwbzRcrS12YgRP1frZ_2B7ME', '1235089', 'thats-amore-italian-restaurant-and-pizzeria-miami-beach', 'https://www.opentable.com/restaurant/profile/1235089'),
  ('ChIJKcTI6I-02YgRDfnmFGKRvf0', '463459', 'hosteria-romana-miami-beach', 'https://www.opentable.com/restaurant/profile/463459'),
  ('ChIJp-JjIpTG2YgR6kV-FXPn1xc', '343774', 'sokai-sushi-bar-by-the-falls-miami', 'https://www.opentable.com/restaurant/profile/343774'),
  ('ChIJQYywirG12YgRbC9kEcdoId4', '1314292', 'osteria-positano-miami-beach', 'https://www.opentable.com/restaurant/profile/1314292'),
  ('ChIJMxKoUgu82YgRhQ9WpaAEMcc', '166858', 'sokai-sushi-bar-doral', 'https://www.opentable.com/restaurant/profile/166858'),
  ('ChIJdfkR4PC32YgRgxEP4swq1oY', '1207669', 'sexy-fish-miami-2', 'https://www.opentable.com/restaurant/profile/1207669'),
  ('ChIJldtW5o-02YgRkREE3zXRlVY', '50047', 'mercato-della-pescheria-espanola-way-miami-beach', 'https://www.opentable.com/restaurant/profile/50047'),
  ('ChIJ2_NgzlEA2YgR2BypcR5K5V0', '45388', 'louie-bossis-ristorante-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/45388'),
  ('ChIJqcxoSRO52YgRXRyWrAyzwjY', '304903', 'red-lobster-doral', 'https://www.opentable.com/restaurant/profile/304903'),
  ('ChIJ_dUxZ-APw4gRPqkNKZjuYxg', '277594', 'the-sandbar-anna-maria', 'https://www.opentable.com/restaurant/profile/277594'),
  ('ChIJ1ygzUK4Cw4gRWRzhMDsjHDM', '276181', 'crabby-bills-seafood-st-pete-beach', 'https://www.opentable.com/restaurant/profile/276181'),
  ('ChIJQ-SxSAi92YgRE1QozDBGWQg', '1358467', 'bonsai-sushi-bar-doral', 'https://www.opentable.com/restaurant/profile/1358467'),
  ('ChIJdx9XU5oRw4gRzvWnut6EuJw', '1230982', 'beach-house-waterfront-restaurant-bradenton-beach-2', 'https://www.opentable.com/restaurant/profile/1230982'),
  ('ChIJXzY4yFNBkYgRsH2dgriyu6c', '291202', 'brotulas-seafood-house-and-steamer-destin', 'https://www.opentable.com/restaurant/profile/291202'),
  ('ChIJIw7wHUAA2YgRflVC4FT1rXE', '10825', '15th-street-fisheries-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/10825'),
  ('ChIJY9OSNzV_3YgR7oWof7gHlXg', '16756', 'columbia-restaurant-reservations-celebration', 'https://www.opentable.com/restaurant/profile/16756'),
  ('ChIJRYnDU4Gt2YgRs1HYPleyK0g', '1268677', 'motek-aventura', 'https://www.opentable.com/restaurant/profile/1268677'),
  ('ChIJC5icqux854gRjqzpZPl8hK8', '1174000', 'tartini-pizzeria-and-spaghetteria-orlando', 'https://www.opentable.com/restaurant/profile/1174000'),
  ('ChIJI_xgjdUD2YgR5OnjgSs2oBg', '63922', 'catfish-deweys', 'https://www.opentable.com/restaurant/profile/63922'),
  ('ChIJAW7ztwHn3ogRBR0vjrjGI6k', '296203', 'conchy-joes-seafood-jensen-beach', 'https://www.opentable.com/restaurant/profile/296203'),
  ('ChIJX42RYQ2k2YgR8qb2wqVMbVk', '87043', 'benihana-miramar', 'https://www.opentable.com/restaurant/profile/87043'),
  ('ChIJIRrrFGgA2YgR5q2J3bzE8xs', '1355704', 'southport-raw-bar-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1355704'),
  ('ChIJaTQEjpFqw4gRnHJU2Klfw0o', '16720', 'columbia-restaurant-sarasota', 'https://www.opentable.com/restaurant/profile/16720'),
  ('ChIJt2r1XLmpxIgRFREl2LLvGUY', '1222864', 'farlows-on-the-water-englewood', 'https://www.opentable.com/restaurant/profile/1222864'),
  ('ChIJlbfJX1HPwogRvvfHRiaRQkA', '1273612', 'the-latin-grill-tampa', 'https://www.opentable.com/restaurant/profile/1273612'),
  ('ChIJE2CNl3652YgRGh3Qym5KaWc', '263095', 'miyako-doral-japanese-restaurant-doral', 'https://www.opentable.com/restaurant/profile/263095'),
  ('ChIJlUPix_7vwogRutSwzpLLH0Q', '299737', 'banana-boat-on-the-intracoastal-waterway-boyton-beach', 'https://www.opentable.com/restaurant/profile/299737'),
  ('ChIJgYvk4cTm3ogRPgHRYeIkbqQ', '287869', 'kyle-gs-prime-seafood-jensen-beach', 'https://www.opentable.com/restaurant/profile/287869'),
  ('ChIJ38CBz8Vqw4gRg0oFYUGBU_s', '731215', 'drydock-waterfront-grill-longboat-key', 'https://www.opentable.com/restaurant/profile/731215'),
  ('ChIJ75oUiD6r2YgRgRcdagjXWU4', '257932', 'billys-stone-crab-hollywood', 'https://www.opentable.com/restaurant/profile/257932'),
  ('ChIJBxcPeLwB2YgRBVlc2Uc4gwc', '1063165', 'it-italy-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1063165'),
  ('ChIJ5Td41Gd754gRUqGcJ45Mi0U', '1294492', 'f-and-d-woodfired-italian-kitchen-hourglass-district-orlando', 'https://www.opentable.com/restaurant/profile/1294492'),
  ('ChIJzarwdLLjwogR9NhPMenxrqY', '1017499', 'kobe-japanese-steakhouse-st-petersburg-saint-petersburg', 'https://www.opentable.com/restaurant/profile/1017499'),
  ('ChIJgf9eP_m32YgRHv6mVX9npl0', '1173412', 'doya-miami', 'https://www.opentable.com/restaurant/profile/1173412'),
  ('ChIJfec0JgC12YgRdHB-SU0W7uE', '1113628', 'tasca-paella-miami', 'https://www.opentable.com/restaurant/profile/1113628'),
  ('ChIJCyNpltSOk4gR23PpnsZZKWs', '50017', 'saltwater-grill-panama-city', 'https://www.opentable.com/restaurant/profile/50017'),
  ('ChIJH2Z-RwkD2YgRGD4AiHlnVSI', '348511', 'la-vie-mediterranean-restaurant-pompano-beach', 'https://www.opentable.com/restaurant/profile/348511'),
  ('ChIJzdMPnkCd5ogRWQE0aTz-5ss', '1408447', 'crabbys-beachside-st-augustine', 'https://www.opentable.com/restaurant/profile/1408447'),
  ('ChIJUUtmMkaGk4gRvYkYd_YwqGA', '268774', 'the-grand-marlin-of-panama-city-beach', 'https://www.opentable.com/restaurant/profile/268774'),
  ('ChIJyc3ZEzzX2IgRhUD-6G8bhj8', '1121356', 'elisabettas-ristorante-west-palm-beach', 'https://www.opentable.com/restaurant/profile/1121356'),
  ('ChIJsVaEg4UI2YgRdqGc7h9UUqc', '306535', 'bonefish-grill-plantation-2', 'https://www.opentable.com/restaurant/profile/306535'),
  ('ChIJJY7prYJbw4gR6uuImDA4G-w', '40315', 'crows-nest-restaurant-tavern-and-marina-venice', 'https://www.opentable.com/restaurant/profile/40315'),
  ('ChIJcUs5hh7f2IgRL2pcEw8sF3w', '190687', 'prime-catch-on-the-waterfront', 'https://www.opentable.com/restaurant/profile/190687'),
  ('ChIJyz7ELojEwogRsjrgE32aIyE', '1236556', 'columbia-cafe-at-the-tampa-bay-history-center-tampa', 'https://www.opentable.com/restaurant/profile/1236556')
) as v(place_id, external_id, external_slug, evidence_url)
join public.wf_inventory i on i.place_id = v.place_id and i.status = 'OPERATIONAL'
on conflict (place_id, platform) do nothing;
