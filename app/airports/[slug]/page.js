// /airports/<slug> — one Florida airport: rent a car, book a ride, get out
// without a car, and where to stay (owner, 2026-12-16). Facts and sources live
// in lib/airports.js; every booking button goes through /api/commerce/go or
// /api/hotels/go. Locked by scripts/test-airport-pages.mjs.
import { notFound } from "next/navigation";
import ReturnToWayfind from "../../components/ReturnToWayfind";
import AirportRides from "../../components/AirportRides";
import PhotoCreditLink from "../../components/PhotoCreditLink";
import ShareButton from "../../components/ShareButton";
import { AIRPORTS, AIRPORTS_CHECKED_ON, airportBySlug, airportGoHref, airportPath, nearestAirports, rideLabel } from "../../../lib/airports.js";
import { stayNearbyLink } from "../../../lib/stayNearby.js";
import { SITE_URL } from "../../../lib/site";
import { siteTodayStr } from "../../../lib/siteTime";
import { styleHtml } from "../../../lib/styleHtml.js";

export const revalidate = 86400;
export const dynamicParams = false;
export function generateStaticParams() { return AIRPORTS.map((a) => ({ slug: a.slug })); }

function heading(a) {
  return `${a.city} airport (${a.code}): rental cars, rides and getting around`;
}

export function generateMetadata({ params }) {
  const a = airportBySlug(params.slug);
  if (!a) return {};
  const url = `${SITE_URL}${airportPath(a)}`;
  const title = `${a.short} (${a.code}) rental cars and rides | Wayfind`;
  const description = `Landing at ${a.name}? Where the rental counters are, how to get a ride or a train into town, and hotels near the airport, checked against the airport's own pages.`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: heading(a), description, url, type: "article", images: [{ url: a.photo.src, width: 1600, height: 900, alt: a.photo.alt }] },
    twitter: { card: "summary_large_image", title: heading(a), description, images: [a.photo.src] },
  };
}

const CSS = `
.wf-apt{max-width:860px;margin:0 auto;padding:18px 14px 60px;background:#0D1117;color:#E6EDF3;font-family:var(--wf-sans);line-height:1.6}
.wf-apt-back{display:inline-block;font-size:13px;font-weight:700;color:#8b93a1;text-decoration:none;margin:0 0 12px}
.wf-apt-hero{position:relative;border-radius:22px;overflow:hidden;aspect-ratio:16/9;min-height:220px;background:#17202E}
.wf-apt-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.wf-apt-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(13,17,23,0) 35%,rgba(13,17,23,.88))}
.wf-apt-cap{position:absolute;left:16px;right:16px;bottom:30px;z-index:1}
.wf-apt-k{margin:0;font-size:11.5px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;color:#7DD3FC}
.wf-apt h1{margin:4px 0 0;font-size:clamp(24px,5.4vw,34px);line-height:1.15;font-weight:850;color:#fff}
.wf-apt-credit{position:absolute;right:10px;bottom:8px;z-index:1;margin:0;font-size:10.5px;color:rgba(226,232,240,.78)}
.wf-apt-credit a{color:inherit;text-decoration:none}
.wf-apt-lede{margin:16px 0 4px;font-size:16px;color:#E2E8F0}
.wf-apt-note{margin:0;font-size:13px;color:#94A3B8}
.wf-apt h2{margin:28px 0 8px;font-size:20px;font-weight:850;color:#fff}
.wf-apt p{margin:0 0 10px}
.wf-apt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:14px 0 0}
.wf-apt-card{display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:16px;border:1px solid rgba(148,163,184,.18);background:linear-gradient(180deg,rgba(23,32,46,.92),rgba(13,19,28,.96));min-width:0}
.wf-apt-card b{font-size:15.5px;color:#F8FAFC}
.wf-apt-card small{font-size:12.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:#7DD3FC}
.wf-apt-card span{font-size:13.5px;color:#CBD5E1;flex:1}
.wf-apt-btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;margin-top:6px;padding:0 16px;border-radius:12px;font-size:14px;font-weight:850;text-decoration:none;background:#38BDF8;color:#0D1117;border:1px solid #38BDF8}
.wf-apt-btn.alt{background:#F97316;border-color:#F97316}
.wf-apt-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 6px;padding:0;list-style:none}
.wf-apt-chips li{padding:4px 10px;border-radius:999px;background:rgba(148,163,184,.12);border:1px solid rgba(148,163,184,.2);font-size:12.5px;color:#E2E8F0}
.wf-apt-src{font-size:12px;color:#94A3B8}
.wf-apt-src a{color:#94A3B8}
.wf-apt-ways{display:grid;gap:10px;margin:10px 0 0;padding:0;list-style:none}
.wf-apt-ways li{padding:12px 14px;border-radius:14px;background:rgba(23,32,46,.7);border:1px solid rgba(148,163,184,.14)}
.wf-apt-ways b{display:block;color:#F1F5F9;font-size:14.5px}
.wf-apt-ways p{margin:2px 0 4px;font-size:14px;color:#CBD5E1}
.wf-apt-links{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0;padding:0;list-style:none}
.wf-apt-links a{display:inline-flex;align-items:center;min-height:42px;padding:0 14px;border-radius:12px;border:1px solid rgba(148,163,184,.3);color:#E2E8F0;font-size:13.5px;font-weight:750;text-decoration:none}
@media (max-width:560px){.wf-apt{padding:12px 10px 48px}.wf-apt-hero{border-radius:16px}.wf-apt-btn{width:100%}}
`;

