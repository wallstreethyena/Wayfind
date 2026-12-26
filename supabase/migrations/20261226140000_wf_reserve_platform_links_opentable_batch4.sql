-- OpenTable links, batch 4: 53 more Florida restaurants (owner 2026-12-26: "finish the reserve-button work").
-- Same three checks as batches 1 to 3, made on 2026-12-26 in the owner's browser with his approval:
-- the restaurant's OpenTable page says it accepts reservations, its coordinates are within 250 metres of the
-- Wayfind place, and the OpenTable id read from the page leads back to the same page.
-- 80 pages were opened for this batch. 55 passed. The other 25 are not here. Every row here was then checked by an
-- independent reviewer against a second, non OpenTable source for name and street address: 53 confirmed. The 2 it
-- could not check (MesaMar Coral Gables, Blind Tiger Aventura) were taken out and are not here.
-- Five flagged matches (Serafina Downtown, La Fuga, Sushi Bichi, Osteria, Ocean Bistro) were also confirmed
-- against a second, non OpenTable listing of the same name and street address before they were kept.
-- Additive and idempotent. A row is written only for a place that is still OPERATIONAL in wf_inventory.
-- The booking robot is not widened: lib/bookingAgent/placeAllowlist.js still names one restaurant.
-- Reverse: delete from public.wf_reserve_platform_links where verified_by = 'claude.exe OpenTable page check 2026-12-26 batch 4';

