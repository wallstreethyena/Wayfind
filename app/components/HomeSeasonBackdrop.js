"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import NewYearsFireworks from "./NewYearsFireworks.js";
import { HOME_FIREWORKS_REPLAY_S, HOME_HEART_COUNT, homeSeasonCss } from "../../lib/homeSeasonArt.js";
import { styleHtml } from "../../lib/styleHtml.js";

// The home page's seasonal sky (owner 2026-12-29): New Year's fireworks through
// Jan 1, then the Valentine's look through Feb 14. Mounted only by
// app/components/HomeSeasonBackdropLoader.js, after the page has loaded and
// only in season, so none of this is in the homepage's first load JS.
//
// One fixed layer behind the page, put straight on <body> so no wrapper on the
// page can clip it or paint over it. aria-hidden, pointer-events none, no text.
// Reduced motion: the sky and the wallpaper only. Nothing moves until the
// browser has said motion is fine, so a reduced-motion visitor never sees a
// first frame of fireworks.
export default function HomeSeasonBackdrop({ season }) {
  const [motionOk, setMotionOk] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotionOk(!mq.matches);
    sync();
    if (mq.addEventListener) mq.addEventListener("change", sync);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", sync); };
  }, []);

  const css = homeSeasonCss(season);
  if (!css || typeof document === "undefined") return null;
  return createPortal(
    <>
      <style dangerouslySetInnerHTML={styleHtml(css)} />
      <div className="wf-hs-bg" data-season={season} aria-hidden="true">
        <div className="wf-hs-tile" />
        {season === "nye" ? <div className="wf-hs-sparkles" /> : null}
        {season === "nye" && motionOk ? <NewYearsFireworks className="wf-hs-fireworks" replayAfter={HOME_FIREWORKS_REPLAY_S} /> : null}
        {season === "valentines" && motionOk ? (
          <div className="wf-hs-hearts">
            {Array.from({ length: HOME_HEART_COUNT }, (_, i) => <span key={i} className="wf-hs-heart" />)}
          </div>
        ) : null}
      </div>
    </>,
    document.body,
  );
}
