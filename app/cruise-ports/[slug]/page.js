// /cruise-ports/<slug> — one Florida cruise port: airport to ship, parking,
// cruise lines, terminals, and a hotel for the night before (owner,
// 2026-12-22). Facts and sources live in lib/cruisePorts.js; every booking
// button goes through /api/commerce/go or /api/hotels/go. Locked by
// scripts/test-cruise-port-pages.mjs.
import { notFound } from "next/navigation";
import ReturnToWayfind from "../../components/ReturnToWayfind";
import PhotoCreditLink from "../../components/PhotoCreditLink";
import ShareButton from "../../components/ShareButton";
import { CRUISE_PORTS, CRUISE_PORTS_CHECKED_ON, cruisePortBySlug, cruisePortPath, portRideLabel } from "../../../lib/cruisePorts.js";
import { airportByCode, airportGoHref, airportPath } from "../../../lib/airports.js";
import { stayNearbyLink } from "../../../lib/stayNearby.js";
import { SITE_URL } from "../../../lib/site";
import { styleHtml } from "../../../lib/styleHtml.js";

export const revalidate = 86400;
export const dynamicParams = false;
export function generateStaticParams() { return CRUISE_PORTS.map((p) => ({ slug: p.slug })); }

function heading(p) {
  return `${p.name} cruise guide: getting there from the airport, parking and hotels`;
}

export function generateMetadata({ params }) {
  const p = cruisePortBySlug(params.slug);
  if (!p) return {};
  const url = `${SITE_URL}${cruisePortPath(p)}`;
  const title = `${p.name} cruise port: airport rides, parking and hotels | Wayfind`;
  const description = `Sailing from ${p.name}? How to get from the airport to your ship, where to park and what it costs, which lines sail, and hotels for the night before, checked against the port's own pages.`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: heading(p), description, url, type: "article", images: [{ url: p.photo.src, width: 1600, height: 900, alt: p.photo.alt }] },
    twitter: { card: "summary_large_image", title: heading(p), description, images: [p.photo.src] },
  };
}

const CSS = `
.wf-prt{max-width:860px;margin:0 auto;padding:18px 14px 60px;background:#0D1117;color:#E6EDF3;font-family:var(--wf-sans);line-height:1.6}
.wf-prt-back{display:inline-block;font-size:13px;font-weight:700;color:#8b93a1;text-decoration:none;margin:0 0 12px}
.wf-prt-hero{position:relative;border-radius:22px;overflow:hidden;aspect-ratio:16/9;min-height:220px;background:#17202E}
.wf-prt-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.wf-prt-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(13,17,23,0) 35%,rgba(13,17,23,.88))}
.wf-prt-cap{position:absolute;left:16px;right:16px;bottom:30px;z-index:1}
.wf-prt-k{margin:0;font-size:11.5px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;color:#5EEAD4}
.wf-prt h1{margin:4px 0 0;font-size:clamp(23px,5.2vw,33px);line-height:1.15;font-weight:850;color:#fff}
.wf-prt-credit{position:absolute;right:10px;bottom:8px;z-index:1;margin:0;font-size:10.5px;color:rgba(226,232,240,.78)}
.wf-prt-credit a{color:inherit;text-decoration:none}
.wf-prt-lede{margin:16px 0 4px;font-size:16px;color:#E2E8F0}
.wf-prt h2{margin:28px 0 8px;font-size:20px;font-weight:850;color:#fff}
.wf-prt h3{margin:16px 0 6px;font-size:16px;font-weight:800;color:#F1F5F9}
.wf-prt p{margin:0 0 10px}
.wf-prt-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0 0}
.wf-prt-fact{padding:12px 14px;border-radius:14px;background:rgba(23,32,46,.7);border:1px solid rgba(148,163,184,.14)}
.wf-prt-fact small{display:block;font-size:11.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:#94A3B8}
.wf-prt-fact b{font-size:15.5px;color:#F8FAFC}
.wf-prt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:14px 0 0}
.wf-prt-card{display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:16px;border:1px solid rgba(148,163,184,.18);background:linear-gradient(180deg,rgba(23,32,46,.92),rgba(13,19,28,.96));min-width:0}
.wf-prt-card b{font-size:15.5px;color:#F8FAFC}
.wf-prt-card small{font-size:12.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:#5EEAD4}
.wf-prt-card span{font-size:13.5px;color:#CBD5E1;flex:1}
.wf-prt-btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;margin-top:6px;padding:0 16px;border-radius:12px;font-size:14px;font-weight:850;text-decoration:none;background:#2DD4BF;color:#0D1117;border:1px solid #2DD4BF;text-align:center}
.wf-prt-btn.alt{background:#F97316;border-color:#F97316}
.wf-prt-btn.car{background:#38BDF8;border-color:#38BDF8}
.wf-prt-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 6px;padding:0;list-style:none}
.wf-prt-chips li{padding:4px 10px;border-radius:999px;background:rgba(148,163,184,.12);border:1px solid rgba(148,163,184,.2);font-size:12.5px;color:#E2E8F0}
.wf-prt-src{font-size:12px;color:#94A3B8}
.wf-prt-src a{color:#94A3B8}
.wf-prt-ways{display:grid;gap:10px;margin:10px 0 0;padding:0;list-style:none}
.wf-prt-ways li{padding:12px 14px;border-radius:14px;background:rgba(23,32,46,.7);border:1px solid rgba(148,163,184,.14)}
.wf-prt-ways b{display:block;color:#F1F5F9;font-size:14.5px}
.wf-prt-ways p{margin:2px 0 4px;font-size:14px;color:#CBD5E1}
.wf-prt-links{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0;padding:0;list-style:none}
.wf-prt-links a{display:inline-flex;align-items:center;min-height:42px;padding:0 14px;border-radius:12px;border:1px solid rgba(148,163,184,.3);color:#E2E8F0;font-size:13.5px;font-weight:750;text-decoration:none}
@media (max-width:560px){.wf-prt{padding:12px 10px 48px}.wf-prt-hero{border-radius:16px}.wf-prt-btn{width:100%}}
`;

