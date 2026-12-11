// Place-specific menu actions must fail closed for collection/content IDs and
// disabled feature configuration. This is a public rollout flag, not a secret.
export function concreteSharePlaceId(value) {
  let id = typeof value === "string" ? value.trim() : "";
  const pref = /^places\/(ChIJ[A-Za-z0-9_-]{8,200})$/.exec(id);
  if (pref) id = pref[1];
  return id && id.length <= 256 && !/[\s/\\?#\u0000-\u001f]/.test(id) ? id : "";
}

// Group Vote subjects are inventory places or Viator tours. A tour is keyed
// "vx_<product code>" so the vote starts on the exact tour that was shared;
// the server re-reads it from wf_experiences, so nothing here is trusted.
// Every wf_experiences code is digits then letters/digits/underscores
// ("89837P9", "5467OHEP", "3088_1D_UO"); the server still re-reads it.
const VIATOR_CODE = /^\d{2,12}[A-Z0-9_]{0,40}$/;
export function experienceGroupId(code) {
  const c = typeof code === "string" ? code.trim() : "";
  return VIATOR_CODE.test(c) ? "vx_" + c : "";
}
export function isExperienceGroupId(id) {
  return typeof id === "string" && id.startsWith("vx_") && VIATOR_CODE.test(id.slice(3));
}
// The Group Vote subject for a non-place content card, or "" when it has none.
// Inventory place ids have a fixed shape (Google "ChIJ…"/"GhIJ…" or Wayfind's
// own "wfadd_…"), so a card whose own id IS a place can start the vote on it
// even when the card forgot to copy it into placeId (owner bug 2026-12-11:
// Group Vote asked him to search again for the place he had just tapped).
const INVENTORY_PLACE_ID = /^(?:ChIJ|GhIJ|wfadd_)[A-Za-z0-9_-]{4,200}$/;
export function isInventoryPlaceId(id) { return INVENTORY_PLACE_ID.test(String(id || "")); }
export function groupSubjectId(item) {
  if (!item) return "";
  const direct = concreteSharePlaceId(item.placeId || item.place_id || "");
  if (direct) return direct;
  const own = concreteSharePlaceId(String(item.id || ""));
  if (own && isInventoryPlaceId(own)) return own;
  if (item.type === "experience") return experienceGroupId(String(item.id || ""));
  return "";
}

const cleanGroupName = (name) => String(name || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+[—–-]\s+found on Wayfind$/i, "").replace(/\s+/g, " ").trim().slice(0, 60);

// searchName: the card's own name when the card IS one place or event but did
// not hand over an id. The picker then opens already searching that name and,
// when one result is clearly that place, starts the vote on it (owner bugs
// 2026-11-27 and 2026-12-11: "it never picked the original place that the
// button, the click came from"). Lists, guides and rails pass no searchName
// and keep the plain picker.
// ctx carries what the tapped card already knew, so nothing is asked twice:
//   when  YYYY-MM-DD of an event (becomes the vote's first day)
//   event the event's own title (shown as "From: <event>")
//   near  "lat,lng" of the card (finds the right same-named spot)
//   city  the card's city label
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
function groupContextParams(qs, ctx) {
  const c = ctx && typeof ctx === "object" ? ctx : {};
  const when = String(c.when || "").slice(0, 10);
  if (DAY_RE.test(when)) qs.set("when", when);
  const ev = cleanGroupName(c.event);
  if (ev.length >= 2) qs.set("ev", ev);
  const near = String(c.near || "").trim();
  const m = /^(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(near);
  if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) qs.set("near", (+m[1]).toFixed(4) + "," + (+m[2]).toFixed(4));
  const city = cleanGroupName(c.city).slice(0, 40);
  if (city.length >= 2 && !/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(city)) qs.set("city", city);
  return qs;
}
export function groupPlanHref(placeId, name, enabled = process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED === "1", searchName = "", ctx = null) {
  if (!enabled) return null;
  const id = concreteSharePlaceId(placeId);
  // No concrete subject (list, guide, rail, event): Group Vote still shows.
  // It opens the create flow in pick-first mode, where the organizer chooses
  // a real inventory place before anything is created — no anchor is faked.
  if (!id) {
    const q = cleanGroupName(searchName);
    const qs = new URLSearchParams({ pick: "1" });
    if (q.length >= 2) qs.set("q", q);
    groupContextParams(qs, ctx);
    return "/group-plans/new?" + qs.toString();
  }
  const qs = new URLSearchParams({ place: id });
  const cleanName = cleanGroupName(name);
  if (cleanName) qs.set("name", cleanName);
  groupContextParams(qs, ctx);
  return "/group-plans/new?" + qs.toString();
}

export function placeSharePreview(placeId, name, city) {
  const id = concreteSharePlaceId(placeId);
  if (!id) return null;
  const qs = new URLSearchParams({ kind: "place", id, t: String(name || "Wayfind place").slice(0, 60) });
  if (city) qs.set("loc", String(city).slice(0, 80));
  // No src/photoRef/claims: heroSource resolves identity-keyed licensed photos
  // and heroCard provides the existing typographic fallback when none exists.
  return "/api/og/hero?" + qs.toString();
}

// Synchronous context prevents nested intent menus when the shell's existing
// callback API is reused from an intent-choice button. No DOM sniffing or await.
let choiceDepth = 0;
export function inShareChoice() { return choiceDepth > 0; }
export function runShareChoice(fn) {
  choiceDepth++;
  try { return fn?.(); } finally { choiceDepth--; }
}

// @capacitor/share 8 iOS rejects cancellation with this exact message;
// Web Share uses AbortError. Both represent a user declining to share.
export function isShareCancellation(error) {
  return error?.name === "AbortError" || error?.message === "Share canceled";
}

// The Group Vote facts an event card already holds: its venue's place id, day,
// venue name, spot and city. Spread into a card's actionItem so sharing it as a
// Group Vote starts on that venue and day, never on a blank picker
// (owner bug 2026-12-11). Unknown facts stay empty, never guessed.
export function eventActionFields(ev) {
  const e = ev && typeof ev === "object" ? ev : {};
  const day = [e.date, e.start_date, e.startDate, e.start].map((v) => (typeof v === "string" ? v.slice(0, 10) : "")).find((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)) || "";
  const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const lat = num(e.lat ?? e.latitude), lng = num(e.lng ?? e.lon ?? e.longitude);
  const venue = [e.venue, e.venue_name, e.venueName, e.location_name].find((v) => typeof v === "string" && v.trim()) || "";
  return {
    placeId: concreteSharePlaceId(e.place_id || e.placeId || "") || "",
    date: day,
    venue: venue.trim().slice(0, 80),
    city: typeof e.city === "string" ? e.city.slice(0, 60) : "",
    lat: lat !== null && lng !== null ? lat : null,
    lng: lat !== null && lng !== null ? lng : null,
  };
}
