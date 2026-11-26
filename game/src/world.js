// The valley, its runways, its rings and its clouds.
// Everything here is a pure function of (x, z) and the seed, so the
// world is identical every time it loads.
import { CFG } from './config.js';
import { fbm2, mulberry32, clamp } from './random.js';

// Height of the ground at world (x, z). The valley floor stays low and
// flyable; the walls rise steeply into snowy peaks past |x| ~ 190.
export function terrainHeight(x, z) {
  const ax = Math.abs(x);
  const wall = clamp((ax - CFG.mountainStart) / 260, 0, 1);
  const wallShape = wall * wall * (3 - 2 * wall);
  const peaks = fbm2(x * 0.004 + 7.3, z * 0.004 + 2.1, CFG.seed, 4);
  const ridge = fbm2(x * 0.011 + 1.7, z * 0.011 + 8.4, CFG.seed + 55, 3);
  const floor = 7 + fbm2(x * 0.008, z * 0.008, CFG.seed + 9, 3) * 4.5;
  const mountain = (0.55 + 0.45 * peaks) * CFG.mountainPeak * wallShape
    + Math.max(0, ridge) * 60 * wallShape;
  // Keep the runway strips flat so take-off and landing read clearly.
  const flatA = flatStrip(x, z, CFG.runwayA);
  const flatB = flatStrip(x, z, CFG.runwayB);
  const flat = Math.max(flatA, flatB);
  const h = floor + mountain;
  return flat > 0 ? h * (1 - flat) + 7.0 * flat : h;
}

// 1 inside a runway's flat pad, fading to 0 a little outside it.
function flatStrip(x, z, rw) {
  const dx = Math.abs(x - rw.x) / (rw.width / 2 + 26);
  const dz = (z - (rw.z0 - 20)) / (rw.length + 40);
  if (dz < 0 || dz > 1) return 0;
  const edge = clamp(1 - Math.max(dx - 0.55, 0) / 0.45, 0, 1);
  const ends = clamp(Math.min(dz, 1 - dz) / 0.08, 0, 1);
  return edge * ends;
}

export function isOverRunway(x, z) {
  for (const rw of [CFG.runwayA, CFG.runwayB]) {
    if (Math.abs(x - rw.x) < rw.width / 2 + 2 && z >= rw.z0 && z <= rw.z0 + rw.length) {
      return rw;
    }
  }
  return null;
}

// The ring course: a winding line of glowing gates down the valley.
export function buildRings() {
  const rings = [];
  for (let i = 0; i < CFG.ringCount; i++) {
    const z = CFG.ringFirstZ + i * CFG.ringSpacing;
    const t = i / (CFG.ringCount - 1);
    const x = Math.sin(i * 0.85) * 65 * (0.4 + 0.6 * t) + Math.sin(i * 0.31) * 22;
    const y = 78 + Math.sin(i * 1.13) * 30 + t * 35;
    rings.push({ x, y, z, r: CFG.ringRadius, passed: false, bonus: i === 4 || i === 9 });
  }
  return rings;
}

// Clouds: fixed puffs placed once per seed, drawn as billboards.
export function buildClouds() {
  const rnd = mulberry32(CFG.seed + 777);
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: (rnd() - 0.5) * 2600,
      y: 230 + rnd() * 190,
      z: rnd() * (CFG.courseLength + 600) - 200,
      s: 60 + rnd() * 130,
      a: 0.5 + rnd() * 0.35,
    });
  }
  return clouds;
}

// A few pine clusters on the valley floor for scale.
export function buildTrees() {
  const rnd = mulberry32(CFG.seed + 31337);
  const trees = [];
  for (let i = 0; i < 260; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x = side * (60 + rnd() * 110);
    const z = rnd() * (CFG.courseLength + 300) - 150;
    trees.push({ x, z, h: 9 + rnd() * 9, w: 4 + rnd() * 3 });
  }
  return trees;
}
