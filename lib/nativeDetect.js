// lib/nativeDetect.js — lightweight native-shell detection with zero Capacitor
// runtime import, so web routes (especially "/") do not pull @capacitor/core
// and lib/native.js into first-load JS solely to check isNative().

export const isNative = () => {
  try {
    if (typeof window !== "undefined" && window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform()) {
      return true;
    }
  } catch (e) {}
  // Remote-url Capacitor apps can render before the injected bridge finishes
  // reporting its platform. iOS adds this marker before the first request, so
  // native-only UI is stable on the first render instead of racing the bridge.
  try { return /(?:^|\s)WayfindNative\/\d/i.test(navigator.userAgent || ""); } catch (e) { return false; }
};
