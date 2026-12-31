// lib/rails.js — homepage daypart rails.
//
// A rail is a CURATION, not a category. lib/categories.js CATEGORY_TILES holds
// the six browse categories (Food, Night out, Activities, Family, Stays,
// Shopping) that the top tabs render; those answer "what kind of place". A rail
// answers "why would I open this right now" — and each one owns exactly ONE
// axis that no other rail claims. If two rails could carry the same axis, one
// of them should not exist.
//
// METADATA ONLY. This module is imported by the CLIENT rail component, so
// anything it imports ships to the browser — which is why HOW a rail selects
// its places lives in lib/railSelect.js (server-only; it needs the seasons,
// creator-video, ranking and price modules). `list: true` says a rail shows
// ranked places; `guides: true` says it opens the guides library instead.
// Nothing anywhere invents a place — every card that ships comes out of the
// same engine the landing pages use.
//
// `art` is the basename in /public/cards-v8 (AVIF/WebP/JPEG at 380w and 760w).
// `regional` swaps art by region; see lib/dayparts.js regionFor().

export const RAILS = [
  { id: "halloween", title: "Halloween Starts Here", axis: "Halloween — themed bars, food and verified seasonal outings",
    emptyWhy: "no verified Halloween options are available nearby yet",
    short: "Halloween Starts Here", sub: "Themed bars, treats and spooky plans",
    cta: "Find your Halloween", art: "halloween", drop: true },

// v8.6 — `axis` IS AN INTERNAL FIELD. It is a note to whoever edits a
// selector, written as a sentence fragment ("demand — what people are
// searching", "source — a real person went and posted it"), and it was being
// interpolated straight into user-facing copy. Live on the homepage:
//   "Nothing near Sarasota clears this bar right now — demand — what people
//    are searching."
// Every rail now carries `emptyWhy`, a real clause that finishes the sentence
// it is dropped into. `axis` stays for the selector comments — it just never
// reaches a reader again.
  { id: "season", title: "Summer Picks", axis: "summer utility — ten answers for heat, rain, school break and vacation mode",
    emptyWhy: "not enough nearby places have both summer fit and a verified real photo yet",
    short: "Best summer ever", sub: "Ten ways to do Florida summer",
    cta: "See all ten summer rails", art: "season", href: "/summer-picks", list: true },

  // 2026-09-04 — the owner's supplied Lunch in My City photograph, promoted
  // from the Shortcuts sheet into the homepage poster rail. This is a launch
  // card, not a ranked-list rail: a plain tap opens the location-aware lunch
  // reveal. The originally supplied place URL resolves to Gatorland, which is
  // not a lunch restaurant and caused the poster to reopen the wrong detail.
  // `opensPage` is explicit so DaypartRail does not intercept the anchor and
  // open an empty generic drop.
  { id: "lunchcity", posterHidden: true, title: "Lunch in My City", axis: "challenge — accept one lunch prompt wherever the reader is now",
    emptyWhy: "the lunch challenge is temporarily unavailable",
    short: "Tap the box to accept the challenge", sub: "One lunch place around you, wherever you are now",
    cta: "Accept the challenge", art: "lunchcity", href: "/?go=lunch", opensPage: true },

  { id: "today", title: "Today's Picks", axis: "one decision surface — the best verified options across ten distinct ways to spend today",
    emptyWhy: "we could not verify a top discovery near you yet",
    short: "Do something better", sub: "Ten ranked ways to make today count",
    cta: "Show today's picks", art: "today", href: "/things-to-do", list: true },

  // v8.6 — RENAMED, because the signal changed and the old name would now be a
  // lie. Owner's option (b), taken deliberately after (a) was ruled out by
  // measurement.
  //
  // WHY NOT (a). sourcesFor() was routing food and nightlife to three sources
  // that have never written a row while denying them wikipedia — fixed in this
  // same PR — but that only changes what the CRON WRITES GOING FORWARD. It
  // cannot retroactively populate the 164 wikipedia-only rows already in
  // wf_place_popularity, so Sarasota still measured 0 after the fix and there
  // was no honest way to claim the rail now fills.
  //
  // WHY (b) AND NOT (c). Every place already carries `reviews` — Google's
  // userRatingCount, which we already pay for, at 100% coverage. It is a real
  // demand signal. What it is NOT is a SPIKE: it measures how many people have
  // been, cumulatively, not how many are arriving this week. "Exploding
  // Trends" / "Everyone's searching this" / "See what's spiking" all claim
  // velocity this signal cannot support, and that claim is the single most
  // falsifiable thing on the page.
  //
  // So the rail keeps its slot and tells the truth instead. The real spike
  // signal (trendSignal.js, TREND_THRESHOLD) is untouched and still powers the
  // 🔥 disclosure on individual cards — it just no longer has a rail whose
  // headline over-promises it.
  // artStale (2026-08-16): the tile art still reads "EXPLODING TRENDS NEAR YOU
  // / Everyone's searching this. You should too." in baked type. The headline
  // on these tiles is PIXELS — see the note in DaypartRail.js: "Every card's
  // headline, sub and CTA are IN the artwork — the owner drew them there." So
  // renaming this rail in code did not change one word the reader sees, and
  // the tile kept making the spike claim the rename exists to retract.
  //
  // Until public/cards-v8/trending-*.{avif,webp,jpg} is redrawn, this rail
  // renders NO TILE. The rail itself is untouched: /trending still works and
  // every other surface still lists it. A missing tile costs one entry point;
  // a stale tile ships an unfalsifiable claim on the homepage, and that trade
  // is not close. Delete this flag the same day the new art lands, and
  // scripts/check-rail-art-matches-copy.mjs will make you pin the pair.
  // v8.7 — AXIS CHANGED BACK TO A LIVE SIGNAL (owner, 2026-08-18, on a
  // screenshot of this rail full of Siesta Beach and the Ringling: "it is not
  // working"). Volume read as a leaderboard of the famous. The rail now blends
  // the two signals the data genuinely carries — the TREND_THRESHOLD spike
  // flag and a real creator video (lib/railSelect.js) — so "talked about"
  // means being talked about NOW, and the claim is falsifiable per place.
  // artStale still applies: the tile art still reads "EXPLODING TRENDS NEAR
  // YOU / Everyone's searching this." in baked type until it is redrawn.
  // v8.17 (owner, 2026-08-19: "you also removed the top 20 trends amazon rail
  // card and the place cards along with it"). artStale is DROPPED and the
  // TILE IS BACK. The v8.6 hide was honest at the time — the art's baked
  // "EXPLODING TRENDS" claim had no live signal behind it. It does now:
  // v8.12 put the owner's 20 curated trends at the top of this drop, each
  // matched to verified local places, over the real spike flag and creator
  // signal. The rail's name returns to what the owner drew on the tile, so
  // the pixels and the code finally say the same thing — pinned in
  // check-rail-art-matches-copy.mjs.
  // v8.93.1 (owner, 2026-08-30, with the poster): the tile's baked type now
  // reads "TRENDING NEAR YOU / What people are searching and experiencing right
  // now." The copy below IS those words — the reader sees the image and never
  // this file, the rule the events and tonight tiles already follow. The old
  // sub ("The 20 trends taking over") also stated a COUNT the rail does not
  // promise: lib/trendTaxonomy holds however many are live and verified near
  // you, which on a quiet night is fewer than twenty.
  // v8.94 — THE TITLE FOLLOWS THE POSTER TOO (owner, 2026-08-30). v8.93.1 moved
  // the poster's SUB into the copy and left the NAME behind, so the reader
  // still met "Exploding Trends Near You" in the three places a rail's title
  // is actually rendered — the "Showing <rail> near <city>" drop bar, the tile
  // alt/aria-label, and the <h1> on /r/trending — while the picture above all
  // three said TRENDING NEAR YOU. That is the same art-vs-copy split this rail
  // already paid for on 2026-08-16, just narrowed to one field.
  //
  // It is also the honest direction, not only the tidy one. "Exploding" is a
  // VELOCITY claim; "Trending" is what the drop can evidence — the owner's
  // curated trends lead it, and the places behind them are gated on the real
  // TREND_THRESHOLD spike flag and creator evidence. Dropping the louder word
  // costs nothing true and means test-buzz's SPIKE_WORDS contract is satisfied
  // by the copy itself rather than by its two backings, which is strictly
  // stronger. `cta` loses "exploding" for the same reason.
  //
  // NOT renamed: the rail id, /trending, the selector, lib/explodingNearby*.
  // This is what the card SAYS, not what it does.
  // v31 (owner, 2026-11-05, with the poster): the tile is the green TRENDING
  // NOW poster — baked type "TRENDING / NOW / The spots everyone is talking
  // about." — so the title and short follow the pixels again. The drop is now
  // five shelves (app/components/TrendingRails.js): Food, Festivals, Parties,
  // Shows and Events, Everything Else.
  // v32 (owner, 2026-11-13, with the poster): the tile is now the Santa poster,
  // baked type "TRENDING / NOW / Near You." and no sub or CTA. The title still
  // reads what the pixels say; the short line is not on the art but makes no
  // claim the drop cannot back, so the copy is left as it is.
  // v33 (2026-12-31): the v31 poster is back, so the short line is on the art again.
  { id: "trending", title: "Trending Now", axis: "signal — the owner's curated trends, creator posts, genuine demand surges and this week's verified trending happenings",
    emptyWhy: "no trend, creator post or demand surge is live near you yet",
    short: "The spots everyone is talking about", sub: "Food, festivals, parties, shows and more, near you",
    cta: "See what's trending", art: "trending", href: "/trending", list: true },

  { id: "eat", title: "Actually Worth Eating", axis: "the meal — food quality above all",
    emptyWhy: "nothing nearby clears the bar for a meal worth the trip",
    short: "Skip the bad meal", sub: "Ranked on the food, not the noise",
    cta: "Show me what's good", art: "eat", href: "/restaurants", list: true },

  { id: "beach", title: "Beach Day", axis: "the water",
    emptyWhy: "no beach near you clears the bar today",
    short: "The beach, decided", sub: "Tide, parking, and the good stretch",
    cta: "Find my beach", art: "beach", href: "/best-beaches", list: true },

  // TITLE FOLLOWS THE ART (owner, 2026-09-10). His replacement poster reads
  // "FAMILY DAY, SOLVED." and there is no HTML text overlay on a tile any more
  // (v8.1 — the tile IS the picture), so the baked word is what a reader sees.
  // "Decided" survived only in the places the picture is NOT: this title, the
  // /family page <title>, and the intent card line. All three moved together;
  // a tile that says SOLVED opening a page that says decided is the seam
  // check-rail-art-matches-copy exists to catch.
  { id: "family", title: "Family Day, Solved", axis: "kids in tow",
    emptyWhy: "nothing nearby is a genuinely good day with kids",
    short: "Nobody melts down at 3pm", sub: "Kid-approved, pet-friendly, shade checked",
    cta: "Plan the day", art: "family", href: "/family",
    regional: { orlando: "family-orlando", fl: "family-fl" }, list: true },

  // TITLE FOLLOWS THE ART (owner, 2026-09-10). His replacement poster reads
  // "Creators Pick", and with no HTML overlay on a tile (v8.1) the baked
  // words are what a reader sees. The axis below is UNCHANGED and still
  // governs what may appear here: a real person went and posted it. The
  // poster renames the shelf, it does not loosen the sourcing rule — the
  // cards behind it still come from the creator library (lib/railsData.js
  // THE CREATORS POOL), each carrying the name of the creator who posted.
  // app/components/BestNearby.js renders the same pool in its own section
  // and was renamed in the same commit; one pool must not wear two names.
  { id: "locals", title: "Creators Pick", axis: "source — a real person went and posted it",
    emptyWhy: "no creator has posted about a place near you yet",
    short: "Featured by creators", sub: "Creators who posted it, near you",
    cta: "See what they found", art: "locals", href: "/things-to-do", list: true },

  // v8.33 (owner, 2026-08-22, handing over his own poster: "i have the [rail]
  // card for cindy which will have all of her videos for the place cards that
  // she reviewed"). ONE creator's own shelf, and the only rail on the page whose
  // axis is a PERSON.
  //
  // It does not duplicate `locals`. That rail's axis is "a real person went and
  // posted it" — any creator, any category, whoever is nearest. This one is a
  // named creator's body of work, with her own artwork on the tile and her own
  // indexable page behind the CTA. A reader who liked one of her finds wants the
  // rest of hers, not the next stranger's.
  //
  // THE COPY IS THE ARTWORK'S OWN COPY, deliberately. The tile she supplied
  // reads "Your next COFFEE SPOT? / WE ALREADY FOUND THE GOOD ONES. / FIND YOUR
  // CAFE", so the rail says that too — check-rail-art-matches-copy exists
  // because a tile whose baked type argues with its rail is a claim no source
  // guard can read. And because the tile promises coffee, the selector's
  // identity gate is isBreakfastPlace, not merely "she filmed it": her one
  // non-café spot (an indoor sensory playroom) is real, is on her creator page,
  // and has no business under a café headline.
  //
  // v8.94 — `opensPage`: THIS TILE NAVIGATES. Owner, 2026-08-30: "the page for
  // cindy when you click on it is not showing up either — let's add a
  // professional page for Cindy Selects." It was not a routing bug;
  // /creators/cindy.selects has been live and returning 200 the whole time.
  // The tile simply never went there: tileClick preventDefaults every anchor
  // and opens the in-rail drop instead, which is right for the fourteen rails
  // whose answer IS a shelf of place cards and wrong for the one rail whose
  // answer is a page — her map, her summary, her videos, her share button.
  // A tile that promises a person and delivers a shelf is a smaller version of
  // the same product.
  { id: "cindy", title: "Your Next Coffee Spot", axis: "one named creator — every café @cindy.selects filmed herself",
    emptyWhy: "she has not filmed a café near you yet",
    short: "We already found the good ones", sub: "Every café @cindy.selects filmed",
    cta: "Find your café", art: "cindy-selects-type", href: "/creators/cindy.selects", list: true, opensPage: true },

  { id: "drive", posterHidden: true, title: "Worth the Drive", axis: "distance — worth leaving town for",
    emptyWhy: "nothing within driving distance earns the trip today",
    short: "45 minutes, worth it", sub: "The ones that earn the tank",
    cta: "Show me what's worth it", art: "drive", href: "/worth-the-drive", list: true },

  // v8.90 — THE COPY NOW MATCHES BOTH THE POSTER AND THE POOL.
  //
  // The owner's new tile art says "Concerts, live music, comedy & events
  // actually worth going out for tonight — ranked for right now", and the sub
  // said "Hours verified for tonight".
  //
  // That sub was a claim this product cannot back: opening hours are present on
  // 1.4% of rail rows, so for 98.6% of the cards under it nothing was verified.
  // It is also no longer what the rail SERVES — v8.83 gave `tonight` the comedy
  // clubs, theatres and music rooms it had never been offered (lib/showVenue.js),
  // on the owner's "why are we not offering comedy club". The tile was still
  // advertising a bar rail with checked hours.
  //
  // So the axis follows the pool: a room that puts on a night, ranked for the
  // hour you are reading it. `servableNow` (v8.82) is what keeps "right now"
  // honest — evidence where we have it, the daylight inference where we do not,
  // and unknown is served rather than invented.
  { id: "tonight", title: "Night Out", axis: "the intent — ten exclusive ways to spend the night",
    emptyWhy: "nothing within 27 miles has enough evidence for this night-out intent",
    short: "Tonight, actually sorted", sub: "Clubs, cocktails, live music, shows, dining & experiences — ranked near you",
    cta: "Plan a night out", art: "tonight", href: "/tonight", list: true },

  // v8.93 (owner, 2026-08-30, with the poster): the tile's baked type now reads
  // "DATE NIGHT / An unforgettable night. Already planned." The words below
  // ARE those words, because the reader sees the image and never this file —
  // the same rule the events and tonight tiles follow. The old sub ("The room
  // matters as much as the food") described a poster that no longer exists.
  { id: "datenight", title: "Date Night", axis: "the room — atmosphere for two",
    emptyWhy: "nothing nearby has the room for it tonight",
    short: "Already planned", sub: "An unforgettable night, ranked for two",
    cta: "Book date night", art: "datenight", href: "/date-night", list: true },

  // v8.29.16 — THE OWNER'S OWN TILE, and the copy moved to meet it. The art he
  // supplied reads, in baked type: "WHAT'S HAPPENING NEAR YOU? / We already
  // picked the good stuff. / CONCERTS. FESTIVALS. SHOWS. POP-UPS. / The best
  // things happening near you — ranked by Wayfind. / SEE WHAT'S ON". The words
  // below are those words, because the reader sees the image, not this file —
  // scripts/check-rail-art-matches-copy.mjs is what keeps the two together.
  //
  // THE AXIS WIDENED, DELIBERATELY. It was "ticketed and dated — it sells out",
  // which the curated schedule now wired into this surface makes false: St.
  // Augustine's Nights of Lights and both Gasparillas are FREE, and a pop-up
  // sells nothing at all. The thing every card here really shares is the DATE —
  // it happens, then it is gone — and that still collides with no other rail
  // (tonight owns hours, datenight owns the room, best owns score).
  //
  // "ranked by Wayfind" on the art is a true claim and not a Score claim: these
  // rows are ranked (lib/frontEvents.js eventStature — curation, category,
  // imminence), and test-event-rail-images still forbids an event ever wearing
  // a Wayfind Score. The two do not conflict.
  { id: "events", title: "What's Happening Near You", axis: "the date — it happens once, then it is gone",
    emptyWhy: "nothing dated is coming up near you",
    short: "We already picked the good stuff", sub: "Concerts, festivals, shows and pop-ups",
    cta: "See what's on", art: "events", href: "/events", list: true, retiredInto: "tonight" },

  { id: "break", title: "The 30-Minute Break", axis: "time budget — must fit in 30 minutes",
    emptyWhy: "nothing nearby fits a thirty-minute break",
    short: "Back at your desk in 30", sub: "Counter-serve, wait times checked",
    cta: "Lunch picks near you", art: "break", href: "/restaurants", list: true },

  // v8.15 — the morning meal, from the reader's exact pinpoint (owner,
  // 2026-08-18: "the best breakfast places near the user … the exact pinpoint
  // from the maps function"). Axis is the MEAL + the morning radius —
  // lib/breakfast.js owns the identity, BREAKFAST_NEAR_MI owns the distance —
  // which no other rail claims: `eat` is any meal at any dinner distance,
  // `break` is a time budget. Tile art: owner's "BEST BREAKFAST PICKS." design.
  // ON THE TRACK, ALWAYS (owner, 2026-12-31, on finding it gone at 7:38 AM:
  // "where is my coffee breakfast poster"). #3922 reworded this title to
  // "Breakfast Picks" and hid his poster because its baked type says "BEST".
  // His posters ship exactly as he supplied them (v8.16), the same as "BEST OF
  // HALLOWEEN" and "BEST BLOGS": a wording sweep may reword code, never pull
  // his art. Locked by scripts/test-breakfast-poster-mornings.mjs.
  { id: "breakfast", title: "Breakfast Picks", axis: "the morning meal — breakfast identity, walk-or-short-drive radius",
    emptyWhy: "nothing near you is a genuinely good breakfast this morning",
    short: "Worth waking up for", sub: "Handpicked and local, near you now",
    cta: "See breakfast picks", art: "breakfast", href: "/restaurants", list: true },

  // v8.15 — the owner's researched birthday-experience guide (owner,
  // 2026-08-18: "best place to go on your birthday"). Axis is the OCCASION —
  // celebratory dining / group energy / entertainment, not a category, so
  // it cannot collide with datenight (the room) or events (dated tickets).
  // v8.26 — the curated registry is a SEED, not the universe. The rail
  // ranks nearby inventory (lib/birthdayPlace.js); "near you" is the
  // visitor's point at BIRTHDAY_NEAR_MI, never a 45-mile Tampa-Bay list.
  // Tile art: owner's "BIRTHDAY PLANS, SOLVED." design.
  { id: "birthday", title: "Birthday Plans, Solved", axis: "the occasion — birthday-worthy experiences near you",
    emptyWhy: "no birthday-worthy pick is close enough to you yet",
    short: "Make it worth remembering", sub: "Curated birthday picks near you",
    cta: "Plan the birthday", art: "birthday", href: "/things-to-do", list: true },

  // The only rail whose payoff is reading rather than a ranked list. It opens
  // the guides library instead of place cards, so it carries no `list`.
  { id: "blog", title: "Local Guides", axis: "the writing — why a place is worth it, not just where",
    emptyWhy: "we have not written a guide for your area yet",
    short: "Written by someone who went", sub: "The catch, the parking, the hour",
    cta: "Read the guides", art: "blog", href: "/guides", guides: true },

  // v8.66 (owner, 2026-08-26, with his own posters: "it needs its own amazon
  // rail card — image 3 is for the top 7 and image 4 is for the fall festive
  // and place and everything fall"). Both tiles are byte-derived from his
  // 941x1672 PNGs via scripts/make-rail-art.mjs — zero redraw. NO href on
  // either: the tile is a button (never a navigation) — chef opens the Ron
  // Duprat sheet in place, augtober opens the statewide fall surface in place
  // (DaypartRail hands both up to home.js, the sponsor/events pattern).
  // NEW filenames, so no RAIL_ART_V bump: nothing cached can be stale.
  // POSTER HIDDEN (owner, 2026-09-10). The tile comes off the homepage track;
  // the record stays, exactly as `lunchcity` and `drive` did in #1196. That
  // is deliberate and not the same as deleting the rail: RAIL_IDS keeps its
  // length for the ten-rail API contract, the id stays stable for analytics,
  // lib/summerPicks.js keeps pulling "chef" in its placeSources, and Ron's
  // seven picks stay addressable — nothing about the testimony changes, only
  // whether the poster is one of the tiles on the home track.
  { id: "chef", title: "Chef Ron Duprat's Top 7", axis: "testimony — a Top Chef's own list, in his order",
    emptyWhy: "Ron's list is unavailable right now",
    short: "Curated by a Top Chef", sub: "7 restaurants a Top Chef says are worth the trip",
    cta: "See Ron's Top 7", art: "chef", drop: true, posterHidden: true },

  // The internal id stays stable for analytics and the ten-rail API contract;
  // the customer-facing October/Augtober campaign retired with its poster.
  { id: "augtober", title: "Fall in Florida", axis: "the season — warm-weather Florida fall, while it lasts",
    emptyWhy: "no fall events are live near you yet",
    short: "Pumpkins, festivals & fall escapes", sub: "Florida fall plans worth showing up for",
    cta: "Find your best fall", art: "augtober", drop: true },

  // Christmas in Florida (owner-approved 2026-10-08). Opens in place like Fall:
  // the tile is a button, never a navigation, and FIVE intent rails
  // (lib/christmasIntentRails.js, /api/events/christmas) answer the tap.
  // Art: the owner's "Florida Christmas / Beautifully Curated" ornament poster
  // (941x1672, supplied 2026-10-08), built with scripts/make-rail-art.mjs.
  { id: "christmas", title: "Florida Christmas", axis: "the season: Christmas lights, parades, parties and pop up bars",
    emptyWhy: "no Christmas plans are live near you yet",
    short: "Lights, parades, parties & pop up bars", sub: "Florida Christmas lights, parades and parties worth showing up for",
    cta: "Find your Christmas", art: "christmas", drop: true },
  { id: "newyear", title: "New Year's Eve in Florida", axis: "New Year's Eve plans across Florida",
    emptyWhy: "New Year's Eve plans are being confirmed",
    short: "Fireworks, countdowns & parties", sub: "Florida plans for New Year's Eve",
    cta: "Find your New Year's Eve", art: "newyear", href: "/new-years-in-florida", opensPage: true },
  // Grand Openings (owner, 2026-12-10, with his own poster: a shopkeeper
  // leaning on a chalkboard that reads "Grand Opening / Welcome"). Opens in
  // place like Christmas: two shelves of standard place cards, "Just opened"
  // and "Coming soon" (app/components/GrandOpeningRails.js), every card backed
  // by a sourced entry in lib/grandOpeningsData.js. Not seasonal: no row in
  // lib/posterSeasons.js, so it is on the track all year.
  // Art: the supplied 941x1672 PNG, built with scripts/make-rail-art.mjs.
  // New filenames, so no RAIL_ART_V bump.
  { id: "openings", title: "Grand Openings", axis: "new openings",
    emptyWhy: "no openings are confirmed yet",
    short: "Just opened and coming soon", sub: "New places around you, with the opening story",
    cta: "See what's opening", art: "openings", drop: true },
];

