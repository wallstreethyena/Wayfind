-- Seasonal page photos, 2026-12-21. NOT APPLIED.
-- New Year's, Calle Ocho and Ultra cards read the hosted files in
-- public/place-photos/batch-2026-12-21-seasonal and the static bindings
-- (data/new-years-eve-photos-2026.json, lib/springBreakCategories.js).
-- They do not need a database write.
-- photo_url is not written, so a place that still has no hosted file keeps
-- its Google fallback. Valentine's restaurant cards already resolve through
-- /api/photo?nospend=1 from stored place photos; those rows are left as they are.
begin;
-- no statements
commit;
