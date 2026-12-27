// app/how-it-works/hiwScene.js: the WebGL scene behind /how-it-works.
//
// Loaded ONLY on that page, and only after the poster has painted
// (HowItWorksStage.js imports it with import()), so three.js never touches the
// homepage or any other route's first load.
//
// One crafted model of Florida, always north up, and one number: the reader's
// scroll position. 0..6 is the "Only in Florida" opening at golden hour
// (hiwShow.js); between 6 and 7 night falls; 7..12 are the six chapters of how
// Wayfind works. The scroll only picks the scene. How fast the camera may get
// there is set in hiwMotion.js.
//
// What is real: every light is a ~2.5 km AREA holding one or more live Florida
// places, sized by how many it holds and colored by its most common kind; every
// red ring is an area where at least one closed or unverifiable place was
// removed; the lights left on in the score chapter are areas whose top place
// scores high; the three route stops are the best-scored areas near Tampa Bay
// for their kind (lib/howItWorksMap.js). No light is ever a single listing.
// What is illustration: the land's relief, the camera, the light, the rain and
// the friends.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  QuadraticBezierCurve3,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { floridaRings } from "../../lib/floridaOutline3d.js";
import { KEYS_TOP, SHOW_LAST_BEAT, SKY_GLSL, buildSky, createFloridaShow, fitDistance, showKeyframes, skyEnvScene } from "./hiwShow.js";
import { CUT_SECONDS, needsCut, settle, smoothDamp } from "./hiwMotion.js";
import { TERRAIN_HALF, bakeTerrain } from "./hiwTerrain.js";
import {
  HIW_CATEGORIES,
  HIW_FOCUS,
  HIW_OUTDOOR,
  inKeys,
  isTopArea,
  pickPlanStops,
  projectLngLat,
} from "../../lib/howItWorksMap.js";

export const HIW_STEPS = 13; // 0..6 the Florida show, 7..12 the six chapters
// The data story below was written for positions 0..6 (0 = the statewide
// opening). Position 7 on the page is its chapter 1.
const DATA_OFFSET = SHOW_LAST_BEAT;

const LAND_TOP = 0.5;
const SEA_Y = -1.4;
const DOT_Y = LAND_TOP + 0.06;
const KEYS_DROP = LAND_TOP - KEYS_TOP;
const groundDrop = (lat, lng) => (inKeys(lat, lng) ? KEYS_DROP : 0);

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const DEG = Math.PI / 180;

// Cities shown as quiet labels on the statewide shots (public coordinates).
const STATE_CITIES = [
  ["Pensacola", 30.42, -87.22],
  ["Tallahassee", 30.44, -84.28],
  ["Jacksonville", 30.33, -81.66],
  ["Orlando", 28.54, -81.38],
  ["Tampa", 27.95, -82.46],
  ["Miami", 25.76, -80.19],
  ["Key West", 24.56, -81.78],
];
const FOCUS_CITIES = [
  ["Tampa", 27.95, -82.46],
  ["St. Petersburg", 27.77, -82.64],
  ["Sarasota", 27.34, -82.53],
];

// ── Shaders ──────────────────────────────────────────────────────────────────
const DOT_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aOutdoor;
  attribute float aTop;
  uniform float uPx;
  uniform float uSizeK;
  uniform float uWeather;
  uniform float uTop;
  uniform vec3 uFocus;
  uniform float uFocusR;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float inFocus = 1.0 - smoothstep(uFocusR * 0.85, uFocusR * 1.25, distance(position.xz, uFocus.xz));
    float wet = aOutdoor * uWeather * inFocus;
    vAlpha = (1.0 - 0.7 * wet) * (1.0 - 0.85 * uTop * (1.0 - aTop));
    vColor = aColor;
    gl_PointSize = max(2.6 * uPx, aSize * uPx * uSizeK / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;
// Painted over the land, not added to it, so a dense coast stays a field of
// warm lights and can never add up to a white glare over the city names.
const DOT_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float halo = smoothstep(0.5, 0.12, d);
    float core = smoothstep(0.24, 0.1, d);
    vec3 col = mix(vColor, vec3(1.0, 0.93, 0.8), core * 0.45);
    gl_FragColor = vec4(col, (halo * 0.3 + core * 0.6) * vAlpha * uOpacity);
  }
