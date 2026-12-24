"use client";

import { shortPhotoCredit } from "../../lib/shortPhotoCredit.js";
import { useEffect } from "react";
import { SOCIAL_AD_ATTR, SOCIAL_AD_FEATURE_ATTR, isSocialAdLanding, socialAdFeature } from "../../lib/socialAdLanding.js";
import { christmasPickMeasurement } from "../../lib/christmasPickMeasurement.js";
import { XM_CARD_CSS, organizerTap } from "./ChristmasTicketCard.js";
import CommerceClickBeacon from "./CommerceClickBeacon.js";
import { useCommerceImpression } from "./useCommerceImpression.js";
import { CHRISTMAS_BG_GRADIENT, CHRISTMAS_DOODLE_CSS, CHRISTMAS_LIGHTS_CSS } from "../../lib/christmasBackdrop.js";
import ChristmasElves from "./ChristmasElves.js";
import SnowmanVisitLoader from "./SnowmanVisitLoader.js";
import { FestivalLights } from "./ChristmasDecor.js";
import { ChristmasSnow } from "./ChristmasSnow.js";
import GuidePhoto from "./GuidePhoto.js";
import { sameOriginPhotoPath } from "../../lib/startImageUrl.js";
import StatewideHolidayHeader, { StatewideHolidayIntro, STATEWIDE_HOLIDAY_HEADER_CSS } from "./StatewideHolidayHeader.js";
import StatewideHolidayQuickLinks from "./StatewideHolidayQuickLinks.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { HOLIDAY_TOP_PICKS_CSS } from "../../lib/holidayTopPicks.js";
import { RESALE_NOTE_CSS } from "../../lib/resaleNote.js";

const SURFACE = "christmas_tickets";

function askSanta() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("wf:boo-open"));
}

const CSS = XM_CARD_CSS + STATEWIDE_HOLIDAY_HEADER_CSS + `
.xm-page{
  --bg:#2C0610;--surface:#5A0712;--line:rgba(232,180,138,.55);
  --red:#E8343F;--redfill:#D92C37;--green:#3FBF7F;--gold:#F5C451;--cream:#FFF6F0;--muted:#F0D3C4;--soft:#E2BBA8;
  color:var(--cream);
  font-family:var(--wf-sans),sans-serif;font-weight:400;position:relative;isolation:isolate;
  background:${CHRISTMAS_BG_GRADIENT};
  min-height:100dvh;overflow-x:clip;box-sizing:border-box;padding-bottom:56px;
}
.xm-page *,.xm-page *::before,.xm-page *::after{box-sizing:border-box}
.xm-page button,.xm-page a,.xm-page input,.xm-page select{font-family:inherit}

${CHRISTMAS_DOODLE_CSS}
.xm-snow{position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}

${CHRISTMAS_LIGHTS_CSS}

${RESALE_NOTE_CSS}.xm-honest{margin:8px 0 0;font-size:13px;line-height:1.5;color:var(--soft)}
.xm-filters button:focus-visible,.xm-more:focus-visible{outline:2px solid #FFD9AE;outline-offset:2px}

${HOLIDAY_TOP_PICKS_CSS}#xm-tickets{margin-top:16px;scroll-margin-top:12px}
.xm-controls{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:18px;padding-bottom:16px;border-bottom:1px solid rgba(232,180,138,.22)}
/* Owner 2026-11-26 (mobile clutter): on a phone the first listing card reaches
   the fold. Tighter title, a two line intro (the full text stays in the page),
   and tighter spacing around the picks, actions, time strip and count. */
@media(max-width:600px){.xm-controls{gap:8px;margin-top:2px;padding-bottom:10px}.xm-picks{margin:8px 0 2px}.xm-pick-photo{height:112px}.xm-count{margin-top:8px;font-size:13px}.xm-temporal-bar{padding-bottom:8px}}
.xm-sort-note{font-size:13px;color:#E1C6B6;line-height:1.4}.xm-clear{min-height:44px;margin-left:auto;padding:8px 4px;border:0;background:transparent;color:#E8B48A;cursor:pointer;font:inherit;font-size:13px}.xm-clear:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}.xm-see-all{display:flex;align-items:center;width:100%;min-height:44px;margin:10px 0 0;padding:10px 14px;border:1px solid #E8B48A;border-radius:12px;background:#2a1a14;color:#FFE9C8;cursor:pointer;font:inherit;font-size:15px;font-weight:700;text-align:left}.xm-see-all:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.xm-count{margin:14px 0 0;font-size:14px;color:var(--muted)}
.xm-more{margin-top:16px;min-height:48px;padding:0 22px;border-radius:12px;cursor:pointer;background:linear-gradient(180deg,#FFE9B8,#F5C451);color:#4A0610;border:2px solid #E8B48A;font-size:15px;font-weight:800}
.xm-more:disabled{opacity:.7;cursor:default}
.xm-foot{margin-top:18px}
.xm-foot .wf-guide-commission{font-size:12px !important;color:var(--soft) !important;margin:0 !important}
.xm-empty{margin:16px 0 0;color:var(--muted);font-size:14px}
`;


