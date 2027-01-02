# data/open-place-facts.json: how it is made

Free basic facts for place cards (street, town, zip, phone, website, the park a place stands
inside). No Google content, no paid call. Run it a few times a year, in an empty work folder:

1. Export `wf_inventory` (open, not excluded) to `inventory.psv`, `~` between fields, in this order:
   place_id, name, lat, lng, category, primary_type, metro, locality, postal_city, then anything.
2. `python3 pull_overture.py places` and `python3 pull_overture.py land_use` (Overture Maps, public
   bucket, Florida box only). Needs pyarrow, requests, shapely.
3. `python3 match.py`: same name within 300 m, or the shorter name opening the longer one within 75 m.
4. `python3 park_outlines.py`: which places stand inside a ticketed park (OpenStreetMap outlines,
   20 m inside the edge so a gate shop never counts).
5. `python3 build.py`, `python3 towns.py`, `python3 build.py` again (the second pass adds the town
   nine close neighbours agree on, for places with no match of their own).
6. Copy `open-place-facts.json` to `data/` and run `node scripts/test-place-card-has-info.mjs`.

A website is kept only when its address carries the venue's own name or is a public agency's page.
Hotel websites are left out (the card offers rates), and so is every Disney address. The website
button still needs /api/outbound/verdict to read the page first.

Licences: Overture places CDLA-Permissive-2.0 (overturemaps.org), park outlines ODbL
(openstreetmap.org/copyright). Both are named in the file itself.
