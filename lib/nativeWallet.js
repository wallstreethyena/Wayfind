"use client";
// lib/nativeWallet.js: a saved event also goes to Apple Wallet (owner,
// 2026-12-24). iPhone app only; every call is a no-op on the website and in an
// older app build that has no WayfindWallet plugin.
//
// iOS 26 and later: iOS asks ONE time if Wayfind may add saved plans, then each
// save goes in by itself. Older iOS: Apple's own Add sheet opens. Apple allows
// no silent add before that yes, so a "no" is final for saves. A tap on
// Add to Wallet (sheet: true) always opens Apple's sheet, so it works after a no.
import { isNative } from "./isNativeQuick.js";

const EVENT_PATH = /^\/(?:florida-events\/([a-z0-9][a-z0-9-]{0,160})|(events\/[a-z0-9-]{1,60}\/[^/?#]{3,240}))\/?$/;

/** The pass address for a saved event's Wayfind page, or null when it has none. */
export function walletPassPath(itemUrl) {
  try {
    const u = new URL(String(itemUrl || ""), "https://www.gowayfind.com");
    if (!/^(?:www\.)?gowayfind\.com$/.test(u.hostname)) return null;
    const m = EVENT_PATH.exec(u.pathname);
    if (!m) return null;
    return "/api/wallet/event?" + (m[1] ? "slug=" + m[1] : "page=" + encodeURIComponent("/" + m[2]));
  } catch { return null; }
}

async function plugin() {
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  return Capacitor.isPluginAvailable("WayfindWallet") ? registerPlugin("WayfindWallet") : null;
}

function base64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

/** "added" | "shown" | "present" | "declined" | "skipped" | "failed". Never throws, never blocks a save. */
export async function addSavedEventToWallet(itemUrl, { wallet = null, fetchImpl = fetch, sheet = false } = {}) {
  const path = walletPassPath(itemUrl);
  if (!path || (!wallet && !isNative())) return "skipped";
  try {
    const w = wallet || await plugin();
    if (!w) return "skipped";
    const res = await fetchImpl(path);
    if (!res.ok || !/vnd\.apple\.pkpass/.test(res.headers.get("content-type") || "")) return "skipped";
    const out = await w.add({ pass: base64(await res.arrayBuffer()), sheet });
    return (out && out.status) || "failed";
  } catch { return "failed"; }
}

/** True when this phone's app can add passes and the server can sign them. */
export async function walletReady() {
  if (!isNative()) return false;
  try { return !!(await plugin()) && (await fetch("/api/wallet/event")).status !== 501; } catch { return false; }
}
