"use client";

import { mat } from "../materials";
import { Block } from "../primitives";

/** Education: three rising steps, each with a marker post. */
export function Steps() {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[-2.4 + i * 2.4, 0, 0]}>
          <Block size={[2.4, 0.5 + i * 0.6, 3]} position={[0, (0.5 + i * 0.6) / 2, 0]} material={i === 2 ? mat.concrete : mat.concreteDark} />
          <Block size={[0.05, 1.3, 0.05]} position={[0.8, 0.5 + i * 0.6 + 0.65, -0.9]} material={mat.metal} />
        </group>
      ))}
      <Block size={[0.03, 0.03, 3]} position={[1.21, 1.72, 0]} material={mat.accent} shadow={false} />
      <Block size={[0.06, 3, 2.2]} position={[4.2, 1.5, -0.4]} material={mat.glass} shadow={false} />
    </group>
  );
}
