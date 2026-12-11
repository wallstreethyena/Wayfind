// lib/isNativeQuick.js — Zero-dependency native-shell detector for root-layout
// client shims (NativeShellInit, NativeOfflineOverlay).
//
// Matches lib/native.js's isNative() and @capacitor/core's getPlatformId() /
// isNativePlatform() without pulling @capacitor/core or lib/native.js into the
// root layout chunk for ordinary web visitors.
export function isNative() {
  try {
    if (typeof window !== "undefined") {
      if (window.CapacitorCustomPlatform && window.CapacitorCustomPlatform.name && window.CapacitorCustomPlatform.name !== "web") return true;
      if (window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform()) return true;
      if (window.androidBridge || (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bridge)) return true;
    }
  } catch (e) {}
  try {
    return typeof navigator !== "undefined" && /(?:^|\s)WayfindNative\/\d/i.test(navigator.userAgent || "");
  } catch (e) {
    return false;
  }
}
