"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneStore } from "@/lib/scene-store";
import { mat, unitBox } from "../materials";
import { Block, Blocks, type Instance } from "../primitives";

/** Slab heights: index 0 client (top), 1 services, 2 data (bottom). */
const LAYER_Y = [4.2, 2.6, 1];

/**
 * Architecture: the system as three floors (client, services, data) on shared
 * columns. Selecting a component in the HTML diagram outlines its floor.
 */
export function LayerStack() {
  const band = useRef<THREE.Mesh>(null);
  const columns = useMemo<Instance[]>(
    () =>
      [
        [-2.6, -1.6],
        [2.6, -1.6],
        [-2.6, 1.6],
        [2.6, 1.6],
      ].map(([x, z]) => ({ p: [x, 2.2, z], s: [0.22, 4.4, 0.22] })),
    [],
  );
  const units = useMemo<Instance[]>(
    () => [
      // client
      { p: [0, LAYER_Y[0] + 0.35, 0], s: [2.6, 0.5, 1.6] },
      // services: api, auth, ai
      { p: [-1.6, LAYER_Y[1] + 0.4, 0], s: [1.2, 0.6, 1.4] },
      { p: [0, LAYER_Y[1] + 0.3, 0.4], s: [0.9, 0.4, 0.9] },
      { p: [1.6, LAYER_Y[1] + 0.45, -0.2], s: [1.1, 0.7, 1.2] },
      // data: db, cache
      { p: [-1, LAYER_Y[2] + 0.45, 0], s: [1.8, 0.7, 1.6] },
      { p: [1.4, LAYER_Y[2] + 0.3, 0.3], s: [1, 0.4, 1] },
    ],
    [],
  );

  useFrame((state, dt) => {
    const b = band.current;
    if (!b) return;
    const layer = sceneStore.archLayer;
    b.visible = layer >= 0;
    if (layer < 0) return;
    const target = LAYER_Y[layer] - 0.12;
    const k = sceneStore.reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    b.position.y += (target - b.position.y) * k;
    if (Math.abs(target - b.position.y) > 0.002) state.invalidate();
  });

  return (
    <group>
      <Block size={[7.4, 0.1, 5]} position={[0, 0.05, 0]} material={mat.concreteDark} />
      {LAYER_Y.map((y) => (
        <Block key={y} size={[6, 0.18, 3.8]} position={[0, y, 0]} />
      ))}
      <Blocks items={columns} material={mat.metal} />
      <Blocks items={units} material={mat.concreteDark} />
      <mesh ref={band} geometry={unitBox} material={mat.accent} position={[0, LAYER_Y[1] - 0.12, 0]} scale={[6.06, 0.03, 3.86]} visible={false} dispose={null} />
      {/* External integrations sit outside the stack */}
      <Block size={[0.9, 1.6, 0.9]} position={[4.6, 0.8, 0.6]} />
      <Block size={[1.6, 0.03, 0.03]} position={[3.6, 1.2, 0.6]} material={mat.metal} shadow={false} />
    </group>
  );
}
