"use client";
// app/how-it-works/HowItWorksStage.js: the sticky 3D stage behind the
// /how-it-works chapters.
//
// LOADING ORDER IS THE PERFORMANCE PLAN. The page paints with server HTML and
// an inline SVG poster (the largest paint is the hero heading, never the
// canvas). Only after the browser is idle do we fetch three.js + the scene
// module and the place data, in parallel. Any failure (no WebGL, data down,
// context lost, Save-Data on, a very weak phone) leaves the poster in place and
// the words fully readable, which is a finished page, not a broken one.
//
// THE SHOW. Steps 1..6 are the "Only in Florida" beats (hiwShow.js). The step
// nearest the middle of the screen gets data-active="1", which fades its words
// in (CSS). Each beat owns a short film that lifts out of its marker on the
// model like a standing card, fills the screen, plays once, rests on its last
// frame, and settles back as the reader moves on. Films load only when their
// beat is near. On phones one film hands straight to the next.
//
// STILL MODE. The Pause motion button and the reader's reduced motion setting
// are the same switch: no camera moves, no drift, no rain, and films stay on
// their still frame until the reader presses Play motion.
//
// SCROLL. Progress is read from where each chapter sits in the viewport, so it
// works whether the window or #wf-scroll is the scroller (the phone feedback
// bar can make #wf-scroll scroll, app/layout.js). Scroll events are caught in
// the capture phase for the same reason.
import { useEffect, useRef, useState } from "react";
import { FILM_DWELL_MS } from "./hiwMotion.js";
import styles from "./howItWorks.module.css";

const DATA_URL = "/api/how-it-works/places";
const SHOW_END = 6.5; // past this the sun has set and the data chapters begin

function canUse3d() {
  try {
    const nav = navigator;
    if (nav.connection && nav.connection.saveData) return false;
    if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 2) return false;
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function lowPowerDevice() {
  const nav = navigator;
  const cores = nav.hardwareConcurrency || 4;
  const mem = typeof nav.deviceMemory === "number" ? nav.deviceMemory : 4;
  return cores <= 4 && mem <= 4;
}

function whenIdle(fn) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(fn, { timeout: 1800 });
    return () => window.cancelIdleCallback && window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 700);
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

// Which side of its marker a film card stands on: over open water, so it never
// hides the state while it is small.
const CARD_SIDE = { rocket: 1, manatee: -1, mermaid: -1, gator: -1, flamingos: 1, keywest: -1 };

// Critically damped: about a second from card to full screen, no bounce.
function stepEase(s, dt) {
  const steps = Math.max(1, Math.ceil(dt / 0.012));
  const h = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    s.v += ((s.target - s.x) * 30 - s.v * 11) * h;
    s.x += s.v * h;
  }
}

