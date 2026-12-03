"use client";

import { useEffect, useRef, useState } from "react";
import { captureOrQueue } from "../../lib/browserAnalytics.js";
import GuidePhoto from "./GuidePhoto.js";
import CommerceClickBeacon from "./CommerceClickBeacon.js";
import { GuideCommissionLine } from "./GuideCommissionLine.js";
import { emitCommerce } from "../../lib/commerce.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { XM_CARD_CSS } from "./ChristmasTicketCard.js";
import StatewideHolidayHeader, { StatewideHolidayIntro, STATEWIDE_HOLIDAY_HEADER_CSS } from "./StatewideHolidayHeader.js";
import StatewideHolidayQuickLinks from "./StatewideHolidayQuickLinks.js";

// The Christmas statewide layout and ticket styles with Halloween colors.
// Visible copy comes from the server model and stays dash free.
const BULB_COUNT = 18;
const WIRE_PITCH = 1200 / BULB_COUNT;
const WIRE_PATH = (() => {
  let d = "M0 4";
  for (let i = 0; i < BULB_COUNT; i += 1) {
    d += " Q" + ((i + 0.5) * WIRE_PITCH).toFixed(1) + " 24 " + ((i + 1) * WIRE_PITCH).toFixed(1) + " 4";
  }
  return d;
})();

const BOO_ART = "/images/boo/boo_v1_hype_guide.png";

function trackHauntEvent(event, props) {
  if (typeof window === "undefined") return;
  try {
    captureOrQueue(window, event, { surface: "halloween_haunts", ...props });
  } catch { /* ignore */ }
}

// Organizer links (no affiliate, not one of our /go routes) are invisible to
// CommerceClickBeacon, so the card records its own single tap. Our /go links
// are recorded once by the beacon and never here.
function organizerTap(row) {
  try {
    emitCommerce("commerce_cta_clicked", { surface: "halloween_haunts", provider: "organizer", merchant: new URL(row.cta.href).hostname, content_id: row.id });
  } catch { /* ignore */ }
}

function photoChip(row) {
  if (row.filters.includes("family")) return "Family friendly";
  if (row.scareLevel === "Extreme Scare") return "Extreme scares";
  return row.scareLevel || "Haunt";
}

// "from" + big price when the row has a numeric price, else the admission note.
function priceParts(row) {
  const kind = row.price && row.price.kind;
  if (kind === "from") {
    const figure = String(row.priceLabel).match(/\$[\d,]+(?:\.\d+)?/);
    if (figure) return { from: true, text: figure[0] };
  }
  if (kind === "range") return { from: false, text: row.priceLabel };
  return { from: false, note: row.admissionNote || row.priceLabel };
}

function openBoo() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("wf:boo-open"));
}

