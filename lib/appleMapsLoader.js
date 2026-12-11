// lib/appleMapsLoader.js — Standalone Apple MapKit JS 6 script loader, split
// out of lib/appleMapsRuntime.js so lightweight map surfaces (CreatorAppleMap)
// can inject MapKit synchronously on viewport entry without pulling
// lib/appleParking.js, lib/appleEventRouting.js, or createAppleMapController
// into their initial route bundle. Re-exported from lib/appleMapsRuntime.js.
import { appleMapsTokenUsable } from "./appleMapsToken.js";
import { MAPKIT_ORIGIN_FILE } from "./mapkitScript.js";

const MAPKIT_SRC = "https://cdn.apple-mapkit.com/mk/6/mapkit.core.js";
const MAPKIT_LIBRARIES = ["services", "full-map"];
const MAPKIT_CALLBACK = "wayfindMapKitReady";
let mapkitPromise = null;
let mapkitUnparseable = false;
export const MAPKIT_UNSUPPORTED_MESSAGE = "Apple Maps cannot run in this browser";

export function loadAppleMapKit(token) {
  if (typeof window === "undefined") return Promise.reject(new Error("Apple Maps is browser-only"));
  if (!appleMapsTokenUsable(token)) return Promise.reject(new Error("NEXT_PUBLIC_APPLE_MAPS_TOKEN is not configured or has expired"));
  if (window.mapkit && typeof window.mapkit.Map === "function") return Promise.resolve(window.mapkit);
  if (mapkitUnparseable) return Promise.reject(new Error(MAPKIT_UNSUPPORTED_MESSAGE));
  if (mapkitPromise) return mapkitPromise;

  mapkitPromise = new Promise((resolve, reject) => {
    let script = document.querySelector("script[data-wayfind-mapkit]");
    let timeout;
    const cleanUp = () => {
      clearTimeout(timeout);
      if (typeof window !== "undefined") {
        window.removeEventListener("error", onWindowError);
        if (window[MAPKIT_CALLBACK] === onReady) delete window[MAPKIT_CALLBACK];
      }
      if (script) script.removeEventListener("error", onError);
    };
    const fail = (error) => {
      cleanUp();
      if (script && script.parentNode) script.parentNode.removeChild(script);
      mapkitPromise = null;
      reject(error instanceof Error ? error : new Error("Apple Maps failed to load"));
    };
    const onError = () => fail(new Error("Apple Maps SDK failed to load"));
    function onWindowError(event) {
      const file = event && typeof event.filename === "string" ? event.filename : "";
      if (!MAPKIT_ORIGIN_FILE.test(file)) return;
      const err = event.error;
      const parse = (err && err.name === "SyntaxError") || /\bSyntaxError\b/.test(String((event && event.message) || ""));
      if (!parse) return;
      mapkitUnparseable = true;
      fail(new Error(MAPKIT_UNSUPPORTED_MESSAGE));
    }
    const onReady = () => {
      try {
        if (!window.mapkit || typeof window.mapkit.Map !== "function") throw new Error("Apple Maps SDK did not load its required libraries");
        cleanUp();
        resolve(window.mapkit);
      } catch (error) { fail(error); }
    };

    window[MAPKIT_CALLBACK] = onReady;
    window.addEventListener("error", onWindowError);
    if (script) {
      script.addEventListener("error", onError, { once: true });
    } else {
      script = document.createElement("script");
      script.src = MAPKIT_SRC;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.dataset.wayfindMapkit = "1";
      script.dataset.callback = MAPKIT_CALLBACK;
      script.dataset.libraries = MAPKIT_LIBRARIES.join(",");
      script.dataset.token = token;
      script.addEventListener("error", onError, { once: true });
      document.head.appendChild(script);
    }
    timeout = setTimeout(() => fail(new Error("Apple Maps SDK did not finish loading")), 15000);
  });
  return mapkitPromise;
}

export function resetAppleMapKitLoaderForTests() {
  mapkitPromise = null;
  mapkitUnparseable = false;
}
