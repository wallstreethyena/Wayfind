# Fix pack: Low Tide Tours Tiki Boat (ChIJ8WChFPpDw4gRlTk4BsAZG-Y)

Not run. No database writes made.

Card: Sarasota County, lat 27.2202 lng -82.5153 (south Sarasota near Siesta Key). Batch 2026-11-30-deep-w39 gave it 5 photos, all copied from lowtidetours.com, which covers several Low Tide Tours locations.

Evidence (original_url in signals.photo_gallery, file names written by the operator):
* Photo 1 (cover, of_e9c805fb25cb0ac4.jpg): Lido-Longboat-Key-Make-It-A-Double. Sarasota area. KEPT.
* Photo 2 (of_d3337577589a56f0.jpg): Make-It-A-Double-Sarasota. KEPT.
* Photo 3 (of_7b36d8b6be3568e3.jpg): Panama-City-Beach-Public-Charter. Panama City Beach, about 300 miles away. REMOVED.
* Photo 4 (of_5dd9813aae5b403a.jpg): Make-It-A-Double-Cortez AMI. Cortez and Anna Maria Island, Manatee County. REMOVED.
* Photo 5 (of_340674eec81b9c7d.jpg): imgi_7_Parasail-Low-Tide-3. No location in the name, so not proven to be Sarasota. REMOVED by decision relayed from Gabe's review, Dec 13 2026.

After the fix the card has 2 photos, same cover. photo_url stays empty, so the Google fallback is unchanged.
I matched the live gowayfind.com files to these source images by hash on Dec 13. The removed JPEG files stay in the repo; only the database references change.

Files: apply.sql (sets the 2 kept photos, guarded on the exact snapshot), undo.sql (restores the exact 5 photo snapshot, guarded on the fixed values), live_snapshot.json (the SELECT result, reconfirmed unchanged at 9:01 AM ET).