const CSS = `
.boo-page{
  --bg:#040810;--surface:#1C2230;--line:#2D3748;
  --orange:#F97316;--lav:#C4B5FD;--cream:#F5EFE6;--muted:#B5AFBF;
  --wf-holiday-action-bg:linear-gradient(180deg,#563278,#382052);
  background:radial-gradient(ellipse at 50% 0%,#362244,transparent 44rem),var(--bg);color:var(--cream);
  font-family:var(--wf-sans),sans-serif;font-weight:400;
  min-height:100dvh;overflow-x:clip;box-sizing:border-box;padding-bottom:56px;
}
.boo-page *,.boo-page *::before,.boo-page *::after{box-sizing:border-box}
.boo-page button,.boo-page a{font-family:inherit}

/* Festival string lights: sagging wire, glowing bulbs that slowly cycle colour */
.boo-lights{position:relative;height:28px;pointer-events:none;overflow-x:clip;z-index:30}
.boo-wire{position:absolute;inset:0;width:100%;height:100%}
.boo-bulb{
  position:absolute;top:12px;width:11px;height:15px;margin-left:-5.5px;
  border-radius:50% 50% 55% 55%;background:#F97316;
  box-shadow:0 0 8px 2px rgba(249,115,22,.55),0 0 18px 6px rgba(249,115,22,.2);
  transition:transform .35s ease,filter .35s ease;
  animation:boo-cycle 9s linear var(--d,0s) infinite,boo-flick var(--f,2.4s) steps(1,end) var(--fd,0s) infinite;
}
.boo-bulb.is-pop{transform:scale(1.5);filter:brightness(1.6);opacity:1 !important}
@keyframes boo-cycle{
  0%,100%{background:#F97316;box-shadow:0 0 8px 2px rgba(249,115,22,.55),0 0 18px 6px rgba(249,115,22,.2)}
  25%{background:#9D5CFF;box-shadow:0 0 8px 2px rgba(157,92,255,.55),0 0 18px 6px rgba(157,92,255,.2)}
  50%{background:#C4B5FD;box-shadow:0 0 8px 2px rgba(196,181,253,.5),0 0 18px 6px rgba(196,181,253,.18)}
  75%{background:#F5A524;box-shadow:0 0 8px 2px rgba(245,165,36,.55),0 0 18px 6px rgba(245,165,36,.2)}
}
@keyframes boo-flick{0%,100%{opacity:1}22%{opacity:.25}30%{opacity:1}55%{opacity:.35}62%{opacity:1}80%{opacity:.6}86%{opacity:1}}
@media(prefers-reduced-motion:reduce){
  .boo-bulb{animation:none;transition:none}
  .boo-bulb:nth-child(even){background:#F5A524;box-shadow:0 0 8px 2px rgba(245,165,36,.5),0 0 16px 5px rgba(245,165,36,.18)}
}

.boo-now{margin:22px 0 14px;padding:14px;border:1px solid #F97316;border-radius:14px;background:#1C2230}
.boo-now p{margin:0 0 10px;color:#F5EFE6;font-size:16px;line-height:1.45;font-weight:800}
.boo-now nav{display:flex;flex-direction:column;gap:8px}
.boo-now a{display:flex;align-items:center;min-height:48px;padding:0 14px;border-radius:12px;background:#F97316;color:#0D1117;font-size:15px;font-weight:800;text-decoration:none}
.boo-now a.boo-now-quiet{background:transparent;color:#F5EFE6;border:1px solid #2D3748;font-weight:700}
.boo-now a:focus-visible{outline:2px solid #F97316;outline-offset:2px}
.boo-legal{margin:12px 0 0;font-size:12px;line-height:1.5;color:var(--muted)}
.boo-boo-row{display:flex;align-items:center;gap:12px;margin-top:18px}
.boo-art{position:relative;flex:0 0 64px;width:64px;height:64px}
.boo-art::before{content:"";position:absolute;inset:-10px;border-radius:50%;background:radial-gradient(circle,rgba(249,115,22,.2) 0%,rgba(249,115,22,0) 68%)}
.boo-art svg{position:relative;width:64px;height:64px;display:block}
.boo-bubble{flex:1;min-width:0;margin:0;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.4;color:var(--cream)}

.boo-picks-wrap{margin-top:8px}
.boo-picks-wrap summary{min-height:44px;padding-block:10px;color:var(--lav);cursor:pointer;font-size:14px;font-weight:600}
.boo-picks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}
.boo-picks button{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  min-height:56px;width:100%;margin:0;padding:10px 14px;
  background:var(--surface);color:var(--cream);border:1px solid var(--line);border-radius:12px;cursor:pointer;
  font-size:15px;line-height:1.25;font-weight:600;text-align:left;
}
.boo-picks button:last-child:nth-child(odd){grid-column:1 / -1}
.boo-picks button .boo-arrow{flex:0 0 auto;color:var(--orange);font-size:18px;line-height:1}
.boo-picks button[aria-pressed="true"]{border-color:var(--orange)}
.boo-jump:focus-visible,.boo-picks button:focus-visible,.boo-filters button:focus-visible,.boo-ask:focus-visible,.boo-buy:focus-visible,.boo-card a:focus-visible{outline:2px solid var(--lav);outline-offset:2px}

#boo-vault{margin-top:16px}
.boo-results-heading{margin:12px 0 6px;font-size:18px;color:var(--cream)}
.boo-guide-help{margin-top:24px}
.boo-archive{margin-top:24px}
.boo-filters{display:flex;flex-wrap:wrap;gap:6px}
.boo-filters button{min-height:44px;padding:6px 12px;border-radius:999px;cursor:pointer;background:transparent;color:var(--lav);border:1px solid var(--line);font-size:13px;font-weight:600}
.boo-filters button[aria-pressed="true"]{background:var(--lav);color:#040810;border-color:var(--lav)}
.boo-picked{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px}
.boo-picked p{margin:0;font-size:16px;font-weight:700;color:var(--cream)}
.boo-picked button{min-height:44px;padding:0 4px;background:none;border:0;cursor:pointer;color:var(--lav);font-size:14px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.boo-page .xm-card{
  --xm-cream:var(--cream);--xm-warm:#EEE6F1;--xm-soft:#D6C8DA;--xm-rose:#A578B7;--xm-ink:#21122E;
  background:linear-gradient(160deg,#412650,#211829);border-color:#A578B7;box-shadow:0 10px 26px #0B0510AA;
}
.boo-page .xm-photo{background:#23192D;border-color:#A578B7}
.boo-page .xm-chip{background:#402A50;color:#F2DDFF}
.boo-page .xm-buy{background:linear-gradient(180deg,#E8C7F4,#BA8FCE);box-shadow:0 4px 14px #C99BD83A}
.boo-page .xm-buy.is-muted{background:transparent;color:var(--cream);border-color:#796484;box-shadow:none}
.boo-page .xm-line .boo-when{white-space:normal}
.boo-tour-photo>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.boo-ph{position:absolute;inset:0;background:linear-gradient(180deg,#392447 0%,#20152A 100%)}
.boo-ph span{display:none}
.boo-ph::after{content:"";position:absolute;left:50%;top:50%;width:34%;aspect-ratio:1 / 1;transform:translate(-50%,-50%);background:url("/images/boo/boo_v8_clean_avatar.png") center / contain no-repeat;opacity:.16;filter:grayscale(1)}
.boo-alts{display:flex;flex-direction:column;gap:4px;margin:0;font-size:12.5px;line-height:1.35;color:#9A94A8}
.boo-alts a{color:var(--lav);font-weight:600;text-decoration:underline;text-underline-offset:2px;min-height:24px;display:inline-flex;align-items:center}
.boo-event{display:flex;align-items:center;justify-content:center;min-height:44px;color:var(--lav);font-size:13px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.boo-empty{margin:16px 0 0;color:var(--muted);font-size:14px}
.boo-jump{display:inline-flex;align-items:center;gap:6px;margin-top:4px;min-height:44px;padding:0;background:none;border:0;cursor:pointer;color:var(--lav);font-size:14px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
#boo-tours{margin-top:16px;scroll-margin-top:12px}
#boo-tours h2.boo-sec{margin:0 0 6px;font-size:22px;line-height:1.25;font-weight:700;color:var(--cream);min-height:0;display:block;-webkit-line-clamp:unset}
.boo-sec-lede{margin:0 0 14px;font-size:14px;line-height:1.5;color:var(--muted)}
.boo-rating{margin:0;font-size:13px;line-height:1.4;color:var(--cream);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.boo-rating b{color:#F5A524;font-weight:700}
.boo-tour-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
`;

