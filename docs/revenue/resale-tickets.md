# Resale tickets

The 2026-09-23 decision declining resale tickets is recorded in
`lib/eventTicketDeals.js` on `NO_EXACT_AFFILIATE_PRODUCT["rock-the-universe-2027"]`
(PR #1468). Universal sells Rock the Universe on its own store. The owner
decision that day was to keep that button hidden and not use a resale listing
just to create a monetized button.

## 2026-10-23

Founder (Gabe) reversed the 2026-09-23 no on resale tickets and approved the
TicketNetwork resale offer for World Series Game 3
(`stpete-event-ws-game-3-2026`, PR #1897). Affiliate disclosure on that offer
is unchanged. The Rock the Universe 2027 no-exact-product row is unchanged.

## Events ticket partner scouting

StubHub and SeatGeek already sit in the events ticket picture. This section
records scouting only. No application or signup has been made.

### StubHub

Code for a StubHub affiliate path already exists and ships dark
(`lib/stubhub.js`, `lib/christmasStubhub.js`). The in-repo note is that
StubHub's North America program runs on Partnerize, and links stay off until
the owner is approved and `STUBHUB_PARTNERIZE_CAMREF` is set. Nothing in the
UI renders a StubHub button today. This file does not invent commission,
cookie, or inventory terms for that program.

### SeatGeek

SeatGeek is already used as an events data provider (`lib/eventsPipeline.js`,
`SEATGEEK_CLIENT_ID` in `lib/envAudit.js`). The 2026-09 affiliate coverage
proposal (`docs/proposals/claude-fable-affiliate-coverage-law.md`) still
describes SeatGeek ticket links as unmonetized, with no program on file in
this repo. That is a snapshot of the repo, not a fresh reading of SeatGeek's
current affiliate terms.

### TickPick

The real company name is TickPick (`tickpick.com`), not TicketPick.

Gabe asked to prospect TickPick alongside StubHub and SeatGeek if it adds
value, and to check a claim he heard that "45% of new ticket purchases are
paid."

Public affiliate terms, read 2026-11-30 from TickPick's own affiliate page
(https://www.tickpick.com/affiliates/):

- Commission: 4% to 5% on every new ticket purchase received during the
  cookie window, including the first sale and repeat purchases on the web
  and in the app.
- Cookie: 30-day tracking cookie. Credit is claimed for sales the referred
  user makes during that window.
- Pricing claim on that page: transparent pricing and no fees for the
  buyer, which TickPick presents as the reason for high conversion.
- Apply: the brand's own affiliate page. Third-party directories also list
  the program on impact.com (since August 2019) and moonrover (since March
  2026). Directory pages disagree with each other on some details (one
  lists 5% and a 30-day cookie; another lists 4% and a 1-day cookie). The
  source of truth used here is TickPick's own page, not those directories.
- An older TickPick blog post from 2017 quotes 4% and a 45-day cookie and
  mentions CJ Affiliate. That post is out of date next to the current
  affiliate page and was not used for terms.

The 45% claim is unverified. No public TickPick page found on 2026-11-30
says affiliates earn 45% of new ticket purchases. The official wording is
"4-5% commission on every new ticket purchase." The 45% figure is likely a
mishearing of "4-5%," but that is an inference, not a confirmation from
TickPick.

Does it add value over StubHub and SeatGeek? Possibly, for two reasons
already stated in public or in this repo, and not as a guarantee:

1. No buyer fees, if the current TickPick affiliate page is accurate. That
   is a real shopper difference versus typical resale checkout fees.
2. Wayfind is not a live StubHub affiliate yet, and this repo still has no
   SeatGeek ticket affiliate program on file. TickPick would be a new
   monetized events path, not a duplicate of a live button.

Florida inventory was not independently counted for this note. TickPick
sells sports, concerts, and other live events nationally; this scouting
pass did not verify depth for Florida venues. Ranking stays unsold. If
Gabe later approves an application, it would still need a tracked helper,
disclosure that names only the partner company on the button, and the
same exact-product rules used for other ticket partners. No application
or partner contact was made.
