import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { styleHtml } from "../../lib/styleHtml.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { GUIDE_OFFER_COMMISSION_LINE } from "../../lib/affiliateDisclosure.js";
import { guidePhotoSrcSet } from "../../lib/guideImageUrl.js";
import { ticketCardSlots } from "../../lib/ticketCardSlots.js";
import CommerceClickBeacon from "../components/CommerceClickBeacon";
import ReturnToWayfind from "../components/ReturnToWayfind";
import ShareButton from "../components/ShareButton";
import { TicketCard, TicketCardStyles } from "../components/ChristmasTicketCard.js";
import {
  WRAPPED_COVER, WRAPPED_DESCRIPTION, WRAPPED_METHOD, WRAPPED_PATH, WRAPPED_REEL_URL, WRAPPED_SURFACE, WRAPPED_TITLE,
  readWrappedLiveRows, wrappedRows, wrappedSchema,
} from "../../lib/floridaWrapped2026.js";

// One cached copy, refreshed hourly with the partner price and link check.
export const revalidate = 3600;

const PAGE_URL = SITE_URL + WRAPPED_PATH;

export const metadata = {
  title: WRAPPED_TITLE + " | Wayfind",
  description: WRAPPED_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: { title: WRAPPED_TITLE, description: WRAPPED_DESCRIPTION, url: PAGE_URL, siteName: "Wayfind", type: "article", images: [{ url: SITE_URL + "/guides/picks/things-to-do-sarasota/lido-mangrove-tunnel.webp", width: 954, height: 716, alt: "Kayakers paddling through a red mangrove tunnel at Lido Key in Sarasota" }] },
  twitter: { card: "summary_large_image", title: WRAPPED_TITLE, description: WRAPPED_DESCRIPTION, images: [{ url: SITE_URL + "/guides/picks/things-to-do-sarasota/lido-mangrove-tunnel.webp", width: 954, height: 716, alt: "Kayakers paddling through a red mangrove tunnel at Lido Key in Sarasota" }] },
};

// Phones first: one column at 390px, two on a tablet, and on a computer the top
// two picks sit above the other three, so five cards never leave a hole.
const CSS = `
.fw26{max-width:1080px;margin:0 auto;padding:14px 16px 48px;color:#E6EDF3;position:relative;z-index:1}
.fw26 *{box-sizing:border-box}
.fw26-eyebrow{margin:6px 0;font-size:12px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#FDBA74}
.fw26 h1{margin:0 0 10px;font-family:var(--wf-display);font-size:clamp(32px,7vw,54px);line-height:1.04;font-weight:800;color:#fff}
.fw26-dek{max-width:720px;margin:0 0 8px;font-size:17px;line-height:1.5}
.fw26-meta{max-width:720px;margin:0 0 12px;font-size:13px;line-height:1.5;color:#A9B4C4}
.fw26-share{margin:0 0 18px}
.fw26-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;margin:0;padding:0;list-style:none}
.fw26-grid>li{min-width:0}
.fw26 h2{margin:34px 0 10px;font-family:var(--wf-display);font-size:26px;line-height:1.15;color:#fff}
.fw26-story{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:center}
.fw26-story p{max-width:640px;margin:0 0 12px;font-size:16px;line-height:1.55}
.fw26-story img{display:block;width:100%;max-width:230px;height:auto;margin:0 auto;border-radius:16px;border:1px solid rgba(148,163,184,.3)}
.fw26-links{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.fw26 a.fw26-link{display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 16px;border-radius:12px;border:1px solid rgba(148,163,184,.4);background:#151C25;color:#F8FAFC;font-size:15px;font-weight:700;text-align:center;text-decoration:none}
.fw26 a.fw26-link:focus-visible{outline:2px solid #FDBA74;outline-offset:2px}
@media(min-width:680px){.fw26-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.fw26-grid>li:first-child{grid-column:1/-1}.fw26-story{grid-template-columns:230px minmax(0,1fr);gap:26px}.fw26-links{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:1000px){.fw26-grid{grid-template-columns:repeat(6,minmax(0,1fr))}.fw26-grid>li,.fw26-grid>li:first-child{grid-column:span 2}.fw26-grid>li:nth-child(-n+2){grid-column:span 3}}
`;

export default async function FloridaWrapped2026Page() {
  const today = siteTodayStr();
  const rows = wrappedRows(await readWrappedLiveRows(), { today });
  const slots = ticketCardSlots(rows);
  const schema = wrappedSchema(SITE_URL);
  return <main className="fw26" data-florida-wrapped="2026">
    <style dangerouslySetInnerHTML={styleHtml(CSS)} />
    <TicketCardStyles />
    <CommerceClickBeacon surface={WRAPPED_SURFACE} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <ReturnToWayfind style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 13, fontWeight: 700, color: "#CBD5DF", textDecoration: "none" }} />
    <p className="fw26-eyebrow">Your five links</p>
    <h1>Florida 2026, wrapped</h1>
    <p className="fw26-dek">A mosquito ditch beat Disney World. These are the five things you tapped to book most on Wayfind in 2026, with a button for each one.</p>
    <p className="fw26-meta">{WRAPPED_METHOD} {GUIDE_OFFER_COMMISSION_LINE}</p>
    <p className="fw26-share"><ShareButton url={pageShareUrl("/florida-2026-wrapped")} title={WRAPPED_TITLE} text={WRAPPED_DESCRIPTION} tone="dark" label="Share" event="page_share" meta={{ surface: WRAPPED_SURFACE }} /></p>

    <ol className="fw26-grid" aria-label="The five most tapped tickets of 2026">
      {rows.map((row, i) => <li key={row.id}>
        <TicketCard row={row} chrome={{ eventPage: "More details" }} priority={i === 0} idPrefix="fw-" surface={WRAPPED_SURFACE} sharePath={PAGE_URL} slots={slots} />
      </li>)}
    </ol>

    <h2>Why a ditch came first</h2>
    <div className="fw26-story">
      <img src={WRAPPED_COVER.src} srcSet={guidePhotoSrcSet(WRAPPED_COVER.src, { maxWidth: 640 })} sizes="230px" alt={WRAPPED_COVER.alt} width={WRAPPED_COVER.width} height={WRAPPED_COVER.height} loading="lazy" decoding="async" />
      <div>
        <p>In the 1950s this corner of Lido Key had a mosquito problem, so crews dug ditches through it. Mangroves grew over the water, and today you paddle straight through the tunnels they made.</p>
        <p>We told the whole story in a one minute Reel.</p>
        <a className="fw26-link" href={WRAPPED_REEL_URL} target="_blank" rel="noopener">Watch the Reel on Instagram</a>
      </div>
    </div>

    <h2>Plan the next one</h2>
    <nav className="fw26-links" aria-label="More Florida plans">
      <a className="fw26-link" href="/this-weekend">This weekend in Florida</a>
      <a className="fw26-link" href="/florida-events">Florida events</a>
      <a className="fw26-link" href="/compare">Compare Florida trips</a>
    </nav>
  </main>;
}
