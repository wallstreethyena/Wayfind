// app/how-it-works/hiwShow.js: the 3D half of the "Only in Florida" opening.
//
// Owner ask 2026-12-25: "more like in your face animation ... things jump out
// of the map and at you", then "need to be more movie and realistic like". So
// the opening is a sunset Florida that rises out of the sea with six glowing
// pins on six real Florida moments; when a moment's beat arrives the camera
// swoops in, the pin erupts, and HowItWorksStage bursts that moment's film
// (a realistic generated clip) out of the pin and across the screen. Night then
// falls and the real Wayfind map (hiwScene.js) lights up.
//
// Pins stand where the moments really are (public coordinates): Cape Canaveral,
// Crystal River, Weeki Wachee, the Everglades, Hialeah (Miami), Key West.
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { floridaRings } from "../../lib/floridaOutline3d.js";
import { projectLngLat } from "../../lib/howItWorksMap.js";

export const SHOW_LAST_BEAT = 6; // Key West; 7 is the first data chapter.

const LAND_TOP = 0.5;
const DEG = Math.PI / 180;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (p, a, b) => clamp01((p - a) / (b - a));
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function rand(i) {
  const s = Math.sin(i * 91.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
}

// ── The sky, shared by the sky dome, the sea and the reflections ─────────────
export const SKY_GLSL = /* glsl */ `
  vec3 sunsetSky(vec3 d, vec3 sunDir) {
    float e = d.y;
    vec3 zen = vec3(0.09, 0.04, 0.22);
    vec3 up = vec3(0.40, 0.10, 0.44);
    vec3 mid = vec3(1.0, 0.30, 0.47);
    vec3 hor = vec3(1.0, 0.64, 0.32);
    vec3 c = mix(hor, mid, smoothstep(0.0, 0.11, e));
    c = mix(c, up, smoothstep(0.08, 0.34, e));
    c = mix(c, zen, smoothstep(0.3, 0.9, e));
    vec2 a = normalize(d.xz + 1e-5);
    vec2 s = normalize(sunDir.xz + 1e-5);
    float toward = max(dot(a, s), 0.0);
    c += vec3(1.0, 0.5, 0.22) * pow(toward, 5.0) * 0.38 * (1.0 - smoothstep(0.0, 0.4, e));
    c = mix(c, vec3(0.20, 0.06, 0.22), smoothstep(0.0, -0.1, e));
    return c;
  }
  vec3 nightSky(vec3 d) {
    float e = d.y;
    vec3 c = mix(vec3(0.035, 0.07, 0.13), vec3(0.012, 0.024, 0.047), smoothstep(-0.05, 0.45, e));
    return c;
  }
`;

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uSun;
  uniform float uSunVis;
  varying vec3 vDir;
  ${SKY_GLSL}
  float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    vec3 sun = normalize(uSunDir);
    vec3 c = mix(nightSky(d), sunsetSky(d, sun), uSun);
    float ang = dot(d, sun);
    float disk = smoothstep(0.99935, 0.99952, ang) * smoothstep(-0.012, 0.004, d.y);
    float halo = pow(max(ang, 0.0), 900.0) * 0.45 + pow(max(ang, 0.0), 40.0) * 0.12;
    c += (vec3(1.25, 0.95, 0.6) * disk + vec3(1.0, 0.5, 0.26) * halo) * uSunVis;
    vec3 g = floor(d * 230.0);
    float star = step(0.9968, hash3(g)) * smoothstep(0.06, 0.35, d.y) * (1.0 - uSun);
    c += vec3(0.75, 0.82, 1.0) * star * 0.7;
    gl_FragColor = vec4(c, 1.0);
  }
