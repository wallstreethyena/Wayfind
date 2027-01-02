// lib/savedPhotoCredits.js: SERVER-ONLY. The credit of every photo Wayfind has
// saved for a place, read from where the photo was saved with it.
//
// THE BUG (Gabe's rule: the credit shows on every photo). A card drew a credit
// only when the picture on screen was the exact address /api/photo had just
// answered with. Saved files never match it: the card holds the full web
// address, the answer a short path, and every photo after the first has no
// answer at all. 5,122 places showed saved photos with no credit, although the
// credit sits beside each file in wf_inventory.signals.photo_gallery.
//
// A photo's credit is, in order:
//   1. its own gallery entry (photo, holiday and haunt lists)
//   2. its own wf_place_photo row
//   3. for a place whose owner gave permission for their photos (source
//      "owner"), that owner's credit: it covers the whole set they gave us
//   4. the place's own website, when the file is served from that website
// A photo with none of these is listed as 0, and a card then shows the clean
// no-photo design. A photo this module does not know is simply not listed.
import { isSavedGoogleMapsPhoto, isSavedGoogleMapsPhotoUrl } from "./savedGooglePhoto.js";
import { savedPhotoKey } from "./savedPhotoKey.js";

export const MAX_CREDIT_PLACES = 24;
const PLACE_ID_RX = /^[\w-]{3,120}$/;
const SELECT = "place_id,name,photos:signals->photos,gallery:signals->photo_gallery,christmas:signals->christmas_photo_gallery,haunt:signals->haunt_photo_gallery,website:signals->>website,official:signals->>official_source";

const text = (v) => String(v || "").replace(/\s+/g, " ").trim();
const httpUrl = (v) => (/^https?:\/\/[^\s"'<>]+$/i.test(text(v)) ? text(v) : "");
const hostOf = (v) => { try { return new URL(v).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };

// "Photo: Whiskey Joe's" -> "Whiskey Joe's" (the renderer writes "Photo:").
// One 2026 batch wrote "X official website via Wikimedia Commons (official
// venue website)" for pictures that came from X's own site: the site is named.
export function creditName(value) {
  return text(value)
    .replace(/^photos?(?:\s+(?:credit|courtesy))?\s*(?::\s*|(?:by|of)\s+)/i, "")
    .replace(/\s+via\s+Wikimedia Commons\s*\(official venue website\)$/i, "")
    .trim();
}

function creditOf(entry) {
  const name = creditName(entry && (entry.attribution_text || entry.credit));
  return name ? [name, httpUrl(entry.attribution_url), text(entry.license)] : null;
}

/** { key: [name, link, licence] | 0 } for one place row and its vault rows. */
export function creditsForRow(row, vaultRows = [], { publicUrl = (p) => p } = {}) {
  const out = {};
  if (!row || typeof row !== "object") return out;
  const put = (url, credit) => {
    const key = savedPhotoKey(url);
    if (key && credit && !out[key]) out[key] = credit;
  };
  for (const list of [row.gallery, row.christmas, row.haunt]) {
    for (const entry of Array.isArray(list) ? list : []) {
      if (entry && typeof entry === "object" && !isSavedGoogleMapsPhoto(entry)) put(entry.url || entry.vault_url, creditOf(entry));
    }
  }
  const vault = (Array.isArray(vaultRows) ? vaultRows : []).filter(Boolean);
  for (const v of vault) {
    put(v.image_url, creditOf(v));
    if (v.storage_path) put(publicUrl(v.storage_path), creditOf(v));
  }
  const owner = vault.find((v) => v.source === "owner" && creditOf(v));
  const site = httpUrl(row.website) || httpUrl(row.official);
  for (const url of Array.isArray(row.photos) ? row.photos : []) {
    const key = typeof url === "string" ? savedPhotoKey(url) : "";
    if (!key || out[key] || isSavedGoogleMapsPhotoUrl(url)) continue;
    if (owner) out[key] = creditOf(owner);
    else if (site && row.name && hostOf(url) === hostOf(site)) out[key] = [text(row.name) + " official website", site, ""];
    else out[key] = 0;
  }
  return out;
}

/** Parse "?place=a,b": real ids, each once, at most MAX_CREDIT_PLACES. */
export function parseCreditPlaces(value) {
  return [...new Set(String(value || "").split(",").map((s) => s.trim()).filter((s) => PLACE_ID_RX.test(s)))].slice(0, MAX_CREDIT_PLACES);
}

/** { [placeId]: { key: credit | 0 } }. null when the store could not be read. */
export async function readSavedPhotoCredits(ids, { fetchImpl = fetch, env = process.env } = {}) {
  const list = parseCreditPlaces(Array.isArray(ids) ? ids.join(",") : ids);
  if (!list.length) return {};
  const base = text(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!/^https:\/\//.test(base) || !key) return null;
  const init = { headers: { apikey: key, Authorization: "Bearer " + key }, cache: "no-store", signal: AbortSignal.timeout(5000) };
  const wanted = "in.(" + list.map((id) => `"${id}"`).join(",") + ")";
  const q = (table, select, extra = "") => `${base}/rest/v1/${table}?place_id=${encodeURIComponent(wanted)}&select=${encodeURIComponent(select)}${extra}`;
  try {
    const answers = await Promise.all([
      fetchImpl(q("wf_inventory", SELECT), init),
      fetchImpl(q("wf_place_photo", "place_id,source,image_url,storage_path,license,attribution_text,attribution_url", "&status=eq.active"), init),
    ]);
    if (answers.some((r) => !r.ok)) return null;
    const [rows, vault] = await Promise.all(answers.map((r) => r.json()));
    if (!Array.isArray(rows) || !Array.isArray(vault)) return null;
    const out = {};
    for (const row of rows) {
      out[row.place_id] = creditsForRow(row, vault.filter((v) => v.place_id === row.place_id), {
        publicUrl: (p) => `${base}/storage/v1/object/public/place-photos/${p}`,
      });
    }
    return out;
  } catch {
    return null;
  }
}
