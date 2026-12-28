// /cruise-ports — Florida's four big cruise ports: airport to ship, parking and
// hotels for the night before (owner, 2026-12-22). Data in lib/cruisePorts.js.
import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { CRUISE_PORTS, cruisePortPath } from "../../lib/cruisePorts.js";
import { SITE_URL } from "../../lib/site";
import { styleHtml } from "../../lib/styleHtml.js";

export const revalidate = 86400;

const HERO = CRUISE_PORTS.find((p) => p.slug === "portmiami").photo;
const TITLE = "Florida cruise ports: airport rides, parking and hotels";
const DESCRIPTION = "Sailing from PortMiami, Port Canaveral, Port Everglades or Port Tampa Bay? How to get from the airport to your ship, parking prices, which lines sail and hotels for the night before, checked against each port's own pages.";

export const metadata = {
  title: "Florida cruise ports: airport rides, parking and hotels | Wayfind",
  description: DESCRIPTION,
  alternates: { canonical: SITE_URL + "/cruise-ports" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: SITE_URL + "/cruise-ports", images: [{ url: HERO.src, width: 1600, height: 900, alt: HERO.alt }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [HERO.src] },
};

const CSS = `
.wf-ptx{max-width:980px;margin:0 auto;padding:22px 14px 60px;background:#0D1117;color:#E6EDF3;font-family:var(--wf-sans);line-height:1.6}
.wf-ptx-k{margin:0;font-size:11.5px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;color:#5EEAD4}
.wf-ptx h1{margin:6px 0 8px;font-size:clamp(26px,5.6vw,38px);line-height:1.15;font-weight:850;color:#fff}
.wf-ptx-lede{margin:0 0 18px;font-size:16px;color:#CBD5E1;max-width:680px}
.wf-ptx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;margin:0;padding:0;list-style:none}
.wf-ptx-card{display:flex;flex-direction:column;border-radius:18px;overflow:hidden;border:1px solid rgba(148,163,184,.18);background:linear-gradient(180deg,rgba(23,32,46,.92),rgba(13,19,28,.96));min-width:0}
.wf-ptx-ph{position:relative;display:block;aspect-ratio:16/10;background:#17202E}
.wf-ptx-ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.wf-ptx-ph small{position:absolute;right:8px;bottom:6px;font-size:10px;color:rgba(226,232,240,.85);text-shadow:0 1px 2px rgba(0,0,0,.6)}
.wf-ptx-body{display:flex;flex-direction:column;gap:6px;padding:14px;flex:1}
.wf-ptx-body h2{margin:0;font-size:17px;line-height:1.25;font-weight:850}
.wf-ptx-body h2 a{color:#F8FAFC;text-decoration:none}
.wf-ptx-body p{margin:0;font-size:13.5px;color:#CBD5E1;flex:1}
.wf-ptx-meta{font-size:12.5px;color:#94A3B8}
.wf-ptx-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:8px;padding:0 12px;border-radius:12px;font-size:13.5px;font-weight:850;text-decoration:none;background:#2DD4BF;color:#0D1117}
.wf-ptx-more{margin:22px 0 0;font-size:14px}
.wf-ptx-more a{color:#7DD3FC;font-weight:700;text-decoration:none}
@media (max-width:560px){.wf-ptx{padding:14px 10px 48px}}
`;

export default function Page() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    itemListElement: CRUISE_PORTS.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: SITE_URL + cruisePortPath(p) })),
  };
  return (
    <article className="wf-ptx wf-page-canvas">
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ReturnToWayfind style={{ display: "inline-block", fontSize: 13, fontWeight: 700, color: "#8b93a1", textDecoration: "none", marginBottom: 12 }} />
      <p className="wf-ptx-k">Visiting Florida</p>
      <h1>{TITLE}</h1>
      <div style={{ margin: "0 0 14px" }}>
        <ShareButton url={pageShareUrl("/cruise-ports")} title={TITLE} text="Sailing from Florida? Airport rides, parking and hotels for PortMiami, Port Canaveral, Port Everglades and Port Tampa Bay. On Wayfind." label="Share" tone="dark" event="page_share" meta={{ surface: "cruise_ports_index", placement: "header" }} />
      </div>
      <p className="wf-ptx-lede">Pick the port your ship leaves from. Each guide shows how to get there from the airport, where to park and what it costs, and hotels near the port for the night before, all from the port&apos;s own pages.</p>
      <ul className="wf-ptx-grid">
        {CRUISE_PORTS.map((p, i) => (
          <li key={p.slug} className="wf-ptx-card">
            <a className="wf-ptx-ph" href={cruisePortPath(p)} aria-label={p.name}>
              <img src={p.photo.thumb} alt={p.photo.alt} width={720} height={450} loading={i < 2 ? "eager" : "lazy"} style={{ objectPosition: p.photo.position }} />
              <small>Photo: {p.photo.credit} on Unsplash</small>
            </a>
            <div className="wf-ptx-body">
              <h2><a href={cruisePortPath(p)}>{p.name}</a></h2>
              <p>{p.lede}</p>
              <span className="wf-ptx-meta">{p.lines.list.length} cruise lines · parking {p.parkingRate || "prepaid online"} · fly into {p.fromAirports.map((f) => f.code).join(" or ")}</span>
              <a className="wf-ptx-btn" href={cruisePortPath(p)}>Port guide</a>
            </div>
          </li>
        ))}
      </ul>
      <p className="wf-ptx-more"><a href="/airports">Florida airport guides: rental cars, rides and getting around</a></p>
    </article>
  );
}
