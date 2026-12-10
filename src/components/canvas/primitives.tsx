"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneStore } from "@/lib/scene-store";
import { mat, unitBox } from "./materials";

export const STATION_SPACING = 40;

type V3 = [number, number, number];

type BlockProps = {
  size: V3;
  position: V3;
  rotation?: V3;
  material?: THREE.Material;
  geometry?: THREE.BufferGeometry;
  shadow?: boolean;
};

/** A scaled shared primitive. `dispose={null}` because resources are shared. */
export function Block({
  size,
  position,
  rotation,
  material = mat.concrete,
  geometry = unitBox,
  shadow = true,
}: BlockProps) {
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={position}
      rotation={rotation}
      scale={size}
      castShadow={shadow}
      receiveShadow={shadow}
      dispose={null}
    />
  );
}

export type Instance = { p: V3; s: V3 };

const dummy = new THREE.Object3D();

/** Repeated boxes (columns, bars, markers) in a single draw call. */
export function Blocks({
  items,
  material = mat.concrete,
  shadow = true,
}: {
  items: Instance[];
  material?: THREE.Material;
  shadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      dummy.position.set(...it.p);
      dummy.scale.set(...it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[unitBox, material, items.length]}
      castShadow={shadow}
      receiveShadow={shadow}
      dispose={null}
    />
  );
}

/**
 * Places a chapter's structure along the path and hides it when the camera is
 * more than a chapter away, so only two or three stations are ever drawn.
 */
export function Station({ index, children }: { index: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = sceneStore.progress;
    g.visible = t > index - 0.75 && t < index + 1.75;
  });
  return (
    <group ref={ref} position={[0, 0, -index * STATION_SPACING]}>
      {children}
    </group>
  );
}
