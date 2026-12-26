// lib/pickedByWayfind.js: the free "Picked by Wayfind" website badge.
// PURE besides place path helpers and the official wordmark already copied
// into lib/topRatedBadge.js. No fetch, no React, no Next.
//
// This is not the Top Rated badge. Top Rated is a merit award
// (lib/topRatedBadge.js). Picked by Wayfind is a free referral badge for a
// place or guide that already has a public Wayfind page. Ranking is never
// for sale, and showing the badge never changes a Wayfind Score.
import { SITE_URL } from "./site.js";
import { ORG_ID, WEBSITE_ID } from "./brandEntity.js";
import {
  hasCleanPlaceSlug,
  placeIdForSegment,
  placePath,
  placeSegment,
} from "./placePaths.js";
import {
  LOGO_INNER,
  LOGO_VIEWBOX,
  badgeTheme,
  escapeXml,
  validBadgeId,
} from "./topRatedBadge.js";

export const PICKED_BADGE_PATH = "/picked-by-wayfind";
export const PICKED_BADGE_API = "/api/picked-by-wayfind";
export const PICKED_BADGE_TITLE = "Picked by Wayfind Badge | Wayfind";
export const PICKED_BADGE_DESCRIPTION =
  "Free Picked by Wayfind website badge for featured Florida places and guides. Ranking is never for sale, and the badge links to your Wayfind page.";

export const PICKED_BADGE_W = 240;
export const PICKED_BADGE_H = 56;
export const PICKED_BADGE_THEMES = ["dark", "light"];
export const PICKED_BADGE_UTM =
  "utm_source=wayfind_badge&utm_medium=referral&utm_campaign=picked";

export const PICKED_BADGE_DEFAULT_PLACE = "lummus-park-miami-beach";
export const PICKED_BADGE_DEFAULT_GUIDE = "pintos-farm-miami-2026";

export const PICKED_BADGE_HOSTS = Object.freeze(["www.gowayfind.com", "gowayfind.com"]);

const GUIDE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GOOGLE_PLACE_ID_RE = /^ChIJ[A-Za-z0-9_-]{10,}$/;
const DASH_COPY_RE = /[‒–—―−]| - /;

export const PICKED_BADGE_COPY = Object.freeze({
  eyebrow: "For featured Florida places",
  h1: "Picked by Wayfind website badge",
  lede:
    "If Wayfind already has a page for your restaurant, venue, farm, or local business, you can add this free badge to your website. It links straight to your Wayfind page.",
  ranking:
    "Ranking is never for sale. The badge is 100% free for featured places. Adding it does not change your listing or your Wayfind Score.",
  howTitle: "How to get your badge",
  howBody:
    "Paste your Wayfind place or guide link, pick the dark or light badge, then copy the HTML onto your website.",
  finderLabel: "Paste your Wayfind place or guide link",
  finderPlaceholder: "gowayfind.com/places/... or gowayfind.com/guides/...",
  finderButton: "Make my badge",
  finderHint:
    "Works with a place page, a guide page, or a clean Wayfind slug. Example links are ready below if you want to try one first.",
  examplePlace: "Try Lummus Park in Miami Beach",
  exampleGuide: "Try the Pinto's Farm Miami guide",
  snippetLabel: "HTML code to paste",
  copyButton: "Copy code",
  copied: "Copied. Now paste it into your website.",
  copyFallback: "Code selected. Copy it with your keyboard or long press.",
  darkLabel: "Dark badge",
  lightLabel: "Light badge",
  previewDark: "Preview on a dark background",
  previewLight: "Preview on a light background",
  invalid:
    "That link is not a public Wayfind place or guide page. Paste a gowayfind.com place or guide URL.",
  checking: "Checking that Wayfind features this place.",
  notPublic:
    "Wayfind does not have a public page for that place yet, so there is no badge for it. Only places and guides featured on Wayfind can use the badge.",
  unavailable: "We could not check that link just now. Please try again in a minute.",
  destination: "This badge links to",
  freeTitle: "Free for featured places",
  freeBody:
    "There is no fee, no sign up, and no paid upgrade. If your place or guide is on Wayfind, the badge is yours to use.",
  honestTitle: "Honest and lightweight",
  honestBody:
    "The badge is a small image and a link. No extra scripts run on your website. The Top Rated badge is a separate merit award for places that earn it.",
  topRatedLink: "See the Top Rated badge",
  ranksLink: "How Wayfind ranks",
  policyLink: "Editorial policy",
});

