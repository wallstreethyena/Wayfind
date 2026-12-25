-- Undo for 2026-12-15 grand openings batch. Removes only the keys this batch adds, and only when the cover URL is still the one this batch wrote.
begin;
update wf_inventory set signals = signals - 'photos' - 'photo_gallery'
where place_id = 'ChIJiWn7iMgjw4gRvwbc5_iy5TQ'
  and signals->'photos'->>0 = 'https://www.gowayfind.com/place-photos/batch-2026-12-15-grand-openings/texas-roadhouse-parrish/go_front.jpg';
commit;
