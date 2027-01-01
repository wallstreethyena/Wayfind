// Only the Florida detail titles reviewed on the December 21, 28 and January 1 crawls.
// Match the existing fitted text, so an edit to its facts, admission or
// status falls back to the normal title. Pairs that may describe the same
// event are deliberately absent. Resolve their canonical URL separately.
import { eventTitleWithYear } from "./eventTitle.js";
import { eventSeoDates, eventSeoTime } from "./eventSeoTitle.js";
import { SEO_TITLE_BUDGET, SEO_TITLE_BRAND } from "./seoTitleFit.js";

// Short names are used only when the full name and its location cannot fit.
const reviewed = new Map([
  ["Candlelight: Ed Sheeran Meets Coldplay 2027", { short: "Candlelight: Ed Sheeran & Coldplay" }],
  ["Charles Dickens' A Christmas Carol 2026 (Ended)", { short: "A Christmas Carol" }],
  ["Sunday Market at Westshore Marina District 2026 (Ended)", { dated: ["Tampa"], short: "Westshore Marina Sunday Market" }],
  ["Sunshine Market at Midtown 2026 (Ended)", { dated: ["Tampa"], short: "Midtown Sunshine Market" }],
  ["3rd Thursday at Grand Central at Kennedy 2026 (Ended)", { dated: ["Tampa"] }],
  ["A Christmas Carol Cocktail Experience 2026 (Ended)", {}],
  ["A Magical Cirque Christmas 2026 (Ended)", {}],
  ["A Magical Motown Christmas 2026 (Ended)", {}],
  ["A Very Broadway Christmas 2026 (Ended)", {}],
  ["Air Supply 2026 (Ended)", {}],
  ["An Idiot's Guide to Wine: Comedy over Wine 2027", {}],
  ["Avalon Aglow 2026 (Ended)", {}],
  ["Ballet of Lights: Sleeping Beauty in a Sparkling Show 2027", { short: "Ballet of Lights: Sleeping Beauty" }],
  ["Boo at the Zoo 2026 (Ended)", {}],
  ["Candlelight: A Haunted Evening of Halloween Classics 2026 (Ended)", { short: "Candlelight: Halloween Classics" }],
  ["Candlelight: Christmas Carols on Strings 2026 (Ended)", { short: "Candlelight Carols", dated: ["Fort Lauderdale", "Orlando", "Tampa"] }],
  ["Candlelight: Christmas Classics 2026 (Ended)", { dated: ["Boca Raton"], venues: "Fort Myers" }],
  ["Candlelight: Coldplay & Imagine Dragons 2026 (Ended)", {}],
  ["Candlelight: Coldplay & Imagine Dragons 2027", {}],
  ["Candlelight: Coldplay vs. Imagine Dragons 2027", {}],
  ["Candlelight: Featuring Vivaldi's Four Seasons & More 2027", { short: "Candlelight: Vivaldi's Four Seasons" }],
  ["Candlelight: Featuring Vivaldi's Four Seasons & More 2027: Feb 13", { short: "Candlelight: Vivaldi's Four Seasons" }],
  ["Candlelight: Neo Soul Favorites ft. Songs by Prince, Childish Gambino, & More 2027", { short: "Candlelight: Neo Soul Favorites" }],
  ["Candlelight: Tribute to Michael Jackson 2026 (Ended)", {}],
  ["Candlelight: Tribute to Michael Jackson 2027", {}],
  ["Candlelight: Tribute to Queen and The Beatles 2027", {}],
  ["Candlelight: Valentine's Day Special 2027: Feb 12, 6:30 PM", { short: "Candlelight: Valentine's Day" }],
  ["Candlelight: Valentine's Day Special 2027: Feb 13, 6:15 PM", { short: "Candlelight: Valentine's Day" }],
  ["Candlelight: Valentine's Day Special 2027: Feb 13, 8:45 PM", { short: "Candlelight: Valentine's Day" }],
  ["Carrollwood Market 2026 (Ended)", { dated: ["Tampa"] }],
  ["Christmas Classical by Candlelight 2026 (Ended)", {}],
  ["Cirque Dreams Holidaze 2026 (Ended)", {}],
  ["Coquina Beach Market 2026 (Ended)", { dated: ["Bradenton Beach"] }],
  ["Croce Plays Croce (A.J. Croce) 2026 (Ended)", {}],
  ["Daniel B. Marshall Live 2026 (Ended)", { dated: ["Tampa"] }],
  ["Derek Hough: Dance for the Holidays 2026 (Ended)", {}],
  ["Disney Worlds Collide Concert Tour (Descendants, ZOMBIES & Camp Rock) 2026 (Ended)", { short: "Disney Worlds Collide Concert Tour" }],
  ["Evan Taylor Jones Live 2026 (Ended)", { dated: ["Tampa"] }],
  ["Fresh Market at Hyde Park Village 2026 (Ended)", { dated: ["Tampa"] }],
  ["Hamilton 2026 (Ended)", {}],
  ["Jack White Live 2026 (Ended)", {}],
  ["Joe Hite Live 2026 (Ended)", { dated: ["Tampa"] }],
  ["Ken Apperson Live 2026 (Ended)", { dated: ["Tampa"] }],
  ["Kenny G: The Miracles Holiday and Hits Tour 2026 (Ended)", { short: "Kenny G: Miracles Holiday and Hits Tour" }],
  ["Lindsey Stirling: The Snow Waltz Tour 2026 (Ended)", {}],
  ["Mannheim Steamroller Christmas 2026 (Ended)", {}],
  ["Marty Stuart and His Fabulous Superlatives 2026 (Ended)", {}],
  ["New Year's Eve at Dave & Buster's 2026: Dec 31", {}],
  ["New Year's Eve at Dave & Buster's 2026 (Ended)", { dated: ["Gainesville", "Jacksonville", "Tampa"] }],
  ["Nutcracker! Magical Christmas Ballet 2026 (Ended)", { dated: ["Jacksonville", "St. Petersburg"], short: "Nutcracker! Christmas Ballet" }],
  ["Olivia Rodrigo: The Unraveled Tour 2026 (Ended)", {}],
  ["Outlander In Concert 2026 (Ended)", {}],
  ["Professor Brian Cox: Emergence 2026 (Ended)", {}],
  ["Rocky in Concert 2026 (Ended)", {}],
  ["Seminole Heights Sunday Market 2026 (Ended)", { dated: ["Tampa"] }],
  ["St. Lucie Ballet's The Nutcracker 2026 (Ended)", {}],
  ["St. Pete Night Market at Ferg's 2026 (Ended)", { dated: ["St. Petersburg"] }],
  ["Sting: STING 3.0 Tour 2026 (Ended)", {}],
  ["Sunset Market at Midtown 2026 (Ended)", { dated: ["Tampa"] }],
  ["Tampa Bay Rodeo & Family Festival 2026 (Ended)", { dated: ["Dover"] }],
  ["Tampa Halloween Bar Crawl 2026 (Ended)", { dated: ["Tampa"] }],
  ["The Bryer Patch Pumpkin Festival 2026 (Ended)", { dated: ["Newberry"] }],
  ["The Jazz Room: A Journey to the Heart of New Orleans 2027", { short: "The Jazz Room: New Orleans Jazz" }],
  ["The Jazz Room: Marvin Gaye in a Night of Soul 2027", {}],
  ["The Jury Experience: The Deadly Boat Ride 2026", {}],
  ["The Stray Cats 2026 (Ended)", {}],
  ["The Unauthorized Hallmark(ish) Parody Musical 2026 (Ended)", { short: "Unauthorized Hallmark(ish) Parody Musical" }],
  ["UB40: The Unstoppable Tour 2026 (Ended)", {}],
  ["Water Street Sunday Market 2026 (Ended)", { dated: ["Tampa"] }],
  ["Weezer: The Gathering 2026 (Ended)", {}],
].map(([title, rule]) => [title.toLowerCase(), rule]));

