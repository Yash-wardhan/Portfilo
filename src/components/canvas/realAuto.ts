import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * A realistic auto-rickshaw in the classic CNG livery — green body, yellow
 * hood — with the developer at the handlebar and one passenger on the back
 * seat. Painted metal, chrome, vinyl, glass and rubber are PBR materials, so
 * give the scene an environment with `studioLight`. Built from primitives
 * (no model files).
 *
 * Local frame: +z is forward, +y up, ground at y = 0. About 3.7 units long,
 * 1.8 wide and 2.5 tall (1 unit ≈ 0.72 m).
 */

export type Person = { root: THREE.Group; head: THREE.Group; eyes: THREE.Object3D[] };

export type RealAuto = {
  /** Place and turn this. */
  root: THREE.Group;
  /** Everything on the springs: shake this, not the root. */
  rig: THREE.Group;
  /** Spin about local x. */
  wheels: THREE.Group[];
  /** Headlight lens (basic material, so it reads as lit) and its glow sprite. */
  lens: THREE.MeshBasicMaterial;
  glow: THREE.Sprite;
  glowMat: THREE.SpriteMaterial;
  blinkers: THREE.MeshBasicMaterial[];
  /** Nimbu-mirchi charm under the number plate; swing about z. */
  charm: THREE.Group;
  driver: Person;
  /** The passenger, on the right (+x) of the back seat. */
  riders: Person[];
  /** Soft ground shadow (hide it where real shadows are on). */
  shadow: THREE.Mesh;
  /** Turn on real shadow casting for every solid part. */
  castShadows(): void;
  dispose(): void;
};

const COL = {
  body: "#1c6b40",
  hood: "#f1bb17",
  hoodSeam: "#b8860b",
  black: "#1c1c1e",
  rubber: "#141414",
  chrome: "#e6e8ea",
  rim: "#a2a4a6",
  seat: "#1f1f22",
  plate: "#f7d23e",
};

/** A neutral studio environment for the PBR materials; returns its disposer. */
export function studioLight(renderer: THREE.WebGLRenderer, scene: THREE.Scene, intensity = 0.8) {
  const pm = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pm.fromScene(room, 0.04).texture;
  room.dispose();
  pm.dispose();
  scene.environment = env;
  scene.environmentIntensity = intensity;
  return () => env.dispose();
}

