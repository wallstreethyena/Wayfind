import { ALL_CUISINES, TYPE_CUISINE } from "./cuisine.js";
import { cuisineDisplay, cuisineOf } from "./dining.js";
import { overrideFor } from "./placeOverrides.js";
import { classifyEvent, classifyPlace, dateNightFit, isFoodHallPlace, NAV_CATEGORY_IDS, NAV_SUBCATEGORY_IDS } from "./searchTaxonomy.js";
import { hasFamilyBeachEvidence, isBeachRow, isNaturalSpring } from "./searchVibes.js";
import { filterAllowed, placeIdentityTypes, resolveIdentity } from "./tags.js";

// Stable IDs shared by catalog records, chip links and the planner. Aliases
// match complete values on records. Query phrases below are deliberately narrower.
const FACETS = {
  free: ["Free", "free things to do"],
  family: ["Family friendly", "family friendly things to do", "families", "kids", "kid friendly", "child friendly", "family fun", "familyfun", "best for families", "kids menu"],
  "all-ages": ["All ages", "all ages events"],
  scary: ["Intense scares", "scary Halloween events", "intense scares"],
  outdoor: ["Outdoors", "outdoor things to do", "outdoors", "outdoor seating", "open air"],
  indoor: ["Indoors", "indoor things to do", "indoors"],
  nature: ["Nature", "nature and wildlife experiences"],
  waterfront: ["Waterfront", "waterfront places", "riverfront", "lakefront", "bayfront", "beachfront", "oceanfront", "dockside"],
  rooftop: ["Rooftop", "rooftop places", "roof top", "roof deck"],
  romantic: ["Romantic", "romantic places", "candlelit", "special occasion"],
  datenight: ["Date night", "date night places", "date night"],
  quiet: ["Quiet", "quiet places", "quiet atmosphere", "low noise"],
  cozy: ["Cozy", "cozy places", "cosy"],
  groups: ["Great for groups", "group friendly places", "group friendly", "good for groups", "great for groups"],
  dog: ["Dog friendly", "dog friendly places", "dog friendly", "pet friendly", "allows dogs"],
  livemusic: ["Live music", "live music", "live music", "live band", "concert"],
  entertainment: ["Entertainment", "entertainment venues"],
  instagram: ["Photogenic", "photogenic places", "instagrammable", "photogenic", "scenic", "photo spot"],
  coffee: ["Coffee", "coffee shops", "cafe", "cafes", "coffee shop"],
  breakfast: ["Breakfast & brunch", "breakfast and brunch", "breakfast and brunch", "brunch"],
  lunch: ["Lunch", "lunch places"],
  dinner: ["Dinner", "dinner places"],
  quickbites: ["Quick bite", "quick bites", "quick bite", "quick bites"],
  dessert: ["Dessert", "dessert places"],
  pizza: ["Pizza", "pizza places"],
  sushi: ["Sushi", "sushi places"],
  steak: ["Steakhouse", "steakhouses", "steakhouse", "steak house"],
  seafood: ["Seafood", "seafood restaurants"],
  burgers: ["Burgers", "burger places", "hamburger", "burger"],
  mexican: ["Mexican", "Mexican restaurants"],
  italian: ["Italian", "Italian restaurants"],
  cocktails: ["Cocktails", "cocktail bars", "cocktail bar", "serves cocktails"],
  wine: ["Wine bar", "wine bars", "wine bar", "serves wine"],
  beer: ["Beer & breweries", "breweries", "brewery", "craft beer", "serves beer"],
  sports: ["Sports bar", "sports bars", "sports bar", "good for sports"],
  museum: ["Museums", "museums", "museums"],
  beach: ["Beaches", "beaches", "beaches"],
  springs: ["Natural springs", "natural springs", "natural springs"],
  tour: ["Tours", "guided tours", "tours", "guided tour"],
  christmas: ["Christmas", "Christmas things to do", "christmas lights", "christmas light show"],
  halloween: ["Halloween", "Halloween things to do"],
  gem: ["Hidden gem", "hidden gems", "hidden gem", "hidden gems"],
  value: ["Great value", "great value places", "great value"],
  localfav: ["Crowd favorite", "crowd favorites", "crowd favorite", "local favorite"],
};

