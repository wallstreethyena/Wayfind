// v5.30 — Florida destination hubs (SEO audit items 9-12). One indexable,
// server-rendered page per town: the honest TOWN_PROFILES content that used
// to be buried inside the Sarasota culture page, PLUS live ranked listings
// (real places with ratings and review counts in the initial HTML — not
// after geolocation or JS). Every CTA deep-links the exact place with its
// town, so location intent survives the jump into the app.
import { placePath } from "../../../lib/placePaths.js";
import { notFound } from "next/navigation";
import { TOWN_PROFILES } from "../../../lib/cultureNotes";
import { TOWN_HUBS } from "../../../lib/cultureHubs";
import { rankedFor, whyLine, LANDING_CITIES, landingPair } from "../../../lib/landing";
import { SITE_URL } from "../../../lib/site";
import { pageShareUrl } from "../../../lib/pageShareUrl";
import IconicPlaceCard from "../../components/IconicPlaceCard";
import RailHeading from "../../components/RailHeading.js";
import { RailDots } from "../../components/RailCard.js";
import ShareButton from "../../components/ShareButton";
import { WF_PLACE_CARD_CSS } from "../../components/css";
// SEO recovery (2026-09-23) — see lib/landing.js's own import of this for the
// full rationale. Same durable-eligible set the sitemap uses; async, fail-soft.
import { listIndexedIds } from "../../../lib/placeIndex.js";
import { selectEligiblePlaceLinks } from "../../../lib/hubPlaceLinks.js";
import { styleHtml } from "../../../lib/styleHtml.js";
import NewsletterSignup from "../../components/NewsletterSignup";
import AirportRides from "../../components/AirportRides";
import { airportByCode } from "../../../lib/airports.js";
import { regionForCity } from "../../../lib/newsletter.js";
import { townTopListLd } from "../../../lib/townHubSchema.js";
import { nyeRegionCrossLinkFor } from "../../../lib/newYearsEve.js";
import { siteTodayStr } from "../../../lib/siteTime";

export const revalidate = 86400;
export const dynamicParams = false;

const KEY_BY_SLUG = Object.fromEntries(Object.entries(TOWN_HUBS).map(([k, slug]) => [slug, k]));

export function generateStaticParams() { return Object.values(TOWN_HUBS).map((town) => ({ town })); }

