"use client";

import { useMemo, useSyncExternalStore } from "react";
import { openShareFlow } from "./shareFlow.js";
import { groupSubjectId } from "./shareContext.js";
import { track } from "./track";
import { activationContext } from "./browserAnalytics.js";

// Non-place cards (events, tours and bookable experiences) must never write
// into the place-like signal store: those signals influence place ranking.
// This parallel store gives every content card working actions without
// pretending a Ticketmaster event or Viator product is a Google place.
const KEY = "wf_content_card_actions_v1";
const EMPTY = Object.freeze({});
const SERVER = Object.freeze({ hydrated: false, saved: EMPTY, liked: EMPTY, disliked: EMPTY });
let snap = SERVER;
let started = false;
const listeners = new Set();

function emit() { for (const listener of listeners) { try { listener(); } catch {} } }
function read() {
  let value = {};
  try { value = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch {}
  snap = { hydrated: true, saved: value.saved || {}, liked: value.liked || {}, disliked: value.disliked || {} };
}
function write(next) {
  snap = { hydrated: true, saved: next.saved || {}, liked: next.liked || {}, disliked: next.disliked || {} };
  let persisted = false;
  try {
    const value = JSON.stringify({ saved: snap.saved, liked: snap.liked, disliked: snap.disliked });
    localStorage.setItem(KEY, value);
    persisted = localStorage.getItem(KEY) === value;
  } catch {}
  emit();
  return persisted;
}
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  read();
  try { window.addEventListener("storage", () => { read(); emit(); }); } catch {}
  try { window.addEventListener("focus", () => { read(); emit(); }); } catch {}
  emit();
}
function subscribe(listener) { start(); listeners.add(listener); return () => listeners.delete(listener); }
function noSubscribe() { return () => {}; }
function snapshot() { return snap; }
function serverSnapshot() { return SERVER; }

function contentKey(item) {
  if (!item || !item.id) return "";
  return `${item.type || "experience"}:${String(item.id)}`;
}

function resolvedUrl(item) {
  const raw = String((item && item.url) || "").trim();
  if (typeof window === "undefined") return raw;
  try { return raw ? new URL(raw, window.location.origin).toString() : window.location.href; } catch { return window.location.href; }
}

const pendingSaves = new Map();
function syncSavedItem(item, enabled, localPersisted = false) {
  item = { ...item, url: resolvedUrl(item) };
  const key = contentKey(item);
  // Serialize the existing backend writes for one item. Rapid save/unsave taps
  // must finish in activation order, not whichever network request wins.
  const run = async () => {
    const base = { event_phase: "result", save_state: enabled ? "saved" : "unsaved", local_persisted: localPersisted, server_persisted: null };
    const result = (persisted, persistence_scope, failure_reason = null) => ({
      ...base, persisted, persistence_scope,
      persistence_status: persisted ? "confirmed" : "failed", failure_reason,
    });
    try {
      const [{ supabase }, saved] = await Promise.all([import("./supabase"), import("./savedItems")]);
      if (!supabase) return result(false, "none", "client_unavailable");
      // Saves cross the network, so verify the user with Auth instead of trusting
      // the browser's session cache. RLS still owns the row-level authorization.
      const verified = await supabase.auth.getUser();
      if (verified?.error && verified.error.name !== "AuthSessionMissingError") return result(false, "none", "auth_unverified");
      const userId = verified && verified.data && verified.data.user && verified.data.user.id;
      if (!userId) return result(localPersisted, "local", localPersisted ? null : "local_write_failed");
      const type = ["event", "deal", "experience", "guide"].includes(item.type) ? item.type : "experience";
      const confirmed = enabled ? await saved.saveItem(userId, {
        item_type: type,
        item_id: String(item.id),
        item_title: item.title || item.name || "",
        item_image: item.image || item.photo || null,
        item_url: resolvedUrl(item) || null,
        provider: item.provider || null,
      }) : await saved.removeSavedItem(userId, type, String(item.id));
      // savedItems returns false on RLS/network/database failures. An awaited
      // promise alone is NOT an acknowledgment; only literal true confirms it.
      base.server_persisted = confirmed === true;
      return result(confirmed === true, "server", confirmed === true ? null : "server_write_failed");
    } catch { return result(false, "none", "persistence_exception"); }
  };
  const previous = pendingSaves.get(key) || Promise.resolve();
  const pending = previous.then(run, run);
  pendingSaves.set(key, pending);
  void pending.finally(() => { if (pendingSaves.get(key) === pending) pendingSaves.delete(key); });
  return pending;
}