const CATEGORY_LABELS = {
  food: ["Food", "restaurants"], nightlife: ["Night out", "nightlife"], attractions: ["Activities", "things to do"],
  family: ["Family", "family activities"], hotels: ["Stays", "hotels"], shopping: ["Shopping", "shopping"],
};

const fold = (value) => typeof value === "string" ? value.normalize("NFKD").replace(/\p{Diacritic}/gu, "")
  .toLowerCase().replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim() : "";
const slug = (value) => fold(value).replace(/ /g, "-");
const list = (value) => Array.isArray(value) ? value : typeof value === "string" ? [value] : [];

const tagMap = new Map(Object.entries(FACETS).flatMap(([id, [label, , ...aliases]]) =>
  [id, label, ...aliases].map((value) => [fold(value), id])));
const EXTRA_CUISINES = ["new american", "bar and grill", "buffet", "cafe", "donuts", "fast food", "fine dining", "ice cream", "tapas", "wine bar", "pub", "bakery", "deli", "sandwiches", "sports bar"];
const CUISINE_IDS = new Set([...ALL_CUISINES, ...EXTRA_CUISINES.map(slug)]);

function cuisineId(value) {
  const id = slug(cuisineDisplay(value) || value);
  return CUISINE_IDS.has(id) ? `cuisine:${id}` : null;
}

export function experienceFacet(value) {
  if (typeof value !== "string") return null;
  if (value.startsWith("category:")) {
    const category = value.slice(9);
    if (!NAV_CATEGORY_IDS.includes(category)) return null;
    const [label, query] = CATEGORY_LABELS[category];
    return { id: value, label, query };
  }
  if (value.startsWith("cuisine:")) {
    const id = cuisineId(value.slice(8));
    if (!id) return null;
    const cuisine = id.slice(8).replace(/-/g, " ");
    const label = cuisineDisplay(cuisine) || cuisine.replace(/\b\w/g, (letter) => letter.toUpperCase());
    return { id, label, query: `${label} restaurants` };
  }
  const id = tagMap.get(fold(value));
  if (!id) return null;
  const [label, query] = FACETS[id];
  return { id, label, query };
}

const QUERY_PHRASES = {
  free: /\b(?:free (?:admission|entry|events?|things?|activit(?:y|ies)|fun spots?|experiences?|places|attractions?|family|kids?|outdoor|indoor|christmas|halloween|parks?|museums?|live music|shows?|concerts?|tours?|date night|and (?:family|kid))|(?:for|is|are) free(?! (?:parking|for (?:kids|children|members)|with purchase))|no (?:admission fee|entry fee|cover charge)|zero cost)\b/,
  family: /\b(?:family(?: friendly| oriented| fun| day| outing| time| (?:christmas |halloween |outdoor |indoor )?(?:activities|events?|festivals?|things|destinations|places|attractions?|beach(?:es)?))|kid(?:s)? friendly|child friendly|with (?:my |our |the )?(?:kids|children|toddlers|family)|for (?:the |a |my |our )?(?:kids|children|toddlers|famil(?:y|ies))|best for families)\b/,
  "all-ages": /\ball ages\b/,
  scary: /\b(?:intense scares|scary halloween|scary haunts?|haunted houses?)\b/,
  outdoor: /\b(?:outdoors?|open air|outside seating|patio seating)\b/,
  indoor: /\b(?:indoors?|inside activities)\b/,
  waterfront: /\b(?:waterfront|riverfront|lakefront|bayfront|beachfront|oceanfront|dockside|on the (?:water|bay|river))\b/,
  rooftop: /\b(?:rooftops?|roof top|roof deck)\b/,
  romantic: /\b(?:romantic|candlelit)\b/,
  datenight: /\bdate night\b/,
  quiet: /\b(?:quiet(?:er)?|low noise|peaceful|not too loud|somewhere i can read)\b/,
  cozy: /\b(?:cozy|cosy)\b/,
  groups: /\b(?:group friendly|(?:great|good) for groups|large groups)\b/,
  dog: /\b(?:dog friendly|pet friendly|(?:with|bring) (?:my |our |a |the )?dog)\b/,
  coffee: /\b(?:cafes?|coffee shops?|coffee houses?|coffee roasters?)\b/,
  livemusic: /\b(?:live music|live bands?|live jazz)\b/,
  entertainment: /\bentertainment venues\b/,
  instagram: /\b(?:instagrammable|photogenic|photo spots?|scenic views?)\b/,
  cocktails: /\b(?:cocktail bars?|craft cocktails?|mixology)\b/,
  wine: /\b(?:wine bars?|wine tastings?|wineries)\b/,
  beer: /\b(?:breweries|brewery|craft beer|brewpubs?|taprooms?)\b/,
  sports: /\bsports bars?\b/,
  museum: /\bmuseums?\b/,
  beach: /\bbeaches\b|\bbeach\b(?!\s+(?:bar|club|hotel|resort|view))/,
  springs: /\b(?:natural|hidden|freshwater|swimming) springs?\b/,
  tour: /\b(?:guided|walking|boat|kayak|ghost) tours?\b/,
  christmas: /\b(?:christmas|holiday lights)\b/,
  halloween: /\bhalloween\b/,
  gem: /\bhidden gems?\b/,
  value: /\bgreat value\b/,
  localfav: /\b(?:crowd|local) favou?rites?\b/,
};
const BARE_KEYWORDS = new Set(["instagram", "sports", "nature", "lunch", "dinner", "pizza", "sushi", "steak", "seafood", "italian", "mexican", "burgers"]);
const CUISINE_QUERY_PHRASES = ALL_CUISINES.map((cuisine) => [cuisine, new RegExp(`\\b${fold(cuisine)} (?:food|restaurants?|places|spots|dining|cuisine)\\b`)]);

