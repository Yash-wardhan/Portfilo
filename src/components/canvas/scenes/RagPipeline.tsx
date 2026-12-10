"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneStore } from "@/lib/scene-store";
import { mat, unitBox, unitCylinder, unitSphere } from "../materials";
import { Block, Blocks, type Instance } from "../primitives";

const X = [-5, -3, -1, 1, 3, 5];

/**
 * AI Engineering: the six RAG stages as physical stations on a rail.
 * The accent marker sits under whichever stage is selected in the HTML diagram,
 * and a single token travels the rail from query to response.
 */
export function RagPipeline() {
  const marker = useRef<THREE.Mesh>(null);
  const token = useRef<THREE.Mesh>(null);

  const bars = useMemo<Instance[]>(
    () =>
      [0.5, 0.95, 0.4, 0.75, 1.1, 0.6, 0.85].map((h, i) => ({
        p: [X[1] - 0.36 + i * 0.12, 1.25 + h / 2, 0],
        s: [0.06, h, 0.06],
      })),
    [],
  );
  const chunks = useMemo<Instance[]>(
    () => [0, 1, 2].map((i) => ({ p: [X[3], 1.4 + i * 0.3, 0], s: [0.8, 0.16, 0.6] })),
    [],
  );
  const pedestals = useMemo<Instance[]>(
    () => X.map((x) => ({ p: [x, 0.6, 0], s: [1.1, 1.2, 1.1] })),
    [],
  );

  useFrame((state, dt) => {
    const m = marker.current;
    if (m) {
      const target = X[sceneStore.ragStage] ?? X[0];
      const k = sceneStore.reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 6);
      m.position.x += (target - m.position.x) * k;
      if (Math.abs(target - m.position.x) > 0.002) state.invalidate();
    }
    const tk = token.current;
    if (tk) {
      tk.visible = !sceneStore.reducedMotion;
      tk.position.x = -5 + ((state.clock.elapsedTime * 1.1) % 10);
    }
  });

  return (
    <group>
      <Block size={[12.5, 0.1, 2.2]} position={[0, 0.05, 0]} material={mat.concreteDark} />
      <Blocks items={pedestals} />
      {/* Rail connecting the stages */}
      <Block size={[10, 0.03, 0.03]} position={[0, 1.22, 0.62]} material={mat.metal} shadow={false} />
      <mesh ref={token} geometry={unitSphere} material={mat.light} position={[-5, 1.22, 0.62]} scale={0.09} dispose={null} />
      <mesh ref={marker} geometry={unitBox} material={mat.accent} position={[X[0], 1.215, 0]} scale={[1.14, 0.03, 1.14]} dispose={null} />
      {/* 0 Query: a single sheet */}
      <Block size={[0.7, 0.9, 0.04]} position={[X[0], 1.7, 0]} rotation={[0, 0.3, 0]} material={mat.glass} shadow={false} />
      {/* 1 Embedding: the vector */}
      <Blocks items={bars} material={mat.metal} />
      {/* 2 Vector database */}
      <Block size={[0.8, 0.28, 0.8]} position={[X[2], 1.36, 0]} geometry={unitCylinder} material={mat.metal} />
      <Block size={[0.8, 0.28, 0.8]} position={[X[2], 1.7, 0]} geometry={unitCylinder} material={mat.metal} />
      <Block size={[0.8, 0.28, 0.8]} position={[X[2], 2.04, 0]} geometry={unitCylinder} material={mat.metal} />
      {/* 3 Retrieved context */}
      <Blocks items={chunks} material={mat.concreteDark} />
      {/* 4 LLM */}
      <Block size={[0.9, 0.9, 0.9]} position={[X[4], 1.67, 0]} material={mat.concreteDark} />
      <Block size={[1, 0.04, 1]} position={[X[4], 2.14, 0]} material={mat.metal} />
      {/* 5 Response */}
      <Block size={[0.7, 0.9, 0.04]} position={[X[5], 1.7, 0]} rotation={[0, -0.3, 0]} material={mat.glass} shadow={false} />
      <Block size={[0.5, 0.03, 0.02]} position={[X[5], 1.85, 0.05]} rotation={[0, -0.3, 0]} material={mat.light} shadow={false} />
    </group>
  );
}

