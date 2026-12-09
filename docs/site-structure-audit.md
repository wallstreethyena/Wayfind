# GoWayfind site structure audit (2026-12-09)

Source: every URL in https://www.gowayfind.com/sitemap.xml (2,251) crawled as server rendered HTML by `scripts/audit-site-structure.mjs`, cross checked against repo routes and `lib/placeSlugs.generated.js`. Crawled URL list: `docs/site-structure-urls.txt`. Copy rules and real entity checks: `node scripts/check-site-structure-copy.mjs`. "Contextual" links exclude the 48 nav and footer targets that appear on more than half of all pages.

## 1. Summary

1. Mapped 2,251 live pages: 1,107 place cards, 848 event pages, 144 guides, 89 city pages, 43 category pages and 20 other pages; every sitemap URL returned HTTP 200.
2. Guides almost never link to place cards: 325 venue mentions on 90 guide pages had no link to an existing card, and the theme park and Christmas compare pages linked to zero place cards.
3. Found 12 broken internal link targets on 22 pages (8 dead event slugs in the fall guide, 4 dead event URLs on city lists), 24 internal targets that answer with a 308 redirect, and 173 event pages with no inbound link at all.
4. Shipped every high impact fix: the fall guide's dead links, 71 verified venue links in guide prose on 25 guides, curated trip cross links for the theme park and holiday cluster, and a full upcoming events directory.
5. Medium and low items stay here for later: redirect hops, duplicate event rows (owner data call), stale Ticketmaster links, out of season orphans, and 10 new guide pages.

## 2. Issues

| page | issue | fix | impact |
|---|---|---|---|
| /guides/florida-fall-festivals-2026 | Links to 8 event pages that return 404 (gallaghers-pumpkins-2026, fox-squirrel-maze-2026, great-scott-fall-fest-2026, fruitville-grove-pumpkin-2026, fantasy-fest-2026, gatorland-ghosts-goblins-2026, screamageddon-2026, howl-o-scream-tampa-2026); the event rows were never created | SHIPPED: dead hrefs removed (cards fall back to the official event URL); Gatorland now links /places/gatorland-orlando | high |
| /guides/things-to-do-orlando-not-theme-parks (and 39 more guides) | 137 verified venue names in guide copy have an existing place card but no link (Tampa Bay History Center 4, St. Armands Circle 4, ICON Park 4, Florida Railroad Museum 3) | SHIPPED: the first prose mention per page links to the venue card (71 links on 25 guides, measured on the production build); wrong city cards, chains and generic names excluded by hand; Venice Beach removed because its card's place id resolves to California | high |
| /compare/busch-gardens-vs-seaworld | Dead end: compares two parks and links to neither park's place card | SHIPPED: trip cross links to both park cards and Adventure Island | high |
| /compare/busch-gardens-vs-seaworld-christmas | Links both holiday event pages but no place card, and not Christmas Lane | SHIPPED: links to both park cards and Christmas Lane | high |
| /guides/seaworld-orlando-christmas-celebration-2026 | Dead end for places: zero place card links | SHIPPED: links to the SeaWorld card, Christmas Lane and the holiday compare page | high |
| /guides/plant-city-christmas-2026 | Dead end for places and only 1 contextual inbound link | SHIPPED: links to Christmas Lane, Christmas Town and SeaWorld Christmas | high |
| /florida-events | 173 event pages (150 dated 2027) have zero inbound links; index rails stop at 9 rails of 8 cards | SHIPPED: an "Every upcoming event" directory grouped by month below the rails | high |
| /places/busch-gardens-and-the-new-lions-and-hyena-ridge | Busch Gardens card had one contextual inbound link and nothing pointing at the water park next door | SHIPPED: trip cross links both ways with /places/adventure-island | high |
| /guides/best-hotels-near-magic-kingdom | 60 of the 131 linkable mentions sit in headings, ticket offer card titles or visit plan blocks, and 6 more sit on the fall guide route and field article guides, none of which run the prose linker | Extend the linker to the field article template, the fall guide and visit plan copy; keep offer titles plain | medium |
| /florida-events/christmas-lane-plant-city-2026 | Duplicate event row /florida-events/christmas-lane-plant-city-2026-christmas splits the same event across two URLs (same pattern: brandon parade, pinellas park parade, charlotte county parade, christmas near the beach, Dunedin holiday parade, Sarasota Ballet Nutcracker Venice, Stock Island boat parade, now snowing, Jupiter luminary nights) | Owner decision: merge duplicate wf_events rows and 308 the loser (production data) | medium |
| /guides | 24 internal targets answer 308 (things-to-do-in-*-florida guides, retired 2026 holiday guide slugs, /beaches/orlando, /beaches/parrish) across 148 links on 89 pages | Point links at the final URL from lib/seoRedirects.js | medium |
| /events/bradenton/this-month | City list pages link to 4 dead event URLs (3 Ticketmaster, 1 library calendar) from 21 pages, for example dinosaur-world-live--tm_Z7r9jZ1A7PoAJ | Drop list rows whose source event no longer resolves before render | medium |
| /places/adventure-island | Real card (HTTP 200) but noindex and not in the sitemap, so new links help visitors more than search | Owner decision: index the card or leave it noindex | medium |
| /guides/seaworld-orlando-christmas-celebration-2026 | Near duplicate of /florida-events/seaworld-orlando-christmas-celebration-2026 (same H1, same intent) | Give the guide a distinct H1, or merge | medium |
| /things-to-do/siesta-key | Geographic dilution with /florida/siesta-key (same for lakewood-ranch, longboat-key, anna-maria-island) | Pick one hub per town and cross link the other as a subsection | medium |
| /guides/tampa-restaurants | Overlaps /restaurants/tampa (same for sarasota, orlando, miami restaurant guides) | Link each guide to its city list and differentiate the intent | low |
| /fall-in-florida | No inbound links at all (also /halloween-in-florida); out of season | Link from /florida-events during the fall window next year | low |
| /guides/swim-with-manatees-crystal-river | Linked only from the footer, never from body copy (same for 8 other footer guides) | Link from related guides such as /guides/florida-manatee-season-2026 | low |

