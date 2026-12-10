import * as THREE from "three";
import { METRES_PER_UNIT } from "@/lib/patna-geo";

/** Shape of public/map/patna.json (metres, origin Gandhi Maidan, x east, z south). */
export type Poly = { o: number[]; i: number[][] };
export type MapData = {
  water: Poly[];
  green: Poly[];
  pitch: Poly[];
  sand: Poly[];
  roads: Record<"major" | "mid" | "minor" | "service", number[][]>;
  bridges: { c: "major" | "mid" | "minor"; p: number[] }[];
  rail: number[][];
  buildings: { r: number[][]; h: number; c: number }[];
};

const S = 1 / METRES_PER_UNIT;

/** Building colours: Patna's painted plaster, plus Biscomaun (9) and Bihar Museum's weathered steel (10). */
export const PALETTE = [
  "#ede3cf", "#e4d0ae", "#e8cbc1", "#ecdca6", "#d5dbc8", "#d4d2cc", "#f1eee7", "#e2bf9e", "#c9d5da",
  "#dfe3e8", "#a86d4a",
].map((c) => new THREE.Color(c));

function finish(pos: number[], nrm: number[], idx?: number[], col?: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  if (col) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  if (idx) g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** True if triangle a-b-c (x, z in a Vector2) is counter-clockwise seen from +y, i.e. faces up. */
const facesUp = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2) =>
  (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) > 0;

const toV2 = (f: number[]) => {
  const out: THREE.Vector2[] = [];
  for (let k = 0; k + 1 < f.length; k += 2) out.push(new THREE.Vector2(f[k] * S, f[k + 1] * S));
  return out;
};

/** Flat filled polygons (water, parks...) merged into one geometry at height y. */
export function polygons(polys: Poly[], y: number) {
  const pos: number[] = [], nrm: number[] = [], idx: number[] = [];
  for (const p of polys) {
    const contour = toV2(p.o);
    const holes = p.i.map(toV2);
    if (contour.length < 3) continue;
    const base = pos.length / 3;
    for (const v of [contour, ...holes].flat()) {
      pos.push(v.x, y, v.y);
      nrm.push(0, 1, 0);
    }
    const all = [contour, ...holes].flat();
    for (const t of THREE.ShapeUtils.triangulateShape(contour, holes)) {
      const [a, b, c] = t;
      if (facesUp(all[a], all[b], all[c])) idx.push(base + a, base + b, base + c);
      else idx.push(base + a, base + c, base + b);
    }
  }
  return finish(pos, nrm, idx);
}

/**
 * Lines as flat ribbons of the given width (metres). Each segment is a quad
 * extended by half a width at both ends so joints overlap cleanly. With
 * `stride` 3 the third value of each point is its height in metres (bridges).
 */
export function ribbons(lines: number[][], width: number, y: number, stride = 2) {
  const pos: number[] = [], nrm: number[] = [], idx: number[] = [];
  const hw = (width / 2) * S;
  for (const l of lines) {
    for (let k = 0; k + stride < l.length; k += stride) {
      const ax = l[k] * S, az = l[k + 1] * S, bx = l[k + stride] * S, bz = l[k + stride + 1] * S;
      const ay = y + (stride === 3 ? l[k + 2] * S : 0);
      const by = y + (stride === 3 ? l[k + stride + 2] * S : 0);
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-4) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      const nx = -uz * hw, nz = ux * hw;
      const ex = ux * hw, ez = uz * hw;
      const base = pos.length / 3;
      pos.push(ax - ex + nx, ay, az - ez + nz, ax - ex - nx, ay, az - ez - nz, bx + ex + nx, by, bz + ez + nz, bx + ex - nx, by, bz + ez - nz);
      nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }
  return finish(pos, nrm, idx);
}

/** Vertical skirts under bridge decks so they read as solid slabs. */
export function deckSides(lines: number[][], width: number, depth: number) {
  const pos: number[] = [], nrm: number[] = [];
  const hw = (width / 2) * S;
  for (const l of lines) {
    for (let k = 0; k + 3 < l.length; k += 3) {
      const ax = l[k] * S, az = l[k + 1] * S, ay = l[k + 2] * S, bx = l[k + 3] * S, bz = l[k + 4] * S, by = l[k + 5] * S;
      if (ay < 0.05 && by < 0.05) continue;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-4) continue;
      const nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (const side of [-1, 1]) {
        const ox = nx * hw * side, oz = nz * hw * side;
        const quad: V3[] = [
          [ax + ox, ay + 0.06, az + oz], [bx + ox, by + 0.06, bz + oz], [ax + ox, ay - depth, az + oz],
          [bx + ox, by + 0.06, bz + oz], [bx + ox, by - depth, bz + oz], [ax + ox, ay - depth, az + oz],
        ];
        pushOriented(pos, nrm, quad.slice(0, 3), [nx * side, 0, nz * side]);
        pushOriented(pos, nrm, quad.slice(3), [nx * side, 0, nz * side]);
      }
    }
  }
  return finish(pos, nrm);
}

