"use client";

import { useEffect, useRef } from "react";
import {
  MapLibreMap,
  Marker,
  MercatorCoordinate,
  setWorkerUrl,
  type CustomLayerInterface,
  type CustomRenderMethodInput,
  type GeoJSONSource,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import * as THREE from "three";
import { realPlaces } from "@/content/places";
import { CHAPTERS } from "@/lib/chapters";
import { hoursAt, nightAt } from "@/lib/daytime";
import { getActive, sceneStore, subscribeActive } from "@/lib/scene-store";
import { autoGeometries } from "../canvas/autoModel";
import { CHAT, SPEAKERS } from "@/content/ride-talk";
import { clockLabel } from "@/lib/daytime";
import {
  along,
  bearing,
  lamps,
  locate,
  prepare,
  segments,
  travelled,
  type LngLat,
  type Ride,
  type RideData,
} from "./ride";

/**
 * The ride on the real map: satellite imagery and OpenStreetMap buildings in
 * 3D. Scrolling drives a 3D auto-rickshaw along real streets between the
 * chapter stops, from Patna, by air to Pune, and across Pune, while the day
 * passes from sunrise to night.
 *
 * Every source is free and keyless:
 *   imagery   Esri World Imagery
 *   buildings OpenFreeMap (OpenMapTiles schema, from OpenStreetMap)
 *   routes    OSRM over OpenStreetMap, prebuilt into public/map/ride.json
 */

// Served from public/ (copied by scripts/copy-maplibre-worker.mjs); the bundler cannot locate it on its own.
setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

const ACCENT = "#d8643c";
/** Education: D. Y. Patil, Akurdi. */
const COLLEGE_STOP = 7;
const EMPTY: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

function style(): StyleSpecification {
  return {
    version: 8,
    projection: { type: "mercator" },
    sky: {
      "sky-color": "#f2d9c4",
      "horizon-color": "#f6e6d4",
      "fog-color": "#f2d9c4",
      "sky-horizon-blend": 0.7,
      "horizon-fog-blend": 0.6,
      "fog-ground-blend": 0.8,
    },
    sources: {
      satellite: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 19,
      },
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      route: { type: "geojson", data: EMPTY },
      done: { type: "geojson", data: EMPTY },
      flight: { type: "geojson", data: EMPTY },
      lamps: { type: "geojson", data: EMPTY },
      campus: { type: "geojson", data: EMPTY },
    },
    layers: [
      {
        id: "bg",
        type: "background",
        paint: { "background-color": "#e9dfcf" },
      },
      {
        id: "satellite",
        type: "raster",
        source: "satellite",
        paint: {
          "raster-saturation": -0.15,
          "raster-brightness-max": 0.92,
          "raster-fade-duration": 250,
        },
      },
      {
        id: "route-ahead",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#fbf7ee",
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.5, 17, 4],
          "line-dasharray": [1.2, 1.6],
          "line-opacity": 0.9,
        },
      },
      {
        id: "route-done-casing",
        type: "line",
        source: "done",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#fbf7ee",
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 4, 17, 10],
        },
      },
      {
        id: "route-done",
        type: "line",
        source: "done",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ACCENT,
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2.5, 17, 6.5],
        },
      },
      {
        id: "flight",
        type: "line",
        source: "flight",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": "#fbf7ee",
          "line-width": 2,
          "line-dasharray": [2, 2.5],
          "line-opacity": 0.85,
        },
      },
      {
        id: "buildings",
        type: "fill-extrusion",
        source: "omt",
        "source-layer": "building",
        minzoom: 14,
        filter: ["!", ["has", "hide_3d"]],
        paint: {
          "fill-extrusion-color": "#efe8da",
          "fill-extrusion-height": [
            "interpolate",
            ["linear"],
            ["zoom"],
            14,
            0,
            15.5,
            ["coalesce", ["get", "render_height"], 6],
          ],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.92,
          "fill-extrusion-vertical-gradient": true,
        },
      },
      // The college campus: lit in the accent colour as the ride reaches Education.
      {
        id: "campus-ground",
        type: "fill",
        source: "campus",
        filter: ["==", ["get", "kind"], "campus"],
        paint: { "fill-color": ACCENT, "fill-opacity": 0 },
      },
      {
        id: "campus-outline",
        type: "line",
        source: "campus",
        filter: ["==", ["get", "kind"], "campus"],
        layout: { "line-join": "round" },
        paint: { "line-color": ACCENT, "line-width": 3, "line-dasharray": [2, 1.5], "line-opacity": 0 },
      },
      {
        id: "campus-buildings",
        type: "fill-extrusion",
        source: "campus",
        filter: ["==", ["get", "kind"], "building"],
        paint: {
          "fill-extrusion-color": ACCENT,
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-opacity": 0,
          "fill-extrusion-vertical-gradient": true,
        },
      },
      {
        id: "lamps-glow",
        type: "circle",
        source: "lamps",
        paint: {
          "circle-radius": [
            "interpolate",
            ["exponential", 2],
            ["zoom"],
            13,
            2,
            18,
            30,
          ],
          "circle-color": "#ffcf86",
          "circle-blur": 1,
          "circle-opacity": 0,
          "circle-pitch-alignment": "map",
        },
      },
      {
        id: "lamps-core",
        type: "circle",
        source: "lamps",
        paint: {
          "circle-radius": [
            "interpolate",
            ["exponential", 2],
            ["zoom"],
            13,
            0.6,
            18,
            3,
          ],
          "circle-color": "#fff3d6",
          "circle-opacity": 0,
          "circle-pitch-alignment": "viewport",
        },
      },
    ],
  };
}

