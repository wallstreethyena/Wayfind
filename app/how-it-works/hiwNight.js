// app/how-it-works/hiwNight.js: "Florida at night", the map behind the six
// chapters on /how-it-works (cinematic redesign, owner note 2026-12-26: the
// 3D island, palms and neon pins looked toy-like).
//
// A plain 2D canvas, no WebGL and no three.js: the state seen from far above
// at night, every light a real Wayfind grid cell (lib/howItWorksMap.js, the
// same data contract as before). Nothing decorative is added: no data means
// no lights, and the page keeps its still outline (NightPoster in page.js).
//
// PERFORMANCE. Every light layer is painted ONCE per size into an offscreen
// canvas (thousands of sprites, a few ms). A frame then only stacks five
// bitmaps with different strengths, plus a few rain streaks and the plan
// route, so phones stay cool. The loop runs only while something is moving
// and stops itself when the picture has settled.
//
// Chapters (index 0..5, matching the page): 0 every light, 1 removed places as
// red embers, 2 the best scored places brighten while the rest dim, 3 rain
// dims the outdoor kinds, 4 push in on Tampa Bay and draw a day route through
// three real cells, 5 the same route with the group's pick marked.
import { floridaRings } from "../../lib/floridaOutline3d.js";
import { HIW_CATEGORIES, HIW_OUTDOOR, HIW_FOCUS, pickPlanStops, hiwLightRgb } from "../../lib/howItWorksMap.js";

const BG = "#05070a";
const LAND_IN = "#151c22";
const LAND_OUT = "#0c1116";
const COAST = "rgba(233,184,114,0.38)";
const COAST_GLOW = "rgba(120,92,56,0.55)";
const AMBER = "#E9B872";
const CREAM = "#F4EDE2";
const EMBER = [196, 72, 54];
const FL_VIEW = { west: -87.75, east: -79.75, south: 24.35, north: 31.15 };
const TAMPA_VIEW = { west: HIW_FOCUS.lng - 0.8, east: HIW_FOCUS.lng + 0.8, south: HIW_FOCUS.lat - 0.62, north: HIW_FOCUS.lat + 0.62 };
const COS = Math.cos((27.75 * Math.PI) / 180);
const MAX_DPR = 2;

// Where the map sits in the frame. Landscape: the right of the screen, the
// words own the left. Portrait: the top of the screen, the words own the bottom.
function mapRect(W, H, portrait) {
  if (portrait) return { x: W * 0.04, y: H * 0.07, w: W * 0.92, h: H * 0.5 };
  return { x: W * 0.42, y: H * 0.06, w: W * 0.54, h: H * 0.82 };
}

function projector(view, rect) {
  const vw = (view.east - view.west) * COS;
  const vh = view.north - view.south;
  const s = Math.min(rect.w / vw, rect.h / vh);
  const ox = rect.x + (rect.w - vw * s) / 2;
  const oy = rect.y + (rect.h - vh * s) / 2;
  const P = (lng, lat) => [ox + (lng - view.west) * COS * s, oy + (view.north - lat) * s];
  P.scale = s;
  return P;
}

function makeCanvas(w, h) {
  const c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  return c;
}

// A soft light: white core, tinted falloff. Drawn once per color.
function sprite(rgb, size = 64, core = 0.16) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, "rgba(255,244,228,1)");
  grad.addColorStop(core, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.9)`);
  grad.addColorStop(0.5, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.22)`);
  grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// A light sits somewhere inside its real 2.5 km grid cell, not on the grid
// line itself, so the close view reads as a city at night and not a lattice.
// The offset is fixed per cell (no randomness between visits).
function jitter(P, c) {
  const h = Math.sin(c.gx * 127.1 + c.gy * 311.7) * 43758.5453;
  const k = Math.sin(c.gx * 269.5 + c.gy * 183.3) * 43758.5453;
  const dx = (h - Math.floor(h) - 0.5) * 0.8 * 0.025;
  const dy = (k - Math.floor(k) - 0.5) * 0.8 * 0.025;
  return P(c.lng + dx, c.lat + dy);
}

function ease(t) {
  return t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
}