`;

export function buildSky(sunUniforms) {
  const geo = new SphereGeometry(300, 48, 24);
  const mat = new ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { uSunDir: sunUniforms.uSunDir, uSun: sunUniforms.uSun, uSunVis: sunUniforms.uSunVis },
  });
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

// A tiny sky scene, rendered once into the reflection map so every glossy
// icon carries the sunset in its paint.
export function skyEnvScene(sunUniforms) {
  const s = new Scene();
  const frozen = {
    uSunDir: { value: sunUniforms.uSunDir.value.clone() },
    uSun: { value: 1 },
    uSunVis: { value: 1 },
  };
  s.add(buildSky(frozen));
  return s;
}

// ── Materials ────────────────────────────────────────────────────────────────
function std(color, o = {}) {
  return new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.04, envMapIntensity: 1.1, ...o });
}

const SPARK_VERT = /* glsl */ `
  attribute float aBirth;
  attribute vec3 aVel;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPx;
  varying vec3 vColor;
  varying float vA;
  void main() {
    float t = uTime - aBirth;
    float life = 1.25;
    vec3 p = position + aVel * t + vec3(0.0, -6.0, 0.0) * t * t * 0.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float alive = step(0.0, t) * step(t, life);
    vA = alive * (1.0 - t / life);
    vColor = aColor;
    gl_PointSize = alive * 3.2 * uPx * 30.0 / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const SPARK_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor * core * vA * 1.6, 1.0);
  }
`;

const RING_VERT = /* glsl */ `
  void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const RING_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() { gl_FragColor = vec4(uColor * uOpacity, 1.0); }
