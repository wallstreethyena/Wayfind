// app/api/embed/stat-card/route.js — public cross-origin SVG generator for
// Wayfind's embeddable Florida Data Cards and Verified Event Organizer Cards.
//
// Always answers HTTP 200 with a self-contained, CSP-sandboxed SVG (never
// breaks external newsrooms, tourism sites, or organizer pages). Reads strictly
// from in-repo verified datasets: ZERO Google spend, ZERO DB calls, ZERO
// untraced runtime files, CDN cached. Deliberately NOT in middleware.js
// same-origin matcher so external sites load it.
import { freeThingsIndexModel } from "../../../../lib/freeThingsIndex2027";
import { NYE_DATE, NYE_RESEARCHED_2026 } from "../../../../lib/newYearsEve";
import { badgeTheme } from "../../../../lib/topRatedBadge";
import {
  findFreeThingsCity,
  renderFreeThingsStatCardSvg,
  renderOrganizerEventCardSvg,
} from "../../../../lib/trustEmbed";

export const runtime = "nodejs";

const EVENT_SLUG_RE = /^[a-z0-9-]{3,180}$/i;

const SVG_HEADERS = {
  "content-type": "image/svg+xml; charset=utf-8",
  "cache-control": "public, max-age=3600, s-maxage=86400",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  "x-content-type-options": "nosniff",
  "access-control-allow-origin": "*",
};

function classifyNyePriceKind(price) {
  const s = String(price || "").trim().toLowerCase();
  if (!s) return "unannounced";
  if (s === "free" || s.startsWith("free ")) return "free";
  return "paid";
}

export async function GET(req) {
  let dataset = "free-things-2027";
  let city = "";
  let slug = "";
  let theme = "dark";
  try {
    const sp = new URL(req.url).searchParams;
    dataset = String(sp.get("dataset") || "free-things-2027").trim().toLowerCase();
    city = String(sp.get("city") || "").trim();
    slug = String(sp.get("slug") || "").trim();
    theme = badgeTheme(sp.get("theme"));
  } catch {
    /* keep safe defaults */
  }

  if (dataset === "event") {
    let matched = null;
    let status = "invalid";
    if (EVENT_SLUG_RE.test(slug)) {
      const found = (Array.isArray(NYE_RESEARCHED_2026) ? NYE_RESEARCHED_2026 : []).find(
        (e) => e && e.id && e.id.toLowerCase() === slug.toLowerCase()
      );
      if (found) {
        matched = {
          slug: found.id,
          name: found.name,
          city: found.city || "Florida",
          start_date: NYE_DATE,
          end_date: found.endDate || NYE_DATE,
          price_kind: classifyNyePriceKind(found.price),
        };
        status = "verified-event";
      } else {
        status = "unknown-event";
      }
    }
    const svg = renderOrganizerEventCardSvg({ event: matched, theme });
    return new Response(svg, {
      status: 200,
      headers: {
        ...SVG_HEADERS,
        "x-wayfind-embed-status": status,
      },
    });
  }

  let model = null;
  let status = "statewide";
  try {
    model = freeThingsIndexModel();
    if (city) {
      status = findFreeThingsCity(model, city) ? "city-matched" : "city-fallback-statewide";
    }
  } catch {
    model = null;
    status = "error";
  }

  const svg = renderFreeThingsStatCardSvg({ model, cityQuery: city, theme });
  return new Response(svg, {
    status: 200,
    headers: {
      ...SVG_HEADERS,
      "x-wayfind-embed-status": status,
      ...(status === "error" ? { "cache-control": "no-store" } : {}),
    },
  });
}
