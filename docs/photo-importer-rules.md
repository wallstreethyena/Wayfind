# Automatic photo importer rules

An automatic importer may attach a photo to a place or an event only when every rule below holds. Name plus tags is never enough. The Hub Bar in Tampa must not receive a Bronx street photo titled "The Hub Bar".

These rules are enforced by `lib/photoImporterRules.js` (`assessAutomaticPhoto`). Openverse (including Flickr records it returns), Commons-direct, and the Wikipedia lead image used by the Commons importer all call that function before a photo is kept. The cron routes `app/api/cron/place-photos/route.js` and `app/api/cron/place-photos-openverse/route.js` only attach what those importers return. A weak answer is rejected and the reason is logged. It is never stored as a match.

(a) Location is proven by an EXIF or source geotag within 2 km of the place, or, for Commons, by a category or coordinate for that exact venue or that town. A verified Wikipedia article whose coordinates sit within 2 km counts as the venue coordinate.

(b) The title, description, categories, and tags do not name a different city, state, or country.

(c) A same-name place in another city is rejected. "The Hub Bar" geotagged in the Bronx, or tagged Bronx, is not The Hub Bar in Tampa.

(d) Quality: at least 1000 px wide; the text does not mark faces, children, a watermark, an overlay, a stock house, or an AI image as the subject; the credit line has no email address and no dash, except the existing Commons attribution template (`Artist — license, via Wikimedia Commons`) and a license token such as `CC BY-SA`.

(e) When a dhash is known for the candidate and for a photo already on the card, Hamming distance 6 or less is a near duplicate and is rejected.

Google place-id photos and owner uploads are not name matches. They are not accepted by this function.
