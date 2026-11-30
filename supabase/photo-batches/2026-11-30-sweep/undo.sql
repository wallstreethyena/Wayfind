-- Undo for photo batch 2026-11-30-sweep. Each statement only reverts a card that still holds exactly this batch's values.
begin;
update wf_inventory set signals = signals - 'photos' - 'photo_gallery' where place_id = 'ChIJiQYx6JiD3YgRGKwhW35QY0E' and signals->'photos' = '["https://www.gowayfind.com/place-photos/batch-2026-11-30-sweep/ChIJiQYx6JiD3YgRGKwhW35QY0E/of_24cfba00a634da53.jpg"]'::jsonb;
update wf_inventory set signals = signals - 'photos' - 'photo_gallery' where place_id = 'ChIJhS6CJtf2wogRF3KX4LwQviY' and signals->'photos' = '["https://www.gowayfind.com/place-photos/batch-2026-11-30-sweep/ChIJhS6CJtf2wogRF3KX4LwQviY/pl_d1c3c963184cc2e9.jpg"]'::jsonb;
commit;
