"use client";

import { useEffect, useState } from "react";
import { hookTextOf } from "../../lib/editorialHook.js";
import { loadSavedPlaceCopies, savedPlaceCopyId } from "./useSavedPlaceCopy.js";

// EVENTS ARE EXCLUDED ON LIST SURFACES. This adapter accepts real places and
// shares the card renderers' batched saved-copy lookup. Older rails consume a
// one-line map with a non-enumerable tier map attached.
export default function useEditorialHooks(items) {
  const [copy, setCopy] = useState({ lines: {}, tiers: {} });
  const places = (Array.isArray(items) ? items : []).filter(savedPlaceCopyId);
  const key = JSON.stringify(places.map((place) => [place.id, savedPlaceCopyId(place)]));

  useEffect(() => {
    if (key === "[]") return;
    let active = true;
    loadSavedPlaceCopies(places).then((saved) => {
      if (!active) return;
      const lines = {}, tiers = {};
      for (const [id, entry] of Object.entries(saved)) {
        const line = entry?.line || hookTextOf(entry?.summary);
        if (!line) continue;
        lines[id] = line;
        tiers[id] = entry.line ? entry.tier : "known";
      }
      if (Object.keys(lines).length) setCopy((previous) => ({
        lines: { ...previous.lines, ...lines },
        tiers: { ...previous.tiers, ...tiers },
      }));
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  Object.defineProperty(copy.lines, "tiers", { value: copy.tiers, enumerable: false, configurable: true });
  return copy.lines;
}
