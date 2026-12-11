# Reserve concierge contract (PR #2416)

Claude is the concierge. Providers are plumbing.

## Lanes
| kind | provider id | when | availability | create |
|---|---|---|---|---|
| instant | `wayfind_direct` | active partner, `booking_mode='instant'` | real slots from `wf_reserve_slots` | `wf_reserve_book` → status `confirmed` |
| request | `wayfind_request` | active partner, `booking_mode='request'` | none (never claimed) | `wf_reserve_request` → status `requested`; restaurant answers on `/reserve/manage/<token>` |
| handoff | `opentable_handoff` | active verified `wf_reserve_platform_links` row | none (never claimed) | not possible: returns `HANDOFF_ONLY` + `/api/reserve/go?...` URL |
| api | `opentable_api` | NEVER selected unless `RESERVE_OPENTABLE_API=on` AND credentials exist (they do not) | throws `NOT_ENABLED` | throws `NOT_ENABLED` |
| none | `none` | everything else | none | `NO_PROVIDER` |

The `none` lane has one extra step before the "I can't book" answer, in this order: (1) a known booking page (`lookupLiveBrowserTarget`), (2) the booking page finder, (3) the existing answer. Both (1) and (2) need the live browser configured (`BROWSERBASE_*`).
| phone_request | `phone_request` | `RESERVE_PHONE_ENABLED=1`, place id on `RESERVE_PHONE_ALLOWLIST` (empty by default), and a verified row in `wf_reserve_phone_places` | none (never claimed) | only when the guest taps Confirm: at most one outbound call, outcome `confirmed` / `declined` / `alternative_offered` / `needs_guest` / `failed` |

## Phone request (draft)

OpenTable declined a Wayfind integration, and there is no online booking API for these restaurants. Santa can offer to call a restaurant that has a verified public phone. The call is not placed when the card appears. It is placed only when the guest taps Confirm.

The assistant's first sentence is: "This is an automated assistant calling for Wayfind on behalf of a guest." It asks for the date, time, and party under the guest's first name and last initial. It may accept one other time only inside the guest's window. It never gives a card, never agrees to a deposit or a fee, and never claims to be a person. Voicemail, an automated menu it cannot finish, a hold longer than 45 seconds, or a request for payment ends the call as `needs_guest`.

Florida is a two party consent state. Calls are not recorded. The database stores a structured outcome and a short summary, not audio and not a transcript.

A confirmed phone request is shown as "The restaurant confirmed by phone." It is never shown as "Booked."

The voice seam is Twilio ConversationRelay, on the same Twilio account as booking texts. ElevenLabs Conversational AI was not used: it would add a second account and a prompt that the tests could not lock. Tests use fake telephony and a fake transcript. Nothing in the test suite places a real call.

Texting the guest reuses the kind names `request_received`, `request_accepted`, and `request_declined`, and stays behind `RESERVE_SMS_ENABLED`. Those kinds are not on the notifications table yet, so the hook does not send.

New calls also require `RESERVE_PHONE_KILL` unset, `RESERVE_PHONE_MAX_PER_HOUR`, `RESERVE_PHONE_FROM_NUMBER`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `RESERVE_PHONE_RELAY_URL`, and `RESERVE_PHONE_CALLBACK_BASE`. The callback base has no default: set it to the https origin that should receive status and the outcome, including a preview origin. The relay process is `node scripts/reserve-phone-relay/server.mjs` (see `scripts/reserve-phone-relay/README.md`). It can sit behind a tunnel such as cloudflared.

`RESERVE_PHONE_DRY_RUN_TO`, an E.164 number, sends the outbound call to that number instead of the restaurant. The synthetic place id `wf-phone-dry-run` is allowed only while that number is set, so a dry run does not need a production phone row and is not blocked by an OpenTable lane. Business hours are not applied during a dry run. The audit line does not store the dry run number.

## Provider interface (`lib/reserveProviders/`)
Every provider exports an object with `id`, `kind` and these async methods (all return plain objects, never throw except `opentable_api`):
- `searchAvailability({ placeId, date, partySize })` → `{ ok, verified: boolean, times: string[] | null }` (`times` is `HH:MM`, only when `verified`)
- `createReservation({ placeId, userId, date, time, partySize, guestName, note, phone, phoneConsent, idempotencyKey })` → `{ ok: true, booking }` | `{ ok: false, code, handoffUrl? }`
- `cancelReservation({ bookingId, userId })` → `{ ok, booking? , code? }`
- `modifyReservation(...)` → `{ ok: false, code: "NOT_SUPPORTED" }` until a modify RPC exists (manage = cancel + rebook)
- `getReservation({ bookingId, userId })` → `{ ok, booking? }`

`createProviderRegistry({ repository, env })` → `{ forPlace(placeId) → Promise<provider> }`. All existing handlers (`slots`, `book`, `cancel`, `path`) route through it.

## Concierge endpoint: `POST /api/reserve/concierge`
Same-origin JSON. Signed-in optional (anonymous gets a `signin` card when it would book).

