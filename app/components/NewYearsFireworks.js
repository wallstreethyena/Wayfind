"use client";

import { useEffect, useRef } from "react";

const TAU = 2 * Math.PI;
const SHOW_DURATION = 4.9;
const MOBILE_WIDTH = 640;
const CHAMPAGNE = "#ffe0a1";
const WHITE_GOLD = "#fff4d2";
const HONEY = "#f4a950";
const RUBY = "#ff7474";
const PINK = "#ff70b8";
const VIOLET = "#b5a0ff";
const BLUE = "#61a6ff";
const AQUA = "#63e9f4";
const EMERALD = "#53eb9a";

// Alternate the big shells across the sky, with smaller rings in the gaps.
// The busiest part is the finale, and the phone layout favors the edges.
const SHOW = [
  { time: 0.03, climb: 0.56, x: 0.18, mobileX: 0.15, y: 0.32, drift: -0.035, type: "peony", colors: [CHAMPAGNE, WHITE_GOLD, HONEY] },
  { time: 0.20, climb: 0.61, x: 0.88, mobileX: 0.88, y: 0.20, drift: 0.03, size: 0.70, type: "ring", colors: [VIOLET, PINK, BLUE] },
  { time: 0.34, climb: 0.69, x: 0.77, mobileX: 0.82, y: 0.40, drift: 0.04, type: "willow", colors: [AQUA, BLUE, EMERALD] },
  { time: 0.55, climb: 0.57, x: 0.08, mobileX: 0.09, y: 0.16, drift: -0.03, size: 0.62, type: "ring", colors: [RUBY, CHAMPAGNE, PINK] },
  { time: 0.76, climb: 0.65, x: 0.34, y: 0.16, drift: -0.024, size: 0.72, type: "chrysanthemum", colors: [EMERALD, AQUA, CHAMPAGNE] },
  { time: 1.04, climb: 0.60, x: 0.91, mobileX: 0.90, y: 0.30, drift: 0.024, size: 0.92, type: "peony", colors: [PINK, RUBY, VIOLET] },
  { time: 1.27, climb: 0.62, x: 0.19, mobileX: 0.11, y: 0.46, drift: -0.04, size: 0.84, type: "willow", colors: [BLUE, AQUA, VIOLET] },
  { time: 1.47, climb: 0.57, x: 0.73, y: 0.15, drift: 0.03, size: 0.56, type: "ring", colors: [CHAMPAGNE, HONEY, WHITE_GOLD] },
  { time: 1.66, climb: 0.58, x: 0.08, mobileX: 0.08, y: 0.24, drift: -0.036, size: 0.66, type: "ring", colors: [EMERALD, AQUA, BLUE] },
  { time: 1.95, climb: 0.58, x: 0.27, mobileX: 0.20, y: 0.19, drift: -0.026, size: 0.95, type: "chrysanthemum", colors: [VIOLET, PINK, BLUE] },
  { time: 2.21, climb: 0.60, x: 0.89, mobileX: 0.89, y: 0.47, drift: 0.032, size: 0.97, type: "chrysanthemum", colors: [EMERALD, AQUA, CHAMPAGNE] },
  { time: 2.43, climb: 0.59, x: 0.13, mobileX: 0.12, y: 0.35, drift: -0.032, size: 0.76, type: "peony", colors: [PINK, RUBY, CHAMPAGNE] },
  { time: 2.55, climb: 0.59, x: 0.66, mobileX: 0.73, y: 0.13, drift: 0.025, size: 0.62, type: "ring", colors: [BLUE, AQUA, VIOLET] },
  { time: 2.69, climb: 0.62, x: 0.80, mobileX: 0.83, y: 0.25, drift: 0.03, type: "peony", colors: [HONEY, CHAMPAGNE, WHITE_GOLD] },
];

const LAYERS = {
  peony: [
    { count: 72, speed: [138, 230], life: [1.14, 1.90], drag: 0.57, fall: 66, tail: 0.20, size: 1.46 },
    { count: 36, speed: [56, 155], life: [0.70, 1.44], drag: 0.70, fall: 92, tail: 0.08, size: 0.82 },
  ],
  chrysanthemum: [
    { count: 76, speed: [154, 234], life: [1.21, 2.00], drag: 0.56, fall: 72, tail: 0.29, size: 1.35 },
    { count: 32, speed: [72, 153], life: [0.83, 1.51], drag: 0.70, fall: 83, tail: 0.13, size: 0.88 },
  ],
  willow: [
    { count: 64, speed: [116, 182], life: [1.60, 2.72], drag: 0.70, fall: 70, tail: 0.32, size: 1.35 },
    { count: 42, speed: [52, 143], life: [1.20, 2.35], drag: 0.88, fall: 86, tail: 0.16, size: 0.82 },
  ],
  ring: [
    { count: 52, speed: [148, 161], life: [0.98, 1.60], drag: 0.50, fall: 56, tail: 0.10, size: 1.24 },
    { count: 22, speed: [49, 129], life: [0.54, 1.42], drag: 0.75, fall: 90, tail: 0.07, size: 0.72 },
  ],
};

