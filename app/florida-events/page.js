import { cachedCuratedEventList } from "../../lib/curatedEventsCache";
import { eventCostSummary } from "../../lib/eventVisitFacts.js";
import { forrestFrankSaleWeekShows } from "../../lib/forrestFrank2027.js";
import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import CardPhoto from "../components/CardPhoto.js";
import FloridaEventsDirectory from "../components/FloridaEventsDirectory";
import { NYE_HUB_PATH, nyeSeasonActive } from "../../lib/newYearsEve.js";
import { siteTodayStr } from "../../lib/siteTime";
import { JANUARY_PATH, januaryYear } from "../../lib/floridaMonthEvents.js";
// v7.45 — The Florida Events hub. Server-rendered so crawlers read every card
// and every date without executing JavaScript.
//
// This is the CURATED layer (wf_events), not the live aggregator. Every row
// here is hand-verified against a Tier 1 source and carries an editorial hook,
// which is the whole difference between this page and a municipal calendar.
import CommerceClickBeacon from "../components/CommerceClickBeacon";
import { SITE_URL } from "../../lib/site";
import { eventVenueImageSrc } from "../../lib/eventPageImage.js";
import { eventStaticCover } from "../../lib/christmasPlacePhotos.js";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { isSsgBuild } from "../../lib/landingInventory";
import { unstable_noStore as noStore } from "next/cache";
import {
  dateRangeLabel,
  floridaEventsHubPageModel,
  FLORIDA_EVENTS_HUB_EMPTY_COPY,
} from "../../lib/curatedEvents";

export const revalidate = 3600;

// Render at request time: a skipped build read must never become the first
// cached page. Cache only validated rows for the same hourly lifetime. The
// fresh inner read avoids a second, independently stale HTTP cache layer.
// Packed + scrubbed (lib/curatedEventsCache.js): the raw row list passed
// Next's 2 MB data-cache limit, so the hourly refresh never saved and one old
// entry was served for good. New key retires that pinned entry.
const fetchHubEvents = cachedCuratedEventList("fetchHubEvents", ["florida-events-hub-packed-v4-pulse-20261228"]);

const TITLE = "Florida Events 2026: Verified Dates & Festivals";
const DESC = "Verified Florida events for 2026 and 2027, checked against official sources: holiday parades, light shows, New Year's Eve, Gasparilla, concerts and fairs.";
// Use the same vault-backed card for both Open Graph and X.
const _og = SITE_URL + "/api/og?t=Florida%20events%20worth%20leaving%20home%20for&sub=Dates%20actually%20checked&cta=See%20the%20list";

export const metadata = {
  title: TITLE + " | Wayfind",
  description: DESC,
  openGraph: { title: TITLE, description: DESC, url: SITE_URL + "/florida-events", siteName: "Wayfind", images: [{ url: _og, width: 1200, height: 630, alt: "Florida events worth leaving home for. Dates actually checked. See the list." }] },
  twitter: { card: "summary_large_image", title: TITLE, images: [_og] },
  alternates: { canonical: SITE_URL + "/florida-events" },
};

// The same picture the event's own page and Fall rail card show: the stored
// hero, else the venue's own photo by exact place_id (lib/eventPageImage.js).
function cardImage(e) {
  return eventStaticCover(e) || e.hero_image || eventVenueImageSrc(e) || "";
}

