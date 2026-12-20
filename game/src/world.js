// The high-desert world: biome map, terrain height, thermal columns, wind field,
// contract ring routes. Pure functions of (x, y, seed) — deterministic, Node-safe.
import { STRIPS, WORLD, WEATHERS } from './config.js';
import { clamp, hash2, makeRng, rad, bearingDeg, distKm } from './rng.js';

// Biome at a map point (km). Shapes are hand-placed so the terrain reads at a glance:
// white salt pan centre-south, turquoise lithium pools east, pink laguna, red canyon
// west, green river terraces centre, glacier NW, mesa plateau north.
export function biomeAt(x, y) {
  const d = (cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  if (d(92, 52, 15, 10) < 1) return 'laguna';          // flamingo lagoon
  if (d(104, 24, 16, 11) < 1) return 'lithium';       // turquoise brine pools
  if (d(66, 28, 34, 17) < 1) return 'salt';           // giant white salt flat
  if (x < 34 && y > 38 && y < 78 && Math.abs(y - (58 + Math.sin(x * 0.35) * 6)) < 7) return 'canyon';
  if (d(46, 48, 14, 11) < 1) return 'terraces';       // green river terraces
  if (d(18, 86, 18, 12) < 1) return 'glacier';
  if (d(58, 80, 20, 13) < 1) return 'mesa';
  if (Math.abs(y - (30 + x * 0.42)) < 1.6 && x > 60) return 'rail'; // salt railway
  if (d(38, 22, 12, 9) < 1 || d(112, 82, 13, 10) < 1) return 'adobe';
  return 'puna'; // tawny high grassland
}
export const BIOME_COLORS = {
  salt: '#f4ead2', lithium: '#37c8bd', laguna: '#f2a7c3', canyon: '#b34a2e',
  terraces: '#6fae4e', glacier: '#dfe9ee', mesa: '#c97e4a', rail: '#8a6a4a',
  adobe: '#d9a05f', puna: '#c9a45c',
};
export function terrainFt(x, y) {
  const b = biomeAt(x, y);
  const base = { salt: 11800, lithium: 11500, laguna: 12900, canyon: 9600, terraces: 11200,
    glacier: 14800, mesa: 15800, rail: 12300, adobe: 10600, puna: 12200 }[b];
  const rim = b === 'canyon' ? 0 : Math.max(0, (Math.abs(x - 66) - 46)) * 55; // ranges at map edges
  return base + rim + hash2(Math.floor(x / 3), Math.floor(y / 3)) * 260;
}

// Thermal columns: seeded positions over sun-warmed ground; lift fades with altitude.
export function makeThermals(seed, count = 9) {
  const rng = makeRng(seed * 7919 + 13);
  const out = [];
  while (out.length < count) {
    const x = 12 + rng() * (WORLD.w - 24), y = 10 + rng() * (WORLD.h - 20);
    const b = biomeAt(x, y);
    if (b === 'laguna' || b === 'glacier') continue; // cold surfaces, no lift
    out.push({ x, y, r: 2.2 + rng() * 2.4, strength: 500 + rng() * 750 }); // fpm
  }
  return out;
}
export function thermalLiftAt(thermals, x, y, altFt) {
  let lift = 0;
  for (const t of thermals) {
    const d = distKm(x, y, t.x, t.y);
    if (d < t.r) lift += t.strength * (1 - d / t.r) * clamp(1 - Math.max(0, altFt - 16000) / 7000, 0.15, 1);
  }
  return lift;
}

// Wind at a point/time for a weather system. Katabatic wind veers + strengthens with
// the evening clock; dust front adds violent gust spread; thermals add sink between columns.
export function windAt(weatherKey, x, y, clockMin, seed = 1) {
  const w = WEATHERS[weatherKey] || WEATHERS.calm;
  let dir = 250 + Math.sin(seed + x * 0.05) * 25; // prevailing westerly
  let kt = w.windKt;
  if (weatherKey === 'katabatic') { dir = 300 + clamp((clockMin - 960) / 240, 0, 1) * 55; kt += clamp((clockMin - 960) / 20, 0, 9); }
  if (weatherKey === 'dust') { dir = 235 + Math.sin(clockMin * 0.05 + y * 0.1) * 30; }
  return { dirDeg: (dir + 360) % 360, kt, gustKt: w.gust, vis: w.vis };
}
export function crosswindKt(wind, runwayHdg) {
  return Math.abs(Math.sin(rad(wind.dirDeg - runwayHdg))) * wind.kt;
}

// Ring route between two strips: gates bowed off the direct line so you must fly them.
export function ringRoute(from, to, count, seed) {
  const rng = makeRng(seed * 104729 + count * 31);
  const rings = [];
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const bow = Math.sin(t * Math.PI) * (rng() * 10 - 5);
    const brg = bearingDeg(from.x, from.y, to.x, to.y);
    const px = Math.sin(rad(brg + 90)), py = Math.cos(rad(brg + 90));
    rings.push({
      x: from.x + (to.x - from.x) * t + px * bow,
      y: from.y + (to.y - from.y) * t + py * bow,
      altFt: Math.round((Math.max(from.elev, to.elev) + 1400 + Math.sin(t * Math.PI) * 2200 + rng() * 500) / 50) * 50,
      rKm: 1.6, hit: false,
    });
  }
  return rings;
}
export const nearestStrip = (x, y) =>
  STRIPS.map(s => ({ s, d: distKm(x, y, s.x, s.y) })).sort((a, b) => a.d - b.d)[0];