export function buildRealAuto(opts: { lowPower?: boolean; plate?: string; sign?: string } = {}): RealAuto {
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => {
    trash.push(x);
    return x;
  };
  const lp = !!opts.lowPower;

  // ---------- materials ----------
  const cache = new Map<string, THREE.Material>();
  const cached = <M extends THREE.Material>(key: string, make: () => M) => {
    let m = cache.get(key) as M | undefined;
    if (!m) cache.set(key, (m = keep(make())));
    return m;
  };
  const paint = (color: string) =>
    cached(`paint${color}`, () =>
      lp
        ? new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.2 })
        : new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 }),
    );
  const mat = (color: string, roughness = 0.6, metalness = 0, side: THREE.Side = THREE.FrontSide) =>
    cached(`m${color}${roughness}${metalness}${side}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness, side }));
  const chrome = mat(COL.chrome, 0.14, 1);
  const rubber = mat(COL.rubber, 0.92);
  const hoodMat = mat(COL.hood, 0.58, 0, THREE.DoubleSide);
  const blackMat = mat(COL.black, 0.45);

  // ---------- geometry helpers ----------
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const up = V(0, 1, 0);
  function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(keep(geo), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);
  function tube(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, seg = 12) {
    const d = b.clone().sub(a);
    const mesh = add(parent, new THREE.CylinderGeometry(r, r, d.length(), seg), m);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(up, d.normalize());
    return mesh;
  }
  function limb(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material) {
    // Tapered limb: a cone-ish cylinder with a ball at each end.
    const d = b.clone().sub(a);
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(r1, r0, d.length(), 16), m);
    g.position.copy(a).add(b).multiplyScalar(0.5);
    g.quaternion.setFromUnitVectors(up, d.clone().normalize());
    parent.add(g);
    add(parent, new THREE.SphereGeometry(r0, 16, 12), m, a.x, a.y, a.z);
    add(parent, new THREE.SphereGeometry(r1, 16, 12), m, b.x, b.y, b.z);
    return g;
  }
  /** A trim line along points (z, y) at a given x. */
  function trim(parent: THREE.Object3D, x: number, pts: [number, number][], r: number, m: THREE.Material) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([z, y]) => V(x, y, z)), false, "centripetal");
    return add(parent, new THREE.TubeGeometry(curve, 96, r, 8, false), m);
  }
  function extrude(shape: THREE.Shape, depth: number, bevel: number) {
    return new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: lp ? 2 : 4,
      curveSegments: lp ? 14 : 28,
    });
  }
  const smoothed = (g: THREE.BufferGeometry) => {
    const s = toCreasedNormals(g, 0.7);
    g.dispose();
    return s;
  };
  /** A side profile drawn in (z, y) — z forward — extruded across the width, centred on x = 0. */
  const across = (shape: THREE.Shape, width: number, bevel: number) =>
    smoothed(extrude(shape, width, bevel).rotateY(-Math.PI / 2).translate(width / 2, 0, 0));

  function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d")!);
    const t = keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const noShadow = new Set<THREE.Object3D>();

  // ---------- body ----------
  const body = paint(COL.body);
  // Rear wheel arch, cut into the side profiles.
  const AZ = -1.45, AY = 0.34, AR = 0.42;
  const archA = (y: number) => Math.asin((y - AY) / AR);
  const archZ = (a: number) => AZ + AR * Math.cos(a);
  const LO = archA(0.45);

  // Lower tub, full width: floor by the driver, engine box under the back seat, boot behind it.
  const base = new THREE.Shape();
  base.moveTo(1.0, 0.45);
  base.lineTo(archZ(LO), 0.45);
  base.absarc(AZ, AY, AR, LO, Math.PI - LO, false);
  base.lineTo(-1.98, 0.45);
  base.quadraticCurveTo(-2.12, 0.45, -2.12, 0.6);
  base.lineTo(-2.12, 1.06);
  base.quadraticCurveTo(-2.12, 1.2, -1.98, 1.2);
  base.lineTo(-1.76, 1.2);
  base.lineTo(-1.76, 0.98);
  base.lineTo(-0.95, 0.98);
  base.lineTo(-0.95, 0.56);
  base.lineTo(1.0, 0.56);
  base.closePath();
  add(rig, across(base, 1.7, 0.04), body);

  // Side walls: the swoop from the low step by the driver up past the back seat.
  const wall = new THREE.Shape();
  wall.moveTo(1.0, 0.5);
  wall.lineTo(1.0, 0.68);
  wall.lineTo(-0.35, 0.68);
  wall.bezierCurveTo(-0.75, 0.68, -0.8, 1.2, -1.2, 1.2);
  wall.lineTo(-1.82, 1.2);
  wall.lineTo(-1.82, 0.9);
  wall.lineTo(-0.98, 0.9);
  wall.lineTo(-0.98, 0.5);
  wall.closePath();
  const wallGeo = across(wall, 0.07, 0.02);
  for (const s of [-1, 1]) {
    add(rig, s < 0 ? wallGeo.clone() : wallGeo, body, s * 0.835, 0, 0);
    // Chrome trim along the top of the wall, and a black rubbing strip low down.
    trim(rig, s * 0.875, [[1.0, 0.7], [-0.35, 0.7], [-0.62, 0.86], [-0.88, 1.1], [-1.2, 1.215], [-1.8, 1.215]], 0.014, chrome);
    add(rig, rbox(0.03, 0.05, 1.85, 0.012), blackMat, s * 0.89, 0.5, 0.05);
  }
  // Rubber floor mat by the driver.
  add(rig, rbox(1.56, 0.02, 1.5, 0.01), mat("#262626", 0.95), 0, 0.606, 0.15);

  // Front cowl: narrow over the wheel, flaring into the full-width dashboard.
  const cowl = new THREE.Shape();
  cowl.moveTo(-0.36, 0.58);
  cowl.lineTo(0.36, 0.58);
  cowl.lineTo(0.4, 0.9);
  cowl.quadraticCurveTo(0.44, 1.18, 0.8, 1.25);
  cowl.quadraticCurveTo(0.86, 1.26, 0.86, 1.32);
  cowl.lineTo(0.86, 1.44);
  cowl.quadraticCurveTo(0.86, 1.5, 0.78, 1.5);
  cowl.lineTo(-0.78, 1.5);
  cowl.quadraticCurveTo(-0.86, 1.5, -0.86, 1.44);
  cowl.lineTo(-0.86, 1.32);
  cowl.quadraticCurveTo(-0.86, 1.26, -0.8, 1.25);
  cowl.quadraticCurveTo(-0.44, 1.18, -0.4, 0.9);
  cowl.closePath();
  const COWL_BACK = 0.95, COWL_LEN = 0.55, CB = 0.06;
  /** z of the cowl's face: rounded across, leaning back a little. */
  const faceZ = (x: number, y: number) => COWL_BACK + COWL_LEN - 0.1 * x * x - 0.06 * (y - 0.58);
  const cowlGeo = extrude(cowl, COWL_LEN - 2 * CB, CB).translate(0, 0, COWL_BACK + CB);
  {
    const p = cowlGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = Math.max(0, (z - COWL_BACK) / COWL_LEN);
      p.setZ(i, z - (0.1 * x * x + 0.06 * (y - 0.58)) * k);
    }
  }
  add(rig, smoothed(cowlGeo), body);
  // Dashboard pad.
  add(rig, rbox(1.6, 0.04, 0.36, 0.015), blackMat, 0, 1.575, 1.12);
  // Grille slots down the nose.
  for (let i = 0; i < 4; i++) add(rig, rbox(0.3 - i * 0.02, 0.022, 0.02, 0.008), blackMat, 0, 1.0 - i * 0.045, faceZ(0, 1.0 - i * 0.045) + 0.004);

  // Headlight, high on the cowl: chrome bezel, lit lens, glow sprite for flashes.
  const LY = 1.3, LZ = faceZ(0, LY);
  add(rig, new THREE.CylinderGeometry(0.135, 0.15, 0.08, 36).rotateX(Math.PI / 2), chrome, 0, LY, LZ + 0.02);
  const lens = keep(new THREE.MeshBasicMaterial({ color: "#fff3cf" }));
  add(rig, new THREE.CircleGeometry(0.112, 36), lens, 0, LY, LZ + 0.062);
  const glowTex = canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,244,200,1)");
    r.addColorStop(0.35, "rgba(255,226,150,0.55)");
    r.addColorStop(1, "rgba(255,210,120,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const glowMat = keep(
    new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 }),
  );
  const glow = new THREE.Sprite(glowMat);
  glow.position.set(0, LY, LZ + 0.2);
  glow.scale.setScalar(0.75);
  rig.add(glow);

  // Indicators either side of the headlight.
  const blinkers: THREE.MeshBasicMaterial[] = [];
  for (const s of [-1, 1]) {
    const m = keep(new THREE.MeshBasicMaterial({ color: "#e08a2c" }));
    blinkers.push(m);
    add(rig, rbox(0.12, 0.06, 0.04, 0.015), m, s * 0.6, 1.36, faceZ(s * 0.6, 1.36) + 0.01);
  }

  // Commercial (yellow) number plates.
  const plateTex = canvasTexture(320, 100, (g) => {
    g.fillStyle = COL.plate;
    g.fillRect(0, 0, 320, 100);
    g.strokeStyle = "#111";
    g.lineWidth = 6;
    g.strokeRect(4, 4, 312, 92);
    g.fillStyle = "#111";
    g.font = "bold 50px ui-monospace, Menlo, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(opts.plate ?? "BR01 DEV", 160, 54);
  });
  const plateMat = keep(new THREE.MeshBasicMaterial({ map: plateTex }));
  add(rig, new THREE.PlaneGeometry(0.42, 0.13), plateMat, 0, 0.74, faceZ(0, 0.74) + 0.006);
  add(rig, new THREE.PlaneGeometry(0.42, 0.13).rotateY(Math.PI), plateMat, 0, 0.78, -2.17);

  // Nimbu-mirchi hanging under the plate.
  const charm = new THREE.Group();
  charm.position.set(0, 0.67, faceZ(0, 0.67) + 0.04);
  add(charm, new THREE.CylinderGeometry(0.004, 0.004, 0.22, 4), mat("#2a2a2a"), 0, -0.11, 0);
  add(charm, new THREE.SphereGeometry(0.038, 16, 12), mat("#cfd23c", 0.45), 0, -0.09, 0);
  for (let i = 0; i < 4; i++) {
    const c = add(charm, new THREE.CapsuleGeometry(0.011, 0.075, 4, 8), mat("#2f7d32", 0.4), (i - 1.5) * 0.02, -0.18 - (i % 2) * 0.014, 0);
    c.rotation.z = (i - 1.5) * 0.18;
  }
  rig.add(charm);

  // ---------- wheels ----------
  const wheels: THREE.Group[] = [];
  const tyreGeo = keep(new THREE.TorusGeometry(0.255, 0.085, 18, lp ? 28 : 48).rotateY(Math.PI / 2));
  const rimGeo = keep(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 32).rotateZ(Math.PI / 2));
  const hubGeo = keep(new THREE.CylinderGeometry(0.065, 0.075, 0.16, 18).rotateZ(Math.PI / 2));
  const lugGeo = keep(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8).rotateZ(Math.PI / 2));
  const treadGeo = keep(new THREE.BoxGeometry(0.15, 0.03, 0.05));
  const rimMat = mat(COL.rim, 0.35, 0.7);
  const lugMat = mat("#3a3a3a", 0.4, 0.6);
  const makeWheel = () => {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(tyreGeo, rubber), new THREE.Mesh(rimGeo, rimMat), new THREE.Mesh(hubGeo, chrome));
    for (let i = 0; i < 5; i++) {
      const lug = new THREE.Mesh(lugGeo, lugMat);
      const a = (i / 5) * Math.PI * 2;
      lug.position.set(0, Math.sin(a) * 0.12, Math.cos(a) * 0.12);
      w.add(lug);
    }
    // Tread blocks, so the spin reads.
    for (let i = 0; i < 18; i++) {
      const t = new THREE.Mesh(treadGeo, rubber);
      const a = (i / 18) * Math.PI * 2;
      t.position.set(0, Math.sin(a) * 0.335, Math.cos(a) * 0.335);
      t.rotation.x = -a;
      w.add(t);
    }
    return w;
  };
  for (const [x, z] of [[0, 1.2], [-0.8, AZ], [0.8, AZ]] as const) {
    const w = makeWheel();
    w.position.set(x, 0.34, z);
    root.add(w);
    wheels.push(w);
  }
  // Front mudguard and fork.
  add(rig, new THREE.CylinderGeometry(0.41, 0.41, 0.2, 28, 1, true, 0.2, 2.5).rotateZ(Math.PI / 2), mat(COL.body, 0.4, 0.1, THREE.DoubleSide), 0, 0.34, 1.2);
  for (const s of [-1, 1]) tube(rig, V(s * 0.1, 0.34, 1.2), V(s * 0.09, 0.66, 1.14), 0.022, chrome);
  // Mudflaps behind the back wheels, with reflectors.
  for (const s of [-1, 1]) {
    add(rig, rbox(0.2, 0.26, 0.02, 0.01), rubber, s * 0.8, 0.27, -1.93);
    add(rig, new THREE.CircleGeometry(0.03, 16).rotateY(Math.PI), keep(new THREE.MeshBasicMaterial({ color: "#c0392b" })), s * 0.8, 0.3, -1.945);
  }
  // Exhaust poking out at the back.
  tube(rig, V(-0.55, 0.36, -1.9), V(-0.55, 0.33, -2.24), 0.035, chrome);

  // ---------- windscreen and hood ----------
  const glass = keep(
    new THREE.MeshStandardMaterial({ color: "#d6e8ee", roughness: 0.03, metalness: 0.9, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  const shield = add(rig, new THREE.PlaneGeometry(1.62, 0.72), glass, 0, 1.93, 1.13);
  shield.rotation.x = -0.08;
  noShadow.add(shield);
  // Sticker strip across the top of the glass, as every auto has.
  const sticker = canvasTexture(1024, 64, (g) => {
    g.fillStyle = "#1c3b2a";
    g.fillRect(0, 0, 1024, 64);
    g.fillStyle = "#f6d35b";
    g.font = "bold 40px ui-monospace, Menlo, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(opts.sign ?? "</> AUTODEV  ·  PATNA → PUNE", 512, 34);
  });
  const strip = add(rig, new THREE.PlaneGeometry(1.6, 0.1), keep(new THREE.MeshBasicMaterial({ map: sticker })), 0, 2.21, 1.142);
  strip.rotation.x = -0.08;
  add(rig, rbox(1.72, 0.05, 0.05, 0.02), blackMat, 0, 2.29, 1.16);
  for (const s of [-1, 1]) tube(rig, V(s * 0.83, 1.55, 1.12), V(s * 0.85, 2.36, 1.2), 0.028, blackMat);
  tube(rig, V(-0.1, 1.62, 1.15), V(0.42, 1.78, 1.14), 0.008, mat("#222", 0.5));

  // The yellow hood: flat roof, curving down at the back to the boot.
  const hood = new THREE.Shape();
  hood.moveTo(1.26, 2.36);
  hood.lineTo(-1.3, 2.46);
  hood.quadraticCurveTo(-2.16, 2.46, -2.16, 1.9);
  hood.lineTo(-2.16, 1.2);
  hood.lineTo(-2.1, 1.2);
  hood.lineTo(-2.1, 1.9);
  hood.quadraticCurveTo(-2.1, 2.4, -1.3, 2.4);
  hood.lineTo(1.26, 2.3);
  hood.closePath();
  add(rig, across(hood, 1.8, 0.03), hoodMat);
  // Stitched seams along the hood edges.
  const seam = mat(COL.hoodSeam, 0.7);
  for (const s of [-1, 1]) trim(rig, s * 0.925, [[1.27, 2.34], [0, 2.4], [-1.3, 2.45], [-1.9, 2.34], [-2.15, 1.95], [-2.17, 1.2]], 0.012, seam);
  // Rear quarters of the hood, down to the side walls.
  const quarter = new THREE.Shape();
  quarter.moveTo(-2.14, 1.2);
  quarter.lineTo(-2.14, 1.9);
  quarter.quadraticCurveTo(-2.14, 2.44, -1.45, 2.44);
  quarter.quadraticCurveTo(-1.7, 1.6, -2.0, 1.2);
  quarter.closePath();
  const quarterGeo = across(quarter, 0.03, 0.012);
  for (const s of [-1, 1]) add(rig, s < 0 ? quarterGeo.clone() : quarterGeo, hoodMat, s * 0.885, 0, 0);
  // Small rear window in the canvas.
  add(rig, rbox(0.9, 0.28, 0.01, 0.03), keep(new THREE.MeshStandardMaterial({ color: "#20282c", roughness: 0.1, metalness: 0.6 })), 0, 1.72, -2.175);
  // Side curtains rolled up under the roof edge, and the grab handle at the opening.
  for (const s of [-1, 1]) {
    tube(rig, V(s * 0.88, 2.35, -1.5), V(s * 0.88, 2.33, 1.1), 0.045, mat("#262628", 0.85), 14);
    tube(rig, V(s * 0.86, 1.22, -1.62), V(s * 0.86, 2.3, -1.5), 0.016, chrome);
  }

  // Mirrors on stalks from the shoulders.
  for (const s of [-1, 1]) {
    tube(rig, V(s * 0.82, 1.46, 1.12), V(s * 1.02, 1.78, 1.18), 0.012, blackMat);
    add(rig, new THREE.CylinderGeometry(0.075, 0.075, 0.025, 24).rotateX(Math.PI / 2), blackMat, s * 1.04, 1.8, 1.18);
    add(rig, new THREE.CircleGeometry(0.066, 24).rotateY(Math.PI), chrome, s * 1.04, 1.8, 1.166);
  }

  // Handlebar on its stem, rubber grips.
  tube(rig, V(0, 1.38, 0.96), V(0, 1.49, 0.85), 0.03, blackMat);
  tube(rig, V(-0.42, 1.5, 0.84), V(0.42, 1.5, 0.84), 0.02, chrome);
  for (const s of [-1, 1]) tube(rig, V(s * 0.3, 1.5, 0.84), V(s * 0.46, 1.5, 0.84), 0.032, rubber);

  // Fare meter on its arm, turned to the passenger.
  const meterTex = canvasTexture(128, 64, (g) => {
    g.fillStyle = "#0b0b0b";
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = "#ff3b30";
    g.font = "bold 40px ui-monospace, Menlo, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("25.0", 64, 34);
  });
  tube(rig, V(-0.6, 1.58, 1.02), V(-0.6, 1.72, 1.0), 0.015, blackMat);
  add(rig, rbox(0.22, 0.13, 0.09, 0.015), blackMat, -0.6, 1.79, 1.0);
  add(rig, new THREE.PlaneGeometry(0.17, 0.08).rotateY(Math.PI), keep(new THREE.MeshBasicMaterial({ map: meterTex })), -0.6, 1.79, 0.954);

  // Driver's seat with its backrest and the passengers' grab bar.
  const seatMat = mat(COL.seat, 0.5);
  add(rig, rbox(0.55, 0.46, 0.34, 0.03), mat(COL.black, 0.6), 0, 0.81, 0.25);
  add(rig, rbox(0.85, 0.12, 0.44, 0.05), seatMat, 0, 1.08, 0.25);
  const back = add(rig, rbox(0.82, 0.3, 0.07, 0.03), seatMat, 0, 1.36, 0.02);
  back.rotation.x = -0.12;
  tube(rig, V(-0.52, 1.56, 0.0), V(0.52, 1.56, 0.0), 0.02, chrome);
  for (const s of [-1, 1]) tube(rig, V(s * 0.52, 1.56, 0.0), V(s * 0.52, 1.12, 0.06), 0.02, chrome);

  // Passengers' bench, with piping along the cushion.
  add(rig, rbox(1.62, 0.14, 0.72, 0.06), seatMat, 0, 1.05, -1.38);
  const rest = add(rig, rbox(1.62, 0.62, 0.12, 0.05), seatMat, 0, 1.5, -1.72);
  rest.rotation.x = -0.1;
  add(rig, rbox(1.64, 0.02, 0.02, 0.008), mat("#3a3a3c", 0.4), 0, 1.11, -1.02);

  // Back: tail lamps and the spare wheel on the hood's rear wall.
  for (const s of [-1, 1]) add(rig, rbox(0.12, 0.16, 0.04, 0.015), keep(new THREE.MeshBasicMaterial({ color: "#b3261e" })), s * 0.68, 0.98, -2.16);
  const spare = makeWheel();
  spare.rotation.y = Math.PI / 2;
  spare.position.set(0, 1.38, -2.27);
  rig.add(spare);

  // ---------- people ----------
  type Look = { skin: string; hair: string; top: string; sleeve?: string; bottom: string; shoe: string };
  const torsoGeo = keep(
    new THREE.LatheGeometry(
      [
        [0.0, 0.0],
        [0.15, 0.0],
        [0.165, 0.08],
        [0.155, 0.22],
        [0.172, 0.38],
        [0.19, 0.5],
        [0.172, 0.58],
        [0.11, 0.64],
        [0.05, 0.665],
        [0.0, 0.67],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      lp ? 16 : 28,
    ),
  );
  function person(x: number, y: number, z: number, look: Look, floor: number, hands: [THREE.Vector3, THREE.Vector3]): Person {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    rig.add(p);
    const skin = mat(look.skin, 0.55), top = mat(look.top, 0.85), bottom = mat(look.bottom, 0.85), shoe = mat(look.shoe, 0.45);
    const sleeve = look.sleeve ? mat(look.sleeve, 0.85) : skin;
    // Hips and legs, seated.
    add(p, rbox(0.4, 0.16, 0.32, 0.07), bottom, 0, 0.08, -0.03);
    for (const s of [-1, 1]) {
      limb(p, V(s * 0.1, 0.09, 0), V(s * 0.11, 0.1, 0.46), 0.085, 0.068, bottom);
      limb(p, V(s * 0.11, 0.09, 0.5), V(s * 0.12, floor + 0.12, 0.58), 0.064, 0.045, bottom);
      add(p, rbox(0.1, 0.075, 0.24, 0.035), shoe, s * 0.12, floor + 0.04, 0.64);
    }
    // Torso (lathe: waist, chest, shoulders), collar and neck.
    add(p, torsoGeo, top, 0, 0.12, -0.05).scale.set(1.18, 1, 0.74);
    add(p, new THREE.TorusGeometry(0.06, 0.016, 8, 20).rotateX(Math.PI / 2), top, 0, 0.785, -0.04);
    add(p, new THREE.CylinderGeometry(0.048, 0.054, 0.14, 14), skin, 0, 0.84, -0.03);
    // Head: skull and jaw, ears, eyes, brows, nose, mouth, hair.
    const head = new THREE.Group();
    head.position.set(0, 0.99, -0.01);
    p.add(head);
    add(head, new THREE.SphereGeometry(0.122, 32, 24), skin).scale.set(0.9, 1.06, 1);
    add(head, new THREE.SphereGeometry(0.094, 28, 20), skin, 0, -0.055, 0.022).scale.set(0.92, 0.9, 1);
    for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.028, 12, 10), skin, s * 0.11, -0.01, -0.01).scale.set(0.5, 1, 0.8);
    const eyes: THREE.Object3D[] = [];
    const white = mat("#f2eee8", 0.3), iris = mat("#2a1a12", 0.2);
    for (const s of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(s * 0.04, 0.012, 0.1);
      add(e, new THREE.SphereGeometry(0.017, 14, 10), white).scale.set(1.2, 0.8, 0.6);
      add(e, new THREE.SphereGeometry(0.009, 10, 8), iris, 0, 0, 0.008);
      head.add(e);
      eyes.push(e);
      add(head, rbox(0.048, 0.011, 0.014, 0.005), mat(look.hair, 0.8), s * 0.041, 0.042, 0.106).rotation.z = s * -0.1;
    }
    add(head, rbox(0.028, 0.05, 0.04, 0.012), skin, 0, -0.018, 0.112).rotation.x = -0.25;
    add(head, rbox(0.046, 0.012, 0.012, 0.005), mat("#7d3a33", 0.6), 0, -0.07, 0.104);
    const hairMat = mat(look.hair, 0.7);
    add(head, new THREE.SphereGeometry(0.13, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.46), hairMat, 0, 0.014, -0.012).scale.set(0.95, 1.1, 1.06);
    const nape = add(head, new THREE.SphereGeometry(0.127, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 0, -0.02);
    nape.rotation.x = -1.2;
    nape.scale.set(0.94, 1.05, 1);
    add(head, rbox(0.19, 0.035, 0.07, 0.016), hairMat, 0.01, 0.085, 0.085).rotation.x = -0.55;
    // Arms to the hands.
    for (const [i, s] of [-1, 1].entries()) {
      const sh = V(s * 0.19, 0.69, -0.05);
      const hand = hands[i];
      const elbow = sh.clone().lerp(hand, 0.5).add(V(s * 0.06, -0.13, -0.06));
      limb(p, sh, elbow, 0.056, 0.046, top);
      limb(p, elbow, hand, 0.044, 0.036, sleeve);
      add(p, rbox(0.06, 0.035, 0.1, 0.016), skin, hand.x, hand.y, hand.z + 0.02);
    }
    return { root: p, head, eyes };
  }

  // The developer: hoodie, glasses, headphones; hands on the grips.
  const driver = person(
    0,
    1.14,
    0.25,
    { skin: "#b98261", hair: "#1c1410", top: "#3d4aa8", sleeve: "#3d4aa8", bottom: "#2f3a52", shoe: "#e9e6e0" },
    0.56 - 1.14,
    [V(-0.38, 0.36, 0.57), V(0.38, 0.36, 0.57)],
  );
  {
    const h = driver.head;
    const frame = mat("#141414", 0.3, 0.3);
    for (const s of [-1, 1]) add(h, new THREE.TorusGeometry(0.028, 0.005, 8, 24), frame, s * 0.04, 0.012, 0.118);
    add(h, new THREE.CylinderGeometry(0.004, 0.004, 0.026, 6).rotateZ(Math.PI / 2), frame, 0, 0.016, 0.12);
    const phones = mat("#d8643c", 0.45);
    add(h, new THREE.TorusGeometry(0.142, 0.013, 10, 36, Math.PI), phones, 0, 0.012, -0.01);
    for (const s of [-1, 1]) add(h, new THREE.CylinderGeometry(0.048, 0.048, 0.04, 20).rotateZ(Math.PI / 2), phones, s * 0.128, -0.005, -0.01);
    // Hood of the hoodie bunched behind the neck, and its strings.
    add(driver.root, new THREE.TorusGeometry(0.1, 0.038, 10, 20), mat("#3d4aa8", 0.85), 0, 0.79, -0.11).rotation.x = Math.PI / 2 - 0.4;
    for (const s of [-1, 1]) tube(driver.root, V(s * 0.04, 0.77, 0.07), V(s * 0.045, 0.6, 0.085), 0.006, mat("#eeeeee", 0.6));
  }

  // The passenger: kurta, sling bag on the lap, looking out at the city.
  const rider = person(
    0.42,
    1.12,
    -1.45,
    { skin: "#a8724f", hair: "#120d0a", top: "#efe9dc", sleeve: "#efe9dc", bottom: "#4a5468", shoe: "#5a3d26" },
    0.56 - 1.12,
    [V(-0.12, 0.24, 0.36), V(0.13, 0.22, 0.34)],
  );
  {
    const bag = mat("#7a4e2c", 0.7);
    add(rider.root, rbox(0.26, 0.2, 0.07, 0.03), bag, -0.08, 0.22, 0.34);
    tube(rider.root, V(-0.18, 0.3, 0.32), V(0.15, 0.75, 0.0), 0.012, bag);
    // Kurta buttons placket.
    add(rider.root, rbox(0.03, 0.2, 0.01, 0.005), mat("#d9d0bd", 0.7), 0, 0.66, 0.085);
  }

  // Soft ground shadow (for scenes without real shadows).
  const shadow = add(
    root,
    new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
    keep(new THREE.MeshBasicMaterial({ color: "#2a1d12", transparent: true, opacity: 0.28, depthWrite: false })),
    0,
    0.012,
    -0.3,
  );
  shadow.scale.set(1.2, 1, 2.25);
  noShadow.add(shadow);
  noShadow.add(glow);

  return {
    root,
    rig,
    wheels,
    lens,
    glow,
    glowMat,
    blinkers,
    charm,
    driver,
    riders: [rider],
    shadow,
    castShadows: () =>
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || noShadow.has(o)) return;
        const m = o.material as THREE.Material;
        if (m.transparent || m instanceof THREE.MeshBasicMaterial) return;
        o.castShadow = true;
        o.receiveShadow = true;
      }),
    dispose: () => trash.forEach((x) => x.dispose()),
  };
}
