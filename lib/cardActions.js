"use client";
// lib/cardActions.js — THE CARD'S OWN HANDS.
//
// THE BUG THIS EXISTS FOR (owner, 2026-08-20, said three times and once in
// capitals): "no matter where i go now everything i click the like button the
// same issue happens ... it needs to be fixed globally i am very annoyed."
//
// IconicPlaceCard renders each action two ways:
//     {onLike ? <button onClick={...}/> : <a href="/p/<id>?action=like"/>}
// The anchor is honest progressive enhancement — with no JS it is the only way
// a like can happen at all — but in a HYDRATED page it is a navigation wearing
// a button's clothes. v8.28 fixed the ONE surface that had forgotten to wire a
// handler (DaypartRail). That is a fix shaped like a list, and the list is what
// keeps going stale: the next surface to render a card forgets again, ships,
// and the reader taps Like and gets thrown onto a page.
//
// So the card stops depending on its caller. This module is the fallback pair
// of hands every card carries: one process-wide store, backed by the SAME four
// localStorage maps and the SAME Supabase tables app/home.js's toggleLike owns
// (via lib/likeSignal.js, which already had all of this — it just had no way to
// reach a card whose caller wired nothing). A wired caller still wins and
// nothing about the home shell changes; an unwired one now registers a real
// like in place instead of navigating.
//
// ONE store, not one per card. A homepage can hold 120 cards; a hook that
// subscribed each of them to Supabase auth would open 120 subscriptions to
// answer one question. Here the reads, the auth listener and the writes happen
// once at module scope, and cards read a shared immutable snapshot through
// useSyncExternalStore.
//
// SUPABASE IS LAZY ON PURPOSE. This module is imported by IconicPlaceCard,
// which prerendered guide pages render — a static import of @supabase/supabase-js
// would put the auth client in those pages' first-load JS to serve a button most
// readers never press. It is import()ed on the first subscribe instead, so the
// localStorage half of a like is instant and the account half arrives when the
// client does. A signed-out reader's like still counts locally, exactly as it
// does everywhere else in this product.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import {
  readLocalLikeState,
  readLocalSavedState,
  persistLike,
  persistDislike,
  persistSave,
  recordLikeEvent,
  recordTasteSignal,
  announceStoreChange,
  syncReactionsWithServer,
} from "./likeSignal";
import { reconcileIdsSafe } from "./syncReconcile";
import { track } from "./track";
import { PENDING_ACTIONS_KEY, LIVE_ATTR, WAS_ATTR } from "./cardActionAttrs";
import { openShareFlow } from "./shareFlow.js";

const EMPTY = Object.freeze({});
// getServerSnapshot AND the first client render both return this, so the server
// HTML (an <a>) and the hydrating client agree. The swap to a <button> happens
// on the render right after hydration, which is a legal update, not a mismatch.
const SERVER_SNAPSHOT = Object.freeze({ hydrated: false, liked: EMPTY, disliked: EMPTY, saved: EMPTY });

let snap = SERVER_SNAPSHOT;
let likedItems = EMPTY;      // the fuller {place, ts} maps home.js's Liked list reads
let dislikedItems = EMPTY;   // — round-tripped so a toggle here never erases them
let lists = null;            // the Favorites list object persistSave rewrites
let sb = null;
let user = null;
let started = false;
const listeners = new Set();

function emit() { for (const l of listeners) { try { l(); } catch (e) {} } }

