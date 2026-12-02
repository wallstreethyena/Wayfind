"use client";

import { useEffect, useRef } from "react";

// Real fireworks behind the New Year's page (owner 2026-12-02: "i need the
// background to be black and have fireworks in the background like the
// christmas page has presents and christmas tree ... champagne fireworks").
// One canvas, fixed behind the content: a rocket climbs with a short trail and
// opens into gold, champagne, white and soft violet sparks that fall and fade.
// Shells open toward the sides and the top so the text in the middle stays
// clean. It draws nothing for visitors who ask for reduced motion (the page's
// still bursts show instead), stops while the tab is hidden, caps the pixel
// ratio and the spark count, and launches fewer shells on a phone.
const PALETTE = [
  [255, 214, 128], // gold
  [255, 236, 196], // champagne
  [255, 248, 236], // white gold
  [214, 196, 255], // soft violet
  [255, 186, 120], // amber
  [255, 170, 186], // rose
];
const MAX_SPARKS = 900;

function rand(a, b) { return a + Math.random() * (b - a); }

export default function NewYearsFireworks({ className = "nye-fireworks" }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || typeof window === "undefined") return undefined;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let w = 0, h = 0, raf = 0, last = 0, nextLaunch = 0, running = false;
    const rockets = [];
    const sparks = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const phone = () => w < 640;

    // Shells open in the side bands or high in the sky, rarely mid page.
    const launch = () => {
      const r = Math.random();
      const x = r < 0.42 ? w * rand(0.04, 0.26) : r < 0.84 ? w * rand(0.74, 0.96) : w * rand(0.34, 0.66);
      const apex = h * (r >= 0.84 ? rand(0.06, 0.16) : rand(0.1, 0.38));
      const g = 520;
      const vy = -Math.sqrt(2 * g * Math.max(80, h + 10 - apex));
      rockets.push({ x, y: h + 10, px: x, py: h + 10, vx: rand(-18, 18), vy, g, color: PALETTE[(Math.random() * PALETTE.length) | 0] });
    };

    const burst = (x, y, color) => {
      const willow = Math.random() < 0.3; // a long falling gold shell, like champagne pouring
      const scale = Math.min(1.25, Math.max(0.65, Math.min(w, h) / 820));
      const n = Math.round((phone() ? 46 : 74) * (willow ? 0.85 : 1));
      const base = willow ? [255, 214, 140] : color;
      const accent = PALETTE[(Math.random() * PALETTE.length) | 0];
      for (let i = 0; i < n && sparks.length < MAX_SPARKS; i += 1) {
        const a = (i / n) * Math.PI * 2 + rand(-0.06, 0.06);
        const sp = (willow ? rand(70, 150) : rand(110, 250)) * scale;
        const c = Math.random() < 0.22 ? accent : base;
        sparks.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          age: 0, life: willow ? rand(2.2, 3.1) : rand(1.2, 2),
          g: willow ? 70 : 95, drag: willow ? 0.55 : 0.32,
          c, glitter: Math.random() < (willow ? 0.5 : 0.18), w: willow ? 1.3 : 1.7,
        });
      }
      sparks.push({ x, y, px: x, py: y, vx: 0, vy: 0, age: 0, life: 0.22, g: 0, drag: 1, c: [255, 250, 235], flash: 26 * scale, w: 0 });
    };

    const frame = (t) => {
      if (!running) return;
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
      last = t;

      // Fade what is already drawn toward transparent, leaving short trails.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      if (t >= nextLaunch) {
        launch();
        if (!phone() && Math.random() < 0.25) launch();
        nextLaunch = t + (phone() ? rand(2000, 3400) : rand(1300, 2500));
      }

      for (let i = rockets.length - 1; i >= 0; i -= 1) {
        const r = rockets[i];
        r.px = r.x; r.py = r.y;
        r.vy += r.g * dt;
        r.x += r.vx * dt; r.y += r.vy * dt;
        ctx.strokeStyle = "rgba(255,226,170,0.75)";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(r.px, r.py); ctx.lineTo(r.x, r.y); ctx.stroke();
        if (r.vy >= -20) { burst(r.x, r.y, r.color); rockets.splice(i, 1); }
      }

      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.age += dt;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        const k = 1 - s.age / s.life;
        if (s.flash) {
          const grd = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.flash);
          grd.addColorStop(0, "rgba(255,250,235," + (0.55 * k).toFixed(3) + ")");
          grd.addColorStop(1, "rgba(255,250,235,0)");
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.flash, 0, Math.PI * 2); ctx.fill();
          continue;
        }
        s.px = s.x; s.py = s.y;
        const damp = Math.pow(s.drag, dt);
        s.vx *= damp; s.vy = s.vy * damp + s.g * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        let alpha = Math.pow(k, 1.4) * 0.9;
        if (s.glitter && Math.random() < 0.35) alpha *= 0.25;
        ctx.strokeStyle = "rgba(" + s.c[0] + "," + s.c[1] + "," + s.c[2] + "," + alpha.toFixed(3) + ")";
        ctx.lineWidth = s.w;
        ctx.beginPath(); ctx.moveTo(s.px, s.py); ctx.lineTo(s.x, s.y); ctx.stroke();
      }

      raf = window.requestAnimationFrame(frame);
    };

    const start = () => {
      if (running) return;
      running = true; last = 0;
      nextLaunch = performance.now() + 250;
      raf = window.requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => { if (document.hidden) stop(); else start(); };

    resize();
    start();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
