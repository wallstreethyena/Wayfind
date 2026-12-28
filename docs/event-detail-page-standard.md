# Event detail page standard

Owner, 2026-12-24, on his iPhone (Lights in Bloom at Selby Gardens): hotels showed
twice, the logo and "Back to Wayfind" sat side by side and both went home, and "this
details page feels crowded". Then: "I need to address the page detail page standard so
it does not feel crowded like this and it is valuable."

Applies to every event detail page, now and later: `/florida-events/[slug]`,
`/events/[city]/[slug]` and any new event template. Place detail pages follow the same
four rules where they have the same blocks.

## The four rules

1. **One block per purpose.** Each thing a visitor wants (tickets, the facts, the map,
   somewhere to stay, more to do, the FAQ, the asks) appears as one section with one
   heading. Never draw the same kind of thing twice in a row under two headings. If two
   blocks serve one purpose, merge them into one block.
2. **One way home in the header.** The header row has exactly one link to the Wayfind
   home ("Back to Wayfind" on `/florida-events`, the logo on `/events/[city]`), plus the
   sign in or "Your saves" pill. No second back pill: parent lists such as Florida
   Events are linked lower on the page and in the breadcrumb markup.
3. **The first phone screen decides.** Above the fold on a 390 x 844 phone: the photo,
   the event name, the dates, and the main ticket button. Nothing else competes with
   them (no signups, no hotel boxes, no share rows above the ticket button).
4. **Give first, ask last.** The reading order in `lib/eventPageFlow.js` stands: the
   event, planning tips, more to do near here, the map with places and the one stay
   section, the FAQ, then `<EventNextSteps>` (every ask, and only asks).

## Somewhere to stay: one section

- The hotel cards for the venue render **inside** the stay box
  (`app/components/StayNearbyBox.js`, `cards` prop), under its one heading "Hotels and
  homes near <venue>", with the night line. Below the cards, one compact row: "See all
  hotels nearby" (our `/hotels-nearby` page) and the Vrbo homes button where a verified
  market covers the venue.
- No hotel cards (none nearby, or the inventory read failed) leaves the plain box with
  its hotels and homes options. Never an empty rail, never an error line.
- Tracking is unchanged: the box keeps its surfaces (`florida_event_stay`,
  `event_page_stay`, the `_homes` Vrbo surfaces) and each hotel card keeps its own
  "Check rates" button.
- The one-line "Staying the night?" strip under the ticket button
  (`StayNearbyStrip`, owner 2026-12-16) is a shortcut, not a second section: it stays one
  line, and it is the only other place a stay link appears.

## Where it is enforced

| rule | lock |
|---|---|
| one stay section, cards inside the box | `scripts/test-event-detail-standard.mjs` (executes `EventStays` with a stubbed inventory) |
| one way home per header | `scripts/test-event-detail-standard.mjs` (renders the shared header) |
| give first, ask last | `scripts/test-event-page-flow.mjs` |
| stay box on every event page | `scripts/test-stay-nearby-box.mjs` |

Changing what every event page shows: bump `EVENT_PAGE_TEMPLATE_UPDATED` in
`lib/eventPageUpdated.js` in the same pull request.

## Before adding a block to an event page

Ask: does a block for this purpose already exist on the page? If yes, put it in that
block. Does it help a visitor decide whether to go, or plan the outing? If not, leave it
off. Check it on a real 390 px phone frame before calling it done.
