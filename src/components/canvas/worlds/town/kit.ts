import * as THREE from "three";

/**
 * Geometry kit for the miniature town. Everything static is appended into a
 * few big buffers (one draw call per material) and every solid also writes
 * its crease edges into one line buffer, which gives the inked outline look.
 */

export type C = THREE.Color;
export const col = (hex: string) => new THREE.Color(hex);

/** Window style per wall: 0 plain, 1 punched windows, 2 glass bands. */
export type WinStyle = 0 | 1 | 2;

/** One bay of the window texture, in scene units (≈ metres). */
export const BAY = 3.6;
export const FLOOR = 3.4;

type Template = { pos: Float32Array; col: Float32Array; edges: Float32Array };

const v = new THREE.Vector3();

export class Kit {
  /** Walls: position, colour, uv (window space), window style. */
  wPos: number[] = [];
  wCol: number[] = [];
  wUv: number[] = [];
  wSty: number[] = [];
  /** Everything else that is solid: position, colour. */
  sPos: number[] = [];
  sCol: number[] = [];
  /** Water surfaces. */
  water: number[] = [];
  /** Outline segments. */
  lines: number[] = [];

  // ---------- low level ----------

  tri(a: number[], b: number[], c: number[], color: C) {
    this.sPos.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) this.sCol.push(color.r, color.g, color.b);
  }

  /** Quad a-b-c-d (counter-clockwise seen from the front). */
  quad(a: number[], b: number[], c: number[], d: number[], color: C) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }

  line(a: number[], b: number[]) {
    this.lines.push(...a, ...b);
  }

  loop(pts: number[][]) {
    for (let k = 0; k < pts.length; k++) this.line(pts[k], pts[(k + 1) % pts.length]);
  }

  // ---------- solids ----------

  /**
   * Vertical prism from a footprint (x, z pairs, counter-clockwise seen from above),
   * from y0 to y0 + h. Walls go to the window buffer, the top cap to the solid buffer.
   */
  prism(foot: number[][], y0: number, h: number, wall: C, top: C | null, win: WinStyle = 0, outline = true) {
    const n = foot.length;
    const floors = Math.max(1, Math.round(h / FLOOR));
    const y1 = y0 + h;
    for (let k = 0; k < n; k++) {
      const [ax, az] = foot[k];
      const [bx, bz] = foot[(k + 1) % n];
      const len = Math.hypot(bx - ax, bz - az);
      const bays = Math.max(1, Math.round(len / BAY));
      const vTop = win ? floors : 0;
      // Outward-facing quad: a-bottom, b-bottom, b-top, a-top seen from outside.
      const p = [ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az];
      const uv = win ? [0, 0, bays, 0, bays, vTop, 0, 0, bays, vTop, 0, vTop] : new Array(12).fill(0);
      this.wPos.push(...p);
      this.wUv.push(...uv);
      for (let i = 0; i < 6; i++) {
        this.wCol.push(wall.r, wall.g, wall.b);
        this.wSty.push(win);
      }
      if (outline) this.line([ax, y0, az], [ax, y1, az]);
    }
    if (top) this.cap(foot, y1, top, false);
    if (outline) {
      this.loop(foot.map(([x, z]) => [x, y1, z]));
      if (y0 > 0.05) this.loop(foot.map(([x, z]) => [x, y0, z]));
    }
  }

  /** Flat polygon facing up (counter-clockwise from above). */
  cap(foot: number[][], y: number, color: C, outline = true) {
    const contour = foot.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const A = [foot[a][0], y, foot[a][1]], B = [foot[b][0], y, foot[b][1]], Cc = [foot[c][0], y, foot[c][1]];
      // Up-facing winding in x/z: (b - a) x (c - a) must have negative y component flipped.
      const cross = (B[2] - A[2]) * (Cc[0] - A[0]) - (B[0] - A[0]) * (Cc[2] - A[2]);
      if (cross > 0) this.tri(A, B, Cc, color);
      else this.tri(A, Cc, B, color);
    }
    if (outline) this.loop(foot.map(([x, z]) => [x, y, z]));
  }

  /** Axis-aligned (optionally rotated about y) box as a plain solid with outline. */
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, color: C, rot = 0, top?: C) {
    const foot = rect(cx, cz, w, d, rot);
    this.solidPrism(foot, y0, h, color, top ?? color);
  }

  /** Prism drawn into the solid buffer (no windows). */
  solidPrism(foot: number[][], y0: number, h: number, side: C, top: C | null, outline = true) {
    const n = foot.length;
    const y1 = y0 + h;
    for (let k = 0; k < n; k++) {
      const [ax, az] = foot[k];
      const [bx, bz] = foot[(k + 1) % n];
      this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], side);
      if (outline) this.line([ax, y0, az], [ax, y1, az]);
    }
    if (top) this.cap(foot, y1, top, false);
    if (outline) {
      this.loop(foot.map(([x, z]) => [x, y1, z]));
      if (y0 > 0.05) this.loop(foot.map(([x, z]) => [x, y0, z]));
    }
  }

  /** Hip roof over a footprint quad, with eaves overhang. */
  hipRoof(cx: number, y: number, cz: number, w: number, d: number, rise: number, color: C, rot = 0, over = 0.6): void {
    if (d > w) {
      this.hipRoof(cx, y, cz, d, w, rise, color, rot + Math.PI / 2, over);
      return;
    }
    const W = w / 2 + over, D = d / 2 + over;
    const ridge = Math.max(0, W - D);
    const ridgeD = Math.max(0, D - W);
    const c = Math.cos(rot), s = Math.sin(rot);
    const P = (x: number, yy: number, z: number) => [cx + x * c + z * s, yy, cz - x * s + z * c];
    const e = [P(-W, y, -D), P(W, y, -D), P(W, y, D), P(-W, y, D)];
    const r1 = P(-ridge, y + rise, -ridgeD), r2 = P(ridge, y + rise, ridgeD);
    const shade = color.clone().multiplyScalar(0.92);
    // Four slopes; the long sides are trapezoids when the ridge has length.
    this.quad(e[3], e[2], r2, r1, color);
    this.quad(e[1], e[0], r1, r2, shade);
    this.tri(e[0], e[3], r1, shade);
    this.tri(e[2], e[1], r2, color);
    this.loop(e);
    this.line(r1, r2);
    for (let k = 0; k < 4; k++) this.line(e[k], k === 0 || k === 3 ? r1 : r2);
    // Soffit so the overhang reads as a thin slab from below.
    this.cap([...e].reverse().map((p) => [p[0], p[2]]), y - 0.001, shade, false);
  }

  /** Cylinder / n-gon tower (n sides) as windowed walls or a solid. */
  ngon(cx: number, cz: number, r: number, n: number, rot = 0) {
    return Array.from({ length: n }, (_, k) => {
      const a = rot + (k / n) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cz - Math.sin(a) * r];
    });
  }

  /** Stamp a template (pre-coloured, pre-outlined) with a transform. */
  stamp(t: Template, m: THREE.Matrix4, tint?: C) {
    for (let k = 0; k < t.pos.length; k += 3) {
      v.set(t.pos[k], t.pos[k + 1], t.pos[k + 2]).applyMatrix4(m);
      this.sPos.push(v.x, v.y, v.z);
      if (tint) this.sCol.push(t.col[k] * tint.r, t.col[k + 1] * tint.g, t.col[k + 2] * tint.b);
      else this.sCol.push(t.col[k], t.col[k + 1], t.col[k + 2]);
    }
    for (let k = 0; k < t.edges.length; k += 3) {
      v.set(t.edges[k], t.edges[k + 1], t.edges[k + 2]).applyMatrix4(m);
      this.lines.push(v.x, v.y, v.z);
    }
  }

  waterPoly(foot: number[][], y: number) {
    const contour = foot.map(([x, z]) => new THREE.Vector2(x, z));
    for (const t of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const [a, b, c] = t.map((i) => [foot[i][0], y, foot[i][1]]);
      const cross = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      this.water.push(...a, ...(cross > 0 ? b : c), ...(cross > 0 ? c : b));
    }
  }

  // ---------- output ----------

  geometries() {
    const walls = new THREE.BufferGeometry();
    walls.setAttribute("position", new THREE.Float32BufferAttribute(this.wPos, 3));
    walls.setAttribute("color", new THREE.Float32BufferAttribute(this.wCol, 3));
    walls.setAttribute("uv", new THREE.Float32BufferAttribute(this.wUv, 2));
    walls.setAttribute("wstyle", new THREE.Float32BufferAttribute(this.wSty, 1));
    walls.computeVertexNormals();
    const solid = new THREE.BufferGeometry();
    solid.setAttribute("position", new THREE.Float32BufferAttribute(this.sPos, 3));
    solid.setAttribute("color", new THREE.Float32BufferAttribute(this.sCol, 3));
    solid.computeVertexNormals();
    const water = new THREE.BufferGeometry();
    water.setAttribute("position", new THREE.Float32BufferAttribute(this.water, 3));
    water.computeVertexNormals();
    const lines = new THREE.BufferGeometry();
    lines.setAttribute("position", new THREE.Float32BufferAttribute(this.lines, 3));
    for (const g of [walls, solid, water, lines]) g.computeBoundingSphere();
    return { walls, solid, water, lines };
  }
}

