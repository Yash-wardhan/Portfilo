import * as THREE from "three";
import { BRIDGE_X, RIVER_N, deckHeight as deck } from "@/lib/route";
import { FLOOR, Kit, circle, col, ensureCCW, rect, rng, roundRect, template, type C, type WinStyle } from "./kit";

/**
 * A miniature, hand-composed Patna: a street grid between the Ganga (north)
 * and the railway (south), with the chapter landmarks placed where they sit
 * relative to each other in the real city. Units are roughly metres.
 *
 *   x: west → east, z: north (river) → south (railway).
 */

/** Road centrelines. */
export const XS = [-144, -96, -48, 0, 48, 96, 144];
export const ZS = [-88, -40, 8, 56, 104];
const HALF_ROAD = 5;
const PLINTH = 0.35;
const LANE = 2.4;

/** Landmarks, one per chapter that has one (1-8). top: height of the subject; pin: marker height. */
export const LANDMARKS: { chapter: number; name: string; x: number; z: number; top: number; pin: number }[] = [
  { chapter: 1, name: "Gandhi Maidan", x: -48, z: -40, top: 6, pin: 24 },
  { chapter: 2, name: "Ashok Rajpath", x: 72, z: -40, top: 2, pin: 18 },
  { chapter: 3, name: "Biscomaun Bhawan", x: -24, z: 32, top: 76, pin: 86 },
  { chapter: 4, name: "Golghar", x: -120, z: -64, top: 11, pin: 24 },
  { chapter: 5, name: "Bihar Museum", x: -96, z: 32, top: 13, pin: 26 },
  { chapter: 6, name: "Patna Junction", x: 0, z: 119, top: 24, pin: 34 },
  { chapter: 7, name: "Patna University", x: 96, z: -64, top: 20, pin: 30 },
  { chapter: 8, name: "Mahatma Gandhi Setu", x: 144, z: -165, top: 7, pin: 20 },
];

// ---------- palette ----------

const P = {
  plinth: col("#f6f1e6"),
  plinthSide: col("#e2d9c6"),
  lawn: col("#bcd4a0"),
  lawnDark: col("#a9c78c"),
  path: col("#e7a58a"),
  sand: col("#efe2c1"),
  gravel: col("#ddd1bb"),
  dash: col("#fbf8f1"),
  rail: col("#8d857a"),
  sleeper: col("#a39684"),
  roofFlat: col("#ebe6dc"),
  roofOrange: col("#e2774c"),
  roofTerracotta: col("#c9603e"),
  brick: col("#bb5a3c"),
  corten: col("#a9673f"),
  glass: col("#cfdce6"),
  trunk: col("#8a6b4c"),
  tank: col("#2f2d2b"),
  ac: col("#a9c4d8"),
  steel: col("#b9bcc0"),
  dark: col("#4a4540"),
  white: col("#f8f6f1"),
  bronze: col("#6f6559"),
  stone: col("#d9d2c4"),
  golghar: col("#e5d2a6"),
  wave: col("#e6f1f4"),
  auto: col("#f0c24a"),
  autoTop: col("#2c2c2a"),
};

const WALLS = ["#f4efe5", "#f7f5f0", "#dfe6ec", "#f0dcd2", "#f2e4bd", "#e1e7d6", "#ece4d6", "#e9d3bd"].map(col);
const TREES = ["#86ad6e", "#9bbb78", "#74a063", "#8fb070", "#e3b55a", "#e9a98d"].map(col);

// ---------- templates (built once) ----------

const M4 = () => new THREE.Matrix4();
const tr = (x: number, y: number, z: number) => M4().makeTranslation(x, y, z);

