# Wayfind ticket revenue watch

State for the scheduled ticket revenue watch. Append a dated section only when something changes; never drop earlier sections.

## Approvals from Gabe (written)

None recorded.

## 2026-11-16 (baseline, no findings)

Approved partners read from origin/main: TicketSmarter (lib/secondaryEventTickets.js); TicketNetwork, Viator, Tiqets, Klook, Undercover Tourist (lib/eventTicketDeals.js VIA_BY_PROVIDER). Ticketmaster is not a provider in lib/eventTicketDeals.js on main, so it was treated as not approved this run.

Events checked (5): naples-night-lights-2026 (Nov 27 2026, not_yet_on_sale), cosmic-baseball-jacksonville-2027-03-19, cosmic-baseball-jacksonville-2027-03-20, cosmic-baseball-miami-2027-07-24, cosmic-baseball-tropicana-2027-08-21 (all lottery).

Findings: none. No TicketSmarter or TicketNetwork per-performance page surfaced for any Cosmic date; no approved-partner listing for Naples Night Lights (the garden sells its own tickets).

Organizer page (chilipeppersbaseball.com/cosmic-lottery/): still says the lottery is the only way to get Cosmic Baseball tickets; selected entrants can buy until the event sells out. No lottery dates, prices, first pitch times or matchups shown.

## 2026-11-19 (no findings; one new row watched)

New row in the watch list: pop-tarts-bowl-orlando-2026 (Dec 29 2026, Camping World Stadium, not_yet_on_sale). TicketSmarter has only the general performer page (ticketsmarter.com/p/pop-tarts-bowl-tickets), which says the next game is not announced; no per-date page. No TicketNetwork page surfaced.

Other 5 rows unchanged: no approved-partner per-performance page for any Cosmic date or for Naples Night Lights. Organizer lottery page unchanged. Ticketmaster still not a provider in lib/eventTicketDeals.js on main (66b3c6f).

## 2026-11-26 (one unverified candidate; one new row watched)

New row in the watch list: palm-beach-international-boat-show-2027 (Mar 17 2027, Flagler Drive, West Palm Beach, not_yet_on_sale). No TicketSmarter or TicketNetwork per-date page surfaced (only unapproved resellers).

Candidate, NOT a verified finding: pop-tarts-bowl-orlando-2026 (Dec 29 2026, Camping World Stadium). The TicketSmarter performer page now links a per-date event page, https://www.ticketsmarter.com/e/pop-tarts-bowl-tickets-orlando-12-29-2026-camping-world-stadium/3392297, says "next game is on December 29th, 2026 at 5:30pm", and its price table shows 27 tickets available, lowest $61. The event page itself could not be opened this run (fetch permission not available unattended; Exa out of credits), so same-event/venue/date/inventory was not confirmed on the event page. Recheck next run. No TicketNetwork page surfaced.

Cosmic rows (4): no approved-partner per-performance page. Organizer lottery page could not be read this run. MLB.com 2027 tour article (Oct 7 2026) lists only Jacksonville VyStar Ballpark among Florida stops and says dates and ticketing will be announced soon; it does not mention Miami loanDepot park or Tropicana Field, so those two wf_events rows are not corroborated by that article (event-truth sweep owns facts).

Ticketmaster still not a provider in lib/eventTicketDeals.js on main. Nothing was added to Wayfind.

## 2026-12-07 (no findings; Pop-Tarts candidate rejected)

Approved partners read from origin/main: TicketSmarter (lib/secondaryEventTickets.js); TicketNetwork, Viator, Tiqets, Klook, Undercover Tourist (lib/eventTicketDeals.js VIA_BY_PROVIDER). Ticketmaster still not a provider there, so not treated as approved.

Events checked (6): pop-tarts-bowl-orlando-2026, palm-beach-international-boat-show-2027, and the 4 Cosmic rows. Watch list unchanged since 2026-11-26.