// Top picks (2026-11-12, updated 2026-11-23). Paid visitors land here and most
// never scroll, so the ticket rows with a real photo and a partner way in sit
// under the title for every visitor, not only a Meta ad. Merit order never
// reads the partner or the commission. /go links are recorded by
// CommerceClickBeacon (commerce_cta_clicked, partner_click, and
// deal_card_outbound). Organizer links are recorded once, by organizerTap.
//
// The page is one cached copy for everyone. The ad's own subject card stays
// hidden until the inline script marks that landing. Regular picks are in the
// first screen either way. This effect only keeps the mark right after a
// client side navigation.
export function SocialTopPicks({ picks, surface = SURFACE }) {
  useEffect(() => {
    const root = document.documentElement;
    try {
      const params = Object.fromEntries(new URLSearchParams(window.location.search));
      const feature = socialAdFeature(params);
      if (isSocialAdLanding(params) || feature) root.setAttribute(SOCIAL_AD_ATTR, "");
      else root.removeAttribute(SOCIAL_AD_ATTR);
      if (feature) root.setAttribute(SOCIAL_AD_FEATURE_ATTR, feature);
      else root.removeAttribute(SOCIAL_AD_FEATURE_ATTR);
    } catch { root.removeAttribute(SOCIAL_AD_ATTR); root.removeAttribute(SOCIAL_AD_FEATURE_ATTR); }
    return () => { root.removeAttribute(SOCIAL_AD_ATTR); root.removeAttribute(SOCIAL_AD_FEATURE_ATTR); };
  }, []);
  return <div data-social-picks=""><TopPicks picks={picks} surface={surface} /></div>;
}

// A row with `feature: true` is the listing a Meta ad is about
// (lib/socialAdLanding.js): it stays display:none until the page's inline
// script marks <html data-wf-feature="<its id>">, so only the visitor who
// tapped that ad sees it, first, before the regular picks.
const FEATURE_ID_RX = /^[a-z0-9-]{1,80}$/;

function isRegularPick(row) {
  return row && !row.feature && row.cta && Array.isArray(row.photos) && !!row.photos[0];
}

function PickCard({ row, rank, surface, fallbackText }) {
  const measure = christmasPickMeasurement(row, surface);
  const ref = useCommerceImpression(measure.commerce, measure.card);
  const photo = row.photos[0];
  const affiliate = row.cta.kind === "affiliate";
  const internal = row.cta.kind === "internal";
  const meta = [row.when, row.city].filter(Boolean).join(" · ");
  return (
    <li ref={ref} className="xm-pick" data-pick-id={row.id} data-rank={row.feature ? undefined : rank || undefined} data-feature-pick={row.feature ? row.id : undefined}>
      <div className="xm-pick-photo">
        {row.feature ? <p className="xm-pick-from">From the video</p> : null}
        {photo ? <GuidePhoto
          src={sameOriginPhotoPath(photo.src)}
          alt={photo.alt}
          width={photo.width || 640}
          height={photo.height || 360}
          sizes="(min-width: 720px) 300px, 78vw"
          loading={rank === 1 ? "eager" : "lazy"}
          decoding={rank === 1 ? "sync" : "async"}
          fallbackClassName="xm-pick-ph"
          fallbackText={(row.placeholder && row.placeholder.label) || fallbackText}
        /> : <div className="xm-pick-ph" role="img" aria-label={row.name}><span aria-hidden="true">{(row.placeholder && row.placeholder.icon) || "✨"}</span> {(row.placeholder && row.placeholder.label) || fallbackText}</div>}
        {photo && photo.credit ? <p className="xm-pick-credit">{shortPhotoCredit(photo.credit)}</p> : null}
      </div>
      <div className="xm-pick-body">
        {row.urgency && row.urgency.label ? <p className="xm-pick-urgent" data-urgency={row.urgency.kind}>{row.urgency.label}</p> : null}
        <h3>{row.name}</h3>
        {meta ? <p className="xm-pick-meta">{meta}</p> : null}
        {row.price?.availabilityNotice ? <p className="xm-pick-meta">{row.price.text}</p> : null}
        <div className="xm-pick-cta-row">
          {row.price && row.price.kind === "from" ? (
            <p className="xm-pick-price" aria-label={"From " + row.price.text}>
              <span className="xm-pick-from-lbl">from</span>
              <span className="xm-pick-amt">{row.price.text}</span>
            </p>
          ) : null}
          <a
            className="xm-pick-buy"
            href={row.cta.href}
            target={internal ? undefined : "_blank"}
            rel={internal ? undefined : affiliate ? "sponsored nofollow noopener" : "nofollow noopener"}
            data-commerce-owner={affiliate || internal ? undefined : "ChristmasTickets"}
            onClick={affiliate || internal ? undefined : () => organizerTap(row, surface)}
            aria-label={row.cta.label + (row.feature ? ": " : ": tickets for ") + row.name}
          >{row.cta.label}</a>
        </div>
        {row.cta.via ? <p className="xm-pick-via">{row.cta.via}</p> : null}
      </div>
    </li>
  );
}