// Keep existing hearts removable under their original saved_items keys, including
// the wfc: prefix used by the event detail page. New hearts use the current id.
function savedItemFor(item, saved) {
  const id = item?.legacySaveId;
  return id && saved[contentKey({ ...item, id })] ? { ...item, id } : item;
}

export function useContentCardActions(item) {
  const key = contentKey(item);
  const state = useSyncExternalStore(key ? subscribe : noSubscribe, key ? snapshot : serverSnapshot, serverSnapshot);
  const mutate = (kind) => {
    if (!key) return;
    start();
    // Read the current shared snapshot at click time. Two fast taps can land
    // before React repaints; using the render-time `state` would apply the
    // second tap to stale data and let Like + Dislike remain on together.
    const actionItem = kind === "saved" ? savedItemFor(item, snap.saved) : item;
    const actionKey = contentKey(actionItem);
    const on = snap[kind] && snap[kind][actionKey] === true;
    const next = { saved: { ...snap.saved }, liked: { ...snap.liked }, disliked: { ...snap.disliked } };
    if (on) delete next[kind][actionKey];
    else next[kind][actionKey] = true;
    if (!on && kind === "liked") delete next.disliked[key];
    if (!on && kind === "disliked") delete next.liked[key];
    const localPersisted = write(next);
    const content = { content_id: String(actionItem.id), content_type: actionItem.type || "experience" };
    if (kind !== "saved") {
      try { track(`content_${kind}`, content); } catch {}
      return;
    }
    // Snapshot source context NOW; an async result may arrive after navigation.
    window.__WF_START_GUIDE_VISIT?.();
    const context = activationContext(window);
    const request = { ...context, ...content, event_phase: "request", save_state: on ? "unsaved" : "saved", persisted: false,
      persistence_status: "pending", persistence_scope: "pending", local_persisted: localPersisted, server_persisted: null };
    // A later opt-in cannot authorize an action that was declined at the tap.
    const canTrack = window.__WF_GUIDE_ACTION_ALLOWED?.(context.page_path) !== false;
    if (canTrack) { try { track("content_save", request); } catch {} }
    return syncSavedItem(actionItem, !on, localPersisted).then((outcome) => {
      if (canTrack) { try { track("content_save_result", { ...context, ...content, ...outcome }); } catch {} }
      return outcome;
    });
  };
  return {
    hydrated: state.hydrated,
    saved: !!(key && state.saved[contentKey(savedItemFor(item, state.saved))]),
    liked: !!(key && state.liked[key]),
    disliked: !!(key && state.disliked[key]),
    toggleSave: () => mutate("saved"),
    toggleLike: () => mutate("liked"),
    toggleDislike: () => mutate("disliked"),
    share: () => {
      if (!item) return;
      const title = item.title || item.name || "Wayfind pick";
      // A shared tour starts Group Vote on that exact tour, not the place picker.
      // Every content card is ONE subject, so Group Vote opens on it: its place
      // or tour id when it has one, else its own name (and an event's venue,
      // day and spot), never a blank "Where should your group go?" picker
      // (owner bug 2026-12-11).
      const day = typeof item.date === "string" ? item.date.slice(0, 10) : (typeof item.when === "string" ? item.when.slice(0, 10) : "");
      const geo = Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)) && item.lat != null && item.lng != null ? `${item.lat},${item.lng}` : "";
      const how = openShareFlow({ title, text: `Check out ${title} on Wayfind`, url: resolvedUrl(item), groupId: groupSubjectId(item), groupSearch: true,
        ...(item.type === "event" && day ? { eventDate: day } : null),
        ...(typeof item.venue === "string" && item.venue ? { venue: item.venue } : null),
        ...(geo ? { geo } : null),
        ...(typeof item.city === "string" && item.city ? { city: item.city } : null) });
      try { track("content_share", { content_id: String(item.id), content_type: item.type || "experience", path: how }); } catch {}
    },
  };
}

// The ids the visitor saved for one content type (the Christmas plan reads
// type "event"): { hydrated, ids }. Same store as the Save buttons.
export function useSavedContentIds(type = "event") {
  const state = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const ids = useMemo(() => Object.keys(state.saved || {}).filter((k) => state.saved[k] === true && k.startsWith(type + ":")).map((k) => k.slice(type.length + 1)), [state, type]);
  return { hydrated: state.hydrated, ids };
}

// Remove one saved item (the plan panel's Remove button); same write path as the heart.
export function removeSavedContent(type, id) {
  const key = contentKey({ type, id });
  if (!key) return;
  start();
  if (!(snap.saved && snap.saved[key])) return;
  const next = { saved: { ...snap.saved }, liked: { ...snap.liked }, disliked: { ...snap.disliked } };
  delete next.saved[key];
  const localPersisted = write(next);
  void syncSavedItem({ type, id }, false, localPersisted);
}
