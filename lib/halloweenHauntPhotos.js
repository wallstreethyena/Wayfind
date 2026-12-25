// Google Places and Wayfind Vault photos for the haunt cards on /halloween-in-florida.
//
// FREE LANE ONLY (owner approved up to $2.00 of new Google lookups on 2026-10-28; none were needed or made, see the PR note). This reads wf_google_photo_store through readStoredGooglePhoto()
// (lib/googlePhotoStore.js) plus the venue's vaulted 1280x853 photos in
// wf_place_photo and wf_inventory.signals.photo_gallery plus
// signals.haunt_photo_gallery: a database read, never a
// Google call, never a ledger grant, no new SKU, no cap change. A venue gets a
// Google photo only when that exact Google place id already has a READY stored
// photo with its same-photo author credit, and gets vaulted photos only when that
// exact place id has active vaulted photos in the place-photos bucket. A photo the
// owner removed, or a place with nothing stored, simply yields nothing: a card
// with fewer photos is better than a wrong photo (owner rule).
//
// The place ids are the venue's own Google listing, never a neighbour's.
import { dedupePhotos, normalizePhotoUrl, photoHashKey } from "./photoDedupe.js";
import { readStoredGooglePhoto } from "./googlePhotoStore.js";
import { isSavedGoogleMapsPhoto } from "./savedGooglePhoto.js";

export const MAX_HAUNT_PHOTOS = 14;

// haunt id -> exact Google place id of the venue (or the event's own listing).
export const HAUNT_GOOGLE_PLACE = Object.freeze({
  howlTampa: "ChIJhRo4DU_GwogRUgjhMAj-pag", // Busch Gardens Tampa Bay
  howlOrlando: "ChIJfyPWjCh-54gR1SvWozmef5k", // SeaWorld Orlando
  hhn: "ChIJvRBCrN9-54gRGZuuaCLGrQE", // Universal Orlando Resort
  zooTampa: "ChIJBQ5SjLHGwogRL4X19g4J5tI", // ZooTampa at Lowry Park
  mickey: "ChIJgUulalN-3YgRGoTaWM2LawY", // Magic Kingdom Park
  spooktacular: "ChIJfyPWjCh-54gR1SvWozmef5k", // SeaWorld Orlando
  brick: "ChIJ38rlfogN3YgRGic46M9dbLw", // LEGOLAND Florida Resort
  peppa: "ChIJu5o2QZAN3YgRMruJ3jk1KG8", // PEPPA PIG Theme Park Florida
  spookquarium: "ChIJiZrtZSvxwogRE9eu4Xpy9Yc", // Clearwater Marine Aquarium
  screamageddon: "ChIJ7zRUJ9CowogRM70pcoqrdUM", // Scream-A-Geddon Horror Park
  sirHenry: "ChIJeZM_F1A23YgRFICuRhA_pIo", // Sir Henry's Haunted Trail
  petrified: "ChIJaRU86ORx54gRK3zyCcF94hw", // A Petrified Forest Scare Trail
  undead: "ChIJnf4V7fDEwogRSLy2fzGSEvE", // American Victory Ship & Museum
  channelside: "ChIJSV2_Mo3EwogRc8CZwwOroSs", // Benchmark International Arena (wf_events.place_id for the show)
  frightfest: "ChIJPWsUhY9Aw4gRoltOtGa3nPM", // Sarasota Fairgrounds
  seaLifePirates: "ChIJmy7U4VJ-54gRi1LoS6wwFj0", // SEA LIFE Orlando Aquarium
  waxHeist: "ChIJm-1TQ1N-54gRtKSCx6hQ8SU", // Madame Tussauds Orlando
});

const plain = (t) => String(t || "").replace(/[-–—]/g, " ").replace(/\s{2,}/g, " ").trim();
const VAULT_URL_RX = /^(?:https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/place-photos|https:\/\/www\.gowayfind\.com\/place-photos\/batch-\d{4}-\d{2}[a-z]?)\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/;
const CHRISTMAS_REF_RX = /christmas|holiday|santa|noel|yuletide/i;
// Not a picture of the venue itself: menus, logos, maps, selfies and the food court
// restaurants that share a resort's place id (Universal CityWalk eateries).
const UNRELATED_REF_RX = /\b(?:menu|logo|map|selfie|selfies|restaurant|fare|karaoke|citywalk)\b|fat tuesday|big fire|city walk|islands of adventure|\bfood\b|\bburger|\bpizza/i;

// Photos a person looked at on 2026-10-29 (downloaded and viewed) that do not show
// the named haunt or its venue, or repeat the card's own photo. They carry no
// restaurant or park name in their source_ref, so the text filter above cannot
// catch them; the exact vault file id is blocked per card instead. This only
// hides a display row: the stored photo and its state are never touched.
//   hhn 17665bfa...: Islands of Adventure (Hulk coaster tower), a different park.
//   hhn 30ea7656...: Universal CityWalk restaurant and shop storefronts.
//   spooktacular bcbd9968...: the same picture as the card's owned photo 1.
export const HAUNT_PHOTO_BLOCK = Object.freeze({
  hhn: Object.freeze(["17665bfac0bb5abe4505e5ff", "30ea7656d2b58f51f6fb855e"]),
  spooktacular: Object.freeze(["bcbd99685d06f113"]),
});

