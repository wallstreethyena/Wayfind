// The companion's seasonal voice and the routes with a visible Santa dock.
// Choosing a voice also serves explicitly opened chats, independent of the dock.
//
//   /christmas-in-florida (and subpaths)  Santa   Oct 1 through Jan 1
//   everywhere else, Oct 1 to Oct 31      Boo
//   everywhere else, Nov 1 to Jan 1       Santa
//
// Boo must never render on the Christmas page, so the character is chosen from
// the path and the Eastern date: there is no state in which both can be picked.

export const CHRISTMAS_PATH = "/christmas-in-florida";

// The dock and the chat sheet call this chatbot "Wayfind chatbot". "santa" and
// "boo" below are internal season ids (which art and which date gate), not the
// name a visitor reads.
export const WAYFIND_CHATBOT_NAME = "Wayfind chatbot";

// Client calls use these paths. The old paths stay mounted as aliases so a
// cached page or an outside caller still reaches the same handler.
export const WAYFIND_CHAT_API = "/api/wayfind-chat";
export const WAYFIND_FINDER_API = "/api/wayfind";
export const WAYFIND_HAUNT_API = "/api/wayfind-haunt";
export const SANTA_API = WAYFIND_CHAT_API;
export const SANTA_FINDER_API = WAYFIND_FINDER_API;
export const BOO_HAUNT_API = WAYFIND_HAUNT_API;

// Hide lives in sessionStorage (one tab). New hides write WAYFIND_CHAT_HIDE_KEY.
// A visitor who already hid the chatbot still has wf_santa_hidden or
// wf_boo_hidden, and companionHidden() still treats either as hidden.
export const WAYFIND_CHAT_HIDE_KEY = "wf_wayfind_chat_hidden";
export const SANTA_HIDE_KEY = "wf_santa_hidden";
export const BOO_HIDE_KEY = "wf_boo_hidden";