Request:
```json
{ "messages": [{ "role": "user", "content": "Book Wayfind Test Kitchen tomorrow around 7 for four" }],
  "context": { "placeId": "optional place the user is looking at", "hasGuestName": true },
  "state":   { "placeId": null, "date": null, "time": null, "partySize": null } }
```
The optional `hasGuestName` flag means the guest entered a name for this reservation only. The browser sends the actual name to the booking endpoint on Confirm.
Response (`ok: true` always unless a 4xx input error):
```json
{ "ok": true,
  "say": "I found 6:45 PM, 7:00 PM and 7:15 PM for 4 tomorrow at Wayfind Test Kitchen. Which one?",
  "state": { "placeId": "wf-test-kitchen", "restaurantName": "Wayfind Test Kitchen", "lane": "instant", "date": "2026-11-14", "time": "19:00", "partySize": 4 },
  "missing": [],
  "card": { "type": "times", "date": "2026-11-14", "partySize": 4, "options": [{ "time": "18:45", "label": "6:45 PM" }] },
  "profile": { "hasName": true, "hasPhone": true, "display": "Gabriel P." } }
```
`card.type` is one of:
- `times` — real open times (instant only). The guest selects a time and taps Confirm. The client posts `{ placeId, date, time, partySize, idempotencyKey }` to `/api/reserve/book` and includes a one-time guest name if entered. The server can use a saved booking profile otherwise.
- `request` — `{ date, time, partySize }`; button "Send request" → same `/api/reserve/book` call; server routes to `wf_reserve_request`.
- `handoff` — `{ url: "/api/reserve/go?placeId=..&date=..&time=..&party=..", label: "Open <name> on OpenTable", sentTime }`. Never says booked. When the booking agent is switched on (three flags, all off by default), the same turn also offers `agent_offer`, which carries this handoff card inside it. The handoff stays. The agent never replaces it.
- `agent_offer` — only when the lane is `opentable_handoff` and the agent switches are on. The guest taps "Fill it in for me" which posts `/api/reserve/agent/start`. The model still does not book.
- `profile` — `{ needs: ["name"] }`; client shows first/last name (+ optional mobile) and a "Save for future bookings" checkbox, PUTs `/api/reserve/profile` when checked, then resends the turn.
- `signin` — the user must sign in to book on Wayfind.
- `choose` — `{ restaurants: [{ placeId, name, address }] }` (ambiguous name).
- `live_browser` — `{ placeId, restaurantName, targetUrl, provider, date, time, partySize, contact }`. The guest opens the restaurant's own Resy, Tock, SevenRooms or Toast page inside the Wayfind sheet and picks a time there. Never says booked or available. It comes from a known page, or from the booking page finder below.
- `handoff` may carry `embed: false` (link only, no form in the chat) and otherwise embeds OpenTable's own reservation form through `/api/reserve/go`.
- `alternatives` — `{ picks }` from `findTables` when the restaurant is full or has no provider.
- `null` — just a question (missing date/time/party) or a final message.

Rules:
- The model only EXTRACTS intent (`restaurant`, `again`, `date`, `time`, `partySize`, `note`). It never sees name, phone, email, user id, booking ids or tokens; it gets `profile` booleans only.
- Every availability or booking sentence in `say` is written by the server from database results. The model's text is used only to ask for missing information.
- "it", "again", "same place" → the user's most recent booking (`listAllUserBookings`), reusing its party size and time unless the user gives new ones.
- Booking happens ONLY from a structured user tap posting to `/api/reserve/book`, never from model output.
- Degraded (AI blocked, breaker open, unparseable) → deterministic parser fallback, still `ok: true`.

## Booking page finder (`lib/bookingPageFinder.js`, the `none` lane)
Off unless `BOOKING_PAGE_FINDER_ENABLED=1`. Off means today's behavior byte for byte: no cache read, no paid call.
- **The model only nominates.** One OpenAI Responses web search (same path and model as `lib/localTrends.js`, via `paidOpenAiWebSearch`) is asked for the restaurant's own reservation page and answers `{"url": string|null}`. Its output and the web are untrusted data.
- **The code decides** (`acceptBookingUrl`, pure): https only; host is resy.com, exploretock.com, sevenrooms.com, toasttab.com (reservations pages only) or opentable.com; tracking params stripped; the restaurant's significant name tokens must be in the URL slug; Resy (`/cities/<city>/venues/<slug>`) and OpenTable (`/r/<slug>`) must also match the restaurant's city or metro. Unsure means reject.
- **Spend:** own ledger SKU `openai_booking_page_finder`, cap `BOOKING_PAGE_FINDER_MONTHLY_CAP` (default 300, a bad value means 0). `WAYFIND_GATE` open or free, `OPENAI_MONTHLY_REQUEST_CAP`, the OpenAI breaker and a readable ledger must all allow it. Billing or quota failures trip the breaker and never retry.
- **Cache:** `wf_reserve_booking_pages` (service role only, RLS on). One lookup per restaurant. Not found is rechecked after 30 days; a provider error after 1 day. A cache that cannot be read (for example the table is not applied yet) means NO paid call.
- **Answer:** a found Resy, Tock, SevenRooms or Toast page becomes the `live_browser` card (`I found <name>'s booking page on <provider>. I can open it right here inside Wayfind. Check it is the right place, then pick your time.`). Resy gets `?date=YYYY-MM-DD&seats=N`; other platforms are passed unchanged. A found OpenTable page (`/r/<slug>`, no verified restaurant id) becomes a `handoff` card marked `embed: false` (`I found <name> on OpenTable. Tap below to see its open times and book. Check it is the right place first.`): the link is `/api/reserve/go`, which reads the saved page (`cacheOnly`, never a paid lookup) and redirects to it with `?covers=N&dateTime=YYYY-MM-DDTHH:MM`, `resolver_path: opentable_profile`. OpenTable refuses to show that page inside another site, so only a verified id (`wf_reserve_platform_links`) gets the form embedded in the chat.
- Locked by `scripts/test-booking-page-finder.mjs`.

## Booked card (client)
`Booked. Wayfind Test Kitchen, Friday at 7:15 PM for 4.` + confirmation code, Add to itinerary, Directions, Add to calendar, Cancel. Request: `Request sent to <name> for Friday at 7:15 PM for 4. We'll show their answer in My reservations.`

## Manage (restaurant)
`POST /api/reserve/manage` `{ token, bookingId, action: "accept" | "decline", reason? }` → `wf_reserve_respond_request`. `GET` lists `requested` rows too.