## 3. Cross links

| from | to | anchor | reason | impact |
|---|---|---|---|---|
| /places/busch-gardens-and-the-new-lions-and-hyena-ridge | /places/adventure-island | Adventure Island water park next door | Across the street from Busch Gardens in Tampa. It is seasonal, so confirm it is open before you plan both (SHIPPED) | high |
| /places/busch-gardens-and-the-new-lions-and-hyena-ridge | /compare/busch-gardens-vs-seaworld | Busch Gardens or SeaWorld for your park day | The other big animal theme park choice on a Tampa and Orlando trip (SHIPPED) | high |
| /places/busch-gardens-and-the-new-lions-and-hyena-ridge | /florida-events/busch-gardens-christmas-town-2026 | Christmas Town at Busch Gardens | The park's holiday nights, for a December visit (SHIPPED) | high |
| /places/adventure-island | /places/busch-gardens-and-the-new-lions-and-hyena-ridge | Busch Gardens Tampa Bay across the street | Same area, same trip: the theme park next to the water park (SHIPPED) | high |
| /places/seaworld-orlando | /compare/busch-gardens-vs-seaworld | SeaWorld or Busch Gardens compared | The day trip alternative about 75 minutes west in Tampa (SHIPPED) | high |
| /places/seaworld-orlando | /guides/seaworld-orlando-christmas-celebration-2026 | SeaWorld Christmas Celebration guide | What the park's holiday nights add in December (SHIPPED) | high |
| /compare/busch-gardens-vs-seaworld | /places/busch-gardens-and-the-new-lions-and-hyena-ridge | Busch Gardens Tampa Bay place card | Hours, location and details for the Tampa park (SHIPPED) | high |
| /compare/busch-gardens-vs-seaworld | /places/seaworld-orlando | SeaWorld Orlando place card | Hours, location and details for the Orlando park (SHIPPED) | high |
| /compare/busch-gardens-vs-seaworld | /places/adventure-island | Adventure Island water park in Tampa | The seasonal water park across the street from Busch Gardens, for a second day when it is open (SHIPPED) | high |
| /compare/busch-gardens-vs-seaworld-christmas | /places/busch-gardens-and-the-new-lions-and-hyena-ridge | Busch Gardens Tampa Bay place card | Hours, location and details for the Tampa park (SHIPPED) | high |
| /compare/busch-gardens-vs-seaworld-christmas | /places/seaworld-orlando | SeaWorld Orlando place card | Hours, location and details for the Orlando park (SHIPPED) | high |
| /compare/busch-gardens-vs-seaworld-christmas | /florida-events/christmas-lane-plant-city-2026 | Christmas Lane in Plant City | A holiday light show in Plant City, between Tampa and Orlando (SHIPPED) | high |
| /guides/seaworld-orlando-christmas-celebration-2026 | /places/seaworld-orlando | SeaWorld Orlando place card | Hours, location and details for the park itself (SHIPPED) | high |
| /guides/seaworld-orlando-christmas-celebration-2026 | /florida-events/christmas-lane-plant-city-2026 | Christmas Lane in Plant City | Holiday lights on the I 4 drive between Orlando and Tampa Bay (SHIPPED) | high |
| /guides/seaworld-orlando-christmas-celebration-2026 | /compare/busch-gardens-vs-seaworld-christmas | SeaWorld or Busch Gardens at Christmas | Helps pick one holiday park night (SHIPPED) | high |
| /guides/plant-city-christmas-2026 | /florida-events/christmas-lane-plant-city-2026 | Christmas Lane dates and details | The headline light show in Plant City (SHIPPED) | high |
| /guides/plant-city-christmas-2026 | /florida-events/busch-gardens-christmas-town-2026 | Christmas Town at Busch Gardens | Tampa's theme park holiday night, about 30 minutes west (SHIPPED) | high |
| /guides/plant-city-christmas-2026 | /guides/seaworld-orlando-christmas-celebration-2026 | SeaWorld Christmas Celebration in Orlando | The Orlando holiday park night, about an hour east (SHIPPED) | high |
| /guides/florida-theme-park-christmas-2026 | /compare/busch-gardens-vs-seaworld-christmas | Busch Gardens or SeaWorld at Christmas | Side by side for the two animal park holiday events (SHIPPED) | high |
| /guides/florida-theme-park-christmas-2026 | /guides/plant-city-christmas-2026 | Plant City Christmas for a quieter night | Small town lights between the Tampa and Orlando parks (SHIPPED) | medium |
| /guides/orlando-in-the-rain | /guides/tampa-bay-rainy-day | Rainy day ideas around Tampa Bay | Same weather problem for the Tampa half of the trip (SHIPPED) | medium |
| /guides/tampa-bay-rainy-day | /guides/orlando-in-the-rain | Rainy day ideas in Orlando | Same weather problem for the Orlando half of the trip (SHIPPED) | medium |
| /guides/tampa-riverwalk-guide | /places/the-tampa-riverwalk | Tampa Riverwalk place card | The guide's own subject has a card the guide never links | medium |
| /places/the-florida-aquarium | /guides/tampa-bay-rainy-day | Indoor ideas for a rainy Tampa day | The aquarium is the anchor stop of that guide | medium |
| /places/crayola-experience-orlando | /guides/orlando-in-the-rain | More indoor stops in Orlando | Families at Crayola are already planning around weather | medium |
| /places/kennedy-space-center-visitor-complex | /guides/bioluminescence-kayak-tour-space-coast | Night kayak tours on the Space Coast | Same coast, same trip: a day at the space center then an evening paddle | medium |
| /guides/florida-manatee-season-2026 | /guides/swim-with-manatees-crystal-river | Swim with manatees in Crystal River | The in water version of the same winter trip | medium |
| /guides/swim-with-manatees-crystal-river | /guides/weeki-wachee-kayak-mermaids-guide | Kayak Weeki Wachee the same weekend | About 40 minutes apart on US 19 along the Nature Coast | medium |
| /compare/disney-world-vs-universal-orlando | /places/universal-epic-universe | Universal Epic Universe place card | The newest park in the comparison has its own card | medium |
| /places/the-dali-museum | /places/the-ringling-sarasota | The Ringling in Sarasota | Two major Gulf Coast art museums an hour apart | low |
| /guides/sarasota-rainy-day | /places/mote-science-education-aquarium-mote-sea-sarasota | Mote SEA aquarium in Sarasota | An indoor family stop the rainy day guide leaves out | low |