/** Rectangle footprint, counter-clockwise seen from above (+y), optionally rotated about y. */
export function rect(cx: number, cz: number, w: number, d: number, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [
    [-w / 2, d / 2],
    [w / 2, d / 2],
    [w / 2, -d / 2],
    [-w / 2, -d / 2],
  ].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]);
}

/** Rounded rectangle footprint (same winding as rect()). */
export function roundRect(cx: number, cz: number, w: number, d: number, r: number, seg = 4) {
  const out: number[][] = [];
  const centres = [
    [w / 2 - r, d / 2 - r],
    [-w / 2 + r, d / 2 - r],
    [-w / 2 + r, -d / 2 + r],
    [w / 2 - r, -d / 2 + r],
  ];
  centres.forEach(([x, z], q) => {
    for (let k = 0; k <= seg; k++) {
      const a = (q + k / seg) * (Math.PI / 2);
      out.push([cx + x + Math.cos(a) * r, cz + z + Math.sin(a) * r]);
    }
  });
  return ensureCCW(out);
}

/** Circle footprint. */
export function circle(cx: number, cz: number, r: number, n = 48) {
  return ensureCCW(Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  }));
}

/** Make a footprint wind the way rect() does (positive shoelace in x/z). */
export function ensureCCW(pts: number[][]) {
  let s = 0;
  for (let k = 0; k < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % pts.length];
    s += ax * bz - bx * az;
  }
  const ref = rect(0, 0, 2, 2);
  let r = 0;
  for (let k = 0; k < 4; k++) {
    const [ax, az] = ref[k], [bx, bz] = ref[(k + 1) % 4];
    r += ax * bz - bx * az;
  }
  return Math.sign(s) === Math.sign(r) ? pts : [...pts].reverse();
}

/** Bake a small multi-part template (geometry with colour) and its crease edges. */
export function template(parts: { geo: THREE.BufferGeometry; color: C; m?: THREE.Matrix4 }[], angle = 25): Template {
  const pos: number[] = [], cl: number[] = [], edges: number[] = [];
  for (const { geo, color, m } of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()) as THREE.BufferGeometry;
    if (m) g.applyMatrix4(m);
    const p = g.getAttribute("position");
    for (let k = 0; k < p.count; k++) {
      pos.push(p.getX(k), p.getY(k), p.getZ(k));
      cl.push(color.r, color.g, color.b);
    }
    const e = new THREE.EdgesGeometry(g, angle);
    edges.push(...(e.getAttribute("position").array as Float32Array));
    e.dispose();
    g.dispose();
  }
  return { pos: new Float32Array(pos), col: new Float32Array(cl), edges: new Float32Array(edges) };
}

/** Deterministic PRNG so the town is the same on every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
