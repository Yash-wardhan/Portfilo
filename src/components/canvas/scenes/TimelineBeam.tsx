"use client";

import { useMemo } from "react";
import { mat } from "../materials";
import { Block, Blocks, type Instance } from "../primitives";

/** Experience: a steel datum line with two pylons, the current role tallest. */
export function TimelineBeam() {
  const ticks = useMemo<Instance[]>(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        p: [-3.5 + i, 0.25, 0.9] as [number, number, number],
        s: [0.04, 0.5, 0.04] as [number, number, number],
      })),
    [],
  );
  return (
    <group>
      <Block size={[10, 0.12, 0.12]} position={[1, 1.9, 0]} material={mat.metal} />
      <Block size={[10, 0.1, 2.4]} position={[1, 0.05, 0]} material={mat.concreteDark} />
      <Blocks items={ticks} material={mat.metal} shadow={false} />
      {/* Previous role */}
      <Block size={[1.1, 2.6, 1.1]} position={[-1.6, 1.3, 0]} />
      {/* Current role */}
      <Block size={[1.3, 4.6, 1.3]} position={[2.6, 2.3, 0]} />
      <Block size={[1.34, 0.04, 1.34]} position={[2.6, 4.62, 0]} material={mat.accent} shadow={false} />
      <Block size={[0.05, 3.2, 1.6]} position={[4.8, 1.6, 0]} material={mat.glass} shadow={false} />
    </group>
  );
}
