#!/usr/bin/env node
/**
 * Builds the Patna map used by the 3D background.
 *
 *   node scripts/build-patna-map.mjs            # uses .cache/osm-patna.json, downloads it if missing
 *   node scripts/build-patna-map.mjs --refresh  # re-download from the Overpass API
 *
 * Outputs (all coordinates in metres, origin Gandhi Maidan, x east, z south):
 *   public/map/patna.json        roads, bridges, rail, water, green space, mapped buildings
 *   public/map/patna-infill.bin  generated buildings filling blocks OSM has not mapped yet
 *
 * Map data © OpenStreetMap contributors, ODbL. The infill is synthetic: lots are
 * placed along real streets, never on water, parks, rail or mapped buildings.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const CACHE = path.join(ROOT, ".cache/osm-patna.json");
const OUT = path.join(ROOT, "public/map");
const BBOX = [25.585, 85.095, 25.665, 85.225]; // south, west, north, east

// Keep in sync with src/lib/patna-geo.ts
const ORIGIN = { lat: 25.6177, lon: 85.1445 };
const MX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const MZ = 110574;
const proj = (p) => [(p.lon - ORIGIN.lon) * MX, -(p.lat - ORIGIN.lat) * MZ];

// ---------------------------------------------------------------- download
const B = BBOX.join(",");
const QUERY = `[out:json][timeout:180];(
way["building"](${B});relation["building"](${B});
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](${B});
way["railway"~"^(rail|platform)$"](${B});
way["natural"~"^(water|sand|wetland|scrub|grassland)$"](${B});relation["natural"~"^(water|sand)$"](${B});
way["waterway"~"^(riverbank)$"](${B});
way["leisure"~"^(park|garden|pitch|stadium|playground)$"](${B});
way["landuse"](${B});relation["landuse"](${B});relation["leisure"](${B});
);out geom(${B});`;

async function download() {
  const endpoints = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  for (let attempt = 0, wait = 5; attempt < 6; attempt++, wait *= 2) {
    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "portfolio-map-build/1.0" },
          body: "data=" + encodeURIComponent(QUERY),
        });
        const text = await res.text();
        if (res.ok && text.startsWith("{")) return text;
        console.warn(`  ${ep}: ${res.status}`);
      } catch (e) {
        console.warn(`  ${ep}: ${e.message}`);
      }
    }
    console.warn(`  retrying in ${wait}s`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  throw new Error("Overpass API unavailable; try again later.");
}

if (process.argv.includes("--refresh") || !fs.existsSync(CACHE)) {
  console.log("Downloading OSM data for central Patna...");
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, await download());
}
const { elements } = JSON.parse(fs.readFileSync(CACHE, "utf8"));

// ---------------------------------------------------------------- helpers
let seed = 20261203;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (n) => {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
const geom = (g) => (g || []).filter(Boolean).map(proj);
const closed = (pts) => pts.length > 3 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 0.5;
const ring = (pts) => (closed(pts) ? pts.slice(0, -1) : pts);
const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const flat = (pts, dp = 0) => pts.flatMap((p) => p.map((v) => +v.toFixed(dp)));
const pick = (weights) => { let r = rand() * weights.reduce((a, b) => a + b, 0); return weights.findIndex((w) => (r -= w) < 0); };

const ROAD_CLASS = {
  motorway: "major", trunk: "major", primary: "major", motorway_link: "major", trunk_link: "major", primary_link: "major",
  secondary: "mid", secondary_link: "mid", tertiary: "mid", tertiary_link: "mid",
  residential: "minor", unclassified: "minor", living_street: "minor",
  service: "service",
};
/** Carriageway width in metres, used for both drawing and keeping lots clear. */
const ROAD_W = { major: 15, mid: 10, minor: 6, service: 4 };

const GREEN = new Set(["park", "garden", "playground", "grass", "recreation_ground", "forest", "meadow", "village_green", "cemetery", "greenfield", "grassland", "scrub"]);

// ---------------------------------------------------------------- classify
const out = { origin: ORIGIN, water: [], green: [], pitch: [], sand: [], roads: { major: [], mid: [], minor: [], service: [] }, bridges: [], rail: [], buildings: [] };
const bridgeWays = [];