## 4. New guide pages

| title | search phrase | included cards | reason | impact |
|---|---|---|---|---|
| Florida springs day trips from Orlando and Tampa | springs day trip from orlando | /places/blue-spring-state-park-orange-city, /places/kelly-park-rock-springs, /places/homosassa-springs-wildlife-state-park, /places/paddle-the-weeki-wachee-river-reserve-ahead | Evergreen trip with no springs page today; the cards sit unlinked across separate guides | high |
| Free things to do in Tampa | free things to do in tampa | /places/ballast-point-park, /places/the-tampa-riverwalk, /places/armature-works-the-north-anchor, /places/sparkman-wharf-and-water-street-tampa | High demand budget query with low upkeep; only free entry cards belong on it | high |
| Kids science day in Tampa Bay | kids museums tampa bay | /places/the-florida-aquarium, /places/glazer-childrens-museum-tampa, /places/zootampas-florida-waters-expansion, /places/the-bishop-museum-of-science-and-nature-bradenton, /places/mote-science-education-aquarium-mote-sea-sarasota | Clear family intent, kept distinct from the rainy day guide that shares two cards | medium |
| Theme park day trips from Tampa | theme park day trip from tampa | /places/busch-gardens-and-the-new-lions-and-hyena-ridge, /places/adventure-island, /places/seaworld-orlando, /places/universal-epic-universe, /places/holidays-at-universal-orlando, /places/gatorland-orlando | Strong trip value on the cluster this PR links; seasonal cards add upkeep | medium |
| Bradenton nature preserves and parks | bradenton nature preserves | /places/perico-preserve-bradenton, /places/palma-sola-botanical-park-bradenton, /places/de-soto-national-memorial-bradenton, /places/lake-manatee-state-park-bradenton, /places/g-t-bray-park-bradenton | Low demand but near zero upkeep; overlaps the Robinson Preserve guide on three cards | medium |
| Space Coast day trip from Orlando | space coast day trip from orlando | /places/kennedy-space-center-visitor-complex, /places/playalinda-beach | Joins the space center card to the beach and night paddle guides on the same coast; thin at two cards | medium |
| Gulf Coast state park beaches | gulf coast state park beaches | /places/honeymoon-island-state-park, /places/lovers-key-state-park-bonita-springs, /places/delnor-wiggins-pass-state-park, /places/st-andrews-state-park-and-the-jetties | Park beaches with fees and hours worth knowing; competes with the beach hubs | low |
| Downtown Orlando beyond the parks | downtown orlando things to do | /places/lake-eola-park, /places/orlando-science-center, /places/orange-county-regional-history-center, /places/east-end-market-orlando, /places/harry-p-leu-gardens-orlando | Downtown and the neighborhoods just north, a short drive apart; four cards already sit on two guides | low |
| Sarasota arts evening | sarasota arts and theater | /places/van-wezel-performing-arts-hall-sarasota, /places/florida-studio-theatre-sarasota, /places/sarasota-art-museum, /places/the-ringling-sarasota | Evening plan, but three cards are in the rainy day guide and it meets the culture hub | low |
| Holiday lights along I 4 from Tampa to Orlando | holiday lights tampa to orlando | /florida-events/christmas-lane-plant-city-2026, /florida-events/busch-gardens-christmas-town-2026, /florida-events/seaworld-orlando-christmas-celebration-2026, /florida-events/tampa-bay-festival-of-lights-dover-2026, /florida-events/kissimmee-festival-of-lights-2026, /florida-events/lights-at-lake-eola-2026 | Every target ends by early January and it overlaps the drive thru lights hub and lights index | low |
