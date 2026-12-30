// GET /api/vault-crop?p=<vault path>&s=<152x152|1120x560>
//
// An exact-size crop of one of Wayfind's own vault photos, made with sharp
// and cached by the CDN for a year. Replaces Supabase's billed /render/image
// crops for the weekly email and the /florida-weekend picks (see
// lib/vaultCrop.js for why and for the allowed paths and sizes).
import sharp from "sharp";
import { parseVaultCropRequest, VAULT_CROP_BUCKET } from "../../../lib/vaultCrop.js";

export const runtime = "nodejs";

const FETCH_TIMEOUT_MS = 8000;
const MAX_SOURCE_BYTES = 16 * 1024 * 1024; // the vault's largest original is about 14 MB
const CACHE_OK = "public, max-age=31536000, s-maxage=31536000, immutable";

function miss(status, reason) {
  return new Response(null, { status, headers: { "cache-control": "private, no-store", "x-wayfind-crop": reason } });
}

function supabaseBase() {
  const raw = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim().replace(/^["']+|["']+$/g, "").replace(/\/+$/, "");
  if (!raw) return "";
  return /^https:\/\//i.test(raw) ? raw : "https://" + raw.replace(/^http:\/\//i, "");
}

export async function GET(req) {
  const parsed = parseVaultCropRequest(new URL(req.url).searchParams);
  if (!parsed.ok) return miss(400, parsed.reason);
  const base = supabaseBase();
  if (!base) {
    console.error("[vault-crop] SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL is not set");
    return miss(503, "unconfigured");
  }
  const source = `${base}/storage/v1/object/public/${VAULT_CROP_BUCKET}/${parsed.path.split("/").map(encodeURIComponent).join("/")}`;
  let bytes;
  try {
    const r = await fetch(source, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!r.ok) return miss(404, "source-" + r.status);
    const type = String(r.headers.get("content-type") || "").toLowerCase();
    if (!type.startsWith("image/") || type.includes("svg")) return miss(415, "not-raster");
    const declared = Number(r.headers.get("content-length") || 0);
    if (declared > MAX_SOURCE_BYTES) return miss(413, "too-large");
    bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.length > MAX_SOURCE_BYTES) return miss(413, "too-large");
  } catch (error) {
    console.error("[vault-crop] source fetch failed:", error && error.message ? error.message : String(error));
    return miss(502, "source-fetch");
  }
  try {
    const { width, height, quality } = parsed.spec;
    const out = await sharp(bytes, { failOn: "none" })
      .rotate()
      .resize(width, height, { fit: "cover", position: "centre" })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
    return new Response(out, { status: 200, headers: { "content-type": "image/jpeg", "cache-control": CACHE_OK, "x-wayfind-crop": parsed.size } });
  } catch (error) {
    console.error("[vault-crop] sharp failed:", error && error.message ? error.message : String(error));
    return miss(422, "decode");
  }
}
