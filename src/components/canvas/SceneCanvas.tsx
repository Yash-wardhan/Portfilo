"use client";

import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, NeutralToneMapping, PCFShadowMap } from "three";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { sceneStore } from "@/lib/scene-store";
import type { SceneWorldId } from "@/lib/world";
import { CameraRig } from "./CameraRig";
import { disposeShared } from "./materials";
import { ArchitectureWorld, architectureConfig } from "./worlds/architecture/ArchitectureWorld";
import { PatnaWorld, patnaConfig } from "./worlds/patna/PatnaWorld";
import { TownWorld, townConfig } from "./worlds/town/TownWorld";

const INK = "#101114";

const WORLDS = {
  architecture: { config: architectureConfig, Scene: ArchitectureWorld },
  patna: { config: patnaConfig, Scene: PatnaWorld },
  town: { config: townConfig, Scene: TownWorld },
} as const;

type Props = { world: SceneWorldId; lowPower: boolean; reducedMotion: boolean; onReady: () => void };

/** The one persistent canvas. Fixed behind the page; never receives pointer events. */
export default function SceneCanvas({ world, lowPower, reducedMotion, onReady }: Props) {
  const [maxDpr, setMaxDpr] = useState(lowPower ? 1 : 2);
  const { config, Scene } = WORLDS[world];
  const firstPos = config.shots[0][2];
  const bg = config.bg ?? INK;

  useEffect(() => {
    sceneStore.reducedMotion = reducedMotion;
  }, [reducedMotion]);

  // Shared geometries/materials are created outside React, so free them here.
  useEffect(() => disposeShared, []);

  return (
    <Canvas
      shadows={lowPower ? false : { type: PCFShadowMap }}
      dpr={[1, maxDpr]}
      frameloop={reducedMotion ? "demand" : "always"}
      gl={{ antialias: !lowPower, alpha: false, powerPreference: "high-performance", logarithmicDepthBuffer: world === "patna" }}
      camera={{ ...config.camera, position: firstPos }}
      onCreated={({ gl }) => {
        gl.toneMapping = config.toneMapping === "neutral" ? NeutralToneMapping : ACESFilmicToneMapping;
      }}
      style={{ pointerEvents: "none" }}
      aria-hidden
    >
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, ...config.fog]} />
      <PerformanceMonitor onDecline={() => setMaxDpr(1)} />

      {!config.selfRig && (
        <>
          <hemisphereLight args={config.hemi} />
          <CameraRig world={config} shadows={!lowPower} />
        </>
      )}

      {/* Procedural studio environment: soft reflections, no HDR download. */}
      <Environment resolution={lowPower ? 64 : 128} frames={1}>
        <color attach="background" args={["#30333a"]} />
        <Lightformer form="rect" intensity={6} position={[-6, 8, 6]} scale={[12, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={3} position={[8, 3, 2]} scale={[4, 8, 1]} target={[0, 0, 0]} color="#b9c6dc" />
        <Lightformer form="rect" intensity={1.5} position={[0, 4, -9]} scale={[14, 3, 1]} target={[0, 0, 0]} />
      </Environment>

      <Scene onReady={onReady} />
    </Canvas>
  );
}
