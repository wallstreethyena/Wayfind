// lib/placePageFacts.js — pure presentation rules for the shared place page.
// No I/O, no React. The page and the detail sheet both call these so a venue
// record is shown as held, and layout chrome never invents a "best" label,
// a dash, or a "right now" sentence.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const CHROME_BANNED = /\bbest\b|\bright now\b|\breal time\b|[—–]/i;
const SMALL_WORDS = new Set(["a", "an", "and", "at", "for", "in", "of", "on", "or", "the", "to"]);
// The topic of a guide title with the banned chrome words removed:
// "22 Best Things to Do in Tampa, Florida (2026 Local Guide)" -> "Things to Do in Tampa, Florida",
// "Ybor City: Cigars, Roosters, and the Best Afternoon in Tampa" -> "Ybor City".
function guideTopic(text) {
  let x = String(text || "").replace(/\([^)]*\)/g, " ").split(/\s[—–-]\s|[—–:]/)[0];
  x = x.replace(/\b(?:the\s+)?(?:top\s+)?\d+\s+best\b/gi, " ").replace(/\bbest\b|\bright now\b|\breal time\b/gi, " ")
    .replace(/\b(?:19|20)\d{2}\b/g, " ").replace(/\b(?:local\s+)?guide\b/gi, " ").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 3; i++) x = x.replace(/^(?:the|top|\d+)\s+/i, "").replace(/^[,.\s]+|[,.\s]+$/g, "");
  // "The Best" or "Best of the Best" leaves only small words: no topic.
  if (x.split(/\s+/).every((w) => SMALL_WORDS.has(w.toLowerCase().replace(/[^a-z]/g, "")))) return "";
  return /[a-z]{2}/i.test(x) && !CHROME_BANNED.test(x) ? x : "";
}
function slugTopic(slug) {
  const words = String(slug || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const topic = guideTopic(words.join(" "));
  return topic ? topic.split(" ").map((w, i) => (i > 0 && SMALL_WORDS.has(w)) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : "";
}

/**
 * The words a guide link shows. A neutral title stays as written. A title the
 * chrome may not print ("best", "right now", "real time", a punctuation dash)
 * becomes "the <topic> guide" from the title, else from the slug, so a place
 * page with three guide links never prints "the guide" three times (owner,
 * 2026-12-24, /places/columbia-restaurant-tampa: links need distinct,
 * descriptive text for screen readers and search).
 */
export function guideChromeLabel(title, slug = "") {
  const t = String(title || "").replace(/\s+/g, " ").trim();
  if (t && !CHROME_BANNED.test(t)) return t;
  const fromTitle = guideTopic(t);
  // A one-word leftover ("Open" from "Open right now") says less than the slug.
  const topic = (fromTitle.includes(" ") ? fromTitle : "") || slugTopic(slug) || fromTitle;
  return topic ? `the ${topic} guide` : "the Wayfind guide";
}

/** One hours line as the page prints it. Time ranges use "to". The stored fact is unchanged. */
export function displayHourLine(line) {
  return String(line || "")
    .replace(/\s*[—–]\s*/g, " to ")
    .replace(/\s+-\s+/g, " to ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Hours the page may print. Empty, blank, and repeated lines drop out. */
export function displayHourLines(lines) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(lines) ? lines : []) {
    const line = displayHourLine(raw);
    const key = line.toLowerCase();
    if (!line || seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

function longDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return null;
  const month = MONTHS[Number(m[2]) - 1];
  const day = Number(m[3]);
  if (!month || !day) return null;
  return `${month} ${day}, ${m[1]}`;
}

/**
 * A seasonal closure the hours record itself carries. Null unless the
 * evaluator says the date is outside the record's own window and that
 * window has a start or an end. Never invents a date.
 */
export function seasonalClosureNotice(owned, status) {
  if (!owned || typeof owned !== "object" || !status || status.semanticState !== "outside_seasonal_window") return null;
  const from = longDate(owned.validFromDate);
  const through = longDate(owned.validThroughDate);
  if (!from && !through) return null;
  if (from && through) return `Closed for the season. The hours on this page apply from ${from} to ${through}.`;
  if (from) return `Closed for the season. The hours on this page start ${from}.`;
  return `Closed for the season. The hours on this page ran through ${through}.`;
}

/** http(s) website from the record, or null. */
export function safeWebsite(url) {
  if (typeof url !== "string" || !url.trim()) return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.href;
  } catch {
    return null;
  }
}

export function websiteHost(url) {
  const href = safeWebsite(url);
  if (!href) return "";
  try { return new URL(href).host.replace(/^www\./, ""); } catch { return ""; }
}

/** Digits and a leading plus, for a tel: link. Empty when the record has no number. */
export function phoneHref(phone) {
  const raw = String(phone || "").trim();
  if (!raw) return "";
  const digits = raw.replace(/[^\d+]/g, "");
  return digits ? "tel:" + digits : "";
}
