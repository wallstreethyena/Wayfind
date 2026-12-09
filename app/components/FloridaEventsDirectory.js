// The "Every upcoming event" directory at the foot of /florida-events.
//
// WHY THIS EXISTS. The hub's nine rails are capped at eight cards each, so about
// 173 eligible event pages were linked from nowhere but the sitemap. This lists
// EVERY eligible event as a plain server-rendered <a href>, grouped by month, so
// a crawler (and a reader) can reach each one from the index.
//
// ORDER IS BY DATE ONLY. No score, no sponsorship, no editorial weight: this is a
// directory, not a ranking.
//
// Server component, no state, no JavaScript needed: <details>/<summary> is
// natively keyboard and screen reader accessible and the links are in the HTML
// whether a month is open or closed.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

function parts(d) {
  const m = DATE_RE.exec(String(d || ""));
  return m ? { y: +m[1], m: +m[2], d: +m[3], iso: m[0] } : null;
}

// "Jan 14", or "Jan 14 to 16" / "Jan 30 to Feb 2" for a run. Words, not dashes.
export function shortDateLabel(e) {
  const s = parts(e && e.start_date);
  if (!s) return "";
  const lab = (p) => SHORT[p.m - 1] + " " + p.d;
  const en = parts(e.end_date);
  if (!en || en.iso === s.iso) return lab(s);
  if (en.y !== s.y) return lab(s) + ", " + s.y + " to " + lab(en) + ", " + en.y;
  return en.m === s.m ? lab(s) + " to " + en.d : lab(s) + " to " + lab(en);
}

/**
 * Pure grouping. `events` is the hub's eligible set; `today` is "YYYY-MM-DD"
 * from lib/siteTime.siteTodayStr() (venue-local ET, never a UTC slice).
 *
 * Drops any event already over (end, else start, before today) and any without a
 * slug or a start date, sorts by start date, and groups by month of the start.
 * An event already under way is filed under the current month, since that is the
 * month a reader looks for it in. Returns [] for empty or invalid input and
 * never throws.
 *
 * -> [{ key: "2027-01", label: "January 2027", events: [{ slug, href, name, city, when }] }]
 */
export function groupEventsByMonth(events, today) {
  try {
    const t = parts(today);
    if (!t || !Array.isArray(events)) return [];
    const rows = [];
    for (const e of events) {
      if (!e || !e.slug) continue;
      const s = parts(e.start_date);
      if (!s) continue;
      const end = parts(e.end_date) || s;
      if (end.iso < t.iso) continue;
      const filed = s.iso < t.iso ? t : s;
      rows.push({ e, s, filed });
    }
    rows.sort((a, b) =>
      a.filed.iso < b.filed.iso ? -1 : a.filed.iso > b.filed.iso ? 1
        : a.s.iso < b.s.iso ? -1 : a.s.iso > b.s.iso ? 1
        : String(a.e.event_name || "").localeCompare(String(b.e.event_name || "")));
    const groups = [];
    for (const { e, s, filed } of rows) {
      const key = String(filed.y).padStart(4, "0") + "-" + String(filed.m).padStart(2, "0");
      let g = groups[groups.length - 1];
      if (!g || g.key !== key) {
        g = { key, label: MONTHS[filed.m - 1] + " " + filed.y, events: [] };
        groups.push(g);
      }
      g.events.push({
        slug: e.slug,
        href: "/florida-events/" + e.slug,
        name: e.event_name || e.short_title || e.slug,
        city: e.city || "",
        when: shortDateLabel(e),
      });
    }
    return groups;
  } catch (err) {
    return [];
  }
}

const D = {
  wrap: { marginTop: 34, borderTop: "1px solid #21262D", paddingTop: 8 },
  title: { fontSize: 13, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#8ED6C4", margin: "22px 0 4px" },
  sub: { fontSize: 13.5, color: "#8B949E", margin: "0 0 10px" },
  summary: { cursor: "pointer", fontSize: 14.5, fontWeight: 800, color: "#FFFFFF", padding: "10px 0", borderBottom: "1px solid #21262D", listStylePosition: "inside" },
  ul: { listStyle: "none", margin: 0, padding: "6px 0 10px" },
  li: { fontSize: 13.5, lineHeight: 1.45, padding: "2px 0 6px", color: "#8B949E", overflowWrap: "anywhere" },
  a: { display: "flex", alignItems: "center", minHeight: 44, color: "#E6EDF3", textDecoration: "none", fontWeight: 700 },
};

export default function FloridaEventsDirectory({ events, today }) {
  const groups = groupEventsByMonth(events, today);
  if (groups.length === 0) return null;
  const total = groups.reduce((n, g) => n + g.events.length, 0);
  return (
    <section aria-label="Every upcoming Florida event" style={D.wrap}>
      <h2 style={D.title}>Every upcoming event</h2>
      <p style={D.sub}>{total} checked events, by start date. Open a month to see its list.</p>
      {groups.map((g, i) => (
        <details key={g.key} open={i === 0}>
          <summary style={D.summary}>{g.label} ({g.events.length})</summary>
          <ul style={D.ul}>
            {g.events.map((ev) => (
              <li key={ev.slug} style={D.li}>
                <a href={ev.href} style={D.a}>{ev.name}</a>
                {ev.city ? " in " + ev.city : ""}
                {ev.when ? ", " + ev.when : ""}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
