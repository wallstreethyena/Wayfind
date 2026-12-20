// /airports — every Florida airport Wayfind covers: rental cars, rides and how
// to get into town (owner, 2026-12-16). Data in lib/airports.js.
import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { AIRPORTS, airportGoHref, airportPath } from "../../lib/airports.js";
import { airportEditorial, airportDisplayCode } from "../../lib/airportEditorial.js";
import { REGIONAL_AIRPORT_GUIDES, regionalAirportPath } from "../../lib/airportRegionalGuides.js";
import { SITE_URL } from "../../lib/site";
import { styleHtml } from "../../lib/styleHtml.js";

export const revalidate = 86400;

const HERO = AIRPORTS.find((a) => a.code === "MCO").photo;
const TITLE = "Florida airport guides: food, drinks, hotels and getting around";
const DESCRIPTION = "Find food by terminal, compare airport hotels and car rentals, and get to the right curb at Tampa, Orlando, Miami and other Florida airports.";

export const metadata = {
  title: "Florida airport food, hotels and rental cars | Wayfind",
  description: DESCRIPTION,
  alternates: { canonical: SITE_URL + "/airports" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: SITE_URL + "/airports", images: [{ url: HERO.src, width: 1600, height: 900, alt: HERO.alt }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [HERO.src] },
};

const CSS = `
.wf-apx{max-width:980px;margin:0 auto;padding:22px 14px 60px;background:#0D1117;color:#E6EDF3;font-family:var(--wf-sans);line-height:1.6}
.wf-apx-k{margin:0;font-size:11.5px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;color:#7DD3FC}
.wf-apx h1{margin:6px 0 8px;font-size:clamp(26px,5.6vw,38px);line-height:1.15;font-weight:850;color:#fff}
.wf-apx-lede{margin:0 0 18px;font-size:16px;color:#CBD5E1;max-width:680px}
.wf-apx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;margin:0;padding:0;list-style:none}
.wf-apx-card{display:flex;flex-direction:column;border-radius:18px;overflow:hidden;border:1px solid rgba(148,163,184,.18);background:linear-gradient(180deg,rgba(23,32,46,.92),rgba(13,19,28,.96));min-width:0}
.wf-apx-ph{position:relative;display:block;aspect-ratio:16/10;background:#17202E}
.wf-apx-ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.wf-apx-ph small{position:absolute;right:8px;bottom:6px;font-size:10px;color:rgba(226,232,240,.85);text-shadow:0 1px 2px rgba(0,0,0,.6)}
.wf-apx-ph b{position:absolute;left:10px;top:10px;padding:3px 9px;border-radius:999px;background:rgba(13,17,23,.78);color:#7DD3FC;font-size:12.5px;font-weight:850;letter-spacing:.5px}
.wf-apx-body{display:flex;flex-direction:column;gap:6px;padding:14px;flex:1}
.wf-apx-body h2{margin:0;font-size:16.5px;line-height:1.25;font-weight:850}
.wf-apx-body h2 a{color:#F8FAFC;text-decoration:none}
.wf-apx-body p{margin:0;font-size:13.5px;color:#CBD5E1;flex:1}
.wf-apx-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.wf-apx-btn{display:inline-flex;align-items:center;justify-content:center;flex:1 1 auto;min-height:44px;padding:0 12px;border-radius:12px;font-size:13.5px;font-weight:850;text-decoration:none;white-space:nowrap}
.wf-apx-car{background:#38BDF8;color:#0D1117;border:1px solid #38BDF8}
.wf-apx-go{border:1px solid rgba(148,163,184,.35);color:#E2E8F0}
@media (max-width:560px){.wf-apx{padding:14px 10px 48px}}
`;

export default function Page() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    itemListElement: AIRPORTS.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: a.name, url: SITE_URL + airportPath(a) })),
  };
  return (
    <article className="wf-apx wf-page-canvas">
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ReturnToWayfind style={{ display: "inline-block", fontSize: 13, fontWeight: 700, color: "#8b93a1", textDecoration: "none", marginBottom: 12 }} />
      <p className="wf-apx-k">Visiting Florida</p>
      <h1>{TITLE}</h1>
      <div style={{ margin: "0 0 14px" }}>
        <ShareButton url={pageShareUrl("/airports")} title={TITLE} text="Flying into Florida? Eat by your gate, find an airport hotel, and see how to get into town. On Wayfind." label="Share" tone="dark" event="page_share" meta={{ surface: "airports_index", placement: "header" }} />
      </div>
      <p className="wf-apx-lede">Start with the airport code on your ticket. The guides show where to eat, get a rental car and meet your ride. Smaller airports and private terminals include operator-specific directions and the best verified fallback if food is limited.</p>
      <ul className="wf-apx-grid">
        {AIRPORTS.map((a, i) => (
          <li key={a.code} className="wf-apx-card">
            <a className="wf-apx-ph" href={airportPath(a)} aria-label={a.name}>
              <img src={a.photo.thumb} alt={a.photo.alt} width={720} height={450} loading={i < 2 ? "eager" : "lazy"} style={{ objectPosition: a.photo.position }} />
              <b>{airportDisplayCode(a.code)}</b>
              <small>Photo: {a.photo.credit} on Unsplash</small>
            </a>
            <div className="wf-apx-body">
              <h2><a href={airportPath(a)}>{a.short}</a></h2>
              <p>For {a.serves}.{airportEditorial(a.code)?.dining?.length ? " Food and drinks by terminal." : ""}</p>
              <div className="wf-apx-acts">
                {a.car ? <a className="wf-apx-btn wf-apx-car" href={airportGoHref("awin_rentcars", a.car, "airports_index", a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-car={a.code}>Compare rental cars</a> : null}
                <a className="wf-apx-btn wf-apx-go" href={airportPath(a)}>Airport guide</a>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <section aria-labelledby="additional-airports">
        <h2 id="additional-airports">More Florida passenger airports</h2>
        <p>Confirm service dates and terminal directions with the airline or operator, especially at a private terminal.</p>
        <ul className="wf-apx-grid">
          {REGIONAL_AIRPORT_GUIDES.map((a) => (
            <li key={a.code} className="wf-apx-card">
              <div className="wf-apx-body">
                <h2><a href={regionalAirportPath(a)}>{a.name} ({a.code})</a></h2>
                <p>{a.dining}</p>
                <div className="wf-apx-acts">
                  <a className="wf-apx-btn wf-apx-go" href={regionalAirportPath(a)}>Airport guide</a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