function range(min, max) {
  return min + Math.random() * (max - min);
}

function makeShell(cue) {
  const rotation = range(0, TAU);
  const sparks = LAYERS[cue.type].flatMap((layer, index) => {
    const count = Math.round(layer.count * (cue.size ?? 1));
    return Array.from({ length: count }, (_, i) => {
      const angle = rotation + TAU * (i + range(-0.34, 0.34)) / count;
      const speed = range(...layer.speed);
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * (cue.type === "ring" ? 0.74 : 1),
        life: range(...layer.life),
        delay: index === 0 ? 0 : range(0.03, 0.14),
        drag: layer.drag,
        fall: layer.fall,
        tail: layer.tail * range(0.66, 1.18),
        size: layer.size * range(0.68, 1.35),
        color: cue.colors[index === 0 && i % 5 < 3 ? 0 : 1 + (Math.floor(i / 2) % 2)],
        phase: range(0, TAU),
        shimmer: range(10, 23),
        glow: index === 0 && i % 7 === 0,
      };
    });
  });
  const cinders = Array.from({ length: 12 }, () => ({
    delay: range(0.07, 0.27),
    drift: range(-38, 38),
    size: range(0.65, 1.55),
  }));
  return { ...cue, sparks, cinders };
}

function glowSprite(color) {
  const sprite = document.createElement("canvas");
  sprite.width = 64;
  sprite.height = 64;
  const ctx = sprite.getContext("2d");
  if (!ctx) return null;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, color + "f2");
  glow.addColorStop(0.16, color + "a6");
  glow.addColorStop(0.48, color + "36");
  glow.addColorStop(1, color + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return sprite;
}

function paintGlow(ctx, sprite, x, y, size, alpha) {
  if (!sprite) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
}

