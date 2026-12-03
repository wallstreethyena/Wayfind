// lib/placePageFacts.js — pure presentation rules for the shared place page.
// No I/O, no React. The page and the detail sheet both call these so a venue
// record is shown as held, and layout chrome never invents a "best" label,
// a dash, or a "right now" sentence.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A guide title is safe to print as a link label only when it is the guide's own name and carries none of the banned layout words. */
export function guideChromeLabel(title) {
  const t = String(title || "").replace(/\s+/g, " ").trim();
  if (!t || /\bbest\b/i.test(t) || /\bright now\b/i.test(t) || /\breal time\b/i.test(t) || /[—–]/.test(t)) return "the guide";
  return t;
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
