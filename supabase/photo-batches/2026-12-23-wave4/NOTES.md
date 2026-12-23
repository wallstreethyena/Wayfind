# Wave 4 notes

Not applied to Supabase. `photo_url` is not written.

Kept after visual inspection:
- 4 empty Florida place cards, 6 photos
- 25 upcoming Florida event cards

## Place cards

1. Santoro's Pizzeria, Tampa
2. Station House BBQ, Tampa
3. Kenikkei, Orlando
4. Kaseya Center, Miami

## Event cards

1. ILUMINA, Mounts Botanical Garden
2. Jim Brickman, Saenger Theatre Pensacola
3. Jen Kramer's Magical Holiday Show, Florida Theatre
4. Jim Gaffigan, VyStar Veterans Memorial Arena
5. Jim Gaffigan, Pensacola Bay Center
6. A Drag Queen Christmas, Florida Theatre
7. Straight No Chaser, Florida Theatre
8. TaxSlayer Gator Bowl, EverBank Stadium
9. Popcaan New Year's Eve, Amerant Bank Arena
10. The Wiz, Saenger Theatre Pensacola
11. Jerry Seinfeld, Saenger Theatre Pensacola
12. 30A Songwriters Festival
13. Boca Raton Beer Wine and Spirits Fest, Mizner Park
14. Kumquat Festival, Dade City
15. Hilton Grand Vacations Tournament of Champions, Lake Nona
16. Pensacon, Pensacola Bay Center
17. Publix Gasparilla Distance Classic, Bayshore Boulevard
18. Cadillac Championship, Trump National Doral
19. Sun Belt basketball championships, Pensacola Bay Center
20. Festival of the Arts BOCA, Mizner Park
21. THE PLAYERS Championship, TPC Sawgrass
22. Mobil 1 Twelve Hours of Sebring
23. Spring Garden Festival, Kanapaha Botanical Gardens
24. Florida Folk Festival, Stephen Foster Folk Culture Center
25. Sarasota International Dragon Boat Festival, Nathan Benderson Park

Rejected:
- Casa Origen Farm Kitchen: the scraped site was Cowork Casa Origen in Providencia, Chile, not the St. Petersburg restaurant.
- Silver Moon Drive-In: blue overlay and a clapperboard that is not the venue.
- Sushi Song: logo watermark on the sashimi photo.
- Sykes Family Farms: family snapshots, not an editorial venue photo.
- Ploy Thai: source photo is 1600x700, too short for a 1280x853 crop without upscaling.
- Hoggetowne Medieval Faire: official photos carry a photographer watermark.
- Gainesville Raceway aerial: hazy, drag strip barely readable.
- Pioneer Florida Museum interior: a person is the subject.
- Spirit of the Suwannee entrance: the sign is the subject.
- Mallory Square file downloaded earlier showed a house, and Red Shoe Drop is at Bourbon St Pub, not Mallory Square.
- Baytowne Wharf official photos: people walking the street, not the venue or the ice rink.
- Cathedral Festival cross: portrait frame that a landscape crop would lose.
- Mizner Park street photo: the amphitheater is not in frame. Boca events reuse the existing Mizner Park fountain cover.
- Mounts Botanical Garden MBG4.JPG: orange cone and a white tarp in the garden bed.
- Mounts Botanical Garden entrance photo: readable gate signs.
- Mainsail Art Festival: Vinoy Park already has stored place photos.
- Mount Dora Arts Festival, Coconut Grove Arts Festival, and Raymond James Stadium events: already covered on main.

Skipped the 13 daily-sweep slots and every card on draft PR #3782.

Undo path: `supabase/photo-batches/2026-12-23-wave4/undo.sql`.
