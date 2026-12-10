"use client";

import { useEffect } from "react";
import { mat } from "../../materials";
import { Block, STATION_SPACING, Station } from "../../primitives";
import { Monolith } from "../../scenes/Monolith";
import { Colonnade } from "../../scenes/Colonnade";
import { TimelineBeam } from "../../scenes/TimelineBeam";
import { SkillPlinths } from "../../scenes/SkillPlinths";
import { RagPipeline } from "../../scenes/RagPipeline";
import { GalleryFrames } from "../../scenes/GalleryFrames";
import { LayerStack } from "../../scenes/LayerStack";
import { Steps } from "../../scenes/Steps";
import { Threshold } from "../../scenes/Threshold";
import type { ShotDef, WorldConfig } from "../types";

/** Station-relative shots; converted to world space below. */
const LOCAL: ShotDef[] = [
  [0, 0.5, [-3.5, 1.7, 19], [0, 3.4, 0], 0.2],
  [0, 0.95, [-2.6, 2.3, 10.5], [0, 3.5, 0], 0.2],
  [1, 0.25, [-7, 2.2, 13], [0, 2.6, -1], 0.16],
  [1, 0.75, [-5.5, 2.4, 8.5], [0, 2.6, -1], 0.16],
  [2, 0.25, [-6, 2.6, 15], [1, 2.1, 0], 0.26],
  [2, 0.75, [-4, 2.8, 12.5], [1, 2.1, 0], 0.26],
  [3, 0.25, [-6, 3.6, 12], [0, 1.2, 0], 0.2],
  [3, 0.75, [-4.5, 4, 9.5], [0, 1.2, 0], 0.2],
  [4, 0.2, [-5, 3, 15.5], [0, 1.5, 0], 0.12],
  [4, 0.8, [-2.5, 3.3, 13], [0, 1.5, 0], 0.12],
  [5, 0.15, [-7, 2.2, 13], [0, 1.7, 0], 0.2],
  [5, 0.85, [-4.5, 2.5, 9], [0, 1.7, 0], 0.2],
  [6, 0.2, [-7.5, 3.4, 12.5], [0, 2.2, 0], 0.2],
  [6, 0.8, [-5.5, 3.9, 9.5], [0, 2.2, 0], 0.2],
  [7, 0.25, [-6, 2.4, 12], [0, 1.3, 0], 0.2],
  [7, 0.75, [-4.5, 2.7, 9], [0, 1.3, 0], 0.2],
  [8, 0.25, [-6, 2.4, 18], [0, 2.3, 0], 0.22],
  [8, 0.75, [-4.5, 2.3, 14], [0, 2.3, 0], 0.22],
  [9, 0.15, [-2, 2, 24], [0, 3.6, 0], 0.06],
  [9, 0.5, [0, 1.8, 20], [0, 3.8, 0], 0],
];

export const architectureConfig: WorldConfig = {
  id: "architecture",
  shots: LOCAL.map(([c, at, p, t, s]) => {
    const z = -c * STATION_SPACING;
    return [c, at, [p[0], p[1], p[2] + z], [t[0], t[1], t[2] + z], s];
  }),
  camera: { fov: 36, near: 0.1, far: 140 },
  fog: [16, 62],
  light: { offset: [-10, 14, 9], intensity: 2.8, color: "#fff4e6", extent: 13, far: 50 },
  sway: 0.3,
  hemi: ["#c8d0e0", "#1a1b1f", 0.9],
  toneMapping: "aces",
  portraitPullback: 1.45,
};

/** One abstract architectural station per chapter, spaced along -z. */
export function ArchitectureWorld({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return (
    <>
      <Block size={[260, 0.2, 520]} position={[0, -0.1, -180]} material={mat.floor} />
      <Station index={0}><Monolith /></Station>
      <Station index={1}><Colonnade /></Station>
      <Station index={2}><TimelineBeam /></Station>
      <Station index={3}><SkillPlinths /></Station>
      <Station index={4}><RagPipeline /></Station>
      <Station index={5}><GalleryFrames /></Station>
      <Station index={6}><LayerStack /></Station>
      <Station index={7}><Steps /></Station>
      <Station index={8}><Threshold /></Station>
      <Station index={9}><Monolith floating={false} /></Station>
    </>
  );
}
