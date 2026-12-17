import { SITE_URL } from "../../lib/site";
import { styleHtml } from "../../lib/styleHtml.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import ShareButton from "../components/ShareButton";
import OpeningCard from "./OpeningCard.js";
import { OPENINGS_CSS } from "./openingsCss.js";
import {
  GRAND_OPENINGS_PATH, GRAND_OPENINGS_UPDATED, OPENING_AREAS, grandOpeningShelves, grandOpeningsHubSchema, longDay,
} from "../../lib/grandOpenings.js";
import {
  GRAND_OPENINGS_HUB_DESCRIPTION, GRAND_OPENINGS_HUB_TITLE, grandOpeningsHubBreadcrumb, grandOpeningsHubCollection,
} from "../../lib/grandOpeningsSeo.js";

// /grand-openings (owner 2026-12-10): every place that just opened or is
// announced to open soon, one card each, grouped by area. Rebuilt hourly so a
// "coming soon" place flips to "now open" on its day without a deploy.
export const revalidate = 3600;

const TITLE = GRAND_OPENINGS_HUB_TITLE;
const DESCRIPTION = GRAND_OPENINGS_HUB_DESCRIPTION;
const ART = { src: "/cards-v8/openings-760.jpg", width: 760, height: 1350, alt: "A shopkeeper leaning on a chalkboard sign that reads Grand Opening, Welcome" };

export const metadata = {
  title: TITLE + " | Wayfind",
  description: DESCRIPTION,
  alternates: { canonical: SITE_URL + GRAND_OPENINGS_PATH },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { title: TITLE, description: DESCRIPTION, url: SITE_URL + GRAND_OPENINGS_PATH, siteName: "Wayfind", type: "website", images: [{ url: SITE_URL + ART.src, alt: ART.alt, width: ART.width, height: ART.height }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [{ url: SITE_URL + ART.src, alt: ART.alt }] },
};

function byArea(entries) {
  return Object.keys(OPENING_AREAS)
    .map((area) => ({ area, label: OPENING_AREAS[area], entries: entries.filter((entry) => entry.area === area) }))
    .filter((group) => group.entries.length);
}

function Shelf({ id, title, note, entries, today }) {
  if (!entries.length) return null;
  let eagerLeft = 2;
  return <section id={id} aria-label={title} data-openings-section={id}>
    <h2 className="go-h2">{title}</h2>
    <p className="go-h2-note">{note}</p>
    {byArea(entries).map((group) => <div key={group.area} data-openings-area={group.area}>
      <h3 className="go-h3">{group.label}</h3>
      <div className="go-grid">
        {group.entries.map((entry) => {
          const eager = eagerLeft > 0;
          if (eager) eagerLeft -= 1;
          return <OpeningCard key={entry.slug} entry={entry} today={today} eager={eager} />;
        })}
      </div>
    </div>)}
  </section>;
}

export default function GrandOpeningsHub() {
  const today = siteTodayStr();
  const { open, soon } = grandOpeningShelves(today);
  const shareUrl = SITE_URL + GRAND_OPENINGS_PATH;
  return <main className="go" data-grand-openings-hub="">
    <style dangerouslySetInnerHTML={styleHtml(OPENINGS_CSS)} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grandOpeningsHubSchema(SITE_URL, today)).replace(/</g, "\\u003c") }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grandOpeningsHubCollection(SITE_URL)).replace(/</g, "\\u003c") }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grandOpeningsHubBreadcrumb(SITE_URL)).replace(/</g, "\\u003c") }} />
    <a className="go-back" href="/">← Wayfind</a>
    <header className="go-board">
      <p className="go-eyebrow">New in town</p>
      <h1>Grand Openings</h1>
      <p className="go-dek">The places that just opened their doors and the ones on the way, with the opening date, the ceremony and the story behind each one.</p>
      <p className="go-meta">{open.length} just opened · {soon.length} coming soon · Checked {longDay(GRAND_OPENINGS_UPDATED)}</p>
      <p className="go-meta"><ShareButton url={shareUrl} title={TITLE} text={DESCRIPTION} tone="dark" label="Share" event="page_share" meta={{ surface: "grand_openings", slug: "hub" }} /></p>
    </header>
    <nav className="go-jump" aria-label="Jump to">
      {open.length ? <a href="#just-opened">Just opened</a> : null}
      {soon.length ? <a href="#coming-soon">Coming soon</a> : null}
    </nav>
    <Shelf id="just-opened" title="Just opened" note="Open now. Newest first in each area." entries={open} today={today} />
    <Shelf id="coming-soon" title="Coming soon" note="Announced and on the way. The soonest dates first in each area." entries={soon} today={today} />
    <p className="go-checked">Every opening here is confirmed by a linked source on its page. Dates can move, so check the official page before you drive.</p>
    <nav aria-label="Explore Florida city guides" data-grand-openings-hub-links="" style={{ marginTop: 22 }}>
      <h2 className="go-h3">Explore nearby Florida hubs</h2>
      <div className="go-jump" style={{ marginTop: 10 }}>
        <a href="/restaurants/bradenton">Bradenton restaurants</a>
        <a href="/restaurants/sarasota">Sarasota restaurants</a>
        <a href="/restaurants/tampa">Tampa restaurants</a>
        <a href="/restaurants/lakewood-ranch">Lakewood Ranch restaurants</a>
        <a href="/restaurants/orlando">Orlando restaurants</a>
        <a href="/things-to-do/parrish">Things to do in Parrish</a>
        <a href="/florida/this-weekend">This weekend in Florida</a>
        <a href="/guides">Florida travel guides</a>
        <a href="/trending">Trending places</a>
      </div>
    </nav>
  </main>;
}
