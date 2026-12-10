import * as THREE from "three";

/**
 * Shared GPU resources. Every solid in the scene is the same unit box (or one
 * of two other primitives) scaled per mesh, drawn with one of six materials,
 * which keeps shader programs and buffers to a minimum.
 */
export const unitBox = new THREE.BoxGeometry(1, 1, 1);
export const unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 40);
export const unitSphere = new THREE.SphereGeometry(0.5, 24, 16);

export const mat = {
  concrete: new THREE.MeshStandardMaterial({ color: "#9b9da1", roughness: 0.94, metalness: 0 }),
  concreteDark: new THREE.MeshStandardMaterial({ color: "#5a5c61", roughness: 0.9, metalness: 0 }),
  metal: new THREE.MeshStandardMaterial({ color: "#c2c5cb", roughness: 0.28, metalness: 1 }),
  glass: new THREE.MeshStandardMaterial({
    color: "#b4bfd0",
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.2,
    envMapIntensity: 1.8,
    depthWrite: false,
  }),
  accent: new THREE.MeshBasicMaterial({ color: "#7899c8", toneMapped: false }),
  light: new THREE.MeshBasicMaterial({ color: "#c9ccd1", toneMapped: false }),
  floor: new THREE.MeshStandardMaterial({ color: "#232529", roughness: 0.62, metalness: 0.1 }),
};

export function disposeShared() {
  unitBox.dispose();
  unitCylinder.dispose();
  unitSphere.dispose();
  Object.values(mat).forEach((m) => m.dispose());
}
