import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildRealAuto, studioLight } from "@/components/canvas/realAuto";

/**
 * The opening screen's 3D scene, full-bleed: the developer drives a realistic
 * auto-rickshaw (see `realAuto`), one passenger in the back, down a Patna
 * street at golden hour while the page loads. The road runs off to the
 * horizon and the town streams past — shops with signboards, rooftop water
 * tanks, neem trees, lamp posts, oncoming traffic. Built from primitives and
 * canvas textures (no model or image files).
 *
 * The auto sits at the origin facing +z, towards the camera; the world moves
 * past it towards -z. It keeps to the left lane, so the road runs off to its
 * right (-x). When loading finishes it pulls away past the camera.
 */

export type BoardingState = { progress: number; phase: "loading" | "go" | "gone"; reduced: boolean };

const SKY = { zenith: "#86a9c9", mid: "#f2c9a0", horizon: "#ffd8a6", sun: "#fff1d0" };
/** Road: two lanes from x = +2.5 (our kerb) to x = -7.5; the oncoming lane is centred on x = -5. */
const ROAD = { left: 2.5, right: -7.5, tile: 16 };
const WALLS = ["#e6a49b", "#82b9b1", "#e8c46c", "#efe2c6", "#9fc4d6", "#d49b5e", "#c9b6d9", "#f0cfa8"];
const SIGNS: [string, string, string][] = [
  ["LITTI CHOKHA CORNER", "#b8261e", "#ffe9a8"],
  ["CHAI · SAMOSA", "#1f5fa8", "#ffffff"],
  ["MOBILE REPAIR", "#1d7a46", "#fff6d6"],
  ["PATNA SWEETS", "#e2a400", "#5a1a0d"],
  ["CYBER CAFE · PRINTOUT", "#222222", "#58e0ff"],
  ["MEDICAL STORE", "#2b8a3e", "#ffffff"],
  ["SHARMA TAILORS", "#7a2e8a", "#fff0ff"],
  ["KIRANA STORE", "#d9531e", "#ffffff"],
  ["DHABA · VEG / NON-VEG", "#8a1d1d", "#ffd34d"],
  ["PHOTOCOPY · STD · PCO", "#f2c14a", "#222222"],
];

