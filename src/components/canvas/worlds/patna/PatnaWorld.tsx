"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { patnaPlaces } from "@/content/places";
import { project } from "@/lib/patna-geo";
import { sceneStore } from "@/lib/scene-store";
import { mat, unitBox } from "../../materials";
import type { ShotDef, V3, WorldConfig } from "../types";
import { deckSides, extruded, infill, piers, polygons, ribbons, type MapData } from "./mapGeometry";

const P = patnaPlaces.map((p) => ({ ...p, pos: project(p.lat, p.lon) }));

/** Two keyframes per chapter: camera offset from the place, look-at height, lens shift. */
function orbit(c: number, i: number, a: V3, b: V3, ty: number, shift = 0.2): ShotDef[] {
  const [x, z] = P[i].pos;
  return [
    [c, 0.25, [x + a[0], a[1], z + a[2]], [x, ty, z], shift],
    [c, 0.75, [x + b[0], b[1], z + b[2]], [x, ty, z], shift],
  ];
}

const [ax, az] = P[2].pos;

export const patnaConfig: WorldConfig = {
  id: "patna",
  shots: [
    [0, 0.5, [-60, 85, 110], [10, 0, -20], 0.2],
    [0, 0.95, [-48, 62, 85], [5, 0, -14], 0.2],
    ...orbit(1, 1, [-36, 28, 40], [-30, 23, 34], 0),
    [2, 0.25, [ax - 36, 12, az + 26], [ax - 18, 0, az], 0.22],
    [2, 0.75, [ax + 2, 12, az + 24], [ax + 20, 0, az - 2], 0.22],
    ...orbit(3, 3, [-20, 10, 22], [-15, 8, 17], 1.6),
    ...orbit(4, 4, [-15, 7, 17], [-11, 5.5, 13], 0.6, 0.16),
    ...orbit(5, 5, [-32, 20, 36], [-26, 16, 30], 0.4),
    ...orbit(6, 6, [-24, 15, 26], [-19, 12, 21], 0.3),
    ...orbit(7, 7, [-20, 12, 22], [-16, 10, 18], 0.5),
    ...orbit(8, 8, [-40, 16, 32], [-32, 12, 24], 0.9, 0.22),
    [9, 0.15, [40, 70, -200], [20, 0, -20], 0.05],
    [9, 0.5, [10, 78, -215], [0, 0, -10], 0],
  ],
  camera: { fov: 36, near: 0.3, far: 1000 },
  fog: [170, 620],
  light: { offset: [-70, 60, 45], intensity: 3.4, color: "#fff0d8", extent: 60, far: 260 },
  sway: 1.2,
  portraitPullback: 1.35,
  hemi: ["#dce6f4", "#a89878", 0.75],
  toneMapping: "neutral",
};

const MAP_URL = "/map/patna.json";
const INFILL_URL = "/map/patna-infill.bin";

/** Golghar (1786 granary): squat beehive dome with two external stairs. Not in the OSM footprints. */
function golghar() {
  const R = 3.1, H = 1.45;
  const profile = (t: number) => R * Math.pow(1 - Math.pow(t, 1.8), 0.55);
  const pts: THREE.Vector2[] = [];
  for (let k = 0; k <= 24; k++) {
    const t = (k / 24) * 0.96;
    pts.push(new THREE.Vector2(Math.max(profile(t), 0.28), H * t));
  }
  pts.push(new THREE.Vector2(0, H * 0.96));
  const dome = new THREE.LatheGeometry(pts, 64);
  const stairs = [0, Math.PI].map((a0) => {
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 20 }, (_, k) => {
        const t = (k / 19) * 0.94;
        const a = a0 + t * Math.PI * 0.85;
        const r = profile(t) + 0.07;
        return new THREE.Vector3(Math.cos(a) * r, H * t + 0.05, Math.sin(a) * r);
      }),
    );
    return new THREE.TubeGeometry(curve, 64, 0.06, 6);
  });
  return { dome, stairs };
}

const m = {
  land: new THREE.MeshStandardMaterial({ color: "#e7e1d3", roughness: 1 }),
  water: new THREE.MeshStandardMaterial({ color: "#8fb6d6", roughness: 0.25, metalness: 0.1 }),
  green: new THREE.MeshStandardMaterial({ color: "#b4d39d", roughness: 1 }),
  pitch: new THREE.MeshStandardMaterial({ color: "#a3cb87", roughness: 1 }),
  sand: new THREE.MeshStandardMaterial({ color: "#eadcb6", roughness: 1 }),
  casing: new THREE.MeshStandardMaterial({ color: "#cfc7b6", roughness: 1 }),
  road: new THREE.MeshStandardMaterial({ color: "#fbfaf6", roughness: 0.9 }),
  major: new THREE.MeshStandardMaterial({ color: "#f6d27c", roughness: 0.85 }),
  rail: new THREE.MeshStandardMaterial({ color: "#9b958b", roughness: 0.9 }),
  deck: new THREE.MeshStandardMaterial({ color: "#d9d4ca", roughness: 0.9 }),
  buildings: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
  golghar: new THREE.MeshStandardMaterial({ color: "#d9c49b", roughness: 0.95 }),
  ring: new THREE.MeshBasicMaterial({ color: "#3f6fb5", toneMapped: false, side: THREE.DoubleSide }),
};

type Built = { node: React.ReactNode; dispose: () => void };