// ---------- time of day ----------

type Key = {
  h: number;
  sky: string;
  horizon: string;
  tint: string;
  tintA: number;
  bright: number;
  sat: number;
  build: string;
  light: string;
  li: number;
};
const DAY: Key[] = [
  {
    h: 6.1,
    sky: "#f4cdb4",
    horizon: "#fbe3cf",
    tint: "#ff9d6c",
    tintA: 0.22,
    bright: 0.85,
    sat: -0.2,
    build: "#f3dccb",
    light: "#ffd2b0",
    li: 0.35,
  },
  {
    h: 9,
    sky: "#cfe0ee",
    horizon: "#f3ead9",
    tint: "#ffffff",
    tintA: 0,
    bright: 0.93,
    sat: -0.12,
    build: "#f1ebe0",
    light: "#fff5e6",
    li: 0.45,
  },
  {
    h: 13,
    sky: "#bfd6ea",
    horizon: "#eef0ea",
    tint: "#ffffff",
    tintA: 0,
    bright: 0.95,
    sat: -0.08,
    build: "#f4f1ea",
    light: "#ffffff",
    li: 0.5,
  },
  {
    h: 16.5,
    sky: "#d8d6d0",
    horizon: "#f6e3c6",
    tint: "#ffc07a",
    tintA: 0.07,
    bright: 0.9,
    sat: -0.1,
    build: "#f4e4cd",
    light: "#ffe1b5",
    li: 0.45,
  },
  {
    h: 18.4,
    sky: "#e9a487",
    horizon: "#f6c39b",
    tint: "#ff9a62",
    tintA: 0.18,
    bright: 0.8,
    sat: -0.15,
    build: "#eedccb",
    light: "#ffc9a3",
    li: 0.4,
  },
  {
    h: 19.5,
    sky: "#4d4a6b",
    horizon: "#9c7f93",
    tint: "#4a4f8a",
    tintA: 0.36,
    bright: 0.58,
    sat: -0.35,
    build: "#6d6880",
    light: "#a597c6",
    li: 0.3,
  },
  {
    h: 21,
    sky: "#141a2b",
    horizon: "#2c3550",
    tint: "#2a3366",
    tintA: 0.45,
    bright: 0.48,
    sat: -0.5,
    build: "#3a3f52",
    light: "#8fa3d8",
    li: 0.25,
  },
];
const hex = (c: THREE.Color) => `#${c.getHexString()}`;
const ca = new THREE.Color(),
  cb = new THREE.Color();