function buildTemplates() {
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const cyl5 = new THREE.CylinderGeometry(1, 1, 1, 5);
  const cyl10 = new THREE.CylinderGeometry(1, 1, 1, 10);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cone3 = new THREE.ConeGeometry(1, 1, 3);
  const dome = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);

  const S = (sx: number, sy: number, sz: number) => M4().makeScale(sx, sy, sz);
  const T = (x: number, y: number, z: number, m: THREE.Matrix4) => tr(x, y, z).multiply(m);

  const trees = TREES.map((c) =>
    template([
      { geo: cyl5, color: P.trunk, m: T(0, 1.1, 0, S(0.22, 2.2, 0.22)) },
      { geo: ico, color: c, m: T(0, 3.3, 0, S(1.9, 1.7, 1.9)) },
    ]),
  );

  // Palm: tall trunk and seven drooping fronds.
  const fronds: { geo: THREE.BufferGeometry; color: C; m: THREE.Matrix4 }[] = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const m = M4()
      .makeTranslation(0, 7.1, 0)
      .multiply(M4().makeRotationY(a))
      .multiply(M4().makeRotationZ(-Math.PI / 2 - 0.45))
      .multiply(tr(0, 1.6, 0))
      .multiply(S(0.55, 3.2, 0.14));
    fronds.push({ geo: cone3, color: col("#76a25c"), m });
  }
  const palm = template([{ geo: cyl5, color: col("#9a7b58"), m: T(0, 3.6, 0, S(0.2, 7.2, 0.2)) }, ...fronds]);

  const tank = template([{ geo: cyl10, color: P.tank, m: T(0, 0.75, 0, S(0.85, 1.5, 0.85)) }]);
  const lamp = template([
    { geo: box, color: P.dark, m: T(0, 2.6, 0, S(0.16, 5.2, 0.16)) },
    { geo: box, color: P.dark, m: T(0.7, 5.15, 0, S(1.5, 0.12, 0.12)) },
    { geo: box, color: P.white, m: T(1.35, 4.98, 0, S(0.5, 0.22, 0.3)) },
  ]);
  const domeT = template([{ geo: dome, color: P.white }], 30);
  const clock = template([{ geo: cyl10, color: P.white, m: M4().makeRotationX(Math.PI / 2).multiply(S(1, 0.2, 1)) }]);

  // Golghar: squat beehive granary with two external stairways winding to the top.
  const R = 15, H = 10;
  const profile = (t: number) => R * Math.pow(1 - Math.pow(t, 1.8), 0.55);
  const pts: THREE.Vector2[] = [];
  for (let k = 0; k <= 14; k++) {
    const t = (k / 14) * 0.96;
    pts.push(new THREE.Vector2(Math.max(profile(t), 1.4), H * t));
  }
  pts.push(new THREE.Vector2(0, H * 0.96));
  const lathe = new THREE.LatheGeometry(pts, 40);
  const stairs = [0, Math.PI].map((a0) => {
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 20 }, (_, k) => {
        const t = (k / 19) * 0.94;
        const a = a0 + t * Math.PI * 0.85;
        const r = profile(t) + 0.5;
        return new THREE.Vector3(Math.cos(a) * r, H * t + 0.3, Math.sin(a) * r);
      }),
    );
    return new THREE.TubeGeometry(curve, 48, 0.45, 4);
  });
  const golghar = template(
    [{ geo: lathe, color: P.golghar }, ...stairs.map((geo) => ({ geo, color: P.stone }))],
    35,
  );
  [ico, cyl5, cyl10, box, cone3, dome, lathe, ...stairs].forEach((g) => g.dispose());
  return { trees, palm, tank, lamp, domeT, clock, golghar };
}

// ---------- paths for moving things ----------

/** Uniformly resampled closed or open path: x, y, z per sample, SPACING apart. */
export type Path = { pts: Float32Array; length: number; closed: boolean };
export const SPACING = 0.5;

function resample(poly: number[][], closed: boolean): Path {
  const src = closed ? [...poly, poly[0]] : poly;
  const cum = [0];
  for (let k = 1; k < src.length; k++) {
    const [ax, ay, az] = src[k - 1], [bx, by, bz] = src[k];
    cum.push(cum[k - 1] + Math.hypot(bx - ax, by - ay, bz - az));
  }
  const length = cum[cum.length - 1];
  const n = Math.floor(length / SPACING) + 2;
  const out = new Float32Array(n * 3);
  let seg = 1;
  for (let i = 0; i < n; i++) {
    const s = Math.min(length, i * SPACING);
    while (seg < src.length - 1 && cum[seg] < s) seg++;
    const a = src[seg - 1], b = src[seg];
    const f = (s - cum[seg - 1]) / Math.max(1e-6, cum[seg] - cum[seg - 1]);
    out[i * 3] = a[0] + (b[0] - a[0]) * f;
    out[i * 3 + 1] = a[1] + (b[1] - a[1]) * f;
    out[i * 3 + 2] = a[2] + (b[2] - a[2]) * f;
  }
  return { pts: out, length, closed };
}

/** Rounded-rectangle loop, travelled with the inside on the driver's left (India keeps left). */
function loopPath(x0: number, z0: number, x1: number, z1: number, r: number, y = 0.05): Path {
  const pts: number[][] = [];
  const arc = (cx: number, cz: number, a0: number, a1: number) => {
    for (let k = 0; k <= 6; k++) {
      const a = a0 + ((a1 - a0) * k) / 6;
      pts.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
    }
  };
  // South edge heading east, east edge heading north, north edge heading west, west edge heading south.
  arc(x1 - r, z1 - r, Math.PI / 2, 0);
  arc(x1 - r, z0 + r, 0, -Math.PI / 2);
  arc(x0 + r, z0 + r, -Math.PI / 2, -Math.PI);
  arc(x0 + r, z1 - r, Math.PI, Math.PI / 2);
  return resample(pts, true);
}

export type Mover = { path: Path; speed: number; phase: number; kind: "car" | "auto" | "boat"; color: C; cabin: C };
export type Train = { z: number; dir: 1 | -1; speed: number; offset: number };

// ---------- the build ----------

