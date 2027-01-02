import { RAIL_IDS } from "../../lib/railCollapse";
import { HALLOWEEN_MARK } from "../../lib/seasonalBrand";
import {
  PLACE_CARD_GAP_PX,
  PLACE_CARD_HEIGHT_PX,
  PLACE_CARD_LIST_FILL_BELOW_PX,
  PLACE_CARD_MAX_WIDTH_PX,
  PLACE_CARD_MEDIA_DESKTOP_PX,
  PLACE_CARD_MEDIA_PX,
  PLACE_CARD_PAGE_GUTTER_PX,
  PLACE_CARD_PHONE_PEEK,
} from "../../lib/placeCardStandard.js";
// app/components/css.js — the homepage's server-rendered CSS, lifted verbatim
// out of app/home.js (July 2026 decomposition, wave 1).
//
// WHY THIS FILE EXISTS. These five constants were ~520 lines of app/home.js,
// including its two longest single lines. They are pure data: no JSX, no hooks,
// no state, no imports. Nothing in home.js reads them except the one
// <style dangerouslySetInnerHTML> tag that concatenates them, and that consumer
// stays exactly where it was. Moving them shrinks the file every future edit
// has to be read through, at zero behavioural cost.
//
// WHY app/components/ AND NOT lib/. scripts/lib/shellSrc.mjs defines "the
// shell" as app/home.js plus everything extracted out of it, and roughly a
// dozen content guardrails grep that shell for copy, classes and CTAs. This
// file is registered in shellFiles() alongside kit.js / screens / sheets, so
// every one of those greps still sees this CSS. Putting it under lib/ would
// remove it from the shell and silently blind those guards.
//
// The strings below are byte-identical to what shipped in v6.43 — they were
// moved by script, not retyped, precisely so the CSS could not drift during
// the move.

// Responsive layout, in CSS instead of JS state.
//
// It used to live in `const [vw, setVw] = useState(0)` + `isDesktop = vw >= 900`.
// vw starts at 0, so the server HTML and the FIRST CLIENT PAINT were always the
// MOBILE layout; the effect then measured the real width and re-rendered desktop.
// On a 1440px viewport that snapped the shell 480px -> 1280px at ~514ms and threw
// every child 800px sideways — one shift worth 0.4938, i.e. 99.8% of a 0.4947 CLS.
//
// Media queries are evaluated by the browser before first paint, at the real
// width, on the server-rendered HTML. There is no "wrong" frame to correct, so
// the shift cannot happen. The 900px breakpoint MUST stay in lockstep with the
// old `vw >= 900` — scripts/test-layout-shift.mjs enforces that.
export const WF_DESKTOP_BP = 900;

// WIDE DESKTOP (2026-08-07, owner: "the desktop view does not look good",
// screenshot at ~2000px). Three separate defects, all geometry, all fixed in
// CSS for exactly the reason the 900px tier above exists — see the incident
// note at the top of this file. NOTHING here may move into JS state.
//
//   1. THE HEADER WAS NOT ALIGNED TO THE CONTENT. The topbar centred its own
//      contents with `calc((100vw - 800px)/2)`, but the topbar lives INSIDE
//      .wf-shell, which is itself capped and centred. At 1600px that is
//      (1600-800)/2 = 400px of padding inside a box that starts at x=160 — so
//      the wordmark and the search bar sat ~160px to the RIGHT of the feed
//      column they belong to. Measured: topbar content x=560, feed x=400. The
//      basis has to be the shell's width, not the window's: min(100vw,1280px).
//      Fixed in the 900 tier as well, since the bug is present from 900px up.
//   2. THE COLUMN WAS A PHONE. 800px of content in a 2000px window is ~600px
//      of dead black on each side, and it clipped the rails mid-card, which
//      reads as broken rather than as "scroll for more".
//   3. THE HEADER FLOATED. With .wf-shell capped at 1280px the top bar ended
//      in mid-air on a wide monitor. Above WF_WIDE_BP the shell goes full
//      bleed so the bar spans the window like a real site header, while the
//      CONTENT stays centred at WF_WIDE_COL. The 1280px cap in the 900 tier is
//      untouched and still covers 900–1179px.
//
// WHY 1180: WF_WIDE_COL + 2×60px of breathing room. Below that the 800px
// column is still the right answer, so the tier simply does not apply.
export const WF_WIDE_BP = 1180;
export const WF_WIDE_COL = 1060;

// THE SECOND COLUMN (v7.29, owner: "can we make the desktop version of wayfind
// fit nice"). The 2026-08-07 tier above stopped the desktop page from being
// MISALIGNED; it left it a phone-shaped column with 226px of dead black on each
// side at 1512px and ~600px a side on a 27" monitor. Widening that single column
// is the wrong repair — an 1100px line of place cards reads worse, not better.
// The width becomes a second column instead: the feed keeps a readable measure
// and the reclaimed space carries app/components/HomeAside.js.
//
// WF_WIDE_COL is kept, and is now DERIVED rather than dictated: the page width
// is min(WF_WIDE_MAX, 100vw - 2*WF_WIDE_PAD), which at exactly WF_WIDE_BP
// (1180 - 120) is 1060 — the same number, so nothing about where this tier
// begins has moved. Above that it grows to WF_WIDE_MAX instead of pinning.
//
// WHY THE CAP IS 1320 AND NOT "as wide as it goes": at 1320 the feed column is
// 1320 - 332 - 28 = 960px, which is where a two-line place card with a 108px
// thumbnail stops gaining and starts stretching. Past that the row is longer
// than the eye wants to track back.
export const WF_WIDE_PAD = 60;
export const WF_WIDE_MAX = 1320;
export const WF_ASIDE_COL = 332;
export const WF_ASIDE_GAP = 28;
export const WF_SKELETON_CSS = `@keyframes wfsk{0%{background-position:200% 0}100%{background-position:-200% 0}}.wf-sk{background:linear-gradient(90deg,#161B22 25%,#1D242E 37%,#161B22 63%);background-size:200% 100%;animation:wfsk 1.4s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.wf-sk{animation:none}}`;

