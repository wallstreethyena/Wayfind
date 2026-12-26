// app/how-it-works/hiwTerrain.js: paints the crafted land and shore of the
// Florida model on /how-it-works, once, before the first frame.
//
// The light is worked out here and baked into one picture, so the model looks
// carved and lit while the phone only has to draw a flat texture.
//   RGB   = the land's paint: sand at the coast, greens inland, soft relief
//   alpha = how close a point is to land (0 far out at sea, 1 well inland),
//           which the sea uses for its shallow water and the model's shadow
//
// The coastline is real (lib/floridaOutline3d.js). The relief is decoration:
// Florida is nearly flat, and nothing on the page reads height as data.
//
// Pure: no three.js, no DOM. three.js may be imported only by hiwScene.js and
// hiwShow.js (scripts/test-how-it-works.mjs).

export const TERRAIN_HALF = 42; // scene units from the middle to each edge

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// rings: arrays of [x, z] scene points. Row 0 is the south edge, so the
// texture needs no flip.
function rasterize(rings, size) {
  const mask = new Float32Array(size * size);
  const toPx = size / (2 * TERRAIN_HALF);
  for (let row = 0; row < size; row += 1) {
    const z = TERRAIN_HALF - (row + 0.5) / toPx;
    for (const ring of rings) {
      const hits = [];
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const [xi, zi] = ring[i];
        const [xj, zj] = ring[j];
        if (zi > z !== zj > z) hits.push(xi + ((z - zi) * (xj - xi)) / (zj - zi));
      }
      hits.sort((a, b) => a - b);
      for (let h = 0; h + 1 < hits.length; h += 2) {
        const from = Math.max(0, Math.round((hits[h] + TERRAIN_HALF) * toPx));
        const to = Math.min(size, Math.round((hits[h + 1] + TERRAIN_HALF) * toPx));
        mask.fill(1, row * size + from, row * size + Math.max(from, to));
      }
    }
  }
  return mask;
}

function blurLines(src, dst, size, radius, step, stride) {
  const width = radius * 2 + 1;
  for (let line = 0; line < size; line += 1) {
    const base = line * stride;
    let sum = src[base] * radius;
    for (let k = 0; k < radius; k += 1) sum += src[base + Math.min(size - 1, k) * step];
    for (let k = 0; k < size; k += 1) {
      sum += src[base + Math.min(size - 1, k + radius) * step];
      dst[base + k * step] = sum / width;
      sum -= src[base + Math.max(0, k - radius) * step];
    }
  }
}

// Two box blurs each way: close to a round, soft falloff.
function blur(src, size, radius) {
  let a = Float32Array.from(src);
  let b = new Float32Array(src.length);
  for (let pass = 0; pass < 2; pass += 1) {
    blurLines(a, b, size, radius, 1, size);
    blurLines(b, a, size, radius, size, 1);
  }
  return a;
}

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const SAND = [226, 194, 142];
const GRASS = [128, 160, 104];
const DEEP = [62, 112, 86];

export function bakeTerrain(rings, size = 768) {
  const mask = rasterize(rings, size);
  const near = blur(mask, size, Math.max(1, Math.round(size * 0.008)));
  const wide = blur(mask, size, Math.max(2, Math.round(size * 0.022)));
  const shelf = blur(mask, size, Math.max(3, Math.round(size * 0.05)));
  const height = new Float32Array(size * size);
  const k = 64 / size;
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const n = noise(i * k * 0.55, j * k * 0.55) * 0.62 + noise(i * k * 1.7, j * k * 1.7) * 0.28 + noise(i * k * 5, j * k * 5) * 0.1;
      height[j * size + i] = smooth(0.45, 1, wide[j * size + i]) * (0.55 + 0.75 * n);
    }
  }
  const data = new Uint8Array(size * size * 4);
  const steep = size * 0.006; // gentle: Florida is flat, this is only texture
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const at = j * size + i;
      const e = height[j * size + Math.min(size - 1, i + 1)] - height[j * size + Math.max(0, i - 1)];
      const n = height[Math.min(size - 1, j + 1) * size + i] - height[Math.max(0, j - 1) * size + i];
      // Light from the west-northwest, low, like the evening sun over the Gulf.
      const nx = -e * steep, ny = -n * steep;
      const len = Math.hypot(nx, ny, 1);
      const lit = clamp01((nx * -0.68 + ny * 0.3 + 0.67) / len);
      const inland = wide[at];
      const toGrass = smooth(0.5, 0.74, inland);
      const toDeep = smooth(0.8, 1, inland) * smooth(0.45, 0.95, height[at]);
      const light = 0.58 + 0.62 * lit;
      for (let c = 0; c < 3; c += 1) {
        const base = SAND[c] + (GRASS[c] - SAND[c]) * toGrass;
        const paint = base + (DEEP[c] - base) * toDeep;
        data[at * 4 + c] = Math.max(0, Math.min(255, Math.round(paint * light)));
      }
      data[at * 4 + 3] = Math.round(clamp01(near[at] * 0.35 + wide[at] * 0.25 + shelf[at] * 0.4) * 255);
    }
  }
  return { data, size };
}