export const RAIL_IDS = RAILS.map((r) => r.id);
export const railById = (id) => RAILS.find((r) => r.id === id) || null;

/** Art basename for a rail in the given region. */
export function railArt(rail, region) {
  if (!rail) return null;
  if (rail.regional && rail.regional[region]) return rail.regional[region];
  return rail.art;
}

// Per-rail tile tint. It paints BEFORE the card art decodes and shows through
// nothing after — so the rail is never a row of grey rectangles on a cold cache,
// and each card holds its own identity during the first 100ms. Ported verbatim
// from the approved prototype.
export const RAIL_TINT = {
  newyear: "linear-gradient(165deg,#123D68,#061A31)",
  season: "linear-gradient(165deg,#4E3208,#241A10 55%,#0B0E1A)",
  lunchcity: "linear-gradient(165deg,#D7C7A9,#7B694F 55%,#18351E)",
  today: "linear-gradient(165deg,#123A56,#101C33 55%,#0B0E1A)",
  trending: "linear-gradient(165deg,#3B1350,#1A0B2E 55%,#0B0E1A)",
  best: "linear-gradient(165deg,#0B3A4A,#0C2036 55%,#0B0E1A)",
  eat: "linear-gradient(165deg,#4A2109,#26110A 55%,#0B0E1A)",
  beach: "linear-gradient(165deg,#0B4152,#0C2433 55%,#0B0E1A)",
  family: "linear-gradient(165deg,#123F27,#0D2320 55%,#0B0E1A)",
  locals: "linear-gradient(165deg,#3A1330,#170F2A 55%,#0B0E1A)",
  // v8.33 — pulled from the poster's own espresso-brown ground, so the tint
  // that paints before the art decodes is the art's colour, not a guess.
  cindy: "linear-gradient(165deg,#3A2416,#1D1410 55%,#0B0E1A)",
  gems: "linear-gradient(165deg,#123B33,#0C2029 55%,#0B0E1A)",
  drive: "linear-gradient(165deg,#0E2D4E,#0D1830 55%,#0B0E1A)",
  // v8.90 — pulled from the poster's own ground (the amber stage wash bleeding
  // into its violet-black surround), so the tint that paints before the art
  // decodes IS the art's colour rather than a guess. Same rule cindy follows.
  tonight: "linear-gradient(165deg,#3A2A0C,#241832 55%,#0B0E1A)",
  datenight: "linear-gradient(165deg,#4A0E1E,#210F26 55%,#0B0E1A)",
  events: "linear-gradient(165deg,#4A0E2C,#20102E 55%,#0B0E1A)",
  break: "linear-gradient(165deg,#4A3508,#231A0E 55%,#0B0E1A)",
  // v8.15 — breakfast warms toward the tile's yellow.
  breakfast: "linear-gradient(165deg,#4A3A05,#241C0B 55%,#0B0E1A)",
  // v8.95 — sampled from the owner's purple "YOUR BEST DAY EVER" poster,
  // so the decode placeholder feels like the artwork instead of flashing the
  // old mint Birthday Plans card underneath it.
  birthday: "linear-gradient(165deg,#7758A8,#4B347A 55%,#171127)",
  blog: "linear-gradient(165deg,#0C3C57,#0D2233 55%,#0B0E1A)",
  chef: "linear-gradient(165deg,#1E2A22,#101710 55%,#0B0E1A)",
  // Sampled from the owner's blue-sky / pumpkin-field fall poster so the
  // decode placeholder already belongs to the artwork.
  augtober: "linear-gradient(165deg,#075A9C,#0B3B61 55%,#132610)",
  // Matches the PLACEHOLDER Christmas art (red into deep green).
  halloween: "linear-gradient(165deg,#526C15,#24300C 55%,#10140A)",
  christmas: "linear-gradient(165deg,#8F1D2C,#4A1018 55%,#0F3A22)",
  // Grand Openings (owner 2026-12-10): the deep green of his chalkboard poster.
  openings: "linear-gradient(165deg,#1F5A3D,#0B1F16)",
};
export const railTint = (id) => RAIL_TINT[id] || "linear-gradient(165deg,#1B2233,#0B0E1A)";

