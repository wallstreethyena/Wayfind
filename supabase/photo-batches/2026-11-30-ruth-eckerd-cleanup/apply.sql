-- Photo batch 2026-11-30-ruth-eckerd-cleanup.
-- Ruth Eckerd Hall (ChIJ4YG1mE_uwogRqyKWxvI1tVY): drop four Ringo Starr 2022 concert
-- photos (the wrong artist on this venue card and on untagged holiday show cards)
-- and two repeat cloudy exteriors of the same facade. Keep one clean horizontal
-- hall exterior (RuthEckerdHall 01.jpg, PalauanReich, CC BY-SA 4.0).
-- Guarded: this update runs only while the live gallery still has all seven
-- audited URLs in the same order, including the four Ringo Starr files.
-- signals.photos and signals.photo_gallery stay in the same order.
-- This file is not executed in this pull request.
begin;

update wf_inventory
set signals = coalesce(signals, '{}'::jsonb) || jsonb_build_object(
  'photos', '["https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJ4YG1mE_uwogRqyKWxvI1tVY/5bf139cfbb08d01be1c079f0.jpg"]'::jsonb,
  'photo_gallery', '[{"url": "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJ4YG1mE_uwogRqyKWxvI1tVY/5bf139cfbb08d01be1c079f0.jpg", "bytes": 231016, "width": 1280, "height": 853, "source": "wikimedia", "license": "cc-by-sa-4.0", "source_ref": "File:RuthEckerdHall 01.jpg", "content_type": "image/jpeg", "original_url": "https://upload.wikimedia.org/wikipedia/commons/c/c3/RuthEckerdHall_01.jpg", "storage_path": "ChIJ4YG1mE_uwogRqyKWxvI1tVY/5bf139cfbb08d01be1c079f0.jpg", "attribution_url": "https://commons.wikimedia.org/wiki/File:RuthEckerdHall_01.jpg", "attribution_text": "PalauanReich \u2014 CC BY-SA-4.0, via Wikimedia Commons"}]'::jsonb
)
where place_id = 'ChIJ4YG1mE_uwogRqyKWxvI1tVY'
  and jsonb_typeof(signals->'photos') = 'array'
  and jsonb_typeof(signals->'photo_gallery') = 'array'
  and jsonb_array_length(signals->'photos') = 7
  and jsonb_array_length(signals->'photo_gallery') = 7
  and signals->'photos' = '["https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJ4YG1mE_uwogRqyKWxvI1tVY/5bf139cfbb08d01be1c079f0.jpg", "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJ4YG1mE_uwogRqyKWxvI1tVY/b65037d37bf3587504dbb3cd.jpg", "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJ4YG1mE_uwogRqyKWxvI1tVY/974245678fbf74d12017bb25.jpg", "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJ4YG1mE_uwogRqyKWxvI1tVY/7a29f63939d2be95f92b5b60.jpg", "https://gbhtoehdxkzjsmmkisgu.supabase.co/storage/v1/object/public/place-photos/ChIJ4YG1mE_uwogRqyKWxvI1tVY/42405efe11e5a5bee5e9aa72.jpg", "https://www.gowayfind.com/place-photos/batch-2026-11r/ChIJ4YG1mE_uwogRqyKWxvI1tVY/pl_6fc0354d1669c98c.jpg", "https://www.gowayfind.com/place-photos/batch-2026-11r/ChIJ4YG1mE_uwogRqyKWxvI1tVY/pl_90e1064b949ecb4a.jpg"]'::jsonb;

commit;
