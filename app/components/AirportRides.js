// app/components/AirportRides.js — the "Flying in?" box: car rental and
// airport ride choices for the airports nearest a city, event or holiday page
// (owner, 2026-12-16). Server rendered, no client JS. Every button goes through
// our own /api/commerce/go with an opaque offer id (lib/airports.js); the route
// adds the partner tracking, refuses crawlers and records the click. Options,
// not orders: each airport lists its choices side by side. Not sticky.
import { airportGoHref, airportPath, rideLabel } from "../../lib/airports.js";
import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.wf-fly{margin:18px 14px 8px;padding:16px;border-radius:18px;border:1px solid rgba(56,189,248,.28);background:linear-gradient(135deg,rgba(56,189,248,.12),rgba(23,32,46,.66) 62%);min-width:0}
.wf-fly-k{margin:0 0 4px;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#38BDF8}
.wf-fly-t{margin:0;font-size:18px;font-weight:850;line-height:1.25;color:#F8FAFC}
.wf-fly-d{margin:5px 0 0;font-size:13.5px;line-height:1.45;color:#CBD5E1}
.wf-fly-list{display:grid;gap:10px;margin:12px 0 0;padding:0;list-style:none}
.wf-fly-ap{padding:12px;border-radius:14px;background:rgba(13,17,23,.55);border:1px solid rgba(148,163,184,.16);min-width:0}
.wf-fly-name{margin:0 0 8px;font-size:14.5px;font-weight:800;color:#F1F5F9;overflow-wrap:anywhere}
.wf-fly-name a{color:inherit;text-decoration:none}
.wf-fly-name span{color:#94A3B8;font-weight:700}
.wf-fly-acts{display:flex;flex-wrap:wrap;gap:8px}
.wf-fly-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border-radius:12px;font-size:13.5px;font-weight:850;text-decoration:none;white-space:nowrap}
.wf-fly-car{background:#38BDF8;color:#0D1117;border:1px solid #38BDF8}
.wf-fly-ride{background:transparent;color:#E0F2FE;border:1px solid rgba(56,189,248,.55)}
.wf-fly-guide{background:transparent;color:#CBD5E1;border:1px solid rgba(148,163,184,.3)}
.wf-fly-more{margin:10px 0 0;font-size:12.5px}
.wf-fly-more a{color:#7DD3FC;font-weight:700;text-decoration:none}
@media (max-width:560px){.wf-fly{margin:14px 10px 6px;padding:14px}.wf-fly-btn{flex:1 1 100%}}
`;

/**
 * @param {{ airports: Array<object>, surface: string, title?: string, sub?: string, kicker?: string, showAll?: boolean, style?: object }} props
 */
export default function AirportRides({ airports = [], surface, title, sub, kicker = "Flying in?", showAll = true, style }) {
  const list = (airports || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <section className="wf-fly" aria-label="Car rental and airport rides" data-airport-rides={surface} style={style}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <p className="wf-fly-k">{kicker}</p>
      <h2 className="wf-fly-t">{title || "Rent a car or book your ride from the airport"}</h2>
      <p className="wf-fly-d">{sub || "Pick the airport you land at. Compare rental cars from every company there, or book a ride before you fly."}</p>
      <ul className="wf-fly-list">
        {list.map((a) => (
          <li key={a.code} className="wf-fly-ap">
            <p className="wf-fly-name"><a href={airportPath(a)}>{a.short} <span>({a.code})</span></a></p>
            <div className="wf-fly-acts">
              {a.car ? <a className="wf-fly-btn wf-fly-car" href={airportGoHref("awin_rentcars", a.car, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-car={a.code}>Compare rental cars at {a.code}</a> : null}
              {a.rides.slice(0, 1).map((r) => (
                <a key={r.offer} className="wf-fly-btn wf-fly-ride" href={airportGoHref(r.provider, r.offer, surface, a.code)} target="_blank" rel="sponsored nofollow noopener" data-airport-ride={r.provider}>{rideLabel(r).button}</a>
              ))}
              <a className="wf-fly-btn wf-fly-guide" href={airportPath(a)}>Airport guide</a>
            </div>
          </li>
        ))}
      </ul>
      {showAll ? <p className="wf-fly-more"><a href="/airports">All Florida airports: rental cars, rides and getting around</a></p> : null}
    </section>
  );
}
