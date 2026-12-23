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
// SCROLL. Progress is read from where each chapter sits in the viewport, so it
// works whether the window or #wf-scroll is the scroller (the phone feedback
// bar can make #wf-scroll scroll, app/layout.js). Scroll events are caught in
// the capture phase for the same reason.
import { useEffect, useRef, useState } from "react";
import styles from "./howItWorks.module.css";

const DATA_URL = "/api/how-it-works/places";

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

export default function HowItWorksStage({ poster, children }) {
  const rootRef = useRef(null);
  const stickyRef = useRef(null);
  const canvasRef = useRef(null);
  const labelsRef = useRef(null);
  const stepsRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [placeCount, setPlaceCount] = useState(0);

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
      const size = { stop: [112, 46], vote: [220, 32] };
      for (const l of labels.filter((x) => size[x.kind] && x.a > 0.05).sort((a, b) => b.y - a.y)) {
        const [w, h] = size[l.kind];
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
          onFrame: ({ labels, frames }) => {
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
    <div ref={rootRef} className={styles.stage} data-ready={ready ? "1" : "0"}>
      <div ref={stickyRef} className={styles.sticky} aria-hidden="true">
        <div className={styles.sky} />
        <div className={styles.poster}>{poster}</div>
        <canvas ref={canvasRef} className={styles.canvas} />
        <div ref={labelsRef} className={styles.labels} />
        <div className={styles.vignette} />
        {placeCount > 0 ? (
          <p className={styles.liveCount}><span className={styles.liveDot} />{placeCount.toLocaleString("en-US")} live Florida places on this map</p>
        ) : null}
      </div>
      <div ref={stepsRef} className={styles.steps}>{children}</div>
    </div>
  );
}