for (const e of elements) {
  const t = e.tags || {};
  if (e.type === "way") {
    const pts = geom(e.geometry);
    if (pts.length < 2) continue;
    if (t.building) {
      if (!closed(pts)) continue;
      out.buildings.push({ id: e.id, t, rings: [ring(pts)] });
    } else if (t.highway && ROAD_CLASS[t.highway]) {
      const cls = ROAD_CLASS[t.highway];
      if (t.bridge && t.bridge !== "no" && cls !== "service") bridgeWays.push({ cls, pts, len: pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0), long: t.ref?.includes("NH22") });
      else if (!(t.tunnel && t.tunnel !== "no") && !t.layer?.startsWith("-")) out.roads[cls].push(flat(pts));
    } else if (t.railway === "rail") {
      out.rail.push(flat(pts));
    } else if (closed(pts)) {
      const poly = { o: flat(ring(pts)), i: [] };
      if (t.natural === "water" || t.waterway === "riverbank" || t.landuse === "basin" || t.landuse === "reservoir") out.water.push(poly);
      else if (t.natural === "wetland" || t.natural === "sand") out.sand.push(poly);
      else if (t.leisure === "pitch" || t.leisure === "stadium") out.pitch.push(poly);
      else if (GREEN.has(t.leisure) || GREEN.has(t.landuse) || GREEN.has(t.natural)) out.green.push(poly);
    }
  } else if (e.type === "relation") {
    const outers = [], inners = [];
    for (const m of e.members || []) {
      const pts = geom(m.geometry);
      if (!closed(pts)) continue;
      (m.role === "inner" ? inners : outers).push(ring(pts));
    }
    if (!outers.length) continue;
    if (t.building) out.buildings.push({ id: e.id, t, rings: outers });
    else {
      const layer = t.natural === "water" ? out.water : GREEN.has(t.leisure) || GREEN.has(t.landuse) ? out.green : null;
      if (layer) for (const o of outers) layer.push({ o: flat(o), i: inners.map((r) => flat(r)) });
    }
  }
}

// ---------------------------------------------------------------- bridges
// Elevate bridge decks; ramp down to the ground at the ends of each bridge chain.
const key = (p) => `${Math.round(p[0])},${Math.round(p[1])}`;
const endCount = new Map();
for (const b of bridgeWays) for (const p of [b.pts[0], b.pts.at(-1)]) endCount.set(key(p), (endCount.get(key(p)) || 0) + 1);
for (const b of bridgeWays) {
  const deck = b.long ? 18 : b.len > 1500 ? 9 : 7;
  const ramp = b.long ? 220 : 140;
  const startFree = endCount.get(key(b.pts[0])) === 1;
  const endFree = endCount.get(key(b.pts.at(-1))) === 1;
  let acc = 0;
  const along = b.pts.map((p, i) => (i ? (acc += Math.hypot(p[0] - b.pts[i - 1][0], p[1] - b.pts[i - 1][1])) : 0));
  // densify so ramps are smooth
  const pts = [];
  for (let i = 0; i < b.pts.length; i++) {
    pts.push([...b.pts[i], along[i]]);
    if (i < b.pts.length - 1) {
      const seg = along[i + 1] - along[i];
      const n = Math.floor(seg / 40);
      for (let k = 1; k <= n; k++) {
        const f = k / (n + 1);
        pts.push([b.pts[i][0] + (b.pts[i + 1][0] - b.pts[i][0]) * f, b.pts[i][1] + (b.pts[i + 1][1] - b.pts[i][1]) * f, along[i] + seg * f]);
      }
    }
  }
  const p3 = pts.flatMap(([x, z, s]) => {
    let y = deck;
    if (startFree) y = Math.min(y, (deck * s) / ramp);
    if (endFree) y = Math.min(y, (deck * (b.len - s)) / ramp);
    return [Math.round(x), Math.round(z), +y.toFixed(1)];
  });
  out.bridges.push({ c: b.cls, p: p3 });
}

// ---------------------------------------------------------------- mapped buildings
const FLOOR = 3.2;
const SPECIAL = [
  { re: /biscomaun/i, h: 64, c: 9 },
  { re: /bihar museum/i, h: 14, c: 10 },
];
out.buildings = out.buildings
  .map(({ id, t, rings }) => {
    const special = SPECIAL.find((s) => s.re.test(t.name || ""));
    let h = parseFloat(t.height) || (parseFloat(t["building:levels"]) || 0) * FLOOR;
    if (!h) {
      const r = hash(id);
      const floors = { apartments: 5 + r * 5, commercial: 3 + r * 4, hospital: 3 + r * 3, college: 2 + r * 2, university: 2 + r * 2, school: 2 + r, house: 1 + r * 2, roof: 1, train_station: 2 }[t.building] ?? 2 + r * 3;
      h = Math.round(floors) * FLOOR;
    }
    if (special) h = special.h;
    const c = special ? special.c : Math.floor(hash(id * 7 + 3) * 9);
    return {
      r: rings.map((rg) => flat(area(rg) < 0 ? rg.slice().reverse() : rg)),
      h: Math.round(h),
      c,
      a: Math.abs(area(rings[0])),
    };
  })
  .filter((b) => b.a > 12)
  .map(({ r, h, c }) => ({ r, h, c }));