function build(data: MapData, bin: ArrayBuffer, lowPower: boolean): Built {
  const geos: THREE.BufferGeometry[] = [];
  const keep = <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g);
  const { roads } = data;
  const bridgeMajor = data.bridges.filter((b) => b.c === "major").map((b) => b.p);
  const bridgeOther = data.bridges.filter((b) => b.c !== "major").map((b) => b.p);

  const layers: [THREE.BufferGeometry, THREE.Material, boolean?][] = [
    [keep(polygons(data.sand, 0.008)), m.sand],
    [keep(polygons(data.water, 0.012)), m.water],
    [keep(polygons(data.green, 0.016)), m.green],
    [keep(polygons(data.pitch, 0.02)), m.pitch],
    [keep(ribbons(data.rail, 5, 0.026)), m.rail],
    [keep(ribbons([...roads.minor, ...roads.service], 8, 0.03)), m.casing],
    [keep(ribbons([...roads.mid, ...roads.major], 14, 0.034)), m.casing],
    [keep(ribbons(roads.service, 4, 0.038)), m.road],
    [keep(ribbons(roads.minor, 6, 0.04)), m.road],
    [keep(ribbons(roads.mid, 10, 0.044)), m.road],
    [keep(ribbons(roads.major, 14, 0.048)), m.major],
    [keep(ribbons(bridgeOther, 10, 0.05, 3)), m.road, true],
    [keep(ribbons(bridgeMajor, 14, 0.05, 3)), m.major, true],
    [keep(deckSides([...bridgeOther, ...bridgeMajor], 13, 0.08)), m.deck, true],
    [keep(extruded(data.buildings)), m.buildings, true],
  ];

  const pierMesh = (() => {
    const list = piers(data.bridges);
    const mesh = new THREE.InstancedMesh(unitBox, m.deck, list.length);
    const d = new THREE.Object3D();
    list.forEach((p, i) => {
      d.position.set(p.x, p.h / 2, p.z);
      d.scale.set(0.12, p.h, 0.12);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.castShadow = true;
    return mesh;
  })();

  const fill = infill(bin, unitBox, lowPower);
  const gh = golghar();
  geos.push(gh.dome, ...gh.stairs);
  const [gx, gz] = P[4].pos;

  return {
    node: (
      <>
        {layers.map(([g, mt, shadow], i) => (
          <mesh key={i} geometry={g} material={mt} castShadow={!!shadow} receiveShadow />
        ))}
        <primitive object={pierMesh} />
        {fill.meshes.map((mesh, i) => (
          <primitive key={`f${i}`} object={mesh} />
        ))}
        <group position={[gx, 0, gz]}>
          <mesh geometry={gh.dome} material={m.golghar} castShadow receiveShadow />
          {gh.stairs.map((g, i) => (
            <mesh key={i} geometry={g} material={mat.concrete} castShadow />
          ))}
        </group>
      </>
    ),
    dispose: () => {
      geos.forEach((g) => g.dispose());
      pierMesh.dispose();
      fill.dispose();
    },
  };
}

/** Accent ring + mast that glides to the current chapter's landmark. */
function Pin() {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const mast = useRef<THREE.Mesh>(null);
  const ringGeo = useMemo(() => new THREE.RingGeometry(0.975, 1, 128).rotateX(-Math.PI / 2), []);
  useEffect(() => () => ringGeo.dispose(), [ringGeo]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g || !ring.current || !mast.current) return;
    const stop = P[Math.min(P.length - 1, Math.floor(sceneStore.progress))];
    const [x, z] = stop.pos;
    const k = sceneStore.reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 4);
    g.position.x += (x - g.position.x) * k;
    g.position.z += (z - g.position.z) * k;
    const s = ring.current.scale.x + (stop.r - ring.current.scale.x) * k;
    ring.current.scale.setScalar(Math.max(s, 0.0001));
    mast.current.visible = s > 0.5;
    ring.current.visible = s > 0.05;
    if (Math.abs(stop.r - s) > 0.01 || Math.abs(x - g.position.x) > 0.01) state.invalidate();
  });

  return (
    <group ref={group}>
      <mesh ref={ring} geometry={ringGeo} material={m.ring} position={[0, 0.08, 0]} />
      <mesh ref={mast} geometry={unitBox} material={m.ring} position={[0, 4, 0]} scale={[0.05, 8, 0.05]} dispose={null} />
    </group>
  );
}

/** Central Patna from OpenStreetMap, drawn as a daylight colour map. */
export function PatnaWorld({ onReady }: { onReady: () => void }) {
  const [built, setBuilt] = useState<Built | null>(null);

  useEffect(() => {
    let alive = true;
    let result: Built | null = null;
    const lowPower = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    Promise.all([fetch(MAP_URL).then((r) => r.json()), fetch(INFILL_URL).then((r) => r.arrayBuffer())])
      .then(([data, bin]: [MapData, ArrayBuffer]) => {
        if (!alive) return;
        const t0 = performance.now();
        result = build(data, bin, lowPower);
        performance.measure("patna-map-build", { start: t0 });
        setBuilt(result);
      })
      .catch((e) => console.error("Patna map failed to load", e));
    return () => {
      alive = false;
      result?.dispose();
    };
  }, []);

  useEffect(() => {
    if (built) onReady();
  }, [built, onReady]);

  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), []);

  return (
    <>
      <mesh geometry={unitBox} material={m.land} position={[0, -0.1, -40]} scale={[1600, 0.2, 1600]} receiveShadow dispose={null} />
      {built?.node}
      <Pin />
    </>
  );
}