/** Pier positions under elevated decks, roughly every 60 m. */
export function piers(bridges: MapData["bridges"]) {
  const out: { x: number; z: number; h: number }[] = [];
  for (const b of bridges) {
    let acc = 0;
    for (let k = 0; k + 3 < b.p.length; k += 3) {
      acc += Math.hypot(b.p[k + 3] - b.p[k], b.p[k + 4] - b.p[k + 1]);
      if (acc > 60 && b.p[k + 5] > 4) {
        out.push({ x: b.p[k + 3] * S, z: b.p[k + 4] * S, h: b.p[k + 5] * S });
        acc = 0;
      }
    }
  }
  return out;
}

/** Mapped OSM buildings: extruded footprints with flat roofs, coloured per building. */
export function extruded(buildings: MapData["buildings"]) {
  const pos: number[] = [], nrm: number[] = [], col: number[] = [];
  const wall = new THREE.Color(), roof = new THREE.Color();
  const roofGrey = new THREE.Color("#b9b4aa");
  for (const b of buildings) {
    const h = b.h * S;
    wall.copy(PALETTE[b.c] ?? PALETTE[0]);
    roof.copy(wall).lerp(roofGrey, 0.55);
    for (const r of b.r) {
      const v = toV2(r);
      for (let k = 0; k < v.length; k++) {
        const a = v[k], c = v[(k + 1) % v.length];
        const dx = c.x - a.x, dz = c.y - a.y;
        const len = Math.hypot(dx, dz) || 1;
        const nx = dz / len, nz = -dx / len;
        const n: V3 = [nx, 0, nz];
        pushOriented(pos, nrm, [[a.x, 0, a.y], [a.x, h, a.y], [c.x, h, c.y]], n, col, wall);
        pushOriented(pos, nrm, [[a.x, 0, a.y], [c.x, h, c.y], [c.x, 0, c.y]], n, col, wall);
      }
      for (const t of THREE.ShapeUtils.triangulateShape(v, [])) {
        pushOriented(pos, nrm, t.map((i) => [v[i].x, h, v[i].y] as V3), [0, 1, 0], col, roof);
      }
    }
  }
  return finish(pos, nrm, undefined, col);
}

type V3 = [number, number, number];

/** Push a triangle wound so its front face points along n (so single-sided materials light it correctly). */
function pushOriented(pos: number[], nrm: number[], tri: V3[], n: V3, col?: number[], c?: THREE.Color) {
  const [a, b, d] = tri;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  const ordered = cx * n[0] + cy * n[1] + cz * n[2] >= 0 ? [a, b, d] : [a, d, b];
  for (const p of ordered) {
    pos.push(p[0], p[1], p[2]);
    nrm.push(n[0], n[1], n[2]);
    if (col && c) col.push(c.r, c.g, c.b);
  }
}

const dummy = new THREE.Object3D();

/**
 * Generated infill (patna-infill.bin): 7 int16 per building —
 * x m, z m, width dm, depth dm, angle ×1e4, height dm, colour | tank << 4.
 * Returns instanced walls, roof slabs and rooftop water tanks.
 */
export function infill(buf: ArrayBuffer, unitBox: THREE.BufferGeometry, lowPower: boolean) {
  const d = new Int16Array(buf);
  const n = d.length / 7;
  const wallsMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.92 });
  const roofMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95 });
  const tankMat = new THREE.MeshStandardMaterial({ color: "#2b2c2e", roughness: 0.6 });
  const tankGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const walls = new THREE.InstancedMesh(unitBox, wallsMat, n);
  const roofs = new THREE.InstancedMesh(unitBox, roofMat, lowPower ? 0 : n);
  let tankCount = 0;
  for (let i = 0; i < n; i++) if (d[i * 7 + 6] & 16) tankCount++;
  const tanks = new THREE.InstancedMesh(tankGeo, tankMat, lowPower ? 0 : tankCount);
  const roofGrey = new THREE.Color("#bdb8ae");
  const c = new THREE.Color();
  let t = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 7;
    const x = d[o] * S, z = d[o + 1] * S, w = (d[o + 2] / 10) * S, dep = (d[o + 3] / 10) * S;
    const ang = d[o + 4] / 1e4, h = (d[o + 5] / 10) * S, ci = d[o + 6] & 15, tank = d[o + 6] & 16;
    dummy.position.set(x, h / 2, z);
    dummy.rotation.set(0, -ang, 0);
    dummy.scale.set(w, h, dep);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    walls.setColorAt(i, PALETTE[ci]);
    if (!lowPower) {
      dummy.position.y = h + 0.004;
      dummy.scale.set(w * 0.9, 0.01, dep * 0.9);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);
      roofs.setColorAt(i, c.copy(PALETTE[ci]).lerp(roofGrey, 0.6));
    }
    if (tank && !lowPower) {
      // Black plastic water tank on the roof, a fixture of Patna skylines.
      const r = 0.065;
      dummy.position.set(x + Math.cos(-ang) * w * 0.25, h + 0.05, z + Math.sin(-ang) * -w * 0.25);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(r * 2, 0.08, r * 2);
      dummy.updateMatrix();
      tanks.setMatrixAt(t++, dummy.matrix);
    }
  }
  walls.castShadow = walls.receiveShadow = true;
  roofs.receiveShadow = true;
  for (const m of [walls, roofs, tanks]) {
    if (m.count === 0) continue;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }
  const dispose = () => {
    [walls, roofs, tanks].forEach((m) => m.dispose());
    [wallsMat, roofMat, tankMat].forEach((m) => m.dispose());
    tankGeo.dispose();
  };
  return { meshes: [walls, roofs, tanks], dispose, count: n };
}
