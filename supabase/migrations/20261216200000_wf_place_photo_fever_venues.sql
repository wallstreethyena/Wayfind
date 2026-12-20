-- Fever event venues: licensed Wikimedia Commons photos (2026-12-16).
--
-- Why: 297 Fever events (wf_events.event_id 'fever-%') use the venue photo
-- route for their hero. 11 of their venues had no owned, licensed or stored
-- photo, and the Google allowance is at its monthly cap, so those event pages
-- showed the "Photo not available" tile. This adds one Commons photo per venue
-- to the free lane (wf_place_photo, read by lib/freePhoto.js), the same pattern
-- as supabase/photo-batches/2026-11-28-gainesville. Each file page was read on
-- 2026-12-16: author and license come from it, and each photo was checked by
-- eye to show that venue. The vault cron (/api/cron/place-photos re-vault
-- pass) copies the bytes into the place-photos bucket server-side; until then
-- lib/freePhoto.js serves the file's 1280px Commons rendition with its credit.
--
-- wf_place_photo.place_id references wf_inventory, and none of these venues
-- had an inventory row. Each gets a minimal row that is excluded = true and
-- status = 'EXCLUDED' (the existing convention, e.g. the 2026-12-14
-- not_public rows), so it stays out of every ranked list, search, map and
-- pool (lib/inventoryServe.js skips excluded rows; rankInventory, ownedPool,
-- searchCards and the SQL pickers filter excluded or OPERATIONAL), the photo
-- repair trigger does not queue it (it needs OPERATIONAL and not excluded),
-- and it gets no place page or sitemap entry (place pages are allowlisted by
-- wf_place_ids, Atlas cards and guide picks, none of which this touches).
-- No rating or review signals are written. A venue that already has an
-- inventory row keeps it untouched (on conflict do nothing).
--
-- Idempotent: inventory insert is on conflict do nothing; a photo row only
-- fills a place with no ACTIVE photo and never overwrites an active one.
-- Rollback:
--   delete from public.wf_place_photo where place_id in (<ids below>) and source = 'wikimedia'
--     and source_ref like 'File:%' and verified_at >= '2026-12-16';
--   delete from public.wf_inventory where place_id in (<ids below>)
--     and source = 'event_venue_photo_anchor' and excluded;

begin;

do $$
begin
  if to_regclass('public.wf_inventory') is null or to_regclass('public.wf_place_photo') is null then
    raise exception 'wf_inventory or wf_place_photo missing; nothing applied';
  end if;
end $$;

insert into public.wf_inventory (place_id, name, lat, lng, category, metro, locality, county, status, excluded, exclusion_reason, source) values
  ('ChIJi_UcHFix5YgRfiF26ObbTGI', 'Hicks Auditorium at the Jacksonville Main Library', 30.329255, -81.658573, 'attractions', 'florida', 'Jacksonville', 'Duval', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJf8zlOwC32YgRNcD1_DRWNZA', 'Scottish Rite Temple', 25.777019, -80.20261, 'attractions', 'miami-dade', 'Miami', 'Miami-Dade', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJrzhbGIrW2IgRmrQ8yEZMHSM', 'First Presbyterian Church of West Palm Beach', 26.711149, -80.052161, 'attractions', 'palm-beach', 'West Palm Beach', 'Palm Beach', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJTfruNo2j6IgRVxCVkN7eI0k', 'The Hippodrome Theatre', 29.649439, -82.323914, 'attractions', 'florida', 'Gainesville', 'Alachua', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJx3Gdz4Zf7IgRcWlV1gBTHV4', 'First Presbyterian Church of Tallahassee', 30.442541, -84.282428, 'attractions', 'florida', 'Tallahassee', 'Leon', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJd2F64OJB24gRfaQuv09CZe8', 'Florida Repertory Theatre', 26.645134, -81.869542, 'attractions', 'florida', 'Fort Myers', 'Lee', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJp2FFQq_AkIgRTFscLQnbOik', 'First United Methodist Church of Pensacola', 30.417099, -87.215588, 'attractions', 'florida', 'Pensacola', 'Escambia', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJyWRRw5m32YgRD6LnZW78pWc', 'Hotel Colonnade Coral Gables', 25.750384, -80.258253, 'attractions', 'miami-dade', 'Coral Gables', 'Miami-Dade', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJ-SI6xYLhwogRCBRQyeQvWNc', 'Cathedral Church of Saint Peter', 27.773314, -82.638893, 'attractions', 'st-pete', 'St. Petersburg', 'Pinellas', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJW3sC3EW12YgRsIVzP2AE5Hs', 'Delano Miami Beach', 25.792143, -80.129254, 'attractions', 'miami-dade', 'Miami Beach', 'Miami-Dade', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor'),
  ('ChIJy9NcaB202YgRaBG49TJUJkg', 'Trinity Episcopal Cathedral', 25.790342, -80.186645, 'attractions', 'miami-dade', 'Miami', 'Miami-Dade', 'EXCLUDED', true, 'event_venue_only: Fever event venue kept for its licensed photo; never a ranked place (2026-12-16)', 'event_venue_photo_anchor')
