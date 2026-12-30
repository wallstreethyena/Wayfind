"use client";

import { shortPhotoCredit } from "../../lib/shortPhotoCredit.js";
import { eventActionFields } from "../../lib/shareContext.js";
import { useState } from "react";
import GuidePhoto from "./GuidePhoto.js";
import { sameOriginPhotoPath } from "../../lib/startImageUrl.js";
import PhotoCreditLink from "./PhotoCreditLink.js";
import SoldOutStamp, { SOLD_OUT_STAMP_CSS } from "./SoldOutStamp.js";
import { emitCommerce, mintClickId } from "../../lib/commerce.js";
import { planRowOrganizerClick } from "../../lib/partnerClick.js";
import { secondaryTicketPrimaryMatches } from "../../lib/secondaryTicketPrimary.js";
import { GULFPORT_PARADE, GULFPORT_ALIAS } from "../../lib/gulfportParadeIds.js";
import { MADEIRA_PARADE_RESEARCH, MADEIRA_PARADE_EVENT } from "../../lib/madeiraParadeIds.js";
import { useContentCardActions } from "../../lib/contentCardActions.js";
import { openShareFlow } from "../../lib/shareFlow.js";
import RemindMe from "./RemindMe.js";
export { ticketCardParts, ticketCardSlots } from "../../lib/ticketCardSlots.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { publicPhotoLicense } from "../../lib/publicPhotoLicense.js";

