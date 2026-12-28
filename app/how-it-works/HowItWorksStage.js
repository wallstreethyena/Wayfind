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
// nearest the middle of the screen gets data-active="1", which slams its words
// in (CSS); the stage carries data-phase="show" until night falls. Each beat
// owns a short film that bursts out of its pin on the 3D map (or out of the
// middle of the screen when there is no 3D) and fills the screen, then sinks
// back as the reader scrolls on. Films load only when their beat is near and
// play only while open; with reduced motion they open without the flight.
//
// SCROLL. Progress is read from where each chapter sits in the viewport, so it
// works whether the window or #wf-scroll is the scroller (the phone feedback
// bar can make #wf-scroll scroll, app/layout.js). Scroll events are caught in
// the capture phase for the same reason.
import { useEffect, useRef, useState } from "react";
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

// A spring with a little overshoot, so a film lands with weight.
function stepSpring(s, dt) {
  const steps = Math.max(1, Math.ceil(dt / 0.012));
  const h = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    s.v += ((s.target - s.x) * 140 - s.v * 15) * h;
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

  // The films: one rAF loop that opens, flies and plays them.
  useEffect(() => {
    const host = filmsRef.current;
    if (!host || !films.length) return undefined;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Data Saver on: the films stay posters (still frames), nothing streams.
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const nodes = Array.from(host.querySelectorAll("[data-film]"));
    const state = nodes.map(() => ({ x: 0, v: 0, target: 0, closedAt: 0, loaded: false }));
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
      let open = 0;
      nodes.forEach((el, i) => {
        const st = state[i];
        const myBeat = i + 1;
        st.target = beat === myBeat && Math.abs(p - myBeat) < 0.42 ? 1 : 0;
        if (reduced) {
          st.x = st.target;
          st.v = 0;
        } else stepSpring(st, dt);
        const video = pick(el);
        // Load a film (and its still frame) when its beat is one step away, so it is ready to burst.
        if (video && !st.loaded && Math.abs(p - myBeat) < 1.25) {
          st.loaded = true;
          if (video.dataset.poster) video.poster = video.dataset.poster;
          if (!saveData) {
            video.src = video.dataset.src;
            video.load();
          }
        }
        const k = Math.max(0, st.x);
        if (k < 0.002) {
          if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
          if (video && !video.paused && now - st.closedAt > 400) video.pause();
          return;
        }
        st.closedAt = now;
        open = Math.max(open, Math.min(1, k));
        el.style.visibility = "visible";
        if (video && video.paused && st.target === 1) {
          const pr = video.play();
          if (pr && pr.catch) pr.catch(() => {});
        }
        const pin = pinsRef.current && pinsRef.current[i];
        const ox = pin && pin.front ? pin.x : W * 0.5;
        const oy = pin && pin.front ? pin.y : H * 0.62;
        const s = 0.035 + 0.965 * Math.min(k, 1.012);
        const cx = el.offsetLeft + el.offsetWidth / 2;
        const cy = el.offsetTop + el.offsetHeight / 2;
        const tx = (ox - cx) * (1 - Math.min(1, k));
        const ty = (oy - cy) * (1 - Math.min(1, k));
        const tilt = 62 * (1 - Math.min(1, k));
        const radius = Math.max(0, 28 * (1 - k)) / Math.max(0.05, s);
        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) perspective(900px) rotateX(${tilt.toFixed(2)}deg) scale(${s.toFixed(4)})`;
        el.style.borderRadius = `${radius.toFixed(1)}px`;
        el.style.opacity = String(Math.min(1, k * 4).toFixed(3));
        if (video) video.style.transform = `scale(${(1.12 - 0.12 * Math.min(1, k)).toFixed(4)})`;
      });
      // While a film is open, the scene behind it dims, so a phone's film
      // fades into dark rather than into the map or the poster's horizon.
      const dim = (open * 0.88).toFixed(3);
      if (host.dataset.dim !== dim) {
        host.dataset.dim = dim;
        host.style.backgroundColor = `rgba(6, 3, 12, ${dim})`;
      }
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
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const labelNodes = new Map();

    const steps = () => Array.from(stepsRef.current ? stepsRef.current.querySelectorAll("[data-hiw-step]") : []);
    const onScroll = () => {
      if (scene) scene.setProgress(readProgress(steps()));
    };

    // Day-plan labels can land on top of each other when the stops are close:
    // nudge the later ones up until they clear (a few labels, so greedy is fine).
    function separate(labels) {
      const boxes = [];
      const size = { stop: [112, 46], vote: [220, 32], icon: [118, 26] };
      for (const l of labels.filter((x) => size[x.kind] && x.a > 0.05).sort((a, b) => b.y - a.y)) {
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
      const seen = new Set();
      for (const l of labels) {
        seen.add(l.id);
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
        node.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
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
          reducedMotion: reduced,
          lowPower: lowPowerDevice(),
          onFrame: ({ labels, pins, frames }) => {
            pinsRef.current = pins;
            drawLabels(labels);
            if (!shownReady && frames >= 2) {
              shownReady = true;
              setReady(true);
            }
          },
        });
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

        const fine = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
        const onPointer = (e) => {
          if (!scene) return;
          scene.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        };
        if (fine && !reduced) window.addEventListener("pointermove", onPointer, { passive: true });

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
          window.removeEventListener("pointermove", onPointer);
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
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.stage} data-ready={ready ? "1" : "0"} data-phase="show">
      <div ref={stickyRef} className={styles.sticky} aria-hidden="true">
        <div className={styles.sky} />
        <div className={styles.poster}>{poster}</div>
        <canvas ref={canvasRef} className={styles.canvas} />
        <div ref={labelsRef} className={styles.labels} />
        {films.length ? (
          <div ref={filmsRef} className={styles.films}>
            {films.map((f) => (
              <div key={f.key} className={styles.film} data-film={f.key}>
                <video muted playsInline loop preload="none" data-landscape={f.src} data-portrait={f.srcPortrait || ""} data-poster={f.poster || ""} />
                <span className={styles.filmCredit}>{f.credit}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div className={styles.vignette} />
        {placeCount > 0 ? (
          <p className={styles.liveCount}><span className={styles.liveDot} />{placeCount.toLocaleString("en-US")} live Florida places on this map</p>
        ) : null}
      </div>
      <div ref={stepsRef} className={styles.steps}>{children}</div>
    </div>
  );
}
