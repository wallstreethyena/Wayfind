"use client";
// app/how-it-works/CinematicStage.js: the pinned picture behind the words on
// /how-it-works (cinematic redesign, owner note 2026-12-26: "the graphic looks
// horrible and needs to look cinematic").
//
// THE PICTURE. Scene 0 is a still cold open (the rocket film's first frame,
// held dark). Scenes 1..6 are the six Runway films, full frame, letterboxed
// on wide screens, crossfading into each other with a slow push in. Scenes
// 7..12 are Florida at night (hiwNight.js), drawn from real Wayfind places.
//
// WORDS BELONG TO THE SCENE, NOT TO THE SCROLL (owner report 2026-12-26: on a
// fast reverse scroll the gator headline showed over the outgoing rooster).
// The scene follows the scroll, but a scene's words only appear once that
// scene's picture has fully faded in AND the scroll has rested for a moment.
// Changing scene hides the old words at once, and scenes skipped on a fast
// scroll are never shown at all.
//
// LOADING ORDER IS THE PERFORMANCE PLAN. Server HTML paints first and is the
// whole story on its own (no JS, reduced motion, a crawler, a screen reader).
// Films stream only near their scene, never with Data Saver, and play only
// while on screen. The night map, its data and the canvas code load when the
// browser is idle. Any failure leaves a still outline and readable words.
//
// SCROLL. Progress is read from where each step sits in the viewport, so it
// works whether the window or #wf-scroll scrolls (app/layout.js); scroll
// events are caught in the capture phase for the same reason.
import { useEffect, useRef, useState } from "react";
import styles from "./cinematic.module.css";

const DATA_URL = "/api/how-it-works/places";
const FIRST_NIGHT = 7; // scenes 7..12 are the six chapters
const FADE_MS = 700; // matches --hiw-fade in cinematic.module.css
const SETTLE_MS = 180; // the scroll must rest this long before words show

function whenIdle(fn) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(fn, { timeout: 2200 });
    return () => window.cancelIdleCallback && window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 900);
  return () => clearTimeout(id);
}

function readProgress(steps) {
  const mid = window.innerHeight / 2;
  const centers = steps.map((el) => {
    const r = el.getBoundingClientRect();
    return r.top + r.height / 2;
  });
  if (!centers.length) return 0;
  if (mid <= centers[0]) return 0;
  for (let i = 0; i < centers.length - 1; i += 1) {
    if (mid <= centers[i + 1]) return i + (mid - centers[i]) / Math.max(1, centers[i + 1] - centers[i]);
  }
  return centers.length - 1;
}

