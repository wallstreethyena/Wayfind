// app/how-it-works/hiwShow.js: the 3D half of the "Only in Florida" opening.
//
// A crafted model of Florida at golden hour, always north up, with a small
// brass marker on each of six real Florida moments. The camera stays above the
// whole state and leans gently toward each moment in turn; HowItWorksStage
// lifts that moment's film out of its marker, and settles it back afterwards.
// Nothing bursts, shakes or flashes. Night then falls and the real Wayfind map
// (hiwScene.js) lights up.
//
// Markers stand where the moments really are (public coordinates): Cape
// Canaveral, Crystal River, Weeki Wachee, the Everglades, Hialeah (Miami),
// Key West.
import {
  BackSide,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { inKeys, projectLngLat } from "../../lib/howItWorksMap.js";

export const SHOW_LAST_BEAT = 6; // Key West; 7 is the first data chapter.

const LAND_TOP = 0.5;
export const KEYS_TOP = -0.95; // the Keys sit low in the water (inKeys)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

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


// ── Where the markers stand ──────────────────────────────────────────────────
export const SPOTS = {
  rocket: { lat: 28.58, lng: -80.65, name: "Space Coast", side: 1 },
  manatee: { lat: 28.89, lng: -82.63, name: "Crystal River", side: -1 },
  mermaid: { lat: 28.52, lng: -82.57, name: "Weeki Wachee", side: -1 },
  gator: { lat: 25.8, lng: -80.85, name: "Everglades", side: -1 },
  flamingos: { lat: 25.86, lng: -80.28, name: "Miami", side: 1 },
  keywest: { lat: 24.555, lng: -81.795, name: "Key West", side: -1 },
};

function spot(key) {
  const s = SPOTS[key];
  return projectLngLat(s.lng, s.lat);
}

// [target x, z, distance, pitch deg, yaw deg]. Yaw 0 puts the camera south of
// the state looking north, so Florida always reads the way a map does. Each
// beat only leans toward its marker; the camera never drops into the land.
// `far` is the distance that fits the whole state on this screen (fitDistance).
export function fitDistance(portrait, aspect) {
  return portrait ? 74 / (0.849 * aspect) : 112 * Math.max(1, 1.6 / aspect);
}

export function showKeyframes(portrait, far) {
  const center = portrait ? [1, 4] : [2, 5];
  const lean = 0.5;
  const beat = (key, yaw) => {
    const s = spot(key);
    return [
      center[0] + (s.x - center[0]) * lean,
      center[1] + (s.z - center[1]) * lean,
      far * 0.72,
      45,
      yaw,
    ];
  };
  return [
    [...center, far, portrait ? 50 : 44, -4],
    beat("rocket", 5),
    beat("manatee", -4),
    beat("mermaid", -5),
    beat("gator", 0),
    beat("flamingos", 4),
    beat("keywest", -2),
  ];
}

// ── The markers ──────────────────────────────────────────────────────────────
export function createFloridaShow({ root }) {
  const group = new Group();
  root.add(group);
  const headGeo = new SphereGeometry(0.62, 24, 16);
  const stemGeo = new CylinderGeometry(0.09, 0.13, 1.9, 12);
  stemGeo.translate(0, 0.95, 0);
  const stemMat = new MeshStandardMaterial({ color: 0xc79a55, roughness: 0.35, metalness: 0.7 });
  const markers = Object.keys(SPOTS).map((key) => {
    const s = spot(key);
    const g = new Group();
    const top = inKeys(SPOTS[key].lat, SPOTS[key].lng) ? KEYS_TOP : LAND_TOP;
    g.position.set(s.x, top, s.z);
    const mat = new MeshStandardMaterial({ color: 0xf0bd6a, emissive: 0xff9a4a, emissiveIntensity: 0.15, roughness: 0.3, metalness: 0.5 });
    const head = new Mesh(headGeo, mat);
    head.position.y = 2.2;
    g.add(new Mesh(stemGeo, stemMat), head);
    group.add(g);
    return { key, group: g, mat };
  });
  const tmp = new Vector3();

  // p: where the camera is, in beats. Pure: the same p always looks the same.
  function update({ p, camera }) {
    const away = clamp01((p - SHOW_LAST_BEAT - 0.3) / 0.4);
    group.visible = away < 1;
    return markers.map((m, i) => {
      const near = clamp01(1 - Math.abs(p - (i + 1)) / 0.7);
      m.mat.emissiveIntensity = 0.15 + 0.85 * near;
      m.group.scale.setScalar(Math.max(0.001, 1 - away));
      tmp.set(m.group.position.x, m.group.position.y + 2.2, m.group.position.z).project(camera);
      return { key: m.key, name: SPOTS[m.key].name, side: SPOTS[m.key].side, nx: tmp.x, ny: tmp.y, front: tmp.z < 1, a: 1 - away };
    });
  }

  return { update, group };
}
