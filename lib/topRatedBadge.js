// lib/topRatedBadge.js — the "Top rated on Wayfind" badge a business puts on
// its own website. PURE: no fetch, no React, no Next. One import (the score).
//
// WHY (owner, 2026-10-31, backlinks plan): "Top rated on Wayfind" badges for
// high scoring places. A business pastes a small image link on its site, the
// link points at that place's durable /places/{id} page, and every badge is a
// useful referral link from a real local business to gowayfind.com. Adoption
// is voluntary; publishing the badge tool does not create external links.
//
// RULES THIS FILE LOCKS (scripts/check-top-rated-badge.mjs):
//   1. Eligibility is MERIT ONLY: the canonical Wayfind Score
//      (lib/wayfindScore.js, rating + review count, review-depth deduction
//      included) must be >= BADGE_MIN_SCORE, AND the place page must be
//      indexable. No creator boost, no affinity, no paid anything — a badge is
//      a public claim, so it rests on the same merit the score shows everyone.
//      An unrated place (score null) is never eligible.
//   2. The badge shows NO number. Card scores carry small boosts (creator
//      videos, Cindy Selects) that this base score does not, so printing a
//      number here could disagree with the card. "Top rated" is true either way.
//   3. Distributed badge links use rel="nofollow noopener" and point to the
//      canonical /places/{id} URL. They are referral tools, not a way to
//      manufacture ranking credit. Google's widget guidance:
//      https://developers.google.com/search/blog/2016/09/a-reminder-about-widget-links
//   4. Everything a place name touches is XML/HTML escaped. The name comes
//      from Google / inventory data, which is untrusted input, and it lands
//      inside an SVG that is served as an image AND inside HTML a business
//      pastes into its own site.
//   5. The wordmark is the corrected official logo, copied 1:1 from
//      public/brand/wayfind-official-white.svg (the guard diffs them). Never redrawn.
import { placeIdForSegment, placePath, placeSegment } from "./placePaths.js";
import { wayfindScore } from "./wayfindScore.js";

export const BADGE_HUB_PATH = "/badge";
export const BADGE_HUB_TITLE = "Top Rated on Wayfind Venue Badge | Wayfind";
export const BADGE_HUB_DESCRIPTION =
  "Check if your Florida restaurant, attraction, or local venue qualifies for a free merit based Top Rated on Wayfind website badge and grab the HTML code.";

// 0–100 internal scale. 90 = a 9.0 on the badge scale. Measured 2026-10-31 on
// wf_place_ids: 10,849 of 53,155 rated places clear it, so it means "top
// rated" and still gives thousands of businesses a badge to claim.
export const BADGE_MIN_SCORE = 90;

// Google place ids and Wayfind inventory ids are [A-Za-z0-9_-]. Anything else
// never reaches the database: the image route renders the plain badge instead.
export const BADGE_ID_RE = /^[A-Za-z0-9_-]{6,300}$/;

export const BADGE_THEMES = ["dark", "light"];
export const BADGE_W = 220;
export const BADGE_H = 80;

// The campaign tags every badge link carries, so PostHog can tell badge
// visitors apart from everyone else (utm_* is captured automatically).
export const BADGE_UTM = "utm_source=wayfind_badge&utm_medium=referral&utm_campaign=top_rated";

export function badgeTheme(t) {
  return BADGE_THEMES.includes(t) ? t : "dark";
}

export function validBadgeId(id) {
  return typeof id === "string" && BADGE_ID_RE.test(id);
}

/**
 * Is this place allowed to claim the badge?
 * @param {{indexable?:boolean, rating?:number|null, reviews?:number|null}} p
 * @returns {boolean}
 */
export function badgeEligible(p) {
  if (!p || p.indexable !== true) return false;
  const s = wayfindScore(p.rating, p.reviews);
  return typeof s === "number" && isFinite(s) && s >= BADGE_MIN_SCORE;
}