// Owner 2026-11-17: "make it look more like the Viator card" and "too long from top to bottom":
// every card the same shape, the photo on top at full width (16:9, never a cropped portrait
// sliver), chip, title (tap opens the event page), one line each for dates and city.
// Owner 2026-11-23: the footer is pinned to the bottom and is the same on every
// card. One full-width button, then the price line, then the partner line, then
// the action row. The price never sits beside the button.
// THE one Christmas card on /christmas-in-florida (owner direction 2026-11-01:
// "I like the one from image 1 better but add the background similar to image
// 2"). The dark ticket card (originally photo 40% left; photo on top since 2026-11-17: chip, title, when, city, price,
// one button) wearing the red Christmas background. ChristmasTickets renders it
// for the top ticket grid and ChristmasBrowse renders the same component for
// every statewide result, including the "Show more" pages. There is no second
// card component and the red .wf-christmas RailCard skin is not used here.
//
// The background copies the values of the red skin in css.js (XMAS_SCOPES):
// the #5A0712 base and the owner's card-bg art (red gradient plus the faint
// gift, holly, tree, snowflake and sparkle doodles), right anchored and sized
// to the card height. Text uses the skin's warm light colours. The ticket
// button is gold and cream with dark red text so it still stands out on red.
// THE RED IS FOR CHRISTMAS PAGES ONLY (owner 2026-12-29: "look at these place cards bro they still have the
// christmas theme"). This card is drawn all over the site (event pages, place pages, the home page), and the red
// skin used to be its default, so it showed everywhere all year. The default is now Wayfind's own dark card, and
// XM_CARD_CHRISTMAS_CSS paints the red only inside a Christmas section (XM_CHRISTMAS_SCOPE). Holiday pages keep
// their own themes on top (lib/holidayThemes.js, the New Year's page). Paint only: size and layout are shared.
export const XM_CHRISTMAS_SCOPE = ":is(.xm-page,.it-xmas)";
// The red Christmas skin: the owner's art, rose gold lines and warm text, on Christmas sections only.
export const XM_CARD_CHRISTMAS_CSS = `
${XM_CHRISTMAS_SCOPE} .xm-card{--xm-cream:#FFF6F0;--xm-warm:#F7DCCB;--xm-soft:#E9C3B0;--xm-rose:#E8B48A;--xm-ink:#4A0610;background:#5A0712 url(/christmas/card-bg-640.webp?v=3) right top/auto 100% no-repeat;border-color:rgba(232,180,138,.9);box-shadow:0 10px 26px rgba(40,2,8,.55),0 0 14px rgba(192,16,42,.28)}
@media(min-resolution:1.5dppx){${XM_CHRISTMAS_SCOPE} .xm-card{background-image:url(/christmas/card-bg-1100.webp?v=3)}}
${XM_CHRISTMAS_SCOPE} .xm-photo{background:#3A0510;border-bottom-color:rgba(232,180,138,.85)}
${XM_CHRISTMAS_SCOPE} .xm-ph{background:linear-gradient(180deg,#5A0712 0%,#2A0309 100%)}
${XM_CHRISTMAS_SCOPE} .xm-tile{background:radial-gradient(ellipse at 50% 30%,#74213944,transparent 65%),linear-gradient(145deg,#3F0C18,#1F060D);color:var(--xm-rose)}
${XM_CHRISTMAS_SCOPE} .xm-tile::after{border-color:#E8B48A26}
${XM_CHRISTMAS_SCOPE} .xm-tile small{color:#C9B8B0}
${XM_CHRISTMAS_SCOPE} .xm-photo-context{border-color:#E8B48A66;background:#230710CC;color:#FFF7ED}
${XM_CHRISTMAS_SCOPE} .xm-chip{background:linear-gradient(180deg,#4A0610,#33040B);border-color:var(--xm-rose);color:#FFE9DC}
${XM_CHRISTMAS_SCOPE} .xm-temporal:not([data-temporal-state="open_tonight_confirmed"]):not([data-urgency]){background:rgba(24,2,8,.55);border-color:rgba(232,180,138,.55);color:#FFD9AE}
${XM_CHRISTMAS_SCOPE} .xm-card :is(h2,h3),${XM_CHRISTMAS_SCOPE} .xm-amt{text-shadow:0 1px 3px rgba(40,0,6,.7)}
${XM_CHRISTMAS_SCOPE} .xm-line,${XM_CHRISTMAS_SCOPE} .xm-note{text-shadow:0 1px 2px rgba(40,0,6,.65)}
${XM_CHRISTMAS_SCOPE} .xm-event{color:#FFD9AE}
${XM_CHRISTMAS_SCOPE} .xm-actions>button:not([aria-pressed="true"]){background:rgba(34,2,8,.42);border-color:rgba(232,180,138,.42)}
${XM_CHRISTMAS_SCOPE} .xm-actions>button:not([aria-pressed="true"]) svg{color:#E8B48A}
`;
export const XM_CARD_CSS = `
.xm-card{--xm-cream:#F8FAFC;--xm-warm:#CBD5E1;--xm-soft:#A9B4C4;--xm-rose:#FBBF24;--xm-ink:#1A1206;display:flex;flex-direction:column;height:100%;min-width:0;overflow:hidden;color:var(--xm-cream);background:linear-gradient(180deg,#182131,#111827);border:1px solid rgba(148,163,184,.3);border-radius:16px;box-shadow:0 10px 24px rgba(0,0,0,.38);scroll-margin-top:12px}
.xm-card,.xm-card *,.xm-card *::before,.xm-card *::after{box-sizing:border-box}
.xm-photo{position:relative;flex:0 0 auto;width:100%;aspect-ratio:16/9;min-width:0;background:#0B1220;border-bottom:1px solid rgba(148,163,184,.22);overflow:hidden}
.xm-strip{position:absolute;inset:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
.xm-strip::-webkit-scrollbar{display:none}
.xm-slide{position:relative;flex:0 0 100%;min-width:0;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden}
.xm-slide img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.xm-ph,.xm-tile{position:absolute;inset:0;background:linear-gradient(180deg,#1E293B 0%,#0F172A 100%)}
.xm-ph{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px;text-align:center}
.xm-ph::before{content:"\\2728";font-size:30px;line-height:1;opacity:.85}
.xm-ph span{font-size:12px;font-weight:600;line-height:1.3;color:var(--xm-warm)}
.xm-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px;text-align:center}
.xm-tile{background:linear-gradient(145deg,#1E293B,#0F172A);color:var(--xm-rose)}.xm-tile::after{content:"";position:absolute;inset:10px;border:1px solid rgba(148,163,184,.18);border-radius:7px;pointer-events:none}.xm-tile svg{width:42px;height:42px;margin-bottom:8px;opacity:.75}.xm-tile small{font-size:9px;line-height:1.4;color:#A9B4C4;letter-spacing:.5px}.xm-photo-context{position:absolute;top:9px;left:9px;z-index:2;padding:4px 7px;border:1px solid rgba(255,255,255,.3);border-radius:999px;background:rgba(2,6,23,.72);color:#F8FAFC;font-size:9px;line-height:1.2;pointer-events:none}
.xm-tile b{font-size:12px;font-weight:600;line-height:1.3;color:var(--xm-warm)}
.xm-dots{position:absolute;left:0;right:0;bottom:8px;z-index:3;display:flex;justify-content:center;gap:5px;pointer-events:none}
.xm-dots i{width:6px;height:6px;border-radius:50%;background:rgba(255,248,238,.45)}
.xm-dots i.is-on{background:#FFF8EE}
.xm-body{flex:1 1 auto;display:flex;flex-direction:column;gap:5px;min-width:0;padding:10px 12px 12px}
.xm-chip-row{display:flex;flex-wrap:wrap;align-items:center;gap:5px}
.xm-chip{align-self:flex-start;max-width:100%;padding:2px 8px;border-radius:999px;background:rgba(249,115,22,.14);border:1px solid rgba(249,115,22,.5);color:#FDBA74;font-size:11px;font-weight:700;line-height:1.4}
.xm-temporal{padding:2px 8px;border-radius:999px;background:rgba(148,163,184,.12);border:1px solid rgba(148,163,184,.4);color:#E2E8F0;font-size:10.5px;font-weight:700;line-height:1.35}
.xm-temporal[data-temporal-state="open_tonight_confirmed"]{background:rgba(31,107,52,.65);border-color:#7CE395;color:#EDFFF1}
.xm-temporal[data-urgency]{background:#FFD24A;border-color:#FFE9A8;color:#1A1206;font-weight:800}
.xm-card :is(h2,h3){margin:0;font-size:17px;line-height:1.25;min-height:1.25em;font-weight:700;color:var(--xm-cream);text-shadow:none;overflow-wrap:anywhere}
.xm-credit{position:absolute;left:6px;right:8px;bottom:6px;z-index:2;margin:0;padding:0;border:0;background:transparent;color:rgba(255,255,255,.6);font-size:9.5px;font-weight:500;line-height:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.65);pointer-events:auto}
.xm-photo:has(.xm-dots) .xm-credit{bottom:16px}
.xm-credit a{color:inherit;text-decoration:none}
.xm-line{display:flex;align-items:center;gap:6px;margin:0;font-size:13px;line-height:1.4;color:var(--xm-warm);text-shadow:none;min-width:0;overflow-wrap:anywhere}
.xm-line>span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xm-line svg{flex:0 0 auto;width:15px;height:15px;margin-top:1px}
.xm-bottom{margin-top:auto;display:flex;flex-direction:column;align-items:stretch;gap:6px;width:100%;padding-top:8px}
.xm-price{display:flex;align-items:center;justify-content:center;min-height:1.4em;margin:0;font-size:13px;line-height:1.4;text-align:center;color:var(--xm-soft);overflow-wrap:anywhere}
.xm-pricerow{display:flex;flex-direction:row;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:0 4px;margin:0;min-width:0}
.xm-from{font-size:13px;line-height:1.4;color:var(--xm-soft)}
.xm-amt{font-size:15px;line-height:1.2;font-weight:800;color:var(--xm-cream);text-shadow:none}
.xm-note{margin:0;font-size:13px;line-height:1.4;color:var(--xm-soft);text-shadow:none;text-align:center;overflow-wrap:anywhere}
.xm-buy{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;padding:6px 10px;background:linear-gradient(180deg,#FFE9B8,#F5C451);color:var(--xm-ink);border:2px solid var(--xm-rose);border-radius:12px;font-size:15.5px;font-weight:800;line-height:1.2;text-decoration:none;text-align:center;box-shadow:0 4px 14px rgba(245,196,81,.3)}
.xm-via{display:flex;align-items:center;justify-content:center;min-height:1.6em;margin:0;font-size:11.5px;line-height:1.6;color:var(--xm-soft);text-align:center}
.xm-buybox{display:flex;flex-direction:column;width:100%;min-width:0;background:linear-gradient(180deg,#FFE9B8,#F5C451);border:2px solid var(--xm-rose);border-radius:12px;box-shadow:0 4px 14px rgba(245,196,81,.3);overflow:hidden}
.xm-buybox>.xm-buy{min-height:42px;padding-bottom:2px;background:none;border:0;border-radius:0;box-shadow:none}
.xm-buyalt{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:0 4px;margin:0;padding:0 8px 3px;font-size:11.5px;font-weight:600;line-height:1.2;color:var(--xm-ink)}
.xm-buyalt a{display:inline-flex;align-items:center;min-height:24px;padding:0 3px;color:var(--xm-ink);font-weight:800;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}
.xm-event{color:#FDBA74;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.xm-title{color:inherit;text-decoration:none}
.xm-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px;margin:2px 0 0;min-width:0}
.xm-actions>button{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:0!important;width:100%;min-height:44px;margin:0;padding:4px;border-radius:999px;background:rgba(148,163,184,.08);color:var(--xm-warm);border:1px solid rgba(148,163,184,.3);font:inherit;font-size:12px;font-weight:600;line-height:1.1;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}
.xm-actions>button svg{flex:0 0 auto;width:14px;height:14px;color:#94A3B8}
.xm-actions>button[aria-pressed="true"]{background:linear-gradient(180deg,#FFE9B8,#F5C451);color:var(--xm-ink);border-color:var(--xm-rose)}
.xm-actions>button[aria-pressed="true"] svg{color:#C0102A}
.xm-actions>button:focus-visible,.xm-card button:focus-visible{outline:2px solid #FDBA74;outline-offset:2px}
.xm-card a:focus-visible{outline:2px solid #FDBA74;outline-offset:2px}
.xm-card :is(h2,h3){display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.xm-credit{text-align:right}
.xm-bottom{container-type:inline-size}
.xm-bottom>.xm-buy,.xm-bottom>.xm-buybox,.xm-slot-buy{flex:0 0 56px;height:56px;min-height:0}
.xm-buybox>.xm-buy{flex:1 1 auto;min-height:0;padding-top:2px}
.xm-buybox>.xm-buyalt{flex:0 0 auto}
.xm-bottom>.xm-price,.xm-slot-price{flex:0 0 22px;height:22px;min-height:0;line-height:22px;white-space:nowrap;overflow:hidden}
.xm-pricerow{flex-wrap:nowrap}
.xm-note.xm-price{display:block;text-overflow:ellipsis}
.xm-viaslot,.xm-slot-via{flex:0 0 36px;height:36px;display:flex;flex-direction:column;justify-content:center;overflow:hidden;min-width:0}
.xm-viaslot>.xm-via{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;min-height:0;line-height:18px;text-align:center}
.xm-viaslot>.xm-via+.xm-via,.xm-viaslot:has(>.xm-via+.xm-via)>.xm-via{-webkit-line-clamp:1}
.xm-bottom>.xm-actions,.xm-slot-actions{flex:0 0 44px;height:44px}
.xm-actions{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}
.xm-actions>button{height:44px;padding:0 6px;font-size:12px;gap:5px;overflow:hidden}
.xm-actions>button>span{min-width:0;overflow:hidden;text-overflow:ellipsis}
@container (max-width:340px){.xm-actions:has(>:nth-child(3))>button{flex-direction:column;gap:2px;padding:3px 2px;font-size:10.5px;line-height:1.15;border-radius:12px}.xm-actions .xm-ask-more{display:none}}
.xm-slot{display:block}
${XM_CARD_CHRISTMAS_CSS}${SOLD_OUT_STAMP_CSS}`;