export function pickedBadgeTheme(t) {
  return badgeTheme(t);
}

export function pickedBadgeCopyHasDash(text) {
  return DASH_COPY_RE.test(String(text == null ? "" : text));
}

function asGuideSet(guideSlugs) {
  if (guideSlugs instanceof Set) return guideSlugs;
  return new Set(Array.isArray(guideSlugs) ? guideSlugs.filter((s) => typeof s === "string") : []);
}

function hostAllowed(hostname) {
  return PICKED_BADGE_HOSTS.includes(String(hostname || "").toLowerCase());
}

function decodeSegment(raw) {
  try {
    return decodeURIComponent(String(raw || "")).trim();
  } catch {
    return "";
  }
}

function knownPlaceId(candidate, { allowBareId = false } = {}) {
  const id = placeIdForSegment(candidate);
  if (hasCleanPlaceSlug(id)) return id;
  if (GOOGLE_PLACE_ID_RE.test(candidate) && validBadgeId(candidate)) return candidate;
  if (allowBareId && validBadgeId(candidate) && candidate === id) return candidate;
  return null;
}

function placeTarget(id) {
  const path = placePath(id);
  return {
    kind: "place",
    id,
    slug: placeSegment(id),
    path,
    pageHref: PICKED_BADGE_PATH + "?place=" + encodeURIComponent(placeSegment(id)),
  };
}

function guideTarget(slug) {
  const path = "/guides/" + encodeURIComponent(slug);
  return {
    kind: "guide",
    id: slug,
    slug,
    path,
    pageHref: PICKED_BADGE_PATH + "?place=" + encodeURIComponent(path),
  };
}

/**
 * Turn a pasted Wayfind place or guide URL, path, slug, or place id into a
 * canonical badge target. Returns null when the input cannot be a public
 * Wayfind place or guide page.
 */