export function hauntPhotoBlocked(hauntId, src) {
  const ids = Object.hasOwn(HAUNT_PHOTO_BLOCK, hauntId) ? HAUNT_PHOTO_BLOCK[hauntId] : [];
  const file = String(src || "").split("?")[0].split("/").pop().replace(/\.[a-z]+$/i, "");
  return ids.includes(file);
}

/** Drop repeats of the same source picture stored under two URLs (wf_place_photo copy plus gallery copy). */
export function dedupeVaultEntries(entries) {
  const seen = new Set();
  const out = [];
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || typeof e !== "object") continue;
    const url = normalizePhotoUrl(e.url || e.vault_url || "");
    const ref = String(e.source_ref || e.original_url || e.image_url || "").trim().toLowerCase();
    // A tagged event copy must survive next to an untagged copy of the same
    // picture, or a shared place card would lose the photo that names its event.
    const tag = String(e.haunt_key || "");
    const urlId = url ? "u:" + tag + "\0" + url : "";
    const refId = ref ? "r:" + tag + "\0" + ref : "";
    const hashKey = photoHashKey(e);
    const hashId = hashKey ? tag + "\0" + hashKey : "";
    if ((urlId && seen.has(urlId)) || (refId && seen.has(refId)) || (hashId && seen.has(hashId))) continue;
    if (urlId) seen.add(urlId);
    if (refId) seen.add(refId);
    if (hashId) seen.add(hashId);
    out.push(e);
  }
  return out;
}

/** One strip entry from a stored Google photo: { src, alt, credit, width, height, source, author, authorUri, mapsUri }. */
export function googleStripPhoto(row, stored) {
  if (!stored || stored.source !== "google" || !/^\/api\/photo\/stored\/[A-Za-z0-9_-]+\?v=[a-f0-9]{64}$/.test(stored.src || "")) return null;
  const c = stored.credit || {};
  const authors = Array.isArray(c.authors) ? c.authors : [];
  const author = plain((authors[0] && (authors[0].name || authors[0].displayName)) || c.name || "");
  if (!author) return null;
  return {
    src: stored.src,
    width: stored.width,
    height: stored.height,
    alt: plain("Photo of " + (row.venueName || row.where || row.name) + " from Google Maps"),
    credit: "Photo by " + author + " on Google Maps",
    source: "google",
    author,
    authorUri: (authors[0] && authors[0].uri) || c.uri || null,
    mapsUri: c.mapsUri || null,
  };
}

/** One strip entry from a vaulted place-photos item (wf_place_photo or signals.photo_gallery). */
export function vaultStripPhoto(row, entry) {
  if (!entry || typeof entry !== "object") return null;
  // A Google Maps visitor photo saved as a file is never shown (lib/savedGooglePhoto.js).
  if (isSavedGoogleMapsPhoto(entry)) return null;
  const refText = String(entry.source_ref || entry.original_url || entry.image_url || "");
  if (CHRISTMAS_REF_RX.test(refText) || UNRELATED_REF_RX.test(refText.replace(/[_.-]+/g, " "))) return null;
  const src = String(entry.url || entry.vault_url || "").trim();
  if (!VAULT_URL_RX.test(src)) return null;
  const rawCredit = plain(entry.attribution_text || entry.credit || "");
  if (!rawCredit) return null;
  const credit = /^photo\b/i.test(rawCredit) ? rawCredit : "Photo by " + rawCredit;
  const creditHref = /^https:\/\//.test(String(entry.attribution_url || "")) ? entry.attribution_url : null;
  return {
    src,
    width: Number.isFinite(entry.width) && entry.width > 0 ? entry.width : 1280,
    height: Number.isFinite(entry.height) && entry.height > 0 ? entry.height : 853,
    alt: plain("Photo of " + (row.venueName || row.where || row.name)),
    credit,
    source: "vault",
    authorUri: creditHref,
    hauntKey: entry.haunt_key || null,
  };
}

function vaultConfig(deps = {}) {
  const env = deps.env || process.env;
  try {
    const raw = String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    if (!raw || !key) return null;
    const u = new URL(raw);
    if (u.protocol !== "https:") return null;
    return {
      origin: u.origin,
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      fetch: deps.fetchImpl || fetch,
    };
  } catch {
    return null;
  }
}