// `surface` names the page in click and impression events, and `labelId` is
// the label's id (a page may link to it). Defaults are the Christmas page's.
export function TopPicks({ picks, surface = SURFACE, labelId = "xm-picks-label", fallbackText = "Christmas event", max = 0 }) {
  // A featured row may carry no photo (its venue has none Wayfind may show):
  // it keeps its designed tile. Every regular pick still needs a real photo.
  const rows = Array.isArray(picks) ? picks.filter((row) => isRegularPick(row) || (
    row?.feature && row.cta && Array.isArray(row.photos) && FEATURE_ID_RX.test(row.id) && (row.photos[0] || row.placeholder)
  )) : [];
  if (!rows.some(isRegularPick)) return null;
  if (max > 0 && rows.length > max) rows.length = max;
  const featured = rows.filter((r) => r.feature);
  let rank = 0;
  return (
    <div className="xm-picks" id="xm-top-picks" data-holiday-jump-target="" data-top-picks="" data-boo-clear="">
      {featured.length ? <style dangerouslySetInnerHTML={styleHtml(featured.map((r) => `html[data-wf-feature="${r.id}"] .xm-pick[data-feature-pick="${r.id}"]{display:flex}html[data-wf-feature="${r.id}"] .xm-picks-label .xm-picks-from{display:inline}html[data-wf-feature="${r.id}"] .xm-picks-label .xm-picks-plain{display:none}`).join(""))} /> : null}
      <p className="xm-picks-label" id={labelId}><span className="xm-picks-plain">Top picks with tickets</span><span className="xm-picks-from">From the video, then top picks</span></p>
      <ul className="xm-picks-row" aria-labelledby={labelId}>
        {rows.map((row) => {
          const shownRank = row.feature ? 0 : ++rank;
          return <PickCard key={row.id} row={row} rank={shownRank} surface={surface} fallbackText={fallbackText} />;
        })}
      </ul>
    </div>
  );
}

// The page shell: theme, lights, snow, header and hero. The one list of every
// Christmas listing (ticketed events first, one pill menu) arrives as `browse`
// (owner direction 2026-11-01). `model` supplies the hero copy.
// `surface`, `filtersId` and `listId` let a Christmas topic or region page
// (/christmas-in-florida/<topic>, owner 2026-12-04: "the same standard as the
// Christmas in Florida page") reuse this exact shell: its own analytics name,
// no Filters button when the page has no filter panel, and the Tickets button
// pointing at its own listings when it has no top picks.
export default function ChristmasTickets({ model, share = null, browse = null, topPicks = null, surface = SURFACE, filtersId = "xm-filters-trigger", listId = "browse" }) {
  const { chrome } = model;
  const ticketsId = Array.isArray(topPicks) && topPicks.some(isRegularPick) ? "xm-top-picks" : listId;
  return (
    <section className="xm-page" aria-labelledby="xm-title" data-analytics-page={surface}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <CommerceClickBeacon surface={surface} />
      <div className="xm-doodles" aria-hidden="true" />
      <div className="xm-sparkles" aria-hidden="true" />
      <ChristmasSnow />
      <ChristmasElves />
      {/* The snowman (owner 2026-12-22): visits in season, never over words or buttons. */}
      <SnowmanVisitLoader />
      <StatewideHolidayHeader decoration={<FestivalLights />} />

      <div className="xm-main">
        <StatewideHolidayIntro title={chrome.title} summary={chrome.lede}
          notice={chrome.resale ? <p className="xm-resale" data-resale-note="">{chrome.resale}</p> : null}
          quickLinks={browse ? <StatewideHolidayQuickLinks ticketsId={ticketsId} filtersId={filtersId} /> : null}
          actions={<>
            <button type="button" className="xm-ask" data-santa-ask="" onClick={askSanta}>{chrome.ask}</button>
            {share ? <div className="xm-share">{share}</div> : null}
          </>}>
          <SocialTopPicks picks={topPicks} surface={surface} />
        </StatewideHolidayIntro>

        <div id="xm-tickets" data-ticket-grid="">{browse}</div>
        {chrome.honest ? <p className="xm-honest">{chrome.honest}</p> : null}
        {chrome.resale ? <p className="xm-resale-foot" data-resale-footnote="">{chrome.resale}</p> : null}
      </div>
    </section>
  );
}
