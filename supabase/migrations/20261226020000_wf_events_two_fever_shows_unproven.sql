-- Two Fever shows that Fever itself no longer offers (2026-12-26).
-- feverup.com/m/395110 and /m/742752 have shown "no tickets are available at the
-- moment" and no dates on every check since 2026-12-21 (13 checks in a row by
-- 2026-12-25 23:37Z). Fever now lists another show in the Adele slot at the same
-- theater. Our pages still printed the old dates with a Get tickets button.
-- Not a cancellation and not sold out: neither is stated, so the status is the one
-- already used for a listing whose dates cannot be proven (fever ... 142797,
-- 2026-12-22). Dates are kept; recheck_on brings each back to the daily check.
-- Only touches the rows while nobody has verified them since.
-- Rollback: update public.wf_events set event_status = 'scheduled' where event_id in
--   ('fever-candlelight-tribute-to-adele-naples-395110',
--    'fever-an-idiots-guide-to-wine-comedy-dania-beach-742752');
update public.wf_events
set event_status = 'unannounced',
    recheck_on = date '2027-01-04',
    recheck_reason = 'Fever shows no tickets and no dates; put back on sale only when Fever lists a date again',
    verify_note = '2026-12-26: scheduled -> unannounced, Fever page has no tickets and no dates (13 checks in a row). || ' || coalesce(verify_note, '')
where event_id in ('fever-candlelight-tribute-to-adele-naples-395110',
                   'fever-an-idiots-guide-to-wine-comedy-dania-beach-742752')
  and event_status = 'scheduled'
  and last_verified_at < timestamptz '2026-12-17';
