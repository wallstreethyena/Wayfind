"use client";
// The slim "This weekend" + holiday row at the top of every document page
// (owner 2026-12-18). Rules and the list: lib/siteQuickNav.js. The server
// layout passes the links for today, so server and client draw the same row.
// Not sticky (owner 2026-11-25 disliked a sticky ticket button). Phones get a
// one-line swipe row; every link is at least 44px tall. In the layout it sits
// right under the fixed Christmas garland (--wf-fixed-top, lib/christmasBackdrop.js)
// and takes over the gap #wf-main keeps for it; live 2026-12-18 the first
// release drew the row under the lights, half hidden.
// Locked by scripts/test-site-quick-nav.mjs.
import { usePathname } from "next/navigation";
import { quickNavAsk, quickNavCurrent, quickNavHidden } from "../../lib/siteQuickNav.js";
import { ASK_LABEL, openAskChat } from "../../lib/askChat.js";
import AskIcon from "./AskIcon.js";
import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.wf-qnav{position:relative;z-index:5;background:rgba(7,11,22,.86);border-bottom:1px solid rgba(255,255,255,.08);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.wf-qnav-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;width:100%;max-width:1120px;margin:0 auto;padding:8px 12px;box-sizing:border-box}
.wf-qnav a{flex:0 0 auto;display:inline-flex;align-items:center;gap:5px;min-height:44px;max-width:100%;padding:0 13px;box-sizing:border-box;border-radius:999px;font-size:14px;font-weight:700;line-height:1;white-space:nowrap;text-decoration:none;color:#F8FAFC;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16)}
.wf-qnav button.wf-qnav-ask{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:44px;max-width:100%;margin:0;padding:0 13px;box-sizing:border-box;border-radius:999px;border:1px solid #F97316;background:rgba(249,115,22,.16);color:#FFF7ED;font:inherit;font-size:14px;font-weight:700;line-height:1;white-space:nowrap;cursor:pointer}
.wf-qnav button.wf-qnav-ask svg{color:#FDBA74;flex:none}
.wf-qnav button.wf-qnav-ask:hover{background:rgba(249,115,22,.28)}
.wf-qnav button.wf-qnav-ask:focus-visible{outline:2px solid #FACC15;outline-offset:2px}
.wf-qnav a:hover{background:rgba(255,255,255,.13)}
.wf-qnav a:focus-visible{outline:2px solid #FACC15;outline-offset:2px}
.wf-qnav a.wf-qnav-primary{background:#FACC15;border-color:#FACC15;color:#111827}
.wf-qnav a.wf-qnav-primary:hover{background:#FDE047}
.wf-qnav a[aria-current="page"]{box-shadow:inset 0 0 0 2px #FFFFFF}
@media(min-width:720px){.wf-qnav-row{flex-wrap:nowrap;justify-content:center;gap:8px;padding:10px 20px}.wf-qnav a{gap:6px;padding:0 16px;font-size:15px}.wf-qnav button.wf-qnav-ask{gap:7px;padding:0 15px;font-size:15px}}
#wf-scroll>.wf-qnav{margin-top:calc(var(--wf-fixed-top,0px) + var(--wf-nav-gap,0px))}
#wf-scroll>.wf-qnav+#wf-main{padding-top:0!important}
`;

export default function SiteQuickNav({ items = [], always = false }) {
  const pathname = usePathname();
  if (!Array.isArray(items) || !items.length) return null;
  if (!always && quickNavHidden(pathname)) return null;
  const current = quickNavCurrent(pathname);
  // The chat's door on every page without the app's search box (owner 2026-12-30: no separate Santa button). Second, so
  // it is on screen at 390px without a swipe.
  const ask = quickNavAsk(pathname) ? (
    <button key="ask" type="button" className="wf-qnav-ask" data-wf-ask="top_row" aria-haspopup="dialog" onClick={() => openAskChat({ surface: "ask_top_row", pathname })}>
      <AskIcon />{ASK_LABEL}
    </button>
  ) : null;
  return (
    <nav className="wf-qnav" aria-label="Quick links" data-site-quick-nav={items.length}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <div className="wf-qnav-row">
        {items.map((it, i) => [
          <a
            key={it.key}
            href={it.href}
            className={it.primary ? "wf-qnav-primary" : undefined}
            data-wf-quick-nav={it.key}
            {...(current === it.key ? { "aria-current": "page" } : {})}
          >
            {it.primary ? <span aria-hidden="true">★</span> : null}
            {it.label}
          </a>,
          i === 0 ? ask : null,
        ])}
      </div>
    </nav>
  );
}
