# Food guide Instagram additions, December 1, 2026

- [Disney World Christmas food guide 2026](https://www.gowayfind.com/guides/disney-world-holiday-food-guide-2026)
- [Universal Orlando Christmas 2026](https://www.gowayfind.com/guides/universal-orlando-christmas-2026)

| Guide placement | Creator and post | Official Instagram embed response |
| --- | --- | --- |
| Disney · EPCOT · [Sunshine Seasons](https://www.gowayfind.com/guides/disney-world-holiday-food-guide-2026#booth-sunshine-seasons) | [@disneyforfoodies Reel](https://www.instagram.com/reel/DgP87pWRXYo/) | Instagram returned a Watch on Instagram handoff with no embedded video URL. The existing festival entry credits the creator beside the milkshake details. |
| Disney · Disney Springs · [Vivoli il Gelato](https://www.gowayfind.com/guides/disney-world-holiday-food-guide-2026#vivoli-affogato) | [@vivoliorlando Reel](https://www.instagram.com/reel/Dffb6_Whijs/) | The official embed includes the video. The guide opens the embed on tap. |
| Disney · Disney Springs · [Amorette’s Patisserie](https://www.gowayfind.com/guides/disney-world-holiday-food-guide-2026#amorettes-hot-cocoa-mickey) | [@disneyfoodblog carousel](https://www.instagram.com/p/DgXvAcIG5kw/) | The official embed contains all five slides. Slides 1 and 4 are videos. Slide 5 is a still of the display case with Hot Cocoa Mickey visible. The guide opens the complete carousel and identifies slide 5 in the stop details. |
| Universal · [California Grinch bonus](https://www.gowayfind.com/guides/universal-orlando-christmas-2026#california-grinch-bonus) | [@eatsbynatt Reel](https://www.instagram.com/reel/DgZCDLmxhBK/) | The official embed includes the video. The caption tags `@unistudios`, Universal Studios Hollywood. The clip belongs in the clearly labeled California section, outside the Orlando map, food entries and itineraries. |

The responses establish whether the official embeds carry the media. Playback in a visitor’s browser still depends on Instagram. The carousel embed returned the same five items in the same order when requested with `img_index=5`.

## Menu and location evidence

- Sunshine Seasons is in The Land pavilion at EPCOT. Disney lists the Snickerdoodle Milkshake with a spiced cookie and a snickerdoodle Bundt cake. The festival runs November 27 to December 30, 2026. The creator’s January 14 claim was omitted because it lacked independent confirmation. [Disney Parks Blog festival menu](https://disneyparksblog.com/wdw/disney-eats-foodie-guide-to-epcot-international-festival-of-the-holidays/)
- Vivoli’s original affogato pairs crema gelato with a shot of espresso. The Disney Springs menu also lists peppermint and gingerbread versions. The guide uses the shop in The Landing. [Vivoli menu](https://vivoliorlando.com/menu/) · [Shop location](https://touringplans.com/disney-springs/dining/vivoli-il-gelato)
- Amorette’s Hot Cocoa Mickey is a chocolate shell filled with spiced milk chocolate mousse and whipped ganache. Disney specifies November 10, 2026 through January 11, 2027. The bakery is in Town Center. [Disney Parks Blog holiday menu](https://disneyparksblog.com/wdw/disney-eats-foodie-guide-to-holidays-at-walt-disney-world-resort/) · [Bakery location](https://touringplans.com/disney-springs/dining/amorettes)
- Universal Studios Hollywood’s 2026 holiday program runs November 21, 2026 to January 3, 2027. The Reel is creator coverage from California. [Universal Studios Hollywood seasonal food announcement](https://media.universalparksusa.com/press-releases/universal-studios-hollywood-delivers-seasonal-treats-and-festive-merchandise-to-celebrate-holidays-beginning-this-saturday-november-21-and-running-daily-through-sunday-january-3/)

The Disney Springs Directions links use venue coordinates from the cited TouringPlans listings. Tips on the existing illustration are approximate. Vivoli uses a local offset from the neighboring Jock Lindsey’s pin so each can be tapped independently. Sunshine Seasons keeps its existing festival pin.

## Cover photos

Vivoli’s affogato cover comes from its own menu and credits Vivoli il Gelato. The exact Hot Cocoa Mickey cover comes from Disney Parks Blog and credits Walt Disney World. The venue-photo approach follows the November 23 owner authorization recorded in `lib/guidePickPhotoManifest.js`. That approval documents Wayfind’s editorial use decision. The guide credits the image sources. The California bonus uses the shared text cover. Instagram media stays in the official embeds.

Both cover files were inspected for embedded metadata before upload. Vivoli’s sole EXIF Orientation tag was removed losslessly; decoded RGB pixels remained byte-for-byte identical. The Amorette JPEG had no EXIF metadata.

The two new photo evidence rows were produced by the unchanged `build-guide-photo-license-evidence.mjs` in an isolated batch containing these two source-reviewed venue photos, then merged into the evidence ledger. All 437 previous rows stayed unchanged. The exact ledger validator from `check-guide-pick-photos.mjs` was run against every current photo usage, with missing-row controls for both additions. The full guard remains a required CI gate.