// Retain the time and date where the original live title already showed
// them. Repeated performances and markets in one town need their individual dates.
export function eventTitleContext(e, original, word = "") {
  if (!word && (e?.christmas_watchlist || e?.season_undated || e?.visitAnswer)) return null;
  const plain = String(original || "").replace(/ \| Wayfind$/, "");
  const rule = reviewed.get(plain.toLowerCase());
  const city = String(e?.city || "").trim();
  if (!rule || !city || !e.event_name || !e.year || (word && word !== "Ended")) return null;
  const name = eventTitleWithYear(e.event_name, e.year);
  const suffix = word ? " (Ended)" : "";
  let head = name;
  const parts = [];
  if (!name.toLowerCase().includes(city.toLowerCase()) &&
      !(city === "St. Petersburg" && name.startsWith("St. Pete "))) parts.push(city);

  if (city === rule.venues) {
    // The Fort Myers concerts share a date, at two different venues.
    const venue = e.venue === "Gulf Coast Symphony Music & Arts Community Center" ? "Music & Arts Community Center"
      : e.venue === "Saint Hilary's Episcopal Church" ? "Saint Hilary's Episcopal Church" : null;
    if (!venue) return null;
    head = eventTitleWithYear("Candlelight", e.year);
    parts.push(venue);
  } else if (rule.dated?.includes(city) || (!word && plain.startsWith(name + ": "))) {
    const dates = eventSeoDates(e);
    if (!dates || e.christmas_watchlist || e.season_undated) return null;
    parts.push(dates);
    const time = eventSeoTime(e.start_time);
    if (!word && time && plain.endsWith(", " + time)) parts.push(time);
  }
  if (!parts.length) return null;
  const tail = ": " + parts.join(", ") + suffix;
  const budget = SEO_TITLE_BUDGET + SEO_TITLE_BRAND.length;
  if (head.length + tail.length <= budget) return head + tail;
  if (!rule.short) return null;
  const compact = eventTitleWithYear(rule.short, e.year) + tail;
  return compact.length <= budget ? compact : null;
}
