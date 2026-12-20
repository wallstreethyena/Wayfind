export const NYE_RAILS = [
  { id: "downtown", title: "Downtown waterfront and riverwalk fireworks" },
  { id: "beach", title: "Beach and waterfront countdowns" },
  { id: "spectacles", title: "Theme parks and big-city spectacles" },
  { id: "family", title: "Family-friendly early countdowns" },
  { id: "nightlife", title: "Nightlife, parties and dancing" },
  { id: "food", title: "Food, drinks and themed experiences" },
  { id: "drops", title: "Quirky drop traditions" },
  { id: "concerts", title: "Concerts, festivals and comedy" },
];

// Specific editions can appear in more than one rail when they fit both.
const EDITION_RAILS = {
  "sarasota-pineapple-drop-2026": ["downtown", "spectacles", "drops"],
  "selby-gardens-nye-gala-2026": ["food"],
  "westin-sarasota-nye-soiree-2026": ["nightlife"],
  "seaworld-orlando-nye-2026": ["spectacles"],
  "legoland-florida-kids-nye-2026": ["spectacles", "family"],
  "walt-disney-world-nye-2026": ["spectacles"],
  "countdown-miami-bayfront-park-2026": ["downtown", "spectacles", "nightlife", "concerts"],
  "miami-beach-ocean-drive-fireworks-2026": ["beach"],
  "orchestra-miami-nye-2026": ["beach", "concerts"],
  "regatta-grove-nye-2026": ["nightlife"],
  tm_vvG1VZ_fhrT2GZ: ["nightlife", "concerts"],
};

const FEATURED = {
  downtown: ["sarasota-pineapple-drop-2026", "st-pete-pier-nye-2026", "tampa-riverwalk-nye-2026", "jacksonville-riverfront-fireworks-2026"],
  beach: ["seaside-countdown-2026", "clearwater-sunset-to-sparkle-2026", "sharkys-beach-bash-2026"],
  spectacles: ["seaworld-orlando-nye-2026", "waterside-place-nye-2026", "walt-disney-world-nye-2026", "sunset-walk-rocking-new-year-2026"],
  family: ["clearwater-sunset-to-sparkle-2026", "utc-nye-2026", "quantum-countdown-mosi-2026"],
  nightlife: ["thornton-park-nye-2026", "tm_vvG1VZ_fhrT2GZ", "costa-deste-nye-2026"],
  food: ["selby-gardens-nye-gala-2026", "dorada-midnight-at-the-beach-2026", "yacht-starship-nye-cruise-2026"],
  drops: ["key-west-conch-drop-2026", "sarasota-pineapple-drop-2026", "key-west-red-shoe-2026", "key-west-pirate-wench-drop-2026"],
  concerts: ["eternal-nye-orlando-2026", "tm_vvG1VZ_fhrT2GZ", "arnez-j-funny-bone-nye-2026"],
};

// Exported for the topic pages (lib/newYearsEveTopics.js): one rule decides
// which rail, and so which topic, a listing belongs to.
export function railIdsFor(card) {
  const editionId = card.editionPickId || card.id;
  if (card.rails || EDITION_RAILS[editionId]) return card.rails || EDITION_RAILS[editionId];
  const { name, venue, kind, hook, fireworks } = card;
  const text = [name, venue, hook].filter(Boolean).join(" ");
  return [
    fireworks && /\b(riverwalk|riverfront|city pier|bayfront|downtown)\b/i.test(text) && "downtown",
    fireworks && /\b(beach|seaside|waterfront)\b/i.test(name) && "beach",
    /\b(theme park|legoland|seaworld|walt disney world|drone show)\b/i.test(text) && "spectacles",
    /\b(noon year|early countdown|kids['’]? (?:new year|countdown)|family countdown)\b/i.test(text) && "family",
    (kind === "party" || /\b(nightclub|bar crawl|masquerade|dance party|rooftop party)\b/i.test(text)) && "nightlife",
    /\b(dinner cruise|prix fixe|gala dinner|mixology|hogmanay|new year['’]?s? eve gala)\b/i.test(text) && "food",
    /\b(pineapple|oyster|conch shell|red shoe|shrimp|strawberry|beach ball|anchor|tangerine ball) drop\b/i.test(text) && "drops",
    (kind === "concert" || /\b(concert|symphony|comedy show|music festival)\b/i.test(text)) && "concerts",
  ].filter(Boolean);
}

export function nyeThemedRails(cards) {
  return NYE_RAILS.map((rail) => {
    const featured = FEATURED[rail.id];
    const rank = (c) => {
      const index = featured.indexOf(c.editionPickId || c.id);
      if (index !== -1) return index;
      return featured.length + (["sarasota-bradenton", "tampa-bay"].includes(c.region) ? 0 : 1);
    };
    return { ...rail, cards: cards.filter((c) => railIdsFor(c).includes(rail.id)).sort((a, b) => rank(a) - rank(b)) };
  }).filter((rail) => rail.cards.length > 0);
}
