// lib/creatorArchetypes.js — the field that turns a list of handles into a
// network of voices: what each creator is FOR.
//
// Brand brief 2026-08-04, Part B. "You're not building a directory of places —
// you're building a network of trusted local voices, each with a different role
// in helping people experience their city."
//
// ── A ROLE THAT DOES NOT ROUTE IS A BADGE, AND BADGES ROT ──────────────────
// Every archetype below names the EXPERIENCES intents it feeds (the taxonomy
// lib/coupons.js and the mood rails already use: eatnow / brunch / nightout /
// datenight / familyfun / hiddengems / outdoors / cozyindoor). The role is a
// routing primitive first and a display label second. If it ever stops
// deciding where content surfaces, delete it rather than let it decorate.
//
// ── HOW BIG THE NETWORK ACTUALLY IS — RE-COUNTED 2026-08-07 ───────────────
// 15 creators, 170 spots. That is not the same claim as "15 handles appear in
// lib/creatorVideos.js": allCreators() only yields creators whose videos are
// renderable(), which requires a non-empty url, so seed rows with url:"" are
// correctly invisible here and always were. Re-derive from libraryStats()
// before quoting a number anywhere — the paragraph below is what the count
// looked like on 2026-08-04 and is kept because the REASONING still holds.
//
// ── (2026-08-04) THE NETWORK IS SIX PEOPLE TODAY, NOT THIRTY-EIGHT ─────────
// lib/creatorVideos.js names 38 handles, and that number is quoted as the size
// of the network. It is not. allCreators() only yields creators whose videos
// are renderable(), which requires a non-empty url, and the file holds 45
// entries / 59 creator lines against just 22 urls. libraryStats() states the
// live figure plainly: creatorCount 6, spotCount 22, cityCount 13.
//
// So the other 32 handles are seed rows for content that does not exist yet.
// Assigning them roles would be inventing identities for people whose work we
// are not showing — precisely the harm the brief warns about — so this file
// covers only creators who are actually live. That rule is unchanged; the
// number it applies to has grown to 15.
//
// ── NOTHING HERE RENDERS PUBLICLY YET, BY DESIGN ──────────────────────────
// Every assignment is `provisional: true`. These are claims about real named
// people, made by reading their captions, and a wrong one is damaging in public
// and worse in an outreach DM. archetypeFor() returns null for anything
// provisional, so the data model can ship, be reviewed and be corrected while
// the UI shows nothing. Flipping a single flag is what makes one visible.
//
// ── CONFIRMED 2026-08-05 BY THE OWNER ─────────────────────────────────────
// The four ASSIGNED creators below are confirmed and now resolve publicly.
// theerynlalonde and thefloridaqueenie_ stay unassigned: confirmation does not
// manufacture evidence, and one post is still not a pattern.
//
// Confirming makes the data live; it does not make anything VISIBLE. No surface
// reads archetypeFor() yet — that is B3, and it is separate work.
//
// ── 2026-08-07: SOMETHING FINALLY READS IT ────────────────────────────────
// The line above stopped being true. Owner asked for "the vibe for each of
// these influencers — a little line that tells what the lists they have are
// known for," which is exactly what `summary` is, so SocialFind.js now renders
// summaryFor() on every creator card. archetypeFor() is still unread and still
// B3; only the summary went live. A provisional row still renders NOTHING, so
// the gate that made this safe to ship early is the same gate protecting it now.
//
// Removal is a first-class state, not a deletion: set `removed: true` and the
// row stays as a record that the creator asked to be un-roled, so a future
// re-derivation cannot silently re-add them.

import { CONCEPTS } from "./experienceConcepts.js";

/**
 * The roles, each in the creator's own language, each routing somewhere real.
 * `identity` is written to be said TO them ("you help people find unforgettable
 * meals"), because the outreach kit reinforces identity rather than praising a
 * post. `line` is the third-person version for their card.
 */
export const ARCHETYPES = Object.freeze({
  food_expert: Object.freeze({
    label: "Food Expert",
    identity: "you help people find unforgettable meals",
    line: "finds the meals worth the drive",
    intents: Object.freeze(["eatnow", "brunch"]),
  }),
  night_scene: Object.freeze({
    label: "Night Out",
    identity: "you know where the night actually goes",
    line: "knows where the night actually goes",
    intents: Object.freeze(["nightout", "datenight"]),
  }),
  family_creator: Object.freeze({
    label: "Family Creator",
    identity: "you help families make memories",
    line: "finds the places that work with kids in tow",
    intents: Object.freeze(["familyfun"]),
  }),
  experience_curator: Object.freeze({
    label: "Experience Curator",
    identity: "you uncover things most people never find",
    line: "uncovers the places most people drive past",
    intents: Object.freeze(["hiddengems", "outdoors"]),
  }),
  travel_guide: Object.freeze({
    label: "Travel Guide",
    identity: "you make people want to visit",
    line: "makes people want to visit",
    intents: Object.freeze([]),          // cross-intent, city-level
  }),
  community_voice: Object.freeze({
    label: "Community Voice",
    identity: "you make your city stronger",
    line: "makes this city stronger",
    intents: Object.freeze([]),          // cross-intent, city-level
  }),
  lifestyle_creator: Object.freeze({
    label: "Lifestyle Creator",
    identity: "you create a feeling",
    line: "captures how a place actually feels",
    intents: Object.freeze([]),          // cross-intent, visual surfaces
  }),
});

export const ARCHETYPE_KEYS = Object.freeze(Object.keys(ARCHETYPES));

/**
 * DRAFT assignments, derived from each creator's own curated spots and captions
 * in lib/creatorVideos.js — never from the handle. `historical.cheese` is not
 * self-evidently a food account, and none of these were guessed that way.
 *
 * `evidence` records what the call was made on, so a reviewer can check it
 * without re-reading the corpus and a wrong one is arguable rather than opaque.
 *
 * ONE PRIMARY ROLE, no secondary. With 1–7 spots per creator a secondary role
 * is over-fitting a handful of posts; the routing already falls back to the
 * VIDEO's own place when a post sits outside its creator's role, which is the
 * honest way to handle a food creator's occasional beach day.
 */