function hasPositivePhrase(text, pattern) {
  const matches = text.matchAll(new RegExp(pattern.source, "g"));
  for (const match of matches) {
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    if (/\b(?:no|not|non|skip|exclude|excluding|without|avoid|dont want|not looking for|anything but|rather than)(?: [a-z]+){0,3} $/.test(before)) continue;
    if (/(?:^| )(?:either|or) $/.test(before) || /^ or\b/.test(after)) continue;
    if (/^ (?:is |are )?(?:optional|not (?:required|necessary)|preferred but not required)\b/.test(after)) continue;
    return true;
  }
  return false;
}

/** Parse supported positive phrases. Navigation and exact venue searches keep their own parser. */
export function experienceFacetsForQuery(query) {
  // Separate negative clauses so "no live music, quiet places" keeps quiet.
  const pieces = String(query || "").slice(0, 240).split(/[,;.!?]|\bbut\b/i).map(fold).filter(Boolean);
  const facets = new Set();
  for (const text of pieces) {
    for (const [id, pattern] of Object.entries(QUERY_PHRASES)) {
      if (hasPositivePhrase(text, pattern)) facets.add(id);
    }
    for (const [cuisine, pattern] of CUISINE_QUERY_PHRASES) {
      if (hasPositivePhrase(text, pattern)) facets.add(`cuisine:${cuisine}`);
    }
    const exact = experienceFacet(text);
    if (!facets.size && exact && !BARE_KEYWORDS.has(exact.id)) facets.add(exact.id);
  }
  return [...facets];
}

