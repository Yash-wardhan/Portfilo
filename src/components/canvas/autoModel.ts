import * as THREE from "three";
import { col, template } from "./worlds/town/kit";

/**
 * The auto-rickshaw you ride: yellow body, black canopy, green trim. Shared by
 * the miniature town and the real map's three.js layer.
 */
/** Geometry (vertex-coloured) and crease outlines of the auto. Local +x is forward, +y up; about 3.6 units long. */
export function autoGeometries() {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wheel = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2);
  const B = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(w, h, d));
  const yellow = col("#f2c14a"), black = col("#2b2a28"), green = col("#3f7a55"), white = col("#fbf7ee"), tyre = col("#222120");
  const t = template([
    { geo: box, color: yellow, m: B(-0.2, 0.95, 0, 3.0, 1.0, 1.9) },
    { geo: box, color: yellow, m: B(1.55, 1.25, 0, 0.9, 1.6, 1.25) },
    { geo: box, color: green, m: B(-0.2, 0.47, 0, 3.1, 0.14, 1.95) },
    { geo: box, color: black, m: B(-0.15, 2.95, 0, 3.3, 0.32, 2.05) },
    { geo: box, color: black, m: B(1.1, 2.15, 0.85, 0.1, 1.4, 0.1) },
    { geo: box, color: black, m: B(1.1, 2.15, -0.85, 0.1, 1.4, 0.1) },
    { geo: box, color: black, m: B(-1.6, 2.15, 0.85, 0.1, 1.4, 0.1) },
    { geo: box, color: black, m: B(-1.6, 2.15, -0.85, 0.1, 1.4, 0.1) },
    { geo: box, color: green, m: B(-1.25, 1.85, 0, 0.3, 0.9, 1.75) },
    { geo: box, color: white, m: B(2.02, 1.55, 0, 0.08, 0.35, 0.5) },
    { geo: wheel, color: tyre, m: B(1.7, 0.42, 0, 0.42, 0.42, 0.3) },
    { geo: wheel, color: tyre, m: B(-1.2, 0.42, 1.0, 0.42, 0.42, 0.3) },
    { geo: wheel, color: tyre, m: B(-1.2, 0.42, -1.0, 0.42, 0.42, 0.3) },
  ]);
  box.dispose();
  wheel.dispose();
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.BufferAttribute(t.pos, 3));
  mesh.setAttribute("color", new THREE.BufferAttribute(t.col, 3));
  mesh.computeVertexNormals();
  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.BufferAttribute(t.edges, 3));
  return { mesh, lines };
}