const host = (u) => new URL(u).hostname.replace(/^www\./, "");

export default function Page({ params }) {
  const p = cruisePortBySlug(params.slug);
  if (!p) notFound();
  const surface = "cruise_port_page";
  const content = "port_" + p.slug.replace(/-/g, "_");
  const shareUrl = SITE_URL + cruisePortPath(p);
  const stay = stayNearbyLink({ surface: "cruise_port_stay", lat: p.lat, lng: p.lng, near: p.name, address: p.address, content });
  const carAirport = airportByCode(p.car.code);
  const others = CRUISE_PORTS.filter((x) => x.slug !== p.slug);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BoatTerminal", name: p.name, address: { "@type": "PostalAddress", addressLocality: p.city, addressRegion: "FL", addressCountry: "US" }, geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Florida cruise ports", item: SITE_URL + "/cruise-ports" },
        { "@type": "ListItem", position: 3, name: p.name, item: shareUrl },
      ] },
    ],
  };
  return (
    <article className="wf-prt wf-page-canvas" data-cruise-port={p.slug}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <a className="wf-prt-back" href="/cruise-ports">All Florida cruise ports</a>
      <div className="wf-prt-hero">
        <img src={p.photo.src} alt={p.photo.alt} width={1600} height={900} fetchPriority="high" style={{ objectPosition: p.photo.position }} />
        <div className="wf-prt-cap">
          <p className="wf-prt-k">Cruise port · {p.city}</p>
          <h1>{heading(p)}</h1>
        </div>
        <p className="wf-prt-credit">Photo: <PhotoCreditLink href={p.photo.creditHref}>{p.photo.credit} on Unsplash</PhotoCreditLink></p>
      </div>
      <p className="wf-prt-lede">{p.lede} Here is how to get from your flight to the ship, where to park, and where to stay the night before. Every detail comes from the port&apos;s or airport&apos;s own pages.</p>
      <div style={{ margin: "4px 0 10px" }}>
        <ShareButton url={shareUrl} title={heading(p)} text={`Sailing from ${p.name}? Airport rides, parking and hotels for the night before. On Wayfind.`} label="Share" tone="dark" event="page_share" meta={{ surface: "cruise_port_page", port: p.slug, placement: "header" }} />
      </div>

      <div className="wf-prt-facts">
        <div className="wf-prt-fact"><small>Parking</small><b>{p.parkingRate || "Prepay online"}</b></div>
        <div className="wf-prt-fact"><small>Cruise lines</small><b>{p.lines.list.length}</b></div>
        <div className="wf-prt-fact"><small>Fly into</small><b>{p.fromAirports.map((f) => f.code).join(" or ")}</b></div>
      </div>

      <div className="wf-prt-cards" aria-label="Ways to book">
        {p.rides.map((r) => {
          const l = portRideLabel(r, p);
          return (
            <div key={r.offer} className="wf-prt-card">
              <small>Ride to the ship · {l.brand}</small>
              <b>{l.title}</b>
              <span>{l.text}</span>
              <a className="wf-prt-btn" href={airportGoHref(r.provider, r.offer, surface, r.from || p.car.code)} target="_blank" rel="sponsored nofollow noopener" data-port-ride={r.provider}>{l.button}</a>
            </div>
          );
        })}
        {stay ? (
          <div className="wf-prt-card">
            <small>Hotels · the night before</small>
            <b>Hotels near {p.short}</b>
            <span>Flying in the day before your cruise? See hotels near the port on a map and pick one.</span>
            <a className="wf-prt-btn alt" href={stay.href} target="_blank" rel="sponsored nofollow noopener" data-port-stay={p.slug}>See hotels near the port</a>
          </div>
        ) : null}
        {carAirport ? (
          <div className="wf-prt-card">
            <small>Rental car · Rentcars</small>
            <b>Exploring before or after?</b>
            <span>Compare every rental company at {carAirport.short} side by side, then book with the one you pick.</span>
            <a className="wf-prt-btn car" href={airportGoHref("awin_rentcars", p.car.offer, surface, p.car.code)} target="_blank" rel="sponsored nofollow noopener" data-port-car={p.car.code}>Compare rental cars at {p.car.code}</a>
          </div>
        ) : null}
      </div>

      <h2>Getting from the airport to the ship</h2>
      {p.fromAirports.map((f) => {
        const a = airportByCode(f.code);
        return (
          <section key={f.code}>
            <h3>{a ? <a href={airportPath(a)} style={{ color: "inherit" }}>{a.short} ({f.code})</a> : (f.name || f.code)}</h3>
            <ul className="wf-prt-ways">
              {f.ways.map((w) => (
                <li key={w.mode}>
                  <b>{w.mode}</b>
                  <p>{w.detail}</p>
                  <span className="wf-prt-src">Source: <a href={w.source} rel="noopener nofollow" target="_blank">{host(w.source)}</a></span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <h2>Parking at {p.short}</h2>
      <p>{p.parking.summary}</p>
      <p className="wf-prt-src">Source: <a href={p.parking.source} rel="noopener nofollow" target="_blank">the port&apos;s parking page</a></p>

      <h2>Terminals</h2>
      <p>{p.terminals.summary}</p>
      <p className="wf-prt-src">Source: <a href={p.terminals.source} rel="noopener nofollow" target="_blank">{host(p.terminals.source)}</a></p>

      <h2>Cruise lines that sail from here</h2>
      <ul className="wf-prt-chips">{p.lines.list.map((c) => <li key={c}>{c}</li>)}</ul>
      <p className="wf-prt-src">Source: <a href={p.lines.source} rel="noopener nofollow" target="_blank">the port&apos;s cruise line list</a></p>

      <h2>Good to know</h2>
      <ul className="wf-prt-ways">
        {p.tips.map((t) => (
          <li key={t.detail}>
            <p>{t.detail}</p>
            <span className="wf-prt-src">Source: <a href={t.source} rel="noopener nofollow" target="_blank">{host(t.source)}</a></span>
          </li>
        ))}
      </ul>

      <h2>More Florida cruise ports</h2>
      <ul className="wf-prt-links">
        {others.map((o) => <li key={o.slug}><a href={cruisePortPath(o)}>{o.name}</a></li>)}
        <li><a href="/airports">Florida airport guides</a></li>
      </ul>

      <p className="wf-prt-src" style={{ marginTop: 26 }}>Checked against the port&apos;s and airports&apos; own pages on {new Date(CRUISE_PORTS_CHECKED_ON + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}. Ports change terminals, fares and parking, so check your cruise documents before you go.</p>
      <ReturnToWayfind style={{ display: "inline-block", marginTop: 14, fontSize: 13, fontWeight: 700, color: "#8b93a1", textDecoration: "none" }} />
    </article>
  );
}