on conflict (place_id) do nothing;

insert into public.wf_place_photo (place_id, source, image_url, width, height, license, attribution_text, attribution_url, source_ref, match_confidence, status, verified_at, created_at) values
  ('ChIJi_UcHFix5YgRfiF26ObbTGI', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/9/94/Jacksonville_Public_Library_Main_entrance.JPG', 5152, 3864, 'cc-by-sa-4.0', 'Michael Rivera, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Jacksonville_Public_Library_Main_entrance.JPG', 'File:Jacksonville_Public_Library_Main_entrance.JPG', 1, 'active', now(), now()),
  ('ChIJf8zlOwC32YgRNcD1_DRWNZA', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/2/28/Miami_-_Lummus_Park_Historic_District_-_Scottish_Rite_Temple_-_Daniel_Di_Palma_Photography.jpg', 5152, 3864, 'cc-by-sa-4.0', 'Daniel Di Palma, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Miami_-_Lummus_Park_Historic_District_-_Scottish_Rite_Temple_-_Daniel_Di_Palma_Photography.jpg', 'File:Miami_-_Lummus_Park_Historic_District_-_Scottish_Rite_Temple_-_Daniel_Di_Palma_Photography.jpg', 1, 'active', now(), now()),
  ('ChIJrzhbGIrW2IgRmrQ8yEZMHSM', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/5/5e/First_Presbyterian_-_West_Palm_Beach_01.jpg', 2700, 1944, 'cc-by-sa-4.0', 'Farragutful, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:First_Presbyterian_-_West_Palm_Beach_01.jpg', 'File:First_Presbyterian_-_West_Palm_Beach_01.jpg', 1, 'active', now(), now()),
  ('ChIJTfruNo2j6IgRVxCVkN7eI0k', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/6/60/Hippodrome_Theatre%2C_Gainesville_FL.JPG', 4608, 3456, 'cc-by-sa-4.0', 'Michael Rivera, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Hippodrome_Theatre%2C_Gainesville_FL.JPG', 'File:Hippodrome_Theatre,_Gainesville_FL.JPG', 1, 'active', now(), now()),
  ('ChIJx3Gdz4Zf7IgRcWlV1gBTHV4', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/3/3a/First_Presbyterian_Church%2C_Tallahassee%2C_Florida.jpg', 3264, 2448, 'cc-by-sa-4.0', 'The Bushranger, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:First_Presbyterian_Church%2C_Tallahassee%2C_Florida.jpg', 'File:First_Presbyterian_Church,_Tallahassee,_Florida.jpg', 1, 'active', now(), now()),
  ('ChIJd2F64OJB24gRfaQuv09CZe8', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/f/f8/Fort_Myers_FL_Downtown_HD_Arcade_thtr01.jpg', 3264, 2448, 'cc-by-sa-3.0', 'Ebyabe, CC BY-SA 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Fort_Myers_FL_Downtown_HD_Arcade_thtr01.jpg', 'File:Fort_Myers_FL_Downtown_HD_Arcade_thtr01.jpg', 1, 'active', now(), now()),
  ('ChIJp2FFQq_AkIgRTFscLQnbOik', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/5/59/First_United_Methodist_Church%2C_Pensacola%2C_Florida.jpg', 900, 1200, 'cc-by-sa-2.5', 'JOE the PENSAPEDIA ADMINISTRATOR, CC BY-SA 2.5, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:First_United_Methodist_Church%2C_Pensacola%2C_Florida.jpg', 'File:First_United_Methodist_Church,_Pensacola,_Florida.jpg', 1, 'active', now(), now()),
  ('ChIJyWRRw5m32YgRD6LnZW78pWc', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/d/dc/Colonnade_Hotel_Coral_Gables_-_General_exterior_view_2021.jpg', 4032, 3024, 'cc-by-2.0', 'Phillip Pessar, CC BY 2.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Colonnade_Hotel_Coral_Gables_-_General_exterior_view_2021.jpg', 'File:Colonnade_Hotel_Coral_Gables_-_General_exterior_view_2021.jpg', 1, 'active', now(), now()),
  ('ChIJ-SI6xYLhwogRCBRQyeQvWNc', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/9/93/St._Pete_Episc_Cathedral01.jpg', 3264, 2448, 'cc-by-sa-3.0', 'Ebyabe, CC BY-SA 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:St._Pete_Episc_Cathedral01.jpg', 'File:St._Pete_Episc_Cathedral01.jpg', 1, 'active', now(), now()),
  ('ChIJW3sC3EW12YgRsIVzP2AE5Hs', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/c/cd/The_Delano_Hotel%2C_Miami%2C_South_Beach%2C_April_2019.jpg', 1822, 1384, 'cc-by-sa-4.0', 'Eurovisa, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:The_Delano_Hotel%2C_Miami%2C_South_Beach%2C_April_2019.jpg', 'File:The_Delano_Hotel,_Miami,_South_Beach,_April_2019.jpg', 1, 'active', now(), now()),
  ('ChIJy9NcaB202YgRaBG49TJUJkg', 'wikimedia', 'https://upload.wikimedia.org/wikipedia/commons/7/77/Miami_FL_Trinity_Episc_Cathedral01.jpg', 2881, 1652, 'cc-by-sa-3.0', 'Ebyabe, CC BY-SA 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Miami_FL_Trinity_Episc_Cathedral01.jpg', 'File:Miami_FL_Trinity_Episc_Cathedral01.jpg', 1, 'active', now(), now())
on conflict (place_id) do update set source = excluded.source, image_url = excluded.image_url, width = excluded.width, height = excluded.height, license = excluded.license, attribution_text = excluded.attribution_text, attribution_url = excluded.attribution_url, source_ref = excluded.source_ref, match_confidence = excluded.match_confidence, status = 'active', verified_at = now(), storage_path = null, stored_at = null
where public.wf_place_photo.status <> 'active';

do $$
declare n_photo integer; n_inv integer; n_ranked integer;
begin
  select count(*) into n_photo from public.wf_place_photo
   where place_id in ('ChIJi_UcHFix5YgRfiF26ObbTGI', 'ChIJf8zlOwC32YgRNcD1_DRWNZA', 'ChIJrzhbGIrW2IgRmrQ8yEZMHSM', 'ChIJTfruNo2j6IgRVxCVkN7eI0k', 'ChIJx3Gdz4Zf7IgRcWlV1gBTHV4', 'ChIJd2F64OJB24gRfaQuv09CZe8', 'ChIJp2FFQq_AkIgRTFscLQnbOik', 'ChIJyWRRw5m32YgRD6LnZW78pWc', 'ChIJ-SI6xYLhwogRCBRQyeQvWNc', 'ChIJW3sC3EW12YgRsIVzP2AE5Hs', 'ChIJy9NcaB202YgRaBG49TJUJkg') and status = 'active';
  select count(*) into n_inv from public.wf_inventory
   where place_id in ('ChIJi_UcHFix5YgRfiF26ObbTGI', 'ChIJf8zlOwC32YgRNcD1_DRWNZA', 'ChIJrzhbGIrW2IgRmrQ8yEZMHSM', 'ChIJTfruNo2j6IgRVxCVkN7eI0k', 'ChIJx3Gdz4Zf7IgRcWlV1gBTHV4', 'ChIJd2F64OJB24gRfaQuv09CZe8', 'ChIJp2FFQq_AkIgRTFscLQnbOik', 'ChIJyWRRw5m32YgRD6LnZW78pWc', 'ChIJ-SI6xYLhwogRCBRQyeQvWNc', 'ChIJW3sC3EW12YgRsIVzP2AE5Hs', 'ChIJy9NcaB202YgRaBG49TJUJkg');
  select count(*) into n_ranked from public.wf_inventory
   where place_id in ('ChIJi_UcHFix5YgRfiF26ObbTGI', 'ChIJf8zlOwC32YgRNcD1_DRWNZA', 'ChIJrzhbGIrW2IgRmrQ8yEZMHSM', 'ChIJTfruNo2j6IgRVxCVkN7eI0k', 'ChIJx3Gdz4Zf7IgRcWlV1gBTHV4', 'ChIJd2F64OJB24gRfaQuv09CZe8', 'ChIJp2FFQq_AkIgRTFscLQnbOik', 'ChIJyWRRw5m32YgRD6LnZW78pWc', 'ChIJ-SI6xYLhwogRCBRQyeQvWNc', 'ChIJW3sC3EW12YgRsIVzP2AE5Hs', 'ChIJy9NcaB202YgRaBG49TJUJkg')
     and source = 'event_venue_photo_anchor' and (excluded is not true or status = 'OPERATIONAL');
  if n_photo <> 11 or n_inv <> 11 or n_ranked <> 0 then
    raise exception 'fever venue photos: expected 11 active photos, 11 inventory rows, 0 rankable anchors; got %, %, %', n_photo, n_inv, n_ranked;
  end if;
end $$;

commit;