export const ASSIGNMENTS = Object.freeze({
  "lexinoelv": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-12-06: one reviewed Reel features Casa Origen Farm Kitchen in St. Petersburg. One post does not establish a broader public creator role." }),
  "thesailtampa": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-17: The Sail Plaza's own Riverwalk tree-lighting preview. Credited as the venue, not assigned an independent creator role." }),
  "adventureswithdani13": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-17: one reviewed holiday reel features Red Coconut Club at Universal CityWalk. This post alone does not establish a broader public creator role." }),
  "walruscarpkirk": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-17: one reviewed reel previews a past-season Santa versus Krampus overlay at Red Coconut Club. No broader public creator role assigned." }),
  "nadiareviews904": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-17: hosted VIP holiday roundup of three St. George Street businesses. Credited coverage, excluded from independent corroboration; no broader public role assigned." }),
  "foodiejustice": Object.freeze({ archetype: null, provisional: true, evidence: "Owner screenshot intake 2026-11-08: Thanksgiving pizza feature at Santoro\'s Pizzeria, Tampa. One reviewed venue does not establish a public creator role." }),
  "traveling__bliss": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: one native reel features Rolf's Christmas decorations in New York. One reviewed venue does not establish a public creator role." }),
  "livingeasyly": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: one native reel features the Kenikkei sushi truck in Orlando. One reviewed venue does not establish a public creator role." }),
  "keep_it_lexy": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: one native reel suggests Willa's in Tampa for holiday brunch. One reviewed venue does not establish a public creator role." }),
  "eatwithdami": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: one native reel features Tanuki River Landing in Miami. One reviewed venue does not establish a public creator role." }),
  "tiffanygeovana": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: one native reel reviews Con Amor in Tampa. One reviewed venue does not establish a public creator role." }),
  "yourtampabestie": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: city guide account covering V Modern Italian. Credited but excluded from independent corroboration; no public creator role assigned." }),
  "tampadatespots": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: date spot guide account covering V Modern Italian. Credited but excluded from independent corroboration; no public creator role assigned." }),
  "tecontemiami": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: Miami lifestyle media account covering Sofia Design District. Credited but excluded from independent corroboration; no public creator role assigned." }),
  "v_modernitalian_usa": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: the restaurant's own account. Credited as the venue, never as an independent creator." }),
  "m.bird_tampa": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake, 2026-11-02: the bar's own account. Credited as the venue, never as an independent creator." }),
  "atasteoftexas_": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "kayaeatsnj": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "viktorfeo": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "brittanyblossoms": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "dallas_discovered": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "croissantsandcaviar": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "khailanonymous": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "frenchlooch": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "sellingjax": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "jessinthesuburbs": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "hellofoodreviews": Object.freeze({ archetype: null, provisional: true, evidence: "Owner-submitted native venue feature reviewed 2026-10-30; no public archetype assigned." }),
  "brownandbrownfarms_55": Object.freeze({ archetype: null, provisional: true, evidence: "The Oxford farm's own dated Halloween promotion, reviewed 2026-10-30. Venue account; no independent creator role assigned." }),
  "fortlauderdaledowntown": Object.freeze({ archetype: null, provisional: true, evidence: "One Glitch Bar recommendation from a Downtown Fort Lauderdale city guide, reviewed 2026-10-30. No independent creator role assigned." }),

  "katrin_pfitzenreiter": Object.freeze({ archetype: null, provisional: true, evidence: "Six-reel intake, 2026-10-28: real estate account highlights Ocean Grill in Vero Beach. Credited but excluded from independent corroboration; one source does not establish a public creator role." }),
  "ilovetheburg": Object.freeze({ archetype: null, provisional: true, evidence: "Six-reel intake, 2026-10-28: city guide account, collaborating with thatssotampa, covers The Book Lounge's ball at The Floridian Social. Credited but excluded from independent corroboration; no public creator role assigned." }),
  "adaniel.zoga": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake, 2026-10-26: supplied screenshot and native post author identify a first-look reel naming Aphrodisiaco and Casa Mezcal at 8267 International Drive, Orlando. One reviewed source does not establish a broader creator role.",
  }),
  "amandrewww": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake, 2026-10-26: native reel features Dead Coconut Club Harvest at Universal CityWalk. One reviewed venue does not establish a broader creator role.",
  }),
  "briantreks": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake, 2026-10-26: native Raglan Road Halloween-menu reel explicitly discloses venue hosting. Kept as a credited source, excluded from independent-creator corroboration. No broader creator role is assigned.",
  }),
  life_withkaymarie: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 owner-submitted spot: Rreal Tacos Downtown Tampa Halloween bar. Insufficient evidence for a public role or summary.",
  }),
  "camargz": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "everencephotography": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "explorewithmedaily": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "f90.0li": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "followmeaway": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "godfatherofmeat": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "historical.cheese": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "inna_revega": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "jairmr2": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "l3xiluthor": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "makayluhhhhh": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "michaelrenick3": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "mickeyguru_shalon": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "movemetolwr": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "mustseeflorida": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "pinkpalmettotravelclub": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "racingflorida": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "sandbarsammy": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "sarahsoutdooradventuresfl": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "sarasota_fl_living": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "sarasotarealtorkatrin": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "srqtiff": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "thesarasotalocals": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "tookiesandtreats": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "visions_chronicles": Object.freeze({ archetype: null, provisional: true, evidence: "Reviewed native post recovery on 2026-10-13. These limited sources do not establish a public creator role." }),
  "yanetfins": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed static South Florida haunted-event roundup, 2026-10-13, names five parent venues. It does not establish filmed visits or a public creator role." }),
  "aquiestamama": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed historical Cherry Smash visit identified on 2026-10-13. A single visit does not establish a public creator role." }),
  "sarasotajenn": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed Siesta Key Beach post recovered from the staged backlog on 2026-10-13. Insufficient evidence for a public creator role." }),
  "paolamorenou_": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed Siesta Key Beach post recovered from the staged backlog on 2026-10-13. Insufficient evidence for a public creator role." }),
  "danaystojeiro": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed Siesta Key Beach post recovered from the staged backlog on 2026-10-13. Insufficient evidence for a public creator role." }),
  "thingstodo.florida": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed Siesta Key Beach post recovered from the staged backlog on 2026-10-13. Insufficient evidence for a public creator role." }),
  "cherrysmashfl": Object.freeze({ archetype: null, provisional: true, evidence: "Cherry Smash's own account, identified from one reviewed historical seasonal announcement on 2026-10-13. Venue promotion does not establish an independent creator role." }),
  "sarasota_lifebynay": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed Sarasota FrightFest static event flyer, 2026-10-13. A creator visit and a public creator role are not established by this post." }),
  "sunshinestateselling": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post about Permanent Vacation in Maitland, 2026-10-13. This limited source does not establish a public creator role." }),
  "doseofsunshinefl": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post about Cherry Smash in Coral Springs, 2026-10-13. This limited source does not establish a public creator role." }),
  "simply.rachelleigh": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post in the 2026-10-10 Florida intake; creator role intentionally unassigned from this limited evidence." }),
  "peckish.traveler": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post in the 2026-10-10 Florida intake; creator role intentionally unassigned from this limited evidence." }),
  "helloangelinasworld": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post in the 2026-10-10 Florida intake; creator role intentionally unassigned from this limited evidence." }),
  "staugcoffeehouse": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post in the 2026-10-10 Florida intake; creator role intentionally unassigned from this limited evidence." }),
  "haileycoffey": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post in the 2026-10-10 Florida intake; creator role intentionally unassigned from this limited evidence." }),
  "thefoxmercantile": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post in the 2026-10-10 Florida intake; creator role intentionally unassigned from this limited evidence." }),
  "sunnycoastblog": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed post in the 2026-10-10 Florida intake; creator role intentionally unassigned from this limited evidence." }),
  "marydg.shop": Object.freeze({
    summary: "",
    archetype: null,
    provisional: true,
    evidence: "One owner-supplied TikTok about a family visit to Discovery Cove in Orlando, verified 2026-10-11. One post does not establish a creator role. Its TikTok promotion is not a verified current Wayfind offer.",
  }),
  // ── 2026-08-07 — three creators added the same day their spots were curated ──
  // Owner asked for "the vibe for each of these influencers, a little line that
  // tells what the lists that they have are known for." That is exactly what
  // `summary` has always been, so these are rows here rather than a second
  // parallel file — and the same day, SocialFind.js started RENDERING
  // summaryFor(), which closes the "nothing reads this yet" gap the header of
  // this file has carried since B3 was deferred.
  //
  // Each evidence line below was written after reading ALL of that creator's
  // supplied posts end to end, not after skimming the venue names. They are
  // non-provisional because the pattern is unambiguous at 35, 21 and 9 spots
  // respectively — the opposite of theerynlalonde and thefloridaqueenie_, who
  // stay unassigned at one post each because one post is still not a pattern.
  // ── 2026-08-23 — added with her 38-spot Miami batch ──
  // The only creator in the library whose feed is mostly NOTABLE rooms rather
  // than neighbourhood finds, and the only one whose batch had to be filtered
  // for sponsored content before it could be curated at all.
  // ── 2026-08-25 — added with the Disney Food Blog intake (Phase 1, one verified spot) ──
  // provisional:true on purpose: one curated spot is not a corpus. The archetype
  // still is not guessed from the handle — DFB is a 16k-post food-coverage
  // publication whose entire feed is Disney-property dining, and the one entry
  // shipped (Summer House on the Lake) is a dessert review confirmed against the
  // restaurant's own menu. Revisit when the permalink-extraction backlog in
  // docs/CREATOR_DFB_PIPELINE.md lands the next batch.
  disneyfoodblog: Object.freeze({
    summary: "The Disney dining beat — every new menu, booth and bakery case across the parks and Disney Springs, reviewed dish by dish.",
    archetype: "food_expert",
    provisional: true,
    evidence: "One verified spot so far: Summer House on the Lake at Disney Springs, the six-layer chocolate chip cookie cake post (permalink verified 2026-08-25, dish cross-checked on the restaurant's own menu). The account is a long-running Disney food publication with 16k+ posts; six more places with confirmed coverage but unextracted permalinks are queued in docs/CREATOR_DFB_PIPELINE.md, and the file's own rule holds: nothing enters lib/creatorVideos.js without the exact post URL.",
  }),
  iviethefoodie: Object.freeze({
    summary: "Books the rooms Miami is arguing about — two Michelin kitchens, a wagyu omakase, a caviar tasting menu — then tells you the one dish to order and whether the wait is worth it.",
    archetype: "food_expert",
    provisional: false,
    evidence: "38 spots and the highest reach in the library (287 to 9,493 likes). What separates her from the other food_experts is ALTITUDE, not geography: two Michelin-starred kitchens (Boia De, MAASS at the Four Seasons), two omakase counters, a caviar-on-everything tasting menu, and Bern's — at 9,868 Google reviews the single most-reviewed venue in the whole library. She pairs that with genuine cheap finds (a backyard taco stand in Homestead with no website, a $17 pan con chicharron) so it is not simply a luxury feed. Almost every caption ends in a numbered 'here's what I recommend' list, which is why so many of these entries could be captioned with a specific dish. Her posts also carry the library's first real SPONSORED-CONTENT problem: seven of the 57 supplied were brand deals and are deliberately excluded, because a paid post is not an organic find and lib/trendSignal.js's licence to read creator data into the ranking depends on that distinction. Four of her spots corroborate places other creators found independently — Bern's, Yamashiro, Tres Leches Factory, and Pronto, which she makes the library's first THREE-creator place.",
  }),
  // ── 2026-08-23 — added with her 27-spot Tampa Bay batch ──
  // food_expert on the same test as gabrielaromero11: the axis is the MEAL.
  // What separates her from the others is that she is early — five of her
  // twenty-seven were filmed at or before an opening.
  eatsbylaurr: Object.freeze({
    summary: "Works Tampa Bay's new openings and food trucks — barbecue on Nebraska, halal on Fowler, a bodega bus downtown — and is usually there in the first week.",
    archetype: "food_expert",
    provisional: false,
    evidence: "27 spots, 25 of them food. The pattern is NEWNESS and format rather than cuisine: 'now open', 'new', 'opening this Friday' or a grand-opening date appears in 8 of the captions, and 6 of the venues are trucks, buses or food-hall counters rather than dining rooms. Cuisine is deliberately wide underneath that — Thai, Egyptian, Lebanese, Peruvian, Indian, Venezuelan, Japanese, Detroit pizza, Neapolitan pizza, barbecue, halal. Geography is the Bay area proper: Tampa 15, Temple Terrace 3, then St. Pete, Brandon, Dunedin, Clearwater Beach, Apollo Beach, Sarasota and Tierra Verde. Five of her spots corroborate places other creators found independently — Tommy's Chophouse, Roasted813, Madison Avenue Pizza, Farooj Abo AlAbed and Slap Burger — the highest overlap rate of any creator in the library, which is what you would expect from someone who covers the same metro as three of the others.",
  }),
  // ── 2026-08-23 — added with the 70-spot Miami batch that introduced her ──
  // The largest single creator in the library, and the only one whose captions
  // are not in English. food_expert is unambiguous here in a way it was not for
  // cailincoastal: the axis is the FOOD and, under it, the diaspora kitchen.
  gabrielaromero11: Object.freeze({
    summary: "Eats her way through Miami's immigrant kitchens — Venezuelan arepas and street hot dogs, Cuban pizza, Dominican chicharrón, Brazilian rodizio — and posts the address and the price with every one.",
    archetype: "food_expert",
    provisional: false,
    evidence: "70 spots, 60 of them food, and the through-line is national cuisine rather than neighbourhood: Venezuelan runs through 20 of them (arepas, cachapas, pepitos, four separate street-hot-dog stands, a coastal seafood house), then Italian 8, Brazilian rodizio 2, plus Cuban, Dominican, Ecuadorian, Peruvian, Lebanese, Portuguese, French, Mexican, Chinese and Japanese. PRICE is named in most captions and is often the headline itself — '$35 all you can eat', 'comidas por solo $10', 'brunch por $35 p/p'. Geography is secondary and wide: Miami proper, Doral, Medley, Hialeah, Coral Gables, Miami Beach, and out to Hollywood, Davie and Southwest Ranches. The 10 non-food entries are outings rather than a second interest — an ATV night, an immersive art house, a farm for kids, an arena. Reach is the highest in the library by an order of magnitude (239 to 9,835 likes). Three of her spots corroborate places other creators found independently: Boûlan, Pronto Café and El Churrascaso.",
  }),
  // ── 2026-08-23 — added with the 23-spot batch that introduced her ──
  // Non-provisional for the same reason the three below are: 23 posts read end
  // to end is a pattern, not a first impression. The archetype is travel_guide
  // rather than food_expert even though 16 of the 23 are food, because the
  // through-line is a COUNTY, not a cuisine — see the evidence.
  cailincoastal: Object.freeze({
    summary: "Covers St. Pete and the rest of Pinellas the way a local would — the Italian room downtown, the speakeasy on Central, the sunset dinner cruise — and names the street address in the caption more often than not.",
    archetype: "travel_guide",
    provisional: false,
    evidence: "23 spots, and the axis is geography: 18 of them are in Pinellas County (12 in St. Petersburg proper), with 4 in Tampa and 1 in Brandon. Category is deliberately mixed under that — 16 food and coffee, 3 nightlife rooms (an arcade bar, a Central Avenue speakeasy, a Carrollwood margarita patio), and 3 on-the-water or wellness outings (a dining yacht, a dolphin run, a holistic clinic) — which is what separates this from food_expert: she is not chasing a cuisine, she is working through one county. The framing is occasion-led rather than dish-led ('date night', 'the perfect way to start a morning', 'shopping small on a Sunday'), and roughly two thirds of the captions carry a literal street address, which is why almost every entry in her batch could be resolved to a real placeId. Two of her spots corroborate places other creators found independently — Heights Drive-Thru and Atomic Cat.",
  }),
  "jennabenna_s": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake, 2026-10-28: one native reel features crispy potatoes and a Biscoff latte at Rose's at St. Pete Athletic. One reviewed venue does not establish a public creator role.",
  }),
  stufftodointampabay: Object.freeze({
    summary: "Answers the question the app is named for: what is there to DO in Tampa Bay this week — glassblowing, needlepoint, aerial arts, bookstores and arcades as readily as a bakery.",
    archetype: "experience_curator",
    provisional: false,
    evidence: "23 spots and the widest CATEGORY spread of any creator in the library: 11 food, but also a glassblowing studio, a needlepoint shop, an aerial-arts gym, a pottery wheel, two bookstores, a craft cafe, an arcade and a clothing store. The framing is consistently an activity rather than a meal — 'looking for a unique indoor activity', 'a summer outing that is budget friendly'. Two of the spots corroborate places @tampaiman found independently.",
  }),
  tampaiman: Object.freeze({
    summary: "Finds halal Tampa Bay before anyone else — Yemeni and Palestinian coffee houses, Levantine grills, Korean and Thai openings — and posts the address and the hours with it.",
    archetype: "food_expert",
    provisional: false,
    evidence: "35 spots, 34 of them food. The through-line is not a cuisine, it is BEING FIRST: 'Tampa's first', 'Tampa's newest' or a pre-opening visit appears in 19 of the captions. Halal is the second axis (16 captions say so explicitly). Ownership is named constantly — Palestinian, Lebanese, Syrian, Yemeni, Cuban, Thai, Bangladeshi. The one non-restaurant is a food market. Captions routinely carry the full street address and opening hours, which is why so many of these entries could be curated with a real address.",
  }),
  _adatewithkait: Object.freeze({
    summary: "Plans the night out in Orlando — omakase counters, tasting menus and cocktail rooms, with a spa day, a pottery studio or a live game show when dinner is not the point.",
    archetype: "experience_curator",
    provisional: false,
    evidence: "21 spots. 14 are restaurants, which on its own would read food_expert — but the selection is by OCCASION, not by cuisine: an 18-course omakase, a three-course prix fixe, a happy hour, a bottomless brunch. The remaining 7 settle it: a day spa, a paint-your-own pottery studio, a live team-vs-team game show, a themed afternoon-tea bus ride, a padel-and-food club. 'Date night' or 'girls' day' appears in the caption of 9 of them.",
  }),
  magicalmaddieb: Object.freeze({
    summary: "Reads the Orlando theme parks from the inside — after-hours events, water parks and resort stays, and whether the upcharge ticket is actually worth it.",
    archetype: "travel_guide",
    provisional: false,
    evidence: "9 spots. 5 are theme or water parks (Volcano Bay, Epic Universe, Aquatica, Dollywood's Splash Country) plus a resort with its own water park; 4 of those 5 are specifically about an AFTER-HOURS or upcharge event, and one caption asks outright 'let's see if it's worth the ticket price?'. The remaining spots orbit the same trip: a Disney Springs slice, a nail salon, a head spa. Cross-intent and city-level, which is what travel_guide is for — she is not ranking meals, she is telling you how to spend a park day.",
  }),

  "cindy.selects": Object.freeze({
    // COUNT-FREE ON PURPOSE (v8.95). This line read "ten of her eleven finds"
    // and shipped to production the day she reached TWELVE — a summary that
    // states a total is a fact with an expiry date, and the expiry is silent.
    // The evidence note below still carries exact numbers because it is an
    // internal, dated research record that nothing renders; the summary is what
    // a reader sees, so it says what stays true. check-creator-summary-counts
    // now fails the build on any rendered summary that claims a total the
    // curation file disagrees with.
    summary: "A specialist, not a generalist: nearly every place she posts is a coffee shop, café or bakery, from Bradenton and Parrish up to Orlando. Slow mornings, a good pastry case, and the rare room that still works with a toddler in tow.",
    archetype: "food_expert",
    provisional: false,
    // v8.94 — REWRITTEN AGAINST THE DATA, because the old line had gone stale
    // and was understating her. It said "7 spots" and named only Bradenton and
    // Sarasota; she is at ELEVEN across four cities, and ORLANDO is now her
    // largest single market (5). Every type below is the primary_type
    // wf_inventory actually holds, not a guess from the name.
    evidence: "As of 2026-09-04: 12 spots, 11 of them coffee/café/bakery/breakfast by primary_type. Spinning Coffee, Jabal Coffee House, Seek First, Ryan's Coffee House, Joy Coffee, Root & Seed and Hashtag Café are coffee_shop; Tuscan Hills is cafe; Dolce and Bake is cafeteria (a bakery-café); Maple Street Biscuit Company and The Breakfast Company are restaurant but are both breakfast houses. The single non-food spot is NeuroPlay, an indoor_playground — and two of the coffee captions mention toddler play areas, so the family signal is real but secondary. Cities: Orlando 5, Bradenton 4, Parrish 2, Sarasota 1. Eleven of the twelve are TikTok; The Breakfast Company is an Instagram reel.",
  }),
  katelynintampa: Object.freeze({
    summary: "Eats her way through Tampa's neighbourhood restaurants — tacos in a 1905 bank, whole fried snapper, lunch omakase. Go to her for the room locals already know.",
    archetype: "food_expert",
    provisional: false,
    evidence: "5 spots, 5 food: tacos in a 1905 bank building, a Filipino-inspired menu, whole fried yellowtail snapper, a retro coffee shop, lunch omakase. No non-food post.",
  }),
  neverboredinorlando: Object.freeze({
    summary: "Plans the day, not the meal. Drive-in theatres, self-driven boat tours, cook-your-own pancakes in a state park — Central Florida day trips you would not think of.",
    archetype: "experience_curator",
    provisional: false,
    evidence: "4 spots, none of them a straightforward restaurant: a 75-year-old drive-in, a self-driven mini-boat tour, cook-your-own pancakes inside a state park, and a 36-inch pizza attempt. Two involve food and neither is about the food.",
  }),
  "fashion.eat.travel": Object.freeze({
    summary: "Miami dining with a polished eye — Wynwood cafes, tasting menus, a Brazilian steakhouse spread.",
    archetype: "food_expert",
    provisional: false,
    evidence: "3 spots, 3 food: a Wynwood café, a Miami Spice tasting menu, a Brazilian steakhouse. Consistent, but a 3-post sample — lower confidence than the two above.",
  }),
  alexandramartin_tv: Object.freeze({
    summary: "Hunts the hole-in-the-wall end of South Florida — food trucks, walk-up windows, family kitchens open forty years, a Sunday temple market. Go to her for the place you have driven past a hundred times.",
    archetype: "food_expert",
    provisional: false,
    evidence: "20 spots, the largest sample of any creator here, and 18 are straightforwardly food: fried chicken, a Peruvian sandwich counter, carbonara, ramen, a Colombian cafeteria of 39 years, a rooftop brunch, a Jamaican truck, a tres leches factory, a Little Havana sourdough window, pan con bistec, chicharrones. The two that are not (a Turkish hammam, and a Buddhist temple whose draw in her reel is the Sunday Thai food market) do not shift the through-line. Confirmed, not provisional, because 18/20 is not a close call.",
  }),
  secretsoftampabay: Object.freeze({
    summary: "First through the door at Tampa Bay's new rooms, and drawn to the polished end of them: rooftops, hotel dining rooms, tasting menus, opening nights. Go to her for date night and for what opened last month.",
    archetype: "experience_curator",
    provisional: false,
    evidence: "20 spots. Almost every one is a NEW opening, a refresh, or a one-night menu rather than a standing recommendation — Tommy's Chophouse before it opened, Rio Izakaya's soft opening, O-Ku's first week, 1983 pre-open, a White Lotus tasting dinner, a fall-decor afternoon at Hyde Park Village, two years of one food festival. Food is the subject but timing is the through-line, which is experience_curator rather than food_expert: what she is actually expert in is what is happening in Tampa Bay this month.",
  }),
  // 2026-08-08 batch.
  manateelittlelocals: Object.freeze({
    summary: "Manatee and Sarasota with two small kids in tow — free parks and libraries, indoor escapes from the heat, museums with resident-free weekends, and the occasional animal experience worth the drive.",
    archetype: "family_creator",
    provisional: false,
    evidence: "11 curated spots. Every one is chosen through the same lens — will this work with young children, and what does it cost: a fenced park behind the Target on SR-64, the children's wing of a library, an indoor play space billed as an escape from the heat, free-admission weekends at the Bishop. The two out-of-county entries (Capybara Cafe in St. Pete, Hogan's Place in Gibsonton) are day trips, which is the same lens at a longer range. family_creator is the honest fit; travel_guide would overstate the geography and food_expert is simply not what the account is.",
  }),
  parrishfloridahomes: Object.freeze({
    summary: "A Parrish realtor posting the town's own small businesses.",
    archetype: null,
    provisional: true,
    evidence: "1 spot (a farm on Golf Course Rd). Insufficient evidence for a role, and the account's primary business is real estate rather than local discovery — which is worth reading carefully before assigning one, since a realtor's incentive to feature a place is not the same as a guide's. Revisit with a body of posts.",
  }),
  influencetampa: Object.freeze({
    summary: "A city guide to Tampa Bay rather than a food account — the dessert room at Bern's, waterfront seafood, a new coffee shop, the 1912 bakery, a gift shop worth the drive up Dale Mabry, plus a round-up of what is on each month. Go to her to plan a weekend, not just a meal.",
    archetype: "travel_guide",
    provisional: false,
    evidence: "11 curated spots plus monthly Tampa Bay event round-ups. Food is the majority (8 of 11) but the rest are a gift shop, a hotel and a dinner-and-a-show room, and the round-up posts cover festivals, concerts and markets across the whole bay. travel_guide is the cross-intent, city-level role and is the honest fit; food_expert would be true of most individual posts and wrong about the account.",
  }),
  tampaterrencee: Object.freeze({
    summary: "Goes where the crowd is, and the crowd follows. Oversized food and loud rooms — a 64oz Bloody Mary on the John's Pass boardwalk, one of the largest pizzas in the country, all-you-can-eat crab, Ybor wings. Go to him for the thing you will film, not the quiet dinner.",
    archetype: "lifestyle_creator",
    provisional: false,
    evidence: "21 posts, and the shape matters more than the count: only 11 name a venue at all. The rest are a packed bar, two concerts, a sunset, a DJ set, a flood barrier — moments, not recommendations. Where he does name a place it skews to spectacle food and nightlife rather than a cuisine or a neighbourhood. lifestyle_creator (\"captures how a place actually feels\") is the honest read; food_expert would claim a curatorial intent the corpus does not show.",
  }),
  // TWO LIVE CREATORS ARE DELIBERATELY UNASSIGNED. One post is not a pattern,
  // and a role invented from a single visit is exactly the wrong-label harm the
  // brief calls out. They render no role until there is more to read or they
  // tell us themselves.
  theerynlalonde: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (an infrared-sauna session). Insufficient evidence — a single wellness post does not establish a role.",
  }),
  thefloridaqueenie_: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Marie Selby Botanical Gardens). Insufficient evidence.",
  }),

  // 2026-09-02 — owner's fall Instagram batch. Each of these is a single post;
  // same rule as every provisional row above: one post is not a pattern.
  youdothedishesstudio: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "2 spots, both the studio's own account posting its own Tampa Palms pottery-painting room. Not an independent creator voice — held provisional on that basis alone.",
  }),
  nuevacantina: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 post (attached to two Nueva Cantina locations, Tampa and Palm Harbor, since the post covers all of the brand's Florida rooms). The venue's own account, not an independent creator voice.",
  }),
  alex_pistorio: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (MANGONI Italian Market Pizza, Winter Garden). Insufficient evidence for a role.",
  }),
  perfectpresscoffeeco: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the shop's own account posting its own West Tampa counter. Not an independent creator voice.",
  }),
  "xandra.orlando": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "2 spots (Dead Coconut Club: Harvest at Universal CityWalk; Halloween Horror Nights 35's opening night). Insufficient evidence for a role.",
  }),
  beercutieandfoodie: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (the Downtown Clowntown scare zone at Halloween Horror Nights 35). Insufficient evidence for a role.",
  }),
  cheatdayorlando: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "2 spots (Rosallie Le French Cafe, Winter Garden; Helena Modern Riviera's ICON Park pop-up). Insufficient evidence for a role.",
  }),
  rosallielefrenchcafe: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the cafe's own account posting its own Winter Garden room. Not an independent creator voice.",
  }),
  "mr.tampa.bay": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Haraz Coffee House, Wesley Chapel). Insufficient evidence for a role.",
  }),
  oliviashannonwolk: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 post (a brand collaboration with All Fired Up about its studio-wide Halloween pottery collection, attached to both Florida studios). Insufficient evidence for a role.",
  }),
  "hallo.ween365days": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "2 spots (the Terrifier/ARTmas scare zone at Halloween Horror Nights 35; the Clown Cafe at Universal Studios Hollywood). Insufficient evidence for a role.",
  }),
  mangoniwg: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the market's own account posting its own Winter Garden Haunted Mangoni menu. Not an independent creator voice.",
  }),
  helenamodernriviera: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the venue's own account posting its own ICON Park Sirens of Helena pop-up. Not an independent creator voice.",
  }),

  // WO7 (2026-09-02) — "everything available everywhere" out-of-state batch.
  timspumpkinpatch: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the patch's own account posting its own Marietta, New York grounds. Not an independent creator voice.",
  }),
  harvestmoonorchard: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "4 spots, the orchard's own account posting its own North Salem, New York grounds across the fall season. Not an independent creator voice.",
  }),
  whats_in_westchester_ny: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, a Westchester-focused roundup account naming Harvest Moon Farm & Orchard's Fall Festival weekends. Insufficient evidence for a role.",
  }),
  "_queen.sav_": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Brother Bruno's Pizza, Wayne, New Jersey). Insufficient evidence for a role.",
  }),
  cakeyourway: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the bakery's own account posting its own Vaughan, Ontario shop. Not an independent creator voice.",
  }),
  bates_farm: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the farm's own account posting its own Croft, England pumpkin patch. Not an independent creator voice.",
  }),
  "ryanbros.cityheights": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "2 spots, the cafe's own City Heights account posting its own San Diego counter. Not an independent creator voice.",
  }),
  blackhawkhardware: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the store's own account posting its own Charlotte Halloween decor collection. Not an independent creator voice.",
  }),
  splashartuk: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the studio's own account posting its own Liverpool space. Not an independent creator voice.",
  }),
  horrorvibescoffee: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the cafe's own account posting its own North Hollywood fall menu. Not an independent creator voice.",
  }),
  conazucarcafelosangeles: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Con Azucar Cafe, Sylmar). A second, brand-level post covering multiple Los Angeles-area locations was held rather than attached to one venue. Insufficient evidence for a role.",
  }),
  halloweendiet: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Disneyland Park's fall Halloween decor). Insufficient evidence for a role.",
  }),
  anoctobersunday: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Georgetown Drive-In's Slasher Fest, shot on 35mm). Insufficient evidence for a role.",
  }),
  the_bagel_nook: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the shop's own account posting its own seasonal pumpkin bagels. Not an independent creator voice.",
  }),

  // 2026-09-07 — second fall Instagram batch, rebuilt fresh from current main.
  // cheatdayorlando already has a row above (2 spots) and is left untouched —
  // this batch gives them a third spot (SeaWorld Orlando) but the rule is
  // leave an existing row alone, not keep its count current.
  thingstodotampabay: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Good Fortune, St. Petersburg). Insufficient evidence for a role.",
  }),
  foodbytiana: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Nueva Cantina, Palm Harbor). Insufficient evidence for a role.",
  }),
  thefloridaplayground: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Corazon by Baires, Orlando). Insufficient evidence for a role.",
  }),
  theghoulishmortal: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Villatel Resort Orlando). Insufficient evidence for a role.",
  }),
  jackspumpkinpopup: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the pop-up's own account posting its own downtown Chicago corn maze and carnival. Not an independent creator voice — a venue account will not become an independent voice however many posts arrive.",
  }),
  adventureparkmd: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the park's own account posting its own Sandy Spring, Maryland climbing and zipline course. Not an independent creator voice — a venue account will not become an independent voice however many posts arrive.",
  }),
  halloweenvilleuk: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot, the organiser's own account posting its own Warrington light trail. Not an independent creator voice — a venue account will not become an independent voice however many posts arrive.",
  }),
  whatrvdoing: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Buffalo Phil's, Wisconsin Dells). Insufficient evidence for a role.",
  }),
  kalenawhite: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Georgetown Drive-In). Insufficient evidence for a role.",
  }),
  melissagasia: Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 spot (Coffinated Coffee, La Puente). Insufficient evidence for a role.",
  }),

  // 2026-09-10 owner-submitted Instagram associations. Every live handle gets
  // an explicit unassigned decision; one intake is not enough to infer a role.
  "josyinorlando": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "3 reviewed venue associations from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "tampavida": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "3 reviewed venue associations from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "toddlerfriendlytampabay": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "3 reviewed venue associations from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "atthediner": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "2 reviewed venue associations from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "addyabnormal": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "blackcraft": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "brevardbanana": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "clewithkids": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "eatlocalflorida": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "koryaversa": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "kulturas.pasadena": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "lemosfarmhmb": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "linvillaorchards": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "lumleysfarm": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "marin_mommies": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "maymont_rva": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "midwesttravelmama": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "miriaminspired": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "mrs.motivateyofitness": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "pintosfarm": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "raglanroadpub": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "santasfarm": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "somehowimeverywhere": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "table4onesocially": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "tazacafefm": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "thelittleleopardcoffee": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "travel_worth_telling": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "wanderlusttravelcouple": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "wekivaisland": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  "whenintampa": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association from the 2026-09-10 owner-submitted Instagram intake. Role intentionally unassigned until a broader independent body of work is reviewed.",
  }),
  // ── 2026-09-23 — added with the Estefani Ruiz intake (#1374, three verified spots) ──
  // provisional:true on purpose: three curated spots is not a corpus, and this
  // row exists so a creator rendering in the app is a decision on record rather
  // than an oversight. The archetype is not guessed from the handle -- all three
  // verified spots are restaurants (Latin Grill Tampa, Darna Mediterranean Grill
  // in Temple Terrace, Yamashiro Miami), so the axis is the MEAL. A provisional
  // row renders nothing publicly; revisit when the next batch lands.
  "estefani.ruizruiz": Object.freeze({
    summary: "Tampa Bay and Miami restaurant reels, one dish at a time.",
    archetype: "food_expert",
    provisional: true,
    evidence: "Three verified spots at intake: Latin Grill Tampa, Darna Mediterranean Grill (Temple Terrace) and Yamashiro Miami. All three are restaurants; three spots is not yet a pattern, so this stays provisional.",
  }),
  // ── 2026-10-08 — the owner's TikTok intake (docs/curation/tiktok-2026-10-08.md) ──
  // Both provisional:true, so neither renders a public role yet. Archetypes are
  // not guessed from the handle; they follow the verified spots.
  "wanderwithemely": Object.freeze({
    summary: "Tampa Bay fall outings, coffee stops and local food finds.",
    archetype: null,
    provisional: true,
    evidence: "Five verified spots at intake: Sweetfields Farm (Brooksville), Hyde Park Village and Fat Beet Farm (Tampa) pumpkin patches, The Vanilla Bean (Odessa), Mi Tierra Latina (Tampa). A mix of outings and food, so the role stays unassigned.",
  }),
  "day_rates_it": Object.freeze({
    summary: "Scored Tampa Bay restaurant reviews.",
    archetype: "food_expert",
    provisional: true,
    evidence: "Three verified spots at intake, all restaurants or food stops: Ta Tropical Fruit Ranch (Bradenton), Bakery 1908 and Lucky Tigre (Tampa). Three spots is not yet a pattern, so this stays provisional.",
  }),
  // ── 2026-10-08 — owner-submitted Instagram intake (FloridaRAMA, St. Petersburg) ──
  // Visit St. Pete/Clearwater is the county tourism bureau, not an independent
  // creator, so no role is assigned and nothing renders publicly for it.
  "visitspc": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association (FloridaRAMA, Relics & Lore exhibit) from the 2026-10-08 owner-submitted Instagram intake. The account is the Visit St. Pete/Clearwater tourism bureau, so it is not given a creator role.",
  }),
  // ── 2026-10-09 — owner-submitted Instagram intake (docs/curation/instagram-2026-10-09.md) ──
  // All provisional with no role: one or two reviewed spots is not a corpus.
  // Venue and aggregator accounts are recorded as such and never get a role.
  "cailincoastal": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association (American Victory Ship, UNDead in the Water) from the 2026-10-09 owner-submitted Instagram intake. Role intentionally unassigned.",
  }),
  "happyhourevan": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association (Zymarium Meadery, Orlando) from the 2026-10-09 owner-submitted Instagram intake. Role intentionally unassigned.",
  }),
  "herewithsuha": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association (Space 220, EPCOT) from the 2026-10-09 owner-submitted Instagram intake. Role intentionally unassigned.",
  }),
  "strandhillpublictampa": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Strandhill Public's own account (Tampa Heights), 2026-10-09 owner-submitted intake. A venue account is not given a creator role.",
  }),
  "boulontampa": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Boulon Brasserie and Bakery's own account (Tampa), 2026-11-01 owner-submitted intake. A venue account is not given a creator role.",
  }),
  "hamptonchocolatefactory": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Hampton Chocolate Factory's own account (Tampa), 2026-11-01 owner-submitted intake. A venue account is not given a creator role.",
  }),
  "hollybluffmarina": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Holly Bluff Resort Marina's own account (DeLand), 2026-11-01 owner-submitted intake. A venue account is not given a creator role.",
  }),
  "theeyeorlando_": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "The Eye's own account (International Dr, Orlando), 2026-11-01 owner-submitted intake. A venue account is not given a creator role.",
  }),
  "tampabayisawesome": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Tampa Bay events aggregator page; 1 reviewed association (St. Pete Pier pumpkin patch) from the 2026-10-09 owner-submitted intake. Not given a creator role.",
  }),
  "sidebaratgs": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Sidebar at G's own account, the bar inside Giancarlo's (Tampa), 2026-10-09 owner-submitted intake. A venue account is not given a creator role.",
  }),
  "faraheatss": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association (JoJo's Shake Bar, Orlando) from the 2026-10-09 owner-submitted Instagram intake. Role intentionally unassigned.",
  }),
  "thesummerweenclub": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association (Wells Hollow Creamery, Shelton CT) from the 2026-10-09 owner-submitted Instagram intake. Role intentionally unassigned.",
  }),
  "paigepbryant": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "2 reviewed venue associations (Raglan Road, A Petrified Forest) from the 2026-10-09 owner-submitted Instagram intake. Role intentionally unassigned.",
  }),
  "tastetravelunravel": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "1 reviewed venue association (V Modern Italian, Tampa) from the 2026-10-09 owner-submitted Instagram intake. Role intentionally unassigned.",
  }),
  "techtravelrentals": Object.freeze({ archetype: null, provisional: true, evidence: "Vacation rental business account; reviewed Sanding Ovations post at Treasure Island Beach in owner intake on 2026-10-28. No independent creator role assigned." }),

  "everafterfarmsflowers": Object.freeze({ archetype: null, provisional: true, evidence: "Seffner flower farm own account; reviewed native flower-field video in owner intake on 2026-10-28. No independent creator role assigned." }),

  "valeriajubes": Object.freeze({ archetype: null, provisional: true, evidence: "One reviewed Harry Potter trivia visit to The Field Irish Pub & Eatery in owner intake on 2026-10-28. Insufficient evidence for a public creator role." }),

  // 2026-11-03 — owner intake (docs/curation/instagram-2026-11-03.md).
  // Provisional and unroled: one reviewed post is not a public role, and a
  // venue or organizer account is not an independent creator.
  "emmagillinger": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake 2026-11-03: one reviewed holiday reel at Jock Lindsey's Hangar Bar, Disney Springs. One post does not establish a public creator role.",
  }),
  "urbanroastfl": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Urban Roast's own account (West Palm Beach), 2026-11-03 owner intake. A venue account is not given a creator role.",
  }),
  "enchantstpetersburg": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Enchant St. Petersburg organizer's own account, 2026-11-03 owner intake. An organizer announcement is not an independent creator role.",
  }),
  "shindigfarms": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Shindig Farms' own account (Nampa, Idaho), 2026-11-03 owner intake. A venue account is not given a creator role.",
  }),
  "schnepfchristmas": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Schnepf Farms' own Christmas account (Queen Creek, Arizona), 2026-11-03 owner intake. A venue account is not given a creator role.",
  }),
  "gauchogroup": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Gaucho Restaurants' own group account (Covent Garden, London), 2026-11-03 owner intake. A venue account is not given a creator role.",
  }),
  "spookycatorlando": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Spooky Cat Press' own account (Casselberry), 2026-11-03 owner intake. A venue account is not given a creator role.",
  }),
  "daniiparedess": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake 2026-11-03: one reviewed visit to The Original Churro Man in Tampa. One post does not establish a public creator role.",
  }),
  "matherssocialgathering": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Mathers Social Gathering's own account (Orlando), 2026-11-03 owner intake. A venue account is not given a creator role.",
  }),
  "cottle.village": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Cottle Village's own account, 2026-11-03 owner intake. An organizer announcement is not an independent creator role.",
  }),
  "seayathere_orlando": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake 2026-11-03: one reviewed visit to White Rabbit Dessert Experience in Winter Garden. One post does not establish a public creator role.",
  }),
  "runway84": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Anthony's Runway 84's own account (Fort Lauderdale), 2026-11-03 owner intake. A venue account is not given a creator role.",
  }),
  "treasurevalley_treatsandeats": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake 2026-11-03: one reviewed visit to Press & Pony in Boise. One post does not establish a public creator role.",
  }),
  "chantillysongs": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake 2026-11-03: one reviewed visit to Silver Dollar City in Branson. One post does not establish a public creator role.",
  }),
  "the.introvertedsocial": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake 2026-11-03: one reviewed visit to Leopard Lounge in South Boston. One post does not establish a public creator role.",
  }),
  "samanthas_suitcase": Object.freeze({
    archetype: null,
    provisional: true,
    evidence: "Owner intake 2026-11-03: one reviewed stay at Prestonfield House in Edinburgh. One post does not establish a public creator role.",
  }),

  // Owner intake 2026-11-12, docs/curation/christmas-reels-2026-11-12.md.
  "ariblogging": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-12: one reviewed visit to the Asian Lantern Festival at the Central Florida Zoo. One post does not establish a public creator role." }),
  "hausofmausmagic": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-12: one reviewed reel of Jock Lindsey's holiday bar at Disney Springs. One post does not establish a public creator role." }),
  "intothespotlighttalkshow": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-12: invited to a hosted media preview of Dazzling Nights at Leu Gardens. Credited source, not independent corroboration." }),
  "disneyforfoodies": Object.freeze({ archetype: null, provisional: true, evidence: "Owner intake 2026-11-12: one reviewed reel of the Disney Springs snowfall. One post does not establish a public creator role." }),
});

