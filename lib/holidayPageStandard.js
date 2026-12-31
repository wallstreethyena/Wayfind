// THE HOLIDAY PAGE STANDARD (owner 2026-12-04): "/christmas-in-florida is
// perfect. That should be the standard" for every "<holiday> in Florida"
// ticket page (New Year's Eve, Halloween, Valentine's and every one built
// later). A holiday page may change its THEME (background, colors, borders,
// shadows, its own art and animations). It may never change the LAYOUT of the
// shared pieces: the header, the opening (title, Tickets / Filters, Share),
// the "Top picks with tickets" cards and the listing cards (photo on top, one
// big ticket button, Save / Remind me / Ask someone under it).
//
// Enforced by scripts/check-holiday-page-standard.mjs (wired into prebuild).
// Owner 2026-12-24: "the Christmas page is the default standard. We will simply
// change the theme and recommendation, but appearance and function should
// leverage" it. Every holiday page AND every area page under one now also has
// the Christmas functions: the menu strip, Filters, Map, AI chat, Group Vote.
// Build a new holiday page from app/components/HolidayPage.js: pass a theme
// (lib/holidayThemes.js), the words and the picks, nothing else.
//
// The home page and the rest of the site are not holiday pages and are not
// covered here.

// Every holiday ticket page. `standard: true` pages are checked line by line.
// `standard: false` pages were built before the standard and still use their
// own layout: they are named here so they are not forgotten, the guard prints
// them on every run, and this list may only shrink (a page can move to true,
// never back, and no new page may start as false).
export const HOLIDAY_PAGES = Object.freeze([
  { route: "christmas-in-florida", standard: true, root: null },
  { route: "new-years-in-florida", standard: true, root: "data-nye-hub" },
  // On the standard since 2026-12-24.
  { route: "halloween-in-florida", standard: true, root: "data-holiday-theme" },
  { route: "valentines-day-in-florida", standard: true, root: "data-valentines-hub" },
  { route: "fall-in-florida", standard: true, root: "data-holiday-theme" },
  // On the standard since 2026-12-16 (owner: "I definitely want to look like the Christmas [page]").
  { route: "spring-break-in-florida", standard: true, root: "data-sb-hub" },
  // 2026-12-31: every festival, fair and big event weekend, on the shared page.
  { route: "festivals-in-florida", standard: true, root: "data-festivals-hub" },
]);

// The only pages allowed to be off the standard. Empty since 2026-12-24: every
// holiday page is on it, and no page may ever leave it.
export const HOLIDAY_PAGES_PENDING_MAX = Object.freeze([]);

// The shared pieces every standard page must mount, by the file that owns them.
export const HOLIDAY_STANDARD_PARTS = Object.freeze([
  { name: "StatewideHolidayHeader", what: "the top bar with the logo and Go to Wayfind" },
  { name: "StatewideHolidayIntro", what: "the opening: title, Tickets / Filters, Share" },
  { name: "StatewideHolidayQuickLinks", what: "the Tickets and Filters buttons under the title" },
  { name: "TopPicks", what: "the Top picks with tickets row" },
  { name: "TicketCard", what: "the listing card: photo on top, one ticket button" },
  { name: "PlanWithFriends", what: "Group Vote (Plan this with friends)" },
]);

// The Christmas functions, found by what the code does (each page may use its
// own component for them, so they are matched on behavior, not on a name).
export const HOLIDAY_STANDARD_FUNCTIONS = Object.freeze([
  { what: "the AI chat button in the opening", rx: /openWayfindPlanner\(|"santa:open"|openSantaPlanner\(|wf:santa-open/ },
  { what: "the menu strip of quick choices with counts", rx: /role="group" aria-label=[\s\S]{0,400}aria-pressed=/ },
  { what: "the Filters button and sheet", rx: /<(?:Holiday|NewYears|Christmas)Filter[\s/>]/ },
  { what: "the Map button", rx: /Hide the map/ },
]);

// Class names whose layout belongs to the standard (the Christmas page's own
// stylesheets). A holiday page's CSS may restyle them with THEME properties only.
export const HOLIDAY_STANDARD_CLASS_RX = /\.(?:xm-(?:card|photo|photo-context|ph|tile|body|chip|chip-row|temporal|line|when|bottom|buy|buybox|price|note|from|via|amt|actions|pick[\w-]*|picks[\w-]*|hero[\w-]*|lede|ask|share|grid|main|resale[\w-]*|topbar|topin|goto)|wf-holiday-quick-links|wf-topbar[\w-]*|wf-wordmark[\w-]*)(?![\w-])/;

// Theme properties: how a thing is painted, never where it sits or how big it is.
const THEME_PROPS = new Set(["color", "background", "background-color", "background-image", "border", "border-color", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "box-shadow", "text-shadow", "filter", "opacity", "fill", "stroke", "outline", "outline-color", "accent-color", "caret-color"]);
export const isThemeProperty = (prop) => prop.startsWith("--") || THEME_PROPS.has(prop);

// Split on a separator that is not inside brackets (":is(a, b)" stays whole).
function splitTop(text, sep) {
  const out = []; let depth = 0, cur = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (ch === sep && depth === 0) { if (cur) out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

// Every layout change a stylesheet makes to a standard class, as
// [{ selector, property }]. Comments are ignored; @media wrappers are looked into.
export function holidayLayoutOverrides(css) {
  const out = [];
  const clean = String(css || "").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, rawSelector, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = rawSelector.trim();
    if (selector.startsWith("@") || !HOLIDAY_STANDARD_CLASS_RX.test(selector)) continue;
    for (const part of splitTop(selector, ",")) {
      if (!HOLIDAY_STANDARD_CLASS_RX.test(part)) continue;
      // Only the element the rule finally paints matters: a theme may place
      // its own art (.nye-year) inside the standard opening.
      const subject = splitTop(part.trim().replace(/\s*([>+~])\s*/g, " "), " ").pop() || "";
      if (!HOLIDAY_STANDARD_CLASS_RX.test(subject) && !/^:is\(|^svg$|^h[1-6]$|^button/.test(subject)) continue;
      for (const decl of body.split(";")) {
        const prop = decl.split(":")[0].trim().toLowerCase();
        if (prop && !isThemeProperty(prop)) out.push({ selector: part.trim(), property: prop });
      }
    }
  }
  return out;
}