// Cannibalization consolidation (2026-12-07): /things-to-do/<town> is the
// canonical merit-ranked "Things to Do" directory; /florida/<town> owns the
// distinct neighborhood overview & local tips intent so the two URLs do not
// fight for the exact same head keyword. Both stay under the 60/155 budget for
// every current TOWN_HUBS town (longest: "Anna Maria Island").
export async function generateMetadata({ params }) {
  const t = TOWN_PROFILES[KEY_BY_SLUG[params.town]];
  if (!t) return { title: "Not found" };
  const url = `${SITE_URL}/florida/${params.town}`;
  const title = `${t.title}, FL Neighborhood Guide & Local Picks`;
  const longDescription = `${t.tag}. Local neighborhood overview, tips, and top-rated places in ${t.title}, FL ranked on merit. Rankings are never for sale.`;
  const shortDescription = `${t.tag}. Local neighborhood overview and top-rated picks in ${t.title}, FL, ranked on merit.`;
  const description = longDescription.length <= 155 ? longDescription : shortDescription;
  // THE SHARE-CARD RULE: a card unique to this page, never the homepage art.
  const ogImg = `${SITE_URL}/api/og?t=${encodeURIComponent(t.title + ", Florida Local Guide")}&loc=${encodeURIComponent(t.title)}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: "Wayfind", type: "article", images: [{ url: ogImg, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [ogImg] } };
}

const S = {
  page: { maxWidth: 760, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.6 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#CBD5E1" },
  h1: { fontSize: 30, lineHeight: 1.2, margin: "10px 0 6px", fontWeight: 800, color: "#FFFFFF" },
  tag: { fontSize: 15, color: "#8B949E", margin: "0 0 12px" },
  one: { fontSize: 15.5, color: "#E6EDF3", background: "#161B22", borderRadius: 12, padding: "12px 14px", margin: "0 0 18px" },
  h2: { fontSize: 21, fontWeight: 800, color: "#FFFFFF", margin: "26px 0 8px" },
  p: { fontSize: 14.5, color: "#C9D1D9", margin: "0 0 10px" },
  card: { background: "#161B22", borderRadius: 12, padding: "12px 14px", margin: "0 0 10px" },
  name: { fontSize: 15.5, fontWeight: 800, color: "#FFFFFF", margin: 0 },
  story: { fontSize: 13.5, color: "#C9D1D9", margin: "4px 0 8px" },
  open: { display: "inline-block", fontSize: 12.5, fontWeight: 800, color: "#CBD5E1", textDecoration: "none" },
  mistake: { fontSize: 13, color: "#E8B84B", margin: "6px 0 0" },
  links: { fontSize: 14, color: "#C9D1D9", margin: "10px 0 0" },
  a: { color: "#CBD5E1", fontWeight: 700, textDecoration: "none" },
  disclosure: { fontSize: 12, color: "#8B949E", background: "#161B22", borderRadius: 10, padding: "10px 12px", margin: "22px 0 0" },
};

const appUrl = (q) => "/?q=" + encodeURIComponent(q);
const SECTIONS = [["todo", "Things to do"], ["food", "Food & drink"], ["night", "Tonight"], ["beach", "Beaches & outdoors"], ["shop", "Shopping"], ["stays", "Where to stay"], ["events", "Events & seasons"]];

export default async function Page({ params }) {
  const key = KEY_BY_SLUG[params.town];
  const t = TOWN_PROFILES[key];
  // v5.76: hard 404 instead of a 200-status empty body. dynamicParams=false
  // already 404s slugs outside generateStaticParams; this covers the residual
  // in-params-but-no-profile edge so an unknown town never renders blank.
  if (!t) notFound();
  // Live top-rated list, rendered into the initial HTML (fails soft to the
  // editorial content alone if the upstream search is unavailable).
  const top = (await rankedFor("things-to-do", params.town).catch(() => null)) || [];
  const topTen = top.slice(0, 10);
  const inLanding = !!LANDING_CITIES[params.town];
  // Task A (SEO recovery) — same durable-eligible set the sitemap lists,
  // narrowed to ids actually shown in topTen above. Card hrefs (appUrl,
  // /?q=) are untouched. Empty on any Supabase hiccup (fail-soft) or when
  // nothing in this list is eligible.
  const eligiblePlaceIds = topTen.length ? new Set(await listIndexedIds(500, { fetchInit: { next: { revalidate: 86400 } } })) : new Set();
  const { ids: placeNavIds, names: placeNavNames } = selectEligiblePlaceLinks(topTen, eligiblePlaceIds);
  const nearby = Object.entries(TOWN_HUBS).filter(([k]) => k !== key);
  const nyeLink = nyeRegionCrossLinkFor(params.town, siteTodayStr());
  return (
    <main style={S.page} className="wf-page-canvas">
      <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL }, { "@type": "ListItem", position: 2, name: "Florida guides", item: SITE_URL + "/guides" }, { "@type": "ListItem", position: 3, name: t.title, item: SITE_URL + "/florida/" + params.town }] }) }} />
      {topTen.length >= 3 ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(townTopListLd(t.title, topTen, placeNavIds)) }} /> : null}
      <div style={S.kicker}>Wayfind · Florida destinations</div>
      <h1 style={S.h1}>Things to do in {t.title}, Florida</h1>
      <p style={S.tag}>{t.tag}</p>
      <div style={{ margin: "0 0 16px" }}>
        <ShareButton
          url={pageShareUrl("/florida/" + params.town)}
          title={`${t.title}, Florida`}
          text={`${t.title}, Florida: the one thing to do and the top-rated places. On Wayfind.`}
          label="Share"
          tone="dark"
          event="page_share"
          meta={{ surface: "florida_town", town: params.town, placement: "header" }}
        />
      </div>
      <p style={S.one}><b style={{ color: "#F2C14E" }}>⭐ The one thing:</b> {t.one}</p>

      {topTen.length >= 3 ? (
        <>
          <RailHeading title="The top-rated places" />
          <p style={S.p}>Ranked by rating and review volume with Wayfind&apos;s junk filter. Rankings are never for sale. Tap any pick for live hours and the full list on GoWayfind.com.</p>
          <ul className="wf-place-card-list wf-rail" data-rail={`florida-${params.town}`} role="region" aria-label={`Top-rated places in ${t.title}`} style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {topTen.map((p, i) => {
            const why = whyLine(p, "spot");
            return (
              <li className="wf-place-card-slot" key={p.id || i}>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  <IconicPlaceCard place={{ ...p, cardCategory: "Florida pick" }} rank={i + 1}
                    href={appUrl(`${p.name} ${t.title} FL`)} editorial={why || null} editorialTier="known" surface="florida_town" />
                </ul>
              </li>
            );
          })}
          </ul>
          {topTen.length > 1 ? <RailDots railId={`florida-${params.town}`} count={topTen.length} /> : null}
          {placeNavIds.length ? (
            <nav aria-label="Place pages in this list" style={{ margin: "10px 0 0" }}>
              <p style={S.links}><b style={{ color: "#FFFFFF" }}>Place pages in this list:</b>{" "}
                {placeNavIds.map((id, i) => (
                  <span key={id}>
                    <a style={S.a} href={placePath(id)}>{placeNavNames.get(id)}</a>
                    {i < placeNavIds.length - 1 ? " · " : ""}
                  </span>
                ))}
              </p>
            </nav>
          ) : null}
        </>
      ) : null}

      {SECTIONS.map(([ck, cl]) => { const sec = t[ck]; if (!sec || !sec.line) return null; return (
        <section key={ck}>
          <h2 style={S.h2}>{cl}</h2>
          <p style={S.p}>{sec.line}</p>
          {sec.event && Date.now() < Date.parse(sec.event.endsAt) ? (
            <div style={S.card}>
              <p style={S.name}><a href={sec.event.href} style={S.a}>{sec.event.name}</a></p>
              <p style={S.story}>{sec.event.story}</p>
            </div>
          ) : null}
          {Array.isArray(sec.items) ? sec.items.map((x, i) => (
            <div key={i} style={S.card}>
              <p style={S.name}>{x.name}</p>
              <p style={S.story}>{x.story}</p>
              <a style={S.open} href={appUrl(x.place || x.query || `${x.name} ${t.title} FL`)}>Open in Wayfind ›</a>
            </div>
          )) : null}
          {sec.mistake ? <p style={S.mistake}>Common mistake: {sec.mistake}</p> : null}
        </section>
      ); })}

      {inLanding ? (
        <p style={S.links}><b style={{ color: "#FFFFFF" }}>Ranked lists for {t.title}:</b>{" "}
          <a style={S.a} href={`/things-to-do/${params.town}`}>Things to do</a> · <a style={S.a} href={`/restaurants/${params.town}`}>Restaurants</a> · {landingPair("beaches", params.town) ? <a style={S.a} href={`/beaches/${params.town}`}>Beaches</a> : <a style={S.a} href="/best-beaches/manatee-sarasota">Nearby beaches</a>} · <a style={S.a} href={`/nightlife/${params.town}`}>Nightlife</a>
        </p>
      ) : null}
      <p style={S.links}><b style={{ color: "#FFFFFF" }}>Nearby:</b>{" "}
        {nearby.map(([k, slug], i) => (<span key={slug}><a style={S.a} href={`/florida/${slug}`}>{TOWN_PROFILES[k].title}</a>{i < nearby.length - 1 ? " · " : ""}</span>))}
        {" "}· <a style={S.a} href="/culture/sarasota">Sarasota &amp; the Cultural Coast</a>
      </p>
      <p style={S.links} data-town-hub-links=""><b style={{ color: "#FFFFFF" }}>More Florida guides:</b>{" "}
        <a style={S.a} href="/why-locals-go">Why locals go</a> · <a style={S.a} href="/florida/this-weekend">This weekend in Florida</a> · <a style={S.a} href="/compare">Florida showdowns</a>
        {nyeLink ? <> · <a style={S.a} href={nyeLink.href} data-town-nye-region={nyeLink.id}>{nyeLink.label}</a></> : null}
      </p>
      {/* Flying in? (owner 2026-12-16): every town hub sits between SRQ and TPA. */}
      <AirportRides airports={(t.metro === "tampa" ? ["TPA", "SRQ"] : ["SRQ", "TPA"]).map(airportByCode)} surface="town_page_airports" title={"Flying in to visit " + t.title + "?"} style={{ margin: "18px 0 22px" }} />
      <NewsletterSignup source="town" region={regionForCity(params.town)} back={`/florida/${params.town}`} style={{ padding: 0 }} />
      <div style={S.disclosure}>Researched from local sources, official venue information, and verified visitor data. Listings rank on merit — see <a style={S.a} href="/how-wayfind-ranks">how Wayfind ranks</a> and our <a style={S.a} href="/editorial-policy">editorial policy</a>.</div>
    </main>
  );
}