export function createNight({ canvas, data, reducedMotion = false, fontFamily = "system-ui, sans-serif" }) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;
  const rings = floridaRings();
  const sprites = HIW_CATEGORIES.map((_, i) => sprite(hiwLightRgb(i)));
  const halo = sprite([255, 236, 205], 96, 0.08);
  const ember = sprite(EMBER, 64, 0.12);
  const stopsData = pickPlanStops(data.cells);
  const maxN = data.cells.reduce((m, c) => Math.max(m, c.n), 1);

  let W = 0, H = 0, dpr = 1, portrait = false;
  let L = null; // painted layers for the current size
  let chapter = 0;
  let chapterAt = 0;
  // Live strengths eased toward the chapter's targets.
  const live = { base: 1, removed: 0, merit: 0, indoor: 0, zoom: 0, route: 0 };
  const TARGETS = [
    { base: 1, removed: 0, merit: 0, indoor: 0, zoom: 0, route: 0 },
    { base: 0.28, removed: 1, merit: 0, indoor: 0, zoom: 0, route: 0 },
    { base: 0.25, removed: 0, merit: 1, indoor: 0, zoom: 0, route: 0 },
    { base: 0, removed: 0, merit: 0, indoor: 1, zoom: 0, route: 0 },
    { base: 1, removed: 0, merit: 0, indoor: 0, zoom: 1, route: 1 },
    { base: 1, removed: 0, merit: 0, indoor: 0, zoom: 1, route: 1 },
  ];
  let raf = 0, running = false, lastT = 0;

  function paintLand(g, P) {
    // soft coast glow, then land, then a fine amber coastline
    g.save();
    g.lineJoin = "round";
    g.strokeStyle = COAST_GLOW;
    // capped in screen pixels, so the close view gets a thin glow, not a fog
    g.lineWidth = Math.min(6, Math.max(2, P.scale * 0.06));
    g.filter = `blur(${Math.min(6, Math.max(2, P.scale * 0.05)).toFixed(1)}px)`;
    for (const ring of rings) {
      g.beginPath();
      ring.forEach(([lng, lat], i) => { const [x, y] = P(lng, lat); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath();
      g.stroke();
    }
    g.filter = "none";
    const [cx, cy] = P(-81.4, 27.6);
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, P.scale * 5);
    grad.addColorStop(0, LAND_IN);
    grad.addColorStop(1, LAND_OUT);
    g.fillStyle = grad;
    for (const ring of rings) {
      g.beginPath();
      ring.forEach(([lng, lat], i) => { const [x, y] = P(lng, lat); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath();
      g.fill();
    }
    g.strokeStyle = COAST;
    g.lineWidth = Math.max(0.75, P.scale * 0.006) ;
    for (const ring of rings) {
      g.beginPath();
      ring.forEach(([lng, lat], i) => { const [x, y] = P(lng, lat); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath();
      g.stroke();
    }
    g.restore();
  }

  function paintLights(g, P, which) {
    g.save();
    g.globalCompositeOperation = "lighter";
    const cellPx = 0.025 * P.scale;
    if (which === "removed") {
      // the real closed or excluded cells, as red embers
      for (const c of data.removed) {
        const r = Math.min(7, Math.max(3.2, cellPx * 1.6));
        const [x, y] = P(c.lng, c.lat);
        g.globalAlpha = 0.9;
        g.drawImage(ember, x - r, y - r, r * 2, r * 2);
      }
      g.restore();
      return;
    }
    for (const c of data.cells) {
      const outdoor = HIW_OUTDOOR.has(c.cat);
      if (which === "indoor" && outdoor) continue;
      const busy = Math.log1p(c.n) / Math.log1p(maxN);
      // light size is capped in screen pixels, so the close view stays a
      // night photo and never turns into a grid of blobs
      const r = Math.min(2.6, Math.max(1.4, cellPx * 0.9)) * (1 + busy * 1.6);
      const [x, y] = jitter(P, c);
      if (which === "merit") {
        if (!(c.score >= 90)) continue;
        g.globalAlpha = 0.55 + 0.35 * Math.min(1, (c.score - 90) / 8);
        const hr = r * 1.05;
        g.drawImage(halo, x - hr, y - hr, hr * 2, hr * 2);
        continue;
      }
      g.globalAlpha = 0.45 + 0.55 * busy;
      g.drawImage(sprites[c.cat] || sprites[1], x - r, y - r, r * 2, r * 2);
    }
    g.restore();
  }

  function layer(fn) {
    const c = makeCanvas(Math.max(1, Math.round(W * dpr)), Math.max(1, Math.round(H * dpr)));
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    fn(g);
    return c;
  }

  function paintAll() {
    if (!W || !H) return;
    const rect = mapRect(W, H, portrait);
    const P = projector(FL_VIEW, rect);
    const Z = projector(TAMPA_VIEW, portrait ? { x: 0, y: H * 0.05, w: W, h: H * 0.55 } : { x: W * 0.36, y: H * 0.06, w: W * 0.62, h: H * 0.88 });
    L = {
      P, Z,
      land: layer((g) => paintLand(g, P)),
      base: layer((g) => paintLights(g, P, "all")),
      removed: layer((g) => paintLights(g, P, "removed")),
      merit: layer((g) => paintLights(g, P, "merit")),
      indoor: layer((g) => paintLights(g, P, "indoor")),
      zLand: layer((g) => paintLand(g, Z)),
      zBase: layer((g) => paintLights(g, Z, "all")),
    };
  }

  function drawRoute(g, P, t, now) {
    if (stopsData.length !== 3 || t <= 0.001) return;
    const pts = stopsData.map((s) => P(s.cell.lng, s.cell.lat));
    // one gentle curve per leg, drawn in as t runs 0..1
    const legs = [[pts[0], pts[1]], [pts[1], pts[2]]];
    g.save();
    g.strokeStyle = AMBER;
    g.lineWidth = 2;
    g.lineCap = "round";
    legs.forEach(([a, b], i) => {
      const lt = Math.max(0, Math.min(1, t * 2 - i));
      if (lt <= 0) return;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const nx = -(b[1] - a[1]) * 0.18, ny = (b[0] - a[0]) * 0.18;
      const cx = mx + nx, cy = my + ny;
      g.beginPath();
      const steps = 40;
      for (let k = 0; k <= steps * lt; k += 1) {
        const u = k / steps;
        const x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * cx + u * u * b[0];
        const y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * cy + u * u * b[1];
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    });
    // stops and their tags
    g.font = `600 14px ${fontFamily}`;
    const placed = [];
    stopsData.forEach((s, i) => {
      const appear = ease(t * 3 - i);
      if (appear <= 0) return;
      const [x, y] = pts[i];
      g.globalAlpha = appear;
      g.strokeStyle = "rgba(233,184,114,0.8)";
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke();
      g.fillStyle = CREAM;
      g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
      const groupPick = chapter === 5 && i === 1;
      const title = groupPick ? "Group pick: " + s.label : s.label;
      g.font = `600 14px ${fontFamily}`;
      const w1 = g.measureText(title).width;
      g.font = `400 12px ${fontFamily}`;
      const w2 = g.measureText(s.kind).width;
      const bw = Math.max(w1, w2) + 24, bh = 44;
      let bx = x + 16, by = y - bh - 6;
      if (bx + bw > W - 12) bx = x - 16 - bw;
      if (by < 12) by = y + 14;
      by = Math.min(by, H - bh - 40); // clear of the live count line
      // stops close together: move a tag until it clears the ones already drawn
      for (let guard = 0; guard < 6; guard += 1) {
        const hit = placed.find((q) => bx < q.x + q.w + 6 && bx + bw + 6 > q.x && by < q.y + q.h + 6 && by + bh + 6 > q.y);
        if (!hit) break;
        by = hit.y + hit.h + 8;
        if (by + bh > H - 40) { by = hit.y - bh - 8; bx = x - 16 - bw; }
      }
      placed.push({ x: bx, y: by, w: bw, h: bh });
      g.fillStyle = "rgba(10,10,12,0.82)";
      g.strokeStyle = "rgba(244,237,226,0.16)";
      g.lineWidth = 1;
      g.beginPath();
      if (g.roundRect) g.roundRect(bx, by, bw, bh, 6); else g.rect(bx, by, bw, bh);
      g.fill(); g.stroke();
      g.fillStyle = CREAM;
      g.font = `600 14px ${fontFamily}`;
      g.fillText(title, bx + 12, by + 19);
      g.fillStyle = "rgba(201,191,175,0.95)";
      g.font = `400 12px ${fontFamily}`;
      g.fillText(s.kind, bx + 12, by + 36);
      if (groupPick && !reducedMotion) {
        const k = ((now / 1600) % 1);
        g.strokeStyle = `rgba(233,184,114,${(0.6 * (1 - k)).toFixed(3)})`;
        g.beginPath(); g.arc(x, y, 9 + k * 22, 0, Math.PI * 2); g.stroke();
      }
    });
    g.globalAlpha = 1;
    g.restore();
  }

  function drawRain(g, strength, now) {
    if (strength <= 0.01) return;
    const n = Math.round((W * H) / 7000);
    const fall = reducedMotion ? 0 : now * 0.9;
    g.save();
    g.strokeStyle = `rgba(200,215,230,${(0.16 * strength).toFixed(3)})`;
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < n; i += 1) {
      // fixed pseudo random columns, so the rain never flickers between frames
      const sx = ((i * 9301 + 49297) % 233280) / 233280;
      const sy = ((i * 4253 + 10007) % 199999) / 199999;
      const len = 14 + sx * 26;
      const x = sx * (W + 80) - 40;
      const y = ((sy * (H + 80) + fall * (0.6 + sx)) % (H + 80)) - 40;
      g.moveTo(x, y);
      g.lineTo(x + len * 0.22, y + len);
    }
    g.stroke();
    g.restore();
  }

  function frame(now) {
    raf = 0;
    if (!L) return;
    const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
    lastT = now;
    const target = TARGETS[chapter] || TARGETS[0];
    let moving = false;
    for (const k of Object.keys(live)) {
      const goal = target[k];
      if (reducedMotion) { live[k] = goal; continue; }
      const speed = k === "zoom" ? 1.6 : k === "route" ? 0.7 : 2.4;
      const next = live[k] + (goal - live[k]) * Math.min(1, dt * speed * 2.2);
      live[k] = Math.abs(goal - next) < 0.002 ? goal : next;
      if (live[k] !== goal) moving = true;
    }
    // embers fade a moment after they appear: the places come off the map
    let emberA = live.removed;
    if (chapter === 1 && !reducedMotion) {
      const age = (now - chapterAt) / 1000;
      emberA *= age < 1.6 ? 1 : Math.max(0.6, 1 - (age - 1.6) / 1.8);
      if (age < 3.6) moving = true;
    }
    const g = ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.fillStyle = BG;
    g.fillRect(0, 0, W, H);
    const z = ease(live.zoom);
    const draw = (img, a, scaleUp) => {
      if (a <= 0.003) return;
      g.globalAlpha = a;
      if (scaleUp && z > 0 && z < 1) {
        // the whole state grows toward Tampa Bay as the close view fades in
        const [fx, fy] = L.P(HIW_FOCUS.lng, HIW_FOCUS.lat);
        const s = 1 + z * 1.4;
        g.save();
        g.translate(fx, fy); g.scale(s, s); g.translate(-fx, -fy);
        g.drawImage(img, 0, 0, W, H);
        g.restore();
      } else g.drawImage(img, 0, 0, W, H);
    };
    draw(L.land, 1 - z, true);
    draw(L.zLand, z, false);
    g.globalCompositeOperation = "lighter";
    draw(L.base, live.base * (1 - z), true);
    draw(L.zBase, live.base * z, false);
    g.globalCompositeOperation = "source-over"; // red reads over the warm lights
    draw(L.removed, emberA, false);
    g.globalCompositeOperation = "lighter";
    draw(L.merit, live.merit, false);
    draw(L.indoor, live.indoor, false);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    drawRain(g, live.indoor, now);
    if (live.indoor > 0.01 && !reducedMotion) moving = true;
    drawRoute(g, L.Z, z > 0.98 ? live.route : 0, now);
    if (chapter === 5 && !reducedMotion) moving = true;
    if (running && moving) raf = requestAnimationFrame(frame);
  }

  function kick() {
    if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); }
  }

  return {
    resize(w, h) {
      W = Math.max(1, Math.round(w));
      H = Math.max(1, Math.round(h));
      dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      portrait = W / H < 0.85;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      paintAll();
      kick();
    },
    setChapter(i) {
      const next = Math.max(0, Math.min(TARGETS.length - 1, i | 0));
      if (next === chapter) return;
      if (next < 4) live.route = 0; // the route draws in fresh each time
      chapter = next;
      chapterAt = performance.now();
      kick();
    },
    start() { running = true; kick(); },
    stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    hasRoute: stopsData.length === 3,
    dispose() { this.stop(); L = null; },
  };
}