const FAMILY_AUDIENCE = new Set(["family", "families", "family friendly", "kids", "children", "toddlers"]);
const FAMILY_TYPES = new Set(["aquarium", "zoo", "water_park", "amusement_park", "theme_park", "playground", "indoor_playground", "childrens_museum"]);
const OUTDOOR_TYPES = new Set(["beach", "city_park", "park", "state_park", "national_park", "botanical_garden", "campground", "garden", "hiking_area", "nature_preserve", "rv_park", "zoo"]);
const INDOOR_TYPES = new Set(["aquarium", "indoor_playground", "movie_theater", "performing_arts_theater", "bowling_alley", "video_arcade", "concert_hall", "shopping_mall"]);
const NATURE_TYPES = new Set(["national_park", "state_park", "city_park", "natural_feature", "botanical_garden", "campground", "hiking_area", "park", "garden", "nature_preserve", "wildlife_refuge"]);
const ENTERTAINMENT_TYPES = new Set(["amusement_park", "theme_park", "water_park", "bowling_alley", "movie_theater", "aquarium", "zoo"]);
const MUSEUM_RETAIL_TYPES = new Set(["gift_shop", "souvenir_shop", "store"]);
const MUSEUM_RETAIL_NAME = /\b(?:museum|gallery) (?:(?:gift|souvenir) )?(?:shop|store)$/;
const FREE_PLACE_TYPES = new Set(["beach", "park", "city_park", "dog_park", "hiking_area", "playground", "plaza", "picnic_ground"]);
const COMMERCIAL_TYPES = new Set([
  "sports_activity_location", "sports_club", "gym", "fitness_center", "travel_agency", "tour_agency",
  "store", "shopping_mall", "car_rental", "boat_rental", "bicycle_store", "sporting_goods_store",
  "amusement_center", "amusement_park", "water_park", "event_venue", "lodging", "resort_hotel", "hotel",
  "restaurant", "bar", "cafe", "food", "spa", "golf_course", "marina", "tourist_information_center",
]);
const TICKETED_NAME = /\b(state park|national park|state forest|regional park|preserve|nature center|sanctuary|springs?|canopy|botanical|fort|zoo|aquarium|museum|gardens?|theme park|water ?park|golf|resort|club|spa|tours?|cruise|rentals?|stadium|arena)\b/i;
const LIMITED_PRICE = /\b(?:free (?:to (?:enter|watch)|option|from shore|for spectators|tickets available)|paid|require[sd]?|conditional|conditions?|not|select (?:dates|nights)|(?:members|residents) only|with purchase)\b/;

function recordText(row) {
  const editorial = row.editorial_card || row.editorialCard;
  const keys = ["vibe", "vibeCheck", "bestFor", "knownFor", "whyGo"];
  const statements = [row.editorial, ...keys.map((key) => editorial?.[key])];
  return statements.flatMap(list).flatMap((text) => typeof text === "string" ? text.split(/[.!?;]|[—–]/) : []).map(fold).filter(Boolean);
}

export function isFreeExperience(row, { kind = row?.kind || "place" } = {}) {
  if (!row || kind !== "place" && kind !== "event") return false;
  const cost = row.visit_cost || row.visitCost;
  const offer = slug(row.admission_offer || row.admissionOffer);
  const priceKind = slug(row.price_kind || row.priceKind);
  if (["free-admission-paid-activities", "free-tier-conditions", "paid", "unknown"].includes(offer)
    || /^(?:paid|conditional|free-option|free-to-)/.test(priceKind)) return false;
  if (row.is_free === false || row.isFree === false || cost?.free === false || Number(cost?.entry) > 0
    || Number(row.price_min ?? row.priceMin) > 0 || Number(row.price_max ?? row.priceMax) > 0) return false;
  const price = fold(row.price_label || row.priceLabel || row.price);
  if (LIMITED_PRICE.test(price) || LIMITED_PRICE.test(fold(row.price_note || row.priceNote))) return false;
  const explicit = offer === "free-admission" || row.is_free === true || row.isFree === true || row.free === true
    || cost?.free === true || priceKind === "free" || fold(row.price_band || row.priceBand) === "free" || /^(?:free|free admission|free entry)$/.test(price);
  if (kind === "event") return explicit;

  // Public-space type fallback used by Explore. Known ticketing, pricing,
  // commercial types and ticketed venue names disqualify an inferred free place.
  const priceLevel = row.priceNum ?? row.priceLevel ?? row.signals?.priceNum ?? row.signals?.priceLevel;
  if (row.ticketed === true || Number(priceLevel) > 0 || /^PRICE_LEVEL_(?:INEXPENSIVE|MODERATE|EXPENSIVE|VERY_EXPENSIVE)$/.test(priceLevel)) return false;
  if (explicit || priceLevel === "PRICE_LEVEL_FREE") return true;
  const type = String(row.primary_type || row.primaryType || "").toLowerCase();
  const types = list(row.google_types || row.types).map((value) => String(value).toLowerCase());
  return FREE_PLACE_TYPES.has(type)
    && !types.some((value) => COMMERCIAL_TYPES.has(value))
    && !TICKETED_NAME.test(String(row.name || row.title || row.cardName || ""));
}