export const WF_LAYOUT_CSS = `${WF_SKELETON_CSS}.wf-navtabs,.wf-navsubs-row,.wf-dests,.wf-mapfp-scroll,.wf-intent-proof,.wf-place-card-highlights,.wf-catrow,.wf-hooks,.wf-discovery-grid,.wf8-track,.wf8-pcrail,.wf8-grail,.matches{overscroll-behavior-x:contain}.wf-search-row.is-suggesting{z-index:40}.wf-dests.is-covered{pointer-events:none}.wf-catrow{position:relative}.wf-catrow::-webkit-scrollbar{display:none}.wf-cattile:active{transform:scale(.96)}.wf-catwrap{position:relative}@keyframes wfcatsweep{0%{transform:translateX(-100%)}100%{transform:translateX(150%)}}.wf-catwrap.is-coach:before{content:"";position:absolute;top:0;bottom:8px;left:0;width:40%;border-radius:14px;pointer-events:none;z-index:0;background:linear-gradient(100deg,rgba(249,115,22,0) 0%,rgba(249,115,22,.17) 50%,rgba(249,115,22,0) 100%);animation:wfcatsweep 2.5s cubic-bezier(.4,0,.2,1) .8s 3 both}.wf-subwrap{overflow:hidden;max-height:0;opacity:0;transform:translateY(-9px);transition:max-height .32s cubic-bezier(.2,.85,.3,1),opacity .2s ease,transform .28s cubic-bezier(.2,.85,.3,1)}.wf-subwrap.is-open{max-height:120px;opacity:1;transform:translateY(0)}@keyframes wfsubin{from{opacity:0;transform:translateY(-7px) scale(.97)}to{opacity:1;transform:none}}.wf-subwrap.is-open .wf-subchip{animation:wfsubin .32s cubic-bezier(.2,.85,.3,1) both}@keyframes wfcathint{0%,100%{opacity:.62}50%{opacity:1}}.wf-catlead-hint.is-coach{animation:wfcathint 1.9s ease-in-out 4}@media (prefers-reduced-motion:reduce){.wf-catwrap.is-coach:before,.wf-catlead-hint.is-coach,.wf-subwrap.is-open .wf-subchip{animation:none}.wf-subwrap{transition:none;transform:none}}.wf-shell{max-width:480px}.wf-col-main{flex:1;min-width:0}.wf-col-main>section{content-visibility:auto;contain-intrinsic-size:auto 356px}.wf-hol-cv{contain:layout paint;content-visibility:auto;contain-intrinsic-size:auto 160px}.wf-col-main .wf-place-card-list>.wf-place-card:not(.is-trending){contain:layout paint style;content-visibility:auto;contain-intrinsic-size:auto ${PLACE_CARD_HEIGHT_PX}px}.wf-col-side{display:block;margin:18px 0 4px}.wf-fullbleed{margin-left:-12px;margin-right:-12px}.wf-hooks{display:block;margin:0 0 14px}.wf-hook-card{width:100%;height:152px}.wf-topbar{box-shadow:inset 0 1px 0 rgba(255,255,255,.025),0 8px 20px rgba(0,0,0,.12)}.wf-topbar:after{content:"";position:absolute;left:14px;right:14px;bottom:-1px;height:1px;background:linear-gradient(90deg,transparent,rgba(249,115,22,.48),transparent);opacity:.6}.wf-wordmark{display:flex;align-items:center;gap:5px;cursor:pointer;flex-shrink:0;filter:drop-shadow(0 4px 12px rgba(0,0,0,.3))}.wf-wordmark-text,.wf-wordmark-pin{display:block;flex:none;background-image:url("/brand/wayfind-wordmark-original-v3.png");background-image:image-set(url("/brand/opt/wordmark-original-v3-400.avif") type("image/avif"),url("/brand/opt/wordmark-original-v3-400.webp") type("image/webp"));background-repeat:no-repeat}.wf-wordmark-text{width:154.05px;height:39.06px;background-size:contain;background-position:center}.wf-wordmark>.wf-wordmark-pin{display:none}.wf-wordmark.is-seasonal{gap:0}.wf-wordmark.is-seasonal .wf-wordmark-pin{display:none}.wf-wordmark.is-seasonal .wf-wordmark-text{width:147.4px;height:49.1px;background-image:url("${HALLOWEEN_MARK.png}");background-image:image-set(url("${HALLOWEEN_MARK.avif}") type("image/avif"),url("${HALLOWEEN_MARK.webp}") type("image/webp"));background-position:center;background-size:contain}.wf-event-share-card{transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}.wf-event-share-card:hover{transform:translateY(-2px);border-color:rgba(203,213,225,.42)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.075),0 14px 30px rgba(0,0,0,.34)!important}.wf-weather-button,.wf-signin-button,.wf-vibe-button{transition:background .18s ease,border-color .18s ease,transform .18s ease}.wf-weather-button:hover{background:rgba(255,255,255,.04)!important;border-radius:10px}.wf-signin-button:hover,.wf-vibe-button:hover{border-color:rgba(249,115,22,.5)!important;transform:translateY(-1px)}.wf-search-row{filter:drop-shadow(0 8px 14px rgba(0,0,0,.18))}.wf-search-input{transition:border-color .18s ease,background .18s ease}.wf-search-input:focus{border-color:rgba(203,213,225,.72)!important;background:#151D29!important}.wf-search-submit{box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 7px 14px rgba(249,115,22,.22);transition:filter .18s ease,transform .18s ease}.wf-search-submit:hover{filter:brightness(1.06);transform:translateX(1px)}.wf-bottom-nav{gap:3px;padding:5px 5px 6px!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.035),0 -9px 24px rgba(0,0,0,.14)}@media(display-mode:standalone){.wf-bottom-nav{padding-bottom:env(safe-area-inset-bottom)!important}}.wf-bottom-nav-item{position:relative;min-height:66px;transition:color .18s ease,transform .18s ease}.wf-bottom-nav-icon{width:32px;height:28px;display:grid;place-items:center}.wf-bottom-nav-item.is-active:before{content:"";position:absolute;top:0;width:24px;height:2px;border-radius:0 0 99px 99px;background:#F97316;box-shadow:0 2px 8px rgba(249,115,22,.6)}.wf-bottom-nav-item.is-active .wf-bottom-nav-icon{filter:drop-shadow(0 2px 6px rgba(249,115,22,.28))}.wf-bottom-nav-item.is-active .wf-bottom-nav-label{letter-spacing:.12px}.wf-discovery-visual{position:relative;min-height:188px;overflow:hidden;border-radius:20px;background:#0D1117;box-shadow:0 16px 38px rgba(0,0,0,.28)}.wf-discovery-visual picture{position:absolute;inset:0;display:block}.wf-discovery-visual img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.wf-discovery-visual:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(3,8,14,.9) 0%,rgba(3,8,14,.62) 43%,rgba(3,8,14,.1) 78%),linear-gradient(0deg,rgba(3,8,14,.42),transparent 60%)}.wf-discovery-copy{position:relative;z-index:1;display:flex;flex-direction:column;justify-content:flex-end;height:188px;max-width:300px;padding:20px;color:#F8FAFC}.wf-discovery-kicker{font-size:10px;font-weight:800;letter-spacing:1.1px;color:#FB923C}.wf-discovery-title{margin-top:7px;font-size:22px;font-weight:800;line-height:1.08;letter-spacing:-.45px}.wf-discovery-text{margin-top:7px;font-size:12.5px;font-weight:600;line-height:1.42;color:#D8E0EA}.wf-navtabs{display:flex;gap:18px;overflow-x:auto;scrollbar-width:none;margin:0 0 8px;padding:0 2px}.wf-navtabs::-webkit-scrollbar{display:none}.wf-navtab{position:relative;display:inline-flex;align-items:center;gap:7px;flex:0 0 auto;padding:5px 0 10px;background:none;border:0;cursor:pointer;font-size:14px;line-height:1.2;font-weight:600;color:#8A96AE;white-space:nowrap;transition:color .16s ease}.wf-navtab:hover{color:#CBD4E8}.wf-navtab.is-on{color:#FFFFFF;font-weight:800}.wf-navtab.is-on:after{content:"";position:absolute;left:0;right:0;bottom:4px;height:2.5px;border-radius:2px;background:#F97316}.wf-navtab:focus-visible{outline:2px solid #F97316;outline-offset:2px;border-radius:6px}.wf-navtab{text-decoration:none}.wf-navtab.is-filter{cursor:default;text-decoration:underline dotted rgba(255,255,255,.28);text-underline-offset:5px}.wf-navtab.is-filter:hover{color:#CBD4E8;text-decoration-color:rgba(255,255,255,.5)}.wf-navtab.is-filter.is-on:after{height:2px;background:rgba(249,115,22,.55);border-radius:1px}.wf-navsubs{overflow:hidden;max-height:0;opacity:0;transition:max-height .2s ease-out,opacity .18s ease-out;margin:0 0 6px}.wf-navsubs.is-open{max-height:96px;opacity:1}.wf-navsubs-row{display:flex;gap:16px;overflow-x:auto;scrollbar-width:none;padding:2px 2px 4px;border-top:1px solid #22272E;padding-top:8px}.wf-navsubs-row::-webkit-scrollbar{display:none}.wf-navsub{position:relative;flex:0 0 auto;display:inline-flex;align-items:center;padding:5px 2px 10px;background:none;border:0;color:#8A96AE;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer;text-decoration:none;transition:color .16s ease;animation:wfsubin .3s cubic-bezier(.2,.85,.3,1) both}.wf-navsub:hover{color:#CBD4E8}.wf-navsub.is-on{color:#FFFFFF;font-weight:800}.wf-navsub.is-on:after{content:"";position:absolute;left:0;right:0;bottom:4px;height:2.5px;border-radius:2px;background:#F97316}.wf-navsub:focus-visible{outline:2px solid #F97316;outline-offset:2px}.wf-navsub-all{color:#FB923C;font-weight:750}.wf-navsub-all:hover{color:#FFC58F}@media (prefers-reduced-motion:reduce){.wf-navsubs{transition:none}.wf-navsub{animation:none}}.wf-scope-wrap{position:relative;flex:0 0 auto}.wf-scope{display:flex;align-items:center;gap:5px;height:48px;padding:0 12px;background:#1D2536;border:1.5px solid #30363D;border-right:none;border-radius:14px 0 0 14px;color:#B7C2D8;font-size:13px;font-weight:650;cursor:pointer;white-space:nowrap}.wf-scope:hover{background:#242D40}.wf-scope:focus-visible{outline:2px solid #F97316;outline-offset:-2px}.wf-search-row.has-scope .wf-search-input{border-radius:0!important;border-left:none!important}.wf-scope-menu{position:absolute;top:calc(100% + 8px);left:0;z-index:60;min-width:216px;margin:0;padding:6px;list-style:none;background:rgba(16,22,33,.94);backdrop-filter:blur(18px) saturate(1.25);-webkit-backdrop-filter:blur(18px) saturate(1.25);border:1px solid rgba(255,255,255,.09);border-radius:14px;box-shadow:0 24px 56px rgba(0,0,0,.62),0 3px 10px rgba(0,0,0,.45);transform-origin:top left;animation:wfscopein .22s cubic-bezier(.2,.85,.3,1) both}@keyframes wfscopein{from{opacity:0;transform:translateY(-7px) scale(.965)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.wf-scope-menu{animation:none}}.wf-scope-menu li{padding:11px 12px;border-radius:9px;font-size:13.5px;font-weight:650;color:#E7EDF5;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wf-scope-menu li:hover,.wf-scope-menu li[aria-selected="true"]{background:rgba(249,115,22,.16);color:#FFC2A2}.wf-scope-cur{display:flex;align-items:center;gap:9px;color:#fff!important;font-weight:750!important}.wf-scope-cur svg{flex:0 0 auto;color:#F97316}.wf-scope-sep{height:1px;margin:6px 4px;padding:0!important;background:rgba(255,255,255,.08);cursor:default!important}.wf-scope-sep:hover{background:rgba(255,255,255,.08)!important}.wf-scope-label{padding:7px 12px 3px!important;font-size:10.5px!important;font-weight:800!important;letter-spacing:.12em;text-transform:uppercase;color:#8B96A9!important;cursor:default!important}.wf-scope-label:hover{background:none!important;color:#8B96A9!important}.wf-dest-row{display:flex;align-items:stretch;gap:2px;margin:9px 0 -6px;border-top:1px solid #22272E}.wf-dests{display:flex;align-items:stretch;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}.wf-dest-opener{margin-left:auto}.wf-dests::-webkit-scrollbar{display:none}.wf-dest{position:relative;display:inline-flex;align-items:center;gap:7px;flex:0 0 auto;padding:10px 12px 11px;background:none;border:0;cursor:pointer;font-size:13.5px;font-weight:600;color:#94A1BC;white-space:nowrap;text-decoration:none;transition:color .16s ease}.wf-dest:hover{color:#E4EAF7}.wf-dest-feedback{color:#F97316}.wf-dest-feedback:hover{color:#FB923C}.wf-dest.is-on{color:#FFFFFF;font-weight:800}.wf-dest.is-on:after{content:"";position:absolute;left:12px;right:12px;bottom:4px;height:2.5px;border-radius:2px;background:#F97316}.wf-dest-opener.is-on{color:#FB923C}.wf-dest-opener.is-on:after{background:#FB923C}.wf-dest:focus-visible{outline:2px solid #F97316;outline-offset:-2px;border-radius:8px}.wf-scpanel{margin:6px 0 -6px;padding:4px 0 2px;border-top:1px solid #22272E;animation:wfscin .18s ease-out}@keyframes wfscin{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.wf-scpanel{animation:none}}.wf-edgefade[data-fade="end"]{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 18px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 18px),transparent)}.wf-edgefade[data-fade="start"]{-webkit-mask-image:linear-gradient(90deg,transparent,#000 18px);mask-image:linear-gradient(90deg,transparent,#000 18px)}.wf-edgefade[data-fade="both"]{-webkit-mask-image:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 18px),transparent);mask-image:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 18px),transparent)}@media(max-width:560px){.wf-navtabs{gap:9px}.wf-navtab{font-size:12.5px;gap:4px}.wf-navtab svg{width:15px;height:15px}.wf-dest{padding:10px 8px 11px;font-size:12.5px;gap:5px}.wf-dest svg{width:16px;height:16px}.wf-dest.is-on:after{left:8px;right:8px}.wf-scope{font-size:12.5px;padding:0 10px}}@media(max-width:380px){.wf-dest{padding:10px 6px 11px;font-size:12px;gap:4px}.wf-dest svg{width:15px;height:15px}.wf-dest.is-on:after{left:6px;right:6px}.wf-dest-opener{padding-left:4px}}@media(max-width:430px){.wf-dests[data-group-vote] .wf-dest{padding-inline:3px}}@media(max-width:380px){.wf-dests[data-group-vote] .wf-dest{padding-inline:2px;gap:3px}.wf-dests[data-group-vote] .wf-dest svg{width:14px;height:14px}}@media(min-width:${WF_DESKTOP_BP}px){.wf-shell{max-width:1280px}.wf-navtab{font-size:15px}.wf-dest{font-size:14px;padding:10px 14px 12px}.wf-scope{height:58px;font-size:14px;border-radius:17px 0 0 17px}.wf-explore{max-width:760px;margin:0 auto}.wf-cols{display:block;width:100%;max-width:800px;margin:16px auto 0}.wf-col-main{width:100%;max-width:800px;margin:0 auto}.wf-col-side{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}.wf-topbar{padding-left:max(28px,calc((min(100vw,1280px) - 800px)/2))!important;padding-right:max(28px,calc((min(100vw,1280px) - 800px)/2))!important;padding-top:20px!important;padding-bottom:18px!important}.wf-topbar-row{margin-bottom:14px!important}.wf-wordmark{gap:6px}.wf-wordmark-text{width:183.45px;height:46.5px}.wf-wordmark.is-seasonal .wf-wordmark-text{width:175.4px;height:58.4px}.wf-weather-button{padding:5px 8px!important}.wf-weather-button span:first-child{font-size:21px!important}.wf-signin-button{padding:10px 16px!important;font-size:13px!important}.wf-vibe-button{width:48px!important;height:48px!important}.wf-search-input{height:58px!important;font-size:17px!important;border-radius:17px 0 0 17px!important}.wf-search-submit{width:62px!important;height:58px!important;border-radius:0 17px 17px 0!important;font-size:25px!important}.wf-bottom-nav{left:50%!important;right:auto!important;bottom:18px!important;transform:translateX(-50%);width:min(800px,calc(100vw - 44px));max-width:none!important;margin:0!important;padding:9px!important;border:1px solid #30363D!important;border-radius:22px;box-shadow:inset 0 1px 0 rgba(255,255,255,.045),0 18px 48px rgba(0,0,0,.42);backdrop-filter:blur(18px)}.wf-bottom-nav-item{min-height:72px;padding:10px 12px!important;border-radius:0!important}.wf-bottom-nav-icon{width:36px;height:31px;transform:scale(1.1)}.wf-bottom-nav-label{font-size:12px!important;letter-spacing:.05px}.wf-bottom-nav-item:hover{background:rgba(255,255,255,.025)!important}.wf-discovery-empty{padding-top:30px!important}.wf-discovery-heading{display:block!important;margin-bottom:16px!important}.wf-discovery-heading>div:first-child{margin:0!important;flex:initial!important}.wf-discovery-visual{min-height:224px;border-radius:22px}.wf-discovery-copy{height:224px;max-width:365px;padding:28px}.wf-discovery-title{font-size:27px}.wf-discovery-text{font-size:13.5px;max-width:300px}.wf-discovery-link{transition:transform .16s ease,border-color .16s ease}.wf-discovery-link:hover{transform:translateY(-1px);border-color:rgba(203,213,225,.35)!important}.wf-scrollarea{padding-bottom:calc(34px + env(safe-area-inset-bottom))!important}.wf-hooks{display:flex;flex-wrap:wrap;overflow-x:visible;padding-left:12px;padding-right:12px;margin:0 -12px 14px}.wf-hook-card{width:290px;height:185px}.wf-catrow{overflow-x:visible!important}.wf-cattile{flex:1 1 auto!important;justify-content:center!important}.wf-discovery-grid{overflow-x:visible!important}.wf-discovery-link{flex:1 1 auto!important;justify-content:center!important}}@media(min-width:${WF_WIDE_BP}px){.wf-shell{--wf-page:min(${WF_WIDE_MAX}px,calc(100vw - ${WF_WIDE_PAD * 2}px));--wf-side:${WF_ASIDE_COL}px;--wf-gutter:${WF_ASIDE_GAP}px;--wf-main:var(--wf-page);--wf-feed:min(960px,var(--wf-page))}.wf-shell{max-width:none}.wf-cols{display:block;width:100%;max-width:var(--wf-page);margin:16px auto 0}.wf-col-main{width:100%;max-width:var(--wf-feed);margin:0 auto}.wf-col-side{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start;width:100%;max-width:none;margin:22px 0 6px}.wf-explore{max-width:var(--wf-page)}.wf-topbar{padding-left:max(28px,calc((100vw - var(--wf-page))/2))!important;padding-right:max(28px,calc((100vw - var(--wf-page))/2))!important}.wf-topbar:after{left:max(28px,calc((100vw - var(--wf-page))/2));right:max(28px,calc((100vw - var(--wf-page))/2))}.wf-bottom-nav{left:max(28px,calc((100vw - var(--wf-page))/2))!important;right:auto!important;transform:none;width:min(var(--wf-main),calc(100vw - 56px));box-sizing:border-box}.wf-search-row{max-width:var(--wf-main)}.wf-catrow{max-width:none;margin:0;gap:9px}.wf-catlead{max-width:none;margin:0}.wf-cattile:hover{filter:brightness(1.12)}.wf-subwrap.is-open{max-height:140px}}`;
export const WF_SEARCH_CSS = `.wf-search-row{filter:drop-shadow(0 11px 20px rgba(0,0,0,.24));transition:filter .2s ease}.wf-search-row:focus-within{filter:drop-shadow(0 13px 25px rgba(0,0,0,.34)) drop-shadow(0 0 7px rgba(148,163,184,.06))}.wf-search-row>div:first-child{border-radius:14px 0 0 14px}.wf-search-icon{color:#AEB9C8;transition:color .18s ease}.wf-search-row:focus-within .wf-search-icon{color:#E2E8F0}.wf-search-input{background:linear-gradient(135deg,#182130,#111923)!important;border-color:#354153!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.045),inset 0 -1px 0 rgba(0,0,0,.25);transition:border-color .18s ease,background .18s ease,box-shadow .18s ease}.wf-search-input::placeholder{color:#8190A3;opacity:1}.wf-search-input:focus,.wf-search-input:focus-visible{outline:none!important;outline-offset:0!important;border-color:rgba(203,213,225,.72)!important;background:linear-gradient(135deg,#1A2330,#121923)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.075),inset 0 0 0 1px rgba(203,213,225,.08),0 0 0 1px rgba(203,213,225,.14)!important}.wf-search-submit{background:linear-gradient(180deg,#FF9B47 0%,#F97316 55%,#E95A0C 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.34),0 8px 18px rgba(249,115,22,.27);transition:filter .18s ease,transform .18s ease,box-shadow .18s ease}.wf-search-submit:hover{filter:brightness(1.06);transform:translateX(1px);box-shadow:inset 0 1px 0 rgba(255,255,255,.42),0 10px 20px rgba(249,115,22,.34)}@media(min-width:${WF_DESKTOP_BP}px){.wf-topbar{padding-top:18px!important;padding-bottom:16px!important}.wf-topbar-row{margin-bottom:10px!important}.wf-search-row>div:first-child{border-radius:17px 0 0 17px}.wf-search-icon{left:16px!important}.wf-search-input{padding-left:43px!important}}` +
  /* v8.28 — 390px placeholder fit. The official string is "Search a place or
     city" (aria-label + placeholder). The location chip + 38px icon gutter +
     54px submit left ~110px of text at 16px, which clipped to "Search a place (".
     Narrow the chip, drop the decorative icon, and size the field so the
     official string stays fully readable. Do not invent a new brand line. */
  `.wf-search-help{margin:7px 2px 0;color:#94A3B8;font-size:11.5px;line-height:1.5}.wf-search-feedback{padding:8px 2px 0;color:#CBD5E1;font-size:13px;line-height:1.5}.wf-search-field:has(.wf-search-clear) .wf-search-input{padding-right:46px!important}.wf-search-clear{position:absolute;right:5px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border:0;border-radius:10px;background:transparent;color:#CBD5E1;font-size:25px;line-height:1;cursor:pointer}.wf-search-clear:hover{background:rgba(255,255,255,.08);color:#fff}.wf-search-clear:focus-visible{outline:2px solid #F97316;outline-offset:-2px}.wf-search-loading{max-width:340px;color:#FFBD8A}.wf-search-dots{display:inline-flex;gap:3px;margin-left:5px;vertical-align:middle}.wf-search-dots i{width:4px;height:4px;border-radius:50%;background:currentColor;animation:wfsearchdot 1.2s ease-in-out infinite}.wf-search-dots i:nth-child(2){animation-delay:.15s}.wf-search-dots i:nth-child(3){animation-delay:.3s}.wf-search-track{display:block;height:2px;margin-top:7px;overflow:hidden;border-radius:2px;background:rgba(249,115,22,.15)}.wf-search-track>span{display:block;width:36%;height:100%;border-radius:inherit;background:#FB923C;animation:wfsearchscan 1.6s ease-in-out infinite}@keyframes wfsearchdot{0%,70%,100%{opacity:.35;transform:translateY(0)}35%{opacity:1;transform:translateY(-3px)}}@keyframes wfsearchscan{0%{transform:translateX(-110%)}100%{transform:translateX(390%)}}.wf-search-recovery{display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:5px 2px 0}.wf-search-recovery button,.wf-search-recovery a{padding:5px 0;background:none;border:0;color:#FB923C;font:inherit;font-size:12px;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.wf-search-recovery button:focus-visible,.wf-search-recovery a:focus-visible{outline:2px solid #F97316;outline-offset:3px;border-radius:3px}.wf-search-spinner{display:block;width:19px;height:19px;border:2px solid rgba(13,17,23,.3);border-top-color:#0D1117;border-radius:50%;animation:wfsearchspin .75s linear infinite}.wf-city-transition{margin:9px 0 0;padding:9px 12px;border-radius:10px;background:rgba(249,115,22,.1);border:1px solid rgba(249,115,22,.22);color:#FFBD8A;font-size:13px;font-weight:650;animation:wfsearchcity .38s ease-out both}.wf-city-transition span{margin-right:4px}@keyframes wfsearchspin{to{transform:rotate(360deg)}}@keyframes wfsearchcity{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.wf-search-spinner,.wf-city-transition,.wf-search-dots i,.wf-search-track>span{animation:none}.wf-search-dots i{opacity:1}.wf-search-track>span{width:100%;opacity:.65}}` +
  `.wf-search-row{min-width:0}.wf-search-field{flex:1;min-width:0;position:relative}.wf-scope-city{max-width:104px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wf-search-input{min-width:0}` +
  `.wf-search-ask{flex:0 0 auto;box-sizing:border-box;display:flex;align-items:center;margin:0;padding:0 8px 0 4px;border:1.5px solid #354153;border-left:0;border-right:0;border-radius:0;background:linear-gradient(135deg,#182130,#111923);color:#F8FAFC;font:inherit;cursor:pointer}.wf-search-ask-in{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0 12px;border-radius:999px;background:rgba(249,115,22,.15);border:1px solid rgba(249,115,22,.55);font-size:13.5px;line-height:1;white-space:nowrap}.wf-search-ask svg{color:#FB923C;flex:none}.wf-search-ask b{font-weight:750}.wf-search-ask i{display:none;font-style:normal;color:#A9B6C8;font-weight:550}.wf-search-ask:hover .wf-search-ask-in{background:rgba(249,115,22,.27)}.wf-search-ask:focus-visible{outline:2px solid #F97316;outline-offset:-3px}` +
  // 899 is WF_DESKTOP_BP less one, written out on purpose: a second `${}` in this joined chain makes the production
  // minifier drop all the CSS between the two (2026-12-31, docs/agents/LESSONS.md; scripts/check-bundle.mjs reads the build).
  `@media(max-width:899px){.wf-search-row.has-ask{flex-wrap:wrap}.wf-search-row .wf-search-ask{order:9;flex:0 0 100%;min-width:0;height:44px;padding:0 14px;border:1.5px solid #354153;border-top:0;border-radius:0 0 14px 14px;background:linear-gradient(135deg,#151D2A,#0F1620)}.wf-search-ask .wf-search-ask-in,.wf-search-ask:hover .wf-search-ask-in{min-width:0;min-height:0;padding:0;border:0;background:none}.wf-search-ask b{font-size:14px}.wf-search-ask i{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;line-height:1.3;font-size:13px}.wf-search-row.has-ask .wf-scope{border-bottom-left-radius:0}.wf-search-row.has-ask .wf-search-submit{border-bottom-right-radius:0!important}}` +
  `@media(max-width:430px){.wf-scope{padding:0 8px;gap:4px}.wf-scope-city{max-width:88px}.wf-search-icon{display:none!important}.wf-search-input{font-size:14px!important;padding-left:12px!important;padding-right:8px!important}.wf-search-submit{width:46px!important}}`;
