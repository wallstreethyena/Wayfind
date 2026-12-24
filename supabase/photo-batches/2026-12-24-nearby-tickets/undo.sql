-- Undo for photo batch 2026-12-24-nearby-tickets.
-- apply.sql writes no database rows. Undo is reverting the pull request:
-- the hosted JPEGs, the gallery entries, and the nearby photo fallback.
-- photo_url is not written.
begin;
-- No database change.
commit;