function eventFacets(row, name, subtype) {
  const facts = row.visitFacts || row.visit_facts || {};
  const source = { ...facts, ...row };
  const tags = new Set([...list(facts.tags), ...list(row.tags), ...list(row.audience), ...list(facts.audience), ...list(row.christmas_categories)].map(fold));
  const audience = new Set([...list(source.audience), ...list(source.audience_label || source.audienceLabel)].map(fold));
  const out = new Set();
  for (const tag of [...tags, ...audience, subtype]) {
    const id = tagMap.get(fold(tag));
    if (id && id !== "family" && id !== "free") out.add(id);
  }
  const restrictions = list(source.visit_restrictions || source.visitRestrictions).map(fold);
  const restricted = Number(source.minimum_age || source.minimumAge) >= 13
    || [...audience, ...tags, ...restrictions].some((tag) => /^(?:adults? only|(?:18|21) (?:only|and over)|no (?:children|kids))\b/.test(tag));
  if (!restricted && (source.kid_friendly === true || source.kidFriendly === true || [...audience, ...tags].some((tag) => FAMILY_AUDIENCE.has(tag)) || fold(source.category) === "family")) out.add("family");
  if (restricted) out.delete("all-ages");
  if (isFreeExperience(source, { kind: "event" })) out.add("free");
  if (fold(source.category) === "music" || fold(source.segment) === "music") out.add("livemusic");
  if (source.christmasRail || /\bchristmas\b/.test(`${fold(name)} ${subtype}`)) out.add("christmas");
  if (fold(source.category) === "halloween") out.add("halloween");
  return out;
}

