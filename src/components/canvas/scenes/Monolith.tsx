"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneStore } from "@/lib/scene-store";
import { mat } from "../materials";
import { Block } from "../primitives";

/** Hero and closing: a concrete portal on a plinth, one glass fin, one floating form. */
export function Monolith({ floating = true }: { floating?: boolean }) {
  const form = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!form.current || sceneStore.reducedMotion) return;
    const t = state.clock.elapsedTime;
    form.current.rotation.y = t * 0.12;
    form.current.position.y = 4.1 + Math.sin(t * 0.5) * 0.08;
  });
  return (
    <group>
      <Block size={[9, 0.3, 6]} position={[0, 0.15, 0]} material={mat.concreteDark} />
      <Block size={[0.7, 6.4, 3.2]} position={[-1.9, 3.5, 0]} />
      <Block size={[0.7, 6.4, 3.2]} position={[1.9, 3.5, 0]} />
      <Block size={[4.5, 0.6, 3.2]} position={[0, 7, 0]} />
      {/* Offset wall and glass fin give the portal depth */}
      <Block size={[0.4, 4.4, 5]} position={[3.6, 2.5, -1.2]} material={mat.concreteDark} />
      <Block size={[0.06, 5.2, 2.6]} position={[-3.2, 2.9, 0.6]} material={mat.glass} shadow={false} />
      {/* Light slot inside the portal */}
      <Block size={[0.04, 6, 0.04]} position={[-1.53, 3.5, 1.4]} material={mat.accent} shadow={false} />
      <Block size={[3.1, 0.03, 0.03]} position={[0, 6.68, -1.4]} material={mat.light} shadow={false} />
      {/* Approach steps */}
      <Block size={[3, 0.12, 1.2]} position={[0, 0.06, 4.2]} material={mat.concreteDark} />
      <Block size={[3, 0.12, 1.2]} position={[0, 0.06, 6]} material={mat.concreteDark} />
      {floating && (
        <group ref={form} position={[0, 4.1, 0]} rotation={[0.5, 0.6, 0.2]}>
          <Block size={[0.9, 0.9, 0.9]} position={[0, 0, 0]} material={mat.metal} />
        </group>
      )}
    </group>
  );
}
