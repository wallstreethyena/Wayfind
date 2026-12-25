import { styleHtml } from "../../lib/styleHtml.js";
import { nyeExperiences, nyeHotelLinks } from "../../lib/newYearsEveBooking.js";

// The "Book the rest of your New Year's Eve" box (lib/newYearsEveBooking.js):
// a hotel search for the night of Dec 31 per area and evening experiences to
// book. Server rendered, no JS. Its own navy and gold frame, so it reads the
// same on the hub's dark sky and on the light area pages. Phone first: the
// experiences are one swipeable row, every button is at least 44px tall.
const CSS = `
.nyb{margin:28px 0 8px;padding:18px 16px 20px;border:1.5px solid #D9AE5F;border-radius:18px;background:radial-gradient(ellipse at 100% 0%,rgba(233,194,122,.12),transparent 60%),linear-gradient(165deg,#141a33,#0b0f22);color:#F4F1E8;box-shadow:0 12px 28px rgba(0,0,0,.35)}
.nyb h2{font-size:21px;line-height:1.25;margin:0 0 4px;color:#FFF6E8}
.nyb-sub{font-size:14px;line-height:1.5;margin:0 0 14px;color:#D8DCF0}
.nyb h3{font-size:16px;margin:16px 0 8px;color:#F6DEA6}
.nyb-hotels{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0;padding:0;list-style:none}
.nyb-hotels:has(> li:only-child){grid-template-columns:1fr}
.nyb-hotels a{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:6px;height:100%;min-height:48px;padding:8px 12px;border:1.5px solid #E9C27A;border-radius:12px;background:linear-gradient(180deg,#FFEBB8,#E9C27A);color:#171717;font-weight:800;font-size:14.5px;line-height:1.25;text-decoration:none}
.nyb-hotels small{display:block;font-weight:600;font-size:12px;color:#3a3324}
.nyb-row{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;margin:0 -16px;padding:2px 16px 6px;list-style:none;scrollbar-width:none}
.nyb-row::-webkit-scrollbar{display:none}
.nyb-card{flex:0 0 min(78vw,270px);scroll-snap-align:start;display:flex;flex-direction:column;border:1.5px solid #D9AE5F;border-radius:14px;overflow:hidden;background:#0D0D0D}
.nyb-photo{position:relative;aspect-ratio:3/2;background:#1C1C1C}
.nyb-photo img{display:block;width:100%;height:100%;object-fit:cover}
.nyb-credit{position:absolute;right:6px;bottom:6px;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.62);color:#fff;font-size:10.5px;line-height:1.3}
.nyb-body{display:flex;flex-direction:column;gap:6px;padding:12px;flex:1}
.nyb-body h4{font-size:15.5px;line-height:1.3;margin:0;color:#FFFFFF}
.nyb-meta{font-size:13px;color:#C9CDE4;margin:0}
.nyb-pitch{font-size:13.5px;line-height:1.45;color:#E3E6F5;margin:0;flex:1}
.nyb-buy{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:48px;margin-top:4px;padding:8px 12px;border-radius:12px;background:linear-gradient(180deg,#FFEBB8,#E9C27A);color:#171717;font-weight:800;font-size:15px;text-decoration:none}
.nyb-buy span{font-weight:700;font-size:13px}
.nyb a:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.nyb-note{font-size:12px;line-height:1.45;color:#AEB3CF;margin:12px 0 0}
@media(min-width:900px){.nyb{padding:22px 22px 24px}.nyb-row{margin:0;padding:2px 0 6px}}
`;

/**
 * regions: the region ids to offer a hotel search for (an area page passes its
 * own). experiences: { region, topic } filter for the experience row.
 */
export default function NewYearsBookNight({ regions = [], region = null, topic = null, today, year = 2026, heading = "Book the rest of your New Year's Eve", id = "nye-book-night" }) {
  const hotels = nyeHotelLinks(region ? [region] : regions, { today, year });
  const experiences = nyeExperiences({ region, topic, max: 6 });
  if (!hotels.length && !experiences.length) return null;
  return (
    <section className="nyb" id={id} aria-labelledby={id + "-h"} data-nye-book-night="">
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <h2 id={id + "-h"}>{heading}</h2>
      <p className="nyb-sub">Hotels near the fireworks go fast for the night of Dec 31. Lock in your room, then add a sunset cruise or an evening outing before the countdown.</p>
      {hotels.length ? <>
        <h3>Stay the night: Dec 31 to Jan 1</h3>
        <ul className="nyb-hotels">
          {hotels.map((h) => (
            <li key={h.id}>
              <a href={h.href} rel="sponsored nofollow noopener" target="_blank" data-nye-hotel={h.id} aria-label={`Hotels in ${h.place} for the night of Dec 31 (opens a new tab)`}>
                <span>{h.place}<small>Hotels, Dec 31</small></span><span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
        {hotels.some((h) => h.homes) ? <>
          <h3>Or a whole home on Vrbo</h3>
          <ul className="nyb-hotels">
            {hotels.filter((h) => h.homes).map((h) => (
              <li key={h.id}>
                <a href={h.homes.href} rel="sponsored nofollow" data-nye-vrbo={h.id} aria-label={`Vrbo vacation homes around ${h.homes.market || h.place}`}>
                  <span>{h.homes.market || h.place}<small>Vrbo homes</small></span><span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </> : null}
      </> : null}
      {experiences.length ? <>
        <h3>Before midnight: evening experiences to book</h3>
        <ul className="nyb-row">
          {experiences.map((x) => (
            <li key={x.key} className="nyb-card" data-nye-experience={x.id}>
              {x.image ? (
                <div className="nyb-photo">
                  <img src={x.image.src} alt={x.image.alt} width={x.image.width || 720} height={x.image.height || 480} loading="lazy" decoding="async" />
                  <span className="nyb-credit">Photo: Viator</span>
                </div>
              ) : null}
              <div className="nyb-body">
                <h4>{x.name}</h4>
                <p className="nyb-meta">{x.place}{x.duration ? " · " + x.duration : ""} · {x.rating}★ ({x.reviews.toLocaleString("en-US")})</p>
                <p className="nyb-pitch">{x.pitch}</p>
                <a className="nyb-buy" href={x.href} rel="sponsored nofollow noopener" target="_blank">{x.cta}<span>{x.price}</span></a>
              </div>
            </li>
          ))}
        </ul>
      </> : null}
      <p className="nyb-note">Prices and times are set by Viator, Vrbo and Stay22&rsquo;s hotel partners and can change. Check the Dec 31 availability on the booking page.</p>
    </section>
  );
}
