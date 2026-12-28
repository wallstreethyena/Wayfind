-- 2026-12-21 gap scrape. NOT APPLIED. Do not run this file.
--
-- No UPDATE is issued.
--
-- Citrus Bowl 2027 and Pop-Tarts Bowl 2026 render initials because hero_image
-- is empty, place_id is null, and neither event has a static gallery. Their
-- covers are registered in lib/licensedEventCovers.js:
--   citrus-bowl-orlando-2027     /events/gap-2026-12-21/camping-world-stadium-aerial.webp
--   pop-tarts-bowl-orlando-2026  /events/gap-2026-12-21/camping-world-stadium-exterior.webp
-- wf_events has no credit column. Writing hero_image would make
-- withLicensedEventCover keep the row unchanged and the page would show the
-- photo with no Commons credit. hero_image and photo_url stay empty.
--
-- First United Methodist Church of Orlando (Messiah on the date-night blog)
-- has no wf_inventory row, so there is no place to attach a photo to.
-- Camping World Stadium is also absent from wf_inventory.
-- Tampa Theatre already has a photos key, and this file does not touch it.
--
-- Inventory of what was measured, and what was left empty on purpose, is
-- INVENTORY.json in this folder. live_photo_status and staged_fix are
-- separate fields there.

begin;
-- intentionally empty
commit;