insert into public.wf_reserve_platform_links (place_id, platform, external_id, external_slug, evidence_url, verified_by, active)
select v.place_id, 'opentable', v.external_id, v.external_slug, v.evidence_url, 'claude.exe OpenTable page check 2026-12-26 batch 4', true
from (values
  ('ChIJB_dnlzgB2YgRexykSbOb_8A', '1421779', 'ocean-prime-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1421779'),
  ('ChIJg3WGNQ-32YgR8XQkbi9uYHk', '1416343', 'belly-fish-miami', 'https://www.opentable.com/restaurant/profile/1416343'),
  ('ChIJKVpFolW32YgRsT9pjMSSwmM', '1155055', 'paperfish-sushi-brickell-miami', 'https://www.opentable.com/restaurant/profile/1155055'),
  ('ChIJBcqujqtx54gR7xJhdVGiV_4', '1257310', 'cafe-boutique-piano-winter-park', 'https://www.opentable.com/restaurant/profile/1257310'),
  ('ChIJA0eGsZ-12YgR0Z4Dm5b1J6I', '1176952', 'abbale-telavivian-kitchen-south-beach-miami-beach', 'https://www.opentable.com/restaurant/profile/1176952'),
  ('ChIJeTeAInn92IgRSeqHyTWs7cU', '166480', 'deep-oceanfront-dining-and-bar-pompano-beach', 'https://www.opentable.com/restaurant/profile/166480'),
  ('ChIJNZedPR212YgREpV5QAGyvXs', '1399582', 'donatella-miami-beach', 'https://www.opentable.com/restaurant/profile/1399582'),
  ('ChIJB8TebuES3YgRZO7YPSoRUf8', '42322', 'arabellas-italian-ristorante', 'https://www.opentable.com/restaurant/profile/42322'),
  ('ChIJbUMPtC-z2YgRgX6iht_IizA', '1230940', 'osteria-miami', 'https://www.opentable.com/restaurant/profile/1230940'),
  ('ChIJ9__V8y1554gRB7hc_ZL_Se4', '1272142', 'sea-san-sushi-bar-orlando', 'https://www.opentable.com/restaurant/profile/1272142'),
  ('ChIJ2cFWYja12YgRozchXaXxUE4', '1271320', 'ocean-bistro-miami-beach', 'https://www.opentable.com/restaurant/profile/1271320'),
  ('ChIJgb4GpO-s2YgRQOkUwNgFNT8', '1270675', 'the-green-pointe-aventura', 'https://www.opentable.com/restaurant/profile/1270675'),
  ('ChIJm32bLrx754gRo9pFzV9hnaY', '1334218', 'sushi-saint-orlando', 'https://www.opentable.com/restaurant/profile/1334218'),
  ('ChIJN68jwR_V2IgRzSyBGInUGgg', '731713', 'pelican-cafe-lake-park', 'https://www.opentable.com/restaurant/profile/731713'),
  ('ChIJ8_xGlpFqw4gRpBDnt0x_mdg', '1410025', 'the-cafe-on-starmands-sarasota', 'https://www.opentable.com/restaurant/profile/1410025'),
  ('ChIJ57WoWcq32YgRfrmeJQv4s9o', '1308154', 'varsol-sushi-bar-miami', 'https://www.opentable.com/restaurant/profile/1308154'),
  ('ChIJtRM_GDiz2YgRksC7c8Ni03A', '1288678', 'sushi-bichi-miami-beach', 'https://www.opentable.com/restaurant/profile/1288678'),
  ('ChIJ17YgWOXywogRKGpFCgvia4U', '116293', 'casa-ludovico-palm-harbor-fl', 'https://www.opentable.com/restaurant/profile/116293'),
  ('ChIJJSKkVQA_w4gRDFJy-ayNw0E', '1418101', 'my-mamma-sarasota', 'https://www.opentable.com/restaurant/profile/1418101'),
  ('ChIJvcpy-UK32YgR__SgV4yF1lI', '1422628', 'serafina-downtown-miami', 'https://www.opentable.com/restaurant/profile/1422628'),
  ('ChIJL4Z9lRC32YgRGIEdKlM-BsE', '1026115', 'doma-miami', 'https://www.opentable.com/restaurant/profile/1026115'),
  ('ChIJexn8tJij6IgRofgsJc6I-ds', '1180615', 'blue-gill-quality-foods-gainesville', 'https://www.opentable.com/restaurant/profile/1180615'),
  ('ChIJTXU5L0mt2YgRtFgaT8vHWUs', '1342630', 'cafe-landwer-hallandale-beach', 'https://www.opentable.com/restaurant/profile/1342630'),
  ('ChIJO-Olwd632YgRoBWRIcD9kVs', '1356988', 'sparrow-italia-miami', 'https://www.opentable.com/restaurant/profile/1356988'),
  ('ChIJNbyD3wZJ5IgRZFq6OgrjF40', '1219891', 'o-ku-jacksonville-beach', 'https://www.opentable.com/restaurant/profile/1219891'),
  ('ChIJ1bbrsui32YgRiY5tu3f32K4', '1465990', 'da-angelino-cucina-italiana-miami', 'https://www.opentable.com/restaurant/profile/1465990'),
  ('ChIJp5uzXggWw4gR7YH1tx5s5E8', '1123393', 'tiramisu-bradenton', 'https://www.opentable.com/restaurant/profile/1123393'),
  ('ChIJE_VnYuEB2YgRjGySIE9zfCU', '1265407', 'la-fuga-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1265407'),
  ('ChIJURhpS5XFwogRBgZp6FRcuTs', '1071517', 'flor-fina-tampa', 'https://www.opentable.com/restaurant/profile/1071517'),
  ('ChIJgwSq-4QE2YgRDA_LKG9dfoQ', '257944', 'pasta-and-margate', 'https://www.opentable.com/restaurant/profile/257944'),
  ('ChIJtQ8H7Xcp2YgRGolBsJ6vmzY', '1206112', 'rock-n-crab-west-palm-beach', 'https://www.opentable.com/restaurant/profile/1206112'),
  ('ChIJq5WRTUzBkIgRwGO12dHft4g', '1286020', 'brother-fox-pensacola', 'https://www.opentable.com/restaurant/profile/1286020'),
  ('ChIJzQgJTwAF2YgRSdOQkQUT5VI', '1385182', 'eddie-and-vinnys-coastal-italian-coral-springs', 'https://www.opentable.com/restaurant/profile/1385182'),
  ('ChIJN3Aki4rhwogRc_FafbuJW_c', '1211641', 'taverna-costale-st-petersburg', 'https://www.opentable.com/restaurant/profile/1211641'),
  ('ChIJrUgMR7K15YgRqMN5OfoeKLQ', '1211713', 'norikase-jacksonville', 'https://www.opentable.com/restaurant/profile/1211713'),
  ('ChIJuUUy4H5Bw4gRGpHX8zKJD9Q', '290026', 'dolce-italia-sarasota', 'https://www.opentable.com/restaurant/profile/290026'),
  ('ChIJMzFO669_54gRXHvFkh6M64Q', '1371724', 'temak-house-orlando-orlando', 'https://www.opentable.com/restaurant/profile/1371724'),
  ('ChIJMSFRlhoXw4gR-DYp_wHI8C8', '1426336', 'sofra-kitchen-bar-and-bistro-bradenton', 'https://www.opentable.com/restaurant/profile/1426336'),
  ('ChIJP8l-HQCB54gRJE7CzcHF5GA', '1394077', 'manzzo-cuisine-windermere', 'https://www.opentable.com/restaurant/profile/1394077'),
  ('ChIJD15Vp54C2YgRAlJWD1Uof28', '1124917', 'la-perla-di-pompano-pompano-beach', 'https://www.opentable.com/restaurant/profile/1124917'),
  ('ChIJq2MBJ8_f2IgRxBAmk1n_WZ0', '1351651', 'coco-sushi-lounge-and-bar-delray-beach', 'https://www.opentable.com/restaurant/profile/1351651'),
  ('ChIJzxxYEwtx54gR786WzDKHP_Q', '1427923', 'grappolo-cucina-italiana-winter-park', 'https://www.opentable.com/restaurant/profile/1427923'),
  ('ChIJu06Hq2-xwogREbzl0kwADyU', '1256521', 'umu-japanese-and-thai-wesley-chapel', 'https://www.opentable.com/restaurant/profile/1256521'),
  ('ChIJkeDVKTgB2YgRyRUQfO4q_fU', '1208692', 'evelyns-four-seasons-fort-lauderdale', 'https://www.opentable.com/restaurant/profile/1208692'),
  ('ChIJn38erTXDwogRb0CWRhZeTmc', '1410919', 'jay-luigi-tampa', 'https://www.opentable.com/restaurant/profile/1410919'),
  ('ChIJcWix2G8b2YgRpbOJmtFvEvM', '1019107', 'sette-mezzo-ristorante-coconut-creek', 'https://www.opentable.com/restaurant/profile/1019107'),
  ('ChIJTZ0R_M612YgRecKS1veOIcc', '1279633', 'pamplemousse-on-the-bay-miami-beach', 'https://www.opentable.com/restaurant/profile/1279633'),
  ('ChIJfXH2EcW32YgREFcrEiMZef0', '1401277', 'baia-blu-miami', 'https://www.opentable.com/restaurant/profile/1401277'),
  ('ChIJOT6aC0Wz2YgRB-BJjwTfn14', '348598', 'lido-restaurant-and-champagne-bar-at-the-surf-club-surfside', 'https://www.opentable.com/restaurant/profile/348598'),
  ('ChIJFSOqYtB654gRhl1Rk8lZVOA', '1374256', 'iron-cow-orlando', 'https://www.opentable.com/restaurant/profile/1374256'),
  ('ChIJfR1qsXIB2YgR812lB-QfGfM', '1468153', 'bondi-sushi-oakland-park', 'https://www.opentable.com/restaurant/profile/1468153'),
  ('ChIJYw36KeO32YgRiNbR7mOGAUE', '1382389', 'rosaluna-miami', 'https://www.opentable.com/restaurant/profile/1382389'),
  ('ChIJ19g5s3BBw4gRqtHWOOekTVA', '1045888', 'pietros-italian-restaurant-sarasota', 'https://www.opentable.com/restaurant/profile/1045888')
) as v(place_id, external_id, external_slug, evidence_url)
join public.wf_inventory i on i.place_id = v.place_id and i.status = 'OPERATIONAL'
on conflict (place_id, platform) do nothing;