`;

// Removed areas: a hollow ring, so shape as well as color tells them apart.
const GONE_VERT = /* glsl */ `
  uniform float uPx;
  uniform float uSizeK;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = max(7.0 * uPx, 7.0 * uPx * uSizeK / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;
const GONE_FRAG = /* glsl */ `
  uniform float uOpacity;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float ring = smoothstep(0.1, 0.05, abs(d - 0.36));
    gl_FragColor = vec4(1.0, 0.42, 0.4, ring * uOpacity);
  }
`;

const OCEAN_VERT = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
// Water that mirrors the evening sky, turns turquoise in the shallows and
// carries the model's shadow. The shallows and the shadow both come from the
// alpha of the baked terrain (hiwTerrain.js).
const OCEAN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSun;
  uniform float uSunVis;
  uniform vec3 uSunDir;
  uniform sampler2D uCoast;
  varying vec3 vW;
  ${SKY_GLSL}
  float landNear(vec2 xz) {
    const float H = ${TERRAIN_HALF.toFixed(1)};
    return texture2D(uCoast, vec2(xz.x + H, H - xz.y) / (2.0 * H)).a;
  }
  void main() {
    vec2 xz = vW.xz;
    vec3 sun = normalize(uSunDir);
    vec3 v = normalize(vW - cameraPosition);
    float dist = length(xz - cameraPosition.xz);
    // Gentle swell; ripples fade with distance so they never shimmer.
    float detail = 1.0 / (1.0 + dist * 0.03);
    float w1 = sin(xz.x * 0.31 + xz.y * 0.12 + uTime * 0.45) * 0.6 + sin(xz.y * 0.43 - xz.x * 0.2 - uTime * 0.35) * 0.4;
    float w2 = sin(xz.x * 1.7 + xz.y * 1.1 + uTime * 0.8) * sin(xz.y * 1.3 - uTime * 0.6);
    vec3 n = normalize(vec3((w1 * 0.03 + w2 * 0.015) * detail, 1.0, (w2 * 0.02 - w1 * 0.018) * detail));
    vec3 rr = reflect(v, n);
    rr.y = abs(rr.y);

    float near = landNear(xz);
    // Georgia and Alabama are not sea: no shallows along the northern border.
    float shore = smoothstep(0.0, 0.42, near) * smoothstep(-31.0, -28.0, xz.y);
    // The sun sits in the west, so the model's shadow falls to the east.
    float shadow = smoothstep(0.3, 0.8, landNear(xz + vec2(-1.7, -0.3)));

    float fres = 0.1 + 0.5 * pow(1.0 - max(dot(-v, n), 0.0), 4.0);
    // Teal close by, warming to the evening sky toward the horizon.
    vec3 deep = mix(vec3(0.12, 0.36, 0.45), vec3(0.09, 0.27, 0.36), smoothstep(0.0, 50.0, xz.y));
    float glow = smoothstep(5.0, -75.0, xz.y);
    deep = mix(deep, vec3(0.78, 0.5, 0.5), glow * 0.75);
    vec3 day = mix(deep, sunsetSky(rr, sun), fres * 0.35);
    day += (w1 * 0.018 + w2 * 0.014) * detail;
    day = mix(day, vec3(0.42, 0.78, 0.74), shore * 0.72);
    day += vec3(1.0, 0.66, 0.36) * pow(max(dot(rr, sun), 0.0), 60.0) * 0.14 * uSunVis;
    day *= 1.0 - 0.5 * shadow;
    vec3 night = vec3(0.05, 0.095, 0.17) + (w1 * 0.006 + w2 * 0.005) * detail + vec3(0.05, 0.2, 0.25) * shore;
    night *= 1.0 - 0.35 * shadow;
    vec3 col = mix(night, day, uSun);
    vec3 horizon = mix(vec3(0.05, 0.095, 0.17), sunsetSky(normalize(vec3(v.x, 0.002, v.z)), sun) * 0.9, uSun);
    gl_FragColor = vec4(mix(col, horizon, smoothstep(220.0, 860.0, dist)), 1.0);
  }
`;

const ROUTE_VERT = /* glsl */ `
  varying float vT;
  varying float vAround;
  void main() {
    vT = uv.x;
    vAround = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const ROUTE_FRAG = /* glsl */ `
  uniform float uDraw;
  uniform float uOpacity;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  varying float vT;
  varying float vAround;
  void main() {
    if (vT > uDraw) discard;
    vec3 col = vT < 0.5 ? mix(uA, uB, vT * 2.0) : mix(uB, uC, (vT - 0.5) * 2.0);
    float head = smoothstep(uDraw - 0.06, uDraw, vT);
    float rim = 0.75 + 0.25 * sin(vAround * 6.2831);
    gl_FragColor = vec4((col * rim + vec3(1.0) * head * 0.8) * uOpacity, 1.0);
  }
`;

const RAIN_VERT = /* glsl */ `
  attribute float aEnd;
  attribute float aSeed;
  uniform float uTime;
  uniform vec3 uFocus;
  varying float vA;
  void main() {
    float h = 16.0;
    float y = mod(position.y - uTime * 7.0 * (0.8 + 0.4 * aSeed), h);
    vec3 p = vec3(position.x + uFocus.x - aEnd * 0.12, y + aEnd * 0.75, position.z + uFocus.z);
    vA = smoothstep(0.0, 2.5, y) * (1.0 - smoothstep(h - 3.0, h, y));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const RAIN_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vA;
  void main() {
    gl_FragColor = vec4(vec3(0.55, 0.75, 1.0) * vA * uOpacity * 0.4, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() { gl_FragColor = vec4(uColor * uOpacity, 1.0); }
`;
const PLAIN_VERT = /* glsl */ `
  void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

function additive(opts) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    ...opts,
  });
}

function hashSeed(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ── Builders ─────────────────────────────────────────────────────────────────
function buildTerrain(lowPower) {
  const outline = floridaRings();
  const rings = outline.map((ring) => ring.map(([lng, lat]) => {
    const { x, z } = projectLngLat(lng, lat);
    return [x, z];
  }));
  const low = outline.map(([[lng, lat]]) => inKeys(lat, lng));
  const { data, size } = bakeTerrain(rings, lowPower ? 512 : 768);
  const texture = new DataTexture(data, size, size);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { rings, low, texture };
}

function buildLand(group, { rings, low, texture }) {
  const toShape = (ring) => {
    const shape = new Shape();
    ring.forEach(([x, z], i) => {
      if (i === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    return shape;
  };
  // The lid's uv is its own x and north, in scene units: fit it to the picture.
  const map = texture.clone();
  map.repeat.set(1 / (2 * TERRAIN_HALF), 1 / (2 * TERRAIN_HALF));
  map.offset.set(0.5, 0.5);
  map.needsUpdate = true;
  const landMat = new MeshStandardMaterial({ map, roughness: 0.95, metalness: 0, envMapIntensity: 0.2 });
  const sideMat = new MeshStandardMaterial({ color: 0xc99a66, roughness: 0.9, metalness: 0, envMapIntensity: 0.2 });
  // The mainland stands tall; the Keys sit low in the water.
  for (const [top, isLow] of [[LAND_TOP, false], [KEYS_TOP, true]]) {
    const shapes = rings.filter((_, i) => low[i] === isLow).map(toShape);
    if (!shapes.length) continue;
    const depth = top - SEA_Y + 0.1;
    const geo = new ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, top - depth, 0);
    group.add(new Mesh(geo, [landMat, sideMat]));
  }

  const edgeMat = new LineBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.35, depthWrite: false });
  rings.forEach((ring, i) => {
    const y = (low[i] ? KEYS_TOP : LAND_TOP) + 0.01;
    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute("position", new BufferAttribute(new Float32Array(ring.flatMap(([x, z]) => [x, y, z])), 3));
    group.add(new LineLoop(lineGeo, edgeMat));
  });
  return { edgeMat, landMat, sideMat, map };
}

function buildOcean(group, sunU, texture) {
  const geo = new PlaneGeometry(1800, 1800, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSun: sunU.uSun, uSunVis: sunU.uSunVis, uSunDir: sunU.uSunDir, uCoast: { value: texture } },
  });
  const mesh = new Mesh(geo, mat);
  mesh.position.y = SEA_Y;
  mesh.renderOrder = -1;
  group.add(mesh);
  return mat;
}

function buildDots(group, cells, common) {
  const n = cells.length;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const outdoor = new Float32Array(n);
  const top = new Float32Array(n);
  const palette = HIW_CATEGORIES.map((c) => new Color(c.color));
  cells.forEach((c, i) => {
    pos.set([c.x, DOT_Y - groundDrop(c.lat, c.lng), c.z], i * 3);
    const k = palette[c.cat].clone().convertLinearToSRGB();
    col.set([k.r, k.g, k.b], i * 3);
    size[i] = 1.6 + Math.log2(1 + c.n) * 1.0;
    outdoor[i] = HIW_OUTDOOR.has(c.cat) ? 1 : 0;
    top[i] = isTopArea(c) ? 1 : 0;
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new BufferAttribute(col, 3));
  geo.setAttribute("aSize", new BufferAttribute(size, 1));
  geo.setAttribute("aOutdoor", new BufferAttribute(outdoor, 1));
  geo.setAttribute("aTop", new BufferAttribute(top, 1));
  const mat = additive({
    blending: NormalBlending,
    vertexShader: DOT_VERT,
    fragmentShader: DOT_FRAG,
    uniforms: { uPx: common.uPx, uSizeK: common.uSizeK, uWeather: common.uWeather, uFocus: common.uFocus, uFocusR: common.uFocusR, uOpacity: { value: 1 }, uTop: { value: 0 } },
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);
  return mat;
}

function buildGone(group, removed, common) {
  if (!removed.length) return null;
  const pos = new Float32Array(removed.length * 3);
  removed.forEach((r, i) => pos.set([r.x, DOT_Y + 0.05 - groundDrop(r.lat, r.lng), r.z], i * 3));
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  const mat = additive({
    blending: NormalBlending,
    vertexShader: GONE_VERT,
    fragmentShader: GONE_FRAG,
    uniforms: { uPx: common.uPx, uSizeK: common.uSizeK, uOpacity: { value: 0 } },
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  group.add(pts);
  return mat;
}

function buildRain(group, common, count) {
  const pos = new Float32Array(count * 2 * 3);
  const end = new Float32Array(count * 2);
  const seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    const a = hashSeed(i + 100) * Math.PI * 2;
    const r = Math.sqrt(hashSeed(i + 200)) * 15;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = hashSeed(i + 300) * 16;
    pos.set([x, y, z, x, y, z], i * 6);
    end.set([0, 1], i * 2);
    const s = hashSeed(i + 400);
    seed.set([s, s], i * 2);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aEnd", new BufferAttribute(end, 1));
  geo.setAttribute("aSeed", new BufferAttribute(seed, 1));
  const mat = additive({
    vertexShader: RAIN_VERT,
    fragmentShader: RAIN_FRAG,
    uniforms: { uTime: common.uTime, uFocus: common.uFocus, uOpacity: { value: 0 } },
  });
  const lines = new LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  group.add(lines);
  return { mat, lines };
}

function ringMesh(inner, outer, color) {
  const geo = new RingGeometry(inner, outer, 64);
  geo.rotateX(-Math.PI / 2);
  const mat = additive({ vertexShader: PLAIN_VERT, fragmentShader: RING_FRAG, side: DoubleSide, uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: 0 } } });
  return new Mesh(geo, mat);
}

function buildPlan(group, stops) {
  if (stops.length !== 3) return null;
  const colors = [0xffc93c, 0xff8a3d, 0xff4fa3];
  const pts = stops.map((s) => new Vector3(s.cell.x, DOT_Y + 0.05, s.cell.z));
  const markers = stops.map((s, i) => {
    const ring = ringMesh(0.42, 0.56, colors[i]);
    ring.position.copy(pts[i]);
    const halo = ringMesh(0.7, 0.76, colors[i]);
    halo.position.copy(pts[i]);
    group.add(ring, halo);
    return { ring, halo, color: colors[i] };
  });
  const path = [];
  for (let i = 0; i < 3; i += 1) {
    path.push(pts[i]);
    if (i < 2) {
      const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
      mid.y += Math.max(1.6, pts[i].distanceTo(pts[i + 1]) * 0.32);
      path.push(mid);
    }
  }
  const curve = new CatmullRomCurve3(path, false, "centripetal");
  const tubeGeo = new TubeGeometry(curve, 260, 0.075, 8, false);
  const routeMat = additive({
    vertexShader: ROUTE_VERT,
    fragmentShader: ROUTE_FRAG,
    uniforms: {
      uDraw: { value: 0 },
      uOpacity: { value: 0 },
      uA: { value: new Color(colors[0]) },
      uB: { value: new Color(colors[1]) },
      uC: { value: new Color(colors[2]) },
    },
  });
  const tube = new Mesh(tubeGeo, routeMat);
  tube.frustumCulled = false;
  group.add(tube);

  // Group vote: three friends around the lunch stop, each sending a vote.
  const lunch = pts[1];
  const friends = [0, 1, 2].map((i) => {
    const a = (-0.35 + i * 0.95) * Math.PI;
    const at = new Vector3(lunch.x + Math.cos(a) * 4.2, DOT_Y + 0.05, lunch.z + Math.sin(a) * 4.2);
    const marker = ringMesh(0.22, 0.32, 0x7fd8ff);
    marker.position.copy(at);
    const ctrl = at.clone().lerp(lunch, 0.5);
    ctrl.y += 2.4;
    const arc = new QuadraticBezierCurve3(at, ctrl, lunch.clone());
    const geo = new TubeGeometry(arc, 60, 0.035, 6, false);
    const mat = additive({
      vertexShader: ROUTE_VERT,
      fragmentShader: ROUTE_FRAG,
      uniforms: { uDraw: { value: 0 }, uOpacity: { value: 0 }, uA: { value: new Color(0x7fd8ff) }, uB: { value: new Color(0x9ec5ff) }, uC: { value: new Color(0xff8a3d) } },
    });
    const tubeF = new Mesh(geo, mat);
    tubeF.frustumCulled = false;
    group.add(marker, tubeF);
    return { at, marker, mat };
  });
  return { pts, markers, curve, routeMat, friends };
}


// ── Camera keyframes ─────────────────────────────────────────────────────────
// [target x, z, distance, pitch deg, yaw deg]; yaw 0 = camera south, looking
// north. Every shot stays north up and high enough to read as one model.
function keyframes(focus, portrait, far) {
  const plan = Math.max(portrait ? 44 : 34, focus.spread * (portrait ? 8 : 6));
  const wide = portrait ? far : far * 0.96;
  const town = portrait ? 62 : 46;
  const center = portrait ? [1, 4] : [2, 4];
  // On phones the button sits top right, so the plan shots leave room above.
  const planZ = focus.z - (portrait ? 3 : 0);
  return [
    [...center, wide, 48, -5],
    [...center, wide, 52, -3],
    [...center, wide - 4, 52, 2],
    [...center, wide - 4, 50, 5],
    [focus.x, focus.z, town, 50, 2],
    [focus.x, planZ, plan, 54, 0],
    [focus.x, planZ, plan + 4, 54, -4],
  ];
}

// ── The scene ────────────────────────────────────────────────────────────────
export function createHiwScene({ canvas, data, still = false, lowPower = false, onFrame }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: lowPower ? "default" : "high-performance" });
  renderer.setClearColor(0x03060c, 1);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 1, 1200);

  // The sun: low in the west for the show, gone below the sea by nightfall.
  const sunU = { uSunDir: { value: new Vector3(-0.96, 0.24, -0.12).normalize() }, uSun: { value: 1 }, uSunVis: { value: 1 } };
  const sky = buildSky(sunU);
  scene.add(sky);
  // The sunset, baked once into a soft reflection for the markers and sand.
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(skyEnvScene(sunU), 0.02, 0.5, 600);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const root = new Group();
  scene.add(root);
  const hemi = new HemisphereLight(0xfff0e0, 0x6c6a70, 1.7);
  scene.add(hemi);
  const sunLight = new DirectionalLight(0xffc890, 2);
  scene.add(sunLight);

  const cells = data.cells;
  const stops = pickPlanStops(cells);
  const focusPt = stops.length === 3
    ? stops.reduce((acc, s) => ({ x: acc.x + s.cell.x / 3, z: acc.z + s.cell.z / 3 }), { x: 0, z: 0 })
    : projectLngLat(HIW_FOCUS.lng, HIW_FOCUS.lat);
  // How far the real stops sit from their middle sets how close the plan shot can get.
  focusPt.spread = stops.length === 3 ? Math.max(...stops.map((s) => Math.hypot(s.cell.x - focusPt.x, s.cell.z - focusPt.z))) : 4;

  const common = {
    uTime: { value: 0 },
    uPx: { value: 1 },
    uSizeK: { value: 120 },
    uWeather: { value: 0 },
    uFocus: { value: new Vector3(focusPt.x, 0, focusPt.z) },
    uFocusR: { value: HIW_FOCUS.radiusDeg * 10 * 1.4 },
  };

  const terrain = buildTerrain(lowPower);
  const oceanMat = buildOcean(root, sunU, terrain.texture);
  const { edgeMat, landMat, sideMat, map: landMap } = buildLand(root, terrain);
  const show = createFloridaShow({ root });
  const dotMat = buildDots(root, cells, common);
  const goneMat = buildGone(root, data.removed, common);
  const rain = buildRain(root, common, lowPower ? 220 : 420);
  const plan = buildPlan(root, stops);

  const cityAnchors = [
    ...STATE_CITIES.map(([name, lat, lng]) => ({ id: "s:" + name, name, group: "state", y: DOT_Y + 0.3 - groundDrop(lat, lng), ...projectLngLat(lng, lat) })),
    ...FOCUS_CITIES.map(([name, lat, lng]) => ({ id: "f:" + name, name, group: "focus", y: DOT_Y + 0.3, ...projectLngLat(lng, lat) })),
  ];

  let width = 1, height = 1, portrait = false, wide = false, short = false;
  let target = 0;
  const cam = { x: 0, v: 0 };
  let veil = 0; // 0 clear .. 1 dark, while cutting between far apart scenes
  let cutting = false;
  let covered = false;
  let raf = 0, running = false, last = 0, time = 0;
  let disposed = false;
  let frames = 0;
  let slowFrames = 0;
  let degraded = false;
  const tmp = new Vector3();
  const camTarget = new Vector3();

  function resize(w, h) {
    width = Math.max(1, Math.round(w));
    height = Math.max(1, Math.round(h));
    portrait = width / height < 0.85;
    wide = width >= 960;
    // A phone turned sideways: wide, but with very little height.
    short = !portrait && height <= 500;
    const dpr = Math.min(window.devicePixelRatio || 1, degraded ? 1 : lowPower ? 1.25 : 1.6);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    common.uPx.value = dpr;
    common.uSizeK.value = portrait ? 190 : 120;
    camera.fov = portrait ? 46 : 38;
    camera.aspect = width / height;
    // Desktop and sideways phones: the words sit on the left, so the map moves
    // right, and on the phone a little down, clear of the buttons. Upright
    // phones: the words sit low, so the map moves up.
    if (short) camera.setViewOffset(width, height, -width * 0.19, -height * 0.06, width, height);
    else if (wide) camera.setViewOffset(width, height, -width * 0.14, 0, width, height);
    else if (portrait) camera.setViewOffset(width, height, 0, height * 0.2, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (!running) renderFrame(0);
  }

  // One continuous path: the opening's shots, then the data story's.
  function keyAt(p) {
    const far = fitDistance(portrait, width / height);
    const path = [...showKeyframes(portrait, far), ...keyframes(focusPt, portrait, far).slice(1)];
    const i = Math.min(path.length - 2, Math.floor(p));
    const f = clamp01(p - i);
    return path[i].map((v, j) => lerp(v, path[i + 1][j], f));
  }

  function cameraAt(p) {
    const k = keyAt(p);
    const yaw = (k[4] + Math.sin(time * 0.12) * 1.2) * DEG;
    const pitch = k[3] * DEG;
    camTarget.set(k[0], 0, k[1]);
    camera.position.set(
      camTarget.x + k[2] * Math.cos(pitch) * Math.sin(yaw),
      k[2] * Math.sin(pitch),
      camTarget.z + k[2] * Math.cos(pitch) * Math.cos(yaw),
    );
    camera.lookAt(camTarget);
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
  }

  function project(x, y, z) {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height, front: tmp.z < 1 };
  }

  const cDayLand = new Color(0xffffff), cNightLand = new Color(0x8fa3d6);
  const cDaySide = new Color(0xc79a63), cNightSide = new Color(0x5d70a0);
  const cDayEdge = new Color(0xffe2b0), cNightEdge = new Color(0x8fb4d8);
  const cHemiDay = new Color(0xfff0e0), cHemiNight = new Color(0x9fb8e8);
  const cSunDay = new Color(0xffdfb4), cSunNight = new Color(0xbcd0ff);
  const moonPos = new Vector3(-50, 70, -30);

  // Golden hour to night, and the lights and paint that follow it.
  function lighting(p) {
    const night = ramp(p, SHOW_LAST_BEAT + 0.1, SHOW_LAST_BEAT + 0.9);
    const day = 1 - night;
    const elev = (14 - 10 * ramp(p, 0, SHOW_LAST_BEAT) - 12 * night) * DEG;
    sunU.uSunDir.value.set(-0.99 * Math.cos(elev), Math.sin(elev), -0.12 * Math.cos(elev)).normalize();
    sunU.uSun.value = day;
    sunU.uSunVis.value = 1 - ramp(p, SHOW_LAST_BEAT + 0.3, SHOW_LAST_BEAT + 0.8);
    landMat.color.lerpColors(cNightLand, cDayLand, day);
    sideMat.color.lerpColors(cNightSide, cDaySide, day);
    edgeMat.color.lerpColors(cNightEdge, cDayEdge, day);
    hemi.color.lerpColors(cHemiNight, cHemiDay, day);
    hemi.intensity = lerp(1.1, 1.7, day);
    scene.environmentIntensity = lerp(0.1, 0.8, day);
    sunLight.color.lerpColors(cSunNight, cSunDay, day);
    sunLight.intensity = lerp(1.3, 2.4, day);
    // The light itself never drops under the land, so the model stays readable.
    sunLight.position.set(-80, 45, -10).lerp(moonPos, night);
    return night;
  }

  function update(pIn, t) {
    common.uTime.value = t;
    oceanMat.uniforms.uTime.value = t;
    const night = lighting(pIn);
    // The data story's own clock: 1 at the first chapter. Each idea is fully
    // on when its chapter holds, and gone before the next one does.
    const p = Math.max(0, pIn - DATA_OFFSET);
    const rings = ramp(p, 1.45, 1.85) * (1 - ramp(p, 2.2, 2.6));
    const top = ramp(p, 2.4, 2.9) * (1 - ramp(p, 3.2, 3.6));
    const weather = ramp(p, 3.45, 3.95) * (1 - ramp(p, 4.15, 4.6));
    const route = ramp(p, 4.4, 4.95);
    const vote = ramp(p, 5.4, 5.95);
    const planFocus = ramp(p, 4.2, 4.7);

    common.uWeather.value = weather;
    dotMat.uniforms.uOpacity.value = night * (1 - 0.6 * planFocus) * (1 - 0.6 * rings);
    dotMat.uniforms.uTop.value = top;
    if (goneMat) goneMat.uniforms.uOpacity.value = rings;
    rain.mat.uniforms.uOpacity.value = still ? 0 : weather;
    rain.lines.visible = !still && weather > 0.001;

    const labels = [];
    const stateA = night * (1 - ramp(p, 3.3, 3.7));
    const focusA = ramp(p, 3.6, 3.95) * (1 - ramp(p, 4.15, 4.4));
    for (const c of cityAnchors) {
      const a = c.group === "state" ? stateA : focusA;
      if (a <= 0.01) continue;
      const s = project(c.x, c.y, c.z);
      // Phones: names fade before the words below and the button above.
      // Sideways phones: names fade before the words on the left and under the button.
      const low = portrait ? (1 - ramp(s.y / height, 0.5, 0.58)) * ramp(s.y, 92, 104) : short ? ramp(s.x / width, 0.55, 0.59) * (s.x > width - 195 ? ramp(s.y, 82, 94) : 1) : 1;
      if (s.front && a * low > 0.01) labels.push({ id: c.id, kind: "city", text: c.name, x: s.x, y: s.y, a: a * low });
    }

    if (plan) {
      plan.routeMat.uniforms.uDraw.value = route;
      plan.routeMat.uniforms.uOpacity.value = route > 0 ? 1 : 0;
      plan.markers.forEach((m, i) => {
        const on = ramp(p, 4.35 + i * 0.2, 4.55 + i * 0.2);
        m.ring.material.uniforms.uOpacity.value = on;
        m.halo.material.uniforms.uOpacity.value = on * (0.35 + 0.65 * (i === 1 ? vote : 0));
        if (on > 0.02) {
          const s = project(plan.pts[i].x, plan.pts[i].y, plan.pts[i].z);
          labels.push({ id: "stop" + i, kind: "stop", text: stops[i].label, sub: stops[i].kind, side: i === 0 ? -1 : 1, x: s.x, y: s.y, a: on * (1 - 0.75 * vote * (i === 1 ? 0 : 1)) });
        }
      });
      plan.friends.forEach((f, i) => {
        const v = ramp(vote, i * 0.18, 0.55 + i * 0.18);
        f.marker.material.uniforms.uOpacity.value = ramp(vote, 0, 0.2);
        f.mat.uniforms.uDraw.value = v;
        f.mat.uniforms.uOpacity.value = v > 0 ? 0.9 : 0;
      });
      if (vote > 0.85) {
        const s = project(plan.pts[1].x, plan.pts[1].y + 2.2, plan.pts[1].z);
        labels.push({ id: "vote", kind: "vote", text: "Example: all 3 friends pick lunch", x: s.x, y: s.y, a: ramp(vote, 0.85, 1) });
      }
    }
    return labels;
  }

  // Where the camera should be now. Far jumps dip to dark and cut; everything
  // else is an eased, speed-limited glide. Still mode cuts with no dip.
  function advance(dt) {
    if (still) {
      cam.x = Math.round(target);
      cam.v = 0;
      veil = 0;
      cutting = false;
      return;
    }
    const goal = settle(target);
    if (!cutting && needsCut(cam.x, goal)) cutting = true;
    if (cutting) {
      veil = Math.min(1, veil + dt / CUT_SECONDS);
      if (veil >= 1) {
        cam.x = goal;
        cam.v = 0;
        cutting = false;
      }
      return;
    }
    veil = Math.max(0, veil - dt / CUT_SECONDS);
    smoothDamp(cam, goal, dt);
  }

  function renderFrame(dt) {
    advance(dt);
    const p = cam.x;
    cameraAt(p);
    const labels = update(p, time);
    const pins = show.update({ p, camera }).map((q) => ({
      key: q.key,
      name: q.name,
      side: q.side,
      x: (q.nx * 0.5 + 0.5) * width,
      y: (-q.ny * 0.5 + 0.5) * height,
      front: q.front,
      a: q.a,
    }));
    // Marker names stand beside their markers in the opening. Phones are too
    // narrow for six names; there each film brings its own.
    const nameA = portrait || short ? 0 : 1 - ramp(p, 0.3, 0.65);
    if (nameA > 0.01) {
      for (const q of pins) if (q.front) labels.push({ id: "pin:" + q.key, kind: "icon", text: q.name, side: q.side, x: q.x, y: q.y, a: nameA * q.a });
    }
    // A film that fills the screen hides the map, so the map is not drawn.
    if (!covered) renderer.render(scene, camera);
    frames += 1;
    // A phone that can't keep up loses sharpness, not frames.
    if (running && !covered && dt > 0.045) slowFrames += 1;
    else slowFrames = Math.max(0, slowFrames - 2);
    if (slowFrames > 75 && !degraded) {
      degraded = true;
      resize(width, height);
    }
    if (onFrame) onFrame({ labels, pins, progress: p, frames, veil });
  }

  function loop(now) {
    if (!running) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    if (!still) time += dt;
    renderFrame(dt);
    raf = requestAnimationFrame(loop);
  }

  return {
    stops,
    setProgress(p) {
      target = Math.max(0, Math.min(HIW_STEPS - 1, p));
      if (!running) renderFrame(0);
    },
    setStill(v) {
      still = !!v;
      if (!running) renderFrame(0);
    },
    setCovered(v) {
      covered = !!v;
    },
    resize,
    start() {
      if (running || disposed) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    dispose() {
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      });
      terrain.texture.dispose();
      landMap.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