export default function CinematicStage({ films = [], nightPoster = null, credit = "", children }) {
  const rootRef = useRef(null);
  const stickyRef = useRef(null);
  const stepsRef = useRef(null);
  const filmsRef = useRef(null);
  const canvasRef = useRef(null);
  const nightRef = useRef(null);
  const sceneRef = useRef(0);
  const [nightReady, setNightReady] = useState(false);
  const [placeCount, setPlaceCount] = useState(0);

  // Scenes, films and words: one place decides all three, so they never disagree.
  useEffect(() => {
    const root = rootRef.current;
    const stepsHost = stepsRef.current;
    const filmsHost = filmsRef.current;
    if (!root || !stepsHost) return undefined;
    const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const steps = Array.from(stepsHost.querySelectorAll("[data-hiw-step]"));
    const filmNodes = filmsHost ? Array.from(filmsHost.querySelectorAll("[data-film]")) : [];
    const fade = reduced ? 0 : FADE_MS;
    let scene = -1;
    let sceneAt = 0;
    let lastScroll = 0;
    let settleTimer = 0;
    let raf = 0;
    let onScreen = true;
    const pauseTimers = new Map();

    const videoOf = (i) => (filmNodes[i] ? filmNodes[i].querySelector("video") : null);
    // A film's still (poster) and its stream are fetched separately: the cold
    // open needs only the still, and Data Saver never streams at all.
    const primeStill = (i) => {
      const v = videoOf(i);
      if (v && !v.poster && v.dataset.poster) v.poster = v.dataset.poster;
      return v;
    };
    const prime = (i) => {
      const v = primeStill(i);
      // Reduced motion shows the still frames only, so nothing streams.
      if (!v || v.dataset.primed || saveData || reduced) return v;
      v.dataset.primed = "1";
      const portrait = window.innerWidth / window.innerHeight < 0.85;
      v.src = (portrait && v.dataset.portrait) || v.dataset.landscape;
      v.load();
      return v;
    };

    const showWords = (i) => {
      steps.forEach((el, k) => {
        if (k === i) el.dataset.shown = "1";
        else delete el.dataset.shown;
      });
    };

    const trySettle = () => {
      settleTimer = 0;
      const now = performance.now();
      const wait = Math.max(sceneAt + fade - now, lastScroll + SETTLE_MS - now);
      if (wait > 4) {
        settleTimer = setTimeout(trySettle, wait);
        return;
      }
      showWords(scene);
    };

    const setScene = (next) => {
      if (next === scene) return;
      const prev = scene;
      scene = next;
      sceneRef.current = next;
      sceneAt = performance.now();
      showWords(-1); // old words leave at once, before the picture moves
      root.dataset.scene = String(next);
      root.dataset.act = next >= FIRST_NIGHT ? "night" : "film";
      // Film i belongs to scene i + 1; the cold open shows film 0's still.
      const filmIndex = next === 0 ? 0 : next <= filmNodes.length ? next - 1 : -1;
      filmNodes.forEach((el, i) => {
        const on = i === filmIndex;
        if (on) el.dataset.on = "1";
        else delete el.dataset.on;
        const v = videoOf(i);
        if (!v) return;
        if (on) {
          if (next === 0) primeStill(i);
          else prime(i);
          clearTimeout(pauseTimers.get(i));
          const wantsPlay = next > 0 && !reduced && onScreen;
          if (wantsPlay && v.paused) {
            const p = v.play();
            if (p && p.catch) p.catch(() => {});
          }
          if (!wantsPlay && !v.paused) v.pause();
        } else if (v && !v.paused) {
          // keep playing through the crossfade, then rest
          clearTimeout(pauseTimers.get(i));
          pauseTimers.set(i, setTimeout(() => v.pause(), fade + 60));
        }
      });
      // Have the next film's still and stream ready before it is needed.
      if (filmIndex >= 0 && next > 0) {
        const dir = prev >= 0 && next < prev ? -1 : 1;
        prime(filmIndex + dir);
      }
      if (next === filmNodes.length) prime(filmNodes.length - 1);
      if (nightRef.current && next >= FIRST_NIGHT) nightRef.current.setChapter(next - FIRST_NIGHT);
      clearTimeout(settleTimer);
      // The first scene on load shows its words at once (they are already on
      // screen from the server HTML); every later change waits for the fade.
      if (prev === -1) showWords(next);
      else settleTimer = setTimeout(trySettle, Math.max(fade, SETTLE_MS));
    };

    const sync = () => {
      raf = 0;
      const p = readProgress(steps);
      setScene(Math.max(0, Math.min(steps.length - 1, Math.round(p))));
    };
    const onScroll = () => {
      lastScroll = performance.now();
      if (!raf) raf = requestAnimationFrame(sync);
    };

    // The cold open's still loads right away (it is the first picture seen);
    // the first film streams once the browser is idle.
    primeStill(0);
    const cancelFirst = whenIdle(() => prime(0));
    sync(); // marks the visible step shown before the gate below turns on
    root.dataset.js = "1";

    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      filmNodes.forEach((el, i) => {
        const v = videoOf(i);
        if (!v) return;
        if (!onScreen) v.pause();
        else if (el.dataset.on && scene > 0 && !reduced && v.paused) {
          const p = v.play();
          if (p && p.catch) p.catch(() => {});
        }
      });
      if (nightRef.current) (onScreen ? nightRef.current.start() : nightRef.current.stop());
    });
    io.observe(root);

    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    // A keyboard reader tabbing to a link in a hidden step brings it to the
    // middle; CSS also shows any step holding focus (:focus-within).
    const onFocus = () => onScroll();
    stepsHost.addEventListener("focusin", onFocus);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      cancelFirst();
      clearTimeout(settleTimer);
      pauseTimers.forEach((t) => clearTimeout(t));
      io.disconnect();
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      stepsHost.removeEventListener("focusin", onFocus);
      filmNodes.forEach((_, i) => { const v = videoOf(i); if (v) v.pause(); });
    };
  }, [films.length]);

  // The night map: loads when the browser is idle; any failure keeps the still outline.
  useEffect(() => {
    let cancelled = false;
    let night = null;
    let cleanups = [];
    const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const cancelIdle = whenIdle(async () => {
      try {
        const nav = navigator;
        if (nav.connection && nav.connection.saveData) return;
        const [mod, payload, map] = await Promise.all([
          import("./hiwNight.js"),
          fetch(DATA_URL).then((r) => (r.ok ? r.json() : null)),
          import("../../lib/howItWorksMap.js"),
        ]);
        if (cancelled || !payload || !canvasRef.current || !canvasRef.current.parentElement) return;
        const data = map.decodeHiwPayload(payload);
        if (!data || !data.cells.length) return;
        night = mod.createNight({
          canvas: canvasRef.current,
          data,
          reducedMotion: reduced,
          fontFamily: getComputedStyle(canvasRef.current).fontFamily || "system-ui, sans-serif",
        });
        if (!night) return;
        nightRef.current = night;
        // The canvas box sits between the letterbox bars, so measure it, not the stage.
        const box = canvasRef.current.parentElement;
        const ro = new ResizeObserver(() => {
          const r = box.getBoundingClientRect();
          night && night.resize(r.width, r.height);
        });
        ro.observe(box);
        const r0 = box.getBoundingClientRect();
        night.resize(r0.width, r0.height);
        if (sceneRef.current >= FIRST_NIGHT) night.setChapter(sceneRef.current - FIRST_NIGHT);
        night.start();
        setPlaceCount(data.total);
        setNightReady(true);
        const onVis = () => (document.visibilityState === "visible" ? night && night.start() : night && night.stop());
        document.addEventListener("visibilitychange", onVis);
        cleanups.push(() => {
          ro.disconnect();
          document.removeEventListener("visibilitychange", onVis);
        });
      } catch {
        // The still outline and the words stay; nothing else to do.
      }
    });
    return () => {
      cancelled = true;
      cancelIdle();
      cleanups.forEach((fn) => fn());
      cleanups = [];
      if (night) night.dispose();
      nightRef.current = null;
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.stage} data-scene="0" data-act="film" data-night={nightReady ? "1" : "0"}>
      <div ref={stickyRef} className={styles.sticky} aria-hidden="true">
        <div className={styles.night}>
          <div className={styles.nightPoster}>{nightPoster}</div>
          <canvas ref={canvasRef} className={styles.nightCanvas} />
        </div>
        {films.length ? (
          <div ref={filmsRef} className={styles.films}>
            {films.map((f, i) => (
              <div key={f.key} className={styles.film} data-film={i} style={{ "--fx": f.focus ? f.focus[0] : "50%", "--fy": f.focus ? f.focus[1] : "50%" }}>
                <video muted playsInline loop preload="none" data-landscape={f.src} data-portrait={f.srcPortrait || ""} data-poster={f.poster || ""} />
              </div>
            ))}
          </div>
        ) : null}
        <div className={styles.grade} />
        <div className={styles.grain} />
        <div className={styles.barTop} />
        <div className={styles.barBottom} />
        {credit ? <span className={styles.credit}>{credit}</span> : null}
        <div className={styles.rail}>
          {[0, 1, 2, 3, 4, 5].map((k) => <i key={k} data-k={k} />)}
        </div>
        {placeCount > 0 ? (
          <p className={styles.liveCount}><span className={styles.liveDot} />{placeCount.toLocaleString("en-US")} live Florida places on this map</p>
        ) : null}
      </div>
      <div ref={stepsRef} className={styles.steps}>{children}</div>
    </div>
  );
}