function placeFacets(row, name, identity, primaryType, types, subcategory) {
  const tn = new Set(types);
  const tags = [...list(row.tags), ...list(row.labels), ...list(row.signals?.labels), ...list(row.vibe_tags || row.vibeTags)];
  const badges = new Set(tags.map((tag) => tagMap.get(fold(tag))).filter(Boolean));
  const source = { ...row, id: row.id || row.place_id, name, types, primaryType };
  const text = recordText(row);
  const said = (pattern) => [fold(name), ...text].some((statement) => hasPositivePhrase(statement, pattern));
  const flag = (...fields) => fields.some((field) => row[field] === true || row.signals?.[field] === true);
  const knownType = (set) => set.has(primaryType) || (!primaryType && types.some((type) => set.has(type)));
  const beach = isBeachRow(source);

  if (beach) {
    if (hasFamilyBeachEvidence(source)) badges.add("family");
    else badges.delete("family");
  } else if (knownType(FAMILY_TYPES) || flag("goodForChildren", "goodForKids", "kid_friendly", "kidFriendly") || said(/\b(?:family friendly|kid friendly|great for kids|good for kids|good for families)\b/)) {
    badges.add("family");
  }
  if (knownType(OUTDOOR_TYPES) || flag("outdoorSeating") || said(/\b(?:open air|outdoor seating|patio seating|outdoor (?:park|market|experience))\b/)) badges.add("outdoor");
  if (knownType(INDOOR_TYPES) || primaryType.includes("museum") || said(/\b(?:indoor (?:playground|arcade|activities)|fully indoors)\b/)) badges.add("indoor");
  if (knownType(NATURE_TYPES) || said(/\b(?:nature trails?|nature preserve|trailhead)\b/)) badges.add("nature");
  if (knownType(ENTERTAINMENT_TYPES)) badges.add("entertainment");
  if (tn.has("museum") || tn.has("art_gallery") || said(/\b(?:museum|gallery)\b/)) badges.add("museum");
  if (said(/\b(?:waterfront|riverfront|riverwalk|on the river|bayfront|beachfront|lakefront|wharf|dockside|boathouse|on the bay|on the water)\b/)) badges.add("waterfront");
  if (overrideFor(source)?.noWater) badges.delete("waterfront");
  if (said(QUERY_PHRASES.rooftop)) badges.add("rooftop");
  if (said(QUERY_PHRASES.romantic)) badges.add("romantic");
  if (flag("liveMusic") || tn.has("concert_hall") || said(/\b(?:live music|live bands?|music hall|jazz club|blues bar|honky tonk|amphitheat[er]+|listening room)\b/)) badges.add("livemusic");
  if (flag("servesCocktails") || tn.has("cocktail_bar") || said(/\b(?:speakeasy|cocktail bar|mixology|apothecary bar)\b/)) badges.add("cocktails");
  if (flag("servesWine") || tn.has("wine_bar") || tn.has("winery") || said(/\b(?:wine bar|winery|vineyard|enoteca|wine room)\b/)) badges.add("wine");
  if (flag("servesBeer") || types.some((type) => /brew/.test(type)) || said(/\b(?:brewery|brewing|brewpub|brew pub|taproom)\b/)) badges.add("beer");
  if (flag("goodForWatchingSports") || tn.has("sports_bar") || said(/\b(?:sports bar|sportsbar|sports grill)\b/)) badges.add("sports");
  if (flag("allowsDogs") || tn.has("dog_park") || said(/\b(?:dog friendly|dog park|pet friendly|allows dogs)\b/)) badges.add("dog");
  if (flag("goodForGroups") || said(QUERY_PHRASES.groups)) badges.add("groups");
  if (tn.has("breakfast_restaurant") || tn.has("brunch_restaurant") || flag("servesBreakfast", "servesBrunch") || said(/\b(?:breakfast|brunch|pancake|waffle|omelette|omelet)\b/)) badges.add("breakfast");
  if (flag("servesLunch")) badges.add("lunch");
  if (flag("servesDinner")) badges.add("dinner");
  if (["coffee_shop", "cafe"].includes(primaryType) || flag("servesCoffee") || said(/\b(?:coffee|cafe|espresso|roaster)\b/)) badges.add("coffee");
  if (["bakery", "ice_cream_shop", "dessert_shop", "donut_shop"].includes(primaryType) || said(/\b(?:bakery|dessert|donuts?|doughnuts?|ice cream|gelato|patisserie|pastry)\b/)) badges.add("dessert");
  if (said(/\b(?:instagrammable|photogenic|photo spots?|scenic|overlook|lookout|lighthouse|observation deck|mural|picturesque|(?:great|beautiful|stunning) views)\b/)) badges.add("instagram");

  const rating = Number(row.rating ?? row.signals?.rating);
  const reviews = Number(row.reviews ?? row.userRatingCount ?? row.signals?.reviews);
  const rawPrice = row.priceNum ?? row.priceLevel ?? row.signals?.priceNum;
  const priceNum = rawPrice != null && rawPrice !== "" ? Number(rawPrice) : null;
  if (rating >= 4.6 && reviews >= 800 || rating >= 4.5 && reviews >= 2500) badges.add("localfav");
  if (rating >= 4.4 && reviews >= 15 && reviews < 800) badges.add("gem");
  if (rating >= 4.2 && priceNum != null && priceNum <= 2) badges.add("value");
  const dateRoom = dateNightFit({ ...source, priceNum, tags: [...badges] });
  if (rating >= 4.4 && dateRoom === "favored") badges.add("datenight");

  if (subcategory === "lunch" || subcategory === "dinner") badges.delete("quickbites");
  if (primaryType === "food_court") badges.delete("datenight");
  const override = overrideFor(source);
  const primaryCuisine = override?.cuisine ? null : cuisineId(TYPE_CUISINE[primaryType]);
  const suppressed = new Set(list(override?.suppressCuisine).map(cuisineId));
  const cuisines = identity === "dining" && primaryType !== "food_court"
    ? [primaryCuisine, cuisineId(cuisineOf(source)), ...list(row.cuisines).map(cuisineId)].filter((id) => id && !suppressed.has(id))
    : [];
  const foodAlias = { steakhouse: "steak", burgers: "burgers", pizza: "pizza", seafood: "seafood", sushi: "sushi", mexican: "mexican", italian: "italian" };
  for (const key of cuisines) if (foodAlias[key.slice(8)]) badges.add(foodAlias[key.slice(8)]);
  const out = new Set([...filterAllowed(identity, [...badges]).shown, ...cuisines]);
  if (badges.has("indoor")) out.add("indoor");
  for (const id of ["quiet", "cozy"]) {
    if (badges.has(id) || text.some((statement) => hasPositivePhrase(statement, QUERY_PHRASES[id]))) out.add(id);
  }
  if (beach) out.add("beach");
  if (isNaturalSpring(source)) out.add("springs");
  if (identity === "tour") out.add("tour");
  if (isFreeExperience(source, { kind: "place" })) out.add("free");
  return out;
}