export default function Page({ params }) {
  const a = airportBySlug(params.slug);
  if (!a) notFound();
  const today = siteTodayStr();
  const surface = "airport_page";
  const shareUrl = SITE_URL + airportPath(a);
  const stay = stayNearbyLink({ surface: "airport_stay", lat: a.lat, lng: a.lng, address: `${a.name}, ${a.city}, FL`, content: "airport_" + a.code.toLowerCase() });
  const nearby = nearestAirports(a.lat, a.lng, { max: 3, withinMiles: 120 }).filter((x) => x.code !== a.code);
  const seasonal = [
    today <= "2026-12-25" ? { label: "Christmas in Florida", href: "/christmas-in-florida" } : null,
    today <= "2027-01-01" ? { label: "New Year's Eve in Florida", href: "/new-years-in-florida" } : null,
    { label: "This weekend in Florida", href: "/florida/this-weekend" },
  ].filter(Boolean);
  const url = `${SITE_URL}${airportPath(a)}`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Airport", name: a.name, iataCode: a.code === "PBI" ? undefined : a.code, address: { "@type": "PostalAddress", addressLocality: a.city, addressRegion: "FL", addressCountry: "US" }, geo: { "@type": "GeoCoordinates", latitude: a.lat, longitude: a.lng } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Florida airports", item: SITE_URL + "/airports" },
        { "@type": "ListItem", position: 3, name: a.short, item: url },
      ] },
    ],
  };
  return (
    <article className="wf-apt wf-page-canvas" data-airport={a.code}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <a className="wf-apt-back" href="/airports">All Florida airports</a>
      <div className="wf-apt-hero">
        <img src={a.photo.src} alt={a.photo.alt} width={1600} height={900} fetchPriority="high" style={{ objectPosition: a.photo.position }} />
        <div className="wf-apt-cap">
          <p className="wf-apt-k">{a.name} · {a.code}</p>
          <h1>{heading(a)}</h1>
        </div>
        <p className="wf-apt-credit">Photo: <PhotoCreditLink href={a.photo.creditHref}>{a.photo.credit} on Unsplash</PhotoCreditLink></p>
      </div>
      <p className="wf-apt-lede">Flying into {a.serves}? Here is how to get going: rent a car, book a ride, or take the train or bus. Every detail below comes from the airport&apos;s own pages.</p>
      <div style={{ margin: "4px 0 10px" }}>
        <ShareButton url={shareUrl} title={heading(a)} text={`Landing at ${a.short} (${a.code})? Rental cars, rides and getting into town. On Wayfind.`} label="Share" tone="dark" event="page_share" meta={{ surface: "airport_page", airport: a.code, placement: "header" }} />
      </div>
      {a.codeNote ? <p className="wf-apt-note">{a.codeNote}</p> : null}

      <div className="wf-apt-cards" aria-label="Ways to book">
        {a.car ? (
          <div className="wf-apt-card">
            <small>Rental car · Rentcars</small>
            <b>Compare every rental company at {a.code}</b>
            <span>See prices from the companies at this airport side by side, then book with the one you pick.</span>
            <a className="wf-apt-btn" href={airportGoHref("awin_rentcars", a.car, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-car={a.code}>Compare rental cars at {a.code}</a>
          </div>
        ) : null}
        {a.rides.map((r) => {
          const l = rideLabel(r);
          return (
            <div key={r.offer} className="wf-apt-card">
              <small>Airport ride · {l.brand}</small>
              <b>{l.title}</b>
              <span>{r.provider === "kiwitaxi" ? "Pick your hotel or address, see the price before you book, and a driver meets your flight." : "A driver tracks your flight and meets you when you land. Book before you fly."}</span>
              <a className="wf-apt-btn" href={airportGoHref(r.provider, r.offer, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-ride={r.provider}>{l.button}</a>
            </div>
          );
        })}
        {stay ? (
          <div className="wf-apt-card">
            <small>Hotels · near the airport</small>
            <b>Hotels near {a.short}</b>
            <span>Landing late or flying out early? See hotels around the airport on a map and pick one.</span>
            <a className="wf-apt-btn alt" href={stay.href} target="_blank" rel="sponsored nofollow noopener" data-airport-stay={a.code}>See hotels near {a.code}</a>
          </div>
        ) : null}
      </div>

      <h2>Rental cars at {a.code}</h2>
      <p>{a.rental.summary}</p>
      {a.rental.companies.length ? (
        <>
          <p className="wf-apt-src" style={{ margin: "8px 0 0" }}>Companies the airport lists:</p>
          <ul className="wf-apt-chips">{a.rental.companies.map((c) => <li key={c}>{c}</li>)}</ul>
        </>
      ) : null}
      <p className="wf-apt-src">Source: <a href={a.rental.source} rel="noopener nofollow" target="_blank">the airport&apos;s rental car page</a></p>

      <h2>Getting out of the airport without a car</h2>
      <ul className="wf-apt-ways">
        {a.ways.map((w) => (
          <li key={w.mode}>
            <b>{w.mode}</b>
            <p>{w.detail}</p>
            <span className="wf-apt-src">Source: <a href={w.source} rel="noopener nofollow" target="_blank">{new URL(w.source).hostname.replace(/^www\./, "")}</a></span>
          </li>
        ))}
      </ul>

      {a.towns.length || seasonal.length ? (
        <>
          <h2>Once you land</h2>
          <ul className="wf-apt-links">
            {[...a.towns, ...seasonal].map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
          </ul>
        </>
      ) : null}

      {nearby.length ? (
        <AirportRides airports={nearby} surface="airport_page_nearby" kicker="Other airports nearby" title="Compare the airports close by" sub="Fares and rental prices can differ a lot between airports a short drive apart." showAll={false} style={{ margin: "28px 0 0" }} />
      ) : null}

      <p className="wf-apt-src" style={{ marginTop: 26 }}>Checked against the airport&apos;s own pages on {new Date(AIRPORTS_CHECKED_ON + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}. Airports change pickup spots and fares, so check the signs when you land.</p>
      <ReturnToWayfind style={{ display: "inline-block", marginTop: 14, fontSize: 13, fontWeight: 700, color: "#8b93a1", textDecoration: "none" }} />
    </article>
  );
}