/** Read active vaulted photos for a place_id from wf_place_photo and wf_inventory.signals.photo_gallery. */
export async function readVaultedPlacePhotos(placeId, deps = {}) {
  if (!/^[A-Za-z0-9_-]{10,}$/.test(String(placeId || ""))) return [];
  const s = vaultConfig(deps);
  if (!s) return [];
  const out = [];
  try {
    const q1 = new URLSearchParams({
      place_id: `eq.${placeId}`,
      status: "eq.active",
      select: "storage_path,image_url,width,height,attribution_text,attribution_url,source_ref",
      limit: "10",
    });
    const q2 = new URLSearchParams({
      place_id: `eq.${placeId}`,
      select: "signals",
      limit: "1",
    });
    const [r1, r2] = await Promise.all([
      s.fetch(`${s.origin}/rest/v1/wf_place_photo?${q1}`, { headers: s.headers, cache: "no-store", signal: AbortSignal.timeout(4000) }).catch(() => null),
      s.fetch(`${s.origin}/rest/v1/wf_inventory?${q2}`, { headers: s.headers, cache: "no-store", signal: AbortSignal.timeout(4000) }).catch(() => null),
    ]);
    if (r1 && r1.ok) {
      const rows = await r1.json();
      for (const r of Array.isArray(rows) ? rows : []) {
        if (r && r.storage_path) {
          out.push({
            url: `${s.origin}/storage/v1/object/public/place-photos/${r.storage_path}`,
            width: r.width || 1280,
            height: r.height || 853,
            attribution_text: r.attribution_text,
            attribution_url: r.attribution_url,
            source_ref: r.source_ref || r.image_url || "",
          });
        }
      }
    }
    if (r2 && r2.ok) {
      const inv = await r2.json();
      const sig = (inv && inv[0] && inv[0].signals) || {};
      // haunt_photo_gallery holds event tagged photos for a place shared by several haunt cards.
      const gal = [
        ...(Array.isArray(sig.photo_gallery) ? sig.photo_gallery : []),
        ...(Array.isArray(sig.haunt_photo_gallery) ? sig.haunt_photo_gallery : []),
      ];
      for (const g of gal) {
        if (g && (g.url || g.storage_path)) {
          out.push({
            url: g.url || `${s.origin}/storage/v1/object/public/place-photos/${g.storage_path}`,
            width: g.width || 1280,
            height: g.height || 853,
            attribution_text: g.attribution_text,
            attribution_url: g.attribution_url,
            source_ref: g.source_ref || g.original_url || "",
            haunt_key: g.haunt_key || null,
          });
        }
      }
    }
  } catch {
    return [];
  }
  return out;
}

// Place ids that feed more than one haunt card (SeaWorld Orlando runs both Howl O Scream
// and Spooktacular). Those cards only show photos tagged with their own haunt_key so the
// two cards never repeat each other's photos.
const SHARED_PLACE_IDS = new Set(
  Object.values(HAUNT_GOOGLE_PLACE).filter((id, i, all) => all.indexOf(id) !== i),
);

/** Haunt ids whose card uses this Google place id. SeaWorld Orlando returns two. */
export function hauntIdsForPlace(placeId) {
  const id = String(placeId || "");
  return Object.entries(HAUNT_GOOGLE_PLACE).filter(([, place]) => place === id).map(([hauntId]) => hauntId);
}

/** Keep vaulted photos that belong to this haunt: untagged ones on a single haunt place, tagged ones matching the haunt id. */
export function photosForHaunt(hauntId, placeId, vaulted) {
  const list = (vaulted || []).filter(Boolean);
  if (SHARED_PLACE_IDS.has(placeId)) return list.filter((v) => v.hauntKey === hauntId);
  return list.filter((v) => !v.hauntKey || v.hauntKey === hauntId);
}

/** The owner/partner photo (photo 1) first, then Google and vaulted photos, at most MAX_HAUNT_PHOTOS, no repeats. */
export function mergeHauntPhotos(row, googlePhotos) {
  const out = [];
  if (row.photo && row.photo.src) {
    out.push({ src: row.photo.src, width: row.photo.width, height: row.photo.height, alt: row.photo.alt, credit: row.photo.credit || "", source: "owned" });
  }
  for (const g of googlePhotos || []) {
    if (g) out.push(g);
  }
  return dedupePhotos(out).slice(0, MAX_HAUNT_PHOTOS);
}

/** Server side: returns the model with `photos` filled (Google photos + vaulted 1280x853 photos read from the free store). */
export async function withHauntPhotos(model, deps = {}) {
  const read = deps.read || readStoredGooglePhoto;
  const readVault = deps.readVault || (deps.read ? async () => [] : readVaultedPlacePhotos);
  const haunts = await Promise.all(model.haunts.map(async (row) => {
    const id = Object.hasOwn(HAUNT_GOOGLE_PLACE, row.id) ? HAUNT_GOOGLE_PLACE[row.id] : null;
    let extra = [];
    if (id) {
      let google = [];
      let vaulted = [];
      if (!SHARED_PLACE_IDS.has(id)) {
        try { google = [googleStripPhoto(row, await read(id, deps.storeDeps))].filter(Boolean); } catch { google = []; }
      }
      try { vaulted = photosForHaunt(row.id, id, dedupeVaultEntries(await readVault(id, deps.storeDeps) || []).map((v) => vaultStripPhoto(row, v))); } catch { vaulted = []; }
      extra = [...google, ...vaulted].filter((p) => !hauntPhotoBlocked(row.id, p && p.src));
    }
    return { ...row, photos: mergeHauntPhotos(row, extra) };
  }));
  return { ...model, haunts };
}