`;

// ── Particle pools ───────────────────────────────────────────────────────────
function particlePool({ count, vert, frag, uniforms, blending = AdditiveBlending, withColor = false }) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const birth = new Float32Array(count).fill(-1e5);
  geo.setAttribute("position", new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
  geo.setAttribute("aVel", new BufferAttribute(vel, 3).setUsage(DynamicDrawUsage));
  geo.setAttribute("aBirth", new BufferAttribute(birth, 1).setUsage(DynamicDrawUsage));
  let col = null;
  if (withColor) {
    col = new Float32Array(count * 3);
    geo.setAttribute("aColor", new BufferAttribute(col, 3).setUsage(DynamicDrawUsage));
  }
  const mat = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, transparent: true, depthWrite: false, blending });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  let head = 0;
  return {
    points,
    mat,
    emit(p, v, t, c) {
      const i = head;
      head = (head + 1) % count;
      pos.set([p.x, p.y, p.z], i * 3);
      vel.set([v.x, v.y, v.z], i * 3);
      birth[i] = t;
      if (col && c) col.set([c.r, c.g, c.b], i * 3);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aVel.needsUpdate = true;
      geo.attributes.aBirth.needsUpdate = true;
      if (col) geo.attributes.aColor.needsUpdate = true;
    },
  };
}

// Palm trees along the coast: two instanced meshes (trunks, fronds).
function buildPalms(count) {
  const trunkPath = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.06, 0.55, 0), new Vector3(0.2, 1.1, 0), new Vector3(0.34, 1.5, 0)]);
  const trunkGeo = new TubeGeometry(trunkPath, 10, 0.055, 6, false);
  const top = new Vector3(0.34, 1.5, 0);
  const leaves = [];
  for (let i = 0; i < 8; i += 1) {
    const leaf = new PlaneGeometry(1, 0.2, 8, 1);
    leaf.translate(0.5, 0, 0);
    const p = leaf.attributes.position;
    for (let k = 0; k < p.count; k += 1) {
      const x = p.getX(k);
      p.setY(k, p.getY(k) * (1 - 0.75 * x));
      p.setZ(k, -0.42 * x * x - Math.abs(p.getY(k)) * 0.4);
    }
    leaf.rotateX(-Math.PI / 2);
    leaf.rotateZ(0.32);
    leaf.rotateY((i / 8) * Math.PI * 2 + rand(i) * 0.3);
    leaf.translate(top.x, top.y, top.z);
    leaf.computeVertexNormals();
    leaves.push(leaf);
  }
  const frondGeo = mergeGeometries(leaves);
  const trunks = new InstancedMesh(trunkGeo, std(0x7a5a3a, { roughness: 0.9 }), count);
  const fronds = new InstancedMesh(frondGeo, std(0x2e8b4a, { roughness: 0.65, side: DoubleSide }), count);
  trunks.frustumCulled = false;
  fronds.frustumCulled = false;

  // Coastal spots, nudged a little inland so the palms stand on the land.
  const rings = floridaRings();
  const main = rings[0];
  const inside = (lng, lat) => {
    let c = false;
    for (let i = 0, j = main.length - 1; i < main.length; j = i++) {
      const [xi, yi] = main[i], [xj, yj] = main[j];
      if (((yi > lat) !== (yj > lat)) && (lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)) c = !c;
    }
    return c;
  };
  const spots = [];
  const step = Math.max(1, Math.floor(main.length / count));
  for (let i = 0; i < main.length && spots.length < count; i += step) {
    const [lng, lat] = main[i];
    for (let a = 0; a < 8; a += 1) {
      const ang = (a / 8) * Math.PI * 2;
      const lng2 = lng + Math.cos(ang) * 0.11, lat2 = lat + Math.sin(ang) * 0.09;
      if (inside(lng2, lat2)) {
        spots.push(projectLngLat(lng2, lat2));
        break;
      }
    }
  }
  const items = spots.map((s, i) => ({ x: s.x, z: s.z, rot: rand(i + 50) * Math.PI * 2, size: 0.9 + rand(i + 80) * 0.6, delay: rand(i + 120) }));
  return { trunks, fronds, items };
}

// ── Where the icons stand, and what the beats say ────────────────────────────
export const SPOTS = {
  rocket: { lat: 28.57, lng: -80.6, name: "Space Coast" },
  manatee: { lat: 28.89, lng: -82.63, name: "Crystal River" },
  mermaid: { lat: 28.52, lng: -82.57, name: "Weeki Wachee" },
  gator: { lat: 25.8, lng: -80.85, name: "Everglades" },
  flamingos: { lat: 25.86, lng: -80.28, name: "Miami" },
  keywest: { lat: 24.555, lng: -81.795, name: "Key West" },
};
// The beat each icon owns (scroll position), in the order the page tells them.
export const BEATS = { rocket: 1, manatee: 2, mermaid: 3, gator: 4, flamingos: 5, keywest: 6 };

function spot(key) {
  const s = SPOTS[key];
  return projectLngLat(s.lng, s.lat);
}

// [target x, z, distance, pitch deg, yaw deg]. Yaw 90 puts the camera east of
// the target looking west, so every close-up is lit from behind by the sunset.
export function showKeyframes(portrait) {
  const k = portrait ? 1.45 : 1;
  const hero = portrait ? [10, 6, 118, 26, 100] : [2, 0, 86, 24, 100];
  const beat = (key, d, pitch, yaw, ox = 0, oz = 0) => {
    const s = spot(key);
    return [s.x + ox, s.z + oz, d * k, pitch, yaw];
  };
  return [
    hero,
    beat("rocket", 19, 13, 104),
    beat("manatee", 15, 14, 100),
    beat("mermaid", 14, 12, 92),
    beat("gator", 14, 11, 100),
    beat("flamingos", 17, 12, 106),
    beat("keywest", 15, 8, 98),
  ];
}

// ── The show ─────────────────────────────────────────────────────────────────
// The 3D half of the opening: the land rises out of a sunset sea, palms pop up
// along the coast, and a glowing pin marks each of the six Florida moments.
// When a moment's beat arrives the camera swoops in, the pin erupts (sparks,
// shockwave, a shake) and HowItWorksStage bursts that moment's film out of the
// pin, using the screen position this returns.
const BEAM_VERT = /* glsl */ `
  varying float vY;
  void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const BEAM_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vY;
  void main() { gl_FragColor = vec4(uColor * pow(1.0 - vY, 1.6) * uOpacity, 1.0); }
