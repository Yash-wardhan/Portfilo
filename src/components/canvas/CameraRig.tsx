"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { onFrameRequest, sceneStore } from "@/lib/scene-store";
import type { WorldConfig } from "./worlds/types";

type Shot = { t: number; pos: THREE.Vector3; target: THREE.Vector3; shift: number; sph: THREE.Spherical };

const tmpPos = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();
const tmpSph = new THREE.Spherical();

/** Shortest signed angle from a to b. */
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * Scroll-driven camera. Interpolates the world's keyframes by chapter
 * progress, damps toward the result, and applies a horizontal lens shift so
 * the subject sits beside the copy. The key light follows the look-at target
 * so shadows stay sharp wherever the camera is.
 */
export function CameraRig({ world, shadows }: { world: WorldConfig; shadows: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const cur = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), shift: 0, ready: false });
  const invalidate = useThree((s) => s.invalidate);
  const lightOffset = useMemo(() => new THREE.Vector3(...world.light.offset), [world]);

  const shots = useMemo<Shot[]>(
    () =>
      world.shots.map(([c, at, p, tg, shift]) => ({
        t: c + at,
        pos: new THREE.Vector3(...p),
        target: new THREE.Vector3(...tg),
        shift,
        sph: new THREE.Spherical().setFromVector3(new THREE.Vector3(...p).sub(new THREE.Vector3(...tg))),
      })),
    [world],
  );

  // On-demand rendering (reduced motion): redraw when scroll or selection changes.
  useEffect(() => onFrameRequest(() => invalidate()), [invalidate]);

  useFrame((state, dt) => {
    const t = sceneStore.progress;
    let i = 0;
    while (i < shots.length - 2 && t > shots[i + 1].t) i++;
    const a = shots[i];
    const b = shots[i + 1];
    let f = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
    const orbit = world.orbit;
    if (orbit) {
      // Fly-to: glide the look-at point, swing around it, and lift off between distant stops.
      f = f * f * f * (f * (f * 6 - 15) + 10);
      tmpTarget.lerpVectors(a.target, b.target, f);
      const travel = a.target.distanceTo(b.target);
      const lift = Math.sin(Math.PI * f);
      tmpSph.radius = Math.exp(THREE.MathUtils.lerp(Math.log(a.sph.radius), Math.log(b.sph.radius), f)) + orbit.arc * travel * lift;
      tmpSph.theta = a.sph.theta + turn(a.sph.theta, b.sph.theta) * f;
      tmpSph.phi = Math.max(0.12, THREE.MathUtils.lerp(a.sph.phi, b.sph.phi, f) - orbit.dip * lift * Math.min(1, travel / 120));
      tmpPos.setFromSpherical(tmpSph).add(tmpTarget);
    } else {
      f = f * f * (3 - 2 * f);
      tmpPos.lerpVectors(a.pos, b.pos, f);
      tmpTarget.lerpVectors(a.target, b.target, f);
    }
    let shift = THREE.MathUtils.lerp(a.shift, b.shift, f);

    const { width, height } = state.size;
    const portrait = width < height;
    if (portrait) {
      tmpPos.sub(tmpTarget).multiplyScalar(world.portraitPullback).add(tmpTarget);
      shift = 0;
    }

    const c = cur.current;
    const reduced = sceneStore.reducedMotion;
    if (!reduced) {
      tmpPos.x += sceneStore.pointerX * world.sway;
      tmpPos.y += sceneStore.pointerY * world.sway * 0.5;
    }
    const k = reduced || !c.ready ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 3.2);
    c.pos.lerp(tmpPos, k);
    c.target.lerp(tmpTarget, k);
    c.shift = THREE.MathUtils.lerp(c.shift, shift, k);
    c.ready = true;

    const cam = state.camera as THREE.PerspectiveCamera;
    cam.position.copy(c.pos);
    cam.lookAt(c.target);
    cam.setViewOffset(width, height, -c.shift * width, portrait ? height * 0.12 : 0, width, height);

    const l = light.current;
    if (l) {
      l.position.copy(c.target).add(lightOffset);
      l.target.position.copy(c.target);
      l.target.updateMatrixWorld();
    }
  });

  const e = world.light.extent;
  return (
    <directionalLight
      ref={light}
      intensity={world.light.intensity}
      color={world.light.color}
      castShadow={shadows}
      shadow-mapSize={[world.light.mapSize ?? 2048, world.light.mapSize ?? 2048]}
      shadow-radius={3}
      shadow-bias={-0.0015}
      shadow-normalBias={0.08}
    >
      <orthographicCamera attach="shadow-camera" args={[-e, e, e, -e, 1, world.light.far]} />
    </directionalLight>
  );
}
