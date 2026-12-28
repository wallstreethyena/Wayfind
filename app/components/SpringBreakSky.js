// The Spring Break page's header art (owner 2026-12-24: "some cool animation
// related to spring break"): a beach banner plane and two gulls cross the strip
// where Christmas hangs its lights. Decoration only, CSS only, no script; it sits
// in empty header space, so it never covers a word or a button. The sea along the
// bottom of the screen is in lib/springBreakBackdrop.js.
import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.sb-fly{position:relative;height:44px;overflow:hidden;pointer-events:none}
.sb-plane{position:absolute;top:8px;left:0;display:flex;align-items:center;animation:sb-fly 24s linear infinite}
.sb-plane-in{display:flex;align-items:center;animation:sb-bob 3.2s ease-in-out infinite}
.sb-plane svg{display:block;flex:0 0 auto}
.sb-prop{transform-box:fill-box;transform-origin:center;animation:sb-prop .16s linear infinite}
.sb-banner{display:block;padding:3px 14px 3px 10px;background:linear-gradient(90deg,#FFE9A6,#FFB56B);color:#3A1550;font:800 12px/16px var(--wf-sans),sans-serif;letter-spacing:.06em;white-space:nowrap;clip-path:polygon(0 0,100% 0,calc(100% - 8px) 50%,100% 100%,0 100%);transform-origin:0 50%;animation:sb-ripple 1.5s ease-in-out infinite}
.sb-gull{position:absolute;left:0;animation:sb-gull 31s linear infinite}
.sb-gull path{transform-box:fill-box;transform-origin:50% 100%;animation:sb-flap .9s ease-in-out infinite alternate}
.sb-gull-b{animation-duration:37s;animation-delay:-15s}
@keyframes sb-fly{0%{transform:translate3d(100vw,0,0)}80%,100%{transform:translate3d(-300px,0,0)}}
@keyframes sb-bob{50%{transform:translateY(5px) rotate(-1.2deg)}}
@keyframes sb-ripple{0%,100%{transform:skewY(-2.4deg)}50%{transform:skewY(2.4deg) scaleX(.985)}}
@keyframes sb-prop{50%{transform:scaleY(.2)}}
@keyframes sb-gull{0%{transform:translate3d(-40px,0,0)}100%{transform:translate3d(calc(100vw + 40px),0,0)}}
@keyframes sb-flap{from{transform:scaleY(1)}to{transform:scaleY(.35)}}
@media(prefers-reduced-motion:reduce){.sb-plane,.sb-plane-in,.sb-prop,.sb-banner,.sb-gull,.sb-gull path{animation:none}.sb-plane{left:50%;transform:translateX(-50%)}.sb-gull{left:8%}.sb-gull-b{left:88%}}
`;

const Gull = ({ className, top, size }) => (
  <svg className={className} style={{ top }} width={size} height={size / 2} viewBox="0 0 32 16" fill="none" stroke="#FFE9C9" strokeWidth="2.4" strokeLinecap="round"><path d="M2 8C7 1 13 3 16 11C19 3 25 1 30 8" /></svg>
);

export default function SpringBreakSky() {
  return (
    <div className="sb-fly" aria-hidden="true">
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <Gull className="sb-gull" top={2} size={22} />
      <Gull className="sb-gull sb-gull-b" top={28} size={16} />
      <div className="sb-plane"><div className="sb-plane-in">
        <svg width="64" height="28" viewBox="0 0 64 28">
          <path d="M42 14H64" stroke="#FFE9C9" strokeWidth="1.2" />
          <path d="M7 14C8 9 14 8 20 8L40 11L46 3H50L48 14C40 18 16 21 10 19C7 18 6 16 7 14Z" fill="#FF7A6B" />
          <path d="M18 8C20 4 27 4 30 9Z" fill="#CFF3F5" />
          <path d="M16 15L34 15L31 19H18Z" fill="#FFF3D6" />
          <path d="M17 20L15 24M24 20L26 24" stroke="#FFE9C9" strokeWidth="1.6" />
          <circle cx="15" cy="25" r="2.2" fill="#3A1550" /><circle cx="26" cy="25" r="2.2" fill="#3A1550" />
          <ellipse className="sb-prop" cx="6" cy="14" rx="1.4" ry="9" fill="#FFE9C9" opacity=".85" />
        </svg>
        <span className="sb-banner">SPRING BREAK IN FLORIDA</span>
      </div></div>
    </div>
  );
}