`;

export function createFloridaShow({ root, landGroup, common, lowPower, reducedMotion }) {
  const show = new Group();
  root.add(show);
  const time = { value: 0 };
  const keys = Object.keys(SPOTS);

  // Pins: a glowing head on a stem, a light beam, a halo ring on the ground.
  const pinMat = std(0xff4fa3, { emissive: 0xff2d8a, emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.2 });
  const stemMat = std(0xfff1e0, { emissive: 0xffc58a, emissiveIntensity: 0.6, roughness: 0.3 });
  const pins = keys.map((key) => {
    const s = spot(key);
    const g = new Group();
    g.position.set(s.x, LAND_TOP, s.z);
    const head = new Mesh(new SphereGeometry(0.42, 24, 16), pinMat);
    head.position.y = 2.1;
    const tip = new Mesh(new ConeGeometry(0.3, 1.0, 20), pinMat);
    tip.rotation.x = Math.PI;
    tip.position.y = 1.55;
    const stem = new Mesh(new CylinderGeometry(0.04, 0.04, 1.2, 8), stemMat);
    stem.position.y = 0.6;
    const beamGeo = new CylinderGeometry(0.5, 0.5, 26, 24, 1, true);
    beamGeo.translate(0, 13, 0);
    const beamU = { uColor: { value: new Color(0xff8ac0) }, uOpacity: { value: 0 } };
    const beam = new Mesh(beamGeo, new ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: beamU, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }));
    const haloGeo = new RingGeometry(0.75, 0.95, 48);
    haloGeo.rotateX(-Math.PI / 2);
    const haloU = { uColor: { value: new Color(0xffc46b) }, uOpacity: { value: 0 } };
    const halo = new Mesh(haloGeo, new ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, uniforms: haloU, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }));
    halo.position.y = 0.03;
    g.add(stem, tip, head, beam, halo);
    show.add(g);
    return { key, group: g, head, beamU, haloU, halo };
  });

  const palms = buildPalms(lowPower ? 46 : 84);
  show.add(palms.trunks, palms.fronds);

  const sparks = particlePool({ count: lowPower ? 260 : 520, vert: SPARK_VERT, frag: SPARK_FRAG, withColor: true, uniforms: { uTime: time, uPx: common.uPx } });
  show.add(sparks.points);
  const rings = [];
  for (let i = 0; i < 3; i += 1) {
    const geo = new RingGeometry(0.9, 1.0, 64);
    geo.rotateX(-Math.PI / 2);
    const mat = new ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uColor: { value: new Color(0xffd28a) }, uOpacity: { value: 0 } } });
    const m = new Mesh(geo, mat);
    m.visible = false;
    show.add(m);
    rings.push({ mesh: m, born: -99 });
  }
  let ringHead = 0;
  const palette = [0xffc93c, 0xff8a3d, 0xff4fa3, 0x7fe8ff, 0xffffff].map((c) => new Color(c));
  const v3 = new Vector3();
  function burst(at, power = 1) {
    if (reducedMotion) return;
    const n = Math.round(60 * power);
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const up = 3 + Math.random() * 6 * power;
      const out = 1.5 + Math.random() * 4 * power;
      v3.set(Math.cos(a) * out, up, Math.sin(a) * out);
      sparks.emit(at, v3, time.value, palette[i % palette.length]);
    }
    const r = rings[ringHead];
    ringHead = (ringHead + 1) % rings.length;
    r.mesh.position.set(at.x, LAND_TOP + 0.05, at.z);
    r.born = time.value;
    r.power = power;
    r.mesh.visible = true;
  }

  function stepSpring(s, dt, k = 120, c = 13) {
    if (reducedMotion) {
      s.x = s.target;
      s.v = 0;
      return s.x;
    }
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      s.v += ((s.target - s.x) * k - s.v * c) * h;
      s.x += s.v * h;
    }
    return s.x;
  }
  const spring = () => ({ x: 0, v: 0, target: 0 });
  const land = spring();
  land.x = reducedMotion ? 1 : 0.02;
  const pinAppear = keys.map(() => spring());
  const palmAppear = palms.items.map(() => spring());
  let shake = 0;
  let flash = 0;
  let lastBeat = -1;
  const m4 = new Matrix4();
  const swayM = new Matrix4();
  const tmp = new Vector3();

  function update({ p, t, dt, camera }) {
    time.value = t;
    show.visible = p < SHOW_LAST_BEAT + 1.05;
    land.target = 1;
    landGroup.scale.y = Math.max(0.02, stepSpring(land, dt, 70, 9));
    const night = p > SHOW_LAST_BEAT + 0.55;

    // Beat entry: the pin erupts as its film bursts out.
    const beat = Math.round(p);
    const inBeat = Math.abs(p - beat) < 0.4 && beat >= 1 && beat <= SHOW_LAST_BEAT;
    if (inBeat && beat !== lastBeat) {
      lastBeat = beat;
      const pin = pins[beat - 1];
      burst(pin.group.position, 1.2);
      shake = Math.max(shake, 0.45);
      flash = Math.max(flash, 0.08);
    }
    if (!inBeat) lastBeat = -1;

    const out = [];
    pins.forEach((pin, i) => {
      const s = pinAppear[i];
      s.target = (reducedMotion || t > 1.1 + i * 0.18) && !night ? 1 : 0;
      const prev = s.x;
      stepSpring(s, dt, 150, 11);
      if (!reducedMotion && prev < 0.05 && s.x >= 0.05 && p < 0.6) burst(pin.group.position, 0.5);
      const on = BEATS[pin.key] === beat && inBeat ? 1 : 0;
      const a = Math.max(0.001, s.x);
      pin.group.scale.setScalar(a * (1 + 0.5 * on));
      pin.head.position.y = 2.1 + Math.sin(t * 2.2 + i) * 0.18;
      pin.beamU.uOpacity.value = clamp01(s.x) * (0.35 + 0.65 * on) * (0.85 + 0.15 * Math.sin(t * 5 + i));
      pin.haloU.uOpacity.value = clamp01(s.x) * 0.8 * (1 - ((t * 0.7 + i * 0.17) % 1));
      pin.halo.scale.setScalar(1 + ((t * 0.7 + i * 0.17) % 1) * 2.2);
      tmp.set(pin.group.position.x, LAND_TOP + 2.1 * a, pin.group.position.z).project(camera);
      const nx = tmp.x, ny = tmp.y, front = tmp.z < 1;
      tmp.set(pin.group.position.x, LAND_TOP + 3.0 * a, pin.group.position.z).project(camera);
      out.push({ key: pin.key, name: SPOTS[pin.key].name, nx, ny, lx: tmp.x, ly: tmp.y, front, a: clamp01(s.x) });
    });

    palms.items.forEach((it, i) => {
      palmAppear[i].target = (reducedMotion || t > 0.55 + it.delay * 0.9) && !night ? 1 : 0;
      const sc = Math.max(0.001, stepSpring(palmAppear[i], dt, 140, 10)) * it.size;
      m4.makeRotationY(it.rot);
      m4.multiply(swayM.makeRotationZ(Math.sin(t * 1.1 + it.delay * 9) * 0.04));
      m4.scale(tmp.set(sc, sc, sc));
      m4.setPosition(it.x, LAND_TOP, it.z);
      palms.trunks.setMatrixAt(i, m4);
      palms.fronds.setMatrixAt(i, m4);
    });
    palms.trunks.instanceMatrix.needsUpdate = true;
    palms.fronds.instanceMatrix.needsUpdate = true;

    for (const r of rings) {
      if (!r.mesh.visible) continue;
      const age = (t - r.born) / 0.9;
      if (age > 1) {
        r.mesh.visible = false;
        continue;
      }
      r.mesh.scale.setScalar(0.4 + age * 6 * (r.power || 1));
      r.mesh.material.uniforms.uOpacity.value = (1 - age) * 0.9;
    }

    shake *= Math.exp(-dt * 4.5);
    flash *= Math.exp(-dt * 6);
    if (reducedMotion) shake = flash = 0;
    return { pins: out, shake, flash };
  }

  return { update, group: show };
}
