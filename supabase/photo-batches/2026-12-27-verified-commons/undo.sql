begin;
update wf_inventory set signals = coalesce(signals,'{}'::jsonb) - 'photos' - 'photo_gallery' where place_id = 'ChIJlZFyCaC22YgRbFtPKFIFrRM' and signals->'photos' = '["https://www.gowayfind.com/place-photos/batch-2026-12-27-verified-commons/ChIJlZFyCaC22YgRbFtPKFIFrRM/w_7c5a8f995a9e7132.jpg"]'::jsonb;
commit;
