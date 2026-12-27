// GET /api/picked-by-wayfind?theme=dark|light
// The hosted "Picked by Wayfind" badge image. Other websites load this URL
// for years, so it always answers 200 with a valid SVG. Theme is the only
// input. The destination lives on the HTML link a business pastes, not here.
//
// Deliberately NOT in the middleware same origin matcher: other origins load it.
import { pickedBadgeSvg, pickedBadgeTheme } from "../../../lib/pickedByWayfind";

const HEADERS = {
  "content-type": "image/svg+xml; charset=utf-8",
  "cache-control": "public, max-age=3600, s-maxage=86400",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  "x-content-type-options": "nosniff",
  "access-control-allow-origin": "*",
};

export async function GET(req) {
  let theme = "dark";
  try {
    theme = pickedBadgeTheme(new URL(req.url).searchParams.get("theme"));
  } catch {
    /* keep dark */
  }
  return new Response(pickedBadgeSvg({ theme }), {
    status: 200,
    headers: HEADERS,
  });
}