export function mountBoardingScene(host: HTMLElement, state: BoardingState) {
  const lowPower = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: !lowPower, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  host.appendChild(renderer.domElement);

  const FAR = lowPower ? -115 : -150;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY.horizon, 30, -FAR - 5);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 600);

  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => {
    trash.push(x);
    return x;
  };
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  /** Plain materials are shared; textured ones are made fresh. */
  const mat = (color: string, roughness = 0.85, metalness = 0, extra?: THREE.MeshStandardMaterialParameters) => {
    if (extra) return keep(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
    const key = `${color}${roughness}${metalness}`;
    let m = mats.get(key);
    if (!m) mats.set(key, (m = keep(new THREE.MeshStandardMaterial({ color, roughness, metalness }))));
    return m;
  };
  const geo = <T extends THREE.BufferGeometry>(g: T) => keep(g);
  const rbox = (w: number, h: number, d: number, r: number) => geo(new RoundedBoxGeometry(w, h, d, 2, r));
  function mesh(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d")!);
    const t = keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  /** Seeded random, so the town looks the same every visit. */
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

  // ---------- sky: gradient dome with a low sun at the far end of the road ----------
  const sunDir = new THREE.Vector3(-0.32, 0.075, -1).normalize();
  const skyMat = keep(
    new THREE.ShaderMaterial({
      uniforms: {
        zenith: { value: new THREE.Color(SKY.zenith) },
        mid: { value: new THREE.Color(SKY.mid) },
        horizon: { value: new THREE.Color(SKY.horizon) },
        sunCol: { value: new THREE.Color(SKY.sun) },
        sunDir: { value: sunDir },
      },
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform vec3 zenith; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunCol; uniform vec3 sunDir;
        varying vec3 vDir;
        void main(){
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.12, h));
          col = mix(col, zenith, smoothstep(0.1, 0.55, h));
          float d = max(dot(dir, sunDir), 0.0);
          col += sunCol * (pow(d, 900.0) * 3.0 + pow(d, 40.0) * 0.45 + pow(d, 6.0) * 0.18);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  const sky = new THREE.Mesh(geo(new THREE.SphereGeometry(500, 32, 16)), skyMat);
  sky.renderOrder = -1;
  scene.add(sky);

  // ---------- light ----------
  keep({ dispose: studioLight(renderer, scene, 0.45) });
  scene.add(new THREE.HemisphereLight("#ffe7c7", "#8c7356", 1.15));
  const key = new THREE.DirectionalLight("#ffd9a8", 2.9);
  key.castShadow = !lowPower;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -4.5;
  key.shadow.camera.right = key.shadow.camera.top = 4.5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  scene.add(key, key.target);
  // Warm rim from the low sun behind.
  const rim = new THREE.DirectionalLight("#ffc183", 1.4);
  rim.position.copy(sunDir).multiplyScalar(40);
  scene.add(rim);

  // ---------- the auto ----------
  const model = buildRealAuto({ lowPower });
  keep(model);
  scene.add(model.root);
  if (!lowPower) {
    model.castShadows();
    model.shadow.visible = false;
  }
  const auto = model.root;
  const { rig, wheels, riders, charm, glowMat } = model;
  const { head, eyes } = model.driver;
  const rider = riders[0];
  glowMat.opacity = 0.55;

  // ---------- ground, road, footpaths, kerbs: textures scroll with the ride ----------
  const LEN = 360;
  const MID_Z = FAR + LEN / 2 - 40;
  /** Textures to scroll: `dir` is +1 when the texture axis runs towards +z. */
  const scrolling: { tex: THREE.Texture; tile: number; axis: "x" | "y"; dir: 1 | -1 }[] = [];
  const strip = (x0: number, x1: number, y: number, tex: THREE.Texture, tile: number) => {
    tex.repeat.set(1, LEN / tile);
    scrolling.push({ tex, tile, axis: "y", dir: -1 });
    const o = mesh(scene, geo(new THREE.PlaneGeometry(Math.abs(x1 - x0), LEN).rotateX(-Math.PI / 2)), mat("#ffffff", 0.9, 0, { map: tex }), (x0 + x1) / 2, y, MID_Z);
    o.receiveShadow = true;
    return o;
  };
  mesh(scene, geo(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2)), mat("#cdb38c", 1), 0, -0.02, 0).receiveShadow = true;

  const roadTex = canvasTexture(
    512,
    820,
    (g) => {
      g.fillStyle = "#4b4744";
      g.fillRect(0, 0, 512, 820);
      for (let i = 0; i < 9000; i++) {
        const v = 60 + Math.floor(rnd() * 40);
        g.fillStyle = `rgba(${v},${v - 3},${v - 6},${0.35 + rnd() * 0.4})`;
        g.fillRect(rnd() * 512, rnd() * 820, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      // Patches of repair and wear.
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `rgba(40,38,36,${0.15 + rnd() * 0.2})`;
        g.fillRect(rnd() * 480, rnd() * 780, 30 + rnd() * 90, 20 + rnd() * 60);
      }
      // Edge lines and the dashed centre line.
      g.fillStyle = "#efe9dc";
      g.fillRect(10, 0, 9, 820);
      g.fillRect(493, 0, 9, 820);
      g.fillRect(250, 0, 12, 410);
    },
    true,
  );
  strip(ROAD.right, ROAD.left, 0.0, roadTex, ROAD.tile);

  const paveTex = () =>
    canvasTexture(
      256,
      256,
      (g) => {
        g.fillStyle = "#b9ab95";
        g.fillRect(0, 0, 256, 256);
        g.strokeStyle = "#8f826e";
        g.lineWidth = 3;
        for (let i = 0; i <= 4; i++) {
          g.beginPath();
          g.moveTo(0, i * 64);
          g.lineTo(256, i * 64);
          g.stroke();
        }
        for (let r = 0; r < 4; r++)
          for (let c = 0; c <= 2; c++) {
            const x = c * 128 + (r % 2) * 64;
            g.beginPath();
            g.moveTo(x, r * 64);
            g.lineTo(x, r * 64 + 64);
            g.stroke();
          }
        for (let i = 0; i < 1500; i++) {
          g.fillStyle = `rgba(90,80,64,${rnd() * 0.25})`;
          g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
        }
      },
      true,
    );
  strip(ROAD.left + 0.3, ROAD.left + 4.6, 0.25, paveTex(), 4);
  strip(ROAD.right - 4.6, ROAD.right - 0.3, 0.25, paveTex(), 4);

  // Black-and-yellow painted kerbs: a striped top and a striped face to the road.
  const stripes = (vertical: boolean) =>
    canvasTexture(
      vertical ? 16 : 64,
      vertical ? 64 : 16,
      (g) => {
        g.fillStyle = "#f2c230";
        g.fillRect(0, 0, 64, 64);
        g.fillStyle = "#1c1c1c";
        if (vertical) g.fillRect(0, 32, 16, 32);
        else g.fillRect(32, 0, 32, 16);
      },
      true,
    );
  for (const [x, face] of [
    [ROAD.left, -1],
    [ROAD.right, 1],
  ] as const) {
    strip(x, x - face * 0.3, 0.26, stripes(true), 2.4);
    // The face looks across the road (towards -x on our side, +x on the far side).
    const tex = stripes(false);
    tex.repeat.set(LEN / 2.4, 1);
    scrolling.push({ tex, tile: 2.4, axis: "x", dir: face > 0 ? -1 : 1 });
    mesh(scene, geo(new THREE.PlaneGeometry(LEN, 0.26).rotateY((face * Math.PI) / 2)), mat("#ffffff", 0.7, 0, { map: tex }), x, 0.13, MID_Z).receiveShadow = true;
  }

  // ---------- the town: conveyors of buildings, trees, lamps ----------
  type Mover = { obj: THREE.Object3D; base: number; loop: number };
  const movers: Mover[] = [];
  const conveyor = (objs: THREE.Object3D[], spacing: number, phase = 0) => {
    const loop = objs.length * spacing;
    objs.forEach((o, i) => {
      movers.push({ obj: o, base: i * spacing + phase, loop });
      scene.add(o);
    });
  };

  // Facades: one floor, one window bay per texture tile.
  const facade = (wall: string) =>
    canvasTexture(
      128,
      128,
      (g) => {
        g.fillStyle = wall;
        g.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 400; i++) {
          g.fillStyle = `rgba(60,40,20,${rnd() * 0.06})`;
          g.fillRect(rnd() * 128, rnd() * 128, 3, 3);
        }
        // Stain under the window.
        g.fillStyle = "rgba(50,40,30,0.08)";
        g.fillRect(40, 86, 48, 42);
        // Window: frame, glass, grill, sill and sunshade.
        g.fillStyle = "#f3efe6";
        g.fillRect(34, 30, 60, 58);
        g.fillStyle = rnd() > 0.7 ? "#f6cf7a" : "#3d4a55";
        g.fillRect(40, 36, 48, 46);
        g.strokeStyle = "rgba(30,30,30,0.7)";
        g.lineWidth = 2;
        for (let x = 46; x < 88; x += 8) {
          g.beginPath();
          g.moveTo(x, 36);
          g.lineTo(x, 82);
          g.stroke();
        }
        g.fillStyle = "rgba(0,0,0,0.25)";
        g.fillRect(30, 22, 68, 8);
        g.fillStyle = "#e9e2d2";
        g.fillRect(30, 88, 68, 5);
        // Floor band.
        g.fillStyle = "rgba(0,0,0,0.12)";
        g.fillRect(0, 122, 128, 6);
      },
      true,
    );
  const facades = WALLS.map((w) => mat("#ffffff", 0.92, 0, { map: facade(w) }));
  const shopTex = canvasTexture(256, 128, (g) => {
    g.fillStyle = "#2a241f";
    g.fillRect(0, 0, 256, 128);
    // Warm interior with shelves of goods.
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, "#f7d9a0");
    grd.addColorStop(1, "#b98a52");
    g.fillStyle = grd;
    g.fillRect(14, 30, 228, 98);
    for (let s = 0; s < 3; s++) {
      g.fillStyle = "#6b4a2b";
      g.fillRect(14, 52 + s * 26, 228, 4);
      for (let i = 0; i < 18; i++) {
        g.fillStyle = `hsl(${rnd() * 360},55%,${45 + rnd() * 20}%)`;
        g.fillRect(18 + i * 12.5, 38 + s * 26, 9, 14);
      }
    }
    // Rolled-up shutter.
    g.fillStyle = "#8d8f91";
    g.fillRect(8, 0, 240, 30);
    g.fillStyle = "rgba(0,0,0,0.25)";
    for (let y = 3; y < 30; y += 5) g.fillRect(8, y, 240, 1.5);
    g.fillStyle = "#3a332d";
    g.fillRect(0, 0, 8, 128);
    g.fillRect(248, 0, 8, 128);
  });
  const shopMat = mat("#ffffff", 0.8, 0, { map: shopTex });
  const signMats = SIGNS.map(([text, bg, fg]) =>
    mat("#ffffff", 0.6, 0, {
      map: canvasTexture(512, 96, (g) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, 512, 96);
        g.strokeStyle = fg;
        g.lineWidth = 4;
        g.strokeRect(8, 8, 496, 80);
        g.fillStyle = fg;
        g.font = "bold 44px system-ui, -apple-system, Segoe UI, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, 256, 52, 470);
      }),
    }),
  );
  const tankMat = mat("#1c1c1c", 0.6);
  const parapetMat = mat("#e9e1d0", 0.9);
  const boxGeo = geo(new THREE.BoxGeometry(1, 1, 1));
  const tankGeo = geo(new THREE.CylinderGeometry(0.9, 0.9, 1.5, 20));
  const signGeo = geo(new THREE.PlaneGeometry(1, 1));

  /** A shop-house: a shop under its signboard, flats above, a water tank on the roof. `side` is +1 on our side of the road. */
  function building(side: 1 | -1) {
    const g = new THREE.Group();
    const w = 7 + rnd() * 4; // along the road
    const d = 8;
    const floors = 1 + Math.floor(rnd() * 3);
    const h = 4.2 + floors * 3.6;
    const toRoad = -side; // the road is towards -side in x
    // Upper floors, with the facade tiled one window bay per 3.6 units.
    const upper = new THREE.BoxGeometry(d, floors * 3.6, w);
    const uv = upper.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(w / 3.6)), uv.getY(i) * floors);
    mesh(g, geo(upper), pick(facades), 0, 4.2 + (floors * 3.6) / 2, 0);
    // Ground floor: wall block, the open shop front facing the road, its signboard.
    mesh(g, boxGeo, mat(pick(WALLS), 0.9), 0, 2.1, 0).scale.set(d, 4.2, w);
    const front = mesh(g, geo(new THREE.PlaneGeometry(w - 1.2, 3.1)), shopMat, (toRoad * d) / 2 + toRoad * 0.01, 1.55, 0);
    front.rotation.y = (toRoad * Math.PI) / 2;
    mesh(g, boxGeo, mat("#2b2b2b", 0.6), (toRoad * d) / 2 + toRoad * 0.08, 3.75, 0).scale.set(0.12, 0.95, w - 0.5);
    const sign = mesh(g, signGeo, pick(signMats), (toRoad * d) / 2 + toRoad * 0.15, 3.75, 0);
    sign.scale.set(w - 0.7, 0.85, 1);
    sign.rotation.y = (toRoad * Math.PI) / 2;
    // Balcony slab with a railing on the first floor.
    if (floors > 1) {
      mesh(g, boxGeo, parapetMat, (toRoad * d) / 2 + toRoad * 0.6, 4.35, 0).scale.set(1.2, 0.15, w * 0.6);
      mesh(g, boxGeo, mat("#3a3a3a", 0.5, 0.5), (toRoad * d) / 2 + toRoad * 1.15, 4.8, 0).scale.set(0.05, 0.8, w * 0.6);
    }
    // Roof: parapet, the black water tank, sometimes a dish.
    mesh(g, boxGeo, parapetMat, 0, h + 0.3, 0).scale.set(d + 0.2, 0.6, w + 0.2);
    if (rnd() > 0.2) mesh(g, tankGeo, tankMat, -toRoad * (d / 2 - 1.6), h + 1.35, (rnd() - 0.5) * (w - 2.5));
    if (rnd() > 0.6) {
      const dish = mesh(g, geo(new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, 0.9)), mat("#dcdcdc", 0.4, 0.3), toRoad * (d / 2 - 1), h + 1.2, 0);
      dish.rotation.z = -toRoad * 1.1;
    }
    g.position.x = side > 0 ? ROAD.left + 4.8 + d / 2 : ROAD.right - 4.8 - d / 2;
    return g;
  }
  const nB = lowPower ? 10 : 15;
  const spacing = (-FAR + 30) / nB;
  conveyor(Array.from({ length: nB }, () => building(1)), spacing);
  conveyor(Array.from({ length: nB }, () => building(-1)), spacing, spacing / 2);

  // Neem trees and lamp posts along both footpaths.
  const leafMats = ["#4f7d3a", "#5d8a3f", "#44702f"].map((c) => mat(c, 0.9, 0, { flatShading: true }));
  const trunkMat = mat("#6b4b2f", 0.9);
  const leafGeo = geo(new THREE.IcosahedronGeometry(1, 1));
  const trunkGeo = geo(new THREE.CylinderGeometry(0.16, 0.24, 3.4, 8));
  function tree() {
    const g = new THREE.Group();
    mesh(g, trunkGeo, trunkMat, 0, 1.7, 0);
    for (let i = 0; i < 4; i++) {
      const s = 1.1 + rnd() * 0.8;
      const l = mesh(g, leafGeo, pick(leafMats), (rnd() - 0.5) * 1.6, 3.6 + rnd() * 1.4, (rnd() - 0.5) * 1.6);
      l.scale.set(s, s * 0.8, s);
    }
    return g;
  }
  const poleMat = mat("#6d6a66", 0.5, 0.6);
  const lampMat = keep(new THREE.MeshBasicMaterial({ color: "#ffe2a3" }));
  function lamp(toRoad: number) {
    const g = new THREE.Group();
    mesh(g, geo(new THREE.CylinderGeometry(0.07, 0.1, 6.5, 10)), poleMat, 0, 3.25, 0);
    mesh(g, boxGeo, poleMat, toRoad * 0.9, 6.4, 0).scale.set(1.9, 0.1, 0.12);
    mesh(g, rbox(0.6, 0.14, 0.28, 0.05), poleMat, toRoad * 1.75, 6.3, 0);
    mesh(g, boxGeo, lampMat, toRoad * 1.75, 6.22, 0).scale.set(0.5, 0.03, 0.2);
    return g;
  }
  for (const side of [1, -1] as const) {
    const kerb = side > 0 ? ROAD.left : ROAD.right;
    const n = lowPower ? 6 : 9;
    const sp = (-FAR + 30) / n;
    const trees = Array.from({ length: n }, () => tree());
    const lamps = Array.from({ length: n }, () => lamp(-side));
    trees.forEach((t) => (t.position.x = kerb + side * 3.2));
    lamps.forEach((l) => (l.position.x = kerb + side * 0.9));
    conveyor(trees, sp, side > 0 ? sp * 0.3 : sp * 0.8);
    conveyor(lamps, sp, side > 0 ? sp * 0.8 : sp * 0.3);
  }

  // ---------- oncoming traffic in the other lane ----------
  const wheelGeo = geo(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16).rotateZ(Math.PI / 2));
  const tyreMat = mat("#151515", 0.9);
  const darkGlass = mat("#1d2830", 0.15, 0.7);
  const tailMat = keep(new THREE.MeshBasicMaterial({ color: "#c0261d" }));
  function wheels4(g: THREE.Group, halfW: number, zs: number[]) {
    for (const z of zs) for (const s of [-1, 1]) mesh(g, wheelGeo, tyreMat, s * halfW, 0.5, z);
  }
  function car(color: string) {
    const g = new THREE.Group();
    mesh(g, rbox(2.4, 1.0, 5.4, 0.3), mat(color, 0.35, 0.3), 0, 0.95, 0);
    mesh(g, rbox(2.1, 0.9, 2.9, 0.3), darkGlass, 0, 1.8, -0.3);
    for (const s of [-1, 1]) mesh(g, rbox(0.4, 0.15, 0.05, 0.04), tailMat, s * 0.8, 1.1, -2.72);
    wheels4(g, 1.1, [-1.7, 1.7]);
    return g;
  }
  function bus() {
    const g = new THREE.Group();
    mesh(g, rbox(3.4, 3.6, 15, 0.3), mat("#2a5fa8", 0.5, 0.2), 0, 2.4, 0);
    mesh(g, boxGeo, darkGlass, 0, 3.0, 0).scale.set(3.45, 1.2, 13.5);
    mesh(g, boxGeo, mat("#f1efe8", 0.6), 0, 1.6, 0).scale.set(3.45, 0.25, 15);
    for (const s of [-1, 1]) mesh(g, rbox(0.4, 0.2, 0.05, 0.04), tailMat, s * 1.3, 1.2, -7.52);
    wheels4(g, 1.6, [-5, 5]);
    return g;
  }
  function truck() {
    const g = new THREE.Group();
    const art = canvasTexture(256, 256, (c) => {
      c.fillStyle = "#f2a516";
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = "#c2185b";
      c.fillRect(10, 10, 236, 236);
      c.fillStyle = "#ffeb3b";
      c.fillRect(22, 22, 212, 212);
      c.fillStyle = "#1b5e20";
      c.font = "bold 40px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("HORN", 128, 80);
      c.fillText("OK", 128, 128);
      c.fillText("PLEASE", 128, 176);
      c.fillStyle = "#c2185b";
      c.font = "bold 18px system-ui, sans-serif";
      c.fillText("USE DIPPER AT NIGHT", 128, 216);
    });
    mesh(g, rbox(3.3, 3.0, 3.2, 0.25), mat("#d84315", 0.45, 0.2), 0, 2.2, 4.2);
    mesh(g, boxGeo, darkGlass, 0, 2.9, 5.82).scale.set(2.8, 1.1, 0.05);
    mesh(g, boxGeo, mat("#f29f05", 0.7), 0, 2.6, -1.4).scale.set(3.3, 3.4, 8);
    const back = mesh(g, geo(new THREE.PlaneGeometry(3.2, 3.3)), mat("#ffffff", 0.7, 0, { map: art }), 0, 2.6, -5.41);
    back.rotation.y = Math.PI;
    wheels4(g, 1.45, [-3.6, -2.4, 3.8]);
    return g;
  }
  const traffic = [car("#e8e6e1"), bus(), car("#b71c1c"), truck(), car("#263238")].map((g, i) => {
    g.position.set(-5, 0, 40);
    g.visible = false;
    scene.add(g);
    return { g, z: 40, wait: 1.5 + i * 3.2, v: 10 + rnd() * 6 };
  });

  // ---------- exhaust ----------
  const puffGeo = geo(new THREE.IcosahedronGeometry(0.14, 1));
  const puffs = Array.from({ length: 12 }, () => {
    const m = keep(new THREE.MeshStandardMaterial({ color: "#d8d2c8", transparent: true, opacity: 0, depthWrite: false, roughness: 1 }));
    const p = new THREE.Mesh(puffGeo, m);
    scene.add(p);
    return { p, m, age: 99 };
  });

  // ---------- camera ----------
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (!lowPower) window.addEventListener("pointermove", onMove, { passive: true });

  let wide = true;
  let aspect = 1;
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aspect = w / h;
    wide = aspect > 1.15;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // ---------- animation ----------
  const mod = (a: number, n: number) => ((a % n) + n) % n;
  const look = new THREE.Vector3();
  let travel = 0;
  let speed = state.reduced ? 0 : 9;
  let goZ = 0;
  let goV = 0;
  let puffClock = 0;
  let nextPuff = 0;
  let blinkAt = 1.5;
  let glanceAt = 2.5;
  let dYaw = 0;
  let last = performance.now();
  let raf = 0;
  const t0 = last;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    const still = state.reduced;
    const go = state.phase !== "loading";

    // Cruising speed rises a little with progress; at the end the auto pulls away past you.
    speed = THREE.MathUtils.lerp(speed, still ? 0 : 9 + state.progress * 0.04, 0.04);
    if (go && !still) {
      goV += dt * 22;
      goZ += goV * dt;
    }
    auto.position.z = goZ;
    travel += speed * dt;

    for (const s of scrolling) s.tex.offset[s.axis] = mod((s.dir * travel) / s.tile, 1);
    for (const m of movers) m.obj.position.z = FAR + mod(m.base - travel, m.loop);

    // Oncoming traffic: each vehicle passes, then waits its turn.
    for (const v of traffic) {
      if (v.wait > 0) {
        v.wait -= dt;
        continue;
      }
      v.g.visible = true;
      v.z -= (speed + v.v) * dt;
      v.g.position.z = v.z;
      if (v.z < FAR) {
        v.z = 40;
        v.g.visible = false;
        v.wait = 4 + rnd() * 8;
      }
    }

    const spin = ((speed + goV) / 0.34) * dt;
    for (const w of wheels) w.rotation.x += spin;

    // Springs and road bumps.
    const bump = still ? 0 : Math.max(0, Math.sin(t * 2.3)) ** 12 * 0.05 + Math.max(0, Math.sin(t * 1.37 + 1)) ** 16 * 0.035;
    rig.position.y = (still ? 0 : Math.sin(t * 23) * 0.006) + bump;
    rig.rotation.x = (still ? 0 : Math.sin(t * 7) * 0.006) - (go ? 0.035 : 0);
    rig.rotation.z = still ? 0 : Math.sin(t * 5.3) * 0.005;
    charm.rotation.z = still ? 0 : Math.sin(t * 3.1) * 0.2 + bump * 3;

    // The driver glances at you now and then, and once loaded; blinks.
    if (t > glanceAt) glanceAt = t + 3.5 + Math.random() * 2;
    const glancing = t > glanceAt - 1.2;
    const want = go || state.progress > 96 || glancing ? 0.55 : 0;
    dYaw += (want - dYaw) * Math.min(1, dt * 7);
    head.rotation.y = dYaw;
    head.rotation.z = go ? -0.08 : 0;
    if (t > blinkAt + 0.12) blinkAt = t + 2.2 + Math.random() * 2.5;
    for (const e of eyes) e.scale.y = t > blinkAt ? 0.12 : 1;
    // The passenger takes in the town, turns to you now and then, rocks back as it pulls off.
    rider.head.rotation.y = still ? 0.4 : 0.55 + Math.sin(t * 0.45) * 0.5;
    rider.head.rotation.x = go ? -0.2 : Math.sin(t * 0.7) * 0.05;
    rider.head.rotation.z = bump * 1.5;
    const closed = (t * 0.31 + 0.4) % 1 < 0.035;
    for (const e of rider.eyes) e.scale.y = closed ? 0.12 : 1;

    // Exhaust out of the back.
    puffClock += dt;
    if (!still && puffClock > (go ? 0.04 : 0.14)) {
      puffClock = 0;
      const pf = puffs[nextPuff++ % puffs.length];
      pf.age = 0;
      pf.p.position.set(-0.55, 0.34, auto.position.z - 2.3);
    }
    for (const pf of puffs) {
      pf.age += dt;
      const k = pf.age / 1.1;
      pf.m.opacity = k < 1 ? 0.55 * (1 - k) : 0;
      pf.p.visible = k < 1;
      pf.p.scale.setScalar(0.6 + k * 3);
      pf.p.position.z -= (speed * 0.7 + 1) * dt;
      pf.p.position.y += dt * 0.5;
    }

    // Camera: in the road ahead of the auto, a slow drift and a little pointer parallax.
    // Wide screens: the words sit on the left, the auto just right of centre and
    // the road running off to the horizon beyond it. Tall screens: the auto up
    // top, centred, the words below.
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    const drift = still ? 0 : Math.sin(t * 0.18);
    const follow = Math.min(goZ, 6) * 0.5;
    if (wide) {
      camera.position.set(2.3 + pointer.x * 0.6 + drift * 0.3, 1.5 - pointer.y * 0.25, 7.8 + drift * 0.3);
      look.set(-1.45, 1.2, -1.9 + follow);
    } else {
      const back = aspect < 0.7 ? 1.6 : 1.3;
      camera.position.set(1.1 + drift * 0.2, 2.1, 8.6 * back);
      look.set(-0.35, 0.35, -1 + follow);
    }
    camera.lookAt(look);
    key.position.set(7, 10, 7 + auto.position.z);
    key.target.position.set(0, 0, auto.position.z);

    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("pointermove", onMove);
    trash.forEach((x) => x.dispose());
    renderer.dispose();
    renderer.domElement.remove();
  };
}
