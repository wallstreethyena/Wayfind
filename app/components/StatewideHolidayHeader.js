import { activeSeasonalMark } from "../../lib/seasonalBrand.js";
import { styleHtml } from "../../lib/styleHtml.js";

// Shared statewide landing header and compact opening from Christmas in Florida.
// The landing owns its theme colors, listings and actions.
export const STATEWIDE_HOLIDAY_HEADER_CSS = `
/* Keep the same inset on each holiday page. Seasonal art occupies this space
   without setting the position of the logo or the navigation link. */
.wf-topbar.xm-topbar{background:transparent;border:0;padding:calc(52px + env(safe-area-inset-top, 0px)) 16px 6px;position:relative;z-index:20}
.xm-topbar .xm-top-decoration{position:absolute;inset:0 0 auto;pointer-events:none}
.xm-topbar .xm-topin{max-width:800px;margin:0 auto}
.xm-topbar .wf-topbar-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0}
.xm-topbar .wf-wordmark{display:flex;align-items:center;gap:5px;flex-shrink:0;filter:drop-shadow(0 4px 12px rgba(0,0,0,.3));text-decoration:none}
.xm-topbar .wf-wordmark-text{display:block;flex:none;width:min(154.05px,40vw);height:39.06px;background-image:url("/brand/wayfind-wordmark-original-v3.png");background-image:image-set(url("/brand/opt/wordmark-original-v3-400.avif") type("image/avif"),url("/brand/opt/wordmark-original-v3-400.webp") type("image/webp"));background-repeat:no-repeat;background-size:contain;background-position:center}
.xm-goto{
  flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 16px;border-radius:999px;
  background:#F97316;color:#0D1117;font-size:13px;font-weight:800;text-decoration:none;white-space:nowrap;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 7px 14px rgba(249,115,22,.22);
}
.xm-goto:focus-visible{outline:2px solid #F97316;outline-offset:2px;border-radius:6px}
.xm-main{position:relative;z-index:2;max-width:720px;margin:0 auto;padding:26px 16px 0}
.xm-hero h1{margin:0 0 6px;font-size:26px;line-height:1.2;font-weight:700;color:var(--cream);letter-spacing:-.01em;text-wrap:balance;text-shadow:0 2px 10px rgba(30,0,6,.6)}
.xm-lede{margin:4px 0 0;font-size:15px;line-height:1.5;color:var(--muted)}
.xm-hero-actions{display:flex;align-items:center;gap:10px;margin-top:16px}
.xm-ask{flex:1;min-width:0;min-height:48px;border-radius:12px;border:1px solid var(--line);cursor:pointer;background:var(--wf-holiday-action-bg,linear-gradient(180deg,#E0303F,#B01728));color:var(--wf-holiday-action-text,#fff);font-size:15px;font-weight:700;box-shadow:0 0 14px rgba(232,180,138,.2)}
.xm-hero-actions>a.xm-ask{display:inline-flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;padding:0 10px}
.xm-share{display:flex;flex:0 0 auto;justify-content:flex-start}
.xm-share button,.xm-share a{min-height:44px}
.xm-ask:focus-visible{outline:2px solid #FFD9AE;outline-offset:2px}
.xm-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:12px}
/* Phones (owner 2026-12-03): when the hero carries Tickets / Filters links,
   its actions (Share; Ask Santa is the bottom Santa bar on phones) sit on the
   same row instead of a row of their own below the intro. */
@media(max-width:600px){.xm-hero:has(>.wf-holiday-quick-links){display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:8px;align-items:end}.xm-hero:has(>.wf-holiday-quick-links)>*{grid-column:1/-1;order:4}.xm-hero:has(>.wf-holiday-quick-links)>h1{order:1}.xm-hero:has(>.wf-holiday-quick-links)>.xm-resale{order:2}.xm-hero:has(>.wf-holiday-quick-links)>.wf-holiday-quick-links{grid-column:1;order:3}.xm-hero:has(>.wf-holiday-quick-links)>.xm-hero-actions{grid-column:2;order:3;justify-content:flex-end;min-width:0;min-height:44px;margin-top:8px}.xm-hero:has(>.wf-holiday-quick-links)>.xm-hero-actions .xm-ask{flex:0 1 auto;box-sizing:border-box;min-height:44px;height:44px;padding:0 10px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xm-hero:has(>.wf-holiday-quick-links)>.xm-lede{order:5}}
/* Make space for the fourth control while the phone chat is loading. */
@media(max-width:380px){
  .xm-hero:has(>.xm-hero-actions .xm-ask)>.wf-holiday-quick-links a{padding-inline:5px}
  .xm-hero:has(>.wf-holiday-quick-links)>.xm-hero-actions:has(.xm-ask){gap:6px}
}
@media(max-width:600px){.xm-hero h1{font-size:22px}.xm-lede{font-size:14px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.xm-hero-actions{margin-top:12px}}
@media(min-width:720px){.xm-main{max-width:960px}.xm-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

function seasonalMarkCss(mark) {
  const width = (49.1 * mark.width / mark.height).toFixed(1);
  return `.xm-topbar .wf-wordmark.is-seasonal{gap:0}.xm-topbar .wf-wordmark.is-seasonal .wf-wordmark-text{width:min(${width}px,40vw);height:49.1px;background-image:url("${mark.png}");background-image:image-set(url("${mark.avif}") type("image/avif"),url("${mark.webp}") type("image/webp"));background-position:center;background-size:contain}`;
}

export default function StatewideHolidayHeader({ decoration } = {}) {
  const seasonal = activeSeasonalMark();
  return (
    <div className="wf-topbar xm-topbar">
      {seasonal ? <style dangerouslySetInnerHTML={styleHtml(seasonalMarkCss(seasonal))} /> : null}
      {decoration ? <div className="xm-top-decoration" aria-hidden="true">{decoration}</div> : null}
      <div className="xm-topin">
        <div className="wf-topbar-row">
          <a className={"wf-wordmark" + (seasonal ? " is-seasonal" : "")} href="/" aria-label="Wayfind home">
            <span className="wf-wordmark-text" aria-hidden="true" />
          </a>
          <a className="xm-goto" href="/">Go to Wayfind<span aria-hidden="true">→</span></a>
        </div>
      </div>
    </div>
  );
}

export function StatewideHolidayIntro({ title, titleId = "xm-title", id = "xm-hero", summary, actions, notice, quickLinks, children }) {
  return (
    <div className="xm-hero" id={id} data-boo-clear="">
      <h1 id={titleId}>{title}</h1>
      {notice}
      {quickLinks}
      {children}
      {summary ? <p className="xm-lede">{summary}</p> : null}
      {actions ? <div className="xm-hero-actions">{actions}</div> : null}
    </div>
  );
}
