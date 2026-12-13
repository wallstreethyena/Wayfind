-- 2026-12-12 (owner: "push merge and deploy", after the ticket revenue watch
-- flagged the Pop-Tarts Bowl).
--
-- pop-tarts-bowl-orlando-2026 is on sale now: the 2026-12-12 event-truth sweep
-- already set ticket_status = 'on_sale', and lib/eventTicketmasterExact.js
-- (#3470) already sends the buy button to the exact Ticketmaster game through
-- /api/ticketmaster/go. But the page still prints the pre-selection note
-- "Single-game tickets go on sale after teams are selected on Sun Dec 6", which
-- now contradicts the button.
--
-- Sources read 2026-12-12:
--   poptartsbowl.com/event/pop-tarts-bowl/ : "DATE: Dec 29, 2026 TIME: 5:30 pm
--     LOCATION: Camping World Stadium", GET TICKETS -> Ticketmaster event
--     220064BDD36185F4 ("poptarts-bowl-oklahoma-state-vs-clemson-...").
--   campingworldstadium.com/events/detail/pop-tarts-bowl-2026 : "On sale now",
--     same Ticketmaster event.
--
-- Guarded: only replaces that exact stale note on this one row, so a re-run is
-- a no-op and a newer sweep note is never overwritten.
-- Reverse:
--   update public.wf_events
--   set schedule_note = 'Single-game tickets go on sale after teams are selected on Sun Dec 6 (organizer).'
--   where event_id = 'pop-tarts-bowl-orlando-2026'
--     and schedule_note = 'Oklahoma State vs. Clemson. Tickets on sale now through Ticketmaster (organizer).';
update public.wf_events
set schedule_note = 'Oklahoma State vs. Clemson. Tickets on sale now through Ticketmaster (organizer).',
    updated_at = now()
where event_id = 'pop-tarts-bowl-orlando-2026'
  and schedule_note = 'Single-game tickets go on sale after teams are selected on Sun Dec 6 (organizer).';