// ---------------------------------------------------------------- occupancy raster (4 m)
const CELL = 4;
const [x0, z1] = proj({ lat: BBOX[0], lon: BBOX[1] });
const [x1, z0] = proj({ lat: BBOX[2], lon: BBOX[3] });
const GW = Math.ceil((x1 - x0) / CELL), GH = Math.ceil((z1 - z0) / CELL);
const grid = new Uint8Array(GW * GH);
const gi = (x, z) => {
  const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
  return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i;
};
function fillPolygon(r, v) {
  let zmin = Infinity, zmax = -Infinity;
  for (const p of r) { zmin = Math.min(zmin, p[1]); zmax = Math.max(zmax, p[1]); }
  for (let j = Math.max(0, Math.floor((zmin - z0) / CELL)); j <= Math.min(GH - 1, Math.floor((zmax - z0) / CELL)); j++) {
    const z = z0 + (j + 0.5) * CELL;
    const xs = [];
    for (let k = 0; k < r.length; k++) {
      const a = r[k], b = r[(k + 1) % r.length];
      if ((a[1] <= z) !== (b[1] <= z)) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let i = Math.max(0, Math.floor((xs[k] - x0) / CELL)); i <= Math.min(GW - 1, Math.floor((xs[k + 1] - x0) / CELL)); i++) grid[j * GW + i] = v;
    }
  }
}
const roadAngle = new Float32Array(GW * GH).fill(NaN);
function stampLine(flatPts, width, v, recordAngle = false) {
  for (let k = 0; k + 3 < flatPts.length; k += 2) {
    const ax = flatPts[k], az = flatPts[k + 1], bx = flatPts[k + 2], bz = flatPts[k + 3];
    const len = Math.hypot(bx - ax, bz - az);
    const segAngle = Math.atan2(bz - az, bx - ax);
    for (let s = 0; s <= len; s += CELL / 2) {
      const cx = ax + ((bx - ax) * s) / (len || 1), cz = az + ((bz - az) * s) / (len || 1);
      for (let dx = -width / 2; dx <= width / 2; dx += CELL / 2)
        for (let dz = -width / 2; dz <= width / 2; dz += CELL / 2) {
          const i = gi(cx + dx, cz + dz);
          if (i >= 0) {
            grid[i] = Math.max(grid[i], v);
            if (recordAngle) roadAngle[i] = segAngle;
          }
        }
    }
  }
}
const unflat = (f) => Array.from({ length: f.length / 2 }, (_, i) => [f[2 * i], f[2 * i + 1]]);
for (const p of [...out.water, ...out.sand]) fillPolygon(unflat(p.o), 1);
for (const p of [...out.green, ...out.pitch]) fillPolygon(unflat(p.o), 2);
for (const b of out.buildings) for (const r of b.r) fillPolygon(unflat(r), 3);
for (const r of out.rail) stampLine(r, 14, 4);
for (const [cls, list] of Object.entries(out.roads)) for (const r of list) stampLine(r, ROAD_W[cls] + 2, 5, true);
for (const b of out.bridges) {
  const f = b.p.filter((_, i) => i % 3 !== 2);
  stampLine(f, ROAD_W[b.c] + 2, 5);
}

