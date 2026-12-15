// The "home shell" source (July 2026 decomposition, G0). app/home.js plus
// everything extracted out of it — the shared kit and the dynamically loaded
// screens/sheets. The content guardrails (check-cards/copy/cta/ux/moment/auth/
// meals/lodging/radius) grep this concatenation instead of home.js alone, so
// moving code between shell files never breaks a contract while removing code
// from the shell entirely still fails loudly. check-version/canon/seo/gate
// stay pinned to app/home.js on purpose: BUILD_ID, CANON_ORIGIN, the loader
// copy, and the data-fetch wiring must not migrate out of the shell root.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../../", import.meta.url);

export function shellFiles() {
  const files = ["app/home.js"];
  if (existsSync(new URL("app/components/kit.js", root))) files.push("app/components/kit.js");
  // Wave 1 of the same decomposition: the homepage's ~520 lines of
  // server-rendered CSS (WF_LAYOUT_CSS / WF_SEARCH_CSS / WF_PLACE_CARD_CSS /
  // WF_TASTE_CSS + WF_DESKTOP_BP). It is pure extracted shell content — home.js
  // still concatenates all four into the one inline <style> tag — so it belongs
  // in the grep set exactly like kit.js. Without this line every guardrail that
  // looks for a .wf-* class or a media query would go quietly blind.
  if (existsSync(new URL("app/components/css.js", root))) files.push("app/components/css.js");
  // Wave 2 of the same decomposition: the owner's first-party curation DATA
  // (BEST_OF_NAMES / LOCAL_FAVE_EXTRA, WAYFIND_PHOTOS, WAYFIND_NOTES,
  // WAYFIND_FEATURED, CURATED_NOTES). home.js still imports and uses all of it,
  // and every predicate that reads it stayed behind in home.js, so this is pure
  // extracted shell content — same case as css.js above. Drop this line and any
  // guardrail that greps the shell for a curated place name or an editorial note
  // stops seeing it, and passes while asserting nothing.
  if (existsSync(new URL("app/components/curatedData.js", root))) files.push("app/components/curatedData.js");
  // v6.47: the collection hero. app/components/screens/Experience.js — a shell
  // file — no longer owns its header markup; it renders CollectionHero, which
  // also backs RankedExperiencePage (/trending-now, /date-night, /family,
  // /hidden-gems, /best-beaches). That makes it extracted shell content exactly
  // like css.js and curatedData.js: unregistered, every guardrail that greps the
  // shell for hero copy, the wordmark asset path, or the scrim would go blind
  // the moment the markup left screens/Experience.js.
  if (existsSync(new URL("app/components/CollectionHero.js", root))) files.push("app/components/CollectionHero.js");
  // v7.29: the desktop second column. It renders reader-facing copy and a
  // commerce hand-off inside the home shell — exactly the content every copy,
  // CTA and disclosure guardrail greps this concatenation for. Unregistered, a
  // claim could be written there that no guard would ever read.
  if (existsSync(new URL("app/components/HomeAside.js", root))) files.push("app/components/HomeAside.js");
  // The category/Events local guide remains shell content after its renderer
  // moves behind a user-triggered chunk; copy and commerce guards still read it.
  if (existsSync(new URL("app/components/AreaInsight.js", root))) files.push("app/components/AreaInsight.js");
  if (existsSync(new URL("app/components/HooksBanner.js", root))) files.push("app/components/HooksBanner.js");
  if (existsSync(new URL("app/components/WeatherForecastPanel.js", root))) files.push("app/components/WeatherForecastPanel.js");
  // NOTE: app/components/BookingCTA.js is deliberately NOT in this set. The
  // booking CTA was extracted there so check-booking-cta.mjs can assert the raw
  // construction (Aff.ticketsUrl / experienceGoUrl) lives ONLY in that component
  // and never leaks back into the shell — i.e. shellSrc means "the shell EXCEPT
  // the sanctioned CTA." Checks that need BookingCTA's own code (check-ux's
  // reservation-capture assertions) must read that file directly, not via here.
  for (const dir of ["app/components/screens", "app/components/sheets"]) {
    const abs = new URL(dir + "/", root);
    if (!existsSync(abs)) continue;
    for (const f of readdirSync(fileURLToPath(abs)).sort()) if (f.endsWith(".js")) files.push(dir + "/" + f);
  }
  return files;
}

export function shellSrc() {
  return shellFiles().map((f) => readFileSync(new URL(f, root), "utf8")).join("\n");
}