function readStores() {
  let l;
  let s;
  try { l = readLocalLikeState(); } catch (e) { l = { liked: {}, disliked: {}, likedItems: {}, dislikedItems: {} }; }
  try { s = readLocalSavedState(); } catch (e) { s = { saved: {}, lists: null }; }
  likedItems = l.likedItems || EMPTY;
  dislikedItems = l.dislikedItems || EMPTY;
  lists = s.lists || null;
  snap = { hydrated: true, liked: l.liked || EMPTY, disliked: l.disliked || EMPTY, saved: s.saved || EMPTY };
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  readStores();
  // Another surface on the same page (the home shell's own toggleLike, a second
  // tab) writes the same keys. Re-read when the tab is told something changed,
  // so two sources of truth cannot drift into disagreeing about one heart.
  const resync = () => { readStores(); emit(); };
  try { window.addEventListener("storage", resync); } catch (e) {}
  try { window.addEventListener("focus", resync); } catch (e) {}
  import("./supabase")
    .then((m) => {
      sb = (m && m.supabase) || null;
      if (!sb) return;
      try {
        sb.auth.getSession().then(({ data }) => {
          if (data && data.session && data.session.user) { user = data.session.user; syncServerLikes(); }
        }, () => {});
      } catch (e) {}
      try { sb.auth.onAuthStateChange((_e, session) => { const next = session && session.user ? session.user : null; const changed = !!next && (!user || user.id !== next.id); user = next; if (changed) syncServerLikes(); }); } catch (e) {}
    })
    .catch(() => {});
  emit();
}

// GLOBAL LIKE RULE — the read half (docs/proposals/global-like-rule.md).
// Once the signed-in user is known, pull their database likes/dislikes into
// this store (same reconcile the home shell runs) so every standalone card
// starts from the account truth, not just this browser's localStorage.
// Runs once per user id; a failure leaves the local state untouched and the
// next sign-in retries.
let syncedUserId = null;
let syncInFlight = false;
function syncServerLikes() {
  if (!sb || !user || syncInFlight || syncedUserId === user.id) return;
  syncInFlight = true;
  const forUser = user;
  syncReactionsWithServer({ supabase: sb, user: forUser, reconcileIdsSafe })
    .then((merged) => {
      syncInFlight = false;
      if (!merged || !user || user.id !== forUser.id) return;
      syncedUserId = forUser.id;
      // Freshen first so a toggle made during the sync is not overwritten.
      const during = readLocalLikeState();
      likedItems = during.likedItems || EMPTY;
      dislikedItems = during.dislikedItems || EMPTY;
      snap = { hydrated: true, liked: during.liked || EMPTY, disliked: during.disliked || EMPTY, saved: snap.saved };
      emit();
    }, () => { syncInFlight = false; });
}

// Friendly failure message (GLOBAL LIKE RULE 2c): one shared toast for every
// surface on this store — never a silent failed save. Plain DOM on purpose:
// standalone pages have no shell toast in scope.
let feedbackTimer = null;
export function showLikeFeedback(message) {
  try {
    if (typeof document === "undefined") return;
    let el = document.getElementById("wf-like-feedback");
    if (!el) {
      el = document.createElement("div");
      el.id = "wf-like-feedback";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.style.cssText = "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9999;background:#16181d;color:#fff;border:1px solid rgba(249,115,22,.55);border-radius:999px;padding:10px 18px;font:600 14px/1.3 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);max-width:88vw;text-align:center";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.style.display = "block";
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { try { el.style.display = "none"; } catch (e) {} }, 3600);
  } catch (e) {}
}

const LIKE_SAVE_FAILED = "Couldn't save that — check your connection and try again.";

// Roll a failed signed-in write back to exactly how the button was
// (GLOBAL LIKE RULE 2c), and say so. Signed-out writes are local-only and
// cannot fail this way; they settle with no write promise.
function guardWrite(write, prior, place, kind) {
  if (!write || typeof write.then !== "function") return;
  Promise.resolve(write).then((res) => {
    if (!res || !res.error) return;
    likedItems = prior.likedItems; dislikedItems = prior.dislikedItems;
    // Restore all four maps to exactly what they were before the tap.
    try {
      const ls = prior.localState;
      if (ls) {
        const w = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v || {})); } catch (e) {} };
        w("wf_liked", ls.liked); w("wf_disliked", ls.disliked); w("wf_liked_items", ls.likedItems); w("wf_disliked_items", ls.dislikedItems);
      }
    } catch (e) {}
    snap = { hydrated: true, liked: prior.liked, disliked: prior.disliked, saved: snap.saved };
    emit();
    announceStoreChange({ kind, id: place.id, on: kind === "like" ? !!prior.liked[place.id] : !!prior.disliked[place.id], place, item: null });
    showLikeFeedback(LIKE_SAVE_FAILED);
  }, () => {});
}

