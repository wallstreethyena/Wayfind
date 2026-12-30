// The little 3D phone that opens the Wayfind chat (owner 2026-12-29: the bottom bar was hard to see and did not feel
// premium; "one of those 3d blender animations ... if it will not crash it or deteriorate the performance").
//
// It is the preview of what a tap opens: a phone with a text thread on it (WayfindPlannerSheet.js draws the big one).
// No 3D library, no model file, no image, no request: about 2 KB of CSS. The depth is real CSS 3D (stacked plates in
// one perspective), and the only things that move are transform and opacity, so it runs off the main thread and can
// never shift the page. Reduced motion: a still phone.
//
// WHERE IT SITS
//   wide screens (CHAT_SIDE_MEDIA)  beside the page, half way up the right edge, in the empty margin of pages
//                                   whose column is 1120px (home landing, New Year's). Never on the wider shells
//                                   (SantaDock.js WIDE_SHELLS): the app and the guides get the corner pill.
//   tablets and small laptops       a small pill in the bottom right corner, clear of the centre buttons.
//   phones                          inside the bottom bar, in thumb reach. The page reserves that room, so it never
//                                   covers a ticket button there either.
export const CHAT_PAGE_MAX = 1120;
export const CHAT_SIDE_W = 132;
// The column, a phone's width plus 10px of air on each side, and a classic scrollbar.
export const CHAT_SIDE_MIN = CHAT_PAGE_MAX + 2 * (CHAT_SIDE_W + 10) + 16;
// 700px tall: below that the planner's suggestion card (bottom right) would touch it.
export const CHAT_SIDE_MEDIA = `(min-width:${CHAT_SIDE_MIN}px) and (min-height:700px)`;

