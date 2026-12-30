import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl.js";
import { placePath } from "../../lib/placePaths.js";
import { socialMeta } from "../../lib/socialMeta.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { SC_PATH, southCarolinaRegions } from "../../lib/southCarolina.js";

export const revalidate = 900;
const title = "Things to do in South Carolina";
const url = pageShareUrl(SC_PATH);
const description = "Plan a South Carolina trip from Charleston to Greenville with park walks, official event calendars and local tours by city.";
export const metadata = {
  title: title + " | Wayfind",
  description,
  alternates: { canonical: url },
  ...socialMeta({ title, description, url }),
};

const link = { color: "#8ED6C4", display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 700, textUnderlineOffset: 4 };
const row = { display: "flex", flexWrap: "wrap", gap: "0 18px", alignItems: "center" };
const label = { color: "#FF8A3D", fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1 };
const partner = "sponsored nofollow noopener";

export default function SouthCarolina() {
  const regions = southCarolinaRegions(siteTodayStr());
  return (
    <main className="wf-page-canvas" style={{ maxWidth: 760, margin: "0 auto", padding: "20px 18px 80px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.6 }}>
      <ReturnToWayfind style={link} />
      <header id="cities" style={{ scrollMarginTop: 80 }}>
        <p style={label}>Wayfind · Road trips</p>
        <h1 style={{ lineHeight: 1.1, fontSize: "clamp(32px, 7vw, 50px)", margin: "8px 0" }}>{title}</h1>
        <p>Start with the harbor in Charleston or the waterfall in downtown Greenville. Pick a base below to plan your day.</p>
        <ShareButton url={pageShareUrl("/south-carolina")} title={title} label="Share" tone="dark" event="page_share" meta={{ surface: "south_carolina" }} />
        <nav aria-label="Jump to a destination" style={{ ...row, marginTop: 16 }}>
          {regions.map(region => <a key={region.id} href={"#" + region.id} style={link}>{region.city}</a>)}
        </nav>
        <p style={{ color: "#BCC6D0", fontSize: 14 }}>Wayfind may earn a commission on Viator bookings. Tours are separate from park and event admission. Check your date with the operator.</p>
      </header>
      {regions.map(({ id, city, stops, tours, search }) => (
        <section key={id} id={id} aria-labelledby={id + "-title"} style={{ scrollMarginTop: 80, marginTop: 28, borderTop: "1px solid #394350" }}>
          <h2 id={id + "-title"} style={{ fontSize: 28, marginBottom: 0 }}>{city}</h2>
          {stops.map(stop => (
            <article key={stop.name}>
              <h3 style={{ margin: "18px 0 4px", lineHeight: 1.3 }}>{stop.name}</h3>
              <p style={{ margin: 0 }}>{stop.tip}</p>
              <div style={row}>
                <a style={link} href={stop.url}>{stop.label}</a>
                <a style={link} href={"https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(stop.destination)} aria-label={"Directions to " + stop.name}>Directions</a>
                {stop.placeId && <a style={link} href={placePath(stop.placeId)}>Explore the venue</a>}
              </div>
            </article>
          ))}
          <h3 style={{ ...label, marginBottom: 0 }}>Viator activities in {city}</h3>
          <ul style={{ paddingLeft: 20, margin: "4px 0" }}>
            {tours.map(tour => (
              <li key={tour.href}><a href={tour.href} rel={partner} style={{ ...link, color: "#F5F7F9" }}>{tour.name}</a></li>
            ))}
          </ul>
          <div style={row}>
            {search && <a style={link} href={search} rel={partner}>Search Viator for more in {city}</a>}
            <a style={link} href="#cities">All destinations</a>
          </div>
        </section>
      ))}
    </main>
  );
}