function getSnapshot() { return snap; }
function getServerSnapshot() { return SERVER_SNAPSHOT; }
function subscribe(cb) { start(); listeners.add(cb); return () => { listeners.delete(cb); }; }
function noSubscribe() { return () => {}; }

/**
 * Read the shared like/dislike/save state. `enabled` is false for a card whose
 * caller wired every handler — it then costs one useSyncExternalStore call with
 * a frozen snapshot and no subscription, so the home shell's 120 wired cards do
 * not re-render because a card on some other surface was liked.
 */
export function useCardActions(enabled) {
  return useSyncExternalStore(
    enabled ? subscribe : noSubscribe,
    enabled ? getSnapshot : getServerSnapshot,
    getServerSnapshot,
  );
}

// EVERY WRITE RE-READS FIRST (2026-09-29). This used to be
// `if (!snap.hydrated) readStores()` — i.e. read ONCE, at first subscribe, and
// again only on focus/storage. `storage` never fires in the tab that wrote, so
// every save/like the home shell made after this store mounted was invisible
// here, and persistSave/persistLike then rewrote the whole key from that stale
// snapshot: the other surface's saves were erased, and the next signed-in load's
// sync reconcile deleted them from Supabase as well. A toggle is a
// read-modify-write of a shared key; the read has to be now, not at mount.
function freshen() {
  start();
  readStores();
}

// The owner's like moves the Wayfind Score of the place everywhere it ranks
// (lib/curatorPicks.js). Reconcile the curator verdict once the likes write
// settles — lazily imported so cards that are never liked never load it.
function curatorAfterWrite(placeId, on, write, prior) {
  if (!write) return;
  const getHeaders = async () => {
    try { const { data } = await sb.auth.getSession(); const t = data && data.session && data.session.access_token; return t ? { Authorization: "Bearer " + t } : undefined; } catch (e) { return undefined; }
  };
  import("./curatorPicksWrite").then((m) => m.trackCuratorWrite(placeId, on, write, getHeaders, prior), () => {});
}

export function toggleLike(place, opts) {
  if (!place || !place.id) return;
  freshen();
  const wasLiked = !!snap.liked[place.id];
  const prior = { liked: snap.liked, disliked: snap.disliked, likedItems, dislikedItems, localState: readLocalLikeState() };
  const next = persistLike({ supabase: sb, user, place, wasLiked, liked: snap.liked, disliked: snap.disliked, likedItems, dislikedItems });
  likedItems = next.likedItems; dislikedItems = next.dislikedItems;
  snap = { hydrated: true, liked: next.liked, disliked: next.disliked, saved: snap.saved };
  emit();
  announceStoreChange({ kind: "like", id: place.id, on: !wasLiked, place, item: next.likedItems[place.id] || null });
  curatorAfterWrite(place.id, !wasLiked, next.write, wasLiked);
  guardWrite(next.write, prior, place, "like");
  // Same PostHog event name for on AND off (existing "like"), with `on`
  // saying which way it went — never a second invented event.
  const surface = (opts && opts.surface) || "place_card";
  const position = (opts && opts.position != null) ? opts.position : null;
  try { track("like", { place_id: place.id, surface, on: !wasLiked, position }); } catch (e) {}
  if (!wasLiked) {
    try { recordLikeEvent("like", place, { supabase: sb, user }); } catch (e) {}
    try { recordTasteSignal("like", place, { supabase: sb, user }); } catch (e) {}
  }
}