function paintStroke(ctx, x1, y1, x2, y2, color, width, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function cometPosition(shell, age, x, y, width, bottom) {
  const progress = Math.min(1, Math.max(0, age / shell.climb));
  const remaining = 1 - progress;
  return {
    x: x + width * shell.drift * remaining * remaining,
    y: y + (bottom - y) * Math.pow(remaining, 1.65),
  };
}

function paintComet(ctx, sprite, shell, age, x, y, width, bottom, scale) {
  const tip = cometPosition(shell, age, x, y, width, bottom);
  const shoulder = cometPosition(shell, age - 0.075, x, y, width, bottom);
  const tail = cometPosition(shell, age - 0.22, x, y, width, bottom);
  const opacity = Math.min(1, Math.max(0, (shell.climb + 0.18 - age) / 0.18), age / 0.09);
  paintStroke(ctx, tail.x, tail.y, shoulder.x, shoulder.y, HONEY, 2.4 * scale, 0.33 * opacity);
  paintStroke(ctx, shoulder.x, shoulder.y, tip.x, tip.y, shell.colors[0], 1.35 * scale, 0.9 * opacity);

  ctx.fillStyle = CHAMPAGNE;
  for (const cinder of shell.cinders) {
    const earlier = age - cinder.delay;
    if (earlier < 0) continue;
    const point = cometPosition(shell, earlier, x, y, width, bottom);
    ctx.globalAlpha = (0.65 - cinder.delay) * opacity;
    ctx.fillRect(point.x + cinder.drift * cinder.delay, point.y + 25 * cinder.delay, cinder.size, cinder.size);
  }

  paintGlow(ctx, sprite, tip.x, tip.y, 18 * scale, 0.8 * opacity);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = WHITE_GOLD;
  ctx.fillRect(tip.x - scale, tip.y - scale, scale * 2, scale * 2);
}

function sparkDistance(age, drag) {
  // Drag pulls the sparks inward as gravity bends the trails down.
  return age / (1 + drag * age);
}

function paintBurst(ctx, sprite, shell, time, x, y, scale, step, fadeOut) {
  // Soft local bloom, with a gradual falloff and no full-canvas flash.
  if (time < 0.46) {
    const bloom = Math.min(time / 0.06, 1) * (1 - time / 0.46) ** 2;
    paintGlow(ctx, sprite, x, y, (70 + 110 * time) * scale, 0.62 * bloom * fadeOut);
  }

  for (let i = 0; i < shell.sparks.length; i += step) {
    const spark = shell.sparks[i];
    const age = time - spark.delay;
    if (age <= 0 || age >= spark.life) continue;
    const fade = (1 - age / spark.life) ** 1.24 * Math.min(age / 0.045, 1);
    const shimmer = 0.82 + 0.18 * Math.sin(spark.phase + age * spark.shimmer);
    const opacity = Math.min(1, fade * shimmer * 1.34) * fadeOut;
    const traveled = sparkDistance(age, spark.drag);
    const trailAge = Math.max(0, age - spark.tail);
    const trailTraveled = sparkDistance(trailAge, spark.drag);
    const sx = x + spark.vx * traveled * scale;
    const sy = y + (spark.vy * traveled + spark.fall * age * age / 2) * scale;
    const tx = x + spark.vx * trailTraveled * scale;
    const ty = y + (spark.vy * trailTraveled + spark.fall * trailAge * trailAge / 2) * scale;
    const size = spark.size * scale;

    paintStroke(ctx, tx, ty, sx, sy, spark.color, Math.max(0.55, size * 0.8), opacity * 0.5);
    paintStroke(ctx, sx * 0.68 + tx * 0.32, sy * 0.68 + ty * 0.32, sx, sy, spark.color, Math.max(0.72, size), opacity * 0.88);
    if (spark.glow) paintGlow(ctx, sprite, sx, sy, 12 * scale, opacity * 0.83);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = age < 0.65 && spark.glow ? WHITE_GOLD : spark.color;
    ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
  }
}

// replayAfter (seconds, optional): wait that long after a show ends, then fire
// a fresh one. The New Year's page plays one opening show (no replayAfter); the
// home page background (app/components/HomeSeasonBackdrop.js) replays it so the
// sky keeps going off now and then. Every show still lasts SHOW_DURATION, a
// hidden tab or reduced motion still stops it, and a replay that comes due in a
// hidden tab waits for the tab to come back.
export default function NewYearsFireworks({ className = "nye-fireworks", replayAfter = 0 }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return undefined;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let dpr = 1;
    let elapsed = 0;
    let lastFrame = null;
    let frameId = null;
    let replayTimer = null;
    const replayMs = Number(replayAfter) > 0 ? Number(replayAfter) * 1000 : 0;
    const sprites = new Map();
    let shells;

    const clear = () => ctx.clearRect(0, 0, width, height);

    function canPlay() {
      return elapsed < SHOW_DURATION && !motion.matches && !document.hidden && width > 0 && height > 0;
    }

    function frame(now) {
      frameId = null;
      if (!canPlay()) return;
      if (lastFrame !== null) elapsed += (now - lastFrame) / 1000;
      lastFrame = now;
      clear();
      if (elapsed >= SHOW_DURATION) {
        scheduleReplay();
        return;
      }

      const compact = width <= MOBILE_WIDTH;
      const scale = Math.max(0.56, Math.min(1.32, Math.min(width, height) / 425));
      const fadeOut = Math.min(1, (SHOW_DURATION - elapsed) / 0.55);
      for (const shell of shells) {
        if (compact && shell.mobileX === undefined) continue;
        const age = elapsed - shell.time;
        if (age <= 0) continue;
        const x = width * (compact ? shell.mobileX : shell.x);
        const y = height * shell.y;
        const shellScale = scale * (shell.size ?? 1);
        const sprite = sprites.get(shell.colors[0]);
        if (age < shell.climb + 0.18) paintComet(ctx, sprite, shell, age, x, y, width, height + 16, shellScale);
        if (age > shell.climb) paintBurst(ctx, sprite, shell, age - shell.climb, x, y, shellScale, compact ? 2 : 1, fadeOut);
      }
      frameId = window.requestAnimationFrame(frame);
    }

    function scheduleReplay() {
      if (!replayMs || replayTimer !== null) return;
      replayTimer = window.setTimeout(() => {
        replayTimer = null;
        elapsed = 0;
        lastFrame = null;
        shells = SHOW.map(makeShell);
        resize();
      }, replayMs);
    }

    function syncPlayback() {
      if (!canPlay()) {
        if (frameId !== null) window.cancelAnimationFrame(frameId);
        frameId = null;
        lastFrame = null;
        clear();
        return;
      }
      if (frameId === null) {
        if (!shells) {
          shells = SHOW.map(makeShell);
          for (const { colors: [color] } of SHOW) {
            if (!sprites.has(color)) sprites.set(color, glowSprite(color));
          }
        }
        frameId = window.requestAnimationFrame(frame);
      }
    }

    function resize() {
      if (elapsed >= SHOW_DURATION) return;
      const box = canvas.getBoundingClientRect();
      const nextDpr = Math.min(window.devicePixelRatio || 1, box.width <= MOBILE_WIDTH ? 1.25 : 1.5);
      if (width !== box.width || height !== box.height || dpr !== nextDpr) {
        width = box.width;
        height = box.height;
        dpr = nextDpr;
        // Leave a minimal backing bitmap when CSS hides the reduced-motion canvas.
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = "round";
      }
      syncPlayback();
    }

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("resize", resize);
    motion.addEventListener("change", resize);
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      if (replayTimer !== null) window.clearTimeout(replayTimer);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", resize);
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, [replayAfter]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