export function TicketCardStyles() {
  return <style dangerouslySetInnerHTML={styleHtml(XM_CARD_CSS)} />;
}

const SURFACE = "christmas_tickets";

// Organizer links (no affiliate, not one of our /go routes) are invisible to
// CommerceClickBeacon, so the card records its own single tap. Our /go links
// are recorded once by the beacon and never here.
// Shared shape (lib/partnerClick.js planRowOrganizerClick): click_id, clean
// merchant and canonical slug (2026-11-19 measurement audit).
export function organizerTap(row, surface = SURFACE) {
  try {
    const plan = planRowOrganizerClick(row, surface, { locationHost: typeof location !== "undefined" ? location.host : undefined, mint: mintClickId });
    if (plan) emitCommerce("commerce_cta_clicked", plan.ctx);
  } catch { /* ignore */ }
}

const ICON = { fill: "none", stroke: "#E9C3B0", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

// A photo that fails to load is dropped from the strip, and when every photo
// fails the card shows its placeholder tile. `onPhotoState` reports each
// photo's outcome so the credit line names only photos that really loaded.
function PhotoStrip({ row, priority, failed = new Set(), onPhotoState }) {
  const [active, setActive] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const engage = () => { if (!engaged) setEngaged(true); };
  // Only photos of this event or its venue. When none loads, the card shows
  // its designed tile, never a stand in picture (owner 2026-12-24).
  const photos = (row.photos || []).filter((p) => p && !failed.has(p.src) && p.context !== "illustration");
  const onScroll = (event) => {
    engage();
    const el = event.currentTarget;
    if (!el.clientWidth) return;
    setActive(Math.max(0, Math.min(photos.length - 1, Math.round(el.scrollLeft / el.clientWidth))));
  };
  if (!photos.length) {
    const tile = row.placeholder || { icon: "✨", label: "Florida event" };
    return (
      <div className="xm-photo" data-photo-count="0">
        <div className="xm-tile" data-event-tile="" role="img" aria-label={tile.label + ": photo unavailable"}>
          <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M24 5l4.5 14.5L43 24l-14.5 4.5L24 43l-4.5-14.5L5 24l14.5-4.5L24 5Z"/><path d="M39 5v8m-4-4h8M8 36v7m-3-3.5h6"/></svg>
          <b>{tile.label}</b>
        </div>
        {row.price && row.price.soldOut ? <SoldOutStamp id={"xm-so-" + row.id} /> : null}
      </div>
    );
  }
  return (
    <div className="xm-photo" data-photo-strip="" data-photo-count={photos.length}>
      <div
        className="xm-strip"
        onScroll={onScroll}
        onTouchStart={photos.length > 1 ? engage : undefined}
        onPointerDown={photos.length > 1 ? engage : undefined}
        onMouseEnter={photos.length > 1 ? engage : undefined}
        onFocus={photos.length > 1 ? engage : undefined}
        role="group"
        aria-label="Photos"
        tabIndex={photos.length > 1 ? 0 : undefined}
      >
        {photos.map((photo, i) => (
          <div className="xm-slide" key={photo.src}>
            {i === 0 || engaged ? (
              <GuidePhoto
                src={sameOriginPhotoPath(photo.src)}
                alt={photo.alt}
                width={photo.width || 640}
                height={photo.height || 360}
                sizes="(min-width: 720px) 470px, 100vw"
                loading={i === 0 && priority ? "eager" : "lazy"}
                fetchpriority={i === 0 && priority ? "high" : "low"}
                style={photo.position ? { objectPosition: photo.position } : undefined}
                fallbackClassName="xm-ph"
                fallbackText={(row.placeholder && row.placeholder.label) || "Florida event"}
                onFailure={() => onPhotoState?.(photo.src, false)}
                onLoaded={() => onPhotoState?.(photo.src, true)}
              />
            ) : null}
            {photo.context === "venue" ? <span className="xm-photo-context">Venue photo</span> : null}
            {photo.context === "archive" ? <span className="xm-photo-context">Past edition</span> : null}
            {photo.context === "performer" ? <span className="xm-photo-context">Performer photo</span> : null}
            {photo.context === "area" ? <span className="xm-photo-context">Area photo</span> : null}
            {photo.credit ? (
              <p className="xm-credit" data-photo-credit-wrap={photo.wrapCredit ? "" : undefined} title={photo.modificationNotice || undefined}>
                {photo.creditHref ? <PhotoCreditLink href={photo.creditHref} rel="nofollow">{shortPhotoCredit(photo.credit, { linked: true })}</PhotoCreditLink> : shortPhotoCredit(photo.credit)}
                {publicPhotoLicense(photo.license) && !shortPhotoCredit(photo.credit).includes(publicPhotoLicense(photo.license)) ? <> · {photo.licenseUrl
                  ? <PhotoCreditLink href={photo.licenseUrl} rel="nofollow">{publicPhotoLicense(photo.license)}</PhotoCreditLink>
                  : publicPhotoLicense(photo.license)}</> : null}
                {photo.modificationNotice ? " · Adapted" : null}
              </p>
            ) : null}
          </div>
        ))}
      </div>
      {row.price && row.price.soldOut ? <SoldOutStamp id={"xm-so-" + row.id} /> : null}
      {photos.length > 1 ? (
        <div className="xm-dots" aria-hidden="true">
          {photos.map((photo, i) => <i key={photo.src} className={i === active ? "is-on" : ""} />)}
        </div>
      ) : null}
    </div>
  );
}

const REMIND_SURFACE = "christmas_ticket_card";

function Heart({ on }) {
  return (
    <svg viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  );
}

function InviteIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22 11 13 2 9 22 2z" />
    </svg>
  );
}