/** Identify separately named museum and gallery shops, even with inherited museum types. */
export function isMuseumRetailPlace(place) {
  const types = [place?.primary_type || place?.primaryType, ...list(place?.google_types), ...list(place?.types)];
  const hasRetailType = types.some((type) => typeof type === "string" && MUSEUM_RETAIL_TYPES.has(type.toLowerCase()));
  return hasRetailType && MUSEUM_RETAIL_NAME.test(fold(place?.name || place?.title || place?.displayName?.text || place?.displayName));
}

/** Build a profile for an existing place/event, including records with unknown metadata. */
export function experienceProfile(row, { kind } = {}) {
  if (!row || typeof row !== "object") return null;
  const itemKind = kind || row.kind || (row.event_id || row.eventId || row._event ? "event" : "place");
  if (itemKind !== "event" && itemKind !== "place") return null;
  const id = itemKind === "event" ? row.eventId || row.event_id || row.id || row.slug : row.place_id || row.placeId || row.id;
  const name = row.event_name || row.name || row.title || row.displayName?.text || row.displayName || "";
  const primaryType = String(row.primary_type || row.primaryType || "").toLowerCase();
  const types = placeIdentityTypes([...new Set([primaryType, ...list(row.google_types || row.types)]
    .filter((type) => typeof type === "string" && type).map((type) => type.toLowerCase()))], primaryType);
  const museumRetail = itemKind === "place" && isMuseumRetailPlace(row);
  const foodHall = itemKind === "place" && isFoodHallPlace({ ...row, name });
  const catalogType = museumRetail ? "gift_shop" : foodHall ? "food_court" : primaryType;
  const eventCategory = row.category || row.segment || (row.christmas_categories?.length || row.christmasRail ? "holiday" : null);
  const eventSubtype = row.eventSubtype || row.christmas_categories?.[0] || row.subcategory || row.own_categories?.[0] || row.genre || row.christmasRail;
  const nav = itemKind === "event"
    ? classifyEvent({ ...row, category: eventCategory, subcategory: eventSubtype })
    : museumRetail ? { category: "shopping", sub: "giftshops" } : classifyPlace({ ...row, name, primaryType, google_types: types });
  const category = nav?.category || (NAV_CATEGORY_IDS.includes(row.nav?.category) ? row.nav.category : null);
  const subcategory = category && NAV_SUBCATEGORY_IDS[category].includes(nav?.sub || row.nav?.sub) ? nav?.sub || row.nav.sub : null;
  const identity = itemKind === "event" ? "event" : museumRetail ? "shopping" : foodHall ? "dining" : resolveIdentity(types);
  const rawSubtype = fold(itemKind === "event" ? eventSubtype : catalogType);
  const subtype = /^(?:lights|light shows?|light displays?|holiday lights|christmas lights)$/.test(rawSubtype) ? "light display" : rawSubtype || null;
  const facets = itemKind === "event" ? eventFacets(row, name, subtype) : placeFacets(row, name, identity, catalogType, types, subcategory);
  const diningStyle = identity === "dining" && !foodHall && (overrideFor({ name })?.diningStyle || (/\bomakase\b/.test(fold(name)) ? "omakase" : null));
  return { id: id || null, kind: itemKind, category, subcategory, subtype, identity, facets: [...facets].sort(), ...(diningStyle ? { diningStyle } : {}) };
}

export function matchesExperienceFacets(profile, facets) {
  if (!profile) return false;
  return (facets || []).every((value) => {
    const id = experienceFacet(value)?.id;
    return Boolean(id && (id === `category:${profile.category}` || profile.facets.includes(id)));
  });
}