// Every place-card surface consumes the single geometry contract in
// lib/placeCardStandard.js. The viewport formula keeps a 1.08-card phone peek
// and caps the same card body at the desktop measure.
// CHRISTMAS SKIN (owner, 2026-10-08, from his own red and rose gold card art,
// which replaced the first green and gold version the same day).
// The third owner approved exception to the one place card look, after Fall and
// Halloween, and scoped like them: ONLY cards inside the Christmas collection's
// rails (.wf-christmas, set by ChristmasIntentRails) or a card that opts in
// with .wf-christmas-card. Guide cards keep their own look. Every selector is
// built by XMAS() so no rule can leak to a bare .wf-place-card; the scope also
// outranks the fall card selectors, so a fall listed place could never wear
// both skins. Background: public/christmas/card-bg-*.webp, the owner's art
// with its placeholder pills removed (decoration sits on the body corners,
// the photo stays clean).
// LINE ART NEVER SITS BEHIND TEXT OR BUTTONS (owner, 2026-10-08): the art
// lives only in bands measured empty on real cards. card-bg-top-* carries the
// band between the label pill and the title (empty on every card); card-bg-*
// adds the lower band above the action row, used only when the card has no
// ticket or book button (:has), so a browser without :has gets the safe one.
// The art is sized to the card HEIGHT (auto 100%) and anchored right, so on a
// wider desktop card the bands do not scale down into the action row.
// The score badge keeps its truthful tier colour segment (green, orange,
// yellow, red); only its frame turns rose gold. A skin paints the RESTING state only: buttons carry
// :not(.is-active) and the border yields to liked/disliked.
// The take rule is written "<sel> {" with a space, as the fall one is, so
// check-known-for-tiers keeps matching the BASE .wf-place-card-take{ rule.
// .wf-event-placeholder (below, in the shared card CSS): the designed tile for
// an event with no verified photo (lib/eventPlaceholder.js, owner 2026-10-08)
// is flat artwork with a centred caption and no monogram ring, so it can never
// read as a photograph.
const XMAS_SCOPES = [".wf-christmas .wf-place-card:not(.wf-guide-card)", ".wf-place-card.wf-christmas-card:not(.wf-guide-card)"];
const XMAS = (tail = "", scopeTail = "") => XMAS_SCOPES.map((scope) => scope + scopeTail + (tail ? " " + tail : "")).join(",");
const XMAS_ROSE = "#E8B48A";
// 2026-11-23 — GLOBAL CARD INTEGRITY LOCK. Any card carrying an in-card primary
// CTA (Reserve / Ask about a table, Hotel Check rates, Rail CTA, or Viator Book)
// shares ONE compact vertical rhythm across every renderer (home.js PlaceCard,
// IconicPlaceCard, RailCard, ThingsToDoList) so the fixed 268px card can NEVER
// push the CTA or Save/Like/Dislike/Share action row past the bottom edge.
// Matched by both explicit .has-cta and :has(...) so a future renderer cannot
// drift even if it forgets the root class. Rules below always keep a space
// before `{` so base-rule regex guards keep matching the base selectors.
const PC = ".wf-place-card:not(.wf-guide-card)";
const CTA_S = ".has-cta,:has(.wf-place-card-cta:not(:empty),.wf-rail-card-cta,.wf-place-card-book)";
const HAS_CTA = (t = "", s = "") => `${PC}:is(${CTA_S})${s}${t ? " " + t : ""}`;
const DENSE = (t) => `${PC}:is(${CTA_S},:has(.wf-place-card-award):has(.wf-place-card-credit),:has(.wf-place-card-signals)) ${t}`;
export const WF_PLACE_CARD_CSS = `
${WF_SKELETON_CSS}
.wf-ticket-pill{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 9px 0 8px;border-radius:7px;text-decoration:none;position:relative;color:#FFD9AE;background:linear-gradient(180deg,rgba(253,186,116,.17),rgba(249,115,22,.10));border:1px solid rgba(253,186,116,.44);box-shadow:inset 0 1px 0 rgba(255,236,209,.18),0 1px 0 rgba(0,0,0,.34);transition:background .18s ease,border-color .18s ease,box-shadow .18s ease,transform .18s ease}
.wf-ticket-pill svg{width:13px;height:13px;display:block;flex:0 0 13px;color:#FDBA74}
.wf-ticket-pill-lb{font-size:9.5px;font-weight:800;letter-spacing:.085em;text-transform:uppercase;color:#FFC98A;line-height:1}
.wf-ticket-pill-sep{flex:0 0 1px;width:1px;height:12px;background:repeating-linear-gradient(180deg,rgba(253,186,116,.6) 0 2px,transparent 2px 4px)}
.wf-ticket-pill-mr{font-size:11px;font-weight:700;line-height:1;color:#FFEAD2;max-width:104px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wf-ticket-pill-ar{font-size:10px;font-weight:800;line-height:1;color:rgba(255,201,138,.82)}
@media(hover:hover){.wf-ticket-pill:hover{background:linear-gradient(180deg,rgba(253,186,116,.27),rgba(249,115,22,.17));border-color:rgba(253,186,116,.72);box-shadow:inset 0 1px 0 rgba(255,236,209,.26),0 5px 16px -7px rgba(249,115,22,.75);transform:translateY(-1px)}}
.wf-ticket-pill:active{transform:none}
.wf-ticket-pill:focus-visible{outline:2px solid #FDBA74;outline-offset:2px}
@media(max-width:390px){.wf-ticket-pill{height:24px;gap:5px;padding:0 8px 0 7px}.wf-ticket-pill-mr{max-width:82px}}
@media (prefers-reduced-motion:reduce){.wf-ticket-pill{transition:none}.wf-ticket-pill:hover{transform:none}}
.wf-place-card,.wf-place-card *,.wf-place-card *::before,.wf-place-card *::after{box-sizing:border-box}
.wf-place-card,.wf-place-card-slot,.wf-place-card-list{--wf-place-card-width:min(100%,${PLACE_CARD_MAX_WIDTH_PX}px)}
@media(max-width:${PLACE_CARD_LIST_FILL_BELOW_PX - 1}px){.wf-place-card-list,.wf-place-card-list .wf-place-card,.wf-place-card-list .wf-place-card-slot{--wf-place-card-width:100%}}
.wf-rail,.wf8-pcrail,.wf-rail .wf-place-card,.wf8-pcrail .wf-place-card,.wf-rail .wf-place-card-slot,.wf8-pcrail .wf-place-card-slot{--wf-place-card-width:min(100%,${PLACE_CARD_MAX_WIDTH_PX}px,calc((100vw - ${PLACE_CARD_PAGE_GUTTER_PX * 2}px - (${PLACE_CARD_PHONE_PEEK} - 1) * ${PLACE_CARD_GAP_PX}px) / ${PLACE_CARD_PHONE_PEEK}))}
.wf-place-card{--wf-card-h:${PLACE_CARD_HEIGHT_PX}px;--wf-card-badge-w:104px;--wf-place-card-media:${PLACE_CARD_MEDIA_PX}px;width:var(--wf-place-card-width);max-width:100%;min-width:0;flex:0 1 var(--wf-place-card-width);height:var(--wf-card-h);box-sizing:border-box;position:relative}
.wf-rail .wf-place-card,.wf8-pcrail .wf-place-card{flex:0 0 var(--wf-place-card-width);height:var(--wf-card-h);--wf-place-card-media:${PLACE_CARD_MEDIA_PX}px}
.wf-place-card-layout{height:100%;box-sizing:border-box}
.wf-place-card-monogram{height:100%;box-sizing:border-box}
.wf-place-card-content{display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;box-sizing:border-box}
.wf-place-card-content>*{flex-shrink:0}
.wf-place-card-name{display:-webkit-box!important;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.wf-place-card-meta{flex-wrap:wrap!important;overflow:visible;white-space:normal;row-gap:2px!important;min-width:0}.wf-place-card .wf-place-card-meta>span{white-space:normal;max-width:100%;min-width:0;overflow-wrap:anywhere}
.wf-place-card-highlights{display:flex;flex-wrap:nowrap;align-items:center;max-height:30px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;mask-image:linear-gradient(90deg,#000 90%,transparent 99.5%);-webkit-mask-image:linear-gradient(90deg,#000 90%,transparent 99.5%)}.wf-place-card-highlights::-webkit-scrollbar{display:none}.wf-place-card-highlights-wrap{position:relative;min-width:0}.wf-pill-more{position:absolute;right:-2px;top:50%;transform:translateY(-50%);pointer-events:none;color:#F97316;font-size:15px;font-weight:800;line-height:1;text-shadow:0 0 8px rgba(11,14,26,.9);animation:wfPillMore 1.8s ease-in-out 3}@keyframes wfPillMore{0%,100%{opacity:.85;transform:translateY(-50%) translateX(0)}50%{opacity:1;transform:translateY(-50%) translateX(3px)}}@media (prefers-reduced-motion:reduce){.wf-pill-more{animation:none}}.wf-place-card-highlights>button,.wf-place-card-highlights>span,.wf-place-card-highlights>a{flex:0 0 auto;white-space:nowrap;align-self:center;max-height:100%}
.wf-place-card .wf-place-card-highlights.wf-chip-fit,.wf-fall .wf-place-card .wf-place-card-highlights.wf-chip-fit,.wf-place-card.wf-fall-card .wf-place-card-highlights.wf-chip-fit{flex-wrap:wrap;row-gap:14px!important;max-height:30px;overflow:hidden;mask-image:none;-webkit-mask-image:none}
.wf-place-card{position:relative;margin-bottom:12px!important;overflow:hidden;border-radius:17px!important;border-width:1px;border-style:solid;border-color:rgba(159,177,203,.25)!important;background:linear-gradient(145deg,rgba(255,255,255,.035),transparent 36%),#111824!important;box-shadow:0 14px 36px rgba(0,0,0,.27),inset 0 1px rgba(255,255,255,.035);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease;}
@keyframes wfTrendPulse{0%,100%{outline-color:rgba(249,115,22,.85);outline-offset:0;box-shadow:0 14px 36px rgba(0,0,0,.27),inset 0 1px rgba(255,255,255,.035),0 0 10px rgba(249,115,22,.3),inset 0 0 0 1px rgba(249,115,22,.45)}
60%{outline-color:rgba(249,115,22,0);outline-offset:2.5px;box-shadow:0 14px 36px rgba(0,0,0,.27),inset 0 1px rgba(255,255,255,.035),0 0 16px rgba(249,115,22,.45),inset 0 0 0 1px rgba(249,115,22,.85)}
}
.wf-place-card.is-trending{border-color:rgba(249,115,22,.6)!important;outline:1.5px solid rgba(249,115,22,.85);outline-offset:0;animation:wfTrendPulse 2.4s cubic-bezier(.4,0,.6,1) infinite;}
.wf-place-card.is-trending:focus-visible{animation:none;outline:2px solid rgba(249,115,22,.72);outline-offset:3px}
.wf8-pcrail>.wf-place-card.is-trending{contain:style;content-visibility:visible}
@media (prefers-reduced-motion:reduce){.wf-place-card.is-trending{animation:none;outline:1.5px solid rgba(249,115,22,.7);outline-offset:1px;box-shadow:0 14px 36px rgba(0,0,0,.27),inset 0 1px rgba(255,255,255,.035),0 0 12px rgba(249,115,22,.3),inset 0 0 0 1px rgba(249,115,22,.6)}}
.wf-place-card:before{content:"";position:absolute;z-index:3;top:0;left:26px;width:50px;height:2px;border-radius:0 0 99px 99px;background:linear-gradient(90deg,transparent,#F97316,transparent);opacity:.7;pointer-events:none;}
.wf-place-card:hover{transform:translateY(-1px);border-color:rgba(159,177,203,.37)!important;box-shadow:0 18px 42px rgba(0,0,0,.34),inset 0 1px rgba(255,255,255,.05)}
.wf-place-card:focus-visible{outline:2px solid rgba(249,115,22,.72);outline-offset:3px}
.wf-place-card-layout{display:grid!important;grid-template-columns:minmax(0,var(--wf-place-card-media)) minmax(0,1fr);min-height:0;align-items:stretch}
.wf-rail .wf-place-card-layout,.wf8-pcrail .wf-place-card-layout{grid-template-columns:var(--wf-place-card-media) minmax(0,1fr);min-height:176px}
.wf-place-card-layout>img,.wf-place-card-layout>.wf-place-card-media{position:relative;overflow:hidden;align-self:stretch;width:100%!important;height:100%!important;min-height:0!important}
.wf-rail .wf-place-card-layout>img,.wf-rail .wf-place-card-layout>.wf-place-card-media,.wf8-pcrail .wf-place-card-layout>img,.wf8-pcrail .wf-place-card-layout>.wf-place-card-media{width:var(--wf-place-card-media)!important;height:100%!important;min-height:176px!important}
.wf-place-card-media>:first-child{display:block;width:100%!important;height:100%!important;min-height:100%!important;object-fit:cover!important}
.wf-place-card.is-no-take .wf-place-card-layout{min-height:0}
.wf-place-card.is-no-media .wf-place-card-layout{grid-template-columns:minmax(0,1fr)}
.wf-place-card-listno{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;margin:0 7px 0 0;padding:0 5px;box-sizing:border-box;border:1px solid rgba(255,255,255,.2);border-radius:7px;background:rgba(4,8,15,.78);color:#FFF;font-size:11px;font-weight:800;vertical-align:middle}
.wf-rail .wf-place-card.wf-movie-card{--wf-place-card-media:150px}
.wf-rail .wf-movie-card .wf-place-card-media>:first-child{object-position:50% 40%!important}
.wf-place-card-monogram{position:relative;display:grid;height:100%;min-height:100%;align-self:stretch;place-items:center;color:#FFC08F;font-size:14px;font-weight:900;letter-spacing:.09em;background:radial-gradient(circle at 35% 24%,rgba(255,121,24,.18),transparent 35%),linear-gradient(155deg,#192230,#0D131E 72%);box-shadow:inset -1px 0 rgba(159,177,203,.1);}
.wf-event-placeholder:after{display:none}
.wf-event-placeholder{padding:10px 6px;text-align:center}
.wf-event-placeholder>span:last-child{display:block;max-width:100%;text-align:center;line-height:1.25;overflow-wrap:anywhere}
.wf-place-card-monogram:after{content:"";position:absolute;left:50%;top:50%;width:52px;height:52px;transform:translate(-50%,-50%);border:1px solid rgba(255,142,61,.3);border-radius:18px;box-shadow:0 14px 34px rgba(0,0,0,.28),inset 0 1px rgba(255,255,255,.07);}
.wf-place-card-content{padding:13px 13px 11px!important;display:flex;min-width:0;flex-direction:column}
.wf-place-card-title-row{display:flex!important;align-items:flex-start;gap:7px!important}
` +
// #1188, restyled 2026-11-04 — the free permanent photo lane's CC credit.
// Owner rule: one tiny line pinned to the bottom left of the photo itself,
// white at about 60% with a soft shadow, no pill, badge, or background.
// The media column is 88-108px wide, so the line truncates. The full credit
// stays on title and aria-label, and a tap follows the license page when
// photoAttrHref is given. Rank and the award sticker own the top left.
`.wf-place-card-photo-attr{position:absolute!important;z-index:4;left:4px;right:4px;bottom:4px;display:block!important;width:auto!important;height:auto!important;max-width:calc(100% - 8px);margin:0;padding:0;border:0;border-radius:0;background:transparent!important;box-shadow:none;backdrop-filter:none;color:rgba(255,255,255,.6)!important;font-size:9.5px!important;font-weight:500!important;line-height:12px;text-align:right;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.65);cursor:pointer;}
.wf-place-card.is-curator-pick{border-color:rgba(238,190,75,.48)!important;background:
linear-gradient(145deg,rgba(255,255,255,.04),transparent 36%),#111824!important;box-shadow:0 20px 52px rgba(0,0,0,.38),0 0 32px rgba(218,164,37,.07),inset 0 1px rgba(255,240,195,.08);}
.wf-place-card.is-curator-pick:before{left:0;width:100%;height:2px;background:linear-gradient(90deg,transparent 2%,#9A6813 15%,#FFE8A3 42%,#D89B20 68%,transparent 98%);opacity:1;}
.wf-place-card-heading{flex:1;min-width:0}
.wf-place-card-category{display:flex;align-items:center;gap:5px;margin:0 0 4px;padding:0;border:0;background:transparent;color:#FF9B50;font-size:8.5px;font-weight:850;letter-spacing:.12em;text-transform:uppercase;cursor:default;}
.wf-place-card-category:before{content:"";width:12px;height:2px;border-radius:99px;background:#F97316}
button.wf-place-card-category.is-tappable{color:#FF9B50;font-size:8.5px;font-weight:850;cursor:pointer}
.wf-place-card-name{font-size:16px!important;font-weight:780!important;line-height:1.12!important;letter-spacing:-.025em}
.wf-place-card-where{margin:1px 0 0;font-size:11px;font-weight:700;line-height:1.2;color:#94A3B8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wf-place-card-heading:has(>.wf-place-card-where) .wf-place-card-name{-webkit-line-clamp:2!important}
.wf-place-card-score{position:absolute;z-index:5;inset:10px 10px auto auto;pointer-events:auto;filter:none!important}
.wf-fall .wf-place-card,.wf-place-card.wf-fall-card{background:#BC4D08 url(/fall/card-bg-dark-640.webp?v=2) right bottom/cover no-repeat!important;border:1.5px solid rgba(255,196,110,.75)!important;box-shadow:0 10px 26px rgba(96,46,8,.5)!important;overflow:hidden}
@media(min-resolution:1.5dppx){.wf-fall .wf-place-card,.wf-place-card.wf-fall-card{background-image:url(/fall/card-bg-dark-1100.webp?v=2)!important}}
.wf-fall .wf-place-card .wf-place-card-media,.wf-place-card.wf-fall-card .wf-place-card-media{background:#A8420A}
` +
// v8.81 — `:not(.is-active)` IS THE WHOLE POINT OF THE NEXT SELECTOR.
// It used to say `button`, full stop, and it outranked every state rule
// further down: (0,2,1) beats (0,2,0), both !important, and this one comes
// first in source order. So on a fall card a LIKED place was painted the
// same cream as an unliked one. The tap registered, the taste profile
// updated, the toast fired — and the control the finger landed on did not
// move a single pixel. The owner, 2026-08-27: "I don't see the button
// showing like it was activated… it's gonna look like it's broken."
//
// THE LAW, and it is general: a skin paints the RESTING state. A skin never
// paints a control that is carrying state. Pinned by
// scripts/check-state-affordance.mjs, which fails the build on any new
// blanket `button`/`a` override inside a skin scope that lacks this guard.
`.wf-fall .wf-place-card button:not(.is-active),.wf-place-card.wf-fall-card button:not(.is-active){background:rgba(59,26,5,.62)!important;border:1px solid rgba(255,196,110,.6)!important;color:#FFE9CB!important}
.wf-fall .wf-place-card:not(.wf-spooky-card) .wf-rail-card-cta,.wf-fall .wf-place-card:not(.wf-spooky-card) .wf-place-card-actions>.wf-place-card-book,.wf-place-card.wf-fall-card:not(.wf-spooky-card) .wf-rail-card-cta,.wf-place-card.wf-fall-card:not(.wf-spooky-card) .wf-place-card-actions>.wf-place-card-book{background:#3B1A05!important;border:1.5px solid #FFC46E!important;color:#FFF1DC!important;opacity:1!important;box-shadow:none}
.wf-fall .wf8-falltile{border:1.5px solid rgba(255,196,110,.7)!important;background:linear-gradient(150deg,#B8641B,#7A3C0D)!important;color:#FFF3E2!important}
.wf-fall .wf-place-card .wf-place-card-category,.wf-place-card.wf-fall-card .wf-place-card-category{color:#FFF0D5!important;font-weight:900!important;text-shadow:0 1px 1px rgba(76,28,0,.32)}
.wf-fall .wf-place-card .wf-place-card-category:before,.wf-place-card.wf-fall-card .wf-place-card-category:before{content:"\\1F341";width:auto;height:auto;background:none;font-size:11px;line-height:1}
.wf-fall .wf-place-card .wf-place-card-name,.wf-place-card.wf-fall-card .wf-place-card-name{color:#FFFDF8!important}
.wf-fall .wf-place-card .wf-place-card-where,.wf-place-card.wf-fall-card .wf-place-card-where{color:#FFE5C2!important}
.wf-fall .wf-place-card .wf-place-card-meta,.wf-place-card.wf-fall-card .wf-place-card-meta{color:#FFE5C2!important}
.wf-fall .wf-place-card .wf-place-card-meta>span+span:before,.wf-place-card.wf-fall-card .wf-place-card-meta>span+span:before{color:#FFC47F!important}
.wf-fall .wf-place-card .wf-place-card-take,.wf-place-card.wf-fall-card .wf-place-card-take {color:#FFF2DF!important;border-left-color:#FFB45E!important}
.wf-fall .wf-place-card .wf-place-card-highlights>button,.wf-fall .wf-place-card .wf-place-card-highlights>span,.wf-fall .wf-place-card .wf-place-card-highlights>a,.wf-place-card.wf-fall-card .wf-place-card-highlights>button,.wf-place-card.wf-fall-card .wf-place-card-highlights>span,.wf-place-card.wf-fall-card .wf-place-card-highlights>a{background:rgba(59,26,5,.62)!important;border:1px solid rgba(255,196,110,.6)!important;color:#FFE9CB!important;box-shadow:none!important}
.wf-fall .wf-place-card .wf-place-card-highlights,.wf-place-card.wf-fall-card .wf-place-card-highlights{mask-image:linear-gradient(90deg,#000 94%,transparent 100%);-webkit-mask-image:linear-gradient(90deg,#000 94%,transparent 100%)}
${XMAS()}{background:#5A0712 url(/christmas/card-bg-top-640.webp?v=3) right top/auto 100% no-repeat!important;box-shadow:0 10px 26px rgba(40,2,8,.55),0 0 14px rgba(192,16,42,.28)!important;overflow:hidden}
${XMAS("", ":not(:has(.wf-rail-card-cta)):not(:has(.wf-place-card-book)):not(:has(.wf-place-card-cta:not(:empty)))")}{background-image:url(/christmas/card-bg-640.webp?v=3)!important}
@media(min-resolution:1.5dppx){${XMAS()}{background-image:url(/christmas/card-bg-top-1100.webp?v=3)!important}${XMAS("", ":not(:has(.wf-rail-card-cta)):not(:has(.wf-place-card-book)):not(:has(.wf-place-card-cta:not(:empty)))")}{background-image:url(/christmas/card-bg-1100.webp?v=3)!important}}
${XMAS("", ":not(.is-liked):not(.is-disliked)")}{border:1px solid rgba(232,180,138,.9)!important}
${XMAS(".wf-place-card-media")}{background:#3A0510;border-right:1px solid rgba(232,180,138,.85)}
${XMAS(".wf-place-card-category")}{display:block;width:fit-content;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0 0 6px;padding:3px 6px 3px 3px;border:1px solid ${XMAS_ROSE};border-radius:999px;background:linear-gradient(180deg,#4A0610,#33040B);color:#FFE9DC!important;font-weight:900!important;letter-spacing:.01em!important;font-size:8px!important;line-height:14px;text-shadow:0 1px 1px rgba(30,0,4,.5)}
${XMAS(".wf-place-card-category:before")}{content:"\\1F384";display:inline-block;vertical-align:top;width:13px;height:13px;margin-right:4px;border-radius:50%;background:rgba(232,180,138,.2);font-size:8px;line-height:13px;text-align:center}
${XMAS(".wf-place-card-name")}{color:#FFF6F0!important;text-shadow:0 1px 3px rgba(40,0,6,.7)}
${XMAS(".wf-place-card-where")}{color:#F7DCCB!important}
${XMAS(".wf-place-card-meta")}{color:#F7DCCB!important;text-shadow:0 1px 2px rgba(40,0,6,.65)}
${XMAS(".wf-place-card-meta>span+span:before")}{color:${XMAS_ROSE}!important}
${XMAS(".wf-place-card-take")} {color:#FFEFE6!important;text-shadow:0 1px 2px rgba(40,0,6,.65);border-left-color:${XMAS_ROSE}!important}
${XMAS("button:not(.is-active)")}{background:linear-gradient(180deg,#4A0610,#33040B)!important;border:1px solid rgba(232,180,138,.85)!important;color:#FFEDE3!important}
${XMAS(".wf-place-card-highlights>button")},${XMAS(".wf-place-card-highlights>span")},${XMAS(".wf-place-card-highlights>a")}{background:linear-gradient(180deg,#4A0610,#33040B)!important;border:1px solid rgba(232,180,138,.85)!important;color:#FFEDE3!important;box-shadow:none!important}
${XMAS(".wf-rail-card-cta")},${XMAS(".wf-place-card-actions>.wf-place-card-book")}{background:linear-gradient(180deg,#D3172F,#A10E22)!important;border:1px solid ${XMAS_ROSE}!important;color:#FFFFFF!important;opacity:1!important;box-shadow:0 0 10px rgba(232,180,138,.25)!important}
${XMAS(".wayfind-score-badge")},${XMAS(".wf-rail-when")}{border-color:${XMAS_ROSE}!important;background:linear-gradient(180deg,#4A0610,#2E0309)!important;box-shadow:0 8px 20px rgba(30,0,4,.35),0 0 10px rgba(232,180,138,.25)!important}
${XMAS(".wayfind-score-badge>span:first-child")}{box-shadow:inset -1px 0 rgba(232,180,138,.55)!important}
${XMAS(".wayfind-score-badge>span:last-child>span:first-child")},${XMAS(".wf-rail-when-label")}{color:#F2C9AD!important}
${XMAS(".wayfind-score-badge>span:last-child>span:last-child")},${XMAS(".wf-rail-when-value")}{color:#FFF8EC!important}
.wf-place-card-score~.wf-place-card-layout .wf-place-card-heading{padding-right:calc(var(--wf-card-badge-w) + 10px)}
.wf-place-card-score .wayfind-score-badge[data-score-band="excellent"]{--wf-score-color:#25C26E;--wf-score-tint:rgba(37,194,110,.10);--wf-score-border:rgba(37,194,110,.62);--wf-score-glow:rgba(37,194,110,.20)}
.wf-place-card-score .wayfind-score-badge[data-score-band="strong"]{--wf-score-color:#FF6B18;--wf-score-tint:rgba(255,107,24,.11);--wf-score-border:rgba(255,107,24,.68);--wf-score-glow:rgba(255,107,24,.20)}
.wf-place-card-score .wayfind-score-badge[data-score-band="fair"]{--wf-score-color:#F2C94C;--wf-score-tint:rgba(242,201,76,.11);--wf-score-border:rgba(242,201,76,.68);--wf-score-glow:rgba(242,201,76,.18)}
.wf-place-card-score .wayfind-score-badge[data-score-band="low"]{--wf-score-color:#E5484D;--wf-score-tint:rgba(229,72,77,.11);--wf-score-border:rgba(229,72,77,.66);--wf-score-glow:rgba(229,72,77,.18)}
.wf-place-card-score .wayfind-score-badge{min-width:var(--wf-card-badge-w);height:40px;box-sizing:border-box;justify-content:flex-start;border-width:1.5px!important;border-color:var(--wf-score-border)!important;border-radius:13px!important;background:linear-gradient(135deg,var(--wf-score-tint),transparent 68%),rgba(5,13,17,.92)!important;box-shadow:0 8px 20px rgba(0,0,0,.25),0 0 11px var(--wf-score-glow);}
.wf-place-card-score .wayfind-score-badge>span:first-child{display:flex!important;width:24px!important;height:100%;box-sizing:border-box;background:linear-gradient(180deg,var(--wf-score-color),color-mix(in srgb,var(--wf-score-color) 72%,#071018))!important;box-shadow:inset -1px 0 rgba(255,255,255,.12);}
.wf-place-card-score .wayfind-score-badge>span:last-child{min-width:0!important;flex:1;align-items:center;justify-content:center;text-align:center;box-sizing:border-box;padding:6px 6px!important;gap:2px!important;}
.wf-place-card-score .wayfind-score-badge>span:last-child>span:first-child{width:100%;text-align:center;font-size:6.5px!important;line-height:1!important;letter-spacing:.7px!important;color:#B8C2D0!important;}
.wf-place-card-score .wayfind-score-badge>span:last-child>span:last-child{width:100%;display:flex!important;align-items:baseline!important;justify-content:center!important;gap:2px!important;font-size:18px!important;line-height:.95!important;white-space:nowrap;}
.wf-place-card-score .wayfind-score-badge>span:last-child>span:last-child span{font-size:7.5px!important;line-height:1!important;}
.wf-place-card-meta{display:flex!important;align-items:center;gap:4px 12px!important;margin:8px 0 6px!important;color:#A8B2C2}
.wf-place-card-meta>span{position:relative;font-size:10.5px!important;line-height:1.25;white-space:nowrap}
.wf-place-card-meta>span>span{font-size:inherit!important;line-height:inherit!important}
.wf-place-card-meta>span+span:before{content:"·";position:absolute;left:-8px;color:#4E5A6D}
.wf-place-card-meta>span[style*="color: rgb(34, 197, 94)"],.wf-place-card-meta>span[style*="#22C55E"]{color:#4CE0B3!important}
.wf-place-card-award{display:inline-flex;width:max-content;max-width:100%;min-height:25px;align-items:center;gap:6px;margin:1px 0 7px;padding:3px 9px 3px 5px;overflow:hidden;border:1px solid rgba(148,163,184,.28);border-radius:999px;background:linear-gradient(110deg,rgba(51,65,85,.62),rgba(15,23,42,.38));color:#E2E8F0;font-size:9px;font-weight:850;letter-spacing:.055em;line-height:1;text-transform:uppercase;box-shadow:inset 0 1px rgba(255,255,255,.045);}
.wf-place-card-award>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wf-place-card-award-icon{position:relative;isolation:isolate;display:grid;width:18px;height:18px;flex:0 0 18px;place-items:center;border-radius:50%;background:#334155;color:#F8FAFC;font-size:9px;font-weight:950;box-shadow:0 3px 10px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.12);}
.wf-place-card-award.is-rank-1,.wf-place-card-award.is-rank-2,.wf-place-card-award.is-rank-3{border-color:rgba(148,163,184,.28);background:linear-gradient(110deg,rgba(51,65,85,.62),rgba(15,23,42,.38));color:#E2E8F0}
.wf-place-card-award.is-rank-1 .wf-place-card-award-icon,.wf-place-card-award.is-rank-2 .wf-place-card-award-icon,.wf-place-card-award.is-rank-3 .wf-place-card-award-icon{background:#334155;color:#F8FAFC}
.wf-place-card-award.is-curator{border-color:rgba(244,212,119,.52);background:linear-gradient(110deg,rgba(244,212,119,.17),rgba(244,212,119,.025));color:#F7D982}
.wf-place-card-award.is-curator .wf-place-card-award-icon{background:radial-gradient(circle at 35% 28%,#FFF1BC,#E1A72D 58%,#80500A 100%);color:#2A1A03}
.wf-place-card-award.is-wayfind-award{border-color:rgba(252,110,9,.62);background:linear-gradient(110deg,rgba(252,110,9,.24),rgba(252,110,9,.05));color:#FFB27A}
.wf-place-card-award.is-wayfind-award .wf-place-card-award-icon{background:linear-gradient(145deg,#FFB067,#FC6E09 55%,#B44400);color:#1F0B00}
.wf-place-card.is-award-winner{border-color:rgba(252,110,9,.7)!important;box-shadow:0 0 0 1px rgba(252,110,9,.25),0 0 18px rgba(252,110,9,.12)!important}
.wf-place-card-award.is-wayfind-award{display:flex;flex-direction:column;align-items:flex-start;gap:0;min-height:0;margin:0 0 5px;padding:3px 9px;border-radius:10px;text-transform:none;letter-spacing:0;font-weight:700;line-height:1.18;color:#FFF3E0}
.wf-place-card-award.is-wayfind-award .wf-award-text{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:baseline;column-gap:6px;row-gap:1px;min-width:0;max-width:100%;overflow:hidden}
.wf-place-card-award.is-wayfind-award .wf-award-eyebrow{font-size:9px;font-weight:850;letter-spacing:.12em;color:#FC6E09;white-space:nowrap}
.wf-place-card-award.is-wayfind-award .wf-award-name{font-size:11.5px;font-weight:900;color:#FFF3E0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.wf-place-card-award.is-wayfind-award .wf-award-detail{grid-column:1/-1;font-size:9.5px;font-weight:650;color:#F6C76B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wf-award-sticker{position:absolute;z-index:5;left:5px;top:5px;display:block;width:min(84px,calc(100% - 10px));aspect-ratio:1;box-sizing:border-box;padding:3px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.6),rgba(0,0,0,.35) 70%,transparent);filter:drop-shadow(0 2px 4px rgba(0,0,0,.5));pointer-events:none}
.wf-awards-rail-scroll::-webkit-scrollbar{display:none}
.wf-place-card.is-award-winner .wf-place-card-category{display:inline-flex;vertical-align:middle}
.wf-award-listrank{display:inline-flex;align-items:center;vertical-align:middle;margin:0 0 3px 5px;padding:0 6px;border:1px solid rgba(255,255,255,.18);border-radius:999px;color:#C9D1DC;font-size:9px;font-weight:700;line-height:1.35;white-space:nowrap}
.wf-award-sticker>svg{display:block;width:100%;height:100%}
.wf-place-card-highlights{gap:5px!important;margin-bottom:6px!important}
.wf-place-card-highlights>button,.wf-place-card-highlights>span,.wf-place-card-highlights>a[data-experience-chip]{display:inline-flex!important;align-items:center;min-height:23px;padding:2px 8px!important;border:1px solid rgba(159,177,203,.17)!important;border-radius:999px!important;background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.025))!important;color:#DFE5EE!important;font-size:9.5px!important;font-weight:750!important;box-shadow:inset 0 1px rgba(255,255,255,.035);}
.wf-place-card-highlights>button,.wf-place-card-highlights>a[data-experience-chip]{border-color:rgba(249,115,22,.44)!important;background:linear-gradient(180deg,rgba(249,115,22,.13),rgba(249,115,22,.045))!important;color:#FFC18F!important;cursor:pointer;box-shadow:inset 0 1px rgba(255,255,255,.07);transition:border-color .18s ease,box-shadow .18s ease,transform .18s ease,background .18s ease;}
.wf-place-card-highlights>a[data-experience-chip]{text-decoration:none}
.wf-place-card-highlights>button:hover,.wf-place-card-highlights>button:focus-visible,.wf-place-card-highlights>a[data-experience-chip]:hover,.wf-place-card-highlights>a[data-experience-chip]:focus-visible{border-color:rgba(255,155,80,.82)!important;background:linear-gradient(180deg,rgba(249,115,22,.2),rgba(249,115,22,.07))!important;box-shadow:inset 0 1px rgba(255,255,255,.1);transform:translateY(-1px);outline:none;}
.wf-place-card-highlights>a[data-experience-chip]:focus-visible{outline:1px solid currentColor;outline-offset:-2px}
.wf-place-card-highlights>span{color:#DFE5EE!important}
.wf-place-card-highlights>span.wf-sponsor-chip{border-color:rgba(159,177,203,.38)!important;background:linear-gradient(180deg,rgba(226,235,248,.14),rgba(226,235,248,.06))!important;color:#F4F7FC!important;font-size:9px!important;font-weight:850!important;letter-spacing:.07em;text-transform:uppercase;opacity:1!important;}
.wf-place-card-deal{display:inline-flex!important;align-items:center;width:max-content;min-height:23px;padding:2px 8px!important;border-radius:999px!important;border-color:#FF7A1A!important;border-style:solid!important;border-width:1px!important;background:#FF7A1A!important;color:#17100A!important;font-size:9.5px!important;font-weight:900!important;line-height:1!important;white-space:nowrap;box-shadow:0 4px 12px rgba(249,115,22,.22)!important;}
.wf-place-card-take{overflow:hidden;padding-left:8px;border-left:2px solid rgba(249,115,22,.58);color:#CDD5E1!important;font-size:10.5px!important;line-height:1.35!important;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;text-overflow:ellipsis;}
` +
// ── v8.88 — THE ACTION ROW: ONE HEIGHT, AND A LABEL THAT CANNOT FOLD ────────
//
// Owner, 2026-08-29, on the sponsored Möbius card: "the share button for the
// place card looks weird because the arrows on top of share, it should be to
// the side. It should be a uniform size."
//
// Two independent defects, both visible in the same screenshot.
//
// 1. THE FOLD. `<button>↗ Share</button>` is a flex container (this rule sets
//    inline-flex) whose only child is a text node, which becomes ONE anonymous
//    flex item — and that item wraps at the space like any other text. Nothing
//    in this file ever said it must not, so the glyph stacked above the word
//    the moment the box got narrow. `white-space:nowrap` is the fix.
//
//    WHY THE BOX GOT NARROW is the more interesting half, and it lives at
//    .wf-sheet-card-actions below: that grid hardcodes four columns — Save,
//    like, dislike, Share — with two THUMB-sized 42px tracks in the middle.
//    A surface that renders the row without the thumbs (cardActionsReadOnly,
//    which the PAID card used until this release) put Share into a 42px track
//    built for a single glyph. On the one card Wayfind is paid to show.
//
// 2. THE STEP. Save and Share were min-height:34px next to like/dislike at
//    height:40px — six pixels of difference across four controls on one line.
//    --wf-act-h now sets all four, so the row cannot drift again and a surface
//    that wants another scale changes one number (the rail sets 36, the 360px
//    breakpoint 34).
//
// v8.89 — `.wf-place-card-share{min-width:88px;margin-left:auto}` DELETED.
// Both declarations were always overridden: IconicPlaceCard renders the row as
// `wf-place-card-actions wf-sheet-card-actions`, and the sheet rule below sets
// `min-width:0!important;margin-left:0!important` on that very selector. It was
// dead in every rendered state — proven, not assumed, by test-card-action-row,
// which measures the real widths in a browser and is unchanged by the removal.
//
//    38px rather than 34 or 40 is deliberate: Save and Share GROW (34 -> 38,
//    a bigger tap target), the thumbs give up 2px, and the row ends 2px
//    SHORTER than before — which matters, because .wf-place-card has a fixed
//    --wf-card-h and clips anything that outgrows it.
`.wf-place-card-take.is-known-for{border-left-color:rgba(148,163,184,.34);color:#AEB9C9!important}
.wf-place-card.has-more .wf-place-card-take{-webkit-line-clamp:2}
.wf-place-card-list .wf-place-card-take{-webkit-line-clamp:2}
.wf-place-card-more{display:inline-flex;align-items:center;gap:3px;align-self:flex-start;margin-top:3px;color:#FDBA74!important;font-size:9.5px!important;font-weight:800;letter-spacing:.9px;line-height:1.05;text-transform:uppercase;text-decoration:none!important;white-space:nowrap}
.wf-place-card-more>span{font-size:12px;letter-spacing:0;transition:transform .15s ease}
.wf-place-card-more:hover>span,.wf-place-card-more:focus-visible>span{transform:translateX(2px)}
.wf-place-card-more:focus-visible{outline:2px solid #FDBA74;outline-offset:2px;border-radius:3px}
.wf-place-card-cta{display:flex;width:100%;margin-top:auto;padding-top:4px;pointer-events:auto}
.wf-place-card-cta:empty{display:none!important}
.wf-place-card-cta>:is(a,button){flex:1;width:100%;min-height:30px!important;height:30px!important;padding:0 12px!important;border-radius:11px!important;font-size:11.5px!important;font-weight:800!important;line-height:1!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
:is(.wf-place-card-cta:not(:empty),.wf-rail-card-cta)~.wf-place-card-actions{margin-top:0!important;padding-top:5px}
.wf-place-card-credit~.wf-place-card-cta:not(:empty),:is(.wf-place-card-cta:not(:empty),.wf-rail-card-cta)~.wf-place-card-credit{margin-top:0!important;padding-top:3px}
.wf-place-card-credit~.wf-rail-card-cta{margin-top:3px!important}
.wf-place-card-signals{display:flex;gap:5px;flex-wrap:nowrap;overflow:hidden;margin:0 0 3px}
.wf-place-card-signals>span{font-size:10px!important;line-height:1.15!important;padding:2px 7px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${PC}:is(.has-cta,:has(.wf-place-card-cta:not(:empty),.wf-place-card-actions>.wf-place-card-book),:has(.wf-rail-card-cta):has(.wf-place-card-award,.wf-place-card-credit,.wf-place-card-where)) .wf-place-card-name {-webkit-line-clamp:2!important}
${DENSE(".wf-place-card-meta")} {margin:4px 0 3px!important}
${DENSE(".wf-place-card-deal")} {min-height:19px;padding:1px 7px!important}
${DENSE(".wf-place-card-award")} {min-height:21px;margin:0 0 3px;padding:2px 8px 2px 4px}
${DENSE(".wf-place-card-award.is-wayfind-award")} {min-height:0;margin:0 0 3px;padding:2px 8px 2px}
${DENSE(".wf-place-card-highlights")} {margin-bottom:3px!important}
${DENSE(".wf-place-card-highlights.wf-chip-fit")} {max-height:24px;row-gap:24px!important}
${DENSE(".wf-place-card-take")} {-webkit-line-clamp:1!important;line-height:1.3!important}
${DENSE(".wf-place-card-credit")} {gap:6px;padding-top:2px}
${DENSE(".wf-pcc-head>div")} {width:20px!important;height:20px!important;font-size:7px!important}
${DENSE(".wf-pcc-play")} {width:11px;height:11px}
${HAS_CTA(":is(.wf-place-card-take,.wf-place-card-where)", ":has(.wf-place-card-award):has(.wf-place-card-credit)")} {display:none!important}
${HAS_CTA(".wf-place-card-take", ":has(.wf-place-card-signals)")} {display:none!important}
${PC}:has(.wf-place-card-award.is-wayfind-award):has(.wf-place-card-where) .wf-place-card-take {-webkit-line-clamp:1!important}
.wf-place-card-actions{--wf-act-h:38px;align-items:center;gap:5px!important;margin-top:auto!important;padding-top:9px;flex-wrap:wrap!important;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.wf-place-card-actions>a,.wf-place-card-actions>button,.wf-place-card-actions>span{display:inline-flex!important;min-height:var(--wf-act-h);height:var(--wf-act-h);align-items:center;justify-content:center;white-space:nowrap!important;padding:0 13px!important;border:1px solid rgba(159,177,203,.22)!important;border-radius:11px!important;background:linear-gradient(180deg,rgba(255,255,255,.025),rgba(255,255,255,.005)),#0A1019!important;color:#DFE5EE!important;font-size:10.5px!important;font-weight:800!important;line-height:1!important;cursor:pointer;box-shadow:inset 0 1px rgba(255,255,255,.025);}
.wf-place-card-book{color:#FF9B50!important;border-color:rgba(249,115,22,.36)!important;text-decoration:none}
.wf-place-card-save.is-active{color:#0D1117!important;border-color:#F97316!important;background:#F97316!important}.wf-place-card-trip.is-active{color:#0D1117!important;border-color:#38BDF8!important;background:#38BDF8!important}
.wf-place-card-like,.wf-place-card-dislike{width:42px!important;min-width:42px!important;height:var(--wf-act-h)!important;min-height:var(--wf-act-h)!important;flex:0 0 42px;justify-content:center!important;padding:0!important;border-radius:12px!important;}
.wf-place-card-like svg,.wf-place-card-dislike svg{display:block;width:19px;height:19px}
.wf-save-heart{display:block;flex:0 0 auto;width:11px;height:11px;margin-right:1px}
` +
// v8.81 — "ON" IS A SOLID FILL. These two used to say it with an 8% tint,
// which is a whisper on a dark card and silence on any skin that paints its
// own background. Save has always said it the loud way — solid fill, dark
// glyph — so like and dislike now speak the same language, and the thumb
// fills with it. That reads on any background we ever put behind it.
// Measured, not asserted: scripts/test-reaction-affordance.mjs presses the
// real control in a real browser on both skins and fails if the rendered
// pixels do not move.
`.wf-place-card-like.is-active{color:#06231A!important;border-color:#34D399!important;background:#34D399!important}
.wf-place-card-dislike.is-active{color:#2A0A0A!important;border-color:#F87171!important;background:#F87171!important}
.wf-place-card-like.is-active svg,.wf-place-card-dislike.is-active svg{fill:currentColor}
` +
// A 140ms colour fade — not motion, so it is not a reduced-motion concern.
// It is what makes the press read as a RESPONSE rather than a repaint.
`.wf-place-card-save,.wf-place-card-trip,.wf-place-card-like,.wf-place-card-dislike{transition:background-color .14s ease,border-color .14s ease,color .14s ease}
.wf-sheet-card-actions{display:grid!important;grid-template-columns:minmax(64px,.9fr) 42px 42px minmax(76px,1fr);gap:6px!important;flex-wrap:nowrap!important;width:100%;}
.wf-sheet-card-actions>.wf-place-card-save,.wf-sheet-card-actions>.wf-place-card-share{min-width:0!important;margin-left:0!important;padding-inline:8px!important}
.wf-sheet-card-actions>span{min-width:0!important;overflow:hidden}
.wf-sheet-card-actions:has(.wf-place-card-book){grid-template-columns:minmax(64px,.9fr) 42px 42px minmax(76px,1fr)}
.wf-sheet-card-actions>.wf-place-card-book{grid-column:1/-1;min-height:30px!important;height:30px!important}
.wf-sheet-card-actions:not(:has(.wf-place-card-like)){grid-template-columns:minmax(64px,1fr) minmax(76px,1fr)}
.wf-place-card-remind{gap:4px;min-width:0!important}
.wf-sheet-card-actions>.wf-place-card-remind{padding-inline:4px!important}
.wf-place-card-remind>svg{width:13px;height:13px;flex:0 0 auto}
.wf-sheet-card-actions:has(.wf-place-card-remind),.wf-sheet-card-actions:has(.wf-place-card-book):has(.wf-place-card-remind){grid-template-columns:minmax(0,.9fr) 38px 38px max-content minmax(0,1fr)}
.wf-place-card.is-liked{border-color:rgba(76,224,179,.35)!important}
.wf-place-card.is-disliked{border-color:rgba(248,113,113,.28)!important}
@media(max-width:430px){.wf-place-card-score~.wf-place-card-layout .wf-place-card-heading{position:relative}
.wf-place-card-score~.wf-place-card-layout .wf-place-card-category{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wf-place-card-score~.wf-place-card-layout .wf-award-listrank{position:absolute;left:0;top:17px;margin:0;padding:0 5px;font-size:8.5px;line-height:1.45}
.wf-place-card-score~.wf-place-card-layout :is(.wf-place-card-name,.wf-place-card-where){width:calc(100% + var(--wf-card-badge-w) + 10px)}
.wf-place-card-score~.wf-place-card-layout .wf-place-card-name{margin-top:32px}
.wf-place-card-score~.wf-place-card-layout .wf-place-card-heading:not(:has(>.wf-place-card-category)) .wf-place-card-name{margin-top:42px}
.wf-place-card-content{padding:10px 10px 8px!important}
.wf-place-card-name{font-size:15px!important}
.wf-place-card-meta{margin:3px 0 2px!important}
.wf-place-card-meta,.wf-place-card-meta>span{line-height:1.2!important}
.wf-place-card-meta>span{font-size:9.75px!important}
.wf-place-card-award{min-height:22px;margin:0 0 2px;padding:2px 7px 2px 4px}
.wf-place-card-award.is-wayfind-award{min-height:0;margin:0 0 2px;padding:2px 7px}
.wf-place-card-highlights{margin-bottom:2px!important}
.wf-place-card .wf-place-card-highlights.wf-chip-fit{max-height:22px;row-gap:24px!important}
.wf-place-card-highlights>button,.wf-place-card-highlights>span,.wf-place-card-highlights>a[data-experience-chip]{min-height:21px;padding:1px 7px!important}
.wf-place-card-highlights>button,.wf-place-card-highlights>a[data-experience-chip]{font-size:9px!important}
.wf-place-card-cta,.wf-place-card-credit~.wf-place-card-cta:not(:empty){padding-top:2px}
.wf-place-card-cta>:is(a,button){min-height:28px!important;height:28px!important;padding:0 10px!important;border-radius:10px!important;font-size:11px!important}
:is(.wf-place-card-cta:not(:empty),.wf-rail-card-cta)~.wf-place-card-actions{padding-top:3px}
.wf-place-card-signals{margin-bottom:2px}
.wf-place-card-signals>span{font-size:9.5px!important;padding:1px 6px!important}
.wf-rail-card-cta{min-height:28px!important}
.wf-sheet-card-actions>.wf-place-card-book{min-height:28px!important;height:28px!important}
${DENSE(".wf-place-card-meta")} {margin:2px 0!important}
${DENSE(".wf-place-card-award")} {min-height:20px;margin:0 0 2px;padding:1px 7px 1px 4px}
${DENSE(".wf-place-card-award.is-wayfind-award")} {min-height:0;margin:0 0 2px;padding:1px 7px}
${DENSE(".wf-place-card-highlights")} {margin-bottom:2px!important}
${HAS_CTA(".wf-place-card-take", ":is(:has(.wf-place-card-credit,.wf-place-card-remind,.wf-place-card-signals),:has(.wf-place-card-award):has(.wf-place-card-where))")} {display:none!important}
.wf-place-card-actions{--wf-act-h:34px;padding-top:4px}
.wf-sheet-card-actions{grid-template-columns:44px 26px 26px minmax(0,1fr);gap:4px!important}
.wf-sheet-card-actions:has(.wf-place-card-book){grid-template-columns:44px 26px 26px minmax(0,1fr)}
.wf-sheet-card-actions>.wf-place-card-like,.wf-sheet-card-actions>.wf-place-card-dislike{width:100%!important;min-width:0!important;flex:1 1 auto;padding-inline:0!important}
.wf-sheet-card-actions>.wf-place-card-share{padding-inline:1px!important}
.wf-sheet-card-actions>.wf-place-card-save{padding-inline:0!important}
.wf-sheet-card-actions>a,.wf-sheet-card-actions>button,.wf-sheet-card-actions>span{min-width:0!important;padding-inline:4px!important;font-size:9.5px!important;overflow:hidden}}
@media(max-width:360px){
${HAS_CTA(".wf-place-card-take", ":has(.wf-place-card-award)")} {display:none!important}}
` +
// 2026-10-14 — ONE small-width law for every action label in a place card (production 320px measurements:
// the Christmas and spooky partner CTAs "Tickets at Undercover Tourist ↗" and the event-page "↗ Share" were
// truncated/clipped by 0.3-4.4px while only the unskinned CTA was ever measured, and that one with the wrong
// font). The production face is Inter; at 320px the label text boxes are 148.48px (CTA, 9.5px), 147.28px
// (spooky CTA incl. ghost, 9px) and 36.42px (Share) against content boxes of 147 / 147 / 32. Rules, all
// <=340px, all fixed numbers (no JS, no hidden text, card box unchanged): (1) the CTA tightens its tracking
// to 9px / -.3px for EVERY skin, and the spooky <=340 rule no longer sets its own font-size/letter-spacing, so
// base, Christmas, fall, award and spooky share one set of numbers; (2) the Save/like/dislike/Share grid
// gives the two thumb tracks back 1px each and the gaps 1px each, so Share's track grows from 36px to 41px, and
// Share drops its 1px side padding and sets 9px type, so its content box grows from 32px to 39px and its label
// shrinks to ~35px (CI's renderer drew it at 37.05px at 9.5px, under the 2px slack floor).
// scripts/check-place-card-standard.mjs measures all of these variants at 320/375/390 with >=2px slack.
`@media(max-width:340px){.wf-place-card .wf-sheet-card-actions:has(.wf-place-card-like){grid-template-columns:44px 25px 25px minmax(0,1fr);gap:3px!important}
.wf-place-card .wf-sheet-card-actions>.wf-place-card-share{padding-inline:0!important;font-size:9px!important}}
`+
// 2026-10-14 REMIND ME (owner: "add any dated event to your phone calendar"). Five controls cannot share one
// line with a readable Share below ~335px: the action row is 153px wide at 320 (Save 44 + 3 thumb-sized tracks +
// Share >=41), measured in Inter. So the law has two tiers, fixed numbers, no JS, and nothing the 4-control
// standard card sees: (1) <=410px the bell is icon-only (aria-label "Remind me", the label hides) because the
// labelled button leaves under 2px of slack at 375/390 (411px and wider keep the label), and <=520px the
// five-control row uses the same compact type and tracks as the phone standard; (2) <=340px the row keeps the standard four tracks on
// line one and the bell becomes a full-width second line with its label. Every other card is untouched.
`@media(max-width:520px){.wf-sheet-card-actions:has(.wf-place-card-remind),.wf-sheet-card-actions:has(.wf-place-card-book):has(.wf-place-card-remind){grid-template-columns:44px 26px 26px max-content minmax(0,1fr);gap:4px!important}
.wf-sheet-card-actions:has(.wf-place-card-remind)>a,.wf-sheet-card-actions:has(.wf-place-card-remind)>button{padding-inline:4px!important;font-size:9.5px!important}
.wf-sheet-card-actions:has(.wf-place-card-remind)>.wf-place-card-remind{padding-inline:5px!important}
.wf-sheet-card-actions:has(.wf-place-card-remind)>.wf-place-card-like,.wf-sheet-card-actions:has(.wf-place-card-remind)>.wf-place-card-dislike{width:100%!important;min-width:0!important;padding-inline:0!important}
.wf-sheet-card-actions:has(.wf-place-card-remind)>.wf-place-card-save{padding-inline:0!important}
.wf-sheet-card-actions:has(.wf-place-card-remind)>.wf-place-card-share{padding-inline:1px!important}}
@media(max-width:410px){.wf-sheet-card-actions:has(.wf-place-card-remind),.wf-sheet-card-actions:has(.wf-place-card-book):has(.wf-place-card-remind){grid-template-columns:44px 26px 26px 26px minmax(0,1fr)}
.wf-sheet-card-actions>.wf-place-card-remind{padding-inline:0!important}
.wf-place-card-remind>.wf-remind-label{display:none}}
@media(max-width:340px){.wf-place-card .wf-sheet-card-actions:has(.wf-place-card-remind){grid-template-columns:44px 25px 25px minmax(0,1fr);gap:3px!important}
.wf-place-card .wf-sheet-card-actions:has(.wf-place-card-remind)>.wf-place-card-share{grid-column:4;grid-row:1;padding-inline:0!important;font-size:9px!important}
.wf-place-card .wf-sheet-card-actions>.wf-place-card-remind{grid-column:1/-1;grid-row:2;height:28px;min-height:28px;padding-inline:0!important;justify-content:center}
.wf-place-card .wf-sheet-card-actions>.wf-place-card-remind>.wf-remind-label{display:inline}}
`+
`@media(min-width:${WF_DESKTOP_BP}px){.wf-place-card,.wf-rail .wf-place-card,.wf8-pcrail .wf-place-card{--wf-place-card-media:${PLACE_CARD_MEDIA_DESKTOP_PX}px}
.wf-rail .wf-place-card-layout>img,.wf-rail .wf-place-card-layout>.wf-place-card-media,.wf8-pcrail .wf-place-card-layout>img,.wf8-pcrail .wf-place-card-layout>.wf-place-card-media{width:${PLACE_CARD_MEDIA_DESKTOP_PX}px!important}
.wf-place-card-name{font-size:17px!important}}
.wf-rail{display:flex;align-items:stretch;gap:${PLACE_CARD_GAP_PX}px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-inline:contain;padding:4px 4px 4px;margin-top:-4px;margin-inline:-4px;scroll-padding-inline:4px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none;}
.wf-rail::-webkit-scrollbar{display:none}
.wf-rail-solo{max-width:min(100%,${PLACE_CARD_MAX_WIDTH_PX}px);margin:0;padding:0 0 4px}
.wf-rail>.wf-place-card,.wf-rail>.wf-rail-card,.wf8-pcrail>.wf-place-card,.wf8-pcrail>.wf-rail-card,.wf-rail-guide-slot>.wf-place-card{margin-bottom:0!important;scroll-snap-align:start;}
.wf-rail>.wf-place-card:not(.is-trending),.wf-rail-guide-slot>.wf-place-card:not(.is-trending){contain:layout paint style}
.wf-rail-card{display:flex;flex-direction:column;cursor:pointer}
.wf-place-card-slot{flex:0 0 var(--wf-place-card-width);width:var(--wf-place-card-width);min-width:0;scroll-snap-align:start}
.wf-place-card-slot-list{margin:0;padding:0;list-style:none}
.wf-place-card-slot>.wf-place-card,.wf-place-card-slot>ul>.wf-place-card{width:100%;max-width:100%;flex-basis:auto;margin-bottom:0!important}
.wf-place-card-list{display:flex;flex-wrap:wrap;align-items:stretch;gap:${PLACE_CARD_GAP_PX}px;margin:0;padding:0;list-style:none}
.wf-place-card-list>.wf-place-card,.wf-place-card-list>.wf-place-card-slot{margin-bottom:0!important}
.wf-place-card-attachment{margin-top:8px;padding:12px;border:1px solid rgba(159,177,203,.25);border-top:3px solid var(--wf-place-card-accent,#8B5CF6);border-radius:17px;background:#111824}
.wf-place-card-attachment-person{margin-bottom:5px;color:var(--wf-place-card-accent-light,#DFE5EE);font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.wf-place-card-attachment-meta{margin-bottom:8px;color:#A8B2C2;font-size:11.5px}
.wf-place-card-attachment-body{margin:0 0 10px;color:#DFE5EE;font-size:12.5px;line-height:1.45}
.wf-place-card-attachment-primary{display:flex;min-height:44px;align-items:center;justify-content:center;padding:10px 14px;border-radius:12px;background:var(--wf-place-card-accent,#8B5CF6);color:#FFF!important;font-size:13px;font-weight:800;text-decoration:none}
.wf-place-card-attachment-primary>span{margin-left:7px}
.wf-place-card-attachment-links{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;margin-top:4px}
.wf-place-card-attachment-link{display:inline-flex;min-height:44px;align-items:center;padding:0 9px;color:#A8B2C2!important;font-size:12px;font-weight:650;text-decoration:none}
.wf-place-card-attachment-disclosure{margin-top:6px;color:#7C8797;font-size:10.5px;line-height:1.5}
.wf-rail-card-cta{display:flex!important;align-items:center;justify-content:center;min-height:30px;margin-top:auto;padding:0 12px;border:1px solid rgba(249,115,22,.5);border-radius:11px;background:linear-gradient(180deg,rgba(249,115,22,.22),rgba(249,115,22,.07));color:#FFB27A!important;font-size:11px;font-weight:800;letter-spacing:.2px;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;max-width:100%;font-size:9.5px;letter-spacing:0;padding-inline:4px;font-variant-emoji:text;transition:border-color .18s ease,background .18s ease;}
@media(max-width:340px){.wf-rail-card-cta{padding-inline:2px;font-size:9px;letter-spacing:-.3px}}
.wf-rail-card-cta:hover,.wf-rail-card-cta:focus-visible{border-color:rgba(255,155,80,.85);background:linear-gradient(180deg,rgba(249,115,22,.3),rgba(249,115,22,.12))}

.wf-rail-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 10px;font-family:var(--wf-sans,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif)}
.wf-rail-heading-copy{flex:1 1 160px;min-width:0}
.wf-rail-heading h3,.wf-rail-heading h2{margin:0;font-family:inherit;font-size:18px;line-height:1.25;font-weight:850;letter-spacing:normal;color:#F8FAFC;overflow-wrap:anywhere}
.wf-rail-heading-controls{flex:0 1 132px;min-width:0;margin-left:auto}
.wf-rail-heading-controls:empty{display:none}
.wf-rail-heading .wf-rail-nav{margin:0;align-items:flex-end;flex-direction:column-reverse;gap:4px;text-align:right}
.wf-rail-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 7px}
.wf-rail-deck{margin:4px 0 0;font-size:13px;line-height:1.45;color:#AEB8C6;overflow-wrap:anywhere}
.wf-rail-nav-hint{color:#86EFAC;font-size:12px;line-height:1.35;font-weight:850;letter-spacing:.02em;font-variant-numeric:tabular-nums;text-transform:uppercase}
.wf-rail-nav-hint b{color:inherit;font-weight:850}
.wf-rail-nav-btns{display:flex;gap:6px}
.wf-rail-nav-btns .wf-rail-nav-btn{display:grid;width:32px;height:32px;align-items:center;place-items:center;border:1px solid rgba(159,177,203,.28);border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.012)),#0B111A;color:#DFE5EE;cursor:pointer;font-size:17px;font-weight:800;line-height:1;transition:border-color .18s ease,background .18s ease,transform .18s ease;}
.wf-rail-nav-btns .wf-rail-nav-btn:hover{border-color:rgba(249,115,22,.6);color:#FFB27A;transform:translateY(-1px)}
.wf-rail-nav-btn:focus-visible{outline:2px solid rgba(249,115,22,.72);outline-offset:2px}
.wf-place-card-score .wf-rail-when{min-width:var(--wf-card-badge-w);height:40px}
.wf-rail-when{--wf-when-color:#7FA6C8;--wf-when-tint:rgba(127,166,200,.10);--wf-when-border:rgba(127,166,200,.58);--wf-when-glow:rgba(127,166,200,.16);display:inline-flex;align-items:stretch;box-sizing:border-box;width:98px;min-width:98px;height:46px;overflow:hidden;border:1.5px solid var(--wf-when-border);border-radius:13px;background:linear-gradient(135deg,var(--wf-when-tint),transparent 68%),rgba(5,13,17,.92);box-shadow:0 8px 20px rgba(0,0,0,.25),0 0 11px var(--wf-when-glow);line-height:1;}
.wf-rail-when[data-when-tone="now"]{--wf-when-color:#FF6B18;--wf-when-tint:rgba(255,107,24,.13);--wf-when-border:rgba(255,107,24,.72);--wf-when-glow:rgba(255,107,24,.24)}
.wf-rail-when[data-when-tone="soon"]{--wf-when-color:#F2C94C;--wf-when-tint:rgba(242,201,76,.12);--wf-when-border:rgba(242,201,76,.68);--wf-when-glow:rgba(242,201,76,.2)}
.wf-rail-when-rail{display:flex;box-sizing:border-box;width:24px;flex-shrink:0;align-items:center;justify-content:center;background:linear-gradient(180deg,var(--wf-when-color),color-mix(in srgb,var(--wf-when-color) 72%,#071018));color:#071018;box-shadow:inset -1px 0 rgba(255,255,255,.12);}
.wf-rail-when-rail svg{width:13px;height:13px}
.wf-rail-when-body{display:flex;box-sizing:border-box;flex:1;min-width:0;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:5px 2px;text-align:center}
.wf-rail-when-label{width:100%;overflow:hidden;color:#D4DCE7;font-size:7px;font-weight:850;letter-spacing:.35px;text-overflow:ellipsis;text-transform:uppercase;white-space:nowrap}
.wf-rail-when-value{width:100%;overflow:hidden;color:#F8FAFC;font-size:12.25px;font-weight:850;letter-spacing:-.1px;line-height:1;text-overflow:ellipsis;white-space:nowrap}
.wf-place-card.wf-spooky-card:not(.is-liked):not(.is-disliked){border:1.5px solid rgba(196,150,240,.75)!important}
.wf-place-card.wf-spooky-card{background:url(/fall/halloween-card-bg.webp?v=1) right center/auto 100% no-repeat,linear-gradient(180deg,#4A1F72,#2B1243)!important;box-shadow:0 10px 26px rgba(20,6,40,.6),0 0 0 1px rgba(196,150,240,.14),0 0 18px rgba(138,60,255,.28)!important}
.wf-place-card.wf-spooky-card .wf-place-card-media{box-shadow:inset -1.5px 0 rgba(176,140,230,.75)}
.wf-place-card.wf-spooky-card .wf-place-card-media{background:#2A1640}
.wf-place-card.wf-spooky-card .wf-place-card-category{display:block;max-width:calc(100% - 4px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#F7760F!important;font-weight:900!important;font-size:7px;letter-spacing:.02em;text-shadow:none}
.wf-place-card.wf-spooky-card .wf-place-card-category:before{content:"\\1F383\\00A0";display:inline}
.wf-place-card.wf-spooky-card .wf-place-card-name{color:#FFF!important}
.wf-place-card.wf-spooky-card .wf-place-card-meta{color:#D6CBEC!important}
.wf-place-card.wf-spooky-card .wf-place-card-meta>span+span:before{color:#A58BD6!important}
.wf-place-card.wf-spooky-card .wf-place-card-take{color:#EEE8FA!important;border-left-color:#B79CE8!important}
.wf-place-card.wf-spooky-card .wf-place-card-highlights>button,.wf-place-card.wf-spooky-card .wf-place-card-highlights>span,.wf-place-card.wf-spooky-card .wf-place-card-highlights>a{background:rgba(36,18,52,.9)!important;border:1px solid rgba(183,156,232,.85)!important;color:#F4EEFC!important;box-shadow:none!important}
.wf-place-card.wf-spooky-card button:not(.is-active){background:rgba(34,17,50,.92)!important;border:1.5px solid rgba(183,156,232,.85)!important;color:#F6F1FD!important;box-shadow:none}
.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book,.wf-place-card.wf-spooky-card .wf-rail-card-cta{position:relative;border:1.5px solid #B05CFF!important;border-radius:999px!important;background:linear-gradient(180deg,rgba(139,61,240,.32),rgba(74,22,144,.55))!important;color:#F3E8FF!important;box-shadow:inset 0 0 18px rgba(176,92,255,.35),0 0 10px rgba(176,92,255,.35)}
.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book,.wf-place-card.wf-spooky-card .wf-rail-card-cta{gap:6px}
.wf-place-card.wf-spooky-card .wf-spooky-ghost{font-size:13px;line-height:1;flex:none}
@media (max-width:340px){.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book,.wf-place-card.wf-spooky-card .wf-rail-card-cta{gap:3px;padding-inline:0}.wf-place-card.wf-spooky-card .wf-spooky-ghost{font-size:10px}}
.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book:before,.wf-place-card.wf-spooky-card .wf-rail-card-cta:before{content:"";position:absolute;left:14px;right:34px;top:-1px;height:12px;pointer-events:none;background:radial-gradient(5px 8px at 10% 0,#B05CFF 70%,transparent 72%),radial-gradient(4px 11px at 34% 0,#B05CFF 70%,transparent 72%),radial-gradient(5px 6px at 58% 0,#B05CFF 70%,transparent 72%),radial-gradient(4px 10px at 84% 0,#B05CFF 70%,transparent 72%)}
.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book:after,.wf-place-card.wf-spooky-card .wf-rail-card-cta:after{content:"";position:absolute;right:0;top:0;width:28px;height:28px;opacity:.55;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34' fill='none' stroke='%23E3C6FF' stroke-width='.8'%3E%3Cpath d='M34 0L4 30M34 0L14 34M34 0L0 18M34 0L26 34M34 0L0 6'/%3E%3Cpath d='M27 3Q30 7 31 10M20 6Q26 11 28 17M13 9Q21 16 24 26'/%3E%3C/svg%3E") no-repeat 0 0/100% 100%}
.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book:hover,.wf-place-card.wf-spooky-card .wf-rail-card-cta:hover,.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book:focus-visible,.wf-place-card.wf-spooky-card .wf-rail-card-cta:focus-visible{border-color:#D9B3FF!important;background:linear-gradient(180deg,rgba(139,61,240,.42),rgba(74,22,144,.65))!important}
.wf-place-card.wf-spooky-card .wf-place-card-actions>.wf-place-card-book:focus-visible,.wf-place-card.wf-spooky-card .wf-rail-card-cta:focus-visible{outline:2px solid #F3E8FF;outline-offset:2px}
.wf-place-card.wf-spooky-card button.wayfind-score-badge,.wf-place-card.wf-spooky-card .wf-rail-when{--wf-score-color:#8A3CFF;--wf-score-border:#B44CFF;--wf-score-glow:rgba(180,76,255,.55);--wf-score-tint:rgba(138,60,255,.2);--wf-when-color:#8A3CFF;--wf-when-border:#B44CFF;--wf-when-glow:rgba(180,76,255,.55);--wf-when-tint:rgba(138,60,255,.2);position:relative;border:1.5px solid #B79CE8!important;background:#24123A!important;box-shadow:0 0 0 1px rgba(183,156,232,.18),0 0 10px rgba(150,110,220,.35)}
.wf-place-card.wf-spooky-card .wayfind-score-badge>span:first-child,.wf-place-card.wf-spooky-card .wf-rail-when-rail{background:linear-gradient(180deg,#9A82C6,#7A62A8)!important;color:#FFFFFF!important;box-shadow:inset -1px 0 rgba(183,156,232,.8)}
.wf-place-card.wf-spooky-card .wayfind-score-badge>span:first-child svg{stroke:#FFFFFF!important;filter:drop-shadow(0 0 3px #B44CFF)}
.wf-place-card.wf-spooky-card .wayfind-score-badge>span:first-child svg circle{fill:#FFFFFF!important}
.wf-place-card.wf-spooky-card .wf-rail-when-rail svg{filter:drop-shadow(0 0 3px #B44CFF)}
.wf-place-card.wf-spooky-card .wayfind-score-badge>span:last-child>span:first-child,.wf-place-card.wf-spooky-card .wf-rail-when-label{color:#C9B3F2!important}
.wf-place-card.wf-spooky-card .wayfind-score-badge>span:last-child>span:last-child,.wf-place-card.wf-spooky-card .wf-rail-when-value{color:#FFF!important}
.wf-place-card.wf-spooky-card .wayfind-score-badge:before,.wf-place-card.wf-spooky-card .wf-rail-when:before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23C9A0FF' stroke-opacity='.8' stroke-width='.75'%3E%3Cpath d='M0 0H24M0 0L21 9M0 0L15 16M0 0L9 21M0 0V24M7 0Q5 5 0 7M13 0Q9 9 0 13M19 0Q13 13 0 19'/%3E%3C/svg%3E") left 0 top 0/17px 17px no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23C9A0FF' stroke-opacity='.8' stroke-width='.75'%3E%3Cpath transform='rotate(180 12 12)' d='M0 0H24M0 0L21 9M0 0L15 16M0 0L9 21M0 0V24M7 0Q5 5 0 7M13 0Q9 9 0 13M19 0Q13 13 0 19'/%3E%3C/svg%3E") right 0 bottom 0/17px 17px no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 14' fill='%23B44CFF' fill-opacity='.85'%3E%3Cpath d='M0 0H40V2H0z'/%3E%3Cpath d='M4 1.5Q4 9 5.5 9Q7 9 7 1.5z'/%3E%3Cpath d='M13 1.5Q13 6 14.2 6Q15.4 6 15.4 1.5z'/%3E%3Cpath d='M22 1.5Q22 12 23.8 12Q25.6 12 25.6 1.5z'/%3E%3Cpath d='M32 1.5Q32 7.5 33.3 7.5Q34.6 7.5 34.6 1.5z'/%3E%3C/svg%3E") right 7px top 0/30px 8px no-repeat}
/* An affiliate card may itself be wrapped by a tracked <a>. These explicit
descendants prevent browser link blue from leaking into the house card. */
a:has(>.wf-place-card)>.wf-place-card .wf-place-card-name{color:#F8F5EE!important}
a:has(>.wf-place-card)>.wf-place-card .wf-place-card-share{color:#DFE5EE!important}
.wf-place-card-award.is-creator{border-color:rgba(244,114,182,.42);background:linear-gradient(110deg,rgba(244,114,182,.16),rgba(244,114,182,.03));color:#F9A8D4}
.wf-place-card-award.is-creator .wf-place-card-award-icon{background:linear-gradient(145deg,#FDA4C8,#B83280);color:#2A0A18}
.wf-place-card-credit{display:flex;align-items:center;min-width:0;gap:8px;margin-top:auto;padding-top:3px;pointer-events:none;}
.wf-place-card-credit~.wf-place-card-actions{margin-top:0!important;padding-top:4px}
.wf-pcc-name{min-width:0;flex:1 1 auto;overflow:hidden;color:#DCE4EE;font-size:11.5px;font-weight:750;letter-spacing:-.01em;line-height:1;text-overflow:ellipsis;white-space:nowrap;}
.wf-pcc-plat{display:inline-flex;flex:0 0 auto;height:17px;align-items:center;padding:0 7px;border:1px solid rgba(var(--pcc-rgb,255,0,80),.42);border-radius:999px;background:rgba(var(--pcc-rgb,255,0,80),.12);color:var(--pcc-ring,#FF0050);font-size:9px;font-weight:800;letter-spacing:.06em;line-height:1;text-transform:uppercase;white-space:nowrap;}
.wf-pcc-stack{position:relative;display:flex;flex:0 0 auto;align-items:center}
.wf-pcc-head{position:relative;display:block;padding:1.5px;border-radius:50%;background:linear-gradient(150deg,var(--pcc-ring,#FF0050),rgba(255,255,255,.3) 58%,var(--pcc-ring,#FF0050));box-shadow:0 2px 10px rgba(0,0,0,.55),0 0 0 1.5px rgba(4,8,15,.88);}
.wf-pcc-head+.wf-pcc-head{margin-left:-9px}
.wf-pcc-play{position:absolute;right:-3px;bottom:-3px;z-index:6;display:flex;width:13px;height:13px;align-items:center;justify-content:center;padding-left:1px;border:1.5px solid rgba(4,8,15,.92);border-radius:50%;background:var(--pcc-ring,#FF0050);color:#0B0E1A;}
.wf-pcc-more{color:#94A3B8;font-size:10.5px;font-weight:800}
@media(max-width:430px){.wf-place-card-credit{gap:5px;padding-top:3px}
.wf-place-card-credit~.wf-place-card-actions{padding-top:4px}
.wf-pcc-plat{padding:0 6px;letter-spacing:.03em}
.wf-pcc-name{font-size:11px}}
.wf-rail-bridge{display:flex;flex:0 0 100%;
  width:100%;flex-direction:column;align-items:flex-start;justify-content:center;gap:5px;padding:16px 15px;border:1px dashed rgba(159,177,203,.3);border-radius:17px;background:linear-gradient(145deg,rgba(255,255,255,.03),transparent 46%),#101724;color:#F1F5F9;cursor:pointer;scroll-snap-align:start;text-align:left;}
.wf-rail-bridge:hover{border-color:rgba(249,115,22,.5)}
.wf-rail-bridge-glyph{color:#F97316;font-size:22px;line-height:1}
.wf-rail-bridge-title{font-size:13px;font-weight:750;line-height:1.2}
.wf-rail-bridge-sub{color:#94A3B8;font-size:11px}
.wf-bottom-nav{padding:3px 4px 2px!important;gap:2px!important;}
.wf-bottom-nav-item{min-height:52px!important;padding:4px 4px 2px!important;gap:2px!important;}
.wf-bottom-nav-icon{width:29px!important;height:24px!important;transform:none!important}
.wf-bottom-nav-label{font-size:10.5px!important}
@media(display-mode:standalone){.wf-bottom-nav{padding-bottom:max(3px,calc(env(safe-area-inset-bottom) - 16px))!important}}
@media(min-width:${WF_DESKTOP_BP}px){.wf-bottom-nav{bottom:12px!important;padding:4px 6px 3px!important;border-radius:18px!important}
.wf-bottom-nav-item{min-height:54px!important;padding:4px 6px 3px!important}
.wf-bottom-nav-icon{width:30px!important;height:25px!important}
.wf-bottom-nav-label{font-size:10.75px!important}}
@keyframes wfDealGlow{0%,100%{box-shadow:0 0 0 0 rgba(249,115,22,0),0 4px 14px rgba(0,0,0,.25)}
50%{box-shadow:0 0 26px 6px rgba(249,115,22,.38),0 4px 14px rgba(0,0,0,.25)}}
.wf-deal-glow{animation:wfDealGlow 2.6s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.wf-deal-glow{animation:none;box-shadow:0 0 16px 3px rgba(249,115,22,.24),0 4px 14px rgba(0,0,0,.25)}}
@keyframes wfSocialGlow{0%,100%{box-shadow:0 0 0 0 rgba(var(--glow-rgb,255,0,80),0),0 4px 14px rgba(0,0,0,.25)}
50%{box-shadow:0 0 26px 6px rgba(var(--glow-rgb,255,0,80),.42),0 4px 14px rgba(0,0,0,.25)}}
.wf-social-glow{animation:wfSocialGlow 2.6s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.wf-social-glow{animation:none;box-shadow:0 0 16px 3px rgba(var(--glow-rgb,255,0,80),.3),0 4px 14px rgba(0,0,0,.25)}}
.wf-place-card-sk{pointer-events:none}
.wf-place-card-list .wf-place-card-sk-media{min-height:100%;align-self:stretch}
.wf-place-card-sk-media{width:100%;height:100%;min-height:176px;border-radius:0}
.wf-place-card-sk-line{height:11px;border-radius:6px;margin:0 0 8px}
.wf-place-card-sk-line.is-title{height:16px;margin-top:6px}
.wf-place-card-sk-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:auto;padding-top:10px}
.wf-place-card-sk-actions>.wf-sk{height:34px;border-radius:999px}
.wf8-pcrail>.wf-place-card-sk{flex:0 0 var(--wf-place-card-width);width:var(--wf-place-card-width);scroll-snap-align:start;margin-bottom:0!important}
.wf8-tile-sk{position:absolute;inset:12px 12px auto;z-index:1;pointer-events:none}
.wf8-tile.is-art-ready .wf8-tile-sk{display:none}
` +
// GUIDE CARD (RailCard variant="guide", 2026-10-07, owner: guide cards are not
// place cards; the TITLE is the centre of attention and is never compressed or
// cut). Opt-in via the .wf-guide-card root class ONLY: a place card never
// carries it, so every rule above keeps governing place cards untouched. Same
// fixed --wf-card-h as a place card (rails do not jump); the room the title
// needs comes from what the guide card leaves out (no chips, no take line, no
// score/READ badge box, whose 32px name offset is gone). The "Local guide" tag
// is a small filled pill that also carries the read time.
`.wf-place-card.wf-guide-card{border-top:3px solid #F97316!important;background:linear-gradient(160deg,rgba(249,115,22,.13),transparent 52%),#111824!important}
.wf-place-card.wf-guide-card .wf-place-card-name{display:block!important;-webkit-line-clamp:unset!important;line-clamp:unset!important;overflow:visible!important;text-overflow:clip!important;max-height:none!important;font-size:17px!important;font-weight:840!important;line-height:1.14!important;letter-spacing:-.02em;color:#FFF;overflow-wrap:break-word}
.wf-place-card.wf-guide-card .wf-place-card-category{display:inline-flex;align-self:flex-start;max-width:100%;margin:0 0 7px;padding:3px 8px;border-radius:999px;background:#F97316;color:#1A0F05!important;font-size:8.5px;font-weight:900;letter-spacing:.1em;white-space:nowrap}
.wf-place-card.wf-guide-card .wf-place-card-category:before{display:none}
@media(min-width:${WF_DESKTOP_BP}px){.wf-place-card.wf-guide-card .wf-place-card-name{font-size:19px!important}}
.wf-place-card.wf-guide-card .wf-place-card-take{margin-top:6px;font-size:11px!important;line-height:1.35!important}
.wf-place-card.wf-guide-card.wf-guide-teaser-2 .wf-place-card-take{-webkit-line-clamp:2}
.wf-place-card.wf-guide-card.wf-guide-teaser-1 .wf-place-card-take{-webkit-line-clamp:1}
.wf-place-card.wf-guide-card.wf-guide-teaser-0 .wf-place-card-take{display:none}
.wf-place-card.wf-guide-card .wf-place-card-content>*{flex-shrink:0}
.wf-place-card.wf-guide-card .wf-place-card-meta{margin:6px 0 0!important}
.wf-guide-card-lead{display:flex;align-items:center;min-height:24px;margin-top:3px;min-width:0;overflow:hidden;white-space:nowrap;font-size:11px;line-height:1.2}
.wf-guide-card-pick,.wf-guide-card-book{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wf-guide-card-pick{color:#FFF;font-weight:700}
.wf-guide-card-pick-label{color:#FF9B50;font-size:9.5px;font-weight:850;letter-spacing:.06em;text-transform:uppercase}
.wf-guide-card-book>a{display:inline-flex;align-items:center;min-height:24px;color:#FF9B50!important;font-weight:800;text-decoration:none}
.wf-guide-card-book>a:hover,.wf-guide-card-book>a:focus-visible{color:#FFC08A!important;text-decoration:underline}
.wf-guide-card-book>a:focus-visible{outline:2px solid #FFB27A;outline-offset:2px;border-radius:4px}
.wf-place-card.wf-guide-card .wf-rail-card-cta{margin-top:auto!important}
.wf-place-card.wf-guide-card .wf-place-card-actions,.wf-place-card.wf-guide-card .wf-place-card-credit~.wf-place-card-actions{margin-top:0!important;padding-top:7px}
.wf-saved-itinerary-card>.wf-place-card{width:100%;max-width:100%;flex-basis:100%;height:auto}
.wf-saved-itinerary-card .wf-place-card-layout{display:flex!important;flex-direction:column;height:auto}
.wf-saved-itinerary-card .wf-place-card-layout>.wf-place-card-media{flex:none;aspect-ratio:1.75;height:auto!important;min-height:0!important}
.wf-saved-itinerary-card .wf-place-card-media>:first-child{position:absolute;inset:0}
.wf-saved-itinerary-card .wf-place-card-content{height:auto;overflow:visible}
.wf-saved-itinerary-card .wf-place-card-score~.wf-place-card-layout .wf-place-card-heading{padding-right:0}
.wf-saved-itinerary-card .wf-place-card-score~.wf-place-card-layout .wf-place-card-heading .wf-place-card-name{margin-top:0}
.wf-saved-itinerary-card .wf-place-card-score~.wf-place-card-layout :is(.wf-place-card-name,.wf-place-card-where){width:auto}
.wf-saved-stop-link{color:inherit;text-decoration:none}
.wf-saved-stop-link:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.wf-saved-stop-details{margin-top:4px;color:#AEB9C9;font-size:13px;line-height:1.4;overflow-wrap:anywhere}
@media(min-width:${WF_DESKTOP_BP}px){.wf-saved-itinerary-card .wf-place-card-layout>.wf-place-card-media{aspect-ratio:2.05}}

`;
// v6.44 — the "Your taste" panel (owner: "image 4 is new and i love, just not
// crazy on how it looks... we need to leverage the way that we enhanced the
// appearance and make it the same style. i need premium").
//
// The panel shipped in the app's oldest visual dialect: flat #1C2230 buttons, a
// single hard border, no depth. Every surface we have since restyled — the
// intro CTA, the search submit, the place card — shares one recipe: a layered
// gradient body, an inset top highlight that reads as a lit edge, an inset
// bottom shadow that reads as thickness, one soft ambient drop shadow, and a
// second coloured bloom only on the surface that earns it. This applies that
// same recipe here rather than inventing a new one, so the panel looks like the
// rest of the app instead of merely looking nicer.
//
// Deliberately NOT champagne: kit.js reserves that palette for giveaway /
// premium-tier surfaces and flags orange+champagne pairings for owner review.
// This is a privacy panel, so it stays in the established orange/glass system.
export const WF_TASTE_CSS = `
.wf-taste-sheet{position:relative;overflow:hidden;background:linear-gradient(180deg,#0E1621 0%,#0A0F17 46%,#070A10 100%)!important;border:1px solid #2B3441!important;box-shadow:0 -2px 0 rgba(255,255,255,.045) inset,0 -30px 76px rgba(0,0,0,.66)!important;}
.wf-taste-sheet:before{content:"";position:absolute;z-index:0;top:0;left:0;right:0;height:132px;pointer-events:none;background:radial-gradient(120% 100% at 50% 0%,rgba(249,115,22,.10),transparent 68%);}
.wf-taste-body{position:relative;z-index:1}
.wf-taste-mark{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:9px;border:1px solid rgba(255,168,90,.42);background:linear-gradient(150deg,rgba(89,49,27,.92),rgba(20,24,32,.96) 74%);box-shadow:inset 0 1px 0 rgba(255,255,255,.13),0 6px 14px rgba(0,0,0,.32);color:#FFB575;font-size:13px;line-height:1;}
.wf-taste-cloud{display:flex;flex-wrap:wrap;gap:8px}
.wf-taste-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 6px 6px 13px;border-radius:999px;border:1px solid rgba(255,159,84,.44);background:linear-gradient(145deg,rgba(94,53,25,.60),rgba(20,26,36,.92) 76%);box-shadow:inset 0 1px 0 rgba(255,255,255,.11),inset 0 -1px 0 rgba(0,0,0,.34),0 6px 15px rgba(0,0,0,.24);color:#FDEFE2;font-size:12.5px;font-weight:750;letter-spacing:-.005em;transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease;}
.wf-taste-chip:hover{transform:translateY(-1px);border-color:rgba(255,181,117,.72);box-shadow:inset 0 1px 0 rgba(255,255,255,.15),inset 0 -1px 0 rgba(0,0,0,.34),0 9px 20px rgba(0,0,0,.3),0 3px 12px rgba(249,115,22,.13)}
.wf-taste-chip.is-neg{border-color:rgba(159,177,203,.26);background:linear-gradient(145deg,rgba(31,39,52,.9),rgba(13,18,26,.94));box-shadow:inset 0 1px 0 rgba(255,255,255,.05),inset 0 -1px 0 rgba(0,0,0,.32),0 5px 13px rgba(0,0,0,.2);color:#A8B4C6;}
.wf-taste-chip.is-neg:hover{border-color:rgba(159,177,203,.44);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 8px 18px rgba(0,0,0,.26)}
.wf-taste-chip-neg{font-weight:650;opacity:.72;text-transform:uppercase;font-size:9.5px;letter-spacing:.7px;margin-right:1px}
.wf-taste-x{display:grid;place-items:center;width:24px;height:24px;flex:none;padding:0;border:1px solid transparent;border-radius:50%;background:rgba(255,255,255,.08);color:inherit;font-size:11px;line-height:1;cursor:pointer;opacity:.7;transition:background .16s ease,color .16s ease,opacity .16s ease,border-color .16s ease;}
.wf-taste-x:hover{opacity:1;background:rgba(248,113,113,.2);border-color:rgba(248,113,113,.5);color:#FCA5A5}
.wf-taste-x:focus-visible,.wf-taste-btn:focus-visible{outline:2px solid #FFB56F;outline-offset:2px}
.wf-taste-btn{flex:1;min-height:48px;padding:11px 14px;border-radius:14px;font-size:13.5px;font-weight:800;letter-spacing:-.01em;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:transform .2s ease,filter .2s ease,box-shadow .2s ease;}
.wf-taste-btn:hover{transform:translateY(-1px);filter:brightness(1.06)}
.wf-taste-btn:active{transform:translateY(0) scale(.99)}
.wf-taste-btn.is-quiet{border:1px solid #2D3748;background:linear-gradient(135deg,rgba(28,34,48,.94),rgba(11,14,20,.92));color:#CBD5E1;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),inset 0 -1px 0 rgba(0,0,0,.3),0 12px 24px rgba(0,0,0,.22);}
.wf-taste-btn.is-quiet:hover{border-color:#3E4A5F;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 14px 26px rgba(0,0,0,.28)}
.wf-taste-btn.is-danger{border:1px solid rgba(248,113,113,.46);background:linear-gradient(135deg,rgba(46,22,26,.94),rgba(11,14,20,.92));color:#FCA5A5;box-shadow:inset 0 1px 0 rgba(255,255,255,.07),inset 0 -1px 0 rgba(0,0,0,.32),0 12px 24px rgba(0,0,0,.24);}
.wf-taste-btn.is-danger:hover{border-color:rgba(248,113,113,.72);box-shadow:inset 0 1px 0 rgba(255,255,255,.09),0 14px 26px rgba(0,0,0,.3),0 4px 14px rgba(239,68,68,.14)}
@media (prefers-reduced-motion:reduce){.wf-taste-chip,.wf-taste-btn,.wf-taste-x{transition:none!important}
.wf-taste-chip:hover,.wf-taste-btn:hover,.wf-taste-btn:active{transform:none!important}}
`;