function cleanPath(p) {
  const s = String(p == null ? "/" : p).split(/[?#]/)[0].replace(/\/+$/, "");
  return s || "/";
}

export function isChristmasPath(p) {
  const s = cleanPath(p);
  return s === CHRISTMAS_PATH || s.startsWith(CHRISTMAS_PATH + "/");
}

// Santa stays off Hanukkah content (owner approved, 2026-11-05). Wayfind names
// its Hanukkah pages with the holiday in the URL slug, guides and posts alike;
// scripts/test-santa-dock.mjs fails if a Hanukkah guide ships without it.
export const SANTA_OFF_RX = /(?:^|[/-])(?:hanukkah|chanukah)(?:[/-]|$)/i;
export function santaOffPath(p) {
  return SANTA_OFF_RX.test(cleanPath(p));
}

// The New Year's Eve hub and its area pages share the Christmas dock's
// seasonal window, but Wayfind handles the conversation.
export const NEW_YEARS_PATH = "/new-years-in-florida";
export function isNewYearsPath(p) {
  const s = cleanPath(p);
  return s === NEW_YEARS_PATH || s.startsWith(NEW_YEARS_PATH + "/");
}

// Match nyeModel's Eastern calendar year. Let visitors choose the city and
// send their own message instead of submitting a prompt on their behalf.
export function newYearsPlannerDetail(pathname, siteDate) {
  if (!isNewYearsPath(pathname)) return null;
  return { surface: "new_years", voice: "wayfind", pathname, startDate: siteDate.slice(0, 4) + "-12-31" };
}

export function santaDockOnPath(p) {
  const path = cleanPath(p);
  return !santaOffPath(path) && (
    path === "/" || isChristmasPath(path) || isNewYearsPath(path) || /^\/guides\/(?:[^/]+-)?christmas(?:-[^/]+)?$/.test(path)
  );
}

/** "santa" on the Christmas page, and everywhere from Nov 1 when the Eastern
 * date d is given; "boo" otherwise. Without d it is the path rule alone. */
export function pickCharacter(p, d) {
  if (isChristmasPath(p)) return "santa";
  return d && santaEverywhere(d) ? "santa" : "boo";
}

/** Nov 1 through Jan 1: Santa replaces Boo on every page. */
export function santaEverywhere(d) {
  const md = monthDay(d);
  return md >= "11-01" || md <= "01-01";
}

/** Tickets brain on the Christmas page, finder brain everywhere else. */
export function santaApiFor(p) {
  return isChristmasPath(p) ? WAYFIND_CHAT_API : WAYFIND_FINDER_API;
}
export const wayfindApiFor = santaApiFor;

// Both gates take the Eastern site date ("YYYY-MM-DD", from lib/siteTime
// siteTodayStr) or just "MM-DD". Santa's window crosses the new year, so it is
// an OR: Oct 1 through Dec 31, or Jan 1.
function monthDay(d) {
  const s = String(d || "");
  return s.length >= 10 ? s.slice(5, 10) : s.slice(-5);
}
export function booSeasonOpen(d) {
  const md = monthDay(d);
  return md >= "10-01" && md <= "10-31";
}
/** Same October window as booSeasonOpen. The old name stays for every caller. */
export function wayfindOctoberSeasonOpen(d) {
  return booSeasonOpen(d);
}
export function santaSeasonOpen(d) {
  const md = monthDay(d);
  return md >= "10-01" || md <= "01-01";
}
export function seasonOpenFor(character, d) {
  return character === "santa" ? santaSeasonOpen(d) : booSeasonOpen(d);
}

/**
 * True when this tab already hid the chatbot.
 * The shared key hides either season. A legacy key hides only the season that
 * wrote it, so an older hide is not dropped and is not widened.
 * storage is sessionStorage, or any object with getItem. A throw means not hidden.
 */
export function companionHidden(storage, character) {
  if (!storage || typeof storage.getItem !== "function") return false;
  try {
    if (storage.getItem(WAYFIND_CHAT_HIDE_KEY) === "1") return true;
    const legacy = character === "santa" ? SANTA_HIDE_KEY : BOO_HIDE_KEY;
    return storage.getItem(legacy) === "1";
  } catch {
    return false;
  }
}

// Eastern site date "YYYY-MM-DD". Through Christmas Day 2026 the bar is Santa.
// From Dec 26 the text-only Wayfind label takes over, and (when the flag is
// on) the dock no longer shuts down for the season. The flag lives in
// lib/chatbotFlags.js; this function is only the date.
export const CHATBOT_WAYFIND_DATE = "2026-12-26";
export const CHATBOT_SANTA_LABEL = "Chat with Santa";
export const CHATBOT_WAYFIND_LABEL = "Chat with Wayfind";
export const WAYFIND_CHAT_BRAND = Object.freeze({ avatar: null, label: CHATBOT_WAYFIND_LABEL });

export function chatbotBrandFor(siteDate) {
  const day = String(siteDate || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(day) && day >= CHATBOT_WAYFIND_DATE) {
    return WAYFIND_CHAT_BRAND;
  }
  return { avatar: "santa", label: CHATBOT_SANTA_LABEL };
}

/**
 * THE one answer to "whose chat is this": the bar's label, the chat's name and the voice that opens all use it, so a
 * button can never say Wayfind and open Santa. chatbotBrandFor(date) alone does not know the page.
 *   Dec 26 through Jan 1   Wayfind, flag or no flag (owner 2026-12-29: "they still have the christmas theme")
 *   any other day          Wayfind only with the year-round flag on; flag off keeps the seasons as they were (Boo in
 *                          October, Santa from November)
 *   Christmas pages        Santa through his whole season, always
 */
export function wayfindHostsChat(p, siteDate, flagOn = false) {
  if (isChristmasPath(p) && santaSeasonOpen(siteDate)) return false;
  if (chatbotBrandFor(siteDate) !== WAYFIND_CHAT_BRAND) return false;
  const md = monthDay(siteDate);
  return !!flagOn || md >= CHATBOT_WAYFIND_DATE.slice(5) || md <= "01-01";
}

/** Flag off, or still before Dec 26: the date switch has not happened. */
export function chatbotUsesWayfind(flagOn, siteDate) {
  return !!flagOn && chatbotBrandFor(siteDate) === WAYFIND_CHAT_BRAND;
}

/**
 * Whether the chatbot may mount.
 * Before the switch, or with the flag off: the seasonal gate (seasonOpenFor)
 * plus Santa's path rules. From Dec 26 with the flag on: no season gate.
 * Dock paths stay date-independent either way. A manual hide or a reserved
 * path always wins.
 */
export function chatbotMounted({ flagOn, siteDate, path, character, hidden, reserved }) {
  if (hidden || reserved) return false;
  if (chatbotUsesWayfind(flagOn, siteDate)) return santaDockOnPath(path);
  if (!seasonOpenFor(character, siteDate)) return false;
  if (character === "santa" && (santaOffPath(path) || !santaDockOnPath(path))) return false;
  return true;
}
