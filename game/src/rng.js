// Deterministic seeded RNG (mulberry32) + small numeric helpers. Pure, Node-safe.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rad = deg => deg * Math.PI / 180;
export const deg = r => r * 180 / Math.PI;
export function angDiff(a, b) { // smallest signed a-b in degrees, -180..180
  let d = (a - b) % 360;
  if (d > 180) d -= 360; if (d < -180) d += 360;
  return d;
}
export const distKm = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export function bearingDeg(ax, ay, bx, by) { // compass bearing, 0=N, 90=E
  return (deg(Math.atan2(bx - ax, by - ay)) + 360) % 360;
}
export function hash2(x, y) { // stable value noise for terrain texture
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
