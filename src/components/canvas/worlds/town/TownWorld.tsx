"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CHAPTERS } from "@/lib/chapters";
import { hoursAt, nightAt } from "@/lib/daytime";
import { ROUTE, SPACING as ROUTE_SPACING, legLength, routeAt, tripDistance } from "@/lib/route";
import { getActive, sceneStore, subscribeActive } from "@/lib/scene-store";
import type { V3, WorldConfig } from "../types";
import { autoGeometries } from "../../autoModel";
import { col } from "./kit";
import { LANDMARKS, SPACING, buildTown, type Mover, type Train } from "./layout";

/**
 * The ride. Scrolling drives an auto-rickshaw along ROUTE from stop to stop
 * (one per chapter) while the day passes from sunrise to night. The camera
 * follows the auto on the road and settles on each landmark at its stop.
 */

export const townConfig: WorldConfig = {
  id: "town",
  bg: "#f2d9c4",
  selfRig: true,
  shots: [[0, 0.5, [-420, 150, 200], [-200, 0, 0], 0]],
  camera: { fov: 32, near: 2, far: 2600 },
  fog: [380, 1150],
  light: { offset: [0, 1, 0], intensity: 0, color: "#ffffff", extent: 150, far: 520 },
  sway: 2.5,
  portraitPullback: 1.45,
  hemi: ["#ffffff", "#ffffff", 0],
  toneMapping: "neutral",
};

/** Camera at each stop: look-at point, distance, azimuth (0 = from the south, 90 = from the east), elevation. */
const STOPS: { focus: V3; dist: number; az: number; el: number }[] = [
  { focus: [-230, 4, 0], dist: 210, az: -55, el: 26 },
  { focus: [-48, 2, -30], dist: 125, az: -30, el: 40 },
  { focus: [72, 2, -40], dist: 88, az: 40, el: 30 },
  { focus: [-24, 28, 32], dist: 140, az: -35, el: 20 },
  { focus: [-120, 4, -64], dist: 82, az: 45, el: 34 },
  { focus: [-96, 4, 32], dist: 108, az: -20, el: 36 },
  { focus: [0, 6, 119], dist: 122, az: 155, el: 34 },
  { focus: [96, 4, -64], dist: 112, az: -20, el: 34 },
  { focus: [144, 6, -165], dist: 135, az: -70, el: 22 },
  { focus: [0, 0, -40], dist: 440, az: 192, el: 30 },
];
const SHIFT = { left: 0.2, right: -0.2, wide: 0 } as const;

// ---------- time of day ----------

type Sky = { h: number; bg: string; sun: string; sunI: number; sky: string; ground: string; hemiI: number; water: string };
const SKY: Sky[] = [
  { h: 6.1, bg: "#f2d9c4", sun: "#ffc79c", sunI: 2.4, sky: "#ffe9d6", ground: "#cdb79c", hemiI: 1.8, water: "#b8cfdc" },
  { h: 9, bg: "#f0e6d3", sun: "#fff1dc", sunI: 2.8, sky: "#fff6e8", ground: "#d9c9a9", hemiI: 2.2, water: "#a9d1e3" },
  { h: 13, bg: "#eee9dd", sun: "#fffaf0", sunI: 3.0, sky: "#fbf8f1", ground: "#d9ccb2", hemiI: 2.3, water: "#a6d3e6" },
  { h: 16.5, bg: "#f1e0c6", sun: "#ffe0b2", sunI: 2.8, sky: "#fff0db", ground: "#d8c3a0", hemiI: 2.1, water: "#a9cbd6" },
  { h: 18.4, bg: "#eab796", sun: "#ff9a62", sunI: 2.4, sky: "#f6c9a8", ground: "#b99a86", hemiI: 1.7, water: "#c4a9aa" },
  { h: 19.5, bg: "#5f5a78", sun: "#b39ac4", sunI: 0.8, sky: "#8a7fa6", ground: "#4a4258", hemiI: 1.3, water: "#4f5a78" },
  { h: 21, bg: "#1b2131", sun: "#9fb4e0", sunI: 0.6, sky: "#56658c", ground: "#1d2230", hemiI: 1.15, water: "#2a3650" },
];
const SKY_C = SKY.map((k) => ({ ...k, bgC: col(k.bg), sunC: col(k.sun), skyC: col(k.sky), groundC: col(k.ground), waterC: col(k.water) }));
const GROUND = col("#ebe2cf");
const tmpC = new THREE.Color();

