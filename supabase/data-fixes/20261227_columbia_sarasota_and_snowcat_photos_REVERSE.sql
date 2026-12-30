-- supabase/data-fixes/20261227_columbia_sarasota_and_snowcat_photos_REVERSE.sql
-- Undo for 20261227_columbia_sarasota_and_snowcat_photos.sql.
-- Restores the signals that were live on 2026-12-27, and only while the
-- cleared state is still in place. Does not touch Tampa Ybor Columbia.
--
-- After undo, also revert the denylist entries in data/photo-denylist.json
-- if those photos should be served again. The denylist is a code change,
-- not part of this SQL.

begin;

-- 1. Columbia Restaurant Sarasota: restore the four stored gallery photos.
--    photo_url stays empty, matching the pre-clear row.
update public.wf_inventory
   set signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'photos', '[
           "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/af21bc81479ddfe15bc605c1.jpg",
           "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/d60991992ff1d51261b24436.jpg",
           "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/7c90529f4c2a05615577d40d.jpg",
           "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/07a3c521ff6c51c89802d3f1.jpg"
         ]'::jsonb,
         'photo_gallery', '[
           {"url":"https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/af21bc81479ddfe15bc605c1.jpg","bytes":248254,"width":1280,"height":853,"source":"wikimedia","license":"cc-by-sa-3.0","source_ref":"File:ColumbiaTampaAug20087th21st.jpg","content_type":"image/jpeg","original_url":"https://upload.wikimedia.org/wikipedia/commons/c/cf/ColumbiaTampaAug20087th21st.jpg","storage_path":"ChIJaTQEjpFqw4gRnHJU2Klfw0o/af21bc81479ddfe15bc605c1.jpg","attribution_url":"https://commons.wikimedia.org/wiki/File%3AColumbiaTampaAug20087th21st.jpg","attribution_text":"Infrogmation of New Orleans, CC BY sa 3.0, via Wikimedia Commons"},
           {"url":"https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/d60991992ff1d51261b24436.jpg","bytes":203615,"width":1280,"height":853,"source":"wikimedia","license":"cc-by-sa-3.0","source_ref":"File:ColumbiaTampaAug2008Corner21A.jpg","content_type":"image/jpeg","original_url":"https://upload.wikimedia.org/wikipedia/commons/f/fe/ColumbiaTampaAug2008Corner21A.jpg","storage_path":"ChIJaTQEjpFqw4gRnHJU2Klfw0o/d60991992ff1d51261b24436.jpg","attribution_url":"https://commons.wikimedia.org/wiki/File%3AColumbiaTampaAug2008Corner21A.jpg","attribution_text":"Infrogmation of New Orleans, CC BY sa 3.0, via Wikimedia Commons"},
           {"url":"https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/7c90529f4c2a05615577d40d.jpg","bytes":321125,"width":1280,"height":853,"source":"wikimedia","license":"cc-by-sa-4.0","source_ref":"File:Columbia restaurant Tampa.jpg","content_type":"image/jpeg","original_url":"https://upload.wikimedia.org/wikipedia/commons/f/fe/Columbia_restaurant_Tampa.jpg","storage_path":"ChIJaTQEjpFqw4gRnHJU2Klfw0o/7c90529f4c2a05615577d40d.jpg","attribution_url":"https://commons.wikimedia.org/wiki/File%3AColumbia_restaurant_Tampa.jpg","attribution_text":"SharkshockUSA, CC BY sa 4.0, via Wikimedia Commons"},
           {"url":"https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/07a3c521ff6c51c89802d3f1.jpg","bytes":174274,"width":1280,"height":853,"source":"wikimedia","license":"cc-by-sa-3.0","source_ref":"File:YborColumbiaRestaurantLongviewAug2008.jpg","content_type":"image/jpeg","original_url":"https://upload.wikimedia.org/wikipedia/commons/1/18/YborColumbiaRestaurantLongviewAug2008.jpg","storage_path":"ChIJaTQEjpFqw4gRnHJU2Klfw0o/07a3c521ff6c51c89802d3f1.jpg","attribution_url":"https://commons.wikimedia.org/wiki/File%3AYborColumbiaRestaurantLongviewAug2008.jpg","attribution_text":"Infrogmation of New Orleans, CC BY sa 3.0, via Wikimedia Commons"}
         ]'::jsonb)
 where place_id = 'ChIJaTQEjpFqw4gRnHJU2Klfw0o'
   and coalesce(signals->>'photo_url', '') = ''
   and signals->'photos' = '[]'::jsonb
   and signals->'photo_gallery' = '[]'::jsonb;

-- 2. Snowcat Ridge: restore the official-site photo_url and photos list.
update public.wf_inventory
   set signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
         'photo_url', 'https://snowcatridge.com/wp-content/uploads/2021/11/SS_1.jpg',
         'photos', '[
           "https://snowcatridge.com/wp-content/uploads/2021/11/SS_1.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/CR_1.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/AI_2.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/CR_2.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/SS_3.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/AI_1.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/CR_3.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/AI_3.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/SS_2.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/SS_4.jpg",
           "https://snowcatridge.com/wp-content/uploads/2021/11/SS_5.jpg"
         ]'::jsonb)
 where place_id = 'wfadd_snowcat_ridge_dade_city'
   and signals->>'photo_url' is null
   and signals->'photos' = '[]'::jsonb;

do $$
declare
  sarasota_photos jsonb;
  snow_photo_url text;
  tampa_photos jsonb;
begin
  select signals->'photos' into sarasota_photos
    from public.wf_inventory
   where place_id = 'ChIJaTQEjpFqw4gRnHJU2Klfw0o';
  if sarasota_photos is null
     or jsonb_array_length(sarasota_photos) <> 4
     or sarasota_photos::text not like '%/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/af21bc81479ddfe15bc605c1.jpg%' then
    raise exception 'Columbia Sarasota photo restore failed; rolled back';
  end if;

  select signals->>'photo_url' into snow_photo_url
    from public.wf_inventory
   where place_id = 'wfadd_snowcat_ridge_dade_city';
  if snow_photo_url is distinct from 'https://snowcatridge.com/wp-content/uploads/2021/11/SS_1.jpg' then
    raise exception 'Snowcat Ridge photo restore failed; rolled back';
  end if;

  select signals->'photos' into tampa_photos
    from public.wf_inventory
   where place_id = 'ChIJz8e7TVLEwogRBeybvscHnD4';
  if tampa_photos is null or jsonb_array_length(tampa_photos) <> 7 then
    raise exception 'Tampa Ybor Columbia photos changed during undo; rolled back';
  end if;
end $$;

commit;
