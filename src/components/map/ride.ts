/**
 * The ride, from public/map/ride.json (built by scripts/build-ride.mjs):
 * street routes between stops in Patna and Pune, with a flight between the
 * two cities. A leg (stop to stop) is one or more segments, each driven or
 * flown. Distances are metres along the ground.
 */

export type LngLat = [number, number];
export type Mode = "drive" | "fly" | "break";
type RawSeg = {
  mode: Mode;
  distance: number;
  to: string;
  food?: string;
  line: LngLat[];
};
export type RideData = {
  stops: { name: string; area: string; lon: number; lat: number }[];
  legs: RawSeg[][];
};

export type Seg = {
  mode: Mode;
  to: string;
  food?: string;
  line: LngLat[];
  cum: number[];
  length: number;
};
/** w: where each segment starts and ends within its leg (0..1), by how much scrolling it gets. */
export type Leg = { segs: Seg[]; w: number[] };
export type Ride = { stops: RideData["stops"]; legs: Leg[] };

/**
 * Where each segment of a leg starts and ends (0..1) in the leg's scroll.
 * Short drives still get room, a snack break holds for a while, the flight gets the most. Shared by the map
 * and the page (ride-summary.json) so both agree on where the auto is.
 */
export function splits(segs: { mode: string; distance: number }[]) {
  const weight = (s: { mode: string; distance: number }) =>
    s.mode === "fly"
      ? 1.4
      : s.mode === "break"
        ? 0.55
        : Math.min(1, Math.max(0.3, s.distance / 8000));
  const total = segs.reduce((t, s) => t + weight(s), 0);
  const w = [0];
  segs.forEach((s) => w.push(w[w.length - 1] + weight(s) / total));
  return w;
}

const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversine(a: LngLat, b: LngLat) {
  const dp = rad(b[1] - a[1]),
    dl = rad(b[0] - a[0]);
  const h =
    Math.sin(dp / 2) ** 2 +
    Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Compass bearing from a to b in degrees (0 = north, clockwise). */
export function bearing(a: LngLat, b: LngLat) {
  const p1 = rad(a[1]),
    p2 = rad(b[1]),
    dl = rad(b[0] - a[0]);
  const y = Math.sin(dl) * Math.cos(p2);
  const x =
    Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function prepare(data: RideData): Ride {
  return {
    stops: data.stops,
    legs: data.legs.map((raw) => {
      const segs = raw.map((l): Seg => {
        const cum = [0];
        for (let k = 1; k < l.line.length; k++)
          cum.push(cum[k - 1] + haversine(l.line[k - 1], l.line[k]));
        return {
          mode: l.mode,
          to: l.to,
          food: l.food,
          line: l.line,
          cum,
          length: cum[cum.length - 1],
        };
      });
      return { segs, w: splits(raw) };
    }),
  };
}

/** Point and heading at distance s along a segment. `k` is the polyline index found. */
export function along(leg: Seg, s: number) {
  const { line, cum, length } = leg;
  const d = Math.min(Math.max(s, 0), length);
  let lo = 0,
    hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = line[lo],
    b = line[hi];
  const f = (d - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
  // Look a little further along for the heading, so it does not flick at every vertex.
  const ahead = pointAt(leg, Math.min(length, d + Math.min(25, length * 0.02)));
  const behind = pointAt(leg, Math.max(0, d - Math.min(10, length * 0.01)));
  const p: LngLat = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  return { p, heading: bearing(behind, ahead), k: lo };
}

function pointAt(leg: Seg, d: number): LngLat {
  const { line, cum } = leg;
  let k = 1;
  while (k < cum.length - 1 && cum[k] < d) k++;
  const a = line[k - 1],
    b = line[k];
  const f = (d - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Ease between stops: pull away gently, cruise, brake into the next stop. */
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Where the ride is for a trip position: leg i, fraction d through the leg,
 * segment j, fraction u through the segment and distance s along it.
 * Each segment eases in and out on its own (the auto stops at the airport, the plane lands).
 */
/**
 * The first part of every leg the auto idles while the driver talks (asks
 * where to, offers a snack); only scrolling on past it sets off. Returns how
 * far through the leg's driving a leg fraction d is.
 */
export const TALK_HOLD = 0.16;
export const moveAt = (d: number) =>
  Math.max(0, (d - TALK_HOLD) / (1 - TALK_HOLD));

export function locate(ride: Ride, trip: number) {
  const last = ride.legs.length;
  const t = Math.min(Math.max(trip, 0), last);
  const i = Math.min(last - 1, Math.floor(t));
  const d = t - i;
  const m = moveAt(d);
  const leg = ride.legs[i];
  let j = 0;
  while (j < leg.segs.length - 1 && m > leg.w[j + 1]) j++;
  const u = Math.min(
    1,
    Math.max(0, (m - leg.w[j]) / (leg.w[j + 1] - leg.w[j])),
  );
  const seg = leg.segs[j];
  return { i, d, j, u, seg, s: ease(u) * seg.length };
}

/** The part of the drives already travelled, as a MultiLineString. */
export function travelled(
  ride: Ride,
  i: number,
  j: number,
  s: number,
): GeoJSON.Feature {
  const lines: LngLat[][] = [];
  ride.legs.forEach((leg, li) => {
    if (li > i) return;
    leg.segs.forEach((seg, sj) => {
      if (seg.mode !== "drive" || (li === i && sj > j)) return;
      if (li < i || sj < j) return void lines.push(seg.line);
      const { p, k } = along(seg, s);
      if (s > 0) lines.push([...seg.line.slice(0, k + 1), p]);
    });
  });
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "MultiLineString", coordinates: lines },
  };
}

/** All segments of one mode, as a MultiLineString. */
export function segments(ride: Ride, mode: Seg["mode"]): GeoJSON.Feature {
  const lines = ride.legs.flatMap((l) =>
    l.segs.filter((sg) => sg.mode === mode).map((sg) => sg.line),
  );
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "MultiLineString", coordinates: lines },
  };
}

/** Street lamps every ~45 m along the drive legs, alternating sides of the road. */
export function lamps(ride: Ride): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const leg of ride.legs.flatMap((l) => l.segs)) {
    if (leg.mode !== "drive") continue;
    let side = 1;
    for (let s = 20; s < leg.length; s += 45) {
      const { p, heading } = along(leg, s);
      const h = rad(heading + 90 * side);
      const m = 9 / R;
      features.push({
        type: "Feature",
        properties: {},
        geometry: {
          type: "Point",
          coordinates: [
            p[0] + (Math.sin(h) * m * 180) / Math.PI / Math.cos(rad(p[1])),
            p[1] + (Math.cos(h) * m * 180) / Math.PI,
          ],
        },
      });
      side = -side;
    }
  }
  return { type: "FeatureCollection", features };
}
