// One short photo credit for every surface (owner, 2026-12-22: "I don't want the
// credit for the picture to be this long, and it needs to be in the bottom of
// the picture, globally").
//
//   "Photo by DanTD, CC BY SA 4.0, via Wikimedia Commons" -> "DanTD · CC BY-SA 4.0"
//
// The author and the licence always stay: CC BY and BY-SA require both. "via
// Wikimedia Commons" is dropped only when the credit links to its source page
// (`linked`); otherwise the words are the only pointer to the source, so they stay.
const CC_RX = /[\s,·(]*\bCC[\s-]*(?:(BY(?:[\s-]+(?:SA|NC|ND)\b){0,2})|(0))(?:[\s-]*(\d(?:\.\d)?)(?:\s+(?:US|International|Unported|Generic)\b)?)?\)?/i;
const VIA_RX = /[\s,·(]*\bvia\s+(?:wikimedia commons|wikimedia|wikipedia|flickr|openverse)\)?/i;
const PD_RX = /^(?:pd|public[- ]domain)$/i;

function licenceLabel(m) {
  if (!m) return "";
  const kind = m[2] ? "CC0" : "CC " + m[1].toUpperCase().trim().replace(/[\s-]+/g, "-");
  return kind + (m[3] ? " " + m[3] : "");
}

export function shortPhotoCredit(text, { license = "", linked = false } = {}) {
  let who = String(text || "").replace(/\s+/g, " ").trim()
    .replace(/^photos?(?:\s+credit)?\s*(?:(?:by|from)\s+|:\s*)/i, "");
  const own = who.match(CC_RX);
  if (own) who = who.replace(CC_RX, " ");
  if (linked) who = who.replace(VIA_RX, " ");
  who = who.replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").replace(/^[\s,·/–—-]+|[\s,·/–—-]+$/g, "");
  const raw = String(license || "").trim();
  const label = licenceLabel(own) || licenceLabel(raw.match(CC_RX))
    || (PD_RX.test(raw) && !/public domain/i.test(who) ? "Public domain" : "");
  return [who, label].filter(Boolean).join(" · ");
}