// Art asset ladder: /public/cards-v8/<base>-<w>.<ext>.
//   AVIF + WebP at 380w and 760w  -> what every current browser actually gets
//   JPEG at 760w only             -> the <img> fallback for a browser that
//                                    supports neither, which is not a browser
//                                    worth generating a second ladder for
// RAIL_ART_V busts the CDN when a card's art is replaced but its filename is
// not — the exact bug that once made a swapped card look ignored.
export const RAIL_ART_DIR = "/cards-v8";
export const RAIL_ART_WIDTHS = [380, 760];
// v9 (2026-08-19): busts every phone's 30-day cache of the v8.15 REDRAWN
// birthday/breakfast tiles — the owner's own posters shipped in #804 under
// the same filenames, so cached clients kept showing the mocks. The owner saw
// exactly that and read it as his art never being used. Bump this whenever
// art bytes change under an existing name.
// v10 (2026-08-21): the events tile is the owner's "WHAT'S HAPPENING NEAR
// YOU?" poster, replacing the purple "YOUR NIGHT STARTS HERE" art under the
// same five filenames. Without this bump every phone that has seen the home
// page in the last 30 days keeps the old one — which is exactly how a swapped
// card came to look ignored in v8.15.
// v11 (2026-08-29): the tonight tile is the owner's "TONIGHT'S MOVE" poster —
// NIGHTLIFE / concerts, live music, comedy & events — replacing the previous
// art under the same five filenames. Same reason as v10 and v9: without this
// bump every phone that has seen the home page in the last 30 days keeps the
// old card, which is exactly how a swapped tile came to look ignored in v8.15
// and why the owner said "I still see the old card".
// v12 (2026-08-29): the datenight tile is the owner's "BEST NIGHT. / EVERY
// DETAIL." poster under the same five filenames. Same cache-bust reason.
// v13 (2026-08-30): Date Night derivatives were regenerated WITHOUT the 9:16
// center-crop that clipped the left-aligned wordmark. Same filenames.
// v14 (2026-08-30): founder lock — DATE NIGHT / Impress. Every time. Adobe
// poster (1086×1448, 3:4) replaces BEST NIGHT / EVERY DETAIL under the same
// five filenames. Full frame, no cover crop.
// v15 (2026-08-30): the owner's new DATE NIGHT poster — "An unforgettable
// night. Already planned." — at 941×1672, which IS the 9:16 tile box, so the
// v14 letterbox goes with it. Same five filenames, so without this bump every
// phone that opened the home page in the last 30 days keeps the old card:
// the v8.15 bug, and the reason he said "I still see the old card" in v8.90.
// v16 (2026-08-30): the trending tile is the owner's TRENDING NEAR YOU poster
// ("What people are searching and experiencing right now"), replacing the
// purple "Everyone's searching this" art under the same five filenames. Same
// reason as every bump before it: without this every phone that opened the
// home page in the last 30 days keeps the old card.
// v17 (2026-08-31): the Birthday tile is the owner's purple "YOUR BEST DAY
// EVER" poster, replacing the mint T-rex artwork under the same five
// filenames. The bump is required so returning phones receive the new cover.
// v18 (2026-09-01): Date Night becomes the owner's pink LOVE poster under the
// same five filenames. The source is a true 9:16 frame, so it fills the shared
// tile without a crop or letterbox; the bump forces returning phones past the
// cached v17 poster.
// v19 (2026-09-01): the expired Augtober campaign becomes the owner's blue-sky
// "Florida's Best Fall, Found" poster. Same five filenames, so the version
// changes to make returning phones receive the seasonal replacement now.
// v20 (2026-09-01): Tonight's Move becomes NIGHT OUT — the consolidated ten-
// intent collection that now owns both nightlife venues and dated happenings.
// The new 9:16 poster replaces all five existing `tonight` derivatives.
// v21 (2026-09-02): Fall becomes the owner's new FALL IN FLORIDA scarecrow
// poster under the same five `augtober` filenames. The 941×1672 source is a
// true 9:16 frame; the bump makes returning phones receive it immediately.
// v22 (2026-09-03): Summer Picks becomes the owner's BEST SUMMER EVER poster
// under the existing five `season` filenames. The version must change with
// the bytes or returning phones keep the previous Made for Summer artwork.
// v24 (2026-09-10): Family Day becomes the owner's FAMILY DAY, SOLVED poster
// under the existing five `family` filenames. Same names, new bytes — so the
// version MUST move or every phone holding the 30-day copy keeps showing the
// previous artwork, which is the v8.15 bug this counter exists for.
// v25 (2026-09-10): two more owner posters under existing filenames — BEST
// BLOGS on `blog` and CREATORS PICK on `locals`. Same names, new bytes.
// v26: polished Family Day poster, including both regional variants.
// v27 (2026-10-08): adds the Christmas in Florida tile (new `christmas`
// filenames, PLACEHOLDER art until the owner's poster lands); bumped so the
// swap later is not the first time this counter moves for that tile.
// v28 (2026-10-08): the owner's real Florida Christmas poster replaces it.
// v30 (2026-10-28): the owner's BEST OF HALLOWEEN ghost poster replaces the
// candy bucket art under the existing five `halloween` filenames.
// v31 (2026-11-05): the owner's green TRENDING NOW poster replaces TRENDING NEAR YOU under the same five filenames.
// v32 (2026-11-13): the owner's Santa "TRENDING NOW / Near You." poster (green
// background, Santa pointing up at the headline) replaces the v31 TRENDING NOW
// art under the same five `trending` filenames. Same bytes-under-old-name reason.
// v33 (2026-12-31): Christmas is over, so the v31 green TRENDING NOW poster (the owner's own, magnifying glass on a rising
// arrow) is back, byte for byte from its commit, under the same five `trending` filenames.
export const RAIL_ART_V = "33";
// Mirrors the tile's own CSS width so a phone downloads the 380w file (~19KB)
// instead of the 760w one.
export const RAIL_ART_SIZES = "(max-width:900px) 76vw, (max-width:1100px) 34vw, 440px";