function FestivalLights() {
  const rootRef = useRef(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === "undefined") return undefined;
    let reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* ignore */ }
    if (reduce) return undefined;
    const bulbs = Array.from(root.querySelectorAll(".boo-bulb"));
    bulbs.forEach((bulb) => {
      bulb.style.setProperty("--d", (-Math.random() * 14).toFixed(2) + "s");
      bulb.style.setProperty("--f", (1.6 + Math.random() * 2.2).toFixed(2) + "s");
      bulb.style.setProperty("--fd", (-Math.random() * 6).toFixed(2) + "s");
    });
    let timer = null;
    let off = null;
    const pop = () => {
      const bulb = bulbs[Math.floor(Math.random() * bulbs.length)];
      if (bulb) {
        bulb.classList.add("is-pop");
        off = setTimeout(() => bulb.classList.remove("is-pop"), 800);
      }
      timer = setTimeout(pop, 1200 + Math.random() * 2000);
    };
    timer = setTimeout(pop, 2500);
    return () => { clearTimeout(timer); clearTimeout(off); };
  }, []);
  return (
    <div className="boo-lights" aria-hidden="true" ref={rootRef}>
      <svg className="boo-wire" viewBox="0 0 1200 28" preserveAspectRatio="none">
        <path d={WIRE_PATH} fill="none" stroke="rgba(148,163,184,.4)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: BULB_COUNT }, (_, i) => (
        <span
          key={i}
          className="boo-bulb"
          style={{
            left: (((i + 0.5) / BULB_COUNT) * 100).toFixed(2) + "%",
            "--d": "-" + ((i * 1.9) % 14).toFixed(1) + "s",
            "--f": (3 + ((i * 37) % 40) / 10).toFixed(1) + "s",
            "--fd": "-" + ((i * 1.3) % 6).toFixed(1) + "s",
          }}
        />
      ))}
    </div>
  );
}