// ── THE MENU'S "SEE EVERY ONE" LINK (owner, 2026-08-09) ────────────────────
// The home menu's eight sections live in app/components/BestNearby.js and carry
// their chrome inline, next to the rows they have always styled. The only rule
// that has to be global is this one: the link that closes each intent rail sits
// inside a horizontally-scrolling flex container, and an inline <a> in there
// collapses to nothing without an explicit display and a tap target.
// THE PRE-PAINT COLLAPSE. `html[data-wf-rails~="<id>"]` is set by the blocking
// script in app/layout.js from the reader's stored preference, before anything
// paints. !important because the open/closed geometry is an inline style on the
// section body (BestNearby's SectionShell) and an inline style otherwise wins —
// once React hydrates it writes the same values, so nothing fights.
//
// AND THE OPEN DIRECTION, v7.29. The rule above could only ever CLOSE. Opening
// was an inline style written by React, which beats a stylesheet — so a reader
// whose stored set is smaller than the default watched those sections paint
// closed and then jump open once an effect ran. See the long note above
// applyCollapsedAttr in lib/railCollapse.js for how long that has been shipping
// and why the desktop default made fixing it non-optional.
//
// SCOPED TO :not([data-wf-rails-ready]) SO IT EXPIRES. It has to be !important
// to beat the inline max-height:0 in the server HTML, and an !important that
// never expires would also beat the numeric max-height React animates between —
// the accordion would open and close without a transition forever after. The
// marker is set by BestNearby after the commit that applies the real state, so
// this rule governs exactly the window it exists for: first paint to hydration.
export const WF_RAIL_COLLAPSED_CSS = RAIL_IDS.map((id) =>
  `html[data-wf-rails~="${id}"] [data-wf-section="${id}"]{display:none!important}\n`
  + `html[data-wf-rails]:not([data-wf-rails-ready]):not([data-wf-rails~="${id}"]) [data-wf-section="${id}"]{display:block!important}\n`
  + `html[data-wf-rails~="${id}"] #wf-sec-${id}{max-height:0!important;opacity:0!important;visibility:hidden!important}\n`
  + `html[data-wf-rails]:not([data-wf-rails-ready]):not([data-wf-rails~="${id}"]) #wf-sec-${id}{max-height:none!important;opacity:1!important;visibility:visible!important}`
).join("\n") + "\n";

