// app/how-it-works/hiwScene.js: the WebGL scene behind /how-it-works.
//
// Loaded ONLY on that page, and only after the poster has painted
// (HowItWorksStage.js imports it with import()), so three.js never touches the
// homepage or any other route's first load.
//
// One scene, driven by one number: the reader's scroll position. 0..6 is the
// "Only in Florida" opening at sunset (hiwShow.js: six Florida icons burst out
// of the map at you, one per beat); between 6 and 7 night falls; 7..12 are the
// six chapters of how Wayfind works (7 = "every dot is a real place", 12 =
// "decide together"). The data story is a pure function of that number, so
// scrolling back plays it in reverse and nothing gets out of step with the
// words beside it. The icon pops are springs that play in real time when their
// beat arrives, so they land with weight.
//
// What is real: every dot is a ~2.5 km cell holding real live Florida places;
// red dots are cells of real closed or removed places; each pillar is the best
// canonical Wayfind Score in its cell; the three route stops are the
// best-scored cells near Tampa Bay for their kind (lib/howItWorksMap.js).
// What is illustration: the camera, the light, the rain and the friends.
import {
  AdditiveBlending,
  HalfFloatType,
  PMREMGenerator,
  SRGBColorSpace,
  WebGLRenderTarget,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  QuadraticBezierCurve3,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { floridaRings } from "../../lib/floridaOutline3d.js";
import { SHOW_LAST_BEAT, SKY_GLSL, buildSky, createFloridaShow, showKeyframes, skyEnvScene } from "./hiwShow.js";
import {
  HIW_CATEGORIES,
  HIW_FOCUS,
  HIW_OUTDOOR,
  pickPlanStops,
  pillarHeight,
  projectLngLat,
} from "../../lib/howItWorksMap.js";

export const HIW_STEPS = 13; // 0..6 the Florida show, 7..12 the six chapters
// The data story below was written for positions 0..6 (0 = the statewide
// opening). Position 7 on the page is its chapter 1.
const DATA_OFFSET = SHOW_LAST_BEAT;

const LAND_TOP = 0.5;
const DOT_Y = LAND_TOP + 0.04;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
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
  attribute float aSeed;
  attribute float aOutdoor;
  uniform float uTime;
  uniform float uPx;
  uniform float uSizeK;
  uniform float uTwinkle;
  uniform float uWeather;
  uniform vec3 uFocus;
  uniform float uFocusR;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = 1.0 - uTwinkle * 0.28 * (0.5 + 0.5 * sin(uTime * 1.7 + aSeed * 40.0));
    float inFocus = 1.0 - smoothstep(uFocusR * 0.85, uFocusR * 1.25, distance(position.xz, uFocus.xz));
    float wet = aOutdoor * uWeather * inFocus;
    vAlpha = tw * (1.0 - 0.6 * wet);
    vColor = aColor;
    gl_PointSize = aSize * uPx * uSizeK / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const DOT_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float halo = smoothstep(0.5, 0.0, d);
    float core = smoothstep(0.2, 0.0, d);
    vec3 col = vColor * (halo * 0.55) + mix(vColor, vec3(1.0), 0.55) * core;
    gl_FragColor = vec4(col * vAlpha * uOpacity, 1.0);
  }
`;

const GONE_VERT = /* glsl */ `
  attribute float aSeed;
  uniform float uRemove;
  uniform float uPx;
  uniform float uSizeK;
  uniform float uTime;
  varying float vRed;
  varying float vAlpha;
  void main() {
    float local = clamp((uRemove - aSeed * 0.25) / 0.75, 0.0, 1.0);
    float red = smoothstep(0.0, 0.25, local);
    float fall = smoothstep(0.38, 1.0, local);
    vec3 p = position;
    p.y -= fall * fall * 7.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float pulse = 1.0 + red * (1.0 - fall) * (1.2 + 0.35 * sin(uTime * 6.0 + aSeed * 30.0));
    vRed = red;
    vAlpha = 1.0 - fall;
    gl_PointSize = 3.2 * pulse * uPx * uSizeK / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const GONE_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vRed;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float halo = smoothstep(0.5, 0.0, d);
    float core = smoothstep(0.16, 0.0, d);
    float ring = smoothstep(0.045, 0.0, abs(d - 0.36)) * vRed;
    vec3 base = vec3(0.85, 0.9, 1.0);
    vec3 red = vec3(1.0, 0.16, 0.24);
    vec3 col = mix(base, red, vRed);
    vec3 outc = col * halo * (0.35 + 0.5 * vRed) + mix(col, vec3(1.0, 0.75, 0.75), 0.35) * core * 1.4 + red * ring * 0.9;
    gl_FragColor = vec4(outc * vAlpha * uOpacity, 1.0);
  }
