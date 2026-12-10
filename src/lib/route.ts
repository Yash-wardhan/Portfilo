/**
 * The ride: one route through the miniature town's streets, stopping at each
 * chapter's landmark. Shared by the 3D scene (the auto-rickshaw, the route
 * ribbon, the camera) and the page (distances to the next stop). No three.js.
 *
 * Units are scene units, roughly metres. x: west → east, z: river (north) → railway (south).
 */

export const RIVER_N = -232;
export const BRIDGE_X = 144;
const LANE = 2.4;
const FILLET = 5;
export const SPACING = 0.5;

/** Bridge deck height for the Mahatma Gandhi Setu at a given z (0 off the bridge). */
export function deckHeight(z: number) {
  if (z > -93) return 0;
  if (z > -106) return ((-93 - z) / 13) * 6;
  if (z > RIVER_N + 8) return 6;
  if (z > RIVER_N - 8) return ((z - (RIVER_N - 8)) / 16) * 6;
  return 0;
}

/** Waypoints along road centrelines; each leg ends at the next chapter's stop. */
const LEGS: [number, number][][] = [
  [[-300, 8]], // stop 0: arriving on the western highway
  [[-48, 8]], // 1 Gandhi Maidan
  [[0, 8], [0, -40], [72, -40]], // 2 along Ashok Rajpath
  [[96, -40], [96, 8], [0, 8], [0, 32]], // 3 Biscomaun Bhawan
  [[0, 56], [-48, 56], [-48, 8], [-96, 8], [-96, -64]], // 4 Golghar
  [[-96, -88], [-144, -88], [-144, 8], [-96, 8]], // 5 Bihar Museum, by the riverfront
  [[-48, 8], [-48, 104], [0, 104]], // 6 Patna Junction
  [[144, 104], [144, -64]], // 7 Patna University
  [[144, -165]], // 8 Mahatma Gandhi Setu
  [[144, -300]], // 9 the far bank, at night
];

export type Route = {
  /** Uniform samples, SPACING apart: x, y, z. */
  pts: Float32Array;
  length: number;
  /** Distance along the route of each stop. */
  stops: number[];
};

function build(): Route {
  // 1. Centreline with stop markers.
  const raw: { x: number; z: number; stop: number }[] = [];
  LEGS.forEach((leg, i) => leg.forEach(([x, z], k) => raw.push({ x, z, stop: k === leg.length - 1 ? i : -1 })));

  // 2. Keep left: offset every vertex to the left of travel (exact miter for right angles).
  const left = (dx: number, dz: number) => {
    const l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  };
  const off = raw.map((p, k) => {
    const a = raw[Math.max(0, k - 1)], b = raw[Math.min(raw.length - 1, k + 1)];
    const n1 = k > 0 ? left(p.x - a.x, p.z - a.z) : left(b.x - p.x, b.z - p.z);
    const n2 = k < raw.length - 1 ? left(b.x - p.x, b.z - p.z) : n1;
    const dot = n1[0] * n2[0] + n1[1] * n2[1];
    const s = LANE / (1 + Math.max(dot, -0.5));
    return { x: p.x + (n1[0] + n2[0]) * s, z: p.z + (n1[1] + n2[1]) * s, stop: p.stop };
  });

  // 3. Round the corners so turns are smooth.
  const pts: { x: number; z: number; stop: number }[] = [];
  off.forEach((p, k) => {
    const a = off[k - 1], b = off[k + 1];
    if (!a || !b || p.stop >= 0) return void pts.push(p);
    const d1 = Math.hypot(p.x - a.x, p.z - a.z), d2 = Math.hypot(b.x - p.x, b.z - p.z);
    const r = Math.min(FILLET, d1 / 2, d2 / 2);
    const s = { x: p.x + ((a.x - p.x) / d1) * r, z: p.z + ((a.z - p.z) / d1) * r };
    const e = { x: p.x + ((b.x - p.x) / d2) * r, z: p.z + ((b.z - p.z) / d2) * r };
    for (let t = 0; t <= 1.0001; t += 1 / 8) {
      const u = 1 - t;
      pts.push({ x: u * u * s.x + 2 * u * t * p.x + t * t * e.x, z: u * u * s.z + 2 * u * t * p.z + t * t * e.z, stop: -1 });
    }
  });

  // 4. Cumulative distance, stop distances, uniform resample with bridge heights.
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
  const stops: number[] = [];
  pts.forEach((p, k) => {
    if (p.stop >= 0) stops[p.stop] = cum[k];
  });
  const length = cum[cum.length - 1];
  const n = Math.floor(length / SPACING) + 2;
  const out = new Float32Array(n * 3);
  let seg = 1;
  for (let i = 0; i < n; i++) {
    const s = Math.min(length, i * SPACING);
    while (seg < pts.length - 1 && cum[seg] < s) seg++;
    const a = pts[seg - 1], b = pts[seg];
    const f = (s - cum[seg - 1]) / Math.max(1e-6, cum[seg] - cum[seg - 1]);
    const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
    out[i * 3] = x;
    // The bridge road surface sits 0.3 above its deck profile, from the approach onward.
    out[i * 3 + 1] = Math.abs(x - BRIDGE_X) < 8 && z < -89 ? deckHeight(z) + 0.3 : 0;
    out[i * 3 + 2] = z;
  }
  return { pts: out, length, stops };
}

export const ROUTE = build();

/** Distance in scene units (≈ m) from stop i to stop i + 1. */
export const legLength = (i: number) => (ROUTE.stops[i + 1] ?? ROUTE.stops[i]) - ROUTE.stops[i];

/** Sample the route at distance s: position and heading (unit x, z). */
export function routeAt(s: number, out: { x: number; y: number; z: number; hx: number; hz: number; slope: number }) {
  const { pts } = ROUTE;
  const n = pts.length / 3;
  const f = Math.min(Math.max(s, 0), ROUTE.length) / SPACING;
  const i0 = Math.min(n - 2, Math.floor(f)), i1 = i0 + 1, u = f - i0;
  const ax = pts[i0 * 3], ay = pts[i0 * 3 + 1], az = pts[i0 * 3 + 2];
  const bx = pts[i1 * 3], by = pts[i1 * 3 + 1], bz = pts[i1 * 3 + 2];
  out.x = ax + (bx - ax) * u;
  out.y = ay + (by - ay) * u;
  out.z = az + (bz - az) * u;
  const h = Math.hypot(bx - ax, bz - az) || 1;
  out.hx = (bx - ax) / h;
  out.hz = (bz - az) / h;
  out.slope = Math.atan2(by - ay, h);
  return out;
}

/** Ease between stops: pull away gently, cruise, brake into the next stop. */
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Distance along the route for a continuous trip position (2.5 = halfway from stop 2 to stop 3). */
export function tripDistance(trip: number) {
  const last = ROUTE.stops.length - 1;
  const t = Math.min(Math.max(trip, 0), last);
  const i = Math.min(last - 1, Math.floor(t));
  return ROUTE.stops[i] + (ROUTE.stops[i + 1] - ROUTE.stops[i]) * ease(t - i);
}