// Save and Remind me (owner 2026-11-01). Save uses the content card store
// (lib/contentCardActions.js: local first, synced to saved_items when signed
// in) under the same event id the Christmas rails use, so a heart set on one
// surface shows on the other. Remind me is the existing sheet; it renders only
// when the server built reminder facts for this event. No Like, no Directions.
function saveItemFor(row) {
  if (!row || row.isPlace || !row.id) return null;
  const photo = Array.isArray(row.photos) && row.photos[0] ? row.photos[0].src : null;
  return { id: row.id, type: "event", ...eventActionFields(row), title: row.name, image: photo, url: row.eventHref || row.shareHref || row.sourceHref || "",
    ...(row.id === GULFPORT_PARADE ? { legacySaveId: GULFPORT_ALIAS } : {}),
    ...(row.id === MADEIRA_PARADE_EVENT ? { legacySaveId: MADEIRA_PARADE_RESEARCH } : {}) };
}

function CardActions({ row, item, shareSurface, sharePath }) {
  const actions = useContentCardActions(item);
  const on = actions.hydrated && actions.saved;
  const eventIso = (row && !row.watchlist && row.remind && row.remind.startIso ? String(row.remind.startIso).slice(0, 10) : "") || "";
  return (
    <div className="xm-actions" data-card-actions="">
      <button
        type="button"
        className="xm-save"
        aria-pressed={on ? "true" : "false"}
        aria-label={on ? "Saved: " + item.title : "Save " + item.title}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); actions.toggleSave(); }}
      ><Heart on={on} /><span>{on ? "Saved" : "Save"}</span></button>
      {row.remind ? <RemindMe facts={row.remind} variant="card" ticketHref={row.remindTicketHref || null} surface={REMIND_SURFACE} /> : null}
      <button
        type="button"
        className="xm-ask"
        data-wf-ask-someone={shareSurface}
        aria-label={"Ask someone: " + item.title}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          openShareFlow({
            url: item.url || sharePath,
            title: item.title,
            name: item.title,
            city: row.city || "",
            when: eventIso,
            eventDate: eventIso,
            surface: shareSurface,
            directInvite: true,
          });
        }}
      ><InviteIcon /><span>Ask<span className="xm-ask-more"> someone</span></span></button>
    </div>
  );
}