`;

const PILLAR_VERT = /* glsl */ `
  attribute float aH;
  attribute vec3 aColor;
  attribute float aDelay;
  attribute float aOutdoor;
  uniform float uRise;
  uniform float uWeather;
  uniform vec3 uFocus;
  uniform float uFocusR;
  varying vec3 vColor;
  varying float vY;
  varying float vShade;
  varying float vWet;
  void main() {
    float r = clamp((uRise - aDelay) / 0.65, 0.0, 1.0);
    r = 1.0 - pow(1.0 - r, 3.0);
    vec4 base = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float inFocus = 1.0 - smoothstep(uFocusR * 0.85, uFocusR * 1.25, distance(base.xz, uFocus.xz));
    float wet = aOutdoor * uWeather * inFocus;
    float dry = (1.0 - aOutdoor) * uWeather * inFocus;
    vWet = wet;
    vec3 p = position;
    p.y *= max(aH * r * (1.0 - 0.55 * wet + 0.18 * dry), 0.0005);
    vY = position.y;
    vShade = normal.y > 0.5 ? 1.25 : (0.62 + 0.38 * abs(normal.x));
    vColor = aColor;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
  }
`;
const PILLAR_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vY;
  varying float vShade;
  varying float vWet;
  void main() {
    float g = 0.18 + 0.82 * vY;
    vec3 col = vColor * g * vShade + vec3(1.0) * pow(vY, 10.0) * 0.55;
    float a = (0.42 + 0.48 * vY) * (1.0 - 0.55 * vWet);
    gl_FragColor = vec4(col * a * uOpacity, 1.0);
  }
`;

