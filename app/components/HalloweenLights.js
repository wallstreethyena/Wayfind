"use client";
// The Halloween page's string of flickering bulbs, in the header where
// Christmas hangs its lights. Decoration only.
import { useEffect, useRef } from "react";
import { styleHtml } from "../../lib/styleHtml.js";

const BULB_COUNT = 18;
const WIRE_PITCH = 1200 / BULB_COUNT;
const WIRE_PATH = (() => {
  let d = "M0 4";
  for (let i = 0; i < BULB_COUNT; i += 1) {
    d += " Q" + ((i + 0.5) * WIRE_PITCH).toFixed(1) + " 24 " + ((i + 1) * WIRE_PITCH).toFixed(1) + " 4";
  }
  return d;
})();

const CSS = `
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
`;

export default function HalloweenLights() {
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
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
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
