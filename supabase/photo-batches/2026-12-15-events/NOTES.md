# 2026-12-15 events and Hotel Ranola

No SQL. Nothing here is an inventory row, and `photo_url` on places was not written.

## Events

Empty event cards use an existing inventory place when the venue name and the event city match that place and the pins are within 0.25 miles. The map is `lib/eventGridVenuePhoto.js`. A parade, a crawl, a citywide event, or a Christmas card is not in the map.

Two venues are not inventory rows. Their cards use a hosted photograph of that venue:

- Raymond James Stadium, Tampa. Aerial of the stadium, 28 February 2021, Devin Morris, CC BY-SA 4.0. Commons file Raymond James Stadium Aerial (2).jpg. Credit on the card: Devin Morris / CC BY-SA 4.0.
- Florida Railroad Museum, Parrish. The museum's own locomotives, including the engine lettered Florida Railroad Museum, from frrm.org. Credit on the card: Florida Railroad Museum.
- Roser Church, Anna Maria. The church from the water, from roserchurch.com. The flea market flyer was mostly type, so it was not used.
- Frameworks Oyster Fest at Tabellas, from the organizer's event page.
- Spirit of the Buffalo Pow Wow at International Market World, from the organizer's site.
- Mount Dora Arts Festival booths, Paul Morris, from the festival site.
- Pine Island Chamber mullet toss, from the chamber's Islandfest page.
- Apopka Art and Foliage Festival at Kit Land Nelson Park, from the festival site.
- Camping World Stadium exterior, Alex Hendricks, 1 January 2015, CC BY-SA 4.0. Commons file Citrus Bowl Exterior.jpg.
- Hard Rock Stadium bowl, Gatorfan252525, CC BY-SA 4.0. Commons file of the stadium during a Dolphins game. The name is on the building.
- Coconut Grove Arts Festival on the waterfront, from cgaf.com.

Forks and Corks at The Ringling uses the existing Ringling museum place, which already has a stored photo. No new row.

Flagler Credit Union Stadium in Boca Raton uses a night photograph of that bowl, with ATLANTIC on the field. Quintin Soloviev, CC BY 4.0. Commons file FAU Stadium (Boca Raton, FL).jpg. The Mizner Park street photograph was not the amphitheater, so it was left off. Pioneer Museum files on Commons are the Florida City museum, not the Dade City museum.

German American Society of Tampa Bay, Pinellas Park. Their own evening photograph of the grounds, with the society sign on the maypole. The Florida Sand Music Ranch site published a collage and festival posters, which were left off.

Listing pages that published only a logo, a text flyer, a banner of type, or a performer portrait were not used. England Brothers Park, Waterfront Park in Clermont, and Rolling Waves Brewing still have no free stored photo and no official photograph that cleared the size bar.

## Hotel Ranola

The door at 118 Indian Place, from the hotel's own site as saved by the Internet Archive (2014). The live hotelranola.com domain did not serve the hotel. The file is `public/place-photos/batch-2026-12-15-hotels/hotel-ranola/door.jpg` and `lib/ownedHotels.json` points `photo_url` at it. No new hotel row.

The other five Sarasota rows with no place id stay on the branded card. Their reasons are in the pull request.