// ---------------------------------------------------------------- infill
const infill = [];
function tryLot(cx, cz, ux, uz, w, d) {
  // Sample the lot rectangle; every sample must be free land.
  const vx = -uz, vz = ux;
  for (let a = -0.5; a <= 0.5; a += 0.25)
    for (let b = -0.5; b <= 0.5; b += 0.25) {
      const i = gi(cx + ux * w * a + vx * d * b, cz + uz * w * a + vz * d * b);
      if (i < 0 || grid[i] !== 0) return false;
    }
  return true;
}
function stampLot(cx, cz, ux, uz, w, d) {
  const vx = -uz, vz = ux;
  for (let a = -0.5; a <= 0.5; a += CELL / w / 2)
    for (let b = -0.5; b <= 0.5; b += CELL / d / 2) {
      const i = gi(cx + ux * w * a + vx * d * b, cz + uz * w * a + vz * d * b);
      if (i >= 0) grid[i] = 6;
    }
}
const frontage = [
  ...out.roads.major.map((p) => ({ p, cls: "major" })),
  ...out.roads.mid.map((p) => ({ p, cls: "mid" })),
  ...out.roads.minor.map((p) => ({ p, cls: "minor" })),
  ...out.roads.service.filter(() => rand() < 0.4).map((p) => ({ p, cls: "service" })),
];
for (const { p, cls } of frontage) {
  const big = cls === "major" || cls === "mid";
  for (let k = 0; k + 3 < p.length; k += 2) {
    const ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 6) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    const ang = Math.atan2(uz, ux);
    for (const side of [-1, 1]) {
      let s = 2 + rand() * 4;
      while (s < len - 4) {
        const w = big ? 9 + rand() * 11 : 6 + rand() * 6;
        let offset = ROAD_W[cls] / 2 + 1.2;
        // Rows of lots going back from the street; Patna blocks are built out almost solid.
        for (let row = 0; row < 5; row++) {
          if (row > 0 && rand() > [1, 0.92, 0.82, 0.68, 0.5][row]) break;
          const d = big && row === 0 ? 12 + rand() * 10 : 8 + rand() * 7;
          const cx = ax + ux * (s + w / 2) + -uz * side * (offset + d / 2);
          const cz = az + uz * (s + w / 2) + ux * side * (offset + d / 2);
          if (tryLot(cx, cz, ux, uz, w - 0.6, d - 0.6)) {
            stampLot(cx, cz, ux, uz, w - 0.6, d - 0.6);
            const floors = big && row === 0 ? 3 + pick([3, 4, 3, 2, 1, 1]) : 2 + pick([5, 6, 4, 2, 1]);
            const color = Math.floor(rand() * 9);
            const tank = rand() < 0.45 ? 1 : 0;
            infill.push(Math.round(cx), Math.round(cz), Math.round((w - 0.8) * 10), Math.round((d - 0.8) * 10), Math.round(ang * 10000), Math.round(floors * FLOOR * 10), color | (tank << 4));
          }
          offset += d + 0.3;
        }
        s += w + rand() * 0.6;
      }
    }
  }
}

// ---------------------------------------------------------------- interior fill
// OSM is missing many lanes in the old city, which leaves blocks empty. Fill
// free land within ~100 m of a mapped road, oriented to the nearest road.
{
  const MAX = 25; // cells (100 m)
  const dist = new Uint8Array(GW * GH).fill(255);
  const ang = new Float32Array(GW * GH);
  const queue = new Int32Array(GW * GH);
  let head = 0, tail = 0;
  for (let i = 0; i < grid.length; i++) {
    if (!Number.isNaN(roadAngle[i])) {
      dist[i] = 0;
      ang[i] = roadAngle[i];
      queue[tail++] = i;
    }
  }
  while (head < tail) {
    const i = queue[head++];
    if (dist[i] >= MAX) continue;
    const x = i % GW, y = (i / GW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = ny * GW + nx;
      if (dist[j] !== 255 || grid[j] === 1 || grid[j] === 2) continue;
      dist[j] = dist[i] + 1;
      ang[j] = ang[i];
      queue[tail++] = j;
    }
  }
  const STEP = 3; // cells (12 m)
  for (let y = 0; y < GH; y += STEP) {
    for (let x = 0; x < GW; x += STEP) {
      const i = y * GW + x;
      if (grid[i] !== 0 || dist[i] > MAX || rand() > 0.85) continue;
      const cx = x0 + (x + 0.5 + (rand() - 0.5)) * CELL;
      const cz = z0 + (y + 0.5 + (rand() - 0.5)) * CELL;
      const a = ang[i];
      const ux = Math.cos(a), uz = Math.sin(a);
      const w = 7 + rand() * 7, d = 7 + rand() * 7;
      if (!tryLot(cx, cz, ux, uz, w, d)) continue;
      stampLot(cx, cz, ux, uz, w, d);
      const floors = 2 + pick([5, 6, 4, 2, 1]);
      infill.push(Math.round(cx), Math.round(cz), Math.round((w - 0.6) * 10), Math.round((d - 0.6) * 10), Math.round(a * 10000), Math.round(floors * FLOOR * 10), Math.floor(rand() * 9) | ((rand() < 0.45 ? 1 : 0) << 4));
    }
  }
}

// ---------------------------------------------------------------- write
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "patna.json"), JSON.stringify(out));
fs.writeFileSync(path.join(OUT, "patna-infill.bin"), Buffer.from(new Int16Array(infill).buffer));
const kb = (f) => (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + " KB";
console.log(`mapped buildings: ${out.buildings.length}, generated: ${infill.length / 7}`);
console.log(`roads: ${Object.values(out.roads).reduce((s, l) => s + l.length, 0)}, bridges: ${out.bridges.length}, water: ${out.water.length}, green: ${out.green.length + out.pitch.length}, rail: ${out.rail.length}`);
console.log(`patna.json ${kb("patna.json")}, patna-infill.bin ${kb("patna-infill.bin")}`);
