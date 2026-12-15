# 2026-12-15 events and Hotel Ranola

No SQL. Nothing here is an inventory row, and `photo_url` on places was not written.

## Events

Empty event cards use an existing inventory place when the venue name and the event city match that place and the pins are within 0.25 miles. The map is `lib/eventGridVenuePhoto.js`. A parade, a crawl, a citywide event, or a Christmas card is not in the map.

Two venues are not inventory rows. Their cards use a hosted photograph of that venue:

- Raymond James Stadium, Tampa. Aerial of the stadium, 28 February 2021, Devin Morris, CC BY-SA 4.0. Commons file Raymond James Stadium Aerial (2).jpg. Credit on the card: Devin Morris / CC BY-SA 4.0.
- Florida Railroad Museum, Parrish. The museum's own locomotives, including the engine lettered Florida Railroad Museum, from frrm.org. Credit on the card: Florida Railroad Museum.

## Hotel Ranola

The door at 118 Indian Place, from the hotel's own site as saved by the Internet Archive (2014). The live hotelranola.com domain did not serve the hotel. The file is `public/place-photos/batch-2026-12-15-hotels/hotel-ranola/door.jpg` and `lib/ownedHotels.json` points `photo_url` at it. No new hotel row.

The other five Sarasota rows with no place id stay on the branded card. Their reasons are in the pull request.
