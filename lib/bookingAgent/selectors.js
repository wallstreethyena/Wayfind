// Load the versioned selector map. The committed map is a PLACEHOLDER.
//
// The map is IMPORTED, never read with fs. 2026-12-12: the first real "Fill it in for me" tap on production
// answered 503 because this file used readFileSync(new URL("./selectors/opentable.v1.json", import.meta.url)).
// Next's bundler does not ship that file with the function, so the read threw and no run was ever queued.
// A static JSON import is bundled with the code. scripts/test-booking-agent.mjs locks this.

import raw from "./selectors/opentable.v1.json" with { type: "json" };

let cached = null;

export function loadSelectorMap() {
  if (cached) return cached;
  if (!raw || raw.version !== "opentable.v1" || !raw.fields || !raw.submit) throw new Error("selector map is incomplete");
  cached = raw;
  return raw;
}
