// lib/vaultCrop.js — pure, dependency free. Exact-size crops of Wayfind's own
// vault photos (the `place-photos` Supabase bucket) for surfaces that need a
// true crop, not just a width: the weekly email's 152x152 square thumbnail and
// its 1120x560 wide card (lib/newsletterServer.js placeEmailPhoto, which the
// /florida-weekend page also uses).
//
// WHY THIS EXISTS (2026-12-30). Those crops used Supabase's /render/image
// endpoint, which Supabase bills per distinct origin photo per billing cycle
// (Pro includes 100, then $5 per 1,000). That pushed the org over its Pro
// quota. Vercel's /_next/image (now used for every other vault photo, see
// lib/photoVault.js vaultPublicUrl) can only resize by width, and most mail
// apps ignore CSS object-fit, so an email square still needs a real crop.
// app/api/vault-crop/route.js makes it with sharp and the CDN keeps the
// result for a year, so each crop is made about once.
//
// Only the two sizes below exist, and only a vault path of the shape
// "<place id>/<file>.<jpg|jpeg|png|webp>" is accepted, so the route can never
// be pointed at another host, another bucket, or an unbounded set of sizes.

export const VAULT_CROP_BUCKET = "place-photos";
export const VAULT_CROP_SIZES = Object.freeze({
  "152x152": Object.freeze({ width: 152, height: 152, quality: 75 }),
  "1120x560": Object.freeze({ width: 1120, height: 560, quality: 72 }),
});
export const VAULT_CROP_PATH_RX = /^[A-Za-z0-9_-]{10,}\/[A-Za-z0-9._-]{1,200}\.(?:jpe?g|png|webp)$/i;

function isVaultPath(p) {
  return typeof p === "string" && VAULT_CROP_PATH_RX.test(p) && !p.includes("..");
}

/**
 * The vault storage path behind any served vault photo URL: a plain
 * /object/public URL, a legacy /render/image URL, or Wayfind's own
 * /_next/image?url=... wrapper around either. "" for anything else.
 */
export function vaultPathFromServedUrl(value) {
  const s = typeof value === "string" ? value.trim() : "";
  if (!s) return "";
  let u;
  try {
    u = new URL(s, "https://www.gowayfind.com");
  } catch {
    return "";
  }
  if (u.pathname === "/_next/image") {
    const inner = u.searchParams.get("url");
    return inner && inner !== s ? vaultPathFromServedUrl(inner) : "";
  }
  if (u.protocol !== "https:" || !/^[a-z0-9-]+\.supabase\.co$/i.test(u.hostname)) return "";
  const prefixes = [`/storage/v1/object/public/${VAULT_CROP_BUCKET}/`, `/storage/v1/render/image/public/${VAULT_CROP_BUCKET}/`];
  const prefix = prefixes.find((p) => u.pathname.startsWith(p));
  if (!prefix) return "";
  let path;
  try {
    path = decodeURIComponent(u.pathname.slice(prefix.length));
  } catch {
    return "";
  }
  return isVaultPath(path) ? path : "";
}

function originOf(siteUrl) {
  try {
    const u = new URL(String(siteUrl || ""));
    return u.protocol === "https:" ? u.origin : "";
  } catch {
    return "";
  }
}

/** Absolute crop URL on Wayfind's own origin, or "" when the path or size is not allowed. */
export function vaultCropUrl(storagePath, size, siteUrl) {
  if (!isVaultPath(storagePath) || !Object.prototype.hasOwnProperty.call(VAULT_CROP_SIZES, size)) return "";
  const origin = originOf(siteUrl);
  if (!origin) return "";
  return `${origin}/api/vault-crop?p=${encodeURIComponent(storagePath)}&s=${size}`;
}

/** Validates the route's query. { ok:true, path, size, spec } or { ok:false, reason }. */
export function parseVaultCropRequest(searchParams) {
  const get = (k) => (searchParams && typeof searchParams.get === "function" ? searchParams.get(k) : null);
  const path = get("p");
  const size = get("s");
  if (!isVaultPath(path)) return { ok: false, reason: "bad-path" };
  if (!size || !Object.prototype.hasOwnProperty.call(VAULT_CROP_SIZES, size)) return { ok: false, reason: "bad-size" };
  return { ok: true, path, size, spec: VAULT_CROP_SIZES[size] };
}