const SKIRT_VERT = /* glsl */ `
  attribute float aV;
  varying float vV;
  void main() {
    vV = aV;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKIRT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vV;
  void main() {
    float a = pow(vV, 2.4) * 0.5 * uOpacity;
    gl_FragColor = vec4(uColor * a, 1.0);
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
// At night: the dark sea with its faint grid. At sunset: moving water that
// mirrors the sky, with the sun's path glittering on it.
const OCEAN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSun;
  uniform float uSunVis;
  uniform vec3 uSunDir;
  varying vec3 vW;
  ${SKY_GLSL}
  float line(float v, float w) {
    float f = abs(fract(v) - 0.5);
    return smoothstep(w, 0.0, 0.5 - f);
  }
  void main() {
    vec2 xz = vW.xz;
    float r = length(xz * vec2(0.9, 0.8));
    float fade = 1.0 - smoothstep(25.0, 120.0, r);
    vec2 g = xz / 8.0;
    float grid = max(line(g.x, 0.018), line(g.y, 0.018)) * 0.09;
    float glow = exp(-r * r / 2600.0) * 0.55;
    float wave = 0.5 + 0.5 * sin(r * 0.35 - uTime * 0.6);
    vec3 bg = vec3(0.012, 0.024, 0.047);
    vec3 night = bg + (vec3(0.02, 0.06, 0.12) * glow * (0.8 + 0.2 * wave) + vec3(0.18, 0.55, 0.85) * grid * fade) * fade;

    vec3 sun = normalize(uSunDir);
    vec3 v = normalize(vW - cameraPosition);
    // Gentle swell; ripples fade with distance so they never shimmer into a grid.
    float dist0 = length(vW.xz - cameraPosition.xz);
    float detail = 1.0 / (1.0 + dist0 * 0.03);
    float w1 = sin(xz.x * 0.31 + xz.y * 0.12 + uTime * 0.9) * 0.6 + sin(xz.y * 0.43 - xz.x * 0.2 - uTime * 0.7) * 0.4;
    float w2 = sin(xz.x * 1.7 + xz.y * 1.1 + uTime * 1.8) * sin(xz.y * 1.3 - uTime * 1.3);
    vec3 n = normalize(vec3((w1 * 0.035 + w2 * 0.02) * detail, 1.0, (w2 * 0.025 - w1 * 0.02) * detail));
    vec3 rr = reflect(v, n);
    rr.y = abs(rr.y);
    vec3 sky = sunsetSky(rr, sun);
    float fres = 0.12 + 0.6 * pow(1.0 - max(dot(-v, n), 0.0), 4.0);
    vec3 col = mix(vec3(0.07, 0.035, 0.15), sky, fres);
    float sd = max(dot(rr, sun), 0.0);
    col += vec3(1.2, 0.75, 0.38) * (pow(sd, 900.0) * 1.4 + pow(sd, 60.0) * 0.12) * uSunVis;
    float dist = length(vW.xz - cameraPosition.xz);
    col = mix(col, sunsetSky(normalize(vec3(v.x, 0.002, v.z)), sun) * 0.9, smoothstep(220.0, 860.0, dist));
    gl_FragColor = vec4(mix(night, col, uSun), 1.0);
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
    float y = mod(position.y - uTime * 15.0 * (0.8 + 0.4 * aSeed), h);
    vec3 p = vec3(position.x + uFocus.x - aEnd * 0.12, y + aEnd * 0.75, position.z + uFocus.z);
    vA = smoothstep(0.0, 2.5, y) * (1.0 - smoothstep(h - 3.0, h, y));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const RAIN_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vA;
  void main() {
    gl_FragColor = vec4(vec3(0.55, 0.75, 1.0) * vA * uOpacity * 0.55, 1.0);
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
function buildLand(group) {
  const rings = floridaRings();
  const shapes = rings.map((ring) => {
    const shape = new Shape();
    ring.forEach(([lng, lat], i) => {
      const { x, z } = projectLngLat(lng, lat);
      if (i === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    return shape;
  });
  const geo = new ExtrudeGeometry(shapes, { depth: LAND_TOP + 0.6, bevelEnabled: false, curveSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.6, 0);
  const landMat = new MeshStandardMaterial({ color: 0x0d1a2c, roughness: 0.92, metalness: 0.05, emissive: 0x050d18, envMapIntensity: 0.12 });
  const land = new Mesh(geo, landMat);
  group.add(land);

  const edgeMat = new LineBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false });
  const skirtMat = additive({
    vertexShader: SKIRT_VERT,
    fragmentShader: SKIRT_FRAG,
    side: DoubleSide,
    uniforms: { uColor: { value: new Color(0x2fb7ff) }, uOpacity: { value: 1 } },
  });
  for (const ring of rings) {
    const pts = ring.map(([lng, lat]) => {
      const { x, z } = projectLngLat(lng, lat);
      return [x, z];
    });
    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute("position", new BufferAttribute(new Float32Array(pts.flatMap(([x, z]) => [x, LAND_TOP + 0.01, z])), 3));
    group.add(new LineLoop(lineGeo, edgeMat));

    // The glowing coastal skirt: a ribbon hanging from the coast into the sea.
    const n = pts.length;
    const pos = new Float32Array((n + 1) * 2 * 3);
    const v = new Float32Array((n + 1) * 2);
    for (let i = 0; i <= n; i += 1) {
      const [x, z] = pts[i % n];
      pos.set([x, LAND_TOP, z, x, -1.4, z], i * 6);
      v.set([1, 0], i * 2);
    }
    const idx = [];
    for (let i = 0; i < n; i += 1) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const skirtGeo = new BufferGeometry();
    skirtGeo.setAttribute("position", new BufferAttribute(pos, 3));
    skirtGeo.setAttribute("aV", new BufferAttribute(v, 1));
    skirtGeo.setIndex(idx);
    group.add(new Mesh(skirtGeo, skirtMat));
  }
  return { edgeMat, skirtMat, landMat };
}

function buildOcean(group, sunU) {
  const geo = new PlaneGeometry(1800, 1800, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSun: sunU.uSun, uSunVis: sunU.uSunVis, uSunDir: sunU.uSunDir },
  });
  const mesh = new Mesh(geo, mat);
  mesh.position.y = -1.4;
  mesh.renderOrder = -1;
  group.add(mesh);
  return mat;
}

function buildDots(group, cells, common) {
  const n = cells.length;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const seed = new Float32Array(n);
  const outdoor = new Float32Array(n);
  const white = new Color(0xffffff);
  const palette = HIW_CATEGORIES.map((c) => new Color(c.color));
  cells.forEach((c, i) => {
    pos.set([c.x, DOT_Y, c.z], i * 3);
    const k = palette[c.cat].clone().lerp(white, 0.18);
    col.set([k.r, k.g, k.b], i * 3);
    size[i] = 1.5 + Math.log2(1 + c.n) * 0.7;
    seed[i] = hashSeed(i);
    outdoor[i] = HIW_OUTDOOR.has(c.cat) ? 1 : 0;
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new BufferAttribute(col, 3));
  geo.setAttribute("aSize", new BufferAttribute(size, 1));
  geo.setAttribute("aSeed", new BufferAttribute(seed, 1));
  geo.setAttribute("aOutdoor", new BufferAttribute(outdoor, 1));
  const mat = additive({
    vertexShader: DOT_VERT,
    fragmentShader: DOT_FRAG,
    uniforms: { ...common, uOpacity: { value: 1 } },
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);
  return mat;
}

function buildGone(group, removed, common) {
  if (!removed.length) return null;
  const pos = new Float32Array(removed.length * 3);
  const seed = new Float32Array(removed.length);
  removed.forEach((r, i) => {
    pos.set([r.x, DOT_Y + 0.02, r.z], i * 3);
    seed[i] = hashSeed(i + 9000);
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new BufferAttribute(seed, 1));
  const mat = additive({
    vertexShader: GONE_VERT,
    fragmentShader: GONE_FRAG,
    uniforms: { uTime: common.uTime, uPx: common.uPx, uSizeK: common.uSizeK, uRemove: { value: 0 }, uOpacity: { value: 1 } },
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);
  return mat;
}

function buildPillars(group, cells, common) {
  const tall = cells.filter((c) => pillarHeight(c.score) > 0);
  if (!tall.length) return null;
  const geo = new BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const n = tall.length;
  const h = new Float32Array(n);
  const col = new Float32Array(n * 3);
  const delay = new Float32Array(n);
  const outdoor = new Float32Array(n);
  const palette = HIW_CATEGORIES.map((c) => new Color(c.color));
  const mat = additive({
    vertexShader: PILLAR_VERT,
    fragmentShader: PILLAR_FRAG,
    uniforms: { uRise: { value: 0 }, uOpacity: { value: 1 }, uWeather: common.uWeather, uFocus: common.uFocus, uFocusR: common.uFocusR },
  });
  const mesh = new InstancedMesh(geo, mat, n);
  const m = new Matrix4();
  const w = 0.15;
  tall.forEach((c, i) => {
    m.makeScale(w, 1, w);
    m.setPosition(c.x, DOT_Y, c.z);
    mesh.setMatrixAt(i, m);
    h[i] = pillarHeight(c.score);
    const k = palette[c.cat];
    col.set([k.r, k.g, k.b], i * 3);
    // Taller pillars rise first, so the best of Florida leads the eye.
    delay[i] = 0.35 * (1 - h[i] / 8) * 0.7 + hashSeed(i + 4000) * 0.1;
    outdoor[i] = HIW_OUTDOOR.has(c.cat) ? 1 : 0;
  });
  geo.setAttribute("aH", new InstancedBufferAttribute(h, 1));
  geo.setAttribute("aColor", new InstancedBufferAttribute(col, 3));
  geo.setAttribute("aDelay", new InstancedBufferAttribute(delay, 1));
  geo.setAttribute("aOutdoor", new InstancedBufferAttribute(outdoor, 1));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  group.add(mesh);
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

// The last pass: a touch of lens fringing, vignette and film grain, plus a
// white flash for the big moments (a launch, a gator snap).
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.3 }, uCA: { value: 0.6 }, uGrain: { value: 0.035 }, uTime: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVig;
    uniform float uCA;
    uniform float uGrain;
    uniform float uTime;
    uniform float uFlash;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 off = d * r2 * uCA * 0.02;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv - off).b;
      c *= 1.0 - uVig * smoothstep(0.08, 0.5, r2);
      float n = fract(sin(dot(vUv * vec2(1873.1, 937.7) + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
      c += (n - 0.5) * uGrain;
      c += vec3(1.0, 0.92, 0.85) * uFlash;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

// ── Camera keyframes ─────────────────────────────────────────────────────────
// [target x, z, distance, pitch deg, yaw deg]; yaw 0 = camera south, looking north.
function keyframes(focus, portrait) {
  if (portrait) {
    return [
      [12, 2, 118, 56, -4],
      [12, 0, 112, 64, 4],
      [8, -4, 110, 54, 12],
      [12, 4, 112, 34, -10],
      [focus.x, focus.z, 36, 40, -28],
      [focus.x, focus.z, Math.max(22, focus.spread * 5.2), 54, 4],
      [focus.x, focus.z, Math.max(28, focus.spread * 6), 60, 24],
    ];
  }
  return [
    [6, 4, 100, 44, -14],
    [4, 0, 98, 58, 0],
    [0, -4, 92, 50, 14],
    [4, 4, 94, 30, -22],
    [focus.x, focus.z, 30, 38, -36],
    [focus.x, focus.z, Math.max(18, focus.spread * 4), 52, 6],
    [focus.x, focus.z, Math.max(24, focus.spread * 4.8), 58, 30],
  ];
}

// ── The scene ────────────────────────────────────────────────────────────────
export function createHiwScene({ canvas, data, reducedMotion = false, lowPower = false, onFrame }) {
  const renderer = new WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x03060c, 1);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.3, 1200);

  // The sun: low in the west for the show, gone below the sea by nightfall.
  const sunU = { uSunDir: { value: new Vector3(-0.99, 0.09, -0.12).normalize() }, uSun: { value: 1 }, uSunVis: { value: 1 } };
  const sky = buildSky(sunU);
  scene.add(sky);
  // The sunset, baked once into the reflections every glossy icon wears.
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(skyEnvScene(sunU), 0.02, 0.5, 600);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const root = new Group();
  scene.add(root);
  const landGroup = new Group();
  root.add(landGroup);
  const hemi = new HemisphereLight(0x8fb8ff, 0x070b14, 1.1);
  scene.add(hemi);
  const sunLight = new DirectionalLight(0xffd2a1, 1.4);
  sunLight.position.set(-40, 60, 30);
  scene.add(sunLight);
  // A cool fill from the east, so faces turned to the camera are never black.
  const fill = new DirectionalLight(0x8aa6ff, 0);
  fill.position.set(60, 30, 10);
  scene.add(fill);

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
    uTwinkle: { value: reducedMotion ? 0 : 1 },
    uWeather: { value: 0 },
    uFocus: { value: new Vector3(focusPt.x, 0, focusPt.z) },
    uFocusR: { value: HIW_FOCUS.radiusDeg * 10 * 1.4 },
  };

  const oceanMat = buildOcean(root, sunU);
  const { edgeMat, skirtMat, landMat } = buildLand(landGroup);
  const show = createFloridaShow({ root, landGroup, sunUniforms: sunU, common, lowPower, reducedMotion });

  // Glow (bloom) and the grade, drawn in display colours so the hand-tuned
  // shader colours above look exactly as they did without it.
  let composer = null, bloom = null, grade = null;
  try {
    const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    rt.texture.colorSpace = SRGBColorSpace;
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new Vector2(256, 256), 0.6, 0.55, 0.82);
    composer.addPass(bloom);
    grade = new ShaderPass(GradeShader);
    composer.addPass(grade);
  } catch {
    composer = null;
  }
  let slowFrames = 0;
  const dotMat = buildDots(root, cells, common);
  const goneMat = buildGone(root, data.removed, common);
  const pillarMat = buildPillars(root, cells, common);
  const rain = buildRain(root, common, lowPower ? 450 : 900);
  const plan = buildPlan(root, stops);

  const cityAnchors = [
    ...STATE_CITIES.map(([name, lat, lng]) => ({ id: "s:" + name, name, group: "state", ...projectLngLat(lng, lat) })),
    ...FOCUS_CITIES.map(([name, lat, lng]) => ({ id: "f:" + name, name, group: "focus", ...projectLngLat(lng, lat) })),
  ];

  let width = 1, height = 1, portrait = false, wide = false;
  let target = 0, shown = 0;
  let pointerX = 0, pointerY = 0, px = 0, py = 0;
  let raf = 0, running = false, last = 0, time = 0;
  let disposed = false;
  let frames = 0;
  let lastShake = 0;
  let degraded = false;
  const tmp = new Vector3();
  const camTarget = new Vector3();

  function resize(w, h) {
    width = Math.max(1, Math.round(w));
    height = Math.max(1, Math.round(h));
    portrait = width / height < 0.85;
    wide = width >= 960;
    const dpr = Math.min(window.devicePixelRatio || 1, degraded ? 1 : lowPower ? 1.5 : portrait ? 1.75 : 1.6);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    common.uPx.value = dpr;
    common.uSizeK.value = portrait ? 150 : 120;
    camera.fov = portrait ? 46 : 38;
    camera.aspect = width / height;
    // Desktop: the words sit on the left, so the map moves right. Phone: the
    // words sit low, so the map moves up.
    if (wide) camera.setViewOffset(width, height, -width * 0.13, 0, width, height);
    else if (portrait) camera.setViewOffset(width, height, 0, height * 0.13, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
    }
    if (!running) renderFrame(0);
  }

  function keyAt(p) {
    const sk = showKeyframes(portrait);
    const data = keyframes(focusPt, portrait);
    let a, b, f, lift = 0;
    if (p < SHOW_LAST_BEAT) {
      // The Florida show: swoop low from icon to icon.
      const i = Math.min(SHOW_LAST_BEAT - 1, Math.floor(p));
      f = smooth(clamp01(p - i));
      a = sk[i];
      b = sk[i + 1];
      const travel = Math.hypot(b[0] - a[0], b[1] - a[1]);
      lift = Math.sin(f * Math.PI) * Math.min(42, travel * 0.6);
    } else if (p < SHOW_LAST_BEAT + 1) {
      // Nightfall: pull up and away to the whole state.
      f = smooth(clamp01(p - SHOW_LAST_BEAT));
      a = sk[SHOW_LAST_BEAT];
      b = data[1];
    } else {
      const q = p - DATA_OFFSET;
      const i = Math.min(data.length - 2, Math.floor(q));
      f = smooth(clamp01(q - i));
      a = data[i];
      b = data[i + 1];
      // A gentle lift mid-flight on the long state-to-city move reads as a flight.
      if (i === 3) lift = Math.sin(f * Math.PI) * 18;
    }
    const k = a.map((v, j) => lerp(v, b[j], f));
    return { k, lift };
  }

  const camRight = new Vector3();
  const camUp = new Vector3();
  function cameraAt(p, t, shake = 0) {
    const { k, lift } = keyAt(p);
    const drift = reducedMotion ? 0 : Math.sin(t * 0.09) * 4;
    const yaw = (k[4] + drift + px * 4) * DEG;
    const pitch = Math.max(6, Math.min(80, k[3] + py * 3 + lift * 0.3)) * DEG;
    const dist = k[2] + lift;
    camTarget.set(k[0], 0, k[1]);
    camera.position.set(
      camTarget.x + dist * Math.cos(pitch) * Math.sin(yaw),
      dist * Math.sin(pitch),
      camTarget.z + dist * Math.cos(pitch) * Math.cos(yaw),
    );
    camera.lookAt(camTarget);
    if (shake > 0.002) {
      camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      const s = shake * Math.min(1.2, dist * 0.04);
      camera.position.addScaledVector(camRight, Math.sin(t * 71) * s).addScaledVector(camUp, Math.sin(t * 89 + 1) * s * 0.8);
    }
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
  }

  function project(x, y, z) {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height, front: tmp.z < 1 };
  }

  const cSunsetLand = new Color(0x3f8a62), cNightLand = new Color(0x0d1a2c);
  const cSunsetEmis = new Color(0x1c0c14), cNightEmis = new Color(0x050d18);
  const cSunsetEdge = new Color(0xffd28a), cNightEdge = new Color(0x7fd8ff);
  const cSunsetSkirt = new Color(0xff6f9c), cNightSkirt = new Color(0x2fb7ff);
  const cHemiSkyS = new Color(0xffa0c0), cHemiSkyN = new Color(0x8fb8ff);
  const cHemiGrS = new Color(0x2a2a52), cHemiGrN = new Color(0x070b14);
  const cSunS = new Color(0xffa060), cSunN = new Color(0xffd2a1);
  const sunPosNight = new Vector3(-40, 60, 30);

  // Sunset to night, and the lights and paint that follow it.
  function lighting(p) {
    const night = ramp(p, SHOW_LAST_BEAT + 0.15, SHOW_LAST_BEAT + 0.95);
    const day = 1 - night;
    const elev = (lerp(5.5, 1.4, ramp(p, SHOW_LAST_BEAT - 0.6, SHOW_LAST_BEAT)) - 8 * ramp(p, SHOW_LAST_BEAT, SHOW_LAST_BEAT + 0.7)) * DEG;
    sunU.uSunDir.value.set(-0.99 * Math.cos(elev), Math.sin(elev), -0.12 * Math.cos(elev)).normalize();
    sunU.uSun.value = day;
    sunU.uSunVis.value = 1 - ramp(p, SHOW_LAST_BEAT + 0.45, SHOW_LAST_BEAT + 0.8);
    landMat.color.lerpColors(cNightLand, cSunsetLand, day);
    landMat.emissive.lerpColors(cNightEmis, cSunsetEmis, day);
    edgeMat.color.lerpColors(cNightEdge, cSunsetEdge, day);
    skirtMat.uniforms.uColor.value.lerpColors(cNightSkirt, cSunsetSkirt, day);
    hemi.color.lerpColors(cHemiSkyN, cHemiSkyS, day);
    hemi.groundColor.lerpColors(cHemiGrN, cHemiGrS, day);
    hemi.intensity = lerp(1.1, 1.25, day);
    sunLight.color.lerpColors(cSunN, cSunS, day);
    sunLight.intensity = lerp(1.4, 2.6, day);
    sunLight.position.copy(sunU.uSunDir.value).multiplyScalar(100).lerp(sunPosNight, night);
    fill.intensity = 1.3 * day;
    if (bloom) {
      bloom.strength = lerp(0.62, 0.42, day);
      bloom.threshold = lerp(0.62, 0.93, day);
      bloom.radius = 0.55;
    }
    if (grade) grade.uniforms.uVig.value = lerp(0.25, 0.42, day);
    return night;
  }

  function update(pIn, t) {
    common.uTime.value = t;
    oceanMat.uniforms.uTime.value = t;
    const night = lighting(pIn);
    // The data story's own clock: 1 at the first chapter, as before.
    const p = Math.max(0, pIn - DATA_OFFSET);

    const remove = ramp(p, 1.35, 2.75);
    const rise = ramp(p, 2.2, 3.05);
    const weather = ramp(p, 3.35, 3.95) * (1 - ramp(p, 4.45, 4.95));
    const route = ramp(p, 4.3, 5.0);
    const vote = ramp(p, 5.25, 5.9);

    common.uWeather.value = weather;
    // While the day plan draws, everything else steps back so the route reads.
    const planFocus = ramp(p, 4.2, 4.7);
    // While closed places turn red, the live map steps back so they read.
    const clearing = ramp(p, 1.3, 1.8) * (1 - ramp(p, 2.35, 2.8));
    dotMat.uniforms.uOpacity.value = night * (1 - 0.45 * rise) * (1 - 0.5 * planFocus) * (1 - 0.55 * clearing);
    if (goneMat) {
      goneMat.uniforms.uRemove.value = remove;
      goneMat.uniforms.uOpacity.value = night;
    }
    if (pillarMat) {
      pillarMat.uniforms.uRise.value = rise;
      pillarMat.uniforms.uOpacity.value = night * (1 - 0.8 * planFocus);
    }
    rain.mat.uniforms.uOpacity.value = weather;
    rain.lines.visible = weather > 0.001;
    edgeMat.opacity = lerp(0.85, 0.55, night) - 0.2 * weather;
    skirtMat.uniforms.uOpacity.value = lerp(0.7, 1, night) - 0.4 * weather;

    const labels = [];
    const stateA = night * (1 - ramp(p, 3.3, 3.8));
    const focusA = ramp(p, 3.6, 4.0) * (1 - ramp(p, 4.15, 4.4));
    for (const c of cityAnchors) {
      const a = c.group === "state" ? stateA : focusA;
      if (a <= 0.01) continue;
      const s = project(c.x, DOT_Y + 0.3, c.z);
      const low = portrait ? 1 - ramp(s.y / height, 0.5, 0.58) : 1;
      if (s.front && a * low > 0.01) labels.push({ id: c.id, kind: "city", text: c.name, x: s.x, y: s.y, a: a * low });
    }

    if (plan) {
      plan.routeMat.uniforms.uDraw.value = route;
      plan.routeMat.uniforms.uOpacity.value = route > 0 ? 1 : 0;
      plan.markers.forEach((m, i) => {
        const on = ramp(p, 4.25 + i * 0.22, 4.45 + i * 0.22);
        const pulse = reducedMotion ? 1 : 1 + 0.12 * Math.sin(t * 3 + i);
        m.ring.material.uniforms.uOpacity.value = on;
        m.ring.scale.setScalar(pulse);
        const lunchWin = i === 1 ? vote : 0;
        m.halo.material.uniforms.uOpacity.value = on * (0.35 + 0.65 * lunchWin);
        m.halo.scale.setScalar(1 + (reducedMotion ? 0 : (t * 0.8 + i * 0.3) % 1) * (0.6 + lunchWin));
        if (on > 0.02) {
          const s = project(plan.pts[i].x, plan.pts[i].y + 0.4, plan.pts[i].z);
          labels.push({ id: "stop" + i, kind: "stop", text: stops[i].label, sub: stops[i].kind, x: s.x, y: s.y, a: on * (1 - 0.75 * vote * (i === 1 ? 0 : 1)) });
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
        labels.push({ id: "vote", kind: "vote", text: "3 of 3 friends picked lunch", x: s.x, y: s.y, a: ramp(vote, 0.85, 1) });
      }
    }
    return labels;
  }

  function renderFrame(dt) {
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.2);
    shown += (target - shown) * k;
    if (Math.abs(target - shown) < 0.0005) shown = target;
    px += (pointerX - px) * (1 - Math.exp(-dt * 3));
    py += (pointerY - py) * (1 - Math.exp(-dt * 3));
    cameraAt(shown, time, lastShake);
    const labels = update(shown, time);
    const sh = show.update({ p: shown, t: time, dt, camera });
    lastShake = sh.shake;
    const toPx = (nx, ny) => [(nx * 0.5 + 0.5) * width, (-ny * 0.5 + 0.5) * height];
    const pins = sh.pins.map((q) => {
      const [x, y] = toPx(q.nx, q.ny);
      const [lx, ly] = toPx(q.lx, q.ly);
      return { key: q.key, name: q.name, x, y, lx, ly, front: q.front, a: q.a };
    });
    // Pin names float over the map in the opening.
    const nameA = 1 - ramp(shown, 0.3, 0.65);
    if (nameA > 0.01) {
      for (const q of pins) {
        if (q.front && q.a > 0.6) labels.push({ id: "pin:" + q.key, kind: "icon", text: q.name, x: q.lx, y: q.ly, a: nameA * (q.a - 0.6) / 0.4 });
      }
    }
    if (composer) {
      grade.uniforms.uTime.value = time;
      grade.uniforms.uFlash.value = sh.flash;
      grade.uniforms.uCA.value = 0.6 + sh.shake * 4;
      composer.render(dt);
    } else {
      renderer.render(scene, camera);
    }
    frames += 1;
    // A phone that can't keep up loses the glow and some sharpness, not frames.
    if (running && dt > 0.045) slowFrames += 1;
    else slowFrames = Math.max(0, slowFrames - 2);
    if (slowFrames > 75) {
      slowFrames = 0;
      if (composer) composer = null;
      else if (!degraded) {
        degraded = true;
        resize(width, height);
      }
    }
    if (onFrame) onFrame({ labels, pins, progress: shown, frames });
  }

  function loop(now) {
    if (!running) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    time += reducedMotion ? 0 : dt;
    renderFrame(dt);
    raf = requestAnimationFrame(loop);
  }

  return {
    stops,
    setProgress(p) {
      target = Math.max(0, Math.min(HIW_STEPS - 1, p));
      if (reducedMotion) target = Math.round(target);
      if (!running) renderFrame(1);
    },
    setPointer(x, y) {
      pointerX = x;
      pointerY = y;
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
    renderOnce(p) {
      if (typeof p === "number") target = shown = Math.max(0, Math.min(HIW_STEPS - 1, p));
      renderFrame(0);
    },
    dispose() {
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      envRT.dispose();
      if (composer) composer.dispose();
      renderer.dispose();
    },
  };
}