const norm = (h) => String(h || "").trim().toLowerCase();

/**
 * The PUBLIC role for a handle, or null.
 *
 * Returns null for: an unknown creator, an unassigned one, a removed one, and
 * — critically — anything still `provisional`. Every assignment is provisional
 * today, so this returns null for all six on purpose: the model ships, the UI
 * shows nothing, and confirmation is a one-flag change per creator.
 *
 * Callers render NOTHING on null. Never a default label, never "Creator" —
 * the house pattern is that a missing value renders nothing at all.
 */
/**
 * A short, public description of what a creator is known for, or null.
 *
 * v6.96 (owner: "we need to summarize each influencer to tell our user what
 * type of experiences this influencer is known for"). Same safety rule as
 * archetypeFor(): these are claims about real named people, written from
 * reading their own curated spots, so a PROVISIONAL or removed creator returns
 * null and the UI renders nothing rather than a guess or a default.
 *
 * A summary can exist WITHOUT an archetype resolving (the two answer different
 * questions — "what are they known for" vs "which intents do they feed"), but
 * it obeys the same provisional gate.
 */
export function summaryFor(handle) {
  const row = ASSIGNMENTS[norm(handle)] || ASSIGNMENTS[String(handle || "").trim()];
  if (!row || row.removed || row.provisional) return null;
  return typeof row.summary === "string" && row.summary.trim() ? row.summary : null;
}