export function parsePickedBadgeInput(raw, guideSlugs = []) {
  const guides = asGuideSet(guideSlugs);
  const text = String(raw == null ? "" : raw).trim();
  if (!text) return null;

  let path = text;
  if (/^https?:\/\//i.test(text)) {
    try {
      const u = new URL(text);
      if (!hostAllowed(u.hostname)) return null;
      path = u.pathname || "";
    } catch {
      return null;
    }
  }

  if (path.startsWith("/")) {
    const guideMatch = /^\/guides\/([^/?#]+)/i.exec(path);
    if (guideMatch) {
      const slug = decodeSegment(guideMatch[1]).toLowerCase();
      return GUIDE_SLUG_RE.test(slug) && guides.has(slug) ? guideTarget(slug) : null;
    }
    const placeMatch = /^\/(?:places|p)\/([^/?#]+)/i.exec(path);
    if (!placeMatch) return null;
    const id = knownPlaceId(decodeSegment(placeMatch[1]), { allowBareId: true });
    return id ? placeTarget(id) : null;
  }

  if (/\s/.test(text) || /[/?#]/.test(text)) return null;
  const bare = text.trim();
  const placeId = knownPlaceId(bare);
  if (placeId) return placeTarget(placeId);
  const guideSlug = bare.toLowerCase();
  if (GUIDE_SLUG_RE.test(guideSlug) && guides.has(guideSlug)) return guideTarget(guideSlug);
  return null;
}

export const PICKED_BADGE_CHECK_API = "/api/picked-by-wayfind/check";

/**
 * SERVER CHECK (review finding 2026-12-24, fixed 2026-12-26). The shape of a
 * link is not proof that Wayfind features the place: any well formed place id
 * used to get a "Picked by Wayfind" code. The badge is handed out only when
 * the place has a public, indexable Wayfind page right now, decided on the
 * server from our own tables. A guide is checked against the published list.
 *
 * `loadPlace(id)` and `isIndexable(place)` are passed in so this stays pure
 * and testable; app/api/picked-by-wayfind/check/route.js wires the real ones
 * (lib/placeData.js, which never spends Google).
 *
 * Result: { ok: true, target } | { ok: false, reason }
 *   reason "invalid"     the text is not a Wayfind place or guide link
 *   reason "not_public"  well formed, but no public Wayfind page for it
 *   reason "unavailable" we could not read our listings; never a yes
 */
export async function checkPickedBadgeTarget(raw, { guideSlugs = [], loadPlace, isIndexable } = {}) {
  const target = parsePickedBadgeInput(String(raw == null ? "" : raw).slice(0, 400), guideSlugs);
  if (!target) return { ok: false, reason: "invalid" };
  if (target.kind === "guide") return { ok: true, target };
  if (typeof loadPlace !== "function" || typeof isIndexable !== "function") return { ok: false, reason: "unavailable" };
  let place;
  try {
    place = await loadPlace(target.id);
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  if (!place || typeof place.name !== "string" || !place.name.trim()) return { ok: false, reason: "not_public" };
  let publicPage = false;
  try {
    publicPage = isIndexable(place) === true;
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  return publicPage ? { ok: true, target } : { ok: false, reason: "not_public" };
}

export function defaultPickedBadgeTarget(guideSlugs = []) {
  return (
    parsePickedBadgeInput(PICKED_BADGE_DEFAULT_PLACE, guideSlugs) ||
    parsePickedBadgeInput("/guides/" + PICKED_BADGE_DEFAULT_GUIDE, guideSlugs)
  );
}

export function pickedBadgeHref(siteUrl, target) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const path = target && typeof target.path === "string" ? target.path : "";
  return `${base}${path}?${PICKED_BADGE_UTM}`;
}

export function pickedBadgeImgSrc(siteUrl, theme) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  return `${base}${PICKED_BADGE_API}?theme=${pickedBadgeTheme(theme)}`;
}

export function pickedBadgeSvg({ theme } = {}) {
  const dark = pickedBadgeTheme(theme) === "dark";
  const bg = dark ? "#0E1116" : "#FFFFFF";
  const border = dark ? "#2A323D" : "#E2E8F0";
  const kicker = dark ? "#FF8A1F" : "#E8630A";
  const ink = dark ? "#FFFFFF" : "#0E1116";
  const vb = LOGO_VIEWBOX.split(/\s+/).map(Number);
  const logoH = 48;
  const logoW = Math.round((logoH * vb[2]) / vb[3]);
  const logoX = 188;
  const logoY = 32;
  const label = "Picked by Wayfind";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PICKED_BADGE_W}" height="${PICKED_BADGE_H}" viewBox="0 0 480 112" role="img" aria-label="${escapeXml(label)}">`,
    `<title>${escapeXml(label)}</title>`,
    `<rect x="2" y="2" width="476" height="108" rx="54" fill="${bg}" stroke="${border}" stroke-width="3"/>`,
    `<text x="28" y="68" font-family="Poppins, Inter, 'Helvetica Neue', Arial, sans-serif" font-weight="800" font-size="22" letter-spacing="1.6" fill="${kicker}">PICKED BY</text>`,
    `<svg x="${logoX}" y="${logoY}" width="${logoW}" height="${logoH}" viewBox="${LOGO_VIEWBOX}">${LOGO_INNER.replace("__INK__", ink)}</svg>`,
    `</svg>`,
  ].join("");
}

export function pickedBadgeEmbedHtml({ siteUrl, target, theme }) {
  const href = pickedBadgeHref(siteUrl, target);
  const img = pickedBadgeImgSrc(siteUrl, theme);
  const alt = "Picked by Wayfind";
  return (
    `<a href="${escapeXml(href)}" target="_blank" rel="nofollow noopener" title="${escapeXml(alt)}">` +
    `<img src="${escapeXml(img)}" alt="${escapeXml(alt)}" width="${PICKED_BADGE_W}" height="${PICKED_BADGE_H}" style="border:0;max-width:100%;height:auto" loading="lazy"></a>`
  );
}

export function pickedBadgeHubSchema({
  siteUrl = SITE_URL,
  description = PICKED_BADGE_DESCRIPTION,
} = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const url = `${base}${PICKED_BADGE_PATH}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: PICKED_BADGE_TITLE,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORG_ID },
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
          { "@type": "ListItem", position: 2, name: "Picked by Wayfind Badge", item: url },
        ],
      },
    ],
  };
}
