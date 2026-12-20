-- Fever's Florida catalog (#3662), ticket links: statement 2 of the reviewed single file
-- (20261216190000, never applied), unchanged, in its own file. Each UPDATE runs only when
-- the listing still holds the value read on December 16, 2026. Rollback: set NightGarden's
-- link back to https://thenightgarden.co/miami/ and Luminosa's back to null.
-- Statement 2: exact Fever ticket pages for two Christmas listings already on the site.
-- NightGarden's ticket link pointed at the organizer's Miami landing page; Luminosa had
-- no ticket link in the table (the research layer already sends its button to Fever).
UPDATE public.wf_events
SET official_ticket_url = 'https://feverup.com/m/803732', updated_at = now()
WHERE event_id = 'nightgarden-fairchild-2026'
  AND official_ticket_url = 'https://thenightgarden.co/miami/';

UPDATE public.wf_events
SET official_ticket_url = 'https://feverup.com/m/788189', updated_at = now()
WHERE event_id = 'luminosa-jungle-island-miami-2026'
  AND official_ticket_url IS NULL;