const S = {
  page: { maxWidth: 760, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.6 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#FF8A3D" },
  h1: { fontSize: 30, lineHeight: 1.2, margin: "10px 0 8px", fontWeight: 800, color: "#FFFFFF" },
  sub: { fontSize: 16, color: "#8B949E", marginBottom: 14 },
  shareRow: { display: "flex", gap: 10, flexWrap: "wrap", margin: "0 0 22px" },
  railTitle: { fontSize: 13, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#8ED6C4", margin: "30px 0 4px" },
  railSub: { fontSize: 13.5, color: "#8B949E", margin: "0 0 12px" },
  // v8.42 — image-forward place cards. The hero photo is the venue's own
  // Google photo (hero_image → /api/photo?place=…); the badge over it is the
  // DATE, never a Wayfind Score — an event is dated, not quality-ranked, and
  // the place-card score slot would be a claim the app is forbidden to make on
  // an event (see the events-card rule / test-event-rail-images).
  card: { display: "block", borderRadius: 14, background: "#161B22", border: "1px solid #21262D", marginBottom: 12, textDecoration: "none", overflow: "hidden" },
  imgWrap: { position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#0D1117" },
  img: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  imgFallback: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(145deg,#1B2433,#0E1520)", color: "#8ED6C4", fontSize: 34, fontWeight: 800 },
  badge: { position: "absolute", top: 10, left: 10, background: "rgba(4,8,16,.74)", color: "#FF8A3D", fontSize: 12, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", borderRadius: 999, padding: "5px 11px" },
  cbody: { padding: "12px 15px 14px" },
  when: { fontSize: 12, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#FF8A3D", margin: 0 },
  t: { fontSize: 16.5, fontWeight: 800, color: "#FFFFFF", margin: "3px 0 0" },
  hook: { fontSize: 13.5, color: "#C9D1D9", margin: "4px 0 0" },
  meta: { fontSize: 12.5, color: "#8B949E", margin: "5px 0 0" },
  foot: { fontSize: 14.5, color: "#8B949E", marginTop: 34, borderTop: "1px solid #21262D", paddingTop: 16 },
  link: { color: "#FF8A3D", textDecoration: "none", fontWeight: 700 },
  // v8.88 — the hub was a dead end too. Same pill as /guides and every event
  // page, so the way out of any Wayfind content surface looks identical.
  back: {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px",
    borderRadius: 999, background: "#161B22", border: "1px solid #21262D",
    color: "#FF8A3D", fontSize: 13.5, fontWeight: 800, textDecoration: "none",
    marginBottom: 18,
  },
};

// v8.40 — "major-music-festivals" sits BELOW the three time-driven shelves and
// above the evergreen ones, which is what it is: not this weekend, not the next
// six weeks, but the set a reader plans a year around. Placing it any higher
// would push a June-2027 festival above a Halloween event six weeks out.
const RAILS = ["this-weekend", "spooky-season", "coming-up", "florida-icons", "major-music-festivals", "only-in-florida", "live-music", "bring-the-kids", "food-festivals"];

export default async function FloridaEventsHub() {
  noStore();
  // Throws CuratedEventsUnavailableError on an outage. Do not catch — a
  // failed list read must not render (or ISR-cache) the empty-success page.
  const all = await fetchHubEvents();
  const now = new Date();
  const tourStops = forrestFrankSaleWeekShows();
  const model = floridaEventsHubPageModel({ ok: true, rows: all }, {
    now, railKeys: RAILS, ssg: isSsgBuild(),
  });

  // ItemList on the hub; the individual Event schema lives on each event page,
  // which is what Google asks for. Omitted on an SSG skip so next build cannot
  // bake numberOfItems:0 as the ISR artifact of a read that never happened.
  const today = String(siteTodayStr(now) || "");
  const showNewYear = today ? nyeSeasonActive(today) : false;
  const md = today.slice(5);
  const showChristmas = md >= "11-01" && md <= "12-25";
  // SEO engine 2026-12-23: the January roundup (lib/floridaMonthEvents.js) from Dec 1 to Jan 31.
  const showJanuary = md >= "12-01" || (md >= "01-01" && md <= "01-31");
  const janYear = today ? januaryYear(today) : null;
  const pageUrl = `${SITE_URL}/florida-events`;
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Florida Events", item: pageUrl },
    ],
  };
  const jsonLd = model.skipped ? null : {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    url: pageUrl,
    // What this list holds (the first 30), not every eligible event.
    numberOfItems: Math.min(model.eligible.length, 30),
    itemListElement: model.eligible.slice(0, 30).map((e, i) => ({
      "@type": "ListItem", position: i + 1, name: e.event_name,
      url: `${SITE_URL}/florida-events/${e.slug}`,
    })),
  };

  return (
    <main style={S.page} className="wf-page-canvas">
      <CommerceClickBeacon surface="florida_events_hub" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }} />
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} /> : null}
      <ReturnToWayfind style={S.back} />
      <div style={S.kicker}>Wayfind Events</div>
      <h1 style={S.h1}>Florida Events</h1>
      <p style={S.sub}>Plan <a style={S.link} href="/florida/this-weekend">this weekend in Florida</a>, city by city, or just <a style={S.link} href="/events/tampa/this-weekend">Tampa Bay</a> or <a style={S.link} href="/events/sarasota/this-weekend">Sarasota &amp; Bradenton</a>.{showJanuary && janYear ? <> Planning ahead? See <a style={S.link} href={JANUARY_PATH} data-january-link="">Florida events in January {janYear}</a>.</> : null}</p>
      {tourStops.length > 0 && (
        <section aria-label="Forrest Frank ticket dates">
          <h2 style={S.railTitle}>Forrest Frank ticket dates</h2>
          <p style={S.sub}>The July 2027 stadium shows have separate presales. General sale for both is scheduled for Friday, December 11, 2026, at 10 a.m. Eastern.</p>
          <ul>
            {tourStops.map(stop => <li key={stop.href}><a style={S.link} href={stop.href}>{stop.city} presales and concert details at {stop.venue}</a></li>)}
          </ul>
        </section>
      )}
      <p style={S.sub}>
        Every date here was checked against the organiser&rsquo;s own site. When an event has not
        announced its next edition, we say so rather than moving last year&rsquo;s date forward twelve months.
      </p>
      {/* The page a Weekend Picks notification opens. Owner, 2026-09-23: it had
          no Share at all, so the one surface built to be sent on was a dead end
          for sending. Same control and tone as the event pages' hero Share. */}
      <div style={S.shareRow}>
        <ShareButton
          url={pageShareUrl("/florida-events")}
          title="Florida Events"
          text="Florida events worth leaving home for, with every date checked. Found on Wayfind."
          label="Share"
          tone="dark"
          event="page_share"
          meta={{ surface: "florida_events_hub", placement: "header" }}
        />
      </div>

      {model.empty ? (
        <p style={S.sub}>{FLORIDA_EVENTS_HUB_EMPTY_COPY}</p>
      ) : null}

      {model.rails.map((rail) => (
        <section key={rail.key}>
          <div style={S.railTitle}>{rail.title}</div>
          {rail.subtitle ? <p style={S.railSub}>{rail.subtitle}</p> : null}
          {rail.cards.map((e) => (
            <a key={e.event_id} href={"/florida-events/" + e.slug} style={S.card}>
              <div style={S.imgWrap}>
                {cardImage(e)
                  ? <CardPhoto inLink src={cardImage(e)} alt="" style={S.img} fallbackCategory="events" />
                  : <div style={S.imgFallback} aria-hidden="true">{(e.short_title || e.event_name || "?").trim().charAt(0)}</div>}
                <span style={S.badge}>{dateRangeLabel(e)}</span>
              </div>
              <div style={S.cbody}>
                <p style={S.when}>{e.city}</p>
                <p style={S.t}>{e.event_name}</p>
                <p style={S.hook}>{e.card_hook}</p>
                <p style={S.meta}>
                  {eventCostSummary(e)}
                  {e.wayfind_verdict ? " · " + e.wayfind_verdict : ""}
                </p>
              </div>
            </a>
          ))}
        </section>
      ))}

      {/* Every eligible event, not just the eight per rail: the rails cap, so
          without this the rest were linked from the sitemap alone. */}
      {model.skipped ? null : <FloridaEventsDirectory events={model.eligible} today={siteTodayStr(now)} />}

      {/* 2026-12-15 (SEO engine, RSI iter 1): crawlable links to two Q1 2027 festivals
          that had no static link from this hub. Server rendered anchors, no client JS.
          Each drops out after its last day. Dates are from the organisers' own sites. */}
      {(() => {
        const upcoming2027 = [
          { href: "/florida-events/fellsmere-frog-leg-festival-2027", label: "Fellsmere Frog Leg Festival 2027", when: "Jan. 21 to 24, free entry and parking", last: "2027-01-24" },
          { href: "/florida-events/clewiston-sugar-festival-2027", label: "Clewiston Sugar Festival 2027", when: "March 12 to 13, free and family friendly", last: "2027-03-13" },
        ].filter((f) => today <= f.last);
        if (!upcoming2027.length) return null;
        return (
          <section aria-label="Upcoming 2027 Florida festivals" data-florida-events-2027-links="">
            <h2 style={S.railTitle}>Upcoming 2027 Florida festivals</h2>
            <ul style={{ margin: "0 0 6px", paddingLeft: 20 }}>
              {upcoming2027.map((f) => <li key={f.href}><a style={S.link} href={f.href}>{f.label}</a>: {f.when}</li>)}
            </ul>
          </section>
        );
      })()}

      <p style={S.foot} data-florida-events-links="">
        Planning around one of these? Explore{" "}
        {showNewYear ? <><a style={S.link} href={NYE_HUB_PATH}>New Year&rsquo;s Eve in Florida 2026</a>, </> : null}
        {showChristmas ? <><a style={S.link} href="/christmas-in-florida">Christmas in Florida</a>, </> : null}
        <a style={S.link} href="/florida/weekend">Florida weekend itineraries</a>,{" "}
        <a style={S.link} href="/grand-openings">Florida grand openings</a>,{" "}
        <a style={S.link} href="/why-locals-go">Why locals go</a>,{" "}
        <a style={S.link} href="/compare">Florida showdowns</a>,{" "}
        <a style={S.link} href="/plan-my-day">Plan my day</a>, or city guides for{" "}
        <a style={S.link} href="/guides/things-to-do-in-tampa-florida">Tampa</a>,{" "}
        <a style={S.link} href="/things-to-do/sarasota">Sarasota</a> and{" "}
        <a style={S.link} href="/guides/things-to-do-in-parrish-florida">Parrish</a>.
      </p>
      <p style={S.railSub}>
        Looking for a past date? <a href="/florida-events/past" style={S.link}>Browse past events by month and city</a>.
      </p>
    </main>
  );
}
