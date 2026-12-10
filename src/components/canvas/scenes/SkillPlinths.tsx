"use client";

import { useMemo } from "react";
import { mat, unitCylinder } from "../materials";
import { Block, Blocks, type Instance } from "../primitives";

/** Skills: four plinths, one per discipline, each carrying a plain emblem. */
export function SkillPlinths() {
  const serverRack = useMemo<Instance[]>(
    () => [0, 1, 2, 3].map((i) => ({ p: [1.5, 1.75 + i * 0.26, 1.5], s: [1, 0.16, 0.8] })),
    [],
  );
  const vectorBars = useMemo<Instance[]>(
    () =>
      [0.5, 0.9, 0.35, 0.7, 1.05, 0.6].map((h, i) => ({
        p: [1.05 + i * 0.18, 2.6 + h / 2, -1.5],
        s: [0.08, h, 0.08],
      })),
    [],
  );
  return (
    <group>
      {/* Frontend: a glass pane */}
      <Block size={[1.7, 1.1, 1.7]} position={[-1.5, 0.55, 1.5]} />
      <Block size={[1.2, 0.8, 0.05]} position={[-1.5, 1.6, 1.5]} material={mat.glass} shadow={false} />
      <Block size={[1.24, 0.03, 0.08]} position={[-1.5, 1.14, 1.5]} material={mat.metal} />
      {/* Backend: stacked service units */}
      <Block size={[1.7, 1.6, 1.7]} position={[1.5, 0.8, 1.5]} />
      <Blocks items={serverRack} material={mat.concreteDark} />
      {/* Infrastructure: a storage drum */}
      <Block size={[1.7, 2, 1.7]} position={[-1.5, 1, -1.5]} />
      <Block size={[0.9, 0.9, 0.9]} position={[-1.5, 2.45, -1.5]} geometry={unitCylinder} material={mat.metal} />
      {/* AI: an embedding vector */}
      <Block size={[1.7, 2.6, 1.7]} position={[1.5, 1.3, -1.5]} />
      <Blocks items={vectorBars} material={mat.metal} />
      <Block size={[1.74, 0.03, 1.74]} position={[1.5, 2.6, -1.5]} material={mat.accent} shadow={false} />
      <Block size={[5.6, 0.1, 5.6]} position={[0, 0.05, 0]} material={mat.concreteDark} />
    </group>
  );
}
