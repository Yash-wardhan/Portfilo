"use client";

import { useMemo } from "react";
import { mat } from "../materials";
import { Block, Blocks, type Instance } from "../primitives";

/** About: two rows of columns under a roof slab, lit by a single slot. */
export function Colonnade() {
  const columns = useMemo<Instance[]>(() => {
    const out: Instance[] = [];
    for (let i = 0; i < 6; i++) {
      const z = 4 - i * 2.2;
      out.push({ p: [-1.9, 2.5, z], s: [0.5, 5, 0.5] }, { p: [1.9, 2.5, z], s: [0.5, 5, 0.5] });
    }
    return out;
  }, []);
  return (
    <group>
      <Blocks items={columns} />
      <Block size={[5.4, 0.3, 13]} position={[0, 5.15, -1.5]} material={mat.concreteDark} />
      <Block size={[4.6, 0.1, 13]} position={[0, 0.05, -1.5]} material={mat.concreteDark} />
      <Block size={[0.04, 0.04, 12]} position={[0, 4.98, -1.5]} material={mat.light} shadow={false} />
      <Block size={[2.6, 3.4, 0.05]} position={[0, 1.8, -7.6]} material={mat.glass} shadow={false} />
    </group>
  );
}