// Every ladder is 760×1350 (~9:16), matching the shared tile box
// (--wf8-ratio:.5625).
//
// v8.93 — THE PER-RAIL OVERRIDE IS GONE, and that is the fix rather than a
// tidy-up. v14's poster was 1086×1448 (3:4), so it was given its own intrinsic
// and drawn with object-fit:contain to avoid the #1031 left-edge crop — which
// letterboxed it, and the maroon band above the art in the owner's screenshot
// IS that letterbox. The new poster he supplied is 941×1672 = 0.5628, the tile
// box to three decimals, so it cover-fits with nothing clipped and nothing
// padded. An empty map would be dead weight the next reader has to reason
// about, so the whole mechanism goes with the poster that needed it; restore
// it (and the contain rule beside it) only for another off-ratio poster.
export const RAIL_ART_DEFAULT_SIZE = { width: 760, height: 1350 };
export function railArtSize() {
  return RAIL_ART_DEFAULT_SIZE;
}

export function railArtSrcSet(base, ext) {
  return RAIL_ART_WIDTHS
    .map((w) => `${RAIL_ART_DIR}/${base}-${w}.${ext}?v=${RAIL_ART_V} ${w}w`)
    .join(", ");
}
export function railArtFallback(base) {
  return `${RAIL_ART_DIR}/${base}-760.jpg?v=${RAIL_ART_V}`;
}
