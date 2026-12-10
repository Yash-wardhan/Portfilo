"use client";

import { mat } from "../materials";
import { Block } from "../primitives";

/** Contact: an open doorway with light behind it. */
export function Threshold() {
  return (
    <group>
      <Block size={[7, 5, 0.4]} position={[-4.9, 2.5, 0]} />
      <Block size={[7, 5, 0.4]} position={[4.9, 2.5, 0]} />
      <Block size={[2.8, 1, 0.4]} position={[0, 4.5, 0]} />
      <Block size={[2.6, 3.9, 0.04]} position={[0, 2, -2.4]} material={mat.light} shadow={false} />
      <Block size={[2.8, 0.06, 6]} position={[0, 0.03, 1.6]} material={mat.concreteDark} />
      <Block size={[0.04, 4, 0.04]} position={[-1.42, 2, 0.22]} material={mat.accent} shadow={false} />
    </group>
  );
}
