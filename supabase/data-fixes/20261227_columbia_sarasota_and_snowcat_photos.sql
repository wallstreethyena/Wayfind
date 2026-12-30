-- supabase/data-fixes/20261227_columbia_sarasota_and_snowcat_photos.sql
-- STAGED ONLY. Do not run until Gabe approves running this SQL.
-- Reverse: supabase/data-fixes/20261227_columbia_sarasota_and_snowcat_photos_REVERSE.sql
--
-- Read-time protection is already in data/photo-denylist.json. This file
-- clears the stored wf_inventory signals after that approval.
--
-- Cards:
--   1. Columbia Restaurant Sarasota (ChIJaTQEjpFqw4gRnHJU2Klfw0o,
--      columbia-restaurant-sarasota, 411 St Armands Cir): four Ybor City
--      photos stored under the Sarasota folder. Clears signals.photos and
--      signals.photo_gallery. Leaves photo_url untouched (currently empty)
--      so the Google photo fallback stays intact. Does not touch Tampa
--      Ybor Columbia (ChIJz8e7TVLEwogRBeybvscHnD4).
--   2. Snowcat Ridge (wfadd_snowcat_ridge_dade_city): eleven official-site
--      photos with no owner permission on record. Clears signals.photo_url
--      and signals.photos. photo_gallery is already empty.
--
-- Live read 2026-12-27 (SELECT only; this file has not been applied).

begin;

-- 1. Columbia Restaurant Sarasota: drop the four wrong Ybor photos.
update public.wf_inventory
   set signals = jsonb_set(
         jsonb_set(coalesce(signals, '{}'::jsonb), '{photos}', '[]'::jsonb, true),
         '{photo_gallery}', '[]'::jsonb, true)
 where place_id = 'ChIJaTQEjpFqw4gRnHJU2Klfw0o'
   and coalesce(signals->>'photo_url', '') = ''
   and signals->'photos' = '[
     "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/af21bc81479ddfe15bc605c1.jpg",
     "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/d60991992ff1d51261b24436.jpg",
     "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/7c90529f4c2a05615577d40d.jpg",
     "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJaTQEjpFqw4gRnHJU2Klfw0o/07a3c521ff6c51c89802d3f1.jpg"
   ]'::jsonb;

-- 2. Snowcat Ridge: drop the unlicensed official-site photos.
update public.wf_inventory
   set signals = (coalesce(signals, '{}'::jsonb) - 'photo_url')
                 || jsonb_build_object('photos', '[]'::jsonb)
 where place_id = 'wfadd_snowcat_ridge_dade_city'
   and signals->>'photo_url' = 'https://snowcatridge.com/wp-content/uploads/2021/11/SS_1.jpg'
   and signals->'photos' = '[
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
   ]'::jsonb;

do $$
declare
  sarasota_photos jsonb;
  sarasota_gallery jsonb;
  sarasota_photo_url text;
  tampa_photos jsonb;
  snow_photos jsonb;
  snow_photo_url text;
begin
  select signals->'photos', signals->'photo_gallery', signals->>'photo_url'
    into sarasota_photos, sarasota_gallery, sarasota_photo_url
    from public.wf_inventory
   where place_id = 'ChIJaTQEjpFqw4gRnHJU2Klfw0o';
  if sarasota_photos is distinct from '[]'::jsonb
     or sarasota_gallery is distinct from '[]'::jsonb
     or coalesce(sarasota_photo_url, '') <> '' then
    raise exception 'Columbia Sarasota photo clear failed or photo_url was changed; rolled back';
  end if;

  select signals->'photos' into tampa_photos
    from public.wf_inventory
   where place_id = 'ChIJz8e7TVLEwogRBeybvscHnD4';
  if tampa_photos is null
     or jsonb_array_length(tampa_photos) <> 7
     or tampa_photos::text not like '%/place-photos/ChIJz8e7TVLEwogRBeybvscHnD4/af21bc81479ddfe15bc605c1.jpg%' then
    raise exception 'Tampa Ybor Columbia photos changed; rolled back';
  end if;

  select signals->'photos', signals->>'photo_url'
    into snow_photos, snow_photo_url
    from public.wf_inventory
   where place_id = 'wfadd_snowcat_ridge_dade_city';
  if snow_photos is distinct from '[]'::jsonb
     or snow_photo_url is not null then
    raise exception 'Snowcat Ridge unlicensed photo clear failed; rolled back';
  end if;
end $$;

commit;