const sunDir = new THREE.Vector3();
const moonDir = new THREE.Vector3(-0.35, 0.85, -0.4).normalize();

/** Shared uniform: how dark it is (lamps, windows). */
const NIGHT = { value: 0 };
/** Shared uniform: how far along the route the auto is. */
const TRAVEL = { value: 0 };
/** Materials whose colours follow the time of day; set once the world mounts. */
const live: { m: Mats | null } = { m: null };

// ---------- materials ----------

/** One bay of wall: red channel = punched window, green channel = glass band. */
function windowTexture() {
  const S = 64;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const v = 1 - y / S, u = x / S;
      img.data[i] = u > 0.27 && u < 0.73 && v > 0.22 && v < 0.74 ? 255 : 0;
      img.data[i + 1] = u > 0.04 && v > 0.16 && v < 0.82 ? 255 : 0;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function glowTexture() {
  const S = 64;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

function makeMaterials() {
  const offset = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const walls = new THREE.MeshLambertMaterial({
    vertexColors: true,
    map: windowTexture(),
    flatShading: true,
    side: THREE.DoubleSide,
    ...offset,
  });
  const uWin = { value: new THREE.Color("#8fa5bb") };
  walls.onBeforeCompile = (s) => {
    s.uniforms.uWin = uWin;
    s.uniforms.uNight = NIGHT;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float wstyle;\nvarying float vWstyle;\nvarying vec3 vWPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWstyle = wstyle;\nvWPos = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWstyle;\nvarying vec3 vWPos;\nuniform vec3 uWin;\nuniform float uNight;")
      .replace("#include <map_fragment>", "")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec4 wt = texture2D( map, vMapUv );
        float wm = vWstyle < 0.5 ? 0.0 : ( vWstyle < 1.5 ? wt.r : wt.g * 0.85 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uWin * ( 1.0 - 0.6 * uNight ), wm );`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        // At night about half the windows are lit, picked per window by a hash of its cell.
        vec3 cell = floor( vec3( vWPos.x / 3.6, vWPos.y / 3.4, vWPos.z / 3.6 ) );
        float lit = step( 0.5, fract( sin( dot( cell, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ) );
        totalEmissiveRadiance += vec3( 1.0, 0.74, 0.42 ) * wm * lit * uNight * 1.4;`,
      );
  };
  walls.customProgramCacheKey = () => "town-walls";

  return {
    walls,
    solid: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...offset }),
    water: new THREE.MeshLambertMaterial({ color: "#a9d1e3", polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
    ground: new THREE.MeshLambertMaterial({ color: "#ebe2cf", polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 8 }),
    lines: new THREE.LineBasicMaterial({ color: "#4a433b", transparent: true, opacity: 0.5, depthWrite: false }),
    hull: new THREE.MeshBasicMaterial({ color: "#3b352f", side: THREE.BackSide }),
    paint: new THREE.MeshLambertMaterial({ color: "#ffffff" }),
    stick: new THREE.LineBasicMaterial({ color: "#2b2724", transparent: true, opacity: 0.7 }),
    hero: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    glow: new THREE.PointsMaterial({
      map: glowTexture(),
      color: "#ffd08a",
      size: 9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  };
}

type Mats = ReturnType<typeof makeMaterials>;

// ---------- the ride: shared pose of the auto ----------

const ride = { x: 0, y: 0, z: 0, hx: 1, hz: 0, slope: 0, s: 0, speed: 0 };
const pose = { x: 0, y: 0, z: 0, hx: 1, hz: 0, slope: 0 };

const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const lerpAngle = (a: number, b: number, f: number) => a + turn(a, b) * f;
const deg = THREE.MathUtils.degToRad;

const tgt = new THREE.Vector3();
const drive = new THREE.Vector3();
const camPos = new THREE.Vector3();
const sph = new THREE.Spherical();

/** Camera, sun and sky, all driven by the trip position. */
function TownRig({ shadows }: { shadows: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const cur = useRef({ trip: 0, ready: false, pos: new THREE.Vector3(), target: new THREE.Vector3(), shift: 0 });
  useFrame((state, dt) => {
    const { scene } = state;
    const c = cur.current;
    const reduced = sceneStore.reducedMotion;
    const step = Math.min(dt, 0.1);
    const k = reduced || !c.ready ? 1 : 1 - Math.exp(-step * 2.4);
    c.trip += (sceneStore.trip - c.trip) * k;
    const trip = c.trip;

    // Where the auto is.
    const s = tripDistance(trip);
    ride.speed = step > 0 ? Math.abs(s - ride.s) / step : 0;
    ride.s = s;
    routeAt(s, pose);
    Object.assign(ride, pose);
    TRAVEL.value = s;

    // Camera: blend a follow-cam on the road with the framing of the nearest stop.
    const last = STOPS.length - 1;
    const i = Math.min(last - 1, Math.floor(trip));
    const d = THREE.MathUtils.clamp(trip - i, 0, 1);
    const near = d < 0.5 ? i : i + 1;
    const parked = Math.pow(Math.abs(2 * d - 1), 3);
    const A = STOPS[i], B = STOPS[i + 1], N = STOPS[near];
    const lift = Math.sin(Math.PI * d) * Math.min(45, legLength(i) * 0.1);

    drive.set(pose.x + pose.hx * 14, pose.y + 2, pose.z + pose.hz * 14);
    tgt.set(...N.focus).lerp(drive, 1 - parked);
    const az = lerpAngle(deg(N.az), lerpAngle(deg(A.az), deg(B.az), THREE.MathUtils.smoothstep(d, 0.2, 0.8)), 1 - parked);
    const el = THREE.MathUtils.lerp(deg(N.el), deg(60), 1 - parked);
    let radius = THREE.MathUtils.lerp(N.dist, 100 + lift, 1 - parked);

    const { width, height } = state.size;
    const portrait = width < height;
    if (portrait) radius *= 1.45;
    sph.set(radius, Math.PI / 2 - el, az);
    camPos.setFromSpherical(sph).add(tgt);
    if (!reduced) {
      camPos.x += sceneStore.pointerX * 2.5;
      camPos.y += sceneStore.pointerY * 1.2;
    }
    const side = CHAPTERS[Math.min(CHAPTERS.length - 1, near)].side;
    const shift = portrait ? 0 : SHIFT[side] * parked;

    const kc = !c.ready ? 1 : 1 - Math.exp(-step * 7);
    c.pos.lerp(camPos, kc);
    c.target.lerp(tgt, kc);
    c.shift += (shift - c.shift) * kc;
    c.ready = true;
    const cam = state.camera as THREE.PerspectiveCamera;
    cam.position.copy(c.pos);
    cam.lookAt(c.target);
    cam.setViewOffset(width, height, -c.shift * width, portrait ? height * 0.12 : 0, width, height);

    // Sky: interpolate the keyframes by clock time.
    const h = hoursAt(trip);
    let j = 0;
    while (j < SKY_C.length - 2 && h > SKY_C[j + 1].h) j++;
    const a = SKY_C[j], b = SKY_C[j + 1];
    const f = THREE.MathUtils.smoothstep(h, a.h, b.h);
    const night = nightAt(trip);
    NIGHT.value = night;
    tmpC.lerpColors(a.bgC, b.bgC, f);
    if (scene.background instanceof THREE.Color) scene.background.copy(tmpC);
    scene.fog?.color.copy(tmpC);
    const m = live.m;
    if (m) {
      m.ground.color.copy(GROUND).lerp(tmpC, 0.2 + night * 0.55);
      m.water.color.lerpColors(a.waterC, b.waterC, f);
      m.lines.opacity = 0.5 - night * 0.25;
      m.glow.opacity = night;
    }

    const th = Math.PI * THREE.MathUtils.clamp((h - 6.1) / 12.8, 0, 1);
    sunDir.set(Math.cos(th), Math.max(0.07, Math.sin(th) * 0.92), 0.12 + Math.sin(th) * 0.4).normalize();
    sunDir.lerp(moonDir, night).normalize();

    const l = light.current;
    if (l) {
      l.color.lerpColors(a.sunC, b.sunC, f);
      l.intensity = THREE.MathUtils.lerp(a.sunI, b.sunI, f);
      l.position.copy(c.target).addScaledVector(sunDir, 260);
      l.target.position.copy(c.target);
      l.target.updateMatrixWorld();
    }
    const hl = hemi.current;
    if (hl) {
      hl.color.lerpColors(a.skyC, b.skyC, f);
      hl.groundColor.lerpColors(a.groundC, b.groundC, f);
      hl.intensity = THREE.MathUtils.lerp(a.hemiI, b.hemiI, f);
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={light}
        castShadow={shadows}
        shadow-mapSize={[4096, 4096]}
        shadow-radius={3}
        shadow-bias={-0.0015}
        shadow-normalBias={0.08}
      >
        <orthographicCamera attach="shadow-camera" args={[-150, 150, 150, -150, 1, 600]} />
      </directionalLight>
    </>
  );
}

// ---------- the auto-rickshaw you ride ----------

const HERO_SCALE = 1.7;

function HeroAuto({ m, shadows }: { m: Mats; shadows: boolean }) {
  const g = useMemo(() => autoGeometries(), []);
  const group = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.PointLight>(null);
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g]);

  useFrame((state) => {
    const o = group.current;
    if (!o) return;
    const moving = Math.min(1, ride.speed / 20);
    const bob = sceneStore.reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 22) * 0.05 * moving;
    o.position.set(ride.x, ride.y + 0.05 + bob, ride.z);
    o.rotation.set(0, Math.atan2(-ride.hz, ride.hx), ride.slope);
    if (lamp.current) lamp.current.intensity = NIGHT.value * 60;
  });

  return (
    <group ref={group} rotation-order="YZX" scale={HERO_SCALE}>
      <mesh geometry={g.mesh} material={m.hero} castShadow={shadows} />
      <lineSegments geometry={g.lines} material={m.lines} />
      <pointLight ref={lamp} position={[4.5, 1.6, 0]} color="#ffcf8a" distance={26} decay={1.6} intensity={0} />
    </group>
  );
}

// ---------- the route on the road: solid where you have been, dashed ahead ----------

function RouteRibbon() {
  const { geo, mat } = useMemo(() => {
    const { pts } = ROUTE;
    const n = pts.length / 3;
    const pos: number[] = [], dist: number[] = [], idx: number[] = [];
    const hw = 0.7;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let tx = pts[b * 3] - pts[a * 3], tz = pts[b * 3 + 2] - pts[a * 3 + 2];
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      const x = pts[i * 3], y = pts[i * 3 + 1] + 0.09, z = pts[i * 3 + 2];
      pos.push(x + tz * hw, y, z - tx * hw, x - tz * hw, y, z + tx * hw);
      dist.push(i * ROUTE_SPACING, i * ROUTE_SPACING);
      if (i < n - 1) {
        const v = i * 2;
        idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("dist", new THREE.Float32BufferAttribute(dist, 1));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const mat = new THREE.MeshBasicMaterial({
      color: "#d8643c",
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTravel = TRAVEL;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float dist;\nvarying float vDist;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDist = dist;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vDist;\nuniform float uTravel;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          if ( vDist > uTravel ) {
            if ( mod( vDist - uTravel, 5.0 ) > 2.4 ) discard;
            diffuseColor.a *= 0.55;
          }`,
        );
    };
    mat.customProgramCacheKey = () => "town-route";
    return { geo, mat };
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  return <mesh geometry={geo} material={mat} renderOrder={2} />;
}

// ---------- traffic ----------

const dummy = new THREE.Object3D();
dummy.rotation.order = "YZX";

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

function vehicleGeometries() {
  const body = box(3.6, 1.0, 1.8, 0, 0.85, 0);
  const cabin = box(2.0, 0.75, 1.6, -0.25, 1.72, 0);
  const parts = [box(3.85, 1.2, 2.05, 0, 0.82, 0), box(2.2, 0.95, 1.8, -0.25, 1.72, 0), box(3, 0.6, 1.9, 0, 0.3, 0)];
  const hull = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  const coach = box(12, 2.8, 2.7, 0, 1.75, 0);
  const roof = box(11.4, 0.45, 2.2, 0, 3.35, 0);
  const coachHull = box(12.25, 3.4, 2.95, 0, 1.9, 0);
  const person = new THREE.CylinderGeometry(0.32, 0.36, 1.7, 6).translate(0, 0.85, 0);
  return { body, cabin, hull, coach, roof, coachHull, person };
}

const TRAIN_CARS = 8;
const TRAIN_SPAN = 860;

function Traffic({
  movers,
  trains,
  walkers,
  maidan,
  m,
  shadows,
}: {
  movers: Mover[];
  trains: Train[];
  walkers: { radius: number; speed: number; phase: number; color: THREE.Color }[];
  maidan: { x: number; z: number; y: number };
  m: Mats;
  shadows: boolean;
}) {
  const g = useMemo(() => vehicleGeometries(), []);
  const meshes = useMemo(() => {
    const n = movers.length, tn = trains.length * TRAIN_CARS;
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, count: number, cast = true) => {
      const im = new THREE.InstancedMesh(geo, mat, count);
      im.frustumCulled = false;
      im.castShadow = cast && shadows;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return im;
    };
    const body = make(g.body, m.paint, n), cabin = make(g.cabin, m.paint, n), hull = make(g.hull, m.hull, n, false);
    const coach = make(g.coach, m.paint, tn), roof = make(g.roof, m.paint, tn), coachHull = make(g.coachHull, m.hull, tn, false);
    const people = make(g.person, m.paint, walkers.length);
    movers.forEach((v, i) => {
      body.setColorAt(i, v.color);
      cabin.setColorAt(i, v.cabin);
    });
    const engine = new THREE.Color("#9a3f2c"), blue = new THREE.Color("#4d6d96"), grey = new THREE.Color("#d9d6cf");
    for (let i = 0; i < tn; i++) {
      coach.setColorAt(i, i % TRAIN_CARS === 0 ? engine : blue);
      roof.setColorAt(i, grey);
    }
    walkers.forEach((w, i) => people.setColorAt(i, w.color));
    return { body, cabin, hull, coach, roof, coachHull, people };
  }, [g, m, movers, trains, walkers, shadows]);

  useEffect(
    () => () => {
      Object.values(meshes).forEach((x) => x.dispose());
      Object.values(g).forEach((x) => x.dispose());
    },
    [meshes, g],
  );

  useFrame((state) => {
    const t = sceneStore.reducedMotion ? 0 : state.clock.elapsedTime;
    const { body, cabin, hull, coach, roof, coachHull, people } = meshes;

    movers.forEach((v, i) => {
      const { pts, length } = v.path;
      const s = (((v.phase + v.speed * t) % length) + length) % length;
      const n = pts.length / 3;
      const f = s / SPACING;
      const i0 = Math.min(n - 2, Math.floor(f)), i1 = i0 + 1, u = f - i0;
      const dx = pts[i1 * 3] - pts[i0 * 3], dy = pts[i1 * 3 + 1] - pts[i0 * 3 + 1], dz = pts[i1 * 3 + 2] - pts[i0 * 3 + 2];
      dummy.position.set(pts[i0 * 3] + dx * u, pts[i0 * 3 + 1] + dy * u, pts[i0 * 3 + 2] + dz * u);
      dummy.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)));
      if (v.kind === "auto") dummy.scale.set(0.62, 0.95, 0.8);
      else if (v.kind === "boat") dummy.scale.set(1.9, 0.55, 1.15);
      else dummy.scale.set(1, 1, 1);
      if (v.kind === "boat") dummy.position.y -= 0.35;
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);
      cabin.setMatrixAt(i, dummy.matrix);
      hull.setMatrixAt(i, dummy.matrix);
    });

    let c = 0;
    for (const tr of trains) {
      const head = (((tr.offset + tr.speed * t) % TRAIN_SPAN) + TRAIN_SPAN) % TRAIN_SPAN;
      for (let k = 0; k < TRAIN_CARS; k++) {
        const x = ((((head - k * 12.6) % TRAIN_SPAN) + TRAIN_SPAN) % TRAIN_SPAN) - TRAIN_SPAN / 2;
        dummy.position.set(x * tr.dir, 0.3, tr.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coach.setMatrixAt(c, dummy.matrix);
        roof.setMatrixAt(c, dummy.matrix);
        coachHull.setMatrixAt(c, dummy.matrix);
        c++;
      }
    }

    walkers.forEach((w, i) => {
      const a = w.phase + (w.speed * t) / w.radius;
      dummy.position.set(maidan.x + Math.cos(a) * w.radius, maidan.y, maidan.z + Math.sin(a) * w.radius);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      people.setMatrixAt(i, dummy.matrix);
    });

    for (const im of Object.values(meshes)) im.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      {Object.entries(meshes).map(([key, im]) => (
        <primitive key={key} object={im} />
      ))}
    </>
  );
}

// ---------- chapter pins ----------

function pinTexture(label: string, active: boolean) {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 6, 0, Math.PI * 2);
  ctx.fillStyle = active ? "#d8643c" : "#fbf8f2";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#25211e";
  ctx.stroke();
  ctx.fillStyle = active ? "#fbf8f2" : "#25211e";
  ctx.font = "500 50px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, S / 2, S / 2 + 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function Pins({ m }: { m: Mats }) {
  const sprites = useRef<THREE.Sprite[]>([]);
  const { items, sticks } = useMemo(() => {
    const items = LANDMARKS.map((l) => {
      const label = String(l.chapter).padStart(2, "0");
      const idle = pinTexture(label, false), active = pinTexture(label, true);
      const mat = new THREE.SpriteMaterial({ map: idle, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, fog: false });
      return { l, idle, active, mat };
    });
    const pos: number[] = [];
    for (const { l } of items) pos.push(l.x, l.top, l.z, l.x, l.pin, l.z);
    const sticks = new THREE.BufferGeometry();
    sticks.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return { items, sticks };
  }, []);

  useEffect(() => {
    const apply = () => {
      const a = getActive();
      items.forEach((it, i) => {
        it.mat.map = it.l.chapter === a ? it.active : it.idle;
        it.mat.needsUpdate = true;
        const s = sprites.current[i];
        if (s) s.renderOrder = it.l.chapter === a ? 11 : 10;
      });
    };
    apply();
    return subscribeActive(apply);
  }, [items]);

  useEffect(
    () => () => {
      items.forEach((it) => {
        it.idle.dispose();
        it.active.dispose();
        it.mat.dispose();
      });
      sticks.dispose();
    },
    [items, sticks],
  );

  useFrame((_, dt) => {
    const a = getActive();
    const k = sceneStore.reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 8);
    sprites.current.forEach((s, i) => {
      if (!s) return;
      const target = items[i].l.chapter === a ? 0.042 : 0.03;
      const v = s.scale.x + (target - s.scale.x) * k;
      s.scale.set(v, v, 1);
    });
  });

  return (
    <>
      <lineSegments geometry={sticks} material={m.stick} />
      {items.map((it, i) => (
        <sprite
          key={it.l.chapter}
          ref={(s) => {
            if (s) sprites.current[i] = s;
          }}
          material={it.mat}
          position={[it.l.x, it.l.pin, it.l.z]}
          center={[0.5, 0.15]}
          scale={[0.03, 0.03, 1]}
          renderOrder={10}
        />
      ))}
    </>
  );
}

// ---------- world ----------

type Built = ReturnType<typeof buildTown>;

/** A miniature Patna in a toy-map style: inked outlines, warm paper tones, live traffic, and you, riding through it. */
export function TownWorld({ onReady }: { onReady: () => void }) {
  const m = useMemo(() => makeMaterials(), []);
  const [state, setState] = useState<{ town: Built; lowPower: boolean } | null>(null);

  useEffect(() => {
    let built: Built | null = null;
    // Build on the next frame so the canvas paints its background first.
    const id = requestAnimationFrame(() => {
      const lowPower = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
      const t0 = performance.now();
      built = buildTown(lowPower);
      performance.measure("town-build", { start: t0 });
      setState({ town: built, lowPower });
    });
    return () => {
      cancelAnimationFrame(id);
      if (built) Object.values(built.geo).forEach((g) => g.dispose());
    };
  }, []);

  useEffect(() => {
    if (state) onReady();
  }, [state, onReady]);

  useEffect(() => {
    live.m = m;
    return () => {
      live.m = null;
    };
  }, [m]);

  useEffect(
    () => () => {
      m.walls.map?.dispose();
      m.glow.map?.dispose();
      Object.values(m).forEach((x) => x.dispose());
    },
    [m],
  );

  const town = state?.town;
  const glowGeo = useMemo(() => {
    if (!town) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(town.glow, 3));
    return g;
  }, [town]);
  useEffect(() => () => glowGeo?.dispose(), [glowGeo]);

  const ground = useMemo(() => new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), []);
  useEffect(() => () => ground.dispose(), [ground]);

  const shadows = !state?.lowPower;
  return (
    <>
      <TownRig shadows={shadows} />
      <mesh geometry={ground} material={m.ground} receiveShadow />
      {town && (
        <>
          <mesh geometry={town.geo.water} material={m.water} receiveShadow />
          <mesh geometry={town.geo.solid} material={m.solid} castShadow receiveShadow />
          <mesh geometry={town.geo.walls} material={m.walls} castShadow receiveShadow />
          <lineSegments geometry={town.geo.lines} material={m.lines} />
          {glowGeo && <points geometry={glowGeo} material={m.glow} />}
          <RouteRibbon />
          <HeroAuto m={m} shadows={shadows} />
          <Traffic movers={town.movers} trains={town.trains} walkers={town.walkers} maidan={town.maidan} m={m} shadows={shadows} />
          <Pins m={m} />
        </>
      )}
    </>
  );
}