function mix(a: string, b: string, f: number) {
  return hex(ca.set(a).lerp(cb.set(b), f));
}

function dayAt(trip: number) {
  const h = hoursAt(trip);
  let j = 0;
  while (j < DAY.length - 2 && h > DAY[j + 1].h) j++;
  const a = DAY[j],
    b = DAY[j + 1];
  const f = THREE.MathUtils.smoothstep(h, a.h, b.h);
  const n = (x: number, y: number) => x + (y - x) * f;
  return {
    h,
    night: nightAt(trip),
    sky: mix(a.sky, b.sky, f),
    horizon: mix(a.horizon, b.horizon, f),
    tint: mix(a.tint, b.tint, f),
    tintA: n(a.tintA, b.tintA),
    bright: n(a.bright, b.bright),
    sat: n(a.sat, b.sat),
    build: mix(a.build, b.build, f),
    light: mix(a.light, b.light, f),
    li: n(a.li, b.li),
  };
}

// ---------- the auto, drawn by three.js inside MapLibre's GL context ----------

type Pose = {
  lngLat: LngLat;
  heading: number;
  visible: boolean;
  night: number;
  scale: number;
};

function autoLayer(pose: Pose): CustomLayerInterface {
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const g = autoGeometries();
  const body = new THREE.Mesh(
    g.mesh,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  const lines = new THREE.LineSegments(
    g.lines,
    new THREE.LineBasicMaterial({ color: "#2b2724" }),
  );
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(2.4, 1, 1.4),
    new THREE.MeshBasicMaterial({
      color: "#000000",
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  shadow.position.y = 0.03;
  const beam = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(5, 1, 2.6),
    new THREE.MeshBasicMaterial({
      color: "#ffd38f",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beam.position.set(6.5, 0.05, 0);
  const auto = new THREE.Group();
  auto.add(shadow, beam, body, lines);
  scene.add(auto);
  const hemi = new THREE.HemisphereLight("#ffffff", "#bba98f", 2.2);
  const sun = new THREE.DirectionalLight("#ffffff", 2.2);
  sun.position.set(-1, 2, 1.5);
  scene.add(hemi, sun);

  const m = new THREE.Matrix4(),
    l = new THREE.Matrix4(),
    rot = new THREE.Matrix4(),
    up = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const scaleV = new THREE.Vector3();

  return {
    id: "auto",
    type: "custom",
    renderingMode: "3d",
    onAdd(map, gl) {
      renderer = new THREE.WebGLRenderer({
        canvas: map.getCanvas(),
        context: gl,
        antialias: true,
      });
      renderer.autoClear = false;
    },
    render(_gl, args: CustomRenderMethodInput) {
      if (!renderer || !pose.visible) return;
      const mc = MercatorCoordinate.fromLngLat(pose.lngLat, 0);
      const s = mc.meterInMercatorCoordinateUnits() * pose.scale;
      // Model space: x forward, y up. Mercator: x east, y south, z up.
      rot.makeRotationY(Math.PI / 2 - (pose.heading * Math.PI) / 180);
      l.makeTranslation(mc.x, mc.y, mc.z)
        .scale(scaleV.set(s, -s, s))
        .multiply(up)
        .multiply(rot);
      m.fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]);
      camera.projectionMatrix = m.multiply(l);
      (beam.material as THREE.MeshBasicMaterial).opacity = pose.night * 0.55;
      hemi.intensity = 2.2 - pose.night * 1.2;
      sun.intensity = 2.2 - pose.night * 1.6;
      renderer.resetState();
      renderer.render(scene, camera);
    },
    onRemove() {
      g.mesh.dispose();
      g.lines.dispose();
      shadow.geometry.dispose();
      beam.geometry.dispose();
      [body, lines, shadow, beam].forEach((o) =>
        (o.material as THREE.Material).dispose(),
      );
      renderer?.dispose();
      renderer = null;
    },
  };
}

// ---------- helpers ----------

const turn = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const PLANE = `<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.8 0 1.3.9 1.3 2v5.2l7.7 4.4v2l-7.7-2.3v4.6l2.2 1.6V21L12 20l-3.5 1v-1.5l2.2-1.6v-4.6L3 15.6v-2l7.7-4.4V4c0-1.1.5-2 1.3-2z" fill="#fbf7ee" stroke="#1f1c19" stroke-width="1.1" stroke-linejoin="round"/></svg>`;

const FOOD_LABEL: Record<string, string> = {
  litti: "Litti chokha",
  vadapav: "Vada pav",
  college: "D. Y. Patil · MCA",
};
const CAP = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 4 1.5 9 12 14l10.5-5z" fill="#25211e"/><path d="M6 11.4V16c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8v-4.6L12 14.3z" fill="#25211e"/><path d="M21 9.5v5.2" stroke="#25211e" stroke-width="1.4"/><circle cx="21" cy="15.3" r="1.1" fill="#d8643c"/></svg>`;

/**
 * A stop along a drive: a roadside stall (steam rising) or the college gate
 * (graduation cap). Pulling in, someone calls out in a speech bubble.
 */
function foodElement(food: string) {
  const el = document.createElement("div");
  el.className = food === "college" ? "ride-food ride-college" : "ride-food";
  const top = food === "college" ? "" : `<span class="ride-food-steam"><i></i><i></i><i></i></span>`;
  el.innerHTML = `${top}<span class="ride-food-tag">${food === "college" ? CAP : ""}${FOOD_LABEL[food] ?? "Snack"}</span>`;
  return el;
}

/** The stall stands on the kerb just ahead of where the auto pulls in: 24 m on, 14 m to the left (traffic keeps left). */
function roadside(line: LngLat[]): LngLat {
  const [a, b] = line;
  const h = (bearing(a, b ?? a) * Math.PI) / 180;
  const l = h - Math.PI / 2;
  const north = 24 * Math.cos(h) + 14 * Math.cos(l);
  const east = 24 * Math.sin(h) + 14 * Math.sin(l);
  return [a[0] + east / (111320 * Math.cos((a[1] * Math.PI) / 180)), a[1] + north / 111320];
}

const TICKS = `<svg viewBox="0 0 18 11" width="16" height="10" aria-hidden="true"><path d="M1 6l3 3 6-7M7 8l1 1 6-7" fill="none" stroke="#53bdeb" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The chat above the auto at a stall: stage 1 your "ruko!", 2 the driver
 * typing, 3 his reply, 4 your order. Times are the ride clock when each appeared.
 */
function chatHtml(food: string, stage: number, times: string[], driver: string) {
  const msgs = CHAT[food] ?? [];
  const shown = stage >= 4 ? 3 : stage >= 3 ? 2 : 1;
  const rows = msgs.slice(0, shown).map((m, k) => {
    const you = m.from === "you";
    return `<div class="chat-msg ${you ? "chat-out" : "chat-in"}">${you ? "" : `<b>${esc(driver)}</b>`}<span>${esc(m.text)}</span><i>${times[k] ?? ""}${you ? TICKS : ""}</i></div>`;
  });
  if (stage === 2) rows.push(`<div class="chat-msg chat-in chat-typing"><span><u></u><u></u><u></u></span></div>`);
  return rows.join("");
}

function pinElement(n: number) {
  const el = document.createElement("div");
  el.className = "ride-pin";
  el.innerHTML = `<span>${String(n).padStart(2, "0")}</span>`;
  return el;
}

type Props = { lowPower: boolean; reducedMotion: boolean; onReady: () => void };

export default function RealMap({ lowPower, reducedMotion, onReady }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const tint = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = el.current;
    if (!container) return;

    const first = realPlaces[0];
    const map = new MapLibreMap({
      container,
      style: style(),
      center: [first.lon, first.lat],
      zoom: first.zoom,
      pitch: first.pitch,
      bearing: first.bearing,
      maxPitch: 78,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      pixelRatio: Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2),
      canvasContextAttributes: {
        antialias: !lowPower,
        powerPreference: "high-performance",
      },
    });

    const pose: Pose = {
      lngLat: [first.lon, first.lat],
      heading: 0,
      visible: false,
      night: 0,
      scale: 6,
    };
    const plane = new Marker({
      element: Object.assign(document.createElement("div"), {
        innerHTML: PLANE,
      }),
      rotationAlignment: "map",
      pitchAlignment: "map",
    }).setLngLat([first.lon, first.lat]);
    const pins = realPlaces
      .slice(1, 9)
      .map((p, k) =>
        new Marker({ element: pinElement(k + 1), anchor: "bottom" }).setLngLat([
          p.lon,
          p.lat,
        ]),
      );

    let ride: Ride | null = null;
    let raf = 0;
    let disposed = false;
    let revealTimer = 0;
    const cam = {
      trip: sceneStore.trip,
      heading: realPlaces[0].bearing,
      ready: false,
      brk: 0,
    };
    let stalls: { leg: number; seg: number; food: string; marker: Marker }[] = [];
    const chat = {
      stage: 0,
      times: [] as string[],
      marker: new Marker({
        element: Object.assign(document.createElement("div"), { className: "ride-chat" }),
        anchor: "bottom",
        offset: [0, -38],
      }).setLngLat([first.lon, first.lat]),
    };
    let lastDone = "";
    let lastLook = "";
    let planeOn = false;
    let pinsFar = false;
    let lastGlow = -1;

    const setActivePin = () => {
      const a = getActive();
      pins.forEach((p, k) =>
        p.getElement().toggleAttribute("data-active", k + 1 === a),
      );
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!ride) return;
      const k = reducedMotion || !cam.ready ? 1 : 0.055;
      cam.trip += (sceneStore.trip - cam.trip) * k;
      const trip = cam.trip;
      const { i, d, j, u, seg, s } = locate(ride, trip);
      const { p, heading } = along(seg, s);
      const fly = seg.mode === "fly";

      // Camera: blend the stop's framing with a chase-cam behind the auto (or the plane).
      const near = d < 0.5 ? i : i + 1;
      const stop = realPlaces[near];
      const parked = Math.pow(Math.abs(2 * d - 1), 3);
      const travel = 1 - parked;
      cam.heading += turn(cam.heading, heading) * (cam.ready ? 0.08 : 1);
      // Drives zoom out a little for long stretches; flights climb to see half of India.
      // Snack break: pull in close and swing round to see the auto at the stall.
      const snack = seg.mode === "break";
      cam.brk +=
        ((snack ? 1 : 0) - cam.brk) * (cam.ready && !reducedMotion ? 0.06 : 1);
      const lift = snack ? 0 : Math.sin(Math.PI * u);
      const driveZoom = THREE.MathUtils.clamp(
        17.4 - 0.9 * Math.log2(Math.max(1, seg.length / 900)),
        15.2,
        17.4,
      );
      const moveZoom = fly
        ? lerp(15.4, 4.9, Math.pow(lift, 0.6))
        : lerp(driveZoom - lift * 0.4, 18, cam.brk);
      const movePitch = fly ? lerp(60, 22, lift) : lerp(66, 58, cam.brk);
      const lead = fly ? 0 : 0.00025 * Math.pow(2, 17 - map.getZoom());
      const h = (cam.heading * Math.PI) / 180;
      const centre: LngLat = [
        p[0] + Math.sin(h) * lead,
        p[1] + Math.cos(h) * lead,
      ];
      const width = container.clientWidth;
      const wide = width >= 768 && width > container.clientHeight;
      const side = CHAPTERS[Math.min(CHAPTERS.length - 1, near)].side;
      const pad = wide ? width * 0.4 * parked : 0;
      const bear =
        stop.bearing + turn(stop.bearing, cam.heading + cam.brk * 25) * travel;

      map.jumpTo({
        center: [
          lerp(stop.lon, centre[0], travel),
          lerp(stop.lat, centre[1], travel),
        ],
        zoom: lerp(stop.zoom, moveZoom, travel),
        pitch: lerp(stop.pitch, movePitch, travel),
        bearing: bear + (reducedMotion ? 0 : sceneStore.pointerX * 2),
        // Phones: the ride panel covers the top half while travelling, so look lower down.
        padding: {
          top: wide ? 0 : container.clientHeight * 0.45 * travel,
          bottom: 0,
          left: side === "left" ? pad : 0,
          right: side === "right" ? pad : 0,
        },
      });
      cam.ready = true;

      // Zoomed out (the flight), stops of the far city pile up: show only the next one.
      const far = map.getZoom() < 10;
      if (far !== pinsFar) {
        pinsFar = far;
        pins.forEach(
          (pin, k) =>
            (pin.getElement().style.visibility =
              far && k + 1 !== i + 1 ? "hidden" : ""),
        );
        stalls.forEach(
          (st) =>
            (st.marker.getElement().style.visibility = far ? "hidden" : ""),
        );
      }
      stalls.forEach((st) => st.marker.getElement().toggleAttribute("data-active", st.leg === i && st.seg === j));

      // WhatsApp-style chat above the auto as it pulls in at a stall.
      const st = stalls.find((x) => x.leg === i);
      let stage = 0;
      if (st && !reducedMotion) {
        if (j === st.seg - 1 && u > 0.55) stage = 1;
        else if (j === st.seg) stage = u < 0.18 ? 2 : u < 0.5 ? 3 : 4;
        else if (j === st.seg + 1 && u < 0.2) stage = 5; // driving off: the chat fades
      } else if (st && j === st.seg) stage = 4;
      if (stage !== chat.stage) {
        if (stage === 0) chat.times = [];
        const msgCount = stage >= 4 ? 3 : stage >= 3 ? 2 : stage >= 1 ? 1 : 0;
        while (chat.times.length < msgCount) chat.times.push(clockLabel(trip).replace(/^0/, ""));
        chat.stage = stage;
        const el = chat.marker.getElement();
        el.toggleAttribute("data-on", stage > 0 && stage < 5);
        if (stage > 0 && stage < 5 && st) {
          el.innerHTML = chatHtml(st.food, stage, chat.times, SPEAKERS[ride.stops[i].area === "Patna" ? "patna" : "pune"].name);
        }
      }
      if (stage > 0) chat.marker.setLngLat(p);

      // The campus lights up around the Education stop.
      const glow = Math.max(0, Math.min(1, 1.6 - Math.abs(trip - COLLEGE_STOP) * 2.2));
      const glowKey = Math.round(glow * 20);
      if (glowKey !== lastGlow) {
        lastGlow = glowKey;
        const g = glowKey / 20;
        map.setPaintProperty("campus-buildings", "fill-extrusion-opacity", g * 0.95);
        map.setPaintProperty("campus-ground", "fill-opacity", g * 0.18);
        map.setPaintProperty("campus-outline", "line-opacity", g);
      }

      // The auto, or the plane while flying.
      const sky = dayAt(trip);
      pose.lngLat = p;
      pose.heading = heading;
      pose.night = sky.night;
      pose.visible = !fly || u < 0.03 || u > 0.97;
      // Keep the auto a readable size on screen: roughly 45 px long at any zoom.
      const mpp =
        (78271.517 * Math.cos((p[1] * Math.PI) / 180)) /
        Math.pow(2, map.getZoom());
      pose.scale = Math.max(1.2, (45 * mpp) / 3.6);
      const wantPlane = fly && u > 0.03 && u < 0.97;
      if (wantPlane !== planeOn) {
        planeOn = wantPlane;
        if (planeOn) plane.setLngLat(p).addTo(map);
        else plane.remove();
      }
      if (planeOn) plane.setLngLat(p).setRotation(heading);

      // Route travelled so far.
      const doneKey = `${i}:${j}:${Math.round(s / 4)}`;
      if (doneKey !== lastDone) {
        lastDone = doneKey;
        (map.getSource("done") as GeoJSONSource | undefined)?.setData(
          travelled(ride, i, j, s),
        );
      }

      // Time of day: restyle only when it has visibly changed.
      const lookKey = sky.h.toFixed(2);
      if (lookKey !== lastLook) {
        lastLook = lookKey;
        map.setSky({
          "sky-color": sky.sky,
          "horizon-color": sky.horizon,
          "fog-color": sky.horizon,
          "sky-horizon-blend": 0.7,
          "horizon-fog-blend": 0.6,
          "fog-ground-blend": 0.85,
        });
        map.setPaintProperty("satellite", "raster-brightness-max", sky.bright);
        map.setPaintProperty("satellite", "raster-saturation", sky.sat);
        // At night about two in five buildings glow as if lit.
        const lit = mix(sky.build, "#f5b766", sky.night * 0.85);
        map.setPaintProperty("buildings", "fill-extrusion-color", [
          "case",
          [
            "<",
            [
              "%",
              ["round", ["*", ["coalesce", ["get", "render_height"], 3], 7.3]],
              5,
            ],
            2,
          ],
          lit,
          sky.build,
        ]);
        map.setPaintProperty("lamps-glow", "circle-opacity", sky.night * 0.75);
        map.setPaintProperty("lamps-core", "circle-opacity", sky.night);
        map.setLight({
          anchor: "map",
          color: sky.light,
          intensity: sky.li,
          position: [1.2, 90 + ((sky.h - 6) / 13) * 180, 40 + sky.night * 20],
        });
        if (tint.current) {
          tint.current.style.backgroundColor = sky.tint;
          tint.current.style.opacity = String(sky.tintA);
        }
      }
      map.triggerRepaint();
    };

    map.on("load", () => {
      fetch("/map/ride.json")
        .then((r) => r.json())
        .then((data: RideData) => {
          if (disposed) return;
          ride = prepare(data);
          (map.getSource("route") as GeoJSONSource).setData(
            segments(ride, "drive"),
          );
          (map.getSource("flight") as GeoJSONSource).setData(
            segments(ride, "fly"),
          );
          (map.getSource("lamps") as GeoJSONSource).setData(lamps(ride));
          (map.getSource("campus") as GeoJSONSource).setData("/map/campus.json");
          map.addLayer(autoLayer(pose), "lamps-glow");
          pins.forEach((p) => p.addTo(map));
          stalls = ride.legs.flatMap((l, li) =>
            l.segs.flatMap((sg, sj) =>
              sg.mode === "break"
                ? [
                    {
                      leg: li,
                      seg: sj,
                      food: sg.food ?? "",
                      marker: new Marker({
                        element: foodElement(sg.food ?? ""),
                        anchor: "bottom",
                      })
                        .setLngLat(roadside(sg.line))
                        .addTo(map),
                    },
                  ]
                : [],
            ),
          );
          chat.marker.addTo(map);
          setActivePin();
          tick();
        })
        .catch((e) => console.error("ride failed to load", e));

      // Reveal once the first imagery is drawn, without waiting for every tile at the horizon.
      let revealed = false;
      const reveal = () => {
        if (revealed || disposed) return;
        revealed = true;
        onReady();
      };
      map.once("idle", reveal);
      revealTimer = window.setTimeout(reveal, 2500);
    });
    // Imagery or building tiles that fail just leave a gap; never break the page over it.
    map.on("error", (e) => console.warn("map:", e.error?.message ?? e));

    const unsubscribe = subscribeActive(setActivePin);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(revealTimer);
      unsubscribe();
      plane.remove();
      stalls.forEach((st) => st.marker.remove());
      chat.marker.remove();
      pins.forEach((p) => p.remove());
      map.remove();
    };
  }, [lowPower, reducedMotion, onReady]);

  // MapLibre's stylesheet makes its container position: relative, so size it from a positioned wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={el} className="h-full w-full" />
      {/* Colour of the hour over the imagery: peach at sunrise, orange at sunset, blue at night. */}
      <div
        ref={tint}
        className="pointer-events-none absolute inset-0 mix-blend-multiply"
        style={{ opacity: 0.22, backgroundColor: "#ff9d6c" }}
      />
    </div>
  );
}
