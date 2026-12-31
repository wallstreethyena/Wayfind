// lib/siteQuickNav.js: the slim "This weekend" + holiday row at the top of
// every document page (owner 2026-12-18, drop-off study). PURE (no Next).
//
// Why: Dec 1 to 18, two in three real visitors landed on one free event page
// from Google and 84% never opened a second page. The selling homepage
// ("Things to do in Florida this weekend", app/start) only reaches people who
// type gowayfind.com (64 of about 3,500 visits). The owner asked for a "This
// weekend" button in the top menu on every page that opens that page, and for
// the New Year's, Valentine's and Spring Break ticket pages to be one tap away
// everywhere ("scatter those buttons everywhere to drive more intent").
//
// Each holiday link shows only until its day has passed, so the row never
// points at a season that is over. "/" (the app shell) and "/p/<id>" keep
// their own chrome and never draw the row; a few self-contained pages opt out.
// Locked by scripts/test-site-quick-nav.mjs.

export const THIS_WEEKEND_PATH = "/this-weekend";

/** The row, in order. `until` is the last day (US Eastern) a link shows. */
export const QUICK_NAV_ITEMS = Object.freeze([
  { key: "weekend", href: THIS_WEEKEND_PATH, label: "This weekend", primary: true },
  { key: "christmas", href: "/christmas-in-florida", label: "Christmas", until: "2026-12-25" },
  { key: "new-years", href: "/new-years-in-florida", label: "New Year's", until: "2027-01-01" },
  { key: "festivals", href: "/festivals-in-florida", label: "Festivals" },
  { key: "valentines", href: "/valentines-day-in-florida", label: "Valentine's", until: "2027-02-14" },
  { key: "spring-break", href: "/spring-break-in-florida", label: "Spring Break", until: "2027-04-30" },
]);

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The links that show on `today` (YYYY-MM-DD, US Eastern). */
export function quickNavItems(today, items = QUICK_NAV_ITEMS) {
  const day = DAY.test(String(today || "")) ? String(today) : null;
  return items
    .filter((it) => !it.until || !day || day <= it.until)
    .map(({ key, href, label, primary }) => ({ key, href, label, primary: primary === true }));
}

// Routes that draw their own full-screen chrome or are not Wayfind pages.
// "/start" is the selling homepage, which visitors see at "/" (middleware
// rewrite) and which draws its own row with `always`. Its HTML is prerendered
// for the route "/start" but hydrates at "/", so the layout's row must make the
// SAME choice for both paths: drawn on the server and not on the client was a
// hydration error (#418) that threw away and rebuilt the whole page about 3.6 s
// into a phone load, re-timing LCP to the rebuild (live lab, Dec 26), and the
// server HTML carried the row twice.
// "/index" is the same app shell: Vercel ISR prerenders the force-static "/"
// with the internal pathname "/index" (its flight data carries
// "c":["","index"]) and the browser hydrates it at "/". Reading "/index" as a
// page drew the row in the server HTML of the app home ("/?app=1") and the
// browser then dropped it (React #418, the root rebuilt on the client): live
// Dec 30 at 390px the four chips vanished about 2.4 s in, search jumped from
// y=168 to y=105 and a quick tap for search could open Group Vote.
const HIDDEN_EXACT = new Set(["/", "/index", "/start", "/go/florida", "/bell-estates", "/embed"]);
const HIDDEN_PREFIX = ["/p/", "/embed/", "/api/", "/email/"];

/** True when the row must not draw on this pathname. */
export function quickNavHidden(pathname) {
  const p = String(pathname || "");
  if (!p) return true;
  if (HIDDEN_EXACT.has(p)) return true;
  return HIDDEN_PREFIX.some((pre) => p.startsWith(pre));
}

// Business, sharing and group planning pages keep their own job: no chat button there (the same list the old bar used).
const ASK_OFF_PREFIX = ["/go", "/oauth", "/share", "/group-plans", "/trips", "/partners", "/bell-estates"];

/** True when the row carries the Ask Wayfind button on this pathname. */
export function quickNavAsk(pathname) {
  const p = String(pathname || "");
  return Boolean(p) && !ASK_OFF_PREFIX.some((pre) => p === pre || p.startsWith(pre + "/"));
}

/** The item a pathname is on, for aria-current. */
export function quickNavCurrent(pathname, items = QUICK_NAV_ITEMS) {
  const p = String(pathname || "");
  const hit = items.find((it) => p === it.href || p.startsWith(it.href + "/"));
  return hit ? hit.key : null;
}
