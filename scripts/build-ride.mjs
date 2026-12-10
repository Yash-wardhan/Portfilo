#!/usr/bin/env node
/**
 * Builds the ride: street routes between the chapter stops from the public
 * OSRM demo router (OpenStreetMap data). It starts in Patna, flies from Patna
 * airport to Pune after the About stop, and continues on Pune's streets.
 *
 *   npm run map:ride
 *
 * Writes public/map/ride.json (geometry, loaded by the map) and
 * src/content/ride-summary.json (names, modes and distances, used by the page).
 * Re-run only when a stop changes; the output is committed.
 */
import { writeFileSync } from "node:fs";

/** One stop per chapter, in chapter order (lat/lon from OpenStreetMap). */
const STOPS = [
  { name: "Bihar Museum", area: "Patna", lat: 25.60778, lon: 85.12032 },
  { name: "Gandhi Maidan", area: "Patna", lat: 25.6177, lon: 85.1445 },
  { name: "Progreva, Baner", area: "Pune", lat: 18.559, lon: 73.78452 },
  { name: "Balewadi High Street", area: "Pune", lat: 18.57072, lon: 73.77431 },
  { name: "Hinjewadi IT Park", area: "Pune", lat: 18.5925, lon: 73.738 },
  { name: "Pimpri Chinchwad Science Park", area: "Pune", lat: 18.64022, lon: 73.80003 },
  { name: "Morya Gosavi Temple, Chinchwad", area: "Pune", lat: 18.62632, lon: 73.77844 },
  { name: "D. Y. Patil Institute of MCA, Akurdi", area: "Pune", lat: 18.6467457, lon: 73.7603698 },
  { name: "Bhakti Shakti, Nigdi", area: "Pune", lat: 18.66256, lon: 73.77457 },
  { name: "Durga Tekdi, Nigdi", area: "Pune", lat: 18.66914, lon: 73.75769 },
];

/** Airports for the flight from Patna to Pune, between stop 1 and stop 2. */
const PATNA_AIRPORT = { lat: 25.59185, lon: 85.09005 };
const PUNE_AIRPORT = { lat: 18.58037, lon: 73.91823 };
const FLIGHT_AFTER = 1;

/**
 * Stops along a drive: snack breaks at a roadside stall, and the college gate.
 * leg: which leg (stop leg → leg + 1); at: how far along it (0..1).
 */
const BREAKS = [
  { leg: 0, at: 0.55, to: "Litti chokha thela", food: "litti" },
  { leg: 4, at: 0.45, to: "Vada pav stall", food: "vadapav" },
  // Not a snack: pulling up at the college gate on the way into Education.
  { leg: 6, at: 0.96, to: "D. Y. Patil gate", food: "college" },
];

const OSRM = "https://router.project-osrm.org/route/v1/driving/";
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];

/** The college campus (OpenStreetMap way), lit up on the map at the Education stop. */
const CAMPUS = { way: 129720099, name: "D. Y. Patil Educational Complex" };

/** The campus outline and the buildings inside it, as GeoJSON with heights. */
async function campus() {
  const q = `[out:json][timeout:40];way(${CAMPUS.way});out geom;way(${CAMPUS.way});map_to_area->.a;way["building"](area.a);out geom tags;`;
  // Overpass servers are busy at times: try each mirror a few times.
  let elements;
  for (let attempt = 0; attempt < 6 && !elements; attempt++) {
    const url = OVERPASS[attempt % OVERPASS.length];
    const res = await fetch(url, {
      method: "POST",
      headers: { "User-Agent": "portfolio-ride-builder", "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(q),
    }).catch(() => null);
    if (res?.ok) elements = (await res.json()).elements;
    else await new Promise((r) => setTimeout(r, 3000));
  }
  if (!elements) throw new Error("Overpass unavailable");
  const ring = (e) => {
    const r = e.geometry.map((g) => [+g.lon.toFixed(6), +g.lat.toFixed(6)]);
    const [a, b] = [r[0], r[r.length - 1]];
    if (a[0] !== b[0] || a[1] !== b[1]) r.push(a);
    return [r];
  };
  const height = (t = {}) => {
    const h = parseFloat(t.height);
    if (h > 0) return h;
    const l = parseFloat(t["building:levels"]);
    return l > 0 ? l * 3.4 : 10;
  };
  // Grow each building 4% about its centre and add 1.5 m, so it sits just outside the
  // basemap's own copy of the same footprint instead of flickering against it.
  const grow = (rings) =>
    rings.map((r) => {
      const n = r.length - 1;
      const cx = r.slice(0, n).reduce((t, p) => t + p[0], 0) / n;
      const cy = r.slice(0, n).reduce((t, p) => t + p[1], 0) / n;
      return r.map(([x, y]) => [+(cx + (x - cx) * 1.04).toFixed(7), +(cy + (y - cy) * 1.04).toFixed(7)]);
    });
  const features = elements
    .filter((e) => e.type === "way" && e.geometry?.length > 2)
    .map((e) =>
      e.id === CAMPUS.way
        ? { type: "Feature", properties: { kind: "campus", name: CAMPUS.name }, geometry: { type: "Polygon", coordinates: ring(e) } }
        : { type: "Feature", properties: { kind: "building", height: height(e.tags) + 1.5 }, geometry: { type: "Polygon", coordinates: grow(ring(e)) } },
    );
  writeFileSync("public/map/campus.json", JSON.stringify({ type: "FeatureCollection", features }));
  console.log(`campus: ${features.length - 1} buildings`);
}

async function drive(points) {
  const coords = points.map((p) => `${p.lon},${p.lat}`).join(";");
  const url = `${OSRM}${coords}?overview=false&steps=true&geometries=geojson&continue_straight=true`;
  const res = await fetch(url, { headers: { "User-Agent": "portfolio-ride-builder" } });
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const data = await res.json();
  if (data.code !== "Ok") throw new Error(`OSRM ${data.code}: ${data.message ?? ""}`);
  const route = data.routes[0];
  return {
    waypoints: data.waypoints.map((w) => w.location),
    legs: route.legs.map((leg) => {
      const line = [];
      for (const step of leg.steps)
        for (const c of step.geometry.coordinates) {
          const last = line[line.length - 1];
          if (!last || last[0] !== c[0] || last[1] !== c[1]) line.push(c);
        }
      return { distance: leg.distance, line };
    }),
  };
}

const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

/** Great-circle arc from a to b ([lon, lat]), n points. */
function arc(a, b, n = 160) {
  const [l1, p1, l2, p2] = [rad(a[0]), rad(a[1]), rad(b[0]), rad(b[1])];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([+deg(Math.atan2(y, x)).toFixed(6), +deg(Math.atan2(z, Math.hypot(x, y))).toFixed(6)]);
  }
  return { distance: d * R, line: out };
}