Pop-Tarts Bowl candidate from 2026-11-26 is NOT a finding. The TicketSmarter event page (https://www.ticketsmarter.com/e/pop-tarts-bowl-tickets-orlando-12-29-2026-camping-world-stadium/3392297) matches event, venue, city, date and time (Tue Dec 29 2026, 5:30 PM, Camping World Stadium, Orlando), but its listing area reads "No ... Tickets Found" with a notify-me form; the "7431 tickets available" line is template text below it. Fails the visible-inventory test. Recheck next run. The page now names the matchup Clemson vs Oklahoma State (seen on the partner page, not on an organizer page; event-truth sweep owns facts). No TicketNetwork page surfaced.

Palm Beach International Boat Show: no TicketSmarter or TicketNetwork per-date page (only unapproved resellers).

Cosmic rows (4): no approved-partner per-performance page. Organizer lottery page still titled "The Only Way to Get Cosmic Baseball Ticket"; no lottery dates, prices, first pitch times or matchups shown.

Nothing was added to Wayfind. No notification sent.

## 2026-12-15 (one NEW finding: SIX Kravis Mar 9; the run after 2026-12-07 hit a usage limit and wrote nothing)

Eligible rows read (wf_events, scheduled/sold_out, ticket_status lottery/not_yet_on_sale): 8.
Approved partners per origin/main: TicketSmarter (lib/secondaryEventTickets.js), TicketNetwork, Viator, Tiqets, Klook, Undercover Tourist (lib/eventTicketDeals.js VIA_BY_PROVIDER), Ticketmaster is still not in VIA_BY_PROVIDER on main (only named as an official ticket URL in lib/secondaryEventTickets.js), so treated as not approved, same as earlier runs.

### FINDING 1 (new): SIX, Kravis Center, West Palm Beach, Tue Mar 9 2027 7:30 PM
- Partner: TicketSmarter (approved, resale)
- Page: https://www.ticketsmarter.com/e/six-the-musical-tickets-west-palm-beach-3-9-2027-kravis-center-dreyfoos-concert-hall/3478113
- Verified on page: Six - The Musical, Kravis Center Dreyfoos Concert Hall, 701 Okeechobee Blvd, West Palm Beach FL, Tue Mar 9 2027 7:30 PM, single performance page, 20+ listings visible (Balcony from US$96 each fees included up to Orchestra/Grand Tier ~US$166+). Page template also prints a "No tickets found / notify me" block; the listings table is populated.
- Wayfind row six-kravis-center-west-palm-beach-2027 covers the whole run Mar 9 to 14 (8 shows), start_time null. Mar 9 7:30 PM matches the official Kravis showtime list.
- ORGANIZER CONFLICT: kravis.org/events/six says individual tickets go on sale "at a future date" (subscribers first) and warns buyers against unauthorized ticket distributors and brokers. Resale listings exist before the public on sale, so these are likely speculative. Needs Gabe's call.
- Other dates (Mar 10 to 14) were not checked on TicketSmarter this run.
- Status: NOT approved, nothing added to Wayfind.

### Organizer changes seen (for the event-truth sweep; not written to wf_events)
- UFC 337, Kia Center Orlando, Feb 20 2027: Kia Center page says "Tickets on sale Friday, December 18"; start time TBA; ticket link coming soon. Recheck after Dec 18 for a TicketSmarter or TicketNetwork per-date page.
- SIX Kravis: 8 showtimes: Tue Mar 9 7:30p, Wed Mar 10 2:00p and 7:30p, Thu Mar 11 7:30p, Fri Mar 12 8:00p, Sat Mar 13 2:00p and 8:00p, Sun Mar 14 2:00p. Runtime about 1h20, ages 10+.
- Stuart Boat Show Jan 15 to 17 2027: hours Fri/Sat 10a to 6p, Sun 10a to 5p; $20 GA online (fees+tax), $17 veterans and $10 kids 12 and under at gate only, infants free; online GA "come back soon" (not yet on sale).
- Cosmic Baseball: organizer lottery page still says the lottery is "the only way to get Cosmic Baseball tickets"; no dates, prices or first pitch times posted. Jumbo Shrimp release (2026-10-07) says dates and ticketing to be announced.

### No finding (this run)
- pop-tarts-bowl-orlando-2026 no longer matches the watch query (status changed), dropped from the list.
- Cosmic Jacksonville Mar 19 and Mar 20, Miami Jul 24, Tropicana Aug 21: no approved-partner per-date page found (only unapproved viagogo category pages). Organizer says lottery only.
- UFC 337: not on sale yet (Dec 18).
- Stuart Boat Show: only unapproved resellers (Vivid Seats, Event Tickets Center); attraction partners not checked to have it.
- Palm Beach International Boat Show (Mar 17 2027): no approved partner page; wf_events official_ticket_url is null (pbboatshow.com is the official site).

## 2026-12-24 (no verified finding; one unverified TicketNetwork candidate for UFC 337)

Eligible rows read: 8 (same list as 2026-12-15). Approved partners per origin/main unchanged: TicketSmarter (lib/secondaryEventTickets.js); TicketNetwork, Viator, Tiqets, Klook, Undercover Tourist (lib/eventTicketDeals.js VIA_BY_PROVIDER). Ticketmaster still not in VIA_BY_PROVIDER, so not treated as approved. Approvals from Gabe: still none recorded.

### Candidate, NOT a verified finding: UFC 337, Kia Center, Orlando, Sat Feb 20 2027
- Partner: TicketNetwork (approved).
- TicketNetwork performer page https://www.ticketnetwork.com/performers/ufc-337-tickets lists one event, "UFC 337: Strickland vs. Imavov 2", Kia Center, Orlando FL, Sat Feb 20 2027 4:00 PM, linking the per-event page https://www.ticketnetwork.com/tickets/8372820/ufc-337-strickland-vs-imavov-2-tickets-sat-feb-20-2027-kia-center, and shows prices (from about $559, average about $1,384, up to about $3,024).
- The per-event page itself could not be opened this run (fetch permission not answerable unattended; Exa out of API credits), so visible inventory was not confirmed on the event page. Recheck next run; if the event page shows listings it becomes a finding.
- Wayfind row ufc-337-orlando-2027 still has ticket_status not_yet_on_sale and start_time null, although Kia Center said tickets went on sale Fri Dec 18 (recorded 2026-12-15). For the event-truth sweep: on-sale has passed; TicketNetwork shows 4:00 PM (partner page, not organizer).
- No TicketSmarter per-date page surfaced (only the general UFC performer page).

### No finding (this run)
- SIX Kravis Mar 9: finding from 2026-12-15 still awaiting Gabe's call; not rechecked, not re-notified.
- Cosmic Jacksonville Mar 19 and 20, Miami Jul 24, Tropicana Aug 21: no TicketSmarter or TicketNetwork per-date page. Only unapproved resellers (RateYourSeats has per-date pages for Miami Jul 24 and Tropicana Aug 21; out of scope). Organizer lottery page could not be read this run.
- Stuart Boat Show Jan 15 to 17 2027: only unapproved resellers (Vivid Seats, Event Tickets Center).
- Palm Beach International Boat Show Mar 17 2027: no approved partner page.

Nothing was added to Wayfind. No notification sent (no verified new finding).