export const WF_RAIL_SECTION_CSS = `
.wf-railsec-more{display:inline-flex;align-items:center;min-height:36px;margin-top:8px;padding:0;background:none;border:0;font:inherit;font-size:12.5px;font-weight:750;color:#FB923C;text-decoration:none;cursor:pointer}
.wf-railsec-more:hover,.wf-railsec-more:focus-visible{text-decoration:underline}
.wf-railsec-more:focus-visible{outline:2px solid #F97316;outline-offset:2px;border-radius:6px}
`;

// THE DESKTOP ASIDE (v7.29). Only the interactive chrome lives here — the
// aside's cards carry their own inline styles next to the copy they wrap, the
// same convention the rail sections use. What cannot be inline is the hover and
// focus behaviour of the two control shapes it introduces, and the reset that
// makes a <button> usable as a two-line list row without inheriting the UA's
// centred, 13px, system-font default.
//
// GEOMETRY IS NOT HERE ON PURPOSE. .wf-col-side's placement, stickiness and
// visibility are in WF_LAYOUT_CSS behind the wide media query, where every
// other layout dimension in this app lives (see the CLS note at the top of this
// file). Nothing in this block may set a width, a column or a display that
// depends on the viewport.
export const WF_ASIDE_CSS = `
.wf-aside-row{display:block;width:100%;padding:0;background:none;border:0;font:inherit;text-align:left;color:inherit;cursor:pointer;border-radius:8px;transition:opacity .16s ease,transform .16s ease}
.wf-aside-row:hover{opacity:.82;transform:translateX(2px)}
.wf-aside-row:focus-visible{outline:2px solid #F97316;outline-offset:3px}
.wf-aside-row-title{display:block;font-size:12.75px;font-weight:800;line-height:1.35;color:#F1F5F9}
.wf-aside-row-sub{display:block;margin-top:2px;font-size:10.5px;font-weight:700;line-height:1.35;color:#94A3B8;letter-spacing:.01em}
.wf-aside-link{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0;background:none;border:0;font:inherit;font-size:12.25px;font-weight:750;color:#FB923C;cursor:pointer;border-radius:6px}
.wf-aside-link:hover{text-decoration:underline}
.wf-aside-link:focus-visible{outline:2px solid #F97316;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.wf-aside-row{transition:none}.wf-aside-row:hover{transform:none}}
`;