export default function HowItWorksStage({ poster, films = [], children }) {
  const rootRef = useRef(null);
  const stickyRef = useRef(null);
  const canvasRef = useRef(null);
  const labelsRef = useRef(null);
  const stepsRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [placeCount, setPlaceCount] = useState(0);
  const filmsRef = useRef(null);
  const pinsRef = useRef(null);
  const progressRef = useRef(0);
  const veilRef = useRef(null);
  const sceneRef = useRef(null);
  const stillRef = useRef(false);
  const [still, setStill] = useState(false);

  const applyStill = (v) => {
    stillRef.current = v;
    setStill(v);
    if (sceneRef.current) sceneRef.current.setStill(v);
  };

  // Follow the reader's reduced motion setting, now and if it changes. First,
  // so the films and the scene below start with the right answer.
  useEffect(() => {
    const q = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!q) return undefined;
    const onChange = () => applyStill(q.matches);
    onChange();
    if (!q.addEventListener) return undefined;
    q.addEventListener("change", onChange);
    return () => q.removeEventListener("change", onChange);
  }, []);

  // Words and phase follow the scroll even where the 3D never loads.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    root.dataset.js = "1";
    let raf = 0;
    let active = -1;
    const sync = () => {
      raf = 0;
      const steps = Array.from(stepsRef.current ? stepsRef.current.querySelectorAll("[data-hiw-step]") : []);
      const p = readProgress(steps);
      progressRef.current = p;
      const i = Math.round(p);
      if (i !== active) {
        active = i;
        steps.forEach((el, k) => {
          if (k === i) el.dataset.active = "1";
          else delete el.dataset.active;
        });
      }
      const phase = p < SHOW_END ? "show" : "map";
      if (root.dataset.phase !== phase) root.dataset.phase = phase;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };
    sync();
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // The films: one rAF loop that lifts, plays and settles them.
  useEffect(() => {
    const host = filmsRef.current;
    if (!host || !films.length) return undefined;
    // Data Saver on: the films stay posters (still frames), nothing streams.
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const nodes = Array.from(host.querySelectorAll("[data-film]"));
    const state = nodes.map(() => ({ x: 0, v: 0, target: 0, since: 0, shownAt: 0, loaded: false, streaming: false }));
    let raf = 0, last = 0, onScreen = true;
    const pick = (el) => {
      const v = el.querySelector("video");
      if (!v || v.dataset.src) return v;
      const portrait = window.innerWidth / window.innerHeight < 0.85;
      v.dataset.src = (portrait && v.dataset.portrait) || v.dataset.landscape;
      return v;
    };
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (!onScreen) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const p = progressRef.current;
      const beat = Math.round(p);
      const W = host.clientWidth, H = host.clientHeight;
      const quiet = stillRef.current;
      // Upright phones: no gap between films, so the map is not glimpsed
      // between them. Wide screens: a gap, where the camera glides.
      const reach = W / H < 0.85 ? 0.5 : 0.38;
      let open = 0;
      nodes.forEach((el, i) => {
        const st = state[i];
        const myBeat = i + 1;
        const here = beat === myBeat && Math.abs(p - myBeat) <= reach;
        if (!here) st.since = 0;
        else if (!st.since) st.since = now;
        // A film the reader is only flicking past never opens.
        st.target = here && (quiet || now - st.since >= FILM_DWELL_MS) ? 1 : 0;
        if (quiet) {
          st.x = st.target;
          st.v = 0;
        } else stepEase(st, dt);
        const video = pick(el);
        // One step away: fetch the still frame, and the film unless the
        // reader asked for stillness or is saving data.
        if (video && Math.abs(p - myBeat) < 1.25) {
          if (!st.loaded) {
            st.loaded = true;
            if (video.dataset.poster) video.poster = video.dataset.poster;
          }
          if (!st.streaming && !quiet && !saveData) {
            st.streaming = true;
            video.src = video.dataset.src;
            video.load();
          }
        }
        const k = Math.max(0, Math.min(1, st.x));
        if (k < 0.004) {
          if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
          if (video && !video.paused && now - st.shownAt > 400) video.pause();
          // Ready to play from the top next time.
          if (video && st.streaming && video.currentTime > 0 && now - st.shownAt > 400) video.currentTime = 0;
          return;
        }
        st.shownAt = now;
        open = Math.max(open, k);
        el.style.visibility = "visible";
        if (video && st.streaming) {
          if (quiet) {
            if (!video.paused) video.pause();
          } else if (video.paused && !video.ended && st.target === 1) {
            const pr = video.play();
            if (pr && pr.catch) pr.catch(() => {});
          }
        }
        const pin = pinsRef.current && pinsRef.current[i];
        const side = W / H < 0.85 ? 0 : (CARD_SIDE[el.dataset.film] || 0) * W * 0.09;
        // Kept far enough in that the growing card, and its label, never
        // cross the edge of the screen.
        // On phones the card starts wide enough to hold its label.
        const phone = W / H < 0.85;
        const from = phone ? 0.56 : 0.16;
        const edge = phone ? 0.34 : 0.14;
        const inside = (v, size) => Math.max(size * edge, Math.min(size * (1 - edge), v));
        const ox = pin && pin.front ? inside(pin.x + side, W) : W * 0.5;
        const oy = pin && pin.front ? inside(pin.y, H) : H * 0.5;
        const cx = el.offsetLeft + el.offsetWidth / 2;
        const cy = el.offsetTop + el.offsetHeight / 2;
        const away = 1 - k;
        const s = from + (1 - from) * k;
        el.style.transform = `translate3d(${((ox - cx) * away).toFixed(1)}px, ${((oy - cy) * away).toFixed(1)}px, 0) perspective(1200px) rotateX(${(7 * away).toFixed(2)}deg) rotateY(${(-16 * away).toFixed(2)}deg) scale(${s.toFixed(4)})`;
        // The AI label keeps its full reading size however small the card is.
        el.style.setProperty("--label-scale", (1 / s).toFixed(4));
        el.style.borderRadius = `${((18 * away) / s).toFixed(1)}px`;
        el.style.opacity = Math.min(1, k * 5).toFixed(3);
        el.style.zIndex = st.target === 1 ? "2" : "1";
      });
      // While a film is open the scene behind it dims, so a phone's film fades
      // into dark rather than into the map or the poster.
      const dim = (open * 0.88).toFixed(3);
      if (host.dataset.dim !== dim) {
        host.dataset.dim = dim;
        host.style.backgroundColor = `rgba(6, 10, 18, ${dim})`;
      }
      // Fully covered on wide screens: the map underneath can rest.
      if (sceneRef.current) sceneRef.current.setCovered(open > 0.995 && W / H >= 0.85);
    };
    raf = requestAnimationFrame(tick);
    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      if (!onScreen) nodes.forEach((el) => { const v = el.querySelector("video"); if (v) v.pause(); });
    });
    io.observe(rootRef.current);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [films.length]);

  useEffect(() => {
    let cancelled = false;
    let scene = null;
    let cleanups = [];
    const labelNodes = new Map();

    const steps = () => Array.from(stepsRef.current ? stepsRef.current.querySelectorAll("[data-hiw-step]") : []);
    const onScroll = () => {
      if (scene) scene.setProgress(readProgress(steps()));
    };

    // Day-plan labels can land on top of each other when the stops are close:
    // nudge the later ones up until they clear (a few labels, so greedy is fine).
    function separate(labels) {
      const boxes = [];
      const size = { stop: [120, 50], vote: [250, 34], icon: [128, 28] };
      for (const l of labels.filter((x) => size[x.kind] && !x.side && x.a > 0.05).sort((a, b) => b.y - a.y)) {
        const [w, h] = size[l.kind];
        // Place-name tags stay fully on screen on narrow phones.
        const hostW = labelsRef.current ? labelsRef.current.clientWidth : 0;
        if (l.kind === "icon" && hostW > w + 16) l.x = Math.min(hostW - w / 2 - 8, Math.max(w / 2 + 8, l.x));
        let guard = 0;
        while (guard++ < 8) {
          const hit = boxes.find((b) => Math.abs(b.x - l.x) < (b.w + w) / 2 && Math.abs(b.y - l.y) < (b.h + h) / 2 + 4);
          if (!hit) break;
          l.y = hit.y - (hit.h + h) / 2 - 6;
        }
        boxes.push({ x: l.x, y: l.y, w, h });
      }
      return labels;
    }

    function drawLabels(raw) {
      const host = labelsRef.current;
      if (!host) return;
      const labels = separate(raw);
      // Names on the same side of close markers: keep a clear gap between them.
      for (const s of [-1, 1]) {
        const col = labels.filter((l) => l.kind === "icon" && l.side === s).sort((a, b) => a.y - b.y);
        for (let i = 1; i < col.length; i += 1) {
          const short = 34 - (col[i].y - col[i - 1].y);
          if (short > 0 && Math.abs(col[i].x - col[i - 1].x) < 130) {
            col[i - 1].y -= short / 2;
            col[i].y += short / 2;
          }
        }
      }
      const seen = new Set();
      const hostW = host.clientWidth;
      for (const l of labels) {
        seen.add(l.id);
        // City names stay whole at the edge of a narrow screen.
        if (l.kind === "city") {
          const half = l.text.length * 3.8 + 6;
          l.x = Math.max(half, Math.min(hostW - half, l.x));
        }
        let node = labelNodes.get(l.id);
        if (!node) {
          node = document.createElement("div");
          node.className = `${styles.label} ${styles["label_" + l.kind] || ""}`;
          if (l.kind === "stop") {
            const b = document.createElement("b");
            const s = document.createElement("span");
            node.append(b, s);
          }
          host.appendChild(node);
          labelNodes.set(l.id, node);
        }
        if (l.kind === "stop") {
          if (node.firstChild.textContent !== l.text) node.firstChild.textContent = l.text;
          if (node.lastChild.textContent !== l.sub) node.lastChild.textContent = l.sub;
        } else if (node.textContent !== l.text) {
          node.textContent = l.text;
        }
        // Names with a side stand next to their marker, never on top of it.
        node.style.transform = l.side
          ? `translate3d(${(l.x + l.side * 16).toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(${l.side < 0 ? "-100%" : "0"}, -50%)`
          : `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        node.style.opacity = String(Math.max(0, Math.min(1, l.a)).toFixed(3));
      }
      for (const [id, node] of labelNodes) {
        if (!seen.has(id)) node.style.opacity = "0";
      }
    }

    const cancelIdle = whenIdle(async () => {
      if (cancelled || !canUse3d()) return;
      try {
        const [mod, payload, map] = await Promise.all([
          import("./hiwScene.js"),
          fetch(DATA_URL).then((r) => (r.ok ? r.json() : null)),
          import("../../lib/howItWorksMap.js"),
        ]);
        if (cancelled || !payload) return;
        const data = map.decodeHiwPayload(payload);
        if (!data || !data.cells.length || !canvasRef.current || !stickyRef.current) return;
        let shownReady = false;
        scene = mod.createHiwScene({
          canvas: canvasRef.current,
          data,
          still: stillRef.current,
          lowPower: lowPowerDevice(),
          onFrame: ({ labels, pins, frames, veil }) => {
            pinsRef.current = pins;
            if (veilRef.current) veilRef.current.style.opacity = veil.toFixed(3);
            drawLabels(labels);
            if (!shownReady && frames >= 2) {
              shownReady = true;
              setReady(true);
            }
          },
        });
        sceneRef.current = scene;
        setPlaceCount(data.total);

        const sticky = stickyRef.current;
        const ro = new ResizeObserver(() => {
          const r = sticky.getBoundingClientRect();
          scene && scene.resize(r.width, r.height);
        });
        ro.observe(sticky);
        const r0 = sticky.getBoundingClientRect();
        scene.resize(r0.width, r0.height);
        scene.setProgress(readProgress(steps()));

        // Run the loop only while the stage is on screen and the tab is visible.
        let onScreen = true;
        const sync = () => {
          if (!scene) return;
          if (onScreen && document.visibilityState === "visible") scene.start();
          else scene.stop();
        };
        const io = new IntersectionObserver((entries) => {
          onScreen = entries.some((e) => e.isIntersecting);
          sync();
        });
        io.observe(rootRef.current);
        document.addEventListener("visibilitychange", sync);

        document.addEventListener("scroll", onScroll, { capture: true, passive: true });
        window.addEventListener("resize", onScroll, { passive: true });

        const onLost = (e) => {
          e.preventDefault();
          setReady(false);
          if (scene) scene.stop();
        };
        canvasRef.current.addEventListener("webglcontextlost", onLost);

        sync();
        cleanups.push(() => {
          ro.disconnect();
          io.disconnect();
          document.removeEventListener("visibilitychange", sync);
          document.removeEventListener("scroll", onScroll, { capture: true });
          window.removeEventListener("resize", onScroll);
          canvasRef.current && canvasRef.current.removeEventListener("webglcontextlost", onLost);
        });
      } catch {
        // The poster and the words stay; nothing else to do.
      }
    });

    return () => {
      cancelled = true;
      cancelIdle();
      cleanups.forEach((fn) => fn());
      cleanups = [];
      if (scene) scene.dispose();
      scene = null;
      sceneRef.current = null;
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.stage} data-ready={ready ? "1" : "0"} data-phase="show" data-still={still ? "1" : "0"}>
      <div className={styles.controls}>
        <a className={styles.skipFilms} href="#hiw-01">Skip to how it works</a>
        <button type="button" className={styles.motionButton} onClick={() => applyStill(!still)}>{still ? "Play motion" : "Pause motion"}</button>
      </div>
      <div ref={stickyRef} className={styles.sticky} aria-hidden="true">
        <div className={styles.sky} />
        <div className={styles.poster}>{poster}</div>
        <canvas ref={canvasRef} className={styles.canvas} />
        <div ref={labelsRef} className={styles.labels} />
        <div ref={veilRef} className={styles.veil} />
        {films.length ? (
          <div ref={filmsRef} className={styles.films}>
            {films.map((f) => (
              <div key={f.key} className={styles.film} data-film={f.key}>
                <video muted playsInline preload="none" data-landscape={f.src} data-portrait={f.srcPortrait || ""} data-poster={f.poster || ""} />
                <span className={styles.filmCredit}>{f.credit}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div className={styles.vignette} />
        {placeCount > 0 ? (
          <p className={styles.liveCount}><span className={styles.liveDot} />{placeCount.toLocaleString("en-US")} live places, grouped by area</p>
        ) : null}
      </div>
      <div ref={stepsRef} className={styles.steps}>{children}</div>
    </div>
  );
}
