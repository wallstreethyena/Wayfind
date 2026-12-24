import { styleHtml } from "../../lib/styleHtml.js";
// Shared presentation for curated and provider event detail pages.
// Booking controls remain their existing attributed, availability-gated components.
export const EVENT_EXPERIENCE_CSS = `
@media(max-width:340px){.wf-event-experience .wf-place-card .wf-sheet-card-actions:has(.wf-place-card-like){column-gap:2px!important}}
.wf-event-experience,.wf-event-experience *,.wf-event-experience *:before,.wf-event-experience *:after{box-sizing:border-box}
.wf-event-experience{background:#080b10;color:#f5f4ef;font-family:var(--wf-sans);min-height:100dvh}
.wf-event-wrap{max-width:1344px;margin:0 auto;padding:28px 48px 70px}
.wf-event-experience a:focus-visible,.wf-event-experience button:focus-visible{outline:3px solid #ff782f;outline-offset:5px}
.wf-event-brand{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-bottom:28px}
.wf-event-brand img{width:145px;height:auto}
.wf-event-brand[data-wf-brand-link="none"]>div{flex:1 1 auto;justify-content:space-between}
.wf-event-hero{display:block;margin:24px auto 40px;max-width:980px;border:1px solid #27313d;border-radius:24px;background:#111821;overflow:hidden}
/* The wrapper owns portrait geometry; intrinsic image dimensions cannot stretch the rail. */
/* Owner, 2026-12-22 (global): the credit is one short line at the bottom of the picture. */
.wf-event-media{position:relative;min-width:0;max-width:100%}.wf-event-media>p{padding:0 24px}
.wf-event-photo-caption{padding:12px 24px 4px;color:#c9d1d9;font-size:13px;line-height:1.5}
.wf-event-media h2{font-size:20px;font-weight:600;margin:0 0 16px}
.wf-event-photo-rail{display:flex;align-items:flex-start;gap:16px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none;touch-action:pan-x pan-y;padding:0 0 16px;max-width:100%;border-radius:18px}
.wf-event-photo-rail::-webkit-scrollbar{display:none}
.wf-event-photo-rail:focus-visible{outline:3px solid #ff782f;outline-offset:4px}
.wf-event-photo{position:relative;flex:0 0 252px;width:252px;height:448px;max-width:100%;background:#141a16;border:1px solid #27313d;border-radius:18px;overflow:hidden;min-width:0;scroll-snap-align:start;scroll-snap-stop:always}
.wf-event-photo img{display:block;width:100%;height:100%;object-fit:cover;background:#111612}.wf-event-photo-credit,.wf-event-media [data-event-hero-credit]{position:absolute;left:6px;right:8px;bottom:6px;z-index:2;margin:0!important;padding:0!important;background:transparent;color:rgba(255,255,255,.6)!important;font-size:9.5px!important;font-weight:500;line-height:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.85),0 0 6px rgba(0,0,0,.6);pointer-events:none}.wf-event-photo-credit a,.wf-event-media [data-event-hero-credit] a{color:inherit!important;font-weight:inherit!important;text-decoration:underline;text-underline-offset:2px;pointer-events:auto}.wf-event-media[data-past-first-photo] [data-event-hero-credit]:not([data-credit-every-photo],.wf-event-photo-credit){display:none}
/* Owner report 2026-11-16: the old full-width first photo + 216px photos under a
   proximity snap made swipes land between mixed widths. Owner follow-up the same
   night: no photo may be cut off at the edge ("I want the images not to be cut
   off"), so every hero photo fills the card on its own and one swipe moves
   exactly one photo. The counter and dots (EventPhotoRailControls) say there
   are more photos; nothing peeks in and nothing moves on its own. */
/* Owner, 2026-11-18 ("fix it globally"): the box was a fixed short height, so on
   tablets and computers a normal 3:2 photo lost a third of its top and bottom.
   The box now has the photo's own shape (3:2), capped so it never fills more
   than ~72% of the screen. */
.wf-event-hero .wf-event-photo-rail{padding:0;gap:0;border-radius:0}.wf-event-hero .wf-event-photo{height:auto;aspect-ratio:3/2;max-height:min(72vh,660px);flex:0 0 100%;width:100%;border:0;border-radius:0}.wf-event-hero .wf-event-photo:only-child{flex:0 0 100%;width:100%}
/* The img reserves its own box. height:100% against an auto-height parent
   collapses until the file arrives on engines that won't resolve that cycle. */
.wf-event-hero .wf-event-photo img{width:100%;height:auto;aspect-ratio:3/2;object-fit:cover}
.wf-event-hero .wf-event-photo-rail:has(>.wf-event-photo+.wf-event-photo){margin-bottom:26px}
.wf-event-photo-rail[data-zoomable] .wf-event-photo img{cursor:zoom-in;-webkit-touch-callout:none}
.wf-event-rail-arrow{position:absolute;z-index:3;display:none;width:44px;height:44px;border-radius:22px;border:1px solid rgba(255,255,255,.28);background:rgba(8,11,16,.72);color:#fff;font-size:26px;line-height:40px;cursor:pointer}
@media(hover:hover) and (pointer:fine){.wf-event-rail-arrow{display:block}}
.wf-event-photo-fallback{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:linear-gradient(155deg,#1B2433,#0D1117);color:#FFC08F}
.wf-event-photo-fallback span{font-size:36px;font-weight:800}
.wf-event-photo-fallback small{font-size:12px;color:#aab4c2}
.wf-event-booking{padding:30px;border:0;background:#111821;min-width:0}
.wf-event-booking>a,.wf-event-booking a[rel~="sponsored"]{max-width:100%;white-space:normal;text-align:center;overflow-wrap:anywhere;line-height:1.4!important}
.wf-event-booking h1{font-size:clamp(32px,3.5vw,48px)!important;line-height:1.07!important;letter-spacing:-1.4px;color:#f5f4ef!important;font-weight:600!important;margin:16px 0 24px!important;overflow-wrap:anywhere}
.wf-event-eyebrow{color:#ff9a55;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;font-weight:600}
.wf-event-date{font-size:18px;line-height:1.5;color:#d7dde5;margin:0 0 20px}
.wf-event-price{font-size:24px;line-height:1.4;font-weight:600;margin:24px 0 12px;color:#f5f4ef}
.wf-event-booking-note{font-size:13px;line-height:1.6;color:#aab4c2;margin:14px 0 0}
.wf-event-summary{display:grid;gap:12px;border-top:1px solid #27313d;padding-top:22px;margin:22px 0 0}
.wf-event-fact{display:grid;grid-template-columns:100px minmax(0,1fr);gap:14px;font-size:15px;line-height:1.5;min-width:0}
.wf-event-fact dt{color:#9eaab7;font-weight:600}
.wf-event-fact dd{margin:0;min-width:0;overflow-wrap:anywhere;color:#e6edf3}
.wf-event-quick{margin-top:18px;min-width:0}.wf-event-quick>*{margin-bottom:0!important}
.wf-event-reason{margin-top:24px;line-height:1.6;overflow-wrap:anywhere}
.wf-event-reason h2{font-size:19px;font-weight:600;margin:18px 0 8px}
.wf-event-reason p:last-child{margin-bottom:0!important}
.wf-event-similar{display:inline-flex;align-items:center;gap:7px;min-height:44px;margin-top:12px;color:var(--wf-event-accent,#ff9a55);font-weight:750;text-underline-offset:3px}
.wf-event-actions{display:flex;flex-direction:column;gap:18px;border-top:1px solid #27313d;padding-top:24px;margin-top:24px;min-width:0;isolation:isolate}
.wf-event-actions>*,.wf-event-actions>section{margin:0!important;min-width:0;max-width:100%}
.wf-event-actions button{max-width:100%;white-space:normal;overflow-wrap:anywhere;line-height:1.4}
.wf-event-booking .wf-event-jump{display:inline-flex;align-items:center;width:fit-content;max-width:100%;min-height:44px;padding:10px 16px;border-radius:13px;background:#ff782f;color:#171108;text-decoration:none;font-weight:800;line-height:24px;overflow-wrap:anywhere}
.wf-event-secondary-actions>div{display:flex;flex-wrap:wrap;gap:10px}
.wf-event-story{margin:0;line-height:1.6}
.wf-event-story-label{color:#ff9a55;font-size:12px;font-weight:600;letter-spacing:1px;text-transform:uppercase}

/* Section tab rail (EventSectionNav). Owner report 2026-11-27: it slid under
   the Christmas lights, looked unfinished, gave no sideways cue and was a black
   bar on a red page. It now floats BELOW any fixed top bar (--wf-fixed-top is
   set by the garland, lib/christmasBackdrop.js), takes its colors from the
   theme variables below (the Christmas season overrides them), highlights the
   section being read, and fades the edge with an arrow when more tabs hide off
   screen. Guarded by scripts/check-sticky-under-garland.mjs. */
.wf-event-section-nav{--wf-nav-bg:rgba(15,20,28,.92);--wf-nav-solid:#0f141c;--wf-nav-line:rgba(255,255,255,.10);--wf-nav-tab:rgba(255,255,255,.05);--wf-nav-tab-line:rgba(255,255,255,.13);--wf-nav-text:#f4ece4;position:sticky;top:calc(var(--wf-fixed-top,0px) + var(--wf-nav-gap,8px));z-index:34;max-width:980px;margin:0 auto 18px;border:1px solid var(--wf-nav-line);border-radius:22px;background:var(--wf-nav-bg);-webkit-backdrop-filter:blur(14px) saturate(140%);backdrop-filter:blur(14px) saturate(140%);box-shadow:0 10px 26px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.06);overflow:hidden}
.wf-event-section-nav[hidden]{display:none}
/* Empty until the client reads the sections. Reserve the one-row bar when
   those sections are already in the HTML, so filling the links does not push
   the hero. A page with no sections keeps display:none (no empty gap). */
.wf-event-section-nav[data-section-nav="pending"]{display:none}
.wf-event-wrap:has([data-event-section][id])>.wf-event-section-nav[data-section-nav="pending"]{display:block;visibility:hidden;min-height:58px;pointer-events:none;overflow:hidden}
.wf-event-section-rail{position:relative;display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:8px;scroll-padding-inline:48px}
.wf-event-section-rail::-webkit-scrollbar{display:none}
.wf-event-section-rail a{flex:0 0 auto;display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border:1px solid var(--wf-nav-tab-line);border-radius:999px;background:var(--wf-nav-tab);color:var(--wf-nav-text);text-decoration:none;font-size:14px;font-weight:600;line-height:1;white-space:nowrap;transition:background-color .18s ease,border-color .18s ease,color .18s ease,box-shadow .18s ease}
.wf-event-section-rail a:hover{border-color:#ff9a55;color:#fff}
.wf-event-section-rail a[aria-current="true"]{background:linear-gradient(180deg,#FF9B47,#F97316 60%,#EA6A0F);border-color:rgba(255,190,140,.6);color:#1f0d02;box-shadow:0 4px 12px rgba(249,115,22,.32)}
.wf-event-section-rail a:focus-visible{outline:3px solid #ff782f;outline-offset:2px}
.wf-event-section-nav::before,.wf-event-section-nav::after{content:"";position:absolute;top:0;bottom:0;z-index:1;width:64px;pointer-events:none;opacity:0;transition:opacity .2s ease}
.wf-event-section-nav::before{left:0;background:linear-gradient(90deg,var(--wf-nav-solid) 35%,rgba(0,0,0,0))}
.wf-event-section-nav::after{right:0;background:linear-gradient(270deg,var(--wf-nav-solid) 35%,rgba(0,0,0,0))}
.wf-event-section-nav[data-more-left]::before,.wf-event-section-nav[data-more-right]::after{opacity:1}
.wf-event-section-more{position:absolute;top:50%;z-index:2;display:none;align-items:center;justify-content:center;width:34px;height:34px;margin-top:-17px;padding:0;border:1px solid rgba(255,154,85,.6);border-radius:50%;background:var(--wf-nav-solid);color:#ffad72;font:700 22px/1 var(--wf-sans,system-ui);cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.4)}
.wf-event-section-more:before{content:"";position:absolute;inset:-6px}
.wf-event-section-more span{display:block;margin-top:-3px}
.wf-event-section-more[data-side="left"]{left:7px}.wf-event-section-more[data-side="right"]{right:7px}
.wf-event-section-nav[data-more-left] .wf-event-section-more[data-side="left"],.wf-event-section-nav[data-more-right] .wf-event-section-more[data-side="right"]{display:flex}
@media(prefers-reduced-motion:reduce){.wf-event-section-rail a,.wf-event-section-nav::before,.wf-event-section-nav::after{transition:none}}
.wf-event-experience [data-event-section],.wf-event-experience #event-schedule{scroll-margin-top:calc(var(--wf-fixed-top,0px) + 92px)}.wf-event-experience [data-event-section]:focus{outline:none}
.wf-event-content{max-width:820px;margin:40px auto 0;line-height:1.75}
.wf-event-content[data-editorial-wide]{max-width:none}
[data-editorial-guide] [data-editorial-body] :where(article,section,div)[id]{scroll-margin-top:calc(var(--wf-fixed-top,0px) + 92px)}
.wf-event-experience .wfw{margin:40px 0}
.wf-event-experience .wfw-card{background:#111821;border:1px solid #27313d;box-shadow:none;border-radius:20px}
.wf-event-experience .wfw-card:before{display:none}
.wf-event-experience .wfw-head{padding:28px}
.wf-event-experience .wfw-name{font-weight:600;font-size:30px;letter-spacing:-.8px}
.wf-event-experience .wfw-k{color:#ff9a55;font-weight:600;letter-spacing:1.5px;font-size:12px}
.wf-event-experience .wfw-map{padding:0 18px 18px}
.wf-event-experience .wfev-h{height:520px}
.wf-event-experience .wfw-dir{box-shadow:none;background:#ff782f;color:#171108}
.wf-event-experience .wfw-near{padding:0}








.wf-event-experience .wfw-foot{font-size:12px;line-height:1.4;color:#aab4c2;padding:0 20px 8px}
.wf-event-experience .wfev-you:before{animation:none}
@media(max-width:800px){.wf-event-wrap{padding:20px 20px 48px}.wf-event-hero{grid-template-columns:1fr;gap:18px;margin:20px 0 30px}.wf-event-photo{flex-basis:216px;width:216px;height:384px}.wf-event-hero .wf-event-photo{height:auto;aspect-ratio:3/2;width:100%;flex-basis:100%;max-height:min(72vh,660px)}.wf-event-booking{padding:24px}.wf-event-fact{grid-template-columns:86px minmax(0,1fr);gap:10px;font-size:14px}.wf-event-booking h1{font-size:36px!important}.wf-event-experience .wfw-head{padding:22px}.wf-event-experience .wfw-map{padding:0 8px 8px}.wf-event-experience .wfev-h{height:420px}.wf-event-content{margin-top:30px}.wf-event-experience .wfw-foot{padding:0 14px 8px}.wf-event-brand{flex-wrap:wrap}.wf-event-experience .wfw-btn{white-space:normal;line-height:1.4}}
@media(max-width:380px){.wf-event-wrap{padding:16px 14px 40px}.wf-event-booking{padding:18px}.wf-event-booking h1{font-size:30px!important}.wf-event-fact{grid-template-columns:1fr;gap:2px}}
/* Phone event pages (2026-12-22): most visitors land here from Google on a phone.
   One compact header row and a tighter title bring the price and the ticket button
   up toward the first screen. Event pages only; guides keep their own header. */
@media(max-width:640px){
.wf-event-experience:not([data-editorial-guide]) .wf-event-wrap{padding-top:12px}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand{flex-wrap:nowrap!important;gap:10px;margin-bottom:12px}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand>a:first-child{flex:0 0 auto;display:inline-flex}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand img{width:100px}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand>div{flex:1 1 auto;min-width:0;flex-wrap:nowrap!important;justify-content:flex-end;margin-bottom:0!important}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand>div>nav{flex-wrap:nowrap!important;min-width:0;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);padding-right:22px}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand>div>nav::-webkit-scrollbar{display:none}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand[data-wf-brand-link="none"]>div{justify-content:space-between}
.wf-event-experience:not([data-editorial-guide]) .wf-event-brand>div>nav>a,.wf-event-experience:not([data-editorial-guide]) .wf-event-brand>div>:not(nav){flex:0 0 auto;white-space:nowrap}
.wf-event-experience:not([data-editorial-guide]) .wf-event-section-nav{margin-bottom:10px}
.wf-event-experience:not([data-editorial-guide]) .wf-event-hero{margin:12px 0 26px}
.wf-event-experience:not([data-editorial-guide]) .wf-event-booking{padding:20px 20px 22px}
.wf-event-experience:not([data-editorial-guide]) .wf-event-booking h1{font-size:clamp(26px,7.6vw,31px)!important;line-height:1.1!important;letter-spacing:-.6px;margin:8px 0 14px!important;text-wrap:balance}
.wf-event-experience:not([data-editorial-guide]) .wf-event-quick{margin-top:14px}
}
@media(prefers-reduced-motion:reduce){.wf-event-experience *{scroll-behavior:auto!important;transition:none!important}}
`;
export default function EventExperienceStyles(){return <style dangerouslySetInnerHTML={styleHtml(EVENT_EXPERIENCE_CSS)} />;}