export function toggleDislike(place, opts) {
  if (!place || !place.id) return;
  freshen();
  const wasDisliked = !!snap.disliked[place.id];
  const wasLikedBefore = !!snap.liked[place.id];
  const prior = { liked: snap.liked, disliked: snap.disliked, likedItems, dislikedItems, localState: readLocalLikeState() };
  const next = persistDislike({ supabase: sb, user, place, wasDisliked, liked: snap.liked, disliked: snap.disliked, likedItems, dislikedItems });
  likedItems = next.likedItems; dislikedItems = next.dislikedItems;
  snap = { hydrated: true, liked: next.liked, disliked: next.disliked, saved: snap.saved };
  emit();
  announceStoreChange({ kind: "dislike", id: place.id, on: !wasDisliked, place, item: next.dislikedItems[place.id] || null });
  curatorAfterWrite(place.id, false, next.write, wasLikedBefore);
  guardWrite(next.write, prior, place, "dislike");
  const surface = (opts && opts.surface) || "place_card";
  const position = (opts && opts.position != null) ? opts.position : null;
  try { track("dislike", { place_id: place.id, surface, on: !wasDisliked, position }); } catch (e) {}
  if (!wasDisliked) {
    try { recordLikeEvent("dislike", place, { supabase: sb, user }); } catch (e) {}
    try { recordTasteSignal("dislike", place, { supabase: sb, user }); } catch (e) {}
  }
}

/**
 * v8.30.1 — THE SHARE FALLBACK, and why it did not exist until now.
 *
 * v8.29 made like / dislike / save self-sufficient: IconicPlaceCard resolves
 * `doLike = onLike || fallbackLike`, so a caller who forgets to wire one still
 * gets a working control. SHARE WAS LEFT OUT OF THAT PASS, for a structural
 * reason rather than an oversight — the share implementation (`shareLink`,
 * `placeShareUrl`) is a closure inside app/home.js's 10,000-line component and
 * nothing outside it can be imported. So the card's share button read the raw
 * prop and silently did nothing when it was absent:
 *
 *     onClick={() => { if (onShare) onShare(place); }}
 *
 * MEASURED, live, 2026-08-22 (owner's screenshot): app/home.js passes
 * `onShareRail` to <DaypartRail> and never passed `onShare`, so every place
 * card in every rail drop had a live-looking Share button over a no-op. On iOS
 * the second, harder tap then landed on the text-selection path and the reader
 * got Copy / Look Up over the word "Share" instead of a share sheet.
 *
 * The floor reuses lib/shareFlow.js and its shared text-first transport. Wired
 * onShare handlers still win, preserving shell analytics and rating hooks.
 */
export function shareCard(place, opts) {
  if (!place || !place.id) return "failed";
  let url = "";
  try {
    const origin = (typeof window !== "undefined" && window.location && window.location.origin) || "";
    if (!origin) return "failed";
    url = origin + "/p/" + encodeURIComponent(place.id);
  } catch (e) { return "failed"; }
  const name = place.name || "Wayfind";
  const how = openShareFlow(
    { url, placeId: place.id, title: name, groupSearch: true, text: "Check out " + name + " on Wayfind" },
    (opts && opts.onCopied) || null,
  );
  const surface = (opts && opts.surface) || "place_card";
  try { track("share", { place_id: place.id, surface, path: how, via: "fallback" }); } catch (e) {}
  return how;
}

export function toggleSave(place, opts) {
  if (!place || !place.id) return;
  freshen();
  const wasSaved = !!snap.saved[place.id];
  const next = persistSave({ supabase: sb, user, place, wasSaved, lists });
  lists = next.lists;
  snap = { hydrated: true, liked: snap.liked, disliked: snap.disliked, saved: next.saved };
  emit();
  announceStoreChange({ kind: "save", id: place.id, on: !wasSaved, place });
  if (!wasSaved) {
    const surface = (opts && opts.surface) || "place_card";
    try { track("save", { place_id: place.id, surface }); } catch (e) {}
    try { recordLikeEvent("save", place, { supabase: sb, user }); } catch (e) {}
    try { recordTasteSignal("save", place, { supabase: sb, user }); } catch (e) {}
  }
}