const ICON = { fill: "none", stroke: "#9A94A8", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

function PhotoStrip({ photos, priority }) {
  const [active, setActive] = useState(0);
  const onScroll = (event) => {
    const el = event.currentTarget;
    if (!el.clientWidth) return;
    setActive(Math.max(0, Math.min(photos.length - 1, Math.round(el.scrollLeft / el.clientWidth))));
  };
  const list = photos.length ? photos : [null];
  return (
    <div className="boo-photo xm-photo" data-photo-strip="" data-photo-count={photos.length}>
      <div className="boo-strip xm-strip" onScroll={onScroll} role="group" aria-label="Venue photos" tabIndex={photos.length > 1 ? 0 : undefined}>
        {list.map((photo, i) => (
          <div className="boo-slide xm-slide" key={photo ? photo.src : "empty"}>
            <GuidePhoto
              src={photo ? photo.src : ""}
              alt={photo ? photo.alt : ""}
              width={photo ? photo.width : undefined}
              height={photo ? photo.height : undefined}
              sizes="(min-width: 960px) 458px, (min-width: 720px) 48vw, calc(100vw - 32px)"
              loading={i === 0 && priority ? "eager" : "lazy"}
              fallbackClassName="boo-ph"
              fallbackText=""
            />
            <SlideCredit photo={photo} />
          </div>
        ))}
      </div>
      {photos.length > 1 ? (
        <div className="boo-dots xm-dots" aria-hidden="true">
          {photos.map((photo, i) => <i key={photo.src} className={i === active ? "is-on" : ""} />)}
        </div>
      ) : null}
    </div>
  );
}

function SlideCredit({ photo }) {
  if (!photo || !photo.credit) return null;
  const href = (photo.source === "google" || photo.source === "vault") ? (photo.authorUri || photo.mapsUri) : null;
  return (
    <p className="boo-credit xm-credit">
      {href ? <a href={href} target="_blank" rel="noopener nofollow">{photo.credit}</a> : photo.credit}
    </p>
  );
}

function TourCard({ t, priority }) {
  const chipText = [t.formatLabel, t.duration].filter(Boolean).join(" · ");
  return (
    <article id={"tour-" + t.id} data-tour-id={t.id} data-tour-kind={t.kind || undefined} className="boo-card xm-card">
      <div className="boo-tour-photo xm-photo" data-tour-photo="">
        <GuidePhoto
          src={t.photo.src}
          alt={t.photo.alt}
          width={t.photo.width}
          height={t.photo.height}
          sizes="(min-width: 960px) 458px, (min-width: 720px) 48vw, calc(100vw - 32px)"
          loading={priority ? "eager" : "lazy"}
          fallbackClassName="boo-ph"
          fallbackText=""
        />
        <SlideCredit photo={t.photo} />
      </div>
      <div className="boo-body xm-body">
        {chipText ? <span className="boo-chip xm-chip">{chipText}</span> : null}
        <h3>{t.name}</h3>
        {t.ratingLabel ? <p className="boo-rating">{t.ratingLabel}</p> : <p className="boo-rating" aria-hidden="true">&nbsp;</p>}
        <p className="boo-line xm-line boo-city">
          <svg viewBox="0 0 16 16" {...ICON}><path d="M8 14.5s4.5-4 4.5-7.5a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.5 4.5 7.5z" /><circle cx="8" cy="7" r="1.6" /></svg>
          <span>{t.place}</span>
        </p>
        <div className="boo-bottom xm-bottom">
          {t.cta && t.cta.href ? (
            <>
              <p className="boo-pricerow xm-pricerow" aria-label={t.priceLabel + (t.priceUnit ? " " + t.priceUnit : "")}>
                <span className="boo-from xm-from">from</span>
                <span className="boo-amt xm-amt">{"$" + Math.round(t.fromPrice)}</span>
                {t.priceUnit ? <span className="boo-from xm-from">{t.priceUnit}</span> : null}
              </p>
              <a className="boo-buy xm-buy" href={t.cta.href} target="_blank" rel="sponsored nofollow noopener">{t.cta.label}</a>
              <GuideCommissionLine />
              <p className="boo-via xm-via">{t.cta.via}</p>
            </>
          ) : (
            <p className="boo-note xm-note">{t.cta && t.cta.label}</p>
          )}
        </div>
      </div>
    </article>
  );
}

function TourSection({ chrome, tours, regions, headingId }) {
  const [region, setRegion] = useState("all");
  const shown = region === "all" ? tours : tours.filter((t) => t.region === region);
  const counts = new Map(regions.map((r) => [r.id, r.id === "all" ? tours.length : tours.filter((t) => t.region === r.id).length]));
  const pick = (id) => {
    setRegion(id);
    trackHauntEvent("boo_tour_region_applied", { region_id: id });
  };
  return (
    <div id="boo-tours" data-haunt-tours="">
      <h2 id={headingId} className="boo-sec">{chrome.toursTitle}</h2>
      <p className="boo-sec-lede">{chrome.toursLede}</p>
      <div className="boo-filters" role="toolbar" aria-label={chrome.toursTitle}>
        {regions.filter((r) => counts.get(r.id) > 0).map((r) => (
          <button type="button" key={r.id} aria-pressed={region === r.id} onClick={() => pick(r.id)}>{r.label}</button>
        ))}
      </div>
      <div className="boo-vault-grid xm-grid">
        {shown.map((t, i) => <TourCard key={t.id} t={t} priority={i < 2} />)}
      </div>
    </div>
  );
}


export default function BoHalloweenHaunt({ model, share = null, initialFilter = "all", showHolidayNow = false }) {
  const { chrome, filters, haunts, picks } = model;
  const tours = Array.isArray(model.tours) ? model.tours : [];
  const eventTours = Array.isArray(model.eventTours) ? model.eventTours : [];
  const tourRegions = Array.isArray(model.tourRegions) ? model.tourRegions : [];
  const bookableEventTours = eventTours.filter((tour) => tour.cta?.href);
  const hauntTotal = haunts.length + bookableEventTours.length;
  const hasSeasonalEvents = hauntTotal > 0;
  // PR #2017 showed tours only after the Ghost tours chip. The default view
  // stacks the haunt grid and the full tour section again. When every haunt
  // has expired, open on that chip so the page is not an empty grid.
  const [filter, setFilter] = useState(
    initialFilter === "all" && !hasSeasonalEvents && tours.length && tourRegions.length ? "tours" : initialFilter
  );
  const [selectedPickId, setSelectedPickId] = useState(null);

  const selectedPick = picks.find((p) => p.id === selectedPickId) || null;
  const isFamilyMode = filter === "family" || Boolean(selectedPick && selectedPick.filterId === "family");
  const visibleTours = isFamilyMode ? tours.filter((t) => !t.adultOnly) : tours;
  // Owner (2026-10-30, #2068): most popular first. The tours arrive sorted by
  // traveler review count, so the one grid keeps that order and the approved
  // picks sit wherever their popularity puts them, each exactly once.
  const gridTours = visibleTours;
  const tourReady = !selectedPick && visibleTours.length > 0 && tourRegions.length > 0;
  const toursOnly = tourReady && filter === "tours";
  // Family view keeps the (family-safe) ghost tour system under its haunts too,
  // now that the featured block no longer exists on its own.
  const toursUnderHaunts = tourReady && (filter === "all" || filter === "family");
  const shown = selectedPick
    ? (selectedPick.shortlistIds || [selectedPick.hauntId]).map((id) => haunts.find((h) => h.id === id)).filter(Boolean)
    : filter === "all"
      ? haunts
      : haunts.filter((row) => row.filters.includes(filter));
  // Haunted attractions sold by Viator ride in the haunt grid (never behind the ghost tour chip).
  const endedEvents = selectedPick || (filter !== "all" && !toursOnly) ? [] : eventTours.filter((t) => !t.cta?.href);
  const shownEvents = selectedPick ? [] : bookableEventTours.filter((tour) => filter === "all" || tour.filters.includes(filter));
  const toursChip = tours.length && tourRegions.length ? { id: "tours", label: "Ghost tours (" + tours.length + ")" } : null;

  const scrollToVault = () => {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      const node = document.getElementById("boo-filters");
      if (node && typeof node.scrollIntoView === "function") {
        const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        node.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      }
    });
  };

  const pickScare = (item) => {
    setSelectedPickId(item.id);
    trackHauntEvent("boo_preference_applied", {
      pick_id: item.id,
      filter_id: item.filterId || "all",
      shortlist_count: (item.shortlistIds || []).length,
    });
    scrollToVault();
  };

  const applyFilter = (id) => {
    setSelectedPickId(null);
    setFilter(id);
    trackHauntEvent("boo_preference_applied", { filter_id: id, pick_id: "none" });
  };
  const openTours = () => {
    applyFilter("tours");
    scrollToVault();
  };

  return (
    <section className="boo-page" aria-labelledby="boo-title" data-analytics-page="halloween_haunts">
      <style dangerouslySetInnerHTML={styleHtml(STATEWIDE_HOLIDAY_HEADER_CSS + XM_CARD_CSS + CSS)} />
      <CommerceClickBeacon surface="halloween_haunts" />
      <StatewideHolidayHeader decoration={<FestivalLights />} />

      <div className="xm-main">
        <StatewideHolidayIntro id="boo-hero" titleId="boo-title" title={chrome.title}
          summary={hasSeasonalEvents
            ? `Prices, dates and hours for ${hauntTotal} Florida ${hauntTotal === 1 ? "Halloween event" : "haunts and Halloween events"}.`
            : tours.length ? "Seasonal Halloween events have ended. Browse year round ghost tours across Florida." : "Check back for confirmed Halloween dates and tickets."}
          quickLinks={<StatewideHolidayQuickLinks ticketsId="boo-results" filtersId="boo-filters" />}
          actions={<>
            <button type="button" className="boo-ask xm-ask" onClick={openBoo}>{chrome.ask}</button>
            {share ? <div className="xm-share">{share}</div> : null}
          </>}
        />
        <p className="boo-legal">{chrome.disclosure}</p>

        <section id="boo-vault" data-haunt-vault="" aria-labelledby="boo-results-heading">
          <div id="boo-filters" data-holiday-jump-target="" className="boo-filters" role="toolbar" aria-label={chrome.eyebrow} tabIndex={-1}>
            {filters.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={!selectedPick && filter === item.id}
                aria-controls="boo-results"
                onClick={() => applyFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
            {toursChip ? (
              <button
                type="button"
                data-filter-id="tours"
                aria-pressed={!selectedPick && filter === "tours"}
                aria-controls="boo-results"
                onClick={() => applyFilter("tours")}
              >
                {toursChip.label}
              </button>
            ) : null}
          </div>
          {picks.length ? (
            <details className="boo-picks-wrap">
              <summary>{chrome.pick}</summary>
              <div className="boo-picks" role="toolbar" aria-label={chrome.pick}>
                {picks.map((item) => (
                  <button type="button" key={item.id} aria-pressed={selectedPickId === item.id} onClick={() => pickScare(item)}>
                    <span>{item.label}</span>
                    <span className="boo-arrow" aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
            </details>
          ) : null}
          <div id="boo-results" data-holiday-jump-target="" tabIndex={-1}>
            {!toursOnly ? <h2 id="boo-results-heading" className="boo-results-heading">Halloween events and tickets</h2> : null}

            {selectedPick ? (
              <div className="boo-picked" data-boo-shortlist={selectedPick.id}>
                <p>{selectedPick.label}</p>
                <button type="button" onClick={() => applyFilter("all")}>{"Show all " + hauntTotal}</button>
              </div>
            ) : null}

            {toursOnly ? (
              <TourSection chrome={chrome} tours={gridTours} regions={tourRegions} headingId="boo-results-heading" />
            ) : shown.length || shownEvents.length ? (
              <div className="boo-vault-grid xm-grid">
                {shown.map((row) => (
                  <article
                    key={row.id}
                    id={"haunt-" + row.id}
                    data-haunt-id={row.id}
                    data-place-id={row.eventId || row.id}
                    className="boo-card xm-card"
                  >
                    <PhotoStrip photos={row.photos || (row.photo ? [row.photo] : [])} priority={shown.indexOf(row) < 2} />
                    <div className="boo-body xm-body">
                      <span className="boo-chip xm-chip">{photoChip(row)}</span>
                      <h3>{row.name}</h3>
                      <p className="boo-line xm-line">
                        <svg viewBox="0 0 16 16" {...ICON}><circle cx="8" cy="8" r="6.2" /><path d="M8 4.6V8l2.3 1.5" /></svg>
                        <span className="boo-when">{row.timing}</span>
                      </p>
                      <p className="boo-line xm-line boo-city">
                        <svg viewBox="0 0 16 16" {...ICON}><path d="M8 14.5s4.5-4 4.5-7.5a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.5 4.5 7.5z" /><circle cx="8" cy="7" r="1.6" /></svg>
                        <span>{row.city}</span>
                      </p>
                      <div className="boo-bottom xm-bottom">
                        {(() => {
                          const price = priceParts(row);
                          return price.note ? (
                            <p className="boo-note xm-note">{price.note}</p>
                          ) : (
                            <p className="boo-pricerow xm-pricerow" aria-label={row.priceLabel}>
                              {price.from ? <span className="boo-from xm-from">from</span> : null}
                              <span className="boo-amt xm-amt">{price.text}</span>
                            </p>
                          );
                        })()}
                        {row.bookable === false && Array.isArray(row.alternatives) && row.alternatives.length ? (
                          <p className="boo-alts" data-haunt-alternatives="">
                            <span>Still bookable:</span>
                            {row.alternatives.map((id) => haunts.find((h) => h.id === id)).filter(Boolean).map((alt) => (
                              <a key={alt.id} href={"#haunt-" + alt.id} onClick={() => { setSelectedPickId(null); setFilter("all"); }}>{alt.name}</a>
                            ))}
                          </p>
                        ) : null}
                        <a className={"boo-buy xm-buy" + (row.bookable === false ? " is-muted" : "")} href={row.cta.href} target={row.cta.kind === "affiliate" ? "_blank" : undefined} rel={row.cta.kind === "affiliate" ? "sponsored nofollow noopener" : row.cta.rel} data-commerce-owner={row.cta.kind === "organizer" ? "BoHalloweenHaunt" : undefined} onClick={row.cta.kind === "organizer" ? () => organizerTap(row) : undefined}>{row.cta.label}</a>
                        {row.cta.kind === "affiliate" ? <GuideCommissionLine /> : null}
                        <p className="boo-via xm-via">{row.cta.via}</p>
                        <a className="boo-event" href={row.eventHref}>{chrome.eventPage}</a>
                      </div>
                    </div>
                  </article>
                ))}
                {shownEvents.map((t, i) => <TourCard key={t.id} t={t} priority={shown.length + i < 2} />)}
              </div>
            ) : toursUnderHaunts ? null : (
              <p className="boo-empty">{chrome.empty}</p>
            )}
            {toursUnderHaunts ? <TourSection chrome={chrome} tours={gridTours} regions={tourRegions} /> : null}
          </div>
        </section>

        <div className="boo-guide-help">
          <div className="boo-boo-row">
            <div className="boo-art">
              <svg viewBox="0 0 96 96" role="img" aria-label={chrome.videoLabel}>
                <image href={BOO_ART} x="0" y="0" width="96" height="96" preserveAspectRatio="xMidYMid meet" />
              </svg>
            </div>
            <p className="boo-bubble">Not sure where to go? Ask me and I will point you to a night.</p>
          </div>
          {toursChip ? <button type="button" className="boo-jump" onClick={openTours}>{chrome.toursJump}<span aria-hidden="true">↓</span></button> : null}
        </div>
        {showHolidayNow && !hasSeasonalEvents ? (
          <aside className="boo-now" data-holiday-now="" aria-label="What is on now">
            <p>Halloween nights are over. Christmas in Florida is on now.</p>
            <nav aria-label="Current plans">
              <a href="/christmas-in-florida">Christmas in Florida</a>
              <a className="boo-now-quiet" href="/guides/things-to-do-orlando-not-theme-parks">Orlando beyond the parks</a>
              <a className="boo-now-quiet" href="/guides/things-to-do-sarasota">Things to do in Sarasota</a>
            </nav>
          </aside>
        ) : null}
        {endedEvents.length ? (
          <section className="boo-archive" aria-labelledby="boo-archive-title">
            <h2 id="boo-archive-title" className="boo-results-heading">Past Halloween events</h2>
            <div className="boo-vault-grid xm-grid">
              {endedEvents.map((t) => <TourCard key={t.id} t={t} />)}
            </div>
          </section>
        ) : null}
      </div>
    </section>
  );
}