export function buildTown(lowPower: boolean) {
  const k = new Kit();
  const r = rng(20250611);
  const T = buildTemplates();
  const movers: Mover[] = [];
  const pick = <X,>(a: X[]) => a[Math.floor(r() * a.length)];
  const between = (a: number, b: number) => a + r() * (b - a);

  const tree = (x: number, z: number, y = PLINTH, s = 1, variant?: number) => {
    const t = T.trees[variant ?? (r() < 0.12 ? 4 + Math.floor(r() * 2) : Math.floor(r() * 4))];
    k.stamp(t, tr(x, y, z).multiply(M4().makeRotationY(r() * 6.28)).multiply(M4().makeScale(s, s, s)));
  };
  const palm = (x: number, z: number, y = PLINTH, s = 1) =>
    k.stamp(
      T.palm,
      tr(x, y, z)
        .multiply(M4().makeRotationY(r() * 6.28))
        .multiply(M4().makeRotationZ(between(-0.08, 0.08)))
        .multiply(M4().makeScale(s, s, s)),
    );
  /** Lamp head positions, for the glow that comes on at dusk. */
  const glow: number[] = [];
  const lamp = (x: number, z: number, rotY: number, y = PLINTH) => {
    k.stamp(T.lamp, tr(x, y, z).multiply(M4().makeRotationY(rotY)));
    glow.push(x + Math.cos(rotY) * 1.35, y + 4.9, z - Math.sin(rotY) * 1.35);
  };

  // Ground plates for blocks: raised, rounded, outlined.
  const plinth = (x0: number, z0: number, x1: number, z1: number, h = PLINTH) =>
    k.solidPrism(roundRect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 2.6), 0, h, P.plinthSide, P.plinth);

  const building = (foot: number[][], floors: number, wall: C, win: WinStyle = 1, y0 = PLINTH, roof: C | null = null) => {
    const h = floors * FLOOR + 0.5;
    const top = roof ?? wall.clone().lerp(P.roofFlat, 0.75);
    k.prism(foot, y0, h, wall, top, win);
    return y0 + h;
  };

  const rooftop = (cx: number, cz: number, w: number, d: number, y: number) => {
    if (r() < 0.7) k.stamp(T.tank, tr(cx + between(-w, w) * 0.25, y, cz + between(-d, d) * 0.25));
    if (r() < 0.55) {
      const bw = between(1.6, 3), bd = between(1.4, 2.4);
      k.box(cx + between(-w, w) * 0.22, y, cz + between(-d, d) * 0.22, bw, between(0.8, 1.4), bd, P.ac);
    }
    if (r() < 0.35) k.box(cx - w * 0.25, y, cz + d * 0.2, 2.4, 2.4, 2.2, P.roofFlat);
  };

  // ---------- regions ----------

  type Region = { i0: number; i1: number; j0: number; j1: number; kind: string };
  const regions: Region[] = [
    { i0: 1, i1: 3, j0: 0, j1: 2, kind: "maidan" },
    { i0: 0, i1: 1, j0: 0, j1: 1, kind: "golghar" },
    { i0: 2, i1: 3, j0: 2, j1: 3, kind: "biscomaun" },
    { i0: 0, i1: 2, j0: 2, j1: 3, kind: "museum" },
    { i0: 4, i1: 6, j0: 0, j1: 1, kind: "university" },
  ];
  const taken = new Set<string>();
  for (const g of regions) for (let i = g.i0; i < g.i1; i++) for (let j = g.j0; j < g.j1; j++) taken.add(`${i},${j}`);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++) if (!taken.has(`${i},${j}`)) regions.push({ i0: i, i1: i + 1, j0: j, j1: j + 1, kind: "block" });

  for (const g of regions) {
    const X0 = XS[g.i0], X1 = XS[g.i1], Z0 = ZS[g.j0], Z1 = ZS[g.j1];
    const x0 = X0 + HALF_ROAD, x1 = X1 - HALF_ROAD, z0 = Z0 + HALF_ROAD, z1 = Z1 - HALF_ROAD;
    plinth(x0, z0, x1, z1);

    // Traffic: every region gets a loop on its surrounding roads.
    const loop = loopPath(X0 + LANE, Z0 + LANE, X1 - LANE, Z1 - LANE, 3.2);
    const n = Math.max(1, Math.round(loop.length / (lowPower ? 140 : 75)));
    const speed = between(7, 11);
    for (let c = 0; c < n; c++) movers.push(car(loop, speed, (c + r() * 0.4) * (loop.length / n)));

    if (g.kind === "block") fillBlock(x0, z0, x1, z1, g.j0 === 1 && g.i0 >= 3 ? "north" : null, g.i0 >= 2 && g.i0 <= 3);
    else if (g.kind === "maidan") maidan(x0, z0, x1, z1);
    else if (g.kind === "golghar") golghar(x0, z0, x1, z1);
    else if (g.kind === "biscomaun") biscomaun(x0, z0, x1, z1);
    else if (g.kind === "museum") museum(x0, z0, x1, z1);
    else if (g.kind === "university") university(x0, z0, x1, z1);

    // Street furniture on every plinth: lamps at the corners, trees along the kerb.
    for (const [lx, lz, a] of [
      [x0 + 1.2, z0 + 1.2, Math.PI * 0.75],
      [x1 - 1.2, z0 + 1.2, Math.PI * 0.25],
      [x1 - 1.2, z1 - 1.2, -Math.PI * 0.25],
      [x0 + 1.2, z1 - 1.2, -Math.PI * 0.75],
    ] as const)
      lamp(lx, lz, a);
    if (g.kind !== "maidan")
      for (const [ax, az, bx, bz] of [
        [x0, z0, x1, z0],
        [x0, z1, x1, z1],
        [x0, z0, x0, z1],
        [x1, z0, x1, z1],
      ]) {
        const len = Math.hypot(bx - ax, bz - az);
        const nx = Math.sign((x0 + x1) / 2 - ax) * (ax === bx ? 1 : 0);
        const nz = Math.sign((z0 + z1) / 2 - az) * (az === bz ? 1 : 0);
        for (let s = 6; s < len - 5; s += between(7, 10)) {
          if (r() < 0.45) continue;
          const t = s / len;
          tree(ax + (bx - ax) * t + nx * 1.4, az + (bz - az) * t + nz * 1.4, PLINTH, 0.75);
        }
      }
  }

  function car(path: Path, speed: number, phase: number): Mover {
    const roll = r();
    if (roll < 0.22)
      return { path, speed: speed * 0.8, phase, kind: "auto", color: P.auto, cabin: P.autoTop };
    const color = pick(["#f6f3ec", "#f6f3ec", "#ece7dd", "#d65a3a", "#e9b949", "#7fa7c9", "#3a3c3f", "#e8e2d4"].map(col));
    return { path, speed, phase, kind: "car", color, cabin: col("#e9f0f4") };
  }

  // ---------- generic blocks ----------

  function fillBlock(x0: number, z0: number, x1: number, z1: number, shops: "north" | null, dense: boolean) {
    const pad = 3;
    const lots: number[][] = [];
    const split = (a: number, b: number, c: number, d: number, depth: number) => {
      const w = c - a, h = d - b;
      const big = Math.max(w, h);
      if (depth > 3 || big < 13 || (big < 19 && r() < 0.35)) {
        lots.push([a, b, c, d]);
        return;
      }
      const f = between(0.38, 0.62);
      if (w >= h) {
        const m = a + w * f;
        split(a, b, m - 0.7, d, depth + 1);
        split(m + 0.7, b, c, d, depth + 1);
      } else {
        const m = b + h * f;
        split(a, b, c, m - 0.7, depth + 1);
        split(a, m + 0.7, c, d, depth + 1);
      }
    };
    split(x0 + pad, z0 + pad, x1 - pad, z1 - pad, 0);

    for (const [a, b, c, d] of lots) {
      const w = c - a, h = d - b, cx = (a + c) / 2, cz = (b + d) / 2;
      const roll = r();
      if (roll < 0.09 && w * h > 90) {
        k.cap(rect(cx, cz, w - 0.6, h - 0.6), PLINTH + 0.04, P.lawn);
        const n = Math.round((w * h) / 45);
        for (let t = 0; t < n; t++) tree(between(a + 1.5, c - 1.5), between(b + 1.5, d - 1.5), PLINTH + 0.04, between(0.8, 1.1));
        continue;
      }
      if (roll < 0.14 && w * h > 90) {
        // Small car park.
        for (let px = a + 2; px < c - 2; px += 2.6)
          for (const pz of [b + 2.2, d - 2.2]) {
            if (r() < 0.3) continue;
            const c1 = pick(["#f6f3ec", "#d65a3a", "#e9b949", "#7fa7c9", "#3a3c3f"].map(col));
            k.box(px, PLINTH, pz, 1.7, 1, 3.4, c1);
            k.box(px, PLINTH + 1, pz + 0.2, 1.5, 0.7, 1.8, col("#e9f0f4"));
          }
        continue;
      }
      const m = between(0.4, 1.4);
      const bw = w - m * 2, bd = h - m * 2;
      if (bw < 4 || bd < 4) continue;
      const tall = dense && r() < 0.16;
      const floors = tall ? Math.round(between(8, 11)) : Math.round(between(2, dense ? 6 : 5));
      const wall = r() < 0.06 ? P.brick : pick(WALLS);
      const foot = rect(cx, cz, bw, bd);
      if (floors <= 3 && r() < 0.6) {
        const top = building(foot, floors, wall, 1);
        k.hipRoof(cx, top, cz, bw, bd, Math.min(bw, bd) * 0.32, r() < 0.7 ? P.roofOrange : P.roofTerracotta);
      } else {
        const top = building(foot, floors, wall, tall && r() < 0.5 ? 2 : 1);
        rooftop(cx, cz, bw, bd, top);
      }
      if (shops === "north" && b - (z0 + pad) < 1) {
        // Shop awnings facing Ashok Rajpath.
        const aw = pick(["#e2774c", "#5f9ea0", "#e9b949", "#c9603e", "#7fa7c9"].map(col));
        k.box(cx, PLINTH + 3.1, b - 0.1 + m - 0.9, bw * 0.9, 0.25, 1.8, aw);
      }
    }
  }

  // ---------- landmarks ----------

  function ring(cx: number, cz: number, r0: number, r1: number, y: number, c: C, n = 72) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      const p = (rr: number, t: number) => [cx + Math.cos(t) * rr, y, cz + Math.sin(t) * rr];
      k.quad(p(r0, a), p(r0, b), p(r1, b), p(r1, a), c);
      k.line(p(r0, a), p(r0, b));
      k.line(p(r1, a), p(r1, b));
    }
  }

  function gazebo(x: number, z: number, rad: number, y: number) {
    const posts = 8;
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * Math.PI * 2;
      k.box(x + Math.cos(a) * rad * 0.85, y, z + Math.sin(a) * rad * 0.85, 0.3, 3, 0.3, P.white);
    }
    k.solidPrism(k.ngon(x, z, rad * 0.95, 8, Math.PI / 8), y, 0.6, P.stone, P.stone);
    // Octagonal pyramid roof.
    const rim = k.ngon(x, z, rad * 1.15, 8, Math.PI / 8);
    const apex = [x, y + 3 + rad * 0.75, z];
    for (let i = 0; i < 8; i++) {
      const a = rim[i], b = rim[(i + 1) % 8];
      k.tri([a[0], y + 3, a[1]], [b[0], y + 3, b[1]], apex, i % 2 ? P.roofOrange : P.roofOrange.clone().multiplyScalar(0.93));
      k.line([a[0], y + 3, a[1]], apex);
    }
    k.loop(rim.map(([px, pz]) => [px, y + 3, pz]));
  }

  function maidan(x0: number, z0: number, x1: number, z1: number) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const y = PLINTH + 0.04;
    k.cap(circle(cx, cz, 40, 72), y, P.lawn);
    ring(cx, cz, 30, 33.5, y + 0.03, P.path);
    ring(cx, cz, 7, 9, y + 0.03, P.path, 40);
    // Gandhi statue: stepped pedestal and a tall bronze figure.
    k.box(cx, y, cz, 6, 1, 6, P.stone);
    k.box(cx, y + 1, cz, 3, 3.4, 3, P.stone);
    k.box(cx, y + 4.4, cz, 1.1, 4.2, 0.9, P.bronze);
    gazebo(cx + 17, cz - 12, 3.4, y);
    gazebo(cx - 15, cz + 16, 2.8, y);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + 0.05;
      tree(cx + Math.cos(a) * 37, cz + Math.sin(a) * 37, y, between(0.85, 1.05));
    }
    for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, d = between(12, 27);
      const tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d;
      if (Math.hypot(tx - (cx + 17), tz - (cz - 12)) < 7 || Math.hypot(tx - (cx - 15), tz - (cz + 16)) < 6) continue;
      tree(tx, tz, y, between(0.8, 1.15));
    }
    // Benches on the ring.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      k.box(cx + Math.cos(a) * 34.4, y, cz + Math.sin(a) * 34.4, 0.6, 0.55, 1.8, col("#9a7652"), -a);
    }
    // Palms in the corners of the square.
    for (const [px, pz] of [
      [x0 + 4, z0 + 4],
      [x1 - 4, z0 + 4],
      [x1 - 4, z1 - 4],
      [x0 + 4, z1 - 4],
    ])
      palm(px, pz);
  }

  function golghar(x0: number, z0: number, x1: number, z1: number) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    k.cap(circle(cx, cz, 18, 48), PLINTH + 0.04, P.lawnDark);
    k.solidPrism(circle(cx, cz, 15.6, 40), PLINTH, 0.6, P.stone, P.stone);
    k.stamp(T.golghar, tr(cx, PLINTH + 0.6, cz));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      palm(cx + Math.cos(a) * 17.2, cz + Math.sin(a) * 17.2, PLINTH, between(0.8, 1));
    }
  }

  function biscomaun(x0: number, z0: number, x1: number, z1: number) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const podium = building(rect(cx, cz + 2, 30, 26), 2, P.white, 2);
    // Octagonal tower in pale glass with terracotta fins, crowned by the revolving restaurant drum.
    const tower = k.ngon(cx, cz, 9, 8, Math.PI / 8);
    const top = building(tower, 17, col("#d3dee8"), 2, podium);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      k.box(cx + Math.cos(a) * 9.1, podium, cz - Math.sin(a) * 9.1, 1, top - podium + 1.2, 1, P.roofTerracotta, a);
    }
    const drum = building(k.ngon(cx, cz, 10.6, 16), 1, P.white, 2, top);
    k.solidPrism(k.ngon(cx, cz, 6, 8, Math.PI / 8), drum, 3, P.white, P.roofFlat);
    k.box(cx, drum + 3, cz, 0.4, 9, 0.4, P.dark);
    for (const [px, pz] of [
      [x0 + 3.5, z1 - 3.5],
      [x1 - 3.5, z1 - 3.5],
    ])
      palm(px, pz);
  }

  function museum(x0: number, z0: number, x1: number, z1: number) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    k.cap(rect(cx, cz, x1 - x0 - 6, z1 - z0 - 6), PLINTH + 0.03, P.lawn);
    const y = PLINTH + 0.03;
    const blocks: [number, number, number, number, number, number, C, WinStyle][] = [
      [cx - 26, cz - 3, 26, 22, 0.1, 3, P.corten, 0],
      [cx - 4, cz + 6, 22, 12, -0.06, 2, P.glass, 2],
      [cx + 19, cz - 4, 22, 20, 0.18, 3, P.corten, 0],
      [cx - 6, cz - 9, 12, 8, 0, 1, P.glass, 2],
    ];
    for (const [bx, bz, w, d, rot, fl, c, win] of blocks) {
      const top = building(rect(bx, bz, w, d, rot), fl, c, win, y, c.clone().lerp(P.roofFlat, 0.5));
      if (c === P.corten) k.box(bx, top, bz, w * 0.5, 0.8, d * 0.4, P.roofFlat, rot);
    }
    k.waterPoly(rect(cx + 2, cz + 14, 18, 3.5), y + 0.05);
    for (let i = 0; i < 12; i++) tree(between(x0 + 4, x1 - 4), r() < 0.5 ? z0 + 3.5 : z1 - 3.5, y, between(0.8, 1));
  }

  function university(x0: number, z0: number, x1: number, z1: number) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const y = PLINTH;
    const ochre = col("#e8c6a1");
    k.cap(rect(cx, cz + 1, 48, 16), y + 0.04, P.lawn);
    k.cap(rect(cx, cz + 1, 2.2, 16), y + 0.06, P.path, false);
    const wings: [number, number, number, number][] = [
      [cx, cz - 13, 68, 9],
      [cx - 21, cz + 13.5, 26, 7],
      [cx + 21, cz + 13.5, 26, 7],
      [cx - 34, cz + 1, 8, 18],
      [cx + 34, cz + 1, 8, 18],
    ];
    for (const [bx, bz, w, d] of wings) {
      const top = building(rect(bx, bz, w, d), 2, ochre, 1, y);
      k.hipRoof(bx, top, bz, w, d, Math.min(w, d) * 0.3, P.roofTerracotta);
    }
    // Central clock tower with a white dome.
    const tTop = building(rect(cx, cz - 13, 7, 7), 5, ochre, 1, y);
    k.stamp(T.domeT, tr(cx, tTop, cz - 13).multiply(M4().makeScale(3.4, 3.8, 3.4)));
    k.stamp(T.clock, tr(cx, tTop - 3, cz - 9.4).multiply(M4().makeScale(1.6, 1.6, 1)));
    for (let i = 0; i < 8; i++) tree(cx - 20 + i * 5.7, cz + 6.5, y + 0.04, 0.8, i % 3 === 0 ? 4 : undefined);
  }

  // ---------- river, promenade and the far bank ----------

  const RIVER_S = -97;
  k.waterPoly(rect(0, (RIVER_N + RIVER_S) / 2, 2400, RIVER_S - RIVER_N), 0.05);
  k.solidPrism(rect(-10, -95, 900, 4), 0, PLINTH, P.plinthSide, P.plinth);
  for (let x = -440; x < 440; x += between(9, 15)) if (Math.abs(x - 144) > 10) palm(x, -95, PLINTH, between(0.75, 1));
  k.cap(rect(0, RIVER_N - 9, 2400, 18), 0.04, P.sand);
  for (let i = 0; i < (lowPower ? 40 : 90); i++) {
    const wx = between(-500, 500), wz = between(RIVER_N + 6, RIVER_S - 6);
    if (Math.abs(wx - 144) < 10) continue;
    k.cap(rect(wx, wz, between(2, 5), 0.25), 0.07, P.wave, false);
  }
  movers.push(...boats());

  function boats(): Mover[] {
    const out: Mover[] = [];
    for (let i = 0; i < 5; i++) {
      const z = between(RIVER_N + 20, RIVER_S - 20);
      const dir = i % 2 ? 1 : -1;
      const path = resample(
        [
          [-520 * dir, 0.05, z],
          [520 * dir, 0.05, z],
        ],
        false,
      );
      out.push({ path, speed: between(2.5, 4), phase: r() * path.length, kind: "boat", color: col("#8a5a3c"), cabin: col("#f1e6cf") });
    }
    return out;
  }

  // ---------- Mahatma Gandhi Setu ----------

  const BX = BRIDGE_X;
  const profileZ = [-90, -93, -106, RIVER_N + 8, RIVER_N - 8, -340];
  for (let i = 0; i < profileZ.length - 1; i++) {
    const za = profileZ[i], zb = profileZ[i + 1];
    const ya = deck(za) + 0.3, yb = deck(zb) + 0.3;
    const w = 6;
    const q = (x: number, y: number, z: number) => [BX + x, y, z];
    k.quad(q(-w, ya, za), q(w, ya, za), q(w, yb, zb), q(-w, yb, zb), P.plinth);
    if (ya > 1 || yb > 1) {
      for (const s of [-1, 1]) {
        k.quad(q(s * w, ya, za), q(s * w, yb, zb), q(s * w, Math.max(0, yb - 1.4), zb), q(s * w, Math.max(0, ya - 1.4), za), P.plinthSide);
        k.line(q(s * w, ya, za), q(s * w, yb, zb));
        k.line(q(s * w, Math.max(0, ya - 1.4), za), q(s * w, Math.max(0, yb - 1.4), zb));
      }
    } else {
      k.line(q(-w, ya, za), q(-w, yb, zb));
      k.line(q(w, ya, za), q(w, yb, zb));
    }
  }
  for (let z = -112; z > RIVER_N + 8; z -= 14) {
    k.box(BX, 0, z, 4, 6 - 1.1, 3, P.stone);
  }
  // Railings and lamps along the level span.
  for (const s of [-1, 1]) k.box(BX + s * 5.85, 6.3, (-106 + RIVER_N + 8) / 2, 0.3, 0.9, -106 - (RIVER_N + 8), P.white);
  for (let z = -110; z > RIVER_N + 8; z -= 18)
    for (const s of [-1, 1]) lamp(BX + s * 5.6, z, s > 0 ? Math.PI : 0, 6.3);
  // Two-lane traffic over the river and back.
  {
    const pts: number[][] = [];
    for (let z = -88; z >= -330; z -= 2) pts.push([BX - LANE, deck(z) + (deck(z) > 0 ? 0.35 : 0.05), z]);
    for (let z = -330; z <= -88; z += 2) pts.push([BX + LANE, deck(z) + (deck(z) > 0 ? 0.35 : 0.05), z]);
    const path = resample(pts, true);
    for (let c = 0; c < (lowPower ? 4 : 8); c++) movers.push(car(path, 10, (c / (lowPower ? 4 : 8)) * path.length));
  }

  // ---------- Patna Junction and the railway ----------

  const RAIL = [134, 146];
  k.cap(rect(0, 140, 2400, 22), 0.05, P.gravel);
  for (const z of RAIL) {
    for (const s of [-1, 1]) k.box(0, 0.05, z + s * 0.75, 2400, 0.25, 0.22, P.rail);
    if (!lowPower) for (let x = -300; x < 300; x += 1.9) k.solidPrism(rect(x, z, 0.5, 2.5), 0.05, 0.12, P.sleeper, P.sleeper, false);
  }
  {
    const y = PLINTH;
    plinth(-60, 109, 60, 130.5);
    const hallTop = building(rect(0, 120, 72, 10), 2, P.brick, 1, y, col("#efe3d6"));
    for (const s of [-1, 1]) {
      const wt = building(rect(s * 44, 120, 16, 9), 1, P.brick, 1, y, col("#efe3d6"));
      k.box(s * 44, wt, 120, 16.6, 0.5, 9.6, P.white);
    }
    k.box(0, hallTop, 120, 72.6, 0.5, 10.6, P.white);
    // Portico and the clock tower.
    const pTop = building(rect(0, 112.5, 18, 5), 1, col("#efe3d6"), 0, y);
    k.box(0, pTop, 112.5, 18.6, 0.5, 5.6, P.white);
    const tTop = building(rect(0, 118, 9, 9), 6, P.brick, 1, y);
    k.hipRoof(0, tTop, 118, 9, 9, 5, P.roofOrange, 0, 0.8);
    k.stamp(T.clock, tr(0, tTop - 3, 113.4).multiply(M4().makeScale(2.2, 2.2, 1)));
    // Platform canopy.
    k.box(0, y, 128.5, 96, 0.6, 3, P.stone);
    for (let x = -45; x <= 45; x += 7.5) k.box(x, y + 0.6, 128.5, 0.3, 3.6, 0.3, P.dark);
    k.box(0, y + 4.2, 128.5, 98, 0.35, 5, P.white);
    k.box(0, 0.05, 140, 100, 0.9, 4, P.stone);
    for (let x = -45; x <= 45; x += 7.5) k.box(x, 0.95, 140, 0.3, 3.4, 0.3, P.dark);
    k.box(0, 4.35, 140, 100, 0.35, 5.5, P.white);
    // Autorickshaw stand in front of the station.
    for (let i = 0; i < 9; i++) {
      const ax = -54 + i * 2.2;
      k.box(ax, y, 113, 1.4, 1.3, 2.4, P.auto);
      k.box(ax, y + 1.3, 113.2, 1.5, 0.25, 2, P.autoTop);
    }
    for (let i = 0; i < 6; i++) {
      const c1 = pick(["#f6f3ec", "#d65a3a", "#e9b949", "#7fa7c9", "#3a3c3f"].map(col));
      k.box(36 + i * 2.6, y, 113.5, 1.7, 1, 3.4, c1);
      k.box(36 + i * 2.6, y + 1, 113.7, 1.5, 0.7, 1.8, col("#e9f0f4"));
    }
    palm(-58, 111);
    palm(58, 111);
    // Water tower beside the yard.
    k.box(68, 0, 118, 0.4, 9, 0.4, P.dark);
    k.box(72, 0, 118, 0.4, 9, 0.4, P.dark);
    k.box(68, 0, 122, 0.4, 9, 0.4, P.dark);
    k.box(72, 0, 122, 0.4, 9, 0.4, P.dark);
    k.solidPrism(k.ngon(70, 120, 3.2, 12), 9, 4, col("#c9d3d8"), col("#dfe5e8"));
  }
  const trains: Train[] = [
    { z: RAIL[0], dir: 1, speed: 12, offset: 0 },
    { z: RAIL[1], dir: -1, speed: 9, offset: 300 },
  ];

  // ---------- lane markings ----------

  const suppressed = (x0: number, z0: number, x1: number, z1: number) =>
    (x0 === x1 && x0 === -48 && Math.max(z0, z1) <= 8) ||
    (z0 === z1 && z0 === -40 && x0 >= -96 && x1 <= 0) ||
    (x0 === x1 && x0 === 96 && Math.max(z0, z1) <= -40) ||
    (x0 === x1 && x0 === -96 && z0 >= 8 && z1 <= 56);
  const dashes = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    for (let s = 8; s < len - 8; s += 6) {
      const x = ax + ux * s, z = az + uz * s;
      k.cap(rect(x, z, ux ? 2.6 : 0.3, uz ? 2.6 : 0.3), 0.03, P.dash, false);
    }
  };
  for (const z of ZS)
    for (let i = 0; i < XS.length - 1; i++) if (!suppressed(XS[i], z, XS[i + 1], z)) dashes(XS[i], z, XS[i + 1], z);
  for (const x of XS)
    for (let j = 0; j < ZS.length - 1; j++) if (!suppressed(x, ZS[j], x, ZS[j + 1])) dashes(x, ZS[j], x, ZS[j + 1]);
  for (const z of [8, 56]) {
    dashes(-420, z, -144, z);
    dashes(144, z, 420, z);
  }
  dashes(BX, -240, BX, -420);

  // ---------- outskirts: low houses and palms fading into the haze ----------

  const occupied = (x: number, z: number) =>
    (x > -156 && x < 156 && z > -100 && z < 156) ||
    (z > RIVER_N - 22 && z < -90) ||
    (z > 126 && z < 154) ||
    Math.abs(z - 8) < 9 ||
    Math.abs(z - 56) < 9 ||
    (Math.abs(x - BX) < 12 && z < -90);
  const step = lowPower ? 30 : 22;
  for (let gx = -420; gx <= 420; gx += step)
    for (let gz = -440; gz <= 300; gz += step) {
      const x = gx + between(-6, 6), z = gz + between(-6, 6);
      if (occupied(x, z)) continue;
      const far = Math.hypot(x, z * 1.2) / 460;
      const roll = r();
      if (roll < 0.42 * (1.1 - far)) {
        const w = between(6, 10), d = between(6, 9), rot = between(-0.2, 0.2);
        k.solidPrism(ensureCCW(roundRect(x, z, w + 3, d + 3, 1.2)), 0, 0.25, P.plinthSide, P.plinth);
        const floors = r() < 0.7 ? 1 : 2;
        const top = building(rect(x, z, w, d, rot), floors, pick(WALLS), 1, 0.25);
        k.hipRoof(x, top, z, w, d, Math.min(w, d) * 0.32, r() < 0.65 ? P.roofOrange : P.roofTerracotta, rot);
        if (r() < 0.6) palm(x + w * 0.7, z + d * 0.6, 0);
      } else if (roll < 0.8) {
        if (r() < 0.55) palm(x, z, 0, between(0.8, 1.1));
        else tree(x, z, 0, between(0.8, 1.1));
        if (r() < 0.4) tree(x + between(-4, 4), z + between(-4, 4), 0, between(0.7, 0.9));
      }
    }

  // Walkers on the Maidan ring path.
  const walkers = Array.from({ length: lowPower ? 14 : 30 }, () => ({
    radius: between(30.6, 32.9),
    speed: between(0.9, 1.5) * (r() < 0.5 ? 1 : -1),
    phase: r() * Math.PI * 2,
    color: pick(["#d65a3a", "#3f6fb5", "#f2f0ea", "#e9b949", "#5f9ea0", "#2f3133"].map(col)),
  }));

  return { geo: k.geometries(), movers, trains, walkers, glow: new Float32Array(glow), maidan: { x: -48, z: -40, y: PLINTH + 0.07 } };
}