// ── THE PRE-HYDRATION TAP ────────────────────────────────────────────────────
//
// THE BUG (measured 2026-08-21, production, Playwright + CDP throttling to a
// normal 1.5 Mbps phone):
//
//     /guides/things-to-do-sarasota   Like button PAINTED at 1,186 ms
//                                     React handler ATTACHED at 7,572 ms
//
// For 6.4 seconds the guide's Like, Not-for-me and Save controls are real,
// visible, tappable HTML with nothing behind them. A reader who taps in that
// window gets silence: no fill, no toast, no like. That is the owner's report
// — "i click the like button and nothing happens" — surviving v8.29, because
// v8.29 fixed WHAT the control does once it is alive, not the fact that it is
// on screen before it is alive. Guide pages are prerendered, so their cards
// ship in the HTML; the homepage renders its rail client-side, which is the
// only reason it never showed this.
//
// The fix is not "hide the button" (a card that cannot be liked for six
// seconds is a card that cannot be liked) and not "wait for JS" (that is the
// six seconds). It is to catch the tap before it is lost:
//
//   1. An inline script in app/layout.js — parsed with the document, so it is
//      listening long before any bundle arrives — takes clicks in the CAPTURE
//      phase, so nothing downstream (an <a>, a card's open-the-place handler)
//      can act on them.
//   2. It paints the pressed state immediately, because the reader must see
//      their tap land, and pushes the intent onto window.__wfPendingActions.
//      Tapping again removes the entry and un-paints, so the queue and the
//      pixels always agree.
//   3. useActionBridge below replays the queue into the REAL handler the
//      moment that card's handler exists — the caller's when it wired one,
//      this module's store otherwise. Same code path as a live tap: same
//      localStorage maps, same Supabase rows, same taste signal.
//
// A layout effect, not an effect: it runs synchronously in the same commit
// that attached React's onClick, so there is no gap in which the bridge has
// stood down but React is not yet listening.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export { PENDING_ACTIONS_KEY, LIVE_ATTR, WAS_ATTR, ACTION_ATTR, PLACE_ATTR } from "./cardActionAttrs";

export function drainPendingActions(placeId, run) {
  if (!placeId || typeof run !== "function") return 0;
  let q = null;
  try { q = typeof window !== "undefined" ? window[PENDING_ACTIONS_KEY] : null; } catch (e) { q = null; }
  if (!q || !q.length || typeof q.splice !== "function") return 0;
  const mine = [];
  for (let i = q.length - 1; i >= 0; i--) {
    const item = q[i];
    if (!item || item.id !== placeId) continue;
    q.splice(i, 1);
    mine.unshift(item);
  }
  for (const item of mine) {
    try { run(item.action); } catch (e) {}
  }
  return mine.length;
}

export function useActionBridge(placeId, run, ready) {
  const rootRef = useRef(null);
  const runRef = useRef(run);
  runRef.current = run;
  useIsoLayoutEffect(() => {
    const el = rootRef.current;
    // Stand down ONLY once there is something to stand down for. A card whose
    // handlers are still null (the fallback store's first, SSR-matching render)
    // must keep letting the bridge queue, or the tap is lost in that render.
    if (!ready) return undefined;
    if (el && el.setAttribute) el.setAttribute(LIVE_ATTR, "1");
    // Hand the DOM back to React before replaying. The bridge painted straight
    // onto the node; React's diff compares against its own last rendered value,
    // so anything it "already believes" would never be rewritten and the
    // optimistic pixels would outlive the truth.
    if (el && el.querySelectorAll) {
      const painted = el.querySelectorAll("[" + WAS_ATTR + "]");
      for (let i = 0; i < painted.length; i++) {
        const node = painted[i];
        const was = node.getAttribute(WAS_ATTR) === "true";
        node.removeAttribute(WAS_ATTR);
        node.setAttribute("aria-pressed", was ? "true" : "false");
        if (node.classList) node.classList[was ? "add" : "remove"]("is-active");
      }
    }
    drainPendingActions(placeId, (action) => runRef.current(action));
    return undefined;
  }, [placeId, ready]);
  return rootRef;
}

// The replayed tap never came from a React event, so hand the caller's handler
// something with the shape it will call methods on. Every handler in this
// product starts with e.stopPropagation()/e.preventDefault().
export function replayEvent() {
  return {
    replayed: true,
    stopPropagation() {},
    preventDefault() {},
    nativeEvent: null,
    currentTarget: null,
    target: null,
  };
}