export function escapeXml(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Control characters never belong in a name, and some are invalid XML (an
// invalid character makes the whole SVG fail to render on the business's site).
function cleanName(name) {
  return String(name == null ? "" : name).replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

// Long names are cut at a word boundary with an ellipsis so they never spill
// outside the badge. Counted in code points so an emoji is never split.
export const BADGE_NAME_MAX = 30;
export function badgeName(name) {
  const t = cleanName(name);
  const chars = Array.from(t);
  if (chars.length <= BADGE_NAME_MAX) return t;
  const cut = chars.slice(0, BADGE_NAME_MAX - 1).join("");
  const sp = cut.lastIndexOf(" ");
  return (sp >= 12 ? cut.slice(0, sp) : cut).replace(/[\s,.;:&-]+$/, "") + "…";
}

// public/brand/wayfind-official-white.svg, everything between <svg> and
// </svg>, with the one wordmark fill (#FFFFFF) replaced by __INK__ (white on
// the dark badge, near black on the light badge). The pin and the i dot stay
// flat #FD5F00. Traced from the owner-supplied master
// public/brand/wayfind/logo/wayfind-logo-white-orange-transparent-a.png, which
// is the corrected logo. The group transform is that PNG's pixel space
// (height 724). The viewBox is the tight crop of the artwork. Copy the file.
// Do not redraw the paths, and do not point this back at wayfind-logo.svg.
export const LOGO_VIEWBOX = "132 146 1935 427";
export const LOGO_INNER = `<g transform="translate(0,724) scale(0.1,-0.1)" fill="__INK__" fill-rule="nonzero"><path d="M10545 5520 c-174 -14 -315 -70 -439 -176 -98 -85 -167 -185 -216 -316 -40 -109 -51 -181 -57 -365 l-6 -182 -106 -3 -106 -3 -1 -256 -1 -256 66 -7 c36 -3 85 -6 108 -6 l43 0 2 -787 3 -788 291 -3 292 -2 6 32 c3 18 5 372 5 786 0 415 3 757 6 760 4 4 111 7 238 7 l232 0 6 255 c3 140 4 258 2 263 -3 4 -112 7 -243 7 l-239 0 -7 37 c-4 20 -4 86 -1 146 8 127 31 191 92 250 73 71 202 95 338 63 l57 -13 1 31 c1 17 0 134 -1 261 -1 159 -5 232 -13 237 -15 9 -125 26 -202 31 -33 2 -100 0 -150 -3z M16270 4770 c0 -302 -3 -550 -6 -550 -3 0 -37 28 -74 63 -124 114 -300 201 -460 226 -93 15 -253 13 -351 -4 -203 -35 -380 -129 -547 -289 -146 -141 -230 -280 -291 -484 -106 -356 -24 -755 210 -1031 146 -171 338 -288 559 -341 132 -31 329 -32 450 -2 175 43 320 122 442 240 l67 65 3 -144 3 -144 308 -3 307 -2 0 1475 0 1475 -310 0 -310 0 0 -550z m-402 -809 c132 -41 282 -162 345 -279 54 -99 71 -257 42 -381 -23 -96 -70 -177 -150 -256 -185 -184 -441 -224 -681 -105 -62 30 -96 56 -146 109 -79 83 -122 167 -144 276 -48 246 75 488 306 603 47 23 110 46 140 52 77 13 215 4 288 -19z M13370 4515 c-193 -27 -359 -115 -510 -269 l-55 -57 -5 148 -5 148 -297 0 c-163 0 -299 -3 -303 -7 -5 -5 -8 -1286 -5 -2051 l0 -57 308 2 307 3 2 591 c1 511 4 600 18 654 29 113 80 194 161 258 70 56 119 78 212 97 76 16 88 16 164 0 45 -9 97 -25 117 -35 106 -54 174 -157 191 -290 5 -41 10 -346 10 -677 l0 -603 315 0 315 0 0 703 c0 416 -4 739 -10 792 -19 158 -81 304 -177 414 -49 56 -182 147 -270 184 -129 54 -323 75 -483 52z M5680 4475 c-173 -39 -320 -110 -458 -220 -221 -178 -373 -456 -401 -735 -11 -110 -2 -291 19 -385 30 -135 115 -313 202 -422 216 -273 583 -426 918 -383 203 25 374 108 527 254 l73 69 0 -49 c0 -27 3 -93 7 -146 l6 -98 289 0 288 0 0 1049 0 1049 -147 7 c-153 8 -420 2 -431 -10 -4 -3 -8 -67 -10 -141 l-4 -134 -78 73 c-91 85 -207 153 -340 198 -87 29 -108 32 -245 35 -107 3 -169 -1 -215 -11z m450 -531 c85 -20 203 -84 263 -142 115 -112 170 -238 171 -387 0 -148 -43 -259 -141 -365 -117 -127 -231 -180 -399 -188 -124 -5 -184 7 -290 58 -63 31 -95 54 -151 113 -82 87 -118 156 -140 270 -35 188 26 372 172 511 55 53 158 111 235 132 63 18 203 17 280 -2z M7478 4472 c-104 -1 -188 -6 -188 -10 0 -8 120 -333 165 -447 19 -49 263 -662 415 -1045 21 -52 70 -175 109 -273 39 -97 74 -190 77 -205 4 -21 -7 -55 -41 -127 -39 -82 -60 -111 -124 -175 -61 -61 -89 -81 -145 -104 -80 -31 -177 -43 -253 -29 -48 9 -52 9 -57 -11 -3 -12 -6 -128 -6 -259 0 -217 2 -238 18 -245 35 -14 284 -7 356 11 190 47 328 128 476 276 182 183 241 291 550 1011 100 234 190 446 200 471 10 25 43 101 73 170 76 172 170 396 302 717 l112 272 -318 0 -317 0 -13 -37 c-6 -21 -39 -105 -72 -188 -32 -82 -88 -224 -122 -315 -55 -143 -164 -426 -251 -652 -14 -38 -29 -68 -32 -68 -4 0 -14 24 -23 53 -9 28 -37 106 -62 172 -132 351 -218 587 -306 835 l-68 195 -134 5 c-74 3 -218 4 -321 2z M11220 3425 l0 -1055 303 2 302 3 0 1050 0 1050 -302 3 -303 2 0 -1055z M1397 4298 c59 -169 197 -552 249 -693 18 -49 91 -252 163 -450 173 -475 240 -658 266 -725 l21 -55 295 -3 294 -2 44 117 c56 152 163 434 206 543 36 93 108 276 160 410 18 47 36 94 40 105 5 16 9 12 26 -25 11 -25 38 -94 59 -155 21 -60 73 -204 115 -320 42 -115 95 -259 117 -320 50 -141 106 -292 120 -328 l11 -27 295 2 295 3 178 465 c99 256 206 533 238 615 33 83 78 200 101 260 23 61 71 184 107 275 36 91 71 181 78 200 7 19 31 86 54 148 l40 112 -313 0 -313 0 -103 -282 c-56 -156 -136 -375 -176 -488 -86 -238 -153 -424 -167 -460 -8 -22 -13 -14 -47 80 -20 58 -54 150 -75 205 -45 119 -108 294 -241 667 l-99 278 -275 0 -275 0 -49 -133 c-27 -72 -77 -208 -111 -302 -65 -177 -130 -349 -194 -520 -21 -55 -54 -142 -72 -192 -19 -51 -36 -93 -39 -93 -8 0 -70 169 -154 415 -41 121 -109 319 -152 440 -42 121 -88 257 -102 303 l-26 82 -321 0 -322 0 54 -152z"/></g><g transform="translate(0,724) scale(0.1,-0.1)" fill="#FD5F00" fill-rule="nonzero"><path d="M11483 5505 c-163 -44 -263 -149 -305 -320 -19 -76 -20 -95 -11 -151 30 -172 142 -300 306 -349 77 -23 189 -19 268 9 122 43 202 115 256 232 25 53 28 70 28 169 0 104 -2 114 -32 176 -38 77 -118 161 -185 195 -103 52 -222 66 -325 39z"/><path d="M18785 5749 c-149 -22 -373 -92 -508 -160 -256 -130 -483 -334 -651 -587 -105 -157 -191 -377 -231 -584 -21 -110 -21 -382 0 -501 20 -116 84 -306 142 -420 25 -51 73 -132 106 -182 72 -108 527 -699 815 -1060 39 -49 149 -189 244 -310 141 -180 181 -224 218 -242 53 -27 114 -29 171 -7 34 14 65 47 192 211 84 107 170 218 193 246 154 197 338 433 384 492 30 39 131 169 225 290 212 274 241 313 300 400 60 89 155 287 189 390 99 306 93 634 -16 945 -36 102 -115 262 -171 345 -108 162 -250 313 -402 427 -87 65 -237 151 -335 191 -226 93 -403 128 -643 126 -89 -1 -189 -5 -222 -10z m427 -348 c194 -34 340 -92 508 -202 100 -67 249 -207 317 -299 60 -81 139 -224 174 -314 69 -179 94 -401 65 -577 -21 -127 -75 -281 -142 -404 -59 -107 -143 -222 -494 -672 -281 -361 -317 -408 -441 -568 -167 -217 -182 -236 -190 -233 -9 3 -15 11 -246 305 -94 120 -216 274 -270 342 -233 293 -401 510 -496 640 -85 116 -172 282 -212 406 -40 123 -58 262 -51 386 8 133 20 198 58 319 42 131 103 249 190 366 115 153 286 297 458 384 128 65 302 115 465 134 83 9 205 4 307 -13z M18939 4758 c-87 -8 -194 -42 -277 -89 -31 -18 -96 -71 -143 -118 -63 -64 -96 -106 -126 -166 -56 -109 -78 -216 -70 -355 7 -143 46 -252 130 -363 68 -89 147 -153 252 -203 113 -54 184 -69 320 -68 100 1 133 6 200 27 106 35 217 102 287 173 99 102 140 167 176 286 51 163 36 332 -42 493 -37 76 -58 104 -133 176 -133 129 -262 192 -426 207 -40 4 -106 4 -148 0z m229 -379 c72 -37 134 -100 165 -167 17 -36 22 -66 22 -132 0 -72 -4 -93 -28 -141 -32 -66 -109 -142 -172 -170 -25 -11 -67 -23 -95 -26 -69 -8 -166 13 -222 49 -60 38 -115 98 -142 157 -16 35 -21 65 -21 131 0 76 4 91 32 145 48 91 122 154 214 180 80 22 169 13 247 -26z"/></g>`;

const THEME = {
  dark: { bg: "#0E1116", border: "#2A323D", kicker: "#FF8A1F", ink: "#FFFFFF", name: "#E2E8F0" },
  light: { bg: "#FFFFFF", border: "#E2E8F0", kicker: "#E8630A", ink: "#0E1116", name: "#334155" },
};

const FONT = "Poppins, Inter, 'Helvetica Neue', Arial, sans-serif";

/**
 * The badge image. Self-contained SVG: no external font, image or script, so
 * it renders the same inside any site's <img> tag.
 * Eligibility must be explicitly confirmed by the caller. A missing or
 * withdrawn award must never leave a "Top rated" claim in the image.
 * @param {{name?:string, theme?:string, eligible?:boolean}} o
 */
export function badgeSvg({ name, theme, eligible = false } = {}) {
  const c = THEME[badgeTheme(theme)];
  const shown = eligible === true ? badgeName(name) : "";
  const label = shown ? `${shown}, top rated on Wayfind` : "Wayfind badge unavailable";
  // 440x160 drawing space, shown at 220x80.
  // 59 keeps the kicker and the place name on the lines they already use.
  // Width follows the official mark, which is wider than the old gradient wordmark.
  const vb = LOGO_VIEWBOX.split(/\s+/).map(Number);
  const logoH = 59;
  const logoW = Math.round((logoH * vb[2]) / vb[3]);
  const logoY = shown ? 50 : 62;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BADGE_W}" height="${BADGE_H}" viewBox="0 0 440 160" role="img" aria-label="${escapeXml(label)}">`,
    `<title>${escapeXml(label)}</title>`,
    `<rect x="2" y="2" width="436" height="156" rx="30" fill="${c.bg}" stroke="${c.border}" stroke-width="3"/>`,
    `<text x="220" y="${shown ? 42 : 52}" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="19" letter-spacing="5" fill="${c.kicker}">${shown ? "TOP RATED ON" : "BADGE UNAVAILABLE"}</text>`,
    `<svg x="${220 - logoW / 2}" y="${logoY}" width="${logoW}" height="${logoH}" viewBox="${LOGO_VIEWBOX}">${LOGO_INNER.replace("__INK__", c.ink)}</svg>`,
    shown ? `<text x="220" y="${logoY + logoH + 30}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="21" fill="${c.name}">${escapeXml(shown)}</text>` : "",
    `</svg>`,
  ].join("");
}

/** The canonical place page the badge links to (with the campaign tags). */
export function badgeHref(siteUrl, id) {
  return `${siteUrl}${placePath(id)}?${BADGE_UTM}`;
}

export function badgeImgSrc(siteUrl, id, theme) {
  return `${siteUrl}/api/badge/${encodeURIComponent(id)}?theme=${badgeTheme(theme)}`;
}

/**
 * The exact HTML a business pastes into its website. Widget links are
 * qualified (rule 3). Width/height prevent layout jumps. Static alt/title
 * text must stay truthful if the live image later loses badge eligibility.
 */
export function badgeEmbedHtml({ siteUrl, id, name, theme }) {
  const shown = cleanName(name);
  const alt = shown ? `View ${shown} on Wayfind` : "View on Wayfind";
  return `<a href="${escapeXml(badgeHref(siteUrl, id))}" target="_blank" rel="nofollow noopener" title="${escapeXml(alt)}">`
    + `<img src="${escapeXml(badgeImgSrc(siteUrl, id, theme))}" alt="${escapeXml(alt)}" width="${BADGE_W}" height="${BADGE_H}" style="border:0;max-width:100%;height:auto" loading="lazy"></a>`;
}

/**
 * Parse a venue owner's pasted Wayfind URL, /places/{slug} path, /badge/{id}
 * path, clean place slug, or raw Place ID into a validated badge lookup target.
 * Returns null when the input is blank or cannot represent a safe badge id.
 */
export function parseBadgeLookupInput(raw) {
  const text = String(raw == null ? "" : raw).trim();
  if (!text) return null;
  let candidate = text;
  if (/^https?:\/\//i.test(text)) {
    try {
      const u = new URL(text);
      const m = /^\/(?:places|p|badge)\/([^/?#]+)/i.exec(u.pathname);
      if (!m) return null;
      candidate = decodeURIComponent(m[1]);
    } catch {
      return null;
    }
  } else if (text.startsWith("/")) {
    const m = /^\/(?:places|p|badge)\/([^/?#]+)/i.exec(text);
    if (!m) return null;
    try { candidate = decodeURIComponent(m[1]); } catch { return null; }
  }
  const trimmed = candidate.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const resolved = placeIdForSegment(trimmed);
  if (!validBadgeId(resolved)) return null;
  const segment = placeSegment(resolved);
  return {
    id: resolved,
    segment,
    badgeHref: `/badge/${encodeURIComponent(segment)}`,
    placeHref: placePath(resolved),
  };
}

/**
 * Pure directory search for the /badge lookup page: filters server-loaded
 * eligible Florida places by venue name, city, or category with zero network
 * calls and zero Google spend.
 */
export function filterBadgeDirectory(places, query, limit = 16) {
  const list = Array.isArray(places) ? places : [];
  const cap = Math.max(1, Math.min(Number(limit) || 16, 50));
  const tokens = String(query == null ? "" : query)
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!tokens.length) return list.slice(0, cap);

  const scored = [];
  for (const item of list) {
    if (!item || !item.name || !item.id) continue;
    const name = String(item.name).toLowerCase();
    const city = String(item.city || "").toLowerCase();
    const category = String(item.category || "").toLowerCase();
    const haystack = `${name} ${city} ${category}`;
    if (!tokens.every((tok) => haystack.includes(tok))) continue;
    let rank = 0;
    if (name.startsWith(tokens[0])) rank += 3;
    else if (name.includes(tokens[0])) rank += 2;
    if (city && tokens.some((tok) => city.includes(tok))) rank += 1;
    scored.push({ item, rank });
  }
  scored.sort((a, b) => b.rank - a.rank || String(a.item.name).localeCompare(String(b.item.name)));
  return scored.slice(0, cap).map((entry) => entry.item);
}