const BROAD_FACETS = new Set(["free", "family", "all-ages", "indoor", "outdoor", "gem", "value", "localfav", "groups", "christmas", "halloween"]);
const DISTINCT_IDENTITIES = new Set(["tour", "spa", "park", "museum", "themePark"]);
const DINING_FORMATS = new Map([["cafes", "coffee"], ["dessert", "dessert"], ["quickbites", "quickbites"], ["breakfast", "breakfast"], ["lunch", "meal"], ["dinner", "meal"]]);
const DINING_OUTINGS = new Set(["datenight", "romantic", "livemusic"]);

function diningFormat(profile) {
  const type = profile.subtype || "";
  if (/^(?:cafe|coffee shop|coffeehouse|tea house)$/.test(type)) return "coffee";
  if (/^(?:bakery|dessert shop|ice cream shop|donut shop)$/.test(type)) return "dessert";
  if (type === "food court") return "food hall";
  if (/^(?:fast food restaurant|fast casual restaurant|meal takeaway|meal delivery|sandwich shop)$/.test(type)) return "quickbites";
  if (/^(?:breakfast restaurant|brunch restaurant)$/.test(type)) return "breakfast";
  if (/^(?:bar|wine bar|cocktail bar|pub|brewery|brewpub|night club)$/.test(type)) return "drinks";
  return DINING_FORMATS.get(profile.subcategory) || (profile.category === "nightlife" ? "drinks" : null);
}

const hasCuisine = (profile) => profile.facets.some((id) => id.startsWith("cuisine:"));

function compatibleDining(seed, candidate, shared) {
  const seedFormat = diningFormat(seed);
  const candidateFormat = diningFormat(candidate);
  const sameOuting = shared.some((id) => DINING_OUTINGS.has(id));
  const sharedCuisine = shared.some((id) => id.startsWith("cuisine:"));
  if (seedFormat === "meal") {
    if (candidateFormat !== "meal" || candidate.category !== "food") return false;
    if (seed.subtype === "sushi restaurant" && !candidate.facets.includes("cuisine:sushi")) return false;
    return !hasCuisine(seed) || sharedCuisine;
  }
  if (seedFormat === "food hall" || candidateFormat === "food hall") return seedFormat === candidateFormat;
  if (seedFormat && candidateFormat && seedFormat !== candidateFormat) {
    if (!(seedFormat === "drinks" && candidateFormat === "meal" && sameOuting)) return false;
  }
  return sameOuting || !hasCuisine(seed) || !hasCuisine(candidate) || sharedCuisine;
}

export function similarExperienceScore(seed, candidate) {
  if (!seed || !candidate || seed.id && seed.kind === candidate.kind && seed.id === candidate.id) return 0;
  const sameKind = seed.kind === candidate.kind;
  const sameCategory = Boolean(seed.category && seed.category === candidate.category);
  if (sameKind && seed.kind === "place" && seed.identity !== candidate.identity && (DISTINCT_IDENTITIES.has(seed.identity) || DISTINCT_IDENTITIES.has(candidate.identity))) return 0;
  const shared = seed.facets.filter((id) => candidate.facets.includes(id));
  if (seed.identity === "dining" && diningFormat(seed) === "meal" && candidate.identity !== "dining") return 0;
  if (seed.identity === "dining" && candidate.identity === "dining" && !compatibleDining(seed, candidate, shared)) return 0;
  const specific = shared.filter((id) => !BROAD_FACETS.has(id));
  const sameSubtype = Boolean(sameKind && seed.subtype && seed.subtype === candidate.subtype);
  const sameSubcategory = Boolean(sameCategory && seed.subcategory && seed.subcategory !== "all" && seed.subcategory === candidate.subcategory);
  if (sameKind && seed.kind === "event" && seed.subtype && candidate.subtype && !sameSubtype && !specific.length) return 0;
  if (!sameSubtype && !sameSubcategory && !specific.length) return 0;
  return (sameCategory ? 2 : 0) + (sameSubcategory ? 3 : 0) + (sameSubtype ? 4 : 0)
    + specific.reduce((score, id) => score + (id.startsWith("cuisine:") ? 3 : 2), 0)
    + (seed.diningStyle && seed.diningStyle === candidate.diningStyle ? 8 : 0)
    + (shared.length - specific.length) * 0.5;
}