// Footer slots shared by every rail: lib/ticketCardSlots.js (owner 2026-12-24,
// "make sure the buttons are aligned always"). `slots` reserves empty slots.
// row.cta is the ticket way in (affiliate /go route or organizer ticket page),
// or null. With no ticket the main button is the event page (row.eventHref) or
// the official source (row.sourceHref), and the secondary link is omitted so
// the same page is never offered twice.
export function TicketCard({
  row, chrome, priority = false, idPrefix = "xm-", headingLevel = 2, visitDate = null,
  surface = SURFACE, commerceSurface = surface, sharePath = "https://www.gowayfind.com/christmas-in-florida",
  slots = null,
}) {
  const { price, cta, secondaryCta } = row;
  const affiliate = !!cta && cta.kind === "affiliate";
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const saveItem = saveItemFor(row);
  // A chosen night travels only on the visit links. Save, share, reminder
  // and seller destinations keep their original URLs.
  const eventHref = visitDate && /^\/florida-events\/[a-z0-9-]+$/.test(row.eventHref)
    ? row.eventHref + "?date=" + encodeURIComponent(visitDate) : row.eventHref;
  const location = surface === SURFACE ? row.city : [row.venue, row.city].filter(Boolean).join(" · ");
  const fallback = !cta
    ? (eventHref ? { href: eventHref, label: row.pageLabel || chrome.eventPage, external: false } : row.sourceHref ? { href: row.sourceHref, label: "Official site", external: true } : null)
    : null;
  const [photoState, setPhotoState] = useState(() => ({ ok: new Set(), bad: new Set() }));
  const onPhotoState = (src, ok) => setPhotoState((st) => {
    const key = ok ? "ok" : "bad";
    if (st[key].has(src)) return st;
    const next = { ok: new Set(st.ok), bad: new Set(st.bad) };
    next[key].add(src);
    if (!ok) next.ok.delete(src);
    return next;
  });
  const priceEl = !price ? <p className="xm-price" aria-hidden="true" />
    : price.kind === "from" ? (
      <p className="xm-pricerow xm-price" aria-label={"From " + price.text + (price.unit ? " " + price.unit : "")}>
        <span className="xm-from">from</span>
        <span className="xm-amt">{price.text}</span>
        {price.unit ? <span className="xm-from">{price.unit}</span> : null}
      </p>
    ) : price.kind === "free" ? (
      <p className="xm-pricerow xm-price" aria-label={price.text}><span className="xm-amt">{price.text}</span></p>
    ) : price.kind === "note" ? (
      <p className="xm-note xm-price" data-price-note="">{price.text}</p>
    ) : <p className="xm-price" aria-hidden="true" />;
  const reserve = slots && typeof slots === "object" ? slots : {};
  const hasVia = !!cta || secondaryTicketPrimaryMatches(cta, secondaryCta);
  const showFooter = !!(cta || fallback || price || saveItem || reserve.buy || reserve.price || reserve.via || reserve.actions);
  return (
    <article id={idPrefix + row.id} data-ticket-id={row.id} className="xm-card">
      <PhotoStrip row={row} priority={priority} failed={photoState.bad} onPhotoState={onPhotoState} />
      <div className="xm-body" data-boo-clear="">
        <div className="xm-chip-row">
          <span className="xm-chip">{row.chip}</span>
          {row.urgency && row.urgency.label ? <span className="xm-temporal" data-urgency={row.urgency.kind}>{row.urgency.label}</span>
            : row.temporalBadge ? <span className="xm-temporal" data-temporal-state={row.temporalState || undefined}>{row.temporalBadge}</span> : null}
        </div>
        <Heading>{eventHref ? <a className="xm-title" href={eventHref}>{row.name}</a> : row.name}</Heading>
        {row.when ? (
          <p className="xm-line">
            <svg viewBox="0 0 16 16" {...ICON}><circle cx="8" cy="8" r="6.2" /><path d="M8 4.6V8l2.3 1.5" /></svg>
            <span className="xm-when">{row.when}</span>
          </p>
        ) : null}
        {location ? (
          <p className="xm-line xm-city">
            <svg viewBox="0 0 16 16" {...ICON}><path d="M8 14.5s4.5-4 4.5-7.5a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.5 4.5 7.5z" /><circle cx="8" cy="7" r="1.6" /></svg>
            <span>{location}</span>
          </p>
        ) : null}
        {showFooter ? <div className="xm-bottom">
          {cta ? (
            (() => {
              const buy = (
                <a
                  className="xm-buy"
                  href={cta.href}
                  target="_blank"
                  rel={affiliate ? "sponsored nofollow noopener" : "nofollow noopener"}
                  data-commerce-owner={affiliate ? undefined : "ChristmasTickets"}
                  onClick={affiliate ? undefined : () => organizerTap(row, commerceSurface)}
                >{cta.label}</a>
              );
              // Owner rule 2026-11-18 (global): another ticket seller never gets
              // its own big chip. It rides inside the main buy button as one
              // small "Also on ..." line.
              const opts = Array.isArray(row.options) ? row.options : [];
              if (!opts.length) return buy;
              return (
                <div className="xm-buybox">
                  {buy}
                  <p className="xm-buyalt" data-ticket-options="">
                    <span>Also on</span>
                    {opts.map((o, i) => (
                      <span key={o.provider}>
                        {i ? <span aria-hidden="true">{"· "}</span> : null}
                        <a href={o.href} target="_blank" rel="sponsored nofollow noopener" data-option-provider={o.provider} aria-label={(o.ariaLabel || "Tickets at " + o.label) + ", opens in a new tab"}>{o.label}</a>
                      </span>
                    ))}
                  </p>
                </div>
              );
            })()
          ) : fallback ? (
            <a
              className="xm-buy"
              href={fallback.href}
              {...(fallback.external ? { target: "_blank", rel: "nofollow noopener" } : {})}
            >{fallback.label}</a>
          ) : reserve.buy ? <div className="xm-slot xm-slot-buy" aria-hidden="true" /> : null}
          {price || cta || fallback ? priceEl : reserve.price ? <div className="xm-slot xm-slot-price" aria-hidden="true" /> : null}
          {hasVia ? (
            <div className="xm-viaslot">
              {cta ? <p className="xm-via">{cta.via}{eventHref ? <>{" · "}<a className="xm-event" href={eventHref}>{chrome.eventPage}</a></> : null}</p> : null}
              {secondaryTicketPrimaryMatches(cta, secondaryCta) ? (
                <p className="xm-via" data-secondary-resale="">
                  <a href={secondaryCta.href} target="_blank" rel="sponsored nofollow noopener">
                    {secondaryCta.label} at TicketSmarter
                  </a>
                  {" · "}{secondaryCta.via}
                </p>
              ) : null}
            </div>
          ) : reserve.via ? <div className="xm-slot xm-slot-via" aria-hidden="true" /> : null}
          {saveItem ? <CardActions row={row} item={saveItem} shareSurface={surface === SURFACE ? "christmas" : surface} sharePath={sharePath} />
            : reserve.actions ? <div className="xm-slot xm-slot-actions" aria-hidden="true" /> : null}
        </div> : null}
      </div>
    </article>
  );
}