const round = (line) => line.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)]);

function haversine(a, b) {
  const dp = rad(b[1] - a[1]), dl = rad(b[0] - a[0]);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Cut a polyline at m metres: [before, after], both including the cut point. */
function cut(line, m) {
  let run = 0;
  for (let k = 1; k < line.length; k++) {
    const d = haversine(line[k - 1], line[k]);
    if (run + d >= m && d > 0) {
      const f = (m - run) / d;
      const p = [line[k - 1][0] + (line[k][0] - line[k - 1][0]) * f, line[k - 1][1] + (line[k][1] - line[k - 1][1]) * f];
      return [[...line.slice(0, k), p], [p, ...line.slice(k)]];
    }
    run += d;
  }
  return [line, [line[line.length - 1]]];
}
const lengthOf = (line) => line.reduce((t, p, k) => (k ? t + haversine(line[k - 1], p) : 0), 0);

/**
 * Split a leg's drive at a break: drive to the stall, stop (the auto creeps
 * a few metres so it keeps its heading), then drive on.
 */
function withBreak(segs, b) {
  const [first] = segs;
  const scale = first.distance / lengthOf(first.line);
  const [a, rest] = cut(first.line, lengthOf(first.line) * b.at);
  const [stay, c] = cut(rest, 5);
  return [
    { mode: "drive", distance: Math.round(lengthOf(a) * scale), to: b.to, line: round(a) },
    { mode: "break", distance: 0, to: b.to, food: b.food, line: round(stay) },
    { mode: "drive", distance: Math.round(lengthOf(c) * scale), to: first.to, line: round(c) },
    ...segs.slice(1),
  ];
}

async function main() {
  // Patna: museum → Maidan → airport. One request, so consecutive legs share snapped endpoints.
  const patna = await drive([STOPS[0], STOPS[1], PATNA_AIRPORT]);
  // Pune: airport → every Pune stop.
  const pune = await drive([PUNE_AIRPORT, ...STOPS.slice(FLIGHT_AFTER + 1)]);
  const flight = arc(patna.waypoints[2], pune.waypoints[0]);

  const seg = (mode, l, to) => ({ mode, distance: Math.round(l.distance), to, line: round(l.line) });
  const legs = [
    [seg("drive", patna.legs[0], STOPS[1].name)],
    [
      seg("drive", patna.legs[1], "Patna Airport"),
      seg("fly", flight, "Pune Airport"),
      seg("drive", pune.legs[0], STOPS[FLIGHT_AFTER + 1].name),
    ],
    ...pune.legs.slice(1).map((l, k) => [seg("drive", l, STOPS[FLIGHT_AFTER + 2 + k].name)]),
  ];
  for (const b of BREAKS) legs[b.leg] = withBreak(legs[b.leg], b);
  const at = [patna.waypoints[0], patna.waypoints[1], ...pune.waypoints.slice(1)];
  const stops = STOPS.map((s, i) => ({ name: s.name, area: s.area, lon: +at[i][0].toFixed(6), lat: +at[i][1].toFixed(6) }));

  writeFileSync("public/map/ride.json", JSON.stringify({ stops, legs }));
  writeFileSync(
    "src/content/ride-summary.json",
    JSON.stringify(
      {
        note: "Generated by scripts/build-ride.mjs. Route data © OpenStreetMap contributors, routed with OSRM.",
        stops: stops.map(({ name, area }) => ({ name, area })),
        legs: legs.map((l) => ({
          fly: l.some((s) => s.mode === "fly"),
          distance: l.reduce((t, s) => t + s.distance, 0),
          segs: l.map(({ mode, distance, to, food }) => ({ mode, distance, to, ...(food ? { food } : {}) })),
        })),
      },
      null,
      2,
    ) + "\n",
  );
  legs.forEach((l, i) =>
    console.log(`${i} → ${i + 1}  ${l.map((s) => `${s.mode} ${(s.distance / 1000).toFixed(2)} km`).join(" + ")}`),
  );
  stops.forEach((s, i) => console.log(i, s.name, s.lat, s.lon));
  await campus();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
