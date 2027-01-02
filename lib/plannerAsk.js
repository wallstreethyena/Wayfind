// lib/plannerAsk.js — what the visitor asked for, read from their words
// (owner 2026-11-28: one recommendation means one, a plan only when asked).
// Client safe: no imports, no network, no clock reads, so the chat sheet can
// use it in the browser and the server can use the same rules.
const NUM_WORDS = { one: 1, single: 1, two: 2, couple: 2, three: 3, few: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
export const MAX_PICKS = 10;
export const DEFAULT_PICKS = 3;

// Typed fast on a phone (owner 2026-12-01: "Something to eat mear by that is quick bite"). Only whole words with one
// plain meaning are fixed, so a real word is never rewritten into another.
const TYPO_FIXES = [
  [/\b(?:mear|neer|nera|naer|nearr)\s*(by|me|here)\b/g, "near $1"],
  [/\b(?:mear|neer|naer)\b(?=\s+(?:my|the|downtown|[A-Z]))/g, "near"],
  [/\bnear\s+by\b/g, "nearby"],
  [/\bclose\s*bye\b/g, "close by"],
  [/\b(?:quik|qick|quck|qiuck|quickk|quikc)\b/g, "quick"],
  [/\b(?:resturants?|restaraunts?|restraunts?|resteraunts?|restuarants?|restaurnts?|restarants?)\b/g, (m) => (/s$/.test(m) ? "restaurants" : "restaurant")],
  [/\b(?:cofee|coffe|cofe|coffie|coffey)\b/g, "coffee"],
  [/\b(?:brekfast|breakfest|breakfeast|brakfast|breakfas)\b/g, "breakfast"],
  [/\b(?:dinnr|dinenr)\b/g, "dinner"],
  [/\b(?:lunh|lunck|luch)\b/g, "lunch"],
  [/\b(?:somthing|somethin|smth|sumthin|somethign)\b/g, "something"],
  [/\b(?:bit|byte)\s+to\s+eat\b/g, "bite to eat"],
  [/\bquick\s+bit\b/g, "quick bite"],
  [/\b(?:cheep|chep)\b/g, "cheap"],
  [/\b(?:hungy|hungary(?=\s+(?:and|but|now)\b)|hungrey|hugry)\b/g, "hungry"],
  [/\b(?:tmrw|tmr|tmrrw|2morrow|tomorow|tommorow|tommorrow)\b/g, "tomorrow"],
  [/\b(?:tonite|2nite|tonigt|tonihgt)\b/g, "tonight"],
];

/** The visitor's words with common phone typos fixed. PURE. */
export function normalizeAskText(text) {
  let t = String(text || "");
  for (const [rx, to] of TYPO_FIXES) t = t.replace(new RegExp(rx.source, rx.flags.includes("i") ? rx.flags : rx.flags + "i"), to);
  return t.replace(/\b[a-z]{8,}\b/gi, (word) => nearestWord(word.toLowerCase()) || word);
}

// Long words people misspell on a phone ("afforsabel", owner 2027-01-01). Long enough that a near miss means only this word.
// The cuisines come from CRAVINGS, so a new one is spell checked the day it is added.
const LONG_BASE = ["affordable", "restaurant", "restaurants", "inexpensive", "breakfast", "vegetarian", "mediterranean"];
let longWords = null;
// Real words and names that sit one slip away from a word above.
const NOT_A_SLIP = new Set(["columbia", "colombia", "argentina", "argentine", "brasilia", "dominica", "ethiopia", "venezuela", "breakfasts", "vegetarians", "vegetation", "expensive",
  "inexpressive", "affirmable", "accordable", "sandfishes", "mediterraegean"]);
function nearestWord(word) {
  longWords ||= [...LONG_BASE, ...CRAVINGS.map((c) => c.key).filter((key) => /^[a-z]{8,}$/.test(key))];
  if (longWords.includes(word) || NOT_A_SLIP.has(word)) return null;
  const room = word.length >= 10 ? 2 : 1;
  return longWords.find((good) => good[0] === word[0] && Math.abs(good.length - word.length) <= room && slips(word, good) <= room && !isEnding(word, good)) || null;
}
/**
 * True when the two words differ only at the end: "americano", "affordably", "mediterraneo", "restaurante". That is another
 * word, often a coffee or a place's name, never a slip (PR #3981 review: "americano near me" was read as american food).
 */
function isEnding(word, good) {
  if (word.at(-1) === good.at(-1)) return false;
  let same = 0;
  while (same < word.length && word[same] === good[same]) same += 1;
  const a = word.slice(same), b = good.slice(same);
  return a.length <= 2 && b.length <= 2 && [...a].sort().join("") !== [...b].sort().join("");
}
/** Edits between two words, a swapped pair counting once. */
function slips(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

// "Quick" means counter service, grab and go, fast casual: what a person on a lunch break wants.
const QUICK_ASK_RX = /\b(?:quick\s+(?:bites?|eats?|food|lunch|dinner|snacks?|meals?|stop|something|bite\s+to\s+eat)|something\s+quick|grab\s*(?:and|&|n|'n')\s*go|grab\s+(?:a\s+)?(?:bite|something|quick)|on\s+the\s+go|fast\s+(?:food|casual|bite|eats?)|bite\s+to\s+eat|snacks?|take\s?out|to[\s-]go\s+(?:food|lunch|order)|counter\s+service|in\s+a\s+(?:hurry|rush)|(?:eat|food)\s+(?:fast|quick(?:ly)?))\b/;

// "Near" means close to the visitor, not the metro.
export const NEAR_RX = /\b(?:near\s+(?:me|here|us)|nearby|close\s+by|close\s+to\s+(?:me|here|us)|around\s+(?:me|here|us)|walking\s+distance|closest|nearest|not\s+far|in\s+the\s+area|down\s+the\s+street|minutes?\s+away|right\s+around)\b/i;
const CHEAP_RX = /\b(?:cheap|cheapest|inexpensive|budget|affordable|bargain|low[\s-]cost|under\s+\$?(?:[1-9]|1\d|20)\b|not\s+(?:too\s+)?(?:expensive|pricey))\b/i;
const LATE_RX = /\b(?:open\s+late|late\s+night|late[\s-]night|after\s+(?:10|11|midnight)|midnight)\b/i;

/**
 * The modifiers around the subject: near the visitor, cheap, quick, late. PURE.
 * Kept apart from readAsk() so its { kind, count, subject } answer stays the same shape.
 */
export function askedModifiers(text) {
  const t = normalizeAskText(text).toLowerCase();
  return {
    near: NEAR_RX.test(t),
    cheap: CHEAP_RX.test(t),
    quick: QUICK_ASK_RX.test(t),
    late: LATE_RX.test(t),
  };
}

// What a pick can be. Each subject: words that ask for it, words a matching
// place carries (type, tags, name), search phrases, and its plural noun.
export const SUBJECTS = [
  { key: "events", ask: /\bevents?\b/, match: null, q: ["events"], noun: ["event", "events"], kind: "event" },
  { key: "brunch", ask: /\bbrunch\b/, match: /\b(brunch|breakfast|cafe|diner|bakery)\b/, q: ["brunch", "breakfast"], noun: ["brunch spot", "brunch spots"], food: true },
  { key: "breakfast", ask: /\bbreakfast\b/, match: /\b(breakfast|brunch|cafe|diner|bakery)\b/, q: ["breakfast"], noun: ["breakfast spot", "breakfast spots"], food: true },
  { key: "coffee", ask: /\b(coffee|cafe|caf[eé]s?|espresso|latte)\b/, match: /\b(coffee|cafe|espresso|bakery)\b/, q: ["coffee"], noun: ["coffee shop", "coffee shops"], food: true },
  { key: "dessert", ask: /\b(dessert|ice\s*cream|gelato|bakery|donuts?|cupcakes?)\b/, match: /\b(dessert|ice cream|ice_cream|gelato|bakery|donut|creamery|sweets?)\b/, q: ["dessert ice cream"], noun: ["dessert spot", "dessert spots"], food: true },
  // A quick bite (owner 2026-12-01: "quick bite near by" got an 18 mile seafood restaurant). Placed after coffee and
  // dessert so "quick coffee" stays coffee, before every meal so "quick lunch" is counter service. The server ranks
  // these on the place's quick-service identity (lib/quickService.js), never on the words alone; `match` is only the
  // fallback evidence for rows with no Google type.
  { key: "quick", ask: QUICK_ASK_RX, match: /\b(fast food|fast food restaurant|sandwich|sandwich shop|deli|meal takeaway|takeout|food court|bagel|donut|taco|tacos|taqueria|pizzeria|burrito|poke|food truck|quickbites|counter)\b/, q: ["quick casual eats and fast food", "sandwich deli tacos"], noun: ["quick bite", "quick bites"], food: true, quick: true },
  { key: "bars", ask: /\b(bars?|pubs?|drinks?|cocktails?|brewer(?:y|ies)|beer|wine\s+bars?|happy\s+hour|nightlife)\b/, match: /\b(bar|bars|pub|brewery|brewing|cocktail|lounge|nightlife|night_club|wine_bar|taproom|tavern|saloon|speakeasy)\b/, q: ["bars", "cocktail bar"], noun: ["bar", "bars"] },
  { key: "live_music", ask: /\blive\s+music\b/, match: /\b(live music|music venue|concert|jazz|bar|lounge)\b/, q: ["live music"], noun: ["live music spot", "live music spots"] },
  { key: "beach", ask: /\bbeach(es)?\b/, match: /\b(beach|beaches)\b/, q: ["beaches"], noun: ["beach", "beaches"], outdoor: true },
  { key: "parks", ask: /\b(parks?|trails?|hikes?|hiking|nature|gardens?)\b/, match: /\b(park|trail|garden|preserve|nature|springs?)\b/, q: ["parks", "nature"], noun: ["park", "parks"], outdoor: true },
  { key: "museums", ask: /\b(museums?|galler(?:y|ies)|art)\b/, match: /\b(museum|gallery|art)\b/, q: ["museums"], noun: ["museum", "museums"] },
  { key: "kids", ask: /\b(kids?|children|family|families|toddlers?)\b(?=[\s\S]*\b(?:things?|activit|fun|spots?|places?|ideas?)\b)/, match: /\b(kids?|family|zoo|aquarium|playground|museum|trampoline|arcade|bowling|park|amusement)\b/, q: ["things to do with kids", "family fun"], noun: ["family spot", "family spots"] },
  { key: "dinner", ask: /\b(dinner|supper)\b/, match: /\b(restaurant|steak|seafood|italian|sushi|grill|bistro|kitchen|food|dining|eatery|tavern|mexican|thai|cuban|pizza)\b/, q: ["dinner", "restaurants"], noun: ["dinner spot", "dinner spots"], food: true },
  { key: "lunch", ask: /\blunch\b/, match: /\b(restaurant|cafe|deli|sandwich|grill|kitchen|food|tacos?|pizza|burger|eatery)\b/, q: ["lunch", "restaurants"], noun: ["lunch spot", "lunch spots"], food: true },
  { key: "food", ask: /\b(restaurants?|food|eat|eats|dining|diners?|eatery|eateries|hungry|sushi|steak(?:house)?|seafood|pizza|tacos?|burgers?|italian|mexican|cuban|thai|bbq|barbecue)\b/, match: /\b(restaurant|steak|seafood|italian|sushi|grill|bistro|kitchen|food|dining|eatery|pizza|pizzeria|tacos?|taqueria|burritos?|burger|mexican|cuban|thai|bbq|barbecue|cafe|diner|deli|sandwich(?:es)?|subs|bagels?|poke|ramen|noodles?|wings|chinese|japanese|indian|greek|mediterranean|vietnamese|korean|caribbean|meal takeaway)\b/, q: ["restaurants"], noun: ["restaurant", "restaurants"], food: true },
  { key: "fun", ask: /\b(fun|things?\s+to\s+do|activit(?:y|ies)|(?:some|any)thing\s+to\s+do|what\s+can\s+(?:the|my|our)\s+(?:kids|family|children)\s+do|attractions?|entertainment|date\s+night)\b/, match: null, q: ["things to do", "fun activities"], noun: ["fun spot", "fun spots"] },
];

// A craving: the dish or cuisine the visitor named (owner 2026-12-12: "one good place for tacos" from Parrish got a
// brunch restaurant 7.7 miles away while a taqueria sat 0.4 miles off). `ask` reads their words, `match` is what a
// matching place carries in its name, type or tags, `q` is the search phrase and `noun` is how the reply names it.
export const CRAVINGS = [
  // National kitchens come first, so "korean bbq" is Korean and "brazilian steakhouse" is Brazilian. Every cuisine
  // Wayfind stores on a place (lib/cuisine.js ALL_CUISINES) has to be readable here: until 2027-01-01 "brazilian" was
  // not, so the word was dropped and a visitor in Kissimmee got an ice cream shop while 30 Brazilian kitchens sat in the
  // inventory. scripts/test-chat-understands-asks.mjs fails when a stored cuisine is missing. `not` is what a look alike
  // is (Google files acai counters under Brazilian), and `primaryOnly` leaves out Google's secondary types.
  { key: "brazilian", ask: /\b(?:bra[sz]il(?:ian|ians|eir[ao]s?)?|churrasc\w*|rodizio|feijoada|picanha|p[aã]o de queijo|coxinhas?|moqueca|pastel de feira)(?![a-zà-ÿ])/, match: /\b(?:bra[sz]il\w*|churrasc\w*|rodizio|feijoada|picanhas?|gauch[ao]\w*|mineir[ao])\b/, not: /\b(?:a[cç]a[ií]|juice|smoothies?|vitality bowls|playa bowls|3\s*natives)/, primaryOnly: true, q: "brazilian restaurant", noun: ["Brazilian spot", "Brazilian spots"] },
  { key: "korean", ask: /\b(?:korean|k[\s-]?bbq|bibimbap|bulgogi|kimchi)\b/, match: /\b(?:korean|k[\s-]?bbq|k[\s-]?pot|bibimbap|bulgogi)\b/, q: "korean restaurant", noun: ["Korean spot", "Korean spots"] },
  { key: "peruvian", ask: /\b(?:peruvian|peruan[ao]|lomo\s+saltado|ceviche)\b/, match: /\b(?:peruvian|peruan[ao]|peru|ceviche|cevicheria|anticuch\w*)\b/, q: "peruvian restaurant", noun: ["Peruvian spot", "Peruvian spots"] },
  { key: "colombian", ask: /\b(?:colombian|colombian[ao]|arepas?|bandeja\s+paisa)\b/, match: /\b(?:colombian|colombian[ao]|arepas?|bandeja paisa)\b/, q: "colombian restaurant", noun: ["Colombian spot", "Colombian spots"] },
  { key: "venezuelan", ask: /\b(?:venezuelan|venezolan[ao]|cachapas?|teque[nñ]os?)\b/, match: /\b(?:venezuelan|venezolan[ao]|cachapas?|teque[nñ]os?|arepas?)\b/, q: "venezuelan restaurant", noun: ["Venezuelan spot", "Venezuelan spots"] },
  { key: "puerto_rican", ask: /\b(?:puerto\s+ric(?:an|o)|boricua|mofongo|pernil|lechon(?:era)?)\b/, match: /\b(?:puerto[\s-]ric(?:an|o)|boricua|mofongo|lechonera)\b/, q: "puerto rican restaurant", noun: ["Puerto Rican spot", "Puerto Rican spots"] },
  { key: "dominican", ask: /\b(?:dominican|dominican[ao]|mangu|chimis?)\b/, match: /\bdominican[ao]?\b/, q: "dominican restaurant", noun: ["Dominican spot", "Dominican spots"] },
  { key: "haitian", ask: /\b(?:haitian|griot|pikliz)\b/, match: /\b(?:haitian|griot)\b/, q: "haitian restaurant", noun: ["Haitian spot", "Haitian spots"] },
  { key: "jamaican", ask: /\b(?:jamaican|jerk\s+(?:chicken|pork)|oxtails?)\b/, match: /\b(?:jamaican?|jerk)\b/, q: "jamaican restaurant", noun: ["Jamaican spot", "Jamaican spots"] },
  { key: "salvadoran", ask: /\b(?:salvador(?:an|ian|ean)|pupusas?|pupuseria)\b/, match: /\b(?:salvador\w*|pupusas?|pupuseria)\b/, q: "salvadoran restaurant", noun: ["Salvadoran spot", "Salvadoran spots"] },
  { key: "argentine", ask: /\b(?:argentin(?:e|ian|ean|a)|choripan|parrilla)\b/, match: /\b(?:argentin\w*|parrilla|choripan)\b/, q: "argentine restaurant", noun: ["Argentine spot", "Argentine spots"] },
  { key: "vietnamese", ask: /\b(?:vietnamese|pho|banh\s+mi)\b/, match: /\b(?:vietnamese|pho|banh mi)\b/, q: "vietnamese pho", noun: ["Vietnamese spot", "Vietnamese spots"] },
  { key: "filipino", ask: /\b(?:filipin[ao]|pinoy|lumpia)\b/, match: /\b(?:filipin[ao]|pinoy|lumpia)\b/, q: "filipino restaurant", noun: ["Filipino spot", "Filipino spots"] },
  { key: "indonesian", ask: /\bindonesian\b/, match: /\bindonesian\b/, q: "indonesian restaurant", noun: ["Indonesian spot", "Indonesian spots"] },
  { key: "ethiopian", ask: /\b(?:ethiopian|eritrean|injera)\b/, match: /\b(?:ethiopian|eritrean|habesha|injera)\b/, q: "ethiopian restaurant", noun: ["Ethiopian spot", "Ethiopian spots"] },
  { key: "african", ask: /\b(?:(?:west\s+|east\s+)?african|nigerian|jollof|ghanaian)\b(?!\s+american)/, match: /\b(?:african|nigerian|jollof|ghanaian|ethiopian|eritrean)\b/, q: "african restaurant", noun: ["African spot", "African spots"] },
  { key: "turkish", ask: /\b(?:turkish|d[oö]ner)\b/, match: /\b(?:turkish|doner|kebap|anatolia\w*)\b/, q: "turkish restaurant", noun: ["Turkish spot", "Turkish spots"] },
  { key: "lebanese", ask: /\blebanese\b/, match: /\blebanese\b/, q: "lebanese restaurant", noun: ["Lebanese spot", "Lebanese spots"] },
  { key: "afghan", ask: /\bafghan(?:i)?\b/, match: /\bafghan(?:i)?\b/, q: "afghan restaurant", noun: ["Afghan spot", "Afghan spots"] },
  { key: "middle_eastern", ask: /\b(?:middle\s+eastern|shawarma|kebabs?|kabobs?|persian|arab(?:ic)?\s+food)\b/, match: /\b(?:middle[\s-]eastern|shawarma|kebabs?|kabobs?|persian|lebanese|falafel)\b/, q: "middle eastern restaurant", noun: ["Middle Eastern spot", "Middle Eastern spots"] },
  { key: "french", ask: /\b(?:french(?!\s+(?:fr(?:y|ies)|toast|quarter|bulldogs?))|cr[eê]pes?|bistro)\b/, match: /\b(?:french|cr[eê]pes?|cr[eê]perie|brasserie)\b/, q: "french restaurant", noun: ["French spot", "French spots"] },
  { key: "spanish", ask: /\b(?:spanish\s+(?:food|restaurants?|cuisine|tapas|places?|spots?|dinner|lunch)|tapas|paella)\b/, match: /\b(?:spanish|tapas|paella)\b/, q: "spanish tapas", noun: ["Spanish spot", "Spanish spots"] },
  { key: "caribbean", ask: /\b(?:caribbean\s+(?:food|restaurants?|cuisine|places?|spots?)|trinidadian|west\s+indian|roti)\b/, match: /\b(?:caribbean|trinidad\w*|west indian|roti|jamaican|bajan)\b/, q: "caribbean restaurant", noun: ["Caribbean spot", "Caribbean spots"] },
  { key: "soul_food", ask: /\b(?:soul\s+food|southern\s+(?:food|cooking)|collard\s+greens)\b/, match: /\b(?:soul[\s-]food|southern)\b/, q: "soul food", noun: ["soul food spot", "soul food spots"] },
  { key: "latin", ask: /\b(?:latin(?:\s+american)?\s+(?:food|restaurants?|cuisine|places?|spots?)|comida\s+latina)\b/, match: /\b(?:latin|latin[\s-]american|cuban|colombian|peruvian|venezuelan|puerto[\s-]rican|dominican)\b/, q: "latin american restaurant", noun: ["Latin spot", "Latin spots"] },
  { key: "asian", ask: /\basian\b/, match: /\b(?:asian|chinese|japanese|thai|korean|vietnamese|sushi|ramen)\b/, q: "asian restaurant", noun: ["Asian spot", "Asian spots"] },
  { key: "american", ask: /\b(?:new\s+)?american\s+(?:food|restaurants?|cuisine|diners?|places?|spots?|dinners?|lunch|breakfast|kitchens?|grills?)\b/, match: /\b(?:american|burgers?|diner)\b/, q: "american restaurant", noun: ["American spot", "American spots"] },
  { key: "tacos", ask: /\b(?:tacos?|taqueria|burritos?|quesadillas?|tex[\s-]?mex)\b/, match: /\b(?:tacos?|taqueria|burritos?|mexican|tex[\s-]?mex|cantina)\b/, q: "tacos mexican", noun: ["taco spot", "taco spots"] },
  { key: "mexican", ask: /\bmexican\b/, match: /\b(?:mexican|tacos?|taqueria|burritos?|cantina|tex[\s-]?mex)\b/, q: "mexican restaurant", noun: ["Mexican spot", "Mexican spots"] },
  { key: "pizza", ask: /\b(?:pizzas?|pizzeria|slice)\b/, match: /\b(?:pizzas?|pizzeria)\b/, q: "pizza", noun: ["pizza spot", "pizza spots"] },
  { key: "sushi", ask: /\b(?:sushi|sashimi|hibachi|japanese)\b/, match: /\b(?:sushi|sashimi|hibachi|japanese|ramen)\b/, q: "sushi japanese", noun: ["sushi spot", "sushi spots"] },
  { key: "burgers", ask: /\b(?:burgers?|cheeseburgers?|hamburgers?)\b/, match: /\b(?:burgers?|hamburgers?)\b/, q: "burgers", noun: ["burger spot", "burger spots"] },
  { key: "bbq", ask: /\b(?:bbq|barbecue|barbeque|brisket|ribs|smokehouse)\b/, match: /\b(?:bbq|barbecue|barbeque|smokehouse|smoked)\b/, q: "bbq barbecue", noun: ["BBQ spot", "BBQ spots"] },
  { key: "seafood", ask: /\b(?:seafood|oysters?|grouper|shrimp|crab|lobster|fish\s+(?:tacos?|fry|sandwich)|fish)\b/, match: /\b(?:seafood|oysters?|fish|crab|lobster|raw bar)\b/, q: "seafood", noun: ["seafood spot", "seafood spots"] },
  { key: "steak", ask: /\b(?:steaks?|steakhouse|ribeye|filet)\b/, match: /\b(?:steaks?|steakhouse|chophouse)\b/, q: "steakhouse", noun: ["steak spot", "steak spots"] },
  { key: "italian", ask: /\b(?:italian|pasta|spaghetti|lasagna)\b/, match: /\b(?:italian|pasta|trattoria|ristorante|osteria)\b/, q: "italian restaurant", noun: ["Italian spot", "Italian spots"] },
  { key: "cuban", ask: /\b(?:cuban|cubano|cuban\s+sandwich)\b/, match: /\b(?:cuban|cubano)\b/, q: "cuban restaurant", noun: ["Cuban spot", "Cuban spots"] },
  { key: "thai", ask: /\b(?:thai|pad\s+thai)\b/, match: /\bthai\b/, q: "thai restaurant", noun: ["Thai spot", "Thai spots"] },
  { key: "chinese", ask: /\b(?:chinese|dumplings?|lo\s+mein|fried\s+rice)\b/, match: /\b(?:chinese|dumplings?|wok|szechuan|sichuan)\b/, q: "chinese restaurant", noun: ["Chinese spot", "Chinese spots"] },
  { key: "indian", ask: /\b(?:indian(?!\s+(?:rocks|shores|river|harbou?r|pass|key|creek|lake|mound))|curry|tikka|naan|biryani)\b/, match: /\b(?:indian|curry|tandoor)\b/, q: "indian restaurant", noun: ["Indian spot", "Indian spots"] },
  { key: "wings", ask: /\b(?:wings|chicken\s+wings)\b/, match: /\bwings?\b/, q: "chicken wings", noun: ["wing spot", "wing spots"] },
  { key: "chicken", ask: /\b(?:fried\s+chicken|chicken\s+(?:sandwich|tenders?|fingers))\b/, match: /\bchicken\b/, q: "fried chicken", noun: ["chicken spot", "chicken spots"] },
  { key: "ramen", ask: /\b(?:ramen|pho|noodles?|vietnamese)\b/, match: /\b(?:ramen|pho|noodles?|vietnamese)\b/, q: "ramen pho noodles", noun: ["noodle spot", "noodle spots"] },
  { key: "sandwiches", ask: /\b(?:sandwich(?:es)?|subs?|hoagies?|deli)\b/, match: /\b(?:sandwich(?:es)?|subs?|deli|hoagies?)\b/, q: "sandwich deli", noun: ["sandwich spot", "sandwich spots"] },
  { key: "greek", ask: /\b(?:greek|gyros?|mediterranean|falafel|hummus)\b/, match: /\b(?:greek|gyros?|mediterranean|falafel)\b/, q: "greek mediterranean", noun: ["Mediterranean spot", "Mediterranean spots"] },
  { key: "vegan", ask: /\b(?:vegan|vegetarian|plant[\s-]based)\b/, match: /\b(?:vegan|vegetarian|plant based)\b/, q: "vegan vegetarian", noun: ["vegan friendly spot", "vegan friendly spots"] },
  { key: "poke", ask: /\b(?:poke|hawaiian)\b/, match: /\b(?:poke|hawaiian)\b/, q: "poke", noun: ["poke spot", "poke spots"] },
  { key: "donuts", ask: /\b(?:donuts?|doughnuts?)\b/, match: /\b(?:donuts?|doughnuts?)\b/, q: "donuts", noun: ["donut shop", "donut shops"] },
  { key: "ice_cream", ask: /\b(?:ice\s*cream|gelato|frozen\s+yogurt|froyo)\b/, match: /\b(?:ice cream|gelato|creamery|frozen yogurt)\b/, q: "ice cream", noun: ["ice cream spot", "ice cream spots"] },
];

// What the visitor ruled out ("not the beach", "forget food", "thats not a bar"). Read word by word, "not seafood" held
// "seafood" and got seafood (Santa bug hunt 2026-12-24). Only a refusal right before a kind of place counts, so
// "why not dinner", "don't forget dessert" and "not far from the beach" stay asks.
const REFUSAL_RX = /\b(?:not|no|no\s+more|forget(?:\s+about)?|skip|avoid|except|besides|anything\s+but|other\s+than|rather\s+than|instead\s+of|excluding|sick\s+of|tired\s+of|hates?|(?:don'?t|dont|do\s+not)\s+(?:want|like|eat|feel\s+like)|not\s+in\s+the\s+mood\s+for)\s+(?:(?:a|an|the|any|another|more|to|at|in|go|going|just)\s+)*/gi;
// No regex lookbehind here: this file ships to the browser, and Safari before iOS 16.4 cannot parse one.
const NOT_A_REFUSAL_BEFORE = /\b(?:why|don'?t|dont|do\s+not|can'?t|cannot|never|if)\s+$/i;
// "Those are not brazilian" complains about what was shown and asks for it again; it never rules it out (owner
// 2027-01-01). "Something that's not a bar", mid sentence, still rules bars out.
const COMPLAINT_BEFORE = /(?:\b(?:those|these|they|none\s+of\s+(?:them|those|these))\s*(?:are|were|['’]?re)\s+|(?:^|[.!?,]\s*)(?:(?:no|bro|dude|man|but|um|wait|hey)[\s,]+)*(?:that|this|it)\s*(?:is|was|['’]?s)\s+)$/i;
const NOT_REFUSABLE = new Set(["events", "quick", "kids", "fun"]);
// The ways people name an allergen, and the one name Wayfind keeps for each (review of #3955, 2026-12-31: "peanut and
// shellfish allergies" held one of the two, and "allergic to oysters" held nothing).
const ALLERGEN = "shell\\s?fish|shrimps?|prawns?|crabs?|lobsters?|oysters?|clams?|mussels?|scallops?|craw\\s?fish|crayfish|calamari|squid|octopus|conch|crustaceans?|mollus[ck]s?|sea\\s?food|fish|salmon|tuna|cod|peanut\\s+butter|peanuts?|tree\\s?-?nuts?|walnuts?|almonds?|cashews?|pecans?|pistachios?|hazelnuts?|macadamias?|nuts?|dairy|milk|cheese|butter|lactose|eggs?|wheat|gluten|soya?|soy\\s?beans?|sesame|tahini";
// Foods our notes are not read for. The allergy is still held, so every food answer says to call ahead.
const OTHER_FOODS = [["kiwis?", "kiwi"], ["strawberr(?:y|ies)", "strawberries"], ["mango(?:e?s)?", "mango"], ["bananas?", "bananas"], ["avocados?", "avocado"], ["corn", "corn"], ["mustard", "mustard"],
  ["mushrooms?", "mushrooms"], ["tomato(?:es)?", "tomatoes"], ["garlic", "garlic"], ["onions?", "onions"], ["citrus", "citrus"], ["coconuts?", "coconut"], ["celery", "celery"], ["sulfites?", "sulfites"], ["msg", "MSG"],
  ["pork", "pork"], ["beef", "beef"], ["chicken", "chicken"], ["pineapples?", "pineapple"], ["cinnamon", "cinnamon"]];
const OTHER_FOOD = OTHER_FOODS.map(([w]) => w).join("|");
const FOOD_WORD = `(?:${ALLERGEN}|${OTHER_FOOD})\\b`;
// "peanuts, shellfish and dairy", "fish/shellfish", "nuts & eggs". Kept plain: bounded repeats here took half a second to
// compile on the first message (2026-12-31).
const JOIN = "(?:\\s*[,/&]\\s*(?:(?:and|or)\\s+)?|\\s+(?:and|or|plus)\\s+)";
const ALLERGEN_LIST = `${FOOD_WORD}(?:${JOIN}(?:(?:all|any|to)\\s+)*${FOOD_WORD})*`;

// Where a message names an allergy, read word by word (reviews of #3955, 2026-12-31: one long pattern missed "a shellfish
// and a peanut allergy" and "allergic to cats and shellfish", and could be made to hang). Each word is visited a fixed
// number of times. A hyphen inside a word reads as a space ("tree-nut", "peanut-allergic"); " - " ends a list.
const ANCHOR_RX = /\b(?:all?erg(?:ic|y|ies|ys)|allergens(?=\s*(?::|are|include))|intoleran(?:t|ces?)|sensitiv(?:e|ity|ities)|anaphyla\w+|(?:can(?:'|’)?t|cannot|can\s+not|unable\s+to|not\s+able\s+to|not\s+allowed(?:\s+to)?)\s+(?:eat|have|do|tolerate|touch|be\s+(?:around|near)))\b/gi;
const TOKEN_RX = /[a-z][a-z'’]*|\d+|\n|[^\sa-z0-9]/gi;
const GLUE = new Set("and or plus n as well also to of both all any most some the a an my his her our raw fresh cooked certain kinds kind types type other even eating either every severe severely bad mild deadly known food foods including".split(" "));
const LINKS = new Set([",", "&", "/", "+", "(", ")", ";", "and", "or", "plus", "n"]);
const LIST_ENDS = new Set("but only just so where what which who when how why find show near nearby for please can could want need looking not except i im we is in on with that this there none do does get give tell let have love loves dinner lunch breakfast brunch best good great lol haha restaurant restaurants place places spot spots somewhere anywhere tonight today tomorrow open then thanks".split(" "));
const FOOD_RX = new RegExp(`^${FOOD_WORD}`, "i");
const MAX_UNKNOWN = 6;

/** Every allergy named in the words: [{ start, end, names, denied }]. PURE. */
function allergySpans(text) {
  const t = String(text || "").replace(/\b(no|not|without)[-_]/gi, "$1,").replace(/([a-z])[-_](?=[a-z])/gi, "$1 ").replace(/[•*·]/g, "-");
  const tokens = [];
  for (const m of t.matchAll(TOKEN_RX)) {
    if (tokens.length && m.index < tokens.at(-1).end) continue;
    const food = /[a-z]/i.test(m[0]) ? FOOD_RX.exec(t.slice(m.index, m.index + 24)) : null;
    const end = m.index + (food ? food[0].length : m[0].length);
    tokens.push({ start: m.index, end, word: (food ? food[0] : m[0]).toLowerCase(), food: Boolean(food) });
  }
  const spans = [];
  for (const m of t.matchAll(ANCHOR_RX)) {
    const from = tokens.findIndex((k) => k.start >= m.index), after = tokens.findIndex((k) => k.start >= m.index + m[0].length);
    if (from < 0) continue;
    const cannot = /^(?:can|unable|not)/i.test(m[0]);
    let start = m.index, end = m.index + m[0].length, names = [], lastJoin = "";
    // Before: "peanut and shellfish allergies", "a shellfish and a peanut allergy".
    let at = from - 1, bare = true;
    for (; !cannot && at >= 0; at -= 1) {
      const k = tokens[at];
      if (k.food) { names.unshift(k.word); start = k.start; continue; }
      if (at === from - 1 && /^[\n–—-]$/.test(k.word)) continue; // "shellfish - allergy"
      if (names.length && /^(?:[,&/+]|and|or|plus|n)$/.test(k.word)) { if (names.length === 1) lastJoin ||= k.word; if (!/^(?:,|or)$/.test(k.word)) bare = false; continue; }
      if (!GLUE.has(k.word)) break;
      if (!/^(?:any|food|known)$/.test(k.word)) bare = false;
    }
    const before = names.length > 0;
    // Denied only when nothing else can be meant: "no shellfish allergy", "no peanut, soy or shellfish allergies", "don't have
    // any nut allergy". In "No pork, shellfish allergy", "No pork - shellfish allergy", "No pork and a shellfish allergy" and "not a
    // mild shellfish allergy" the "no" is about something else, so the food next to "allergy" is held.
    const quantifier = tokens.slice(at + 1, from).some((k) => k.word === "any");
    const negated = /^(?:no|not|without)$/.test(tokens[at]?.word || "") || (quantifier && /\b(?:no|not|never|without|\w+n['’]?t)\b/i.test(t.slice(Math.max(0, start - 40), start)));
    // "No, shellfish allergy": a comma right after the "no" ends it.
    const between = tokens.slice(at + 1, from), apart = between.slice(0, Math.max(0, between.findIndex((k) => k.food))).some((k) => LINKS.has(k.word)) || /^[\n–—-]$/.test(tokens[from - 1]?.word || "");
    const denied = negated && !apart && bare && (names.length < 2 || lastJoin === "or");
    // After: "allergic to peanuts, cats and shellfish", "allergies: shellfish, peanuts".
    let i = after < 0 ? tokens.length : after, open = cannot, unknown = 0;
    while (i < tokens.length && (/^(?:to|of|is|are|include|includes|[:=])$/.test(tokens[i].word) || (!before && !cannot && /^[\n–—-]$/.test(tokens[i].word) && tokens[i + 1]?.food))) { open = true; i += 1; }
    // "I have food allergies, shellfish and peanuts" and "a food allergy (shellfish)": only foods may follow, no other word.
    let foodsOnly = false;
    if (!open && !before && /^all?erg(?:y|ies|ys)$/i.test(m[0]) && /^[,(;?\n–—-]$/.test(tokens[i]?.word || "")) { open = true; foodsOnly = true; i += 1; }
    if (/^(?:is|are|[\n–—-])$/.test(tokens[i - 1]?.word || "")) foodsOnly = true;
    // "Allergic shellfish", "nuts - allergy soy". A food after "peanut allergy" is what they want to eat, unless "also peanuts" or "and peanuts" ends the thought.
    if (tokens[i]?.food && (/^all?ergic$/i.test(m[0]) || (before && !tokens[from - 1]?.food))) open = true;
    let more = i;
    while (before && /^(?:,|also|and|plus)$/.test(tokens[more]?.word || "")) more += 1;
    if (more > i && tokens[more - 1].word !== "," && tokens[more]?.food && !/^[a-z]/.test(tokens[more + 1]?.word || "")) { open = true; foodsOnly = true; }
    const list = [];
    // "Peanuts and shellfish, I'm allergic to both": the foods were named just before.
    if (open && !cannot && /^(?:both|them|these|those|it|that)$/.test(tokens[i]?.word || "") && !tokens[i + 1]?.food) {
      for (let b = from - 1; b >= 0 && !/^[.!?]$/.test(tokens[b].word); b -= 1) if (tokens[b].food) list.unshift(tokens[b].word);
    }
    // "No peanuts, I'm allergic", "my son is allergic, no peanuts": the food is in the words around it.
    const alone = /^all?ergic$/i.test(m[0]) && !before && !open && !/^(?:not|never|no|n['’]?t|isn['’]?t|aren['’]?t)$/.test(tokens[at]?.word || "") && (tokens[i]?.word === "so" || !/^(?:[a-z]|\d)/.test(tokens[i]?.word || ""));
    if (alone) {
      let b = i;
      while (/^(?:[^a-z]|so|please|and|,)$/.test(tokens[b]?.word || "")) b += 1;
      if (/^(?:no|avoid|skip|without|nothing)$/.test(tokens[b]?.word || "")) for (b += 1; tokens[b] && (tokens[b].food || /^(?:with|no)$/.test(tokens[b].word) || LINKS.has(tokens[b].word) || GLUE.has(tokens[b].word)); b += 1) if (tokens[b].food) list.push(tokens[b].word);
      for (b = from - 1; !list.length && b >= 0 && b > from - 14; b -= 1) if (tokens[b].food) while (b >= 0 && (tokens[b].food || tokens[b].word === "no" || LINKS.has(tokens[b].word) || GLUE.has(tokens[b].word))) { if (tokens[b].food) list.unshift(tokens[b].word); b -= 1; }
    }
    for (; !alone && i < tokens.length; i += 1) {
      const k = tokens[i];
      // "Allergies: shellfish - peanuts", and the same with bullets.
      if (open && list.length && /^[\n–—-]$/.test(k.word)) {
        const n = /^[\n–—-]$/.test(tokens[i + 1]?.word || "") ? i + 2 : i + 1;
        if (tokens[n]?.food && !/^[a-z]/.test(tokens[n + 1]?.word || "")) { i = n - 1; continue; }
      }
      if (k.food) { list.push(k.word); end = k.end; if (!open && before) { list.pop(); end = m.index + m[0].length; break; } continue; }
      if (LINKS.has(k.word) || (/^[\n–—-]$/.test(k.word) && !list.length)) { if (!open && !list.length) break; continue; }
      if (GLUE.has(k.word) || (/^(?:with|containing|made)$/.test(k.word) && /^(?:anything|everything|foods?|dishes|things)$/.test(tokens[i - 1]?.word || ""))) continue;
      if (!open || cannot || foodsOnly || LIST_ENDS.has(k.word) || !/^[a-z]/.test(k.word) || (unknown += 1) > MAX_UNKNOWN) break;
    }
    // "I can't have chicken wings again" and "can't eat out" are not allergies: only a food our notes are read for counts.
    if (cannot && (!list.some((w) => allergenName(w) !== "food") || /^\W*(?:again|every|twice|tacos?|sandwich(?:es)?|wings|night)\b/i.test(t.slice(end))
      || (/\bdo$/i.test(m[0]) && /^\W*(?:tonight|today|tomorrow|right\s+now|this|for)\b/i.test(t.slice(end))))) continue;
    if (!before && !list.length && !/^all?erg/i.test(m[0])) continue;
    let said = [...names, ...list];
    if (!said.length && /\bfood\s+$/i.test(t.slice(0, m.index))) said = ["food"];
    // "No pork, allergic to shellfish": the "no" is about what comes before "allergic".
    if (denied) said = before ? list : [];
    else if (negated && names.length > 1) said = [names.at(-1), ...list];
    // "I'm not allergic to fish, only shellfish": what follows "only" is the allergy.
    const only = denied && /^[\s,]{0,4}(?:but|only|just|except)\s+(?:(?:only|just|to|for)\s+){0,2}/i.exec(t.slice(end));
    if (only) for (let b = tokens.findIndex((k) => k.start >= end + only[0].length); b >= 0 && b < tokens.length && (tokens[b].food || LINKS.has(tokens[b].word) || GLUE.has(tokens[b].word)); b += 1) if (tokens[b].food) { said.push(tokens[b].word); end = tokens[b].end; }
    spans.push({ start, end, names: said, denied });
  }
  for (const m of t.matchAll(/\bgluten\s+free\b|\bc(?:o)?eliac\b/gi)) {
    if (!/\b(?:no|not|any|without)\s+$/i.test(t.slice(0, m.index))) spans.push({ start: m.index, end: m.index + m[0].length, names: ["gluten"], denied: false });
  }
  return spans.sort((a, b) => a.start - b.start);
}
const withoutSpans = (text, spans) => {
  let out = "", at = 0;
  for (const { start, end } of spans) { if (start >= at) out += `${text.slice(at, start)} `; at = Math.max(at, end); }
  return out + text.slice(at);
};
const withoutAllergyTalk = (text) => withoutSpans(String(text || ""), allergySpans(text));
const SEA_ALLERGY = /\b(?:shellfish|shrimp|crab|lobster|fish|seafood)\b/;

/** The food allergies the visitor named, in words ("shellfish", "peanuts and dairy"), or null. PURE. */
export function statedAllergy(text) {
  const all = statedAllergies(text);
  return all.length ? joinWords(all) : null;
}

/**
 * What Santa must say when an allergy was named: Wayfind holds no kitchen data, so it never says a place is safe.
 * Takes one allergy or the chat's list. PURE.
 */
export function allergyNote(allergy) {
  const list = [...new Set((Array.isArray(allergy) ? allergy : [allergy]).filter((a) => typeof a === "string" && a))];
  if (!list.length) return "";
  const named = list.filter((a) => a !== "food");
  const what = named.length ? joinWords(named) : "the allergy";
  return `I can't check a kitchen for ${what}, so please call ahead and tell the restaurant about the ${named.length > 1 ? "allergies" : "allergy"} before you order.`;
}

const joinWords = (words) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

// One name per allergen, so "peanut" and "peanuts" are one entry in the chat's list.
const ALLERGEN_NAMES = [
  [/^c(?:o)?eliac$/, "gluten"], [/^shell ?fish$|^(?:prawn|oyster|clam|mussel|scallop|crustacean|mollus[ck])s?$|^craw ?fish$|^(?:crayfish|calamari|squid|octopus|conch)$/, "shellfish"],
  [/^shrimps?$/, "shrimp"], [/^crabs?$/, "crab"], [/^lobsters?$/, "lobster"], [/^sea ?food$/, "seafood"], [/^(?:fish|salmon|tuna|cod)$/, "fish"],
  [/^peanut/, "peanuts"], [/^(?:tree ?-?nut|walnut|almond|cashew|pecan|pistachio|hazelnut|macadamia)s?$/, "tree nuts"], [/^nuts?$/, "nuts"],
  [/^(?:dairy|cheese|butter)$/, "dairy"], [/^milk$/, "milk"], [/^lactose$/, "lactose"], [/^eggs?$/, "eggs"], [/^wheat$/, "wheat"], [/^gluten$/, "gluten"],
  [/^soy/, "soy"], [/^(?:sesame|tahini)$/, "sesame"], [/^foods?$/, "food"],
  // Held and named in the call ahead line under their own name, so "peanuts and mustard" never loses the mustard.
  ...OTHER_FOODS.map(([w, name]) => [new RegExp(`^(?:${w})$`), name]),
];
function allergenName(word) {
  const w = String(word || "").toLowerCase().replace(/\s+/g, " ").trim();
  return ALLERGEN_NAMES.find(([rx]) => rx.test(w))?.[1] || null;
}
const allergenList = (said) => (String(said).match(new RegExp(`\\b${FOOD_WORD}`, "gi")) || []).map(allergenName).filter(Boolean);
// One food out of a group. It counts as the whole group when an allergy is named, and never clears the group: "allergic to
// shellfish, not oysters" still holds shellfish.
const GROUP_MEMBER = /^(?:prawn|oyster|clam|mussel|scallop|crustacean|mollus|craw|crayfish|calamari|squid|octopus|conch|salmon|tuna|cod\b|peanut\s+butter|walnut|almond|cashew|pecan|pistachio|hazelnut|macadamia|cheese|butter|tahini)/i;
const clearedList = (said) => (String(said).match(new RegExp(`\\b${FOOD_WORD}`, "gi")) || []).filter((w) => !GROUP_MEMBER.test(w)).map(allergenName).filter((a) => a && a !== "food");
const withoutGenericFood = (list) => (list.length > 1 ? list.filter((a) => a !== "food") : list);

/** Every food allergy the visitor named in one message ("shellfish and peanuts" is two), denials left out. PURE. */
export function statedAllergies(text) {
  const t = String(text || "");
  const found = [];
  let m;
  for (const span of allergySpans(t)) for (const a of span.names.map(allergenName)) if (a && !found.includes(a)) found.push(a);
  // "No allergies except shellfish" names one (Skynet review of #3860: a fresh chat held nothing).
  const keep = new RegExp(KEPT_ALLERGY_RX.source, "gi");
  while ((m = keep.exec(t))) for (const a of allergenList(m[1] || "")) if (!found.includes(a)) found.push(a);
  return withoutGenericFood(found);
}

// The visitor taking an allergy back. Live check 2026-12-26 (Skynet, after #3855): any "no allergies" or "not allergic"
// anywhere in a line cleared every allergy, so "I'm not allergic to kiwi", "My husband has no allergies", "No allergies
// except shellfish" and "Do you have a list for people with no allergies?" all dropped shellfish and peanuts. Now only
// a statement about the visitor's own party, never a question, an exception or someone else, takes one back, and a
// line that names no allergen Wayfind holds takes nothing back. Clearing in error is the unsafe direction.
// A sentence may open with a softener: "actually", "sorry", "oh wait, ".
const LEAD = `^(?:(?:actually|sorry|oh|ok(?:ay)?|wait|oops|update|correction|scratch\\s+that|my\\s+bad|never\\s*mind|no)[\\s,!:]+)*`;
const WE = `(?:i|we)(?:\\s*(?:'|’)?\\s*(?:m|re)|\\s+am|\\s+are)?`;
const TAIL = `(?:\\s+(?:actually|anymore|any\\s+more|after\\s+all|at\\s+all|here|for\\s+us|now|thanks|thank\\s+you))*\\s*$`;
const ALLERGY_RELEASES = [
  // Every allergy: "we have no allergies", "actually we don't have any allergies", "I'm not allergic", "no allergies".
  { all: true, rx: `${LEAD}${WE}\\s+(?:have\\s+no|(?:do\\s*n[o']?t|do\\s+not)\\s+have(?:\\s+any)?)\\s+(?:food\\s+)?allergies${TAIL}` },
  { all: true, rx: `${LEAD}(?:${WE}\\s+)?(?:actually\\s+)?not\\s+allergic(?:\\s+to\\s+any(?:thing|\\s+food))?${TAIL}` },
  { all: true, rx: `${LEAD}no\\s+(?:food\\s+)?allergies${TAIL}` },
  { all: true, rx: `${LEAD}(?:please\\s+)?(?:forget|ignore|drop|remove|cancel)\\s+(?:about\\s+)?(?:the|my|our|that)\\s+(?:food\\s+)?allerg(?:y|ies)${TAIL}` },
  { all: true, rx: `${LEAD}(?:the|my|our|that)\\s+(?:food\\s+)?allerg(?:y|ies)\\s+(?:was|is)\\s+(?:a\\s+mistake|wrong|a\\s+typo|not\\s+(?:right|true|real))${TAIL}` },
  // One named allergy: "I'm not allergic to fish", "no shellfish allergy", "forget the shellfish allergy",
  // "the peanut allergy was a mistake", "I meant peanuts, not shellfish", "allergic to peanuts, not shellfish".
  { rx: `${LEAD}(?:${WE}\\s+)?(?:actually\\s+)?not\\s+allergic\\s+to\\s+(${ALLERGEN_LIST})${TAIL}` },
  { no: true, rx: `${LEAD}(?:${WE}\\s+have\\s+)?no\\s+(${ALLERGEN_LIST})\\s+allerg(?:y|ies)${TAIL}` },
  { rx: `${LEAD}(?:please\\s+)?(?:forget|ignore|drop|remove|cancel)\\s+(?:about\\s+)?(?:the|my|our|that)\\s+(${ALLERGEN_LIST})\\s+allerg(?:y|ies)${TAIL}` },
  { rx: `${LEAD}(?:the|my|our|that)\\s+(${ALLERGEN_LIST})\\s+allerg(?:y|ies)\\s+(?:was|is)\\s+(?:a\\s+mistake|wrong|a\\s+typo|not\\s+(?:right|true|real))${TAIL}` },
  { rx: `\\b(?:i|we)\\s+meant\\s+${ALLERGEN_LIST}\\s*,?\\s+not\\s+(${ALLERGEN_LIST})\\b`, inline: true },
  { rx: `(?:${LEAD}|\\b(?:i|we)(?:\\s*(?:'|’)?\\s*(?:m|re)|\\s+am|\\s+are)\\s+)allergic\\s+to\\s+${ALLERGEN_LIST}\\s*,?\\s+not\\s+(?:to\\s+)?(${ALLERGEN_LIST})\\b`, inline: true },
].map((r) => ({ ...r, rx: new RegExp(r.rx, "i") }));
// "No allergies except shellfish", "not allergic to anything but peanuts": the named ones are allergies.
const KEPT_ALLERGY_RX = new RegExp(`\\b(?:no\\s+(?:food\\s+)?allergies|not\\s+allergic\\s+to\\s+any(?:thing|\\s+food)?)\\s*,?\\s+(?:except(?:\\s+for)?|besides|but|other\\s+than|apart\\s+from|aside\\s+from|only)\\s+(?:to\\s+)?(${ALLERGEN_LIST})\\b`, "i");
// Someone else's words or someone else's allergies ("my husband said, no allergies", "my friend isn't allergic to
// peanuts") never take one back: the visitor may still have it, and clearing in error is the unsafe direction.
const OTHER_PERSON_RX = /\b(?:said|says|saying|told|tells|thinks?|thought|asked|asks|wrote|writes|mentioned|claims?|claimed|according|swears?|husband|wife|spouse|partner|friends?|kids?|child(?:ren)?|son|daughter|mom|mum|dad|mother|father|brother|sister|boyfriend|girlfriend|fianc[ée]e?|cousin|aunt|uncle|grand(?:ma|pa|mother|father)|guests?|someone|somebody|everyone|everybody|people|he|she|they|him|her|them|his|hers|their)\b|["“”]/i;
// A line that asks, or keeps one ("except shellfish"), never takes an allergy back.
const QUESTION_RX = /\?|^\s*(?:do|does|did|is|are|can|could|would|will|what|which|where|who|how|any|got|have\s+you)\b/i;
const EXCEPT_RX = /\b(?:except|besides|but|other\s+than|apart\s+from|aside\s+from|only)\b/i;
// No lookbehind: this file ships to the browser, and Safari before iOS 16.4 cannot parse one.
const sentencesOf = (text) => (String(text || "").match(/[^.!?;\n]+[.!?;]*/g) || []).map((t) => t.trim()).filter(Boolean);

/** What a message takes back: every allergy (`all`) or the ones it names, and the words that did it. PURE. */
export function releasedAllergies(text) {
  const out = { all: false, items: [], adds: [], spans: [] };
  for (const raw of sentencesOf(text)) {
    const line = raw.replace(/[’]/g, "'").replace(/[.!]+$/, "").trim();
    if (!/allerg|\bmeant\b/i.test(line) || QUESTION_RX.test(raw) || OTHER_PERSON_RX.test(line)) continue;
    // A clause can stand alone ("actually we have no allergies, 3 dinner spots"); the question and exception checks
    // still read the whole sentence, so "no allergies, except shellfish" keeps shellfish.
    const clauses = [line, ...line.split(/\s*,\s*/).filter((c) => c && c !== line)];
    for (const r of ALLERGY_RELEASES) {
      const m = clauses.map((c) => r.rx.exec(c)).find(Boolean);
      if (!m) continue;
      if (!r.inline && EXCEPT_RX.test(line)) continue;
      if (r.all) out.all = true;
      else {
        // "No pork, shellfish allergy" and "no shrimp & shellfish allergy" may deny only the first, so nothing is cleared.
        if (r.no && allergenList(m[1]).length > 1 && !/\bor\s+(?:any\s+)?\S+(?:\s\S+)?$/i.test(m[1])) continue;
        const items = !r.inline && /,\s*(?:all\s+|any\s+)?\S+(?:\s\S+)?$/.test(m[1]) && !/\b(?:and|or)\b[^,]*$/i.test(m[1]) ? [] : clearedList(m[1] || "");
        if (!items.length) continue;
        for (const a of items) if (!out.items.includes(a)) out.items.push(a);
      }
      if (r.inline) {
        // "I meant peanuts, not shellfish" also says what the allergy is. Only the "not ..." words are taken out.
        const cut = m[0].length - m[1].length, no = m[0].slice(0, cut).search(/\bnot\s+(?:to\s+)?$/i);
        for (const a of allergenList(m[0].slice(0, no))) if (!out.adds.includes(a)) out.adds.push(a);
        out.spans.push(m[0].slice(no));
      } else out.spans.push(m.input);
    }
  }
  return out;
}

// The allergy sentences taken out, so "no shrimp allergy" or "allergic to fish" never reads as "no seafood" or a craving,
// and a taken back allergy is never read again as a new one from the same words.
const withoutReleaseWords = (text, spans) => spans.reduce((t, span) => t.split(span).join(" "), String(text || "").replace(/[’]/g, "'"));
const withoutAllergyWords = (text) => withoutAllergyTalk(withoutReleaseWords(text, releasedAllergies(text).spans));

/** The words with refused kinds and allergies taken out, and what was refused. PURE. */
export function splitRefused(text) {
  const t = normalizeAskText(text);
  const kinds = [...SUBJECTS.filter((s) => !NOT_REFUSABLE.has(s.key)), ...CRAVINGS];
  const refused = new Map();
  let wanted = "", at = 0, m;
  REFUSAL_RX.lastIndex = 0;
  while ((m = REFUSAL_RX.exec(t))) {
    let end = m.index + m[0].length;
    if (NOT_A_REFUSAL_BEFORE.test(t.slice(0, m.index)) || COMPLAINT_BEFORE.test(t.slice(0, m.index))) continue;
    for (;;) {
      // "No shellfish" rules out seafood. The word alone never asks for it: it is how people name the allergy.
      const shell = /^shell\s?fish\b/i.exec(t.slice(end)), rest = shell ? `seafood${t.slice(end + shell[0].length)}` : t.slice(end);
      const hits = kinds.map((k) => ({ k, hit: rest.toLowerCase().match(new RegExp(`^(?:${k.ask.source})`)) })).filter((x) => x.hit);
      if (!hits.length || /^\w+\s+allerg/i.test(rest)) break;
      // "Not seafood" rules out seafood, never every restaurant.
      const dish = hits.some((x) => CRAVINGS.includes(x.k));
      for (const { k } of hits) if (!dish || CRAVINGS.includes(k)) refused.set(k.key, k);
      end += shell ? shell[0].length : Math.max(...hits.map((x) => x.hit[0].length));
      const more = /^\s*(?:,\s*)?(?:or|and\s+no|nor)\s+(?:(?:a|an|the|any)\s+)?/i.exec(t.slice(end));
      if (!more) break;
      end += more[0].length;
    }
    if (end === m.index + m[0].length) continue;
    wanted += t.slice(at, m.index);
    at = end;
    REFUSAL_RX.lastIndex = end;
  }
  const allergy = statedAllergy(t);
  wanted += t.slice(at);
  if (allergy) wanted = withoutAllergyTalk(wanted);
  if (allergy && SEA_ALLERGY.test(allergy)) { const sea = CRAVINGS.find((c) => c.key === "seafood"); refused.set(sea.key, sea); }
  return { wanted: wanted.replace(/\s{2,}/g, " ").trim(), refused: [...refused.values()] };
}

/**
 * What to search for once a message has been read by the model: a kind of place the visitor refused is never the
 * subject or a filter, whatever words the model hands back. PURE. Live 2026-12-25: "anything to do tonight thats not a
 * bar", after "not the beach", searched for bars with a beach filter and found nothing.
 */
export function withoutRefused(ask, facets, refused = []) {
  const keys = new Set(refused.map((k) => k.key));
  const subject = ask && keys.has(ask.subject) ? "fun" : ask?.subject;
  const blocked = new Set([...keys, ...(keys.has("beach") ? ["beaches"] : []), ...(keys.has("bars") ? ["nightlife", "cocktails", "wine", "beer", "sports"] : [])]);
  return { ask: ask ? { ...ask, subject } : ask, facets: (facets || []).filter((f) => !blocked.has(String(f).replace(/^\w+:/, ""))) };
}

// "No shellfish" is held as no seafood, so a plain "actually shellfish is fine" lifts it. The whole sentence has to say just that.
const SHELLFISH_OK_RX = new RegExp(`${LEAD}(?:(?:i|we)\\s+(?:do\\s+|really\\s+)?(?:want|like|love)\\s+(?:some\\s+)?shell\\s?fish|shell\\s?fish\\s+(?:is|are)\\s+(?:fine|ok|okay|good))${TAIL}`, "i");
const asksAgainFor = (kind, wanted, turn) => kind.ask.test(wanted.toLowerCase())
  || (kind.key === "seafood" && String(turn || "").slice(0, 600).split(/[.!;]/).some((x) => SHELLFISH_OK_RX.test(x.trim())));

/**
 * What the visitor has ruled out in this chat, oldest turn first: a refusal holds until they ask for that kind again.
 * Food and meals are about the turn ("forget food" today is not "never feed us"), so they do not carry over. PURE.
 */
export function standingRefusals(turns) {
  const held = new Map();
  (turns || []).forEach((turn, i) => {
    const { wanted, refused } = splitRefused(withoutAllergyWords(turn));
    for (const [key, kind] of held) if (asksAgainFor(kind, wanted, turn)) held.delete(key);
    for (const kind of refused) if (i === turns.length - 1 || (kind.key !== "food" && !["brunch", "breakfast", "lunch", "dinner"].includes(kind.key))) held.set(kind.key, kind);
  });
  return [...held.values()];
}

// A meal is a time, not a kind of place: "not brunch" must not remove every restaurant.
const MEAL_KEYS = new Set(["brunch", "breakfast", "lunch", "dinner"]);

// The kinds a chat can hold as ruled out. Food and meals are about the turn, so they are never held.
const HELD_KINDS = new Map([...SUBJECTS.filter((s) => !NOT_REFUSABLE.has(s.key)), ...CRAVINGS]
  .filter((k) => k.key !== "food" && !MEAL_KEYS.has(k.key)).map((k) => [k.key, k]));
const MAX_HELD_ALLERGIES = 24;
const MAX_HELD_REFUSALS = 12;

/** A held list from the browser, cut down to known allergens and kinds. Anything else is dropped. PURE. */
export function sanitizeHeldConstraints(input) {
  const src = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const allergies = [...new Set((Array.isArray(src.allergies) ? src.allergies : []).map(allergenName).filter(Boolean))];
  const refused = [...new Set((Array.isArray(src.refused) ? src.refused : []).filter((k) => typeof k === "string" && HELD_KINDS.has(k)))];
  return { allergies: withoutGenericFood(allergies).slice(0, MAX_HELD_ALLERGIES), refused: refused.slice(-MAX_HELD_REFUSALS) };
}

/**
 * The allergies and ruled out kinds that hold for the whole chat (Skynet bug hunt 2026-12-25: the chat sends only its
 * last 12 messages, so a shellfish allergy said seven messages earlier was gone). `prior` is the list the chat already
 * held; `turns` are the visitor's own messages since, oldest first (replaying ones it already saw changes nothing).
 * Only the visitor's words set or clear it: a named allergy holds until they take it back, a refused kind until they
 * ask for it again. PURE.
 */
export function heldConstraints(prior, turns) {
  const start = sanitizeHeldConstraints(prior);
  let allergies = start.allergies;
  const refused = new Map(start.refused.map((key) => [key, HELD_KINDS.get(key)]));
  for (const raw of Array.isArray(turns) ? turns : []) {
    const turn = typeof raw === "string" ? raw.slice(0, 600) : "";
    if (!turn.trim()) continue;
    const off = releasedAllergies(turn);
    allergies = off.all ? [] : allergies.filter((a) => !off.items.includes(a));
    // Read new allergies only from the words that did not take one back ("forget the shellfish allergy" is no new one).
    for (const a of [...off.adds, ...statedAllergies(withoutReleaseWords(turn, off.spans))]) if (!allergies.includes(a)) allergies.push(a);
    allergies = withoutGenericFood(allergies);
    const { wanted, refused: said } = splitRefused(withoutAllergyWords(turn));
    for (const [key, kind] of refused) if (asksAgainFor(kind, wanted, turn)) refused.delete(key);
    for (const kind of said) if (HELD_KINDS.has(kind.key)) { refused.delete(kind.key); refused.set(kind.key, kind); }
  }
  return { allergies: allergies.slice(-MAX_HELD_ALLERGIES), refused: [...refused.keys()].slice(-MAX_HELD_REFUSALS) };
}

/**
 * One chat turn's standing rules: the held list after the visitor's newest words, its allergies, and every kind to
 * leave out (this turn's own refusals, food and meals included, plus everything held). `history` is the chat's
 * bounded transcript ({ role, text }); `priorHeld` is the list the chat carried in. PURE.
 */
export function chatConstraints(priorHeld, history, message) {
  const turns = [...(Array.isArray(history) ? history : []).filter((t) => t && t.role === "user" && typeof t.text === "string").map((t) => t.text), String(message || "")];
  const held = heldConstraints(priorHeld, turns);
  const refused = [...new Map([...standingRefusals(turns), ...heldKinds(held)].map((k) => [k.key, k])).values()];
  return { held, allergies: held.allergies, refused };
}

/** Every kind a held list leaves out: what was refused, and seafood houses for a shellfish or fish allergy. PURE. */
export function heldKinds(held) {
  const clean = sanitizeHeldConstraints(held);
  const kinds = new Map(clean.refused.map((key) => [key, HELD_KINDS.get(key)]));
  // `alsoRefused`: they said "no seafood" as well, which rules out the salmon a shellfish allergy alone leaves in.
  // An allergy's kinds are hard: a craving for seafood never brings a seafood house back for a shellfish allergy.
  for (const a of clean.allergies) for (const k of splitRefused(`${a} allergy`).refused) kinds.set(k.key, { ...k, hard: true, ...(clean.refused.includes(k.key) ? { alsoRefused: true } : {}) });
  return [...kinds.values()];
}

// A sentence that promises what Wayfind can not check: a place is safe, a kitchen is free of an allergen, there is no
// cross-contact. Live check 2026-12-26 (Skynet): "This restaurant is peanut-free", "They can guarantee no cross-contact"
// and "This is safe for you" all got through, because the old check also wanted an allergy word in the sentence.
// Only call this while the chat holds an allergy; a few everyday phrases ("a safe bet") stay.
const SAFETY_CLAIM_RXS = [
  /\bsaf(?:e|er|est|ely|ety)\b/i,
  new RegExp(`\\b(?:${ALLERGEN}|allergens?|allergy|nut)[\\s-]*free\\b`, "i"),
  new RegExp(`\\bfree\\s+(?:of|from)\\s+(?:any\\s+|all\\s+)?(?:${ALLERGEN}|allergens?)\\b`, "i"),
  /\bguarantee[sd]?\b/i,
  /\bcross[\s-]*(?:contact|contamination|contaminat\w*)\b/i,
  /\bno\s+(?:trace|risk)\b/i,
  /\b(?:allergy|allergen)[\s-]*(?:friendly|aware|conscious)\b/i,
  /\baccommodat\w*\s+(?:your\s+|the\s+|any\s+|all\s+)?(?:food\s+)?allerg/i,
];
const HARMLESS_SAFE_RX = /\b(?:safe\s+bet|play\s+it\s+safe|stay\s+safe|safe\s+travels|drive\s+safe(?:ly)?)\b/gi;

const claimsSafety = (sentence) => {
  const t = sentence.replace(HARMLESS_SAFE_RX, " ");
  return SAFETY_CLAIM_RXS.some((rx) => rx.test(t));
};

/** The words with every sentence that promises allergy safety taken out. PURE. */
export function withoutSafetyClaims(text) {
  if (typeof text !== "string" || !claimsSafety(text)) return text;
  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)\s*/g) || [text];
  return sentences.filter((s) => !claimsSafety(s)).join("").replace(/\s{2,}/g, " ").trim();
}

// A model's own sentence can name a place the pick list never held ("Try Harbor Oyster Bar"), so its proper names are read
// too (review of #3955, 2026-12-31). A sentence that warns about the place stays.
const PROPER_NAME_RX = /[A-Z][\w'’&-]*\.?(?:\s(?:(?:of|the|and|at|on|de|la|el|y|&)\s)?[A-Z][\w'’&-]*\.?)+/g;
const NAME_OPENER_RX = /^(?:(?:Try|Check|Visit|See|Book|Grab|Hit|Head|Consider|Start|Then|And|Or|For|At|Here|Here's|Here’s|The|A|I|I'd|I’d|You|Your|Our|My|If|Tonight|Today|Tomorrow)\s+)+(?=[A-Z])/;
const WARNS_RX = /\b(?:avoid|skip(?:ped)?|left out|leave out|leaving out|notes? (?:show|say)|wouldn(?:'|’)?t|can(?:'|’)?t (?:recommend|suggest|vouch)|(?:don|doesn|won)(?:'|’)?t (?:recommend|suggest|go|fit)|(?:not|isn(?:'|’)?t) (?:a )?(?:good |great )?(?:fit|safe|recommended|for you))\b/i;
const NOT_WARNED_RX = /\b(?:don(?:'|’)?t|do not|never) skip\b/i;
// "Oyster Bay Park" is a walk, not a menu.
const NOT_A_MENU_RX = /\b(?:park|preserve|beach|island|pier|bay|trail|museum|aquarium|gardens?|point|key|pass|river|creek|lake|road|street|bridge)$/i;
// "St. Armands" is one name, not the end of a sentence.
const sentenceList = (text) => (text.replace(/\b(St|Dr|Mr|Mrs|Ms|Ft|Mt|Ave|Blvd|No)\./g, "$1\u0001").match(/[^.!?]+(?:[.!?]+|$)\s*/g) || [text]).map((x) => x.replace(/\u0001/g, "."));

/** The words with every sentence that recommends a place these hard kinds rule out taken out. PURE. */
export function withoutRefusedNames(text, hardKinds) {
  if (typeof text !== "string" || !hardKinds?.length) return text;
  const recommends = (sentence) => (!WARNS_RX.test(sentence) || NOT_WARNED_RX.test(sentence))
    && (sentence.match(PROPER_NAME_RX) || []).flatMap((name) => name.split(/\s(?:at|on|and)\s/)).map((name) => name.replace(NAME_OPENER_RX, "").replace(/\.$/, "")).some((name) => !NOT_A_MENU_RX.test(name) && isRefusedPlace({ name, isFood: true }, hardKinds));
  const sentences = sentenceList(text);
  return sentences.some(recommends) ? sentences.filter((s) => !recommends(s)).join("").replace(/\s{2,}/g, " ").trim() : text;
}

const SEA_PLACE_RX = /\b(?:seafood|oysters?|fish|crabs?|lobsters?|raw bar|sushi|poke|grouper|shrimp|clams?|mussels?|scallops?|shellfish)\b/;

/**
 * True when a place is what the visitor ruled out. PURE. A kind of place is judged on its name and main type (a
 * restaurant with a bar is not "a bar"); a dish also on what the place is known for (its tags).
 */
export function isRefusedPlace(c, refused) {
  if (!c || !Array.isArray(refused) || !refused.length) return false;
  const text = [c.name, c.primaryType, c.type, c.category].filter(Boolean).join(" ").toLowerCase().replace(/_/g, " ");
  const known = `${text} ${(Array.isArray(c.tags) ? c.tags : []).join(" ")}`.toLowerCase().replace(/_/g, " ");
  // Our own menu notes name the visitor's allergen (lib/placeMenuNotes.js, server only).
  if (refused.some((k) => typeof k.lists === "function" && k.lists(c))) return true;
  return refused.some((k) => k.match && !MEAL_KEYS.has(k.key)
    && (k.key === "seafood" ? SEA_PLACE_RX.test(known) : CRAVINGS.includes(k) ? k.match.test(known) : k.match.test(text)));
}

// A counter that sells drinks and pastries is not where anyone eats dinner (live 2026-12-25: a coffee shop for Saturday night).
const DAYTIME_COUNTER_RX = /^(?:coffee_shop|bakery|juice_shop|dessert_shop|ice_cream_shop|donut_shop|tea_house)$/;
const EVENING_MEAL_RX = /\b(?:dinner|supper|tonight|(?:at|friday|saturday|sunday|monday|tuesday|wednesday|thursday)\s+(?:night|evening))\b/;
const ERRAND_RX = /\b(?:publix|walmart|target|winn[\s-]?dixie|aldi|costco|sam's\s+club|best\s+buy|home\s+depot|lowe's|walgreens|cvs|trader\s+joe's|whole\s+foods|dollar\s+(?:tree|general)|supermarket|grocery)\b/;

/**
 * True when a place is not an answer to this kind of ask: a grocery or big box run is never a pick, a shop or a hotel
 * is not "something fun", and an arcade with a kitchen is not dinner. PURE. Found 2026-12-24, when Wayfind's own
 * places began to load live: Best Buy was offered as fun for kids and Publix as breakfast.
 */
export function isWrongKind(c, subject, words = "") {
  if (!c || c.itemType === "event") return false;
  const name = String(c.name || "").toLowerCase().replace(/’/g, "'");
  const said = String(words || "").toLowerCase();
  if (ERRAND_RX.test(name) && !/\b(?:grocer|supermarket|shop|store|mall)/.test(said)) return true;
  const kind = String(c.category || c.type || "").toLowerCase();
  const subj = SUBJECTS.find((s) => s.key === subject);
  if ((subject === "dinner" || (subject === "food" && EVENING_MEAL_RX.test(said))) && DAYTIME_COUNTER_RX.test(String(c.primaryType || ""))
    && !/\b(?:coffee|dessert|bakery|pastr|ice\s+cream|donut|tea|juice)/.test(said)) return true;
  if (subj?.food) return /^(?:attractions?|shopping|hotels?)$/.test(kind);
  if (subject === "fun" || subject === "kids") {
    if (/\b(?:kids?|child(?:ren)?|toddlers?|family)\b/.test(said) && (kind === "nightlife" || /\b(?:distillery|brewery|brewing|winery|tap\s?room|bar|lounge|pub|tavern)\b/.test(name))) return true;
    return (/^shopping$/.test(kind) && !/\b(?:shop|store|mall|boutique|gift)/.test(said)) || (/^hotels?$/.test(kind) && !/\b(?:hotel|resort|stay)/.test(said));
  }
  return false;
}

/** The dish or cuisine the visitor named, or null. PURE. */
export function askedCraving(text) {
  const t = splitRefused(text).wanted.toLowerCase();
  return CRAVINGS.find((c) => c.ask.test(t)) || null;
}

const PLAN_RX = /\b(?:plan|planning|itinerary|schedule|organi[sz]e|map\s+out|route\s+for|day\s+trip|day\s+by\s+day|build\s+(?:me\s+)?(?:a\s+)?(?:day|trip|weekend|plan))\b/i;
const ASK_RX = /\b(?:recommend|recommendations?|recs?|suggest(?:ions?)?|ideas?|options?|best|top|good|great|favorite|give\s+me|find(?:\s+me)?|show\s+me|any|where\s+(?:should|can|could|do|to)|what'?s\s+(?:good|open|fun)|somewhere|someplace|spots?|places?\s+(?:to|for)|worth|right\s+now|open\s+now|nearby|near\s+by|near\s+me|close\s+by|around\s+here|quick\s+bites?|bite\s+to\s+eat|grab\s+(?:a\s+)?bite)\b/i;
const CATALOG_LOOKUP_RX = /\b(?:recommend(?:ations?)?|suggest(?:ions?)?|give\s+me|find(?:\s+me)?|show\s+me|which|what'?s|where\s+(?:should|can|could|do|to))\b|\b(?:events?|experiences?|activities|places|spots)\b[^,]*\b(?:today|tomorrow|tonight|(?:this|next) weekend)\b/i;
// A number that is not a count of picks: a party ("for 4", "4 people"), a time, money, distance, rating.
const NOT_A_PICK_COUNT = /^(?:\s*(?:people|persons?|adults?|kids?|children|of\s+us|guests?|pm|am|p\.m|a\.m|o'?clock|:|stars?|miles?|mi\b|minutes?|mins?|hours?|hrs?|percent|%|dollars?|bucks|year|yr|days?|nights?))/i;
const PICK_NOUN = /^(?:\s+(?:good|great|nice|cool|fun|free|cheap|cozy|quick|new|local|hidden|top|best|different|more|other|really|kid[\s-]friendly|family[\s-]friendly|dog[\s-]friendly|romantic|casual|fancy|outdoor|indoor|open|nearby|solid|quiet|lively|similar|waterfront)){0,3}\s+(?:\w+\s+)?(?:places?|spots?|restaurants?|bars?|pubs?|breweries|brewery|cafes?|coffee|shops?|options?|ideas?|picks?|recs?|recommendations?|things?|experiences?|activities|activity|beaches|beach|parks?|museums?|brunch|breakfast|lunch|dinner|dessert|sushi|tacos?|pizza|steakhouses?|joints?|venues?|events?|suggestions?)\b/i;

export function similarExperienceReference(text) {
  const match = String(text || "").match(/\b(?:more\s+like|similar\s+to|(?:something|anything|places?|spots?|experiences?|events?|options?|restaurants?)\s+like)\s+([^!?]{1,120})/i);
  if (!match) return null;
  return match[1]
    .replace(/\s+(?:(?:near|in|around)\s+.+|today|tomorrow|tonight|this weekend|please)[.?!]*$/i, "")
    .replace(/[.?!]+$/, "").trim();
}

/** How many picks the text asks for, or null when it gives no count. PURE. */
export function askedCount(text) {
  const t = " " + String(text || "").toLowerCase().replace(/[’']/g, "'") + " ";
  const top = t.match(/\btop\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  if (top) return clamp(toNum(top[1]));
  if (/\b(?:just|only)\s+(?:one|1)\b|\bsingle\b|\bone\s+(?:good|great|nice|place|spot|pick|rec|recommendation|suggestion|option|idea)\b/.test(t)) return 1;
  if (/\ba\s+couple(?:\s+of)?\b/.test(t)) return 2;
  if (/\ba\s+few\b/.test(t)) return 3;
  const rx = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/g;
  let m;
  while ((m = rx.exec(t))) {
    const after = t.slice(m.index + m[0].length);
    const before = t.slice(Math.max(0, m.index - 8), m.index);
    if (NOT_A_PICK_COUNT.test(after) || /\bfor\s+$|\$\s*$|\bat\s+$|\bunder\s+$|\bover\s+$/.test(before)) continue;
    if (PICK_NOUN.test(after)) return clamp(toNum(m[1]));
  }
  // "a restaurant", "an idea", "recommend a bar", "where's a good taco spot": one.
  if (/\b(?:give\s+me|recommend|suggest|find(?:\s+me)?|show\s+me|need|want|where'?s|where\s+is|know|name|pick|what'?s)\s+(?:a|an|one)\s+(?:(?:good|great|nice|cool|fun|cheap|cozy|quick|new|local|solid|quiet|romantic|casual|kid[\s-]friendly|family[\s-]friendly)\s+){0,2}(?:\w+\s+)?(?:place|spot|restaurant|bar|pub|brewery|cafe|coffee\s+shop|shop|idea|option|pick|beach|park|museum|thing|activity|brunch\s+spot|breakfast\s+spot|lunch\s+spot|dinner\s+spot|taco\s+spot|pizza\s+place|steakhouse|joint|venue|suggestion|recommendation)\b/.test(t)) return 1;
  return null;
}

function toNum(w) { const n = Number(w); return Number.isFinite(n) ? n : NUM_WORDS[w] || null; }
function clamp(n) { return n ? Math.max(1, Math.min(MAX_PICKS, n)) : null; }

/** The subject of a pick request, or null. PURE. */
export function askedSubject(text) {
  const t = splitRefused(text).wanted.toLowerCase();
  // A cuisine or a dish on its own ("cheap pho", "something brazilian") asks for food (live 2027-01-01: "cheap pho" was
  // read as something fun to do). Fish alone can be a hobby, so it still needs a food word beside it.
  const subject = SUBJECTS.find((s) => s.ask.test(t))
    || (CRAVINGS.some((c) => c.key !== "seafood" && c.ask.test(t)) ? SUBJECTS.find((s) => s.key === "food") : null);
  if (subject?.key !== "live_music") return subject;
  const venue = /\blive\s+music\s+(?:at|in)\s+(?:(?:a|the|local|nearby)\s+){0,2}(restaurants?|museums?|parks?)\b/.exec(t)?.[1];
  if (venue) return SUBJECTS.find((s) => s.ask.test(venue)) || subject;
  // "Restaurants with live music" names a place first. The full request
  // still supplies the music facet when the catalog looks for matches.
  const qualifier = /\b(?:with|featuring|that\s+(?:has|have|offers?|hosts?))\b/.exec(t);
  if (!qualifier) return subject;
  const lead = t.slice(0, qualifier.index);
  return SUBJECTS.find((s) => s.key !== "fun" && s.ask.test(lead)) || subject;
}

const OPEN_ASK_RX = /\b(?:what|what'?s|whats|which|who|who'?s|any|anything|anywhere|anyplace|restaurants?|places?|somewhere)\b[^.?!]{0,40}\bopen\b(?!\s+(?:my|the)\b)/i;

// "Somewhere for dinner with kids tonight" wants places to choose from. "tonight" read as planning, so it got one timed stop
// (live 2026-12-31, and owner 2026-10-24: people like options). A length of stay ("3 days") or a plan word still plans.
const SOMEWHERE_RX = /\b(?:somewhere|someplace|anywhere|(?:a|an|some|any)\s+(?:(?:good|nice|fun|great|cool|new|cheap|quick|quiet|cozy|casual)\s+)*(?:places?|spots?|restaurants?)|where\s+(?:can|should|could|do)\s+(?:we|i)|(?:places?|spots?|restaurants?)\s+(?:for|to|near|in|with))\b/i;
// "Events this weekend" and "things to do tomorrow" ask what is on, the way the search box reads them, not for a timed trip.
const WHATS_ON_RX = /\b(?:things?\s+to\s+do|events?|concerts?|festivals?|fireworks|what(?:'?s|\s+is)\s+(?:happening|going\s+on))\b/i;
const TRIP_LENGTH_RX = /\b(?:trip|vacation|getaway|staycation|itinerary)\b/i;
const WHEN_WHERE_RX = /\b(?:tonight|today|tomorrow|weekend|(?:mon|tues|wednes|thurs|fri|satur|sun)day|near|nearby|around|in)\b/i;
const STAY_RX = /\b(?:\d+|two|three|four|five|six|seven)[\s-]+(?:days?|nights?)\b/i;

/**
 * What the visitor wants. PURE.
 * { kind: "plan" } only when they ask for a plan or itinerary; { kind: "picks", count, subject } when they ask for
 * places; { kind: "other" } for anything else (greetings, questions about Wayfind). `count` is what they asked for,
 * or DEFAULT_PICKS when they gave none.
 */
export function readAsk(text, { plannerIntent = false, catalogIntent = false, subjectText = null } = {}) {
  const t = normalizeAskText(text).trim();
  if (!t) return { kind: "other" };
  const whatsOn = WHATS_ON_RX.test(t) && !STAY_RX.test(t) && !TRIP_LENGTH_RX.test(t);
  // "What's going on" alone is a greeting. With a day or a place in it, it asks for events.
  const subject = askedSubject(subjectText ?? t) || (whatsOn && WHEN_WHERE_RX.test(t) ? SUBJECTS.find((s) => s.key === "events") : null);
  const count = askedCount(t);
  const similar = Boolean(similarExperienceReference(t));
  const catalogPick = similar || (catalogIntent && (
    count != null || subject || ASK_RX.test(t) || /\b(?:events?|experiences?|activities|places|spots)\b/i.test(t)
  ));
  // A counted ask is that many picks, never a plan (owner 2026-11-28 "an itinerary only when asked"; live 2026-12-12:
  // "3 things to do in Sarasota this weekend" got a full trip plan because "weekend" read as planning). The count only
  // exists when the number sits in front of a pick noun, so "3 days in Sarasota" still has none and still plans.
  const countedPicks = count != null && !/\b(?:\d+|two|three|four|five|six|seven)[\s-]+(?:days?|nights?)\b/i.test(t);
  // "What is open Christmas Day for dinner" wants places, not an itinerary (live 2026-12-24: it got three timed stops).
  const openAsk = OPEN_ASK_RX.test(t) || whatsOn || Boolean(subject && SOMEWHERE_RX.test(t) && !STAY_RX.test(t));
  if (PLAN_RX.test(t) || (plannerIntent && !countedPicks && !openAsk && !(similar || (catalogPick && (count != null || CATALOG_LOOKUP_RX.test(t)))))) return { kind: "plan" };
  if (count != null || ASK_RX.test(t) || subject || catalogPick || openAsk) {
    if (!catalogPick && !subject && count == null && !/\b(?:place|spot|somewhere|someplace|things?\s+to\s+do|fun|open|eat|go)\b/i.test(t)) return { kind: "other" };
    return { kind: "picks", count: count || DEFAULT_PICKS, countGiven: count != null, subject: subject ? subject.key : "fun" };
  }
  return { kind: "other" };
}

// ── asks in more than one part ───────────────────────────────────────────
// "cheap dinner then something fun for kids tonight near Lakewood Ranch, it's raining" is two asks in one message
// (owner 2026-12-01: Santa should solve complex requests). Each part keeps its own subject and its own words (cheap
// belongs to dinner, kids to the fun part); the city, the time and the weather are shared by every part.
const STRONG_JOIN_RX = /\s*(?:[;]|,?\s+\b(?:and\s+then|then|after\s+that|afterwards?|followed\s+by|and\s+later|later\s+on|before\s+that|plus|and\s+also)\b)\s*/i;
const MAX_PARTS = 3;
const TRIP_BRIEF_RX = /\b(?:\d+|two|three|four|five|six|seven)[\s-]+(?:days?|nights?)\b|\b(?:weekend|trip|vacation|getaway|itinerary|staycation)\b|\b(?:to|through|thru|until)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d/i;

function partSubject(text) {
  const key = askedSubject(text)?.key || null;
  return key;
}

/**
 * The parts of a many-part ask, or null when it is one ask. PURE.
 * Only splits where each side asks for a different kind of place, so "cheap and quick" or "kid friendly and free"
 * stay one ask. Returns [{ text, subject }] with 2 or 3 entries.
 */
export function splitAsk(text) {
  const t = normalizeAskText(text).trim();
  if (!t || t.length > 600) return null;
  // A trip brief ("Sarasota 2 days, beaches and food") is a plan, not two lookups.
  if (TRIP_BRIEF_RX.test(t)) return null;
  let pieces = t.split(STRONG_JOIN_RX).map((x) => x.trim()).filter(Boolean);
  // "dinner and drinks", "lunch and a museum": a plain "and" joins two asks only when both sides name a kind of place.
  pieces = pieces.flatMap((piece) => {
    const halves = piece.split(/\s+\band\s+(?:a\s+|an\s+|some\s+|then\s+)?/i);
    if (halves.length !== 2) return [piece];
    const [a, b] = halves.map(partSubject);
    return a && b && a !== b ? halves : [piece];
  });
  const parts = [];
  for (const piece of pieces) {
    const subject = partSubject(piece);
    if (!subject) {
      // A tail with no kind of place ("near Lakewood Ranch, it's raining") belongs to the part before it.
      if (parts.length) parts[parts.length - 1].text += " " + piece;
      continue;
    }
    // "Dinner, and my wife is vegetarian": a diet or a cuisine beside a meal describes that meal, it is not a second stop.
    const meal = subject === "food" && parts.find((p) => MEAL_KEYS.has(p.subject));
    if (meal) { meal.text += ` ${piece}`; continue; }
    if (parts.some((p) => p.subject === subject)) return null;
    parts.push({ text: piece, subject });
  }
  return parts.length >= 2 && parts.length <= MAX_PARTS ? parts : null;
}

/** True when the visitor says it is raining or stormy, whatever the forecast reads. PURE. */
export function saidWet(text) {
  return /\b(?:it'?s|its|it\s+is|is|looks\s+like|going\s+to|gonna)\s+(?:be\s+)?(?:rain(?:ing|y)?|storm(?:ing|y)?|pouring|wet)\b|\brainy\s+day\b|\bin\s+the\s+rain\b/i.test(String(text || ""));
}

const PLAN_EDIT_RX = /\b(?:add|adding|update|edit|revise|modify|tweak|adjust|fix|swap|replace|switch|change|instead|move|remove|drop|delete|undo|put|include|insert|skip|cut|fit\s+in|squeeze|another\s+stop|to\s+(?:my|the)\s+(?:plan|itinerary|trip|day))\b/;
const PLAN_CONTEXT_RX = /\b(?:draft|stops?|day\s+\d|in\s+the\s+plan|(?:my|the|this)\s+(?:plan|itinerary|trip))\b/;
const RELATIVE_TIME_RX = /\b(?:earlier|later|before|after)\b/;
const PICK_LOOKUP_RX = /\b(?:recommend(?:ations?)?|suggest(?:ions?)?|give\s+me|find(?:\s+me)?|show\s+me)\b|\b(?:what|which|where)\b[^.!?]*\bopen\b/;
const BARE_PICK_COUNT_RX = new RegExp(String.raw`^(?:(?:just|only)\s+)?(?:\d{1,2}|${Object.keys(NUM_WORDS).join("|")}|a|an)\b`);

/** True for a lookup with a time reference and no instruction to edit the plan. */
export function isTimedPickRequest(text) {
  const t = String(text || "").trim().toLowerCase();
  if (!RELATIVE_TIME_RX.test(t) || PLAN_EDIT_RX.test(t)) return false;
  const ask = readAsk(t);
  return ask.kind === "picks" && (PICK_LOOKUP_RX.test(t) || (ask.countGiven && BARE_PICK_COUNT_RX.test(t)));
}

/** True when the words ask to edit or reschedule the open plan. */
export function asksToEditPlan(text) {
  const t = String(text || "").toLowerCase();
  return (PLAN_EDIT_RX.test(t) || PLAN_CONTEXT_RX.test(t) || RELATIVE_TIME_RX.test(t)) && !isTimedPickRequest(t);
}

// ── time ─────────────────────────────────────────────────────────────────

/** "morning" | "midday" | "evening" | "late" from a local hour. PURE. */
export function dayPart(hour) {
  if (!Number.isFinite(hour)) return "midday";
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "midday";
  if (hour >= 17 && hour < 23) return "evening";
  return "late";
}

/** When the visitor wants to go: now, tonight (from 7 PM), or later (another day). PURE. */
export function askedWhen(text, localHour) {
  const t = String(text || "").toLowerCase();
  if (/\b(?:tomorrow|this\s+weekend|next\s+week|on\s+(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/.test(t)) return { when: "later" };
  if (/\btonight\b|\bthis\s+evening\b/.test(t) && Number.isFinite(localHour) && localHour < 19) return { when: "tonight", hour: 19 };
  return { when: "now" };
}

/**
 * The last check on any answer while the chat holds an allergy, whichever path built it: no reply, pick reason or plan
 * stop calls a place safe; no pick its own words say to skip, and no place an allergy rules out (a seafood house for
 * shellfish), goes out; an answer that offers food carries the call ahead line, and so does one left with no picks.
 * `refused` is chatConstraints().refused (allergy kinds are marked hard). PURE.
 */
export function withAllergyCheck(rawPayload, allergies, refused = []) {
  if (!Array.isArray(allergies) || !allergies.length || typeof rawPayload?.reply !== "string") return rawPayload;
  // Wayfind can not check a kitchen, so no reply or card ever calls a place safe for the allergy.
  const hardKinds = (refused || []).filter((k) => k.hard);
  let payload = { ...rawPayload, reply: withoutRefusedNames(withoutSafetyClaims(rawPayload.reply), hardKinds) || allergyNote(allergies),
    ...(Array.isArray(rawPayload.picks) ? { picks: rawPayload.picks.map((p) => (p && typeof p.fitReason === "string" ? { ...p, fitReason: withoutSafetyClaims(p.fitReason) } : p)) } : {}),
    ...(Array.isArray(rawPayload.proposedPlan?.days) ? { proposedPlan: { ...rawPayload.proposedPlan, days: rawPayload.proposedPlan.days.map((day) => (Array.isArray(day?.stops)
      ? { ...day, stops: day.stops.map((stop) => (stop && typeof stop.why === "string" ? { ...stop, why: withoutSafetyClaims(stop.why) || null } : stop)) } : day)) } } : {}) };
  // Never a pick its own words tell them to skip, nor a place an allergy rules out (a seafood house for shellfish),
  // whichever path built it. Skynet review of #3860: a lone skip-marked pick, or an injected seafood pick, still went
  // out because the old check kept the list whenever it would end up empty. An empty list keeps the call-ahead line.
  const skipped = (p) => /\b(?:I(?:[’']d| would)|you should|better to)\s+(?:skip|avoid|pass on|steer clear)\b|\bskip (?:this|it)\b/i.test(p?.fitReason || "")
    || (hardKinds.length && isRefusedPlace({ id: p?.id, take: p?.take, isFood: p?.isFood, name: p?.name, type: p?.type, primaryType: p?.primaryType, category: p?.category, tags: p?.facts?.tags || p?.tags }, hardKinds));
  if (Array.isArray(payload.picks) && payload.picks.some(skipped)) {
    const dropped = payload.picks.filter(skipped).map((p) => String(p?.name || "").trim()).filter(Boolean);
    const picks = payload.picks.filter((p) => !skipped(p));
    const sentences = (payload.reply.match(/[^.!?]+[.!?]*/g) || []).map((t) => t.trim()).filter(Boolean);
    const reply = sentences.filter((t) => !dropped.some((name) => t.toLowerCase().includes(name.toLowerCase()))).join(" ");
    payload = { ...payload, picks, reply: picks.length ? reply || allergyNote(allergies)
      : `I left out the places that don't fit the ${allergies.length > 1 ? "allergies" : "allergy"}, and nothing else nearby fits right now. ${allergyNote(allergies)}` };
    if (!picks.length) return payload;
  }
  const newPlan = payload.proposedPlan && !["no_change", "clarify"].includes(payload.mode);
  if (!(payload.picks?.some((p) => p.isFood) || newPlan || payload.mode === "reserve")) return payload;
  const note = allergyNote(allergies);
  return payload.reply.includes(note) ? payload : { ...payload, reply: `${payload.reply} ${note}`.trim() };
}

// A counter that sells drinks, sweets or pastries is not a meal. Real kitchens are offered before one.
const SWEET_COUNTER_RX = /^(?:coffee_shop|bakery|juice_shop|dessert_shop|dessert_restaurant|ice_cream_shop|donut_shop|tea_house|acai_shop|candy_store|confectionery|cafe)$/;
/** True for a coffee, dessert or juice counter, by its main type. PURE. */
export function isSweetCounter(c) {
  return SWEET_COUNTER_RX.test(String(c?.primaryType || c?.type || "").toLowerCase().trim().replace(/[\s-]+/g, "_"));
}

/**
 * Does this place really carry the dish, cuisine or thing they named? PURE.
 * Returns "exact" for the very thing, "wide" for the kind it belongs to (they said feijoada, this is a Brazilian
 * kitchen), or null. Judged on the place's own name, main type, category, tags and stored cuisines.
 */
export function cravingHit(c, craving) {
  if (!c || !craving?.match) return null;
  const low = (list) => list.filter(Boolean).join(" ").toLowerCase().replace(/_/g, " ");
  const main = String(c.primaryType || "").toLowerCase();
  const tags = (Array.isArray(c.tags) ? c.tags : []).map((t) => String(t).toLowerCase())
    .filter((t) => !craving.primaryOnly || t === main || !/_(?:restaurant|house|shop)$/.test(t));
  const own = low([c.name, c.primaryType, c.type, c.category]);
  if (craving.not && craving.not.test(own)) return null;
  const text = `${own} ${low(tags)} ${craving.understood ? String(c.take || "").toLowerCase() : ""}`;
  if (craving.exact) return craving.exact.test(text) ? "exact" : craving.match.test(text) ? "wide" : null;
  return craving.match.test(text) ? "exact" : null;
}

/** True when the place says it in its own name or main type, not only in a tag: a sushi bar, before a kitchen that also rolls. PURE. */
export function isNamedFor(c, craving) {
  const own = [c?.name, c?.primaryType, c?.type].filter(Boolean).join(" ").toLowerCase().replace(/_/g, " ");
  return Boolean(craving && (craving.exact || craving.match)?.test(own));
}

/** The cuisine in "those are not brazilian": what they asked for and did not get, or null. PURE. */
export function complaintCraving(text) {
  const t = normalizeAskText(text);
  const at = /\bnot\s/i.exec(t);
  return at && COMPLAINT_BEFORE.test(t.slice(0, at.index)) ? CRAVINGS.find((c) => c.ask.test(t.slice(at.index).toLowerCase())) || null : null;
}