export function archetypeFor(handle) {
  return resolveRole(ASSIGNMENTS[norm(handle)] || ASSIGNMENTS[String(handle || "").trim()]);
}

/**
 * PURE, and exported for one specific reason: while EVERY assignment is
 * provisional, archetypeFor() returns null for all of them — so an assertion
 * that "an unassigned creator renders nothing" passes for the WRONG REASON
 * (provisional, not unassigned) and cannot see a default-label regression at
 * all. A mutation adding `|| ARCHETYPES.lifestyle_creator` was caught by
 * nothing until this was split out.
 *
 * Testing this directly with { archetype: null, provisional: false } exercises
 * the unassigned branch that the provisional gate otherwise hides.
 */
export function resolveRole(row) {
  if (!row || row.removed || row.provisional || !row.archetype) return null;
  const a = ARCHETYPES[row.archetype];
  return a ? { key: row.archetype, ...a } : null;
}

/** The draft assignment INCLUDING provisional ones — review tooling only. */
export function draftArchetypeFor(handle) {
  const row = ASSIGNMENTS[norm(handle)] || ASSIGNMENTS[String(handle || "").trim()];
  if (!row || row.removed) return null;
  return { ...row, archetypeLabel: row.archetype ? ARCHETYPES[row.archetype].label : null };
}

/** Confirmed creators whose role feeds `intent`. Empty until something is confirmed. */
export function creatorsForIntent(intent) {
  const want = String(intent || "").trim();
  if (!want) return [];
  return Object.keys(ASSIGNMENTS).filter((h) => {
    const a = archetypeFor(h);
    return !!a && a.intents.includes(want);
  });
}

/** Every intent any archetype routes to — used by the guard to prove they are real. */
export function routedIntents() {
  const out = new Set();
  for (const k of ARCHETYPE_KEYS) for (const i of ARCHETYPES[k].intents) out.add(i);
  return [...out];
}

// Concepts and archetypes are different axes and must not be confused: a
// CONCEPT classifies a Viator product by title, an ARCHETYPE classifies a
// person by their body of work. Imported only so the guard can assert the two
// vocabularies stay distinct rather than drifting into one another.
export const CONCEPT_KEYS_FOR_GUARD = Object.freeze(Object.keys(CONCEPTS));