export const CHAT_PHONE_CSS = `
.wf-cp{--w:26px;--h:54px;position:relative;display:block;flex:0 0 auto;width:var(--w);height:var(--h);perspective:420px;pointer-events:none}
.wf-cp-3d{position:absolute;inset:0;display:block;transform-style:preserve-3d;transform:rotateX(7deg) rotateY(-24deg) rotateZ(3deg);transition:transform .45s cubic-bezier(.2,.8,.25,1)}
.wf-cp-sway{position:absolute;inset:0;display:block;transform-style:preserve-3d;animation:wf-cp-sway 7s ease-in-out infinite}
.wf-cp i{position:absolute;display:block;font-style:normal}
.wf-cp-p{inset:0;border-radius:calc(var(--w)*.2);background:linear-gradient(100deg,#6F6A62,#CFC8BC 22%,#8C867C 55%,#5A564F)}
.wf-cp-p:nth-child(1){transform:translateZ(-5px)}
.wf-cp-p:nth-child(2){transform:translateZ(-3.4px)}
.wf-cp-p:nth-child(3){transform:translateZ(-1.7px)}
.wf-cp-face{inset:0;overflow:hidden;border-radius:calc(var(--w)*.2);background:linear-gradient(180deg,#101114,#000);border:calc(var(--w)*.045) solid #D8D1C5;box-shadow:inset 0 0 0 calc(var(--w)*.03) #000}
.wf-cp-isl{left:35%;right:35%;top:5%;height:3.6%;border-radius:9px;background:#26262A}
.wf-cp-b{height:9%;border-radius:99px}
.wf-cp-b.a{left:11%;width:50%;top:25%;background:#3A3A40}
.wf-cp-b.b{right:11%;width:58%;top:39%;background:#0A84FF}
.wf-cp-b.c{left:11%;width:40%;top:53%;background:#3A3A40;display:flex;align-items:center;justify-content:center;gap:8%}
.wf-cp-b.c>i{position:static;width:12%;aspect-ratio:1;border-radius:50%;background:#D1D1D6;animation:wf-cp-dot 1.5s ease-in-out infinite}
.wf-cp-b.c>i:nth-child(2){animation-delay:.2s}
.wf-cp-b.c>i:nth-child(3){animation-delay:.4s}
.wf-cp-in{left:10%;right:10%;bottom:7%;height:7%;border-radius:99px;border:1px solid #4A4A50}
.wf-cp-sheen{inset:-20% auto -20% -60%;width:45%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.28),transparent);transform:skewX(-18deg);animation:wf-cp-sheen 7s ease-in-out infinite}
@keyframes wf-cp-sway{0%,100%{transform:rotateY(-6deg) translateY(0)}50%{transform:rotateY(9deg) translateY(-2.5%)}}
@keyframes wf-cp-dot{0%,60%,100%{opacity:.35}30%{opacity:1}}
@keyframes wf-cp-sheen{0%,58%{transform:translateX(0) skewX(-18deg)}86%,100%{transform:translateX(560%) skewX(-18deg)}}
@keyframes wf-cp-arrive{from{opacity:0;transform:translateX(36px)}to{opacity:1;transform:none}}
.wf-cp.is-still .wf-cp-sway,.wf-cp.is-still i{animation:none}
.wf-cp.is-still .wf-cp-sheen{display:none}
.wf-sd.is-phone .wf-sd-chat{padding:2px 8px 2px 8px;gap:12px;min-height:44px;font-weight:700}
.wf-sd.is-phone .wf-sd-chat,.wf-sd.is-phone .wf-sd-chat:hover{background:none;color:#F8FAFC;filter:none}
.wf-sd.is-phone .wf-sd-chat:hover .wf-cp-3d,.wf-sd.is-phone .wf-sd-chat:focus-visible .wf-cp-3d{transform:rotateX(2deg) rotateY(-5deg) rotateZ(0) scale(1.06)}
@media(max-width:380px){.wf-sd.is-phone .wf-sd-chat{gap:9px;padding-inline:5px}.wf-sd.is-phone .wf-cp{--w:23px;--h:48px}}
@media(min-width:720px){
  .wf-sd.is-phone .wf-sd-in{margin:0 0 0 auto;height:58px;padding:0 20px 0 12px}
  .wf-sd.is-phone .wf-sd-cta{display:none}
  .wf-sd.is-phone .wf-sd-chat{margin:0;font-size:15px}
}
.wf-sd.is-phone.is-side{left:auto;right:0;top:calc(50% - 132px);bottom:auto;width:${CHAT_SIDE_W}px;padding:0;background:none;visibility:visible;transform:none}
.wf-sd.is-phone.is-side.is-in{animation:wf-cp-arrive .5s cubic-bezier(.2,.8,.25,1) both}
.wf-sd.is-phone.is-side .wf-sd-in{display:block;width:100%;max-width:none;height:auto;padding:0;border:0;border-radius:0;background:none;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}
.wf-sd.is-phone.is-side .wf-sd-chat{display:flex;flex-direction:column;gap:14px;width:100%;padding:18px 8px 12px;white-space:normal;pointer-events:auto}
.wf-sd.is-phone.is-side .wf-cp{--w:84px;--h:174px;perspective:900px}
.wf-sd.is-phone.is-side .wf-cp-p:nth-child(1){transform:translateZ(-12px)}
.wf-sd.is-phone.is-side .wf-cp-p:nth-child(2){transform:translateZ(-8px)}
.wf-sd.is-phone.is-side .wf-cp-p:nth-child(3){transform:translateZ(-4px)}
.wf-sd.is-phone.is-side .wf-cp-label{display:block;padding:8px 12px;border-radius:14px;background:rgba(13,17,23,.92);border:1px solid rgba(255,255,255,.18);font-size:13.5px;line-height:1.25;text-align:center;box-shadow:0 8px 20px rgba(0,0,0,.4)}
@media(prefers-reduced-motion:reduce){.wf-sd.is-phone.is-side.is-in,.wf-cp-sway,.wf-cp i{animation:none!important}.wf-cp-sheen{display:none!important}.wf-cp-3d{transition:none}}
`;

export default function ChatPhone({ still = false }) {
  return (
    <span className={"wf-cp" + (still ? " is-still" : "")} aria-hidden="true">
      <span className="wf-cp-3d"><span className="wf-cp-sway">
        <i className="wf-cp-p" /><i className="wf-cp-p" /><i className="wf-cp-p" />
        <i className="wf-cp-face">
          <i className="wf-cp-isl" /><i className="wf-cp-b a" /><i className="wf-cp-b b" />
          <i className="wf-cp-b c"><i /><i /><i /></i>
          <i className="wf-cp-in" /><i className="wf-cp-sheen" />
        </i>
      </span></span>
    </span>
  );
}
