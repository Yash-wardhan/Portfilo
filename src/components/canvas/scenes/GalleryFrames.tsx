"use client";

import { mat } from "../materials";
import { Block } from "../primitives";

const FRAMES: [number, number, number][] = [
  [-3.6, 0.9, 0.35],
  [-1.2, 0, 0.12],
  [1.2, 0, -0.12],
  [3.6, 0.9, -0.35],
];

/** Projects: four display panels on steel stands, arranged as a shallow arc. */
export function GalleryFrames() {
  return (
    <group>
      <Block size={[10.5, 0.1, 3.6]} position={[0, 0.05, 0.4]} material={mat.concreteDark} />
      {FRAMES.map(([x, z, ry], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, ry, 0]}>
          <Block size={[0.06, 1.1, 0.06]} position={[0, 0.65, 0]} material={mat.metal} />
          <Block size={[0.7, 0.04, 0.4]} position={[0, 0.12, 0]} material={mat.metal} />
          <Block size={[2, 1.3, 0.07]} position={[0, 1.85, 0]} material={mat.concreteDark} />
          <Block size={[1.88, 1.18, 0.02]} position={[0, 1.85, 0.045]} material={mat.glass} shadow={false} />
          {i === 0 && <Block size={[2, 0.025, 0.08]} position={[0, 1.19, 0]} material={mat.accent} shadow={false} />}
        </group>
      ))}
      <Block size={[11, 4.2, 0.3]} position={[0, 2.1, -2.2]} />
    </group>
  );
}
