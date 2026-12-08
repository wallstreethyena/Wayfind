"use client";
// The client half of lib/visitorLocation.js. First paint uses the link, or
// the labeled Tampa Bay default, so the page can fetch before storage, the
// browser, or /api/geo answer. A better rung replaces the default after
// hydration. This never writes wf_center and never prompts unless askDevice
// is "prompt".

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { readStoredCenter } from "../../lib/intentLocationFallback.js";
import {
  linkPointFromSearch,
  requestDevicePoint,
  resolveVisitorLocation,
  resolveVisitorLocationAsync,
} from "../../lib/visitorLocation.js";

export function useVisitorLocation({ askDevice = "granted" } = {}) {
  const sp = useSearchParams();
  const search = sp ? sp.toString() : "";
  const [loc, setLoc] = useState(() => resolveVisitorLocation({ link: linkPointFromSearch(sp) }));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const link = linkPointFromSearch(search);
      const stored = link ? null : readStoredCenter();
      let device = null;
      if (!link && !stored && askDevice) {
        device = await requestDevicePoint({
          geolocation: typeof navigator !== "undefined" ? navigator.geolocation : null,
          permissions: typeof navigator !== "undefined" ? navigator.permissions : null,
          ask: askDevice,
        });
        if (cancelled) return;
      }
      const point = await resolveVisitorLocationAsync({ link, stored, device });
      if (cancelled) return;
      setLoc((prev) => (
        prev && prev.lat === point.lat && prev.lng === point.lng && prev.source === point.source && prev.loc === point.loc
          ? prev
          : point
      ));
    })();
    return () => { cancelled = true; };
  }, [search, askDevice]);

  return loc;
}
