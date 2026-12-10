import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * The hero's 3D auto-rickshaw, seen from the front: yellow nose, one round
 * headlight, "BR 01 DEV" plate, nimbu-mirchi charm, and the developer at the
 * handlebar behind the windscreen. Same toon-and-ink look as the opening
 * screen, built from primitives (no model files).
 *
 * The auto faces +z, towards the camera. It turns to follow the pointer,
 * idles with an engine shake, flashes its headlight on a honk, and — driven
 * by `state.scroll` — straightens up and drives at the viewer as the hero
 * scrolls away into the map.
 */

export type HeroAutoState = {
  /** 0 → 1 through the hero's sticky stage. */
  scroll: number;
  /** Render only while the hero is on screen. */
  active: boolean;
  reduced: boolean;
  /** performance.now() of the last honk. */
  honkAt: number;
};

const C = {
  ink: "#221e1b",
  yellow: "#f2c14a",
  green: "#3e7d4f",
  black: "#2a2623",
  chrome: "#d9d4cc",
  skin: "#d9a174",
  hair: "#2b1d15",
  hoodie: "#4f5bd5",
  accent: "#d8643c",
  seat: "#8c2f2a",
  lemon: "#d9d64a",
  chilli: "#3f8f3a",
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function mountHeroAuto(host: HTMLElement, state: HeroAutoState) {
  const lowPower = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: !lowPower, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => {
    trash.push(x);
    return x;
  };

  // Toon ramp and inverted-hull ink outline, as on the opening screen.
  const ramp = keep(new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1));
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  const toons = new Map<string, THREE.MeshToonMaterial>();
  const toon = (color: string) => {
    let m = toons.get(color);
    if (!m) toons.set(color, (m = keep(new THREE.MeshToonMaterial({ color, gradientMap: ramp }))));
    return m;
  };
  const outline = keep(
    new THREE.ShaderMaterial({
      uniforms: { t: { value: 0.022 }, c: { value: new THREE.Color(C.ink) } },
      vertexShader: "uniform float t; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * t, 1.0); }",
      fragmentShader: "uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }",
      side: THREE.BackSide,
    }),
  );

  function part(geo: THREE.BufferGeometry, mat: string | THREE.Material, x = 0, y = 0, z = 0, line = true) {
    keep(geo);
    if (typeof mat !== "string") keep(mat);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, typeof mat === "string" ? toon(mat) : mat));
    if (line) g.add(new THREE.Mesh(geo, outline));
    g.position.set(x, y, z);
    return g;
  }
  const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);
  /** Cylinder lying along x (an axle). */
  const xAxis = <T extends THREE.BufferGeometry>(g: T) => g.rotateZ(Math.PI / 2);
  /** Cylinder lying along z (pointing at the camera). */
  const zAxis = <T extends THREE.BufferGeometry>(g: T) => g.rotateX(Math.PI / 2);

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

  /** Line from a to b as a capsule/cylinder. */
  const up = new THREE.Vector3(0, 1, 0);
  function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: string, line = true) {
    const d = b.clone().sub(a);
    const g = part(new THREE.CylinderGeometry(r, r, d.length(), 8), color, 0, 0, 0, line);
    g.position.copy(a).add(b).multiplyScalar(0.5);
    g.quaternion.setFromUnitVectors(up, d.normalize());
    return g;
  }

  // ---------- the auto ----------
  const auto = new THREE.Group();
  const rig = new THREE.Group(); // shakes on its springs
  auto.add(rig);
  scene.add(auto);

  // Passenger body behind, green skirt band.
  rig.add(part(rbox(1.72, 0.85, 1.9, 0.26), C.yellow, 0, 0.88, -0.6));
  rig.add(part(rbox(1.75, 0.1, 1.93, 0.04), C.green, 0, 0.64, -0.6, false));
  // Footboard between nose and body.
  rig.add(part(rbox(1.25, 0.1, 0.9, 0.04), C.black, 0, 0.52, 0.45));
  // The nose (front cowl), with its green band.
  rig.add(part(rbox(0.92, 1.2, 0.56, 0.27), C.yellow, 0, 1.0, 0.98));
  rig.add(part(rbox(0.95, 0.09, 0.59, 0.03), C.green, 0, 0.72, 0.98, false));
  rig.add(part(rbox(0.95, 0.06, 0.59, 0.03), C.green, 0, 1.53, 0.98, false));

  // Headlight: chrome ring, glowing lens, and a soft glow sprite for flashes.
  const NOSE_Z = 0.98 + 0.28;
  rig.add(part(zAxis(new THREE.CylinderGeometry(0.19, 0.2, 0.12, 24)), C.chrome, 0, 1.27, NOSE_Z + 0.03));
  const lensMat = new THREE.MeshBasicMaterial({ color: "#fff1c2" });
  rig.add(part(new THREE.CircleGeometry(0.145, 28), lensMat, 0, 1.27, NOSE_Z + 0.095, false));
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
  glow.position.set(0, 1.27, NOSE_Z + 0.2);
  glow.scale.setScalar(0.9);
  rig.add(glow);
  // Indicators.
  const blinkers: THREE.MeshBasicMaterial[] = [];
  for (const x of [-0.36, 0.36]) {
    const m = new THREE.MeshBasicMaterial({ color: "#e08a2c" });
    blinkers.push(m);
    rig.add(part(new THREE.SphereGeometry(0.055, 12, 10), m, x, 1.06, NOSE_Z - 0.02));
  }

  // Number plate.
  const plate = canvasTexture(320, 104, (g) => {
    g.fillStyle = "#f6efe2";
    g.fillRect(0, 0, 320, 104);
    g.strokeStyle = C.ink;
    g.lineWidth = 8;
    g.strokeRect(4, 4, 312, 96);
    g.fillStyle = C.ink;
    g.font = "bold 50px ui-monospace, Menlo, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("BR01 DEV", 160, 56);
  });
  rig.add(part(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ map: plate }), 0, 0.86, NOSE_Z + 0.005, false));

  // Nimbu-mirchi charm swinging under the plate.
  const charm = new THREE.Group();
  charm.position.set(0, 0.77, NOSE_Z + 0.04);
  charm.add(part(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4), C.ink, 0, -0.15, 0, false));
  charm.add(part(new THREE.SphereGeometry(0.055, 12, 10), C.lemon, 0, -0.12, 0));
  for (let i = 0; i < 3; i++) {
    const c = part(new THREE.CapsuleGeometry(0.018, 0.1, 4, 6), C.chilli, (i - 1) * 0.03, -0.26 - (i % 2) * 0.02, 0, false);
    c.rotation.z = (i - 1) * 0.25;
    charm.add(c);
  }
  rig.add(charm);

  // Front wheel under its mudguard; two rear wheels.
  const wheels: THREE.Group[] = [];
  const wheel = (x: number, z: number) => {
    const w = new THREE.Group();
    w.add(part(new THREE.TorusGeometry(0.26, 0.1, 10, 24).rotateY(Math.PI / 2), C.black));
    w.add(part(xAxis(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 14)), C.chrome));
    w.add(part(new THREE.BoxGeometry(0.13, 0.26, 0.05), "#8a8279", 0, 0, 0, false));
    w.position.set(x, 0.36, z);
    auto.add(w);
    wheels.push(w);
  };
  wheel(0, 1.0);
  wheel(-0.86, -0.95);
  wheel(0.86, -0.95);
  rig.add(part(new THREE.TorusGeometry(0.38, 0.055, 8, 20, Math.PI).rotateY(Math.PI / 2), C.black, 0, 0.38, 1.0));
  // Fork from the mudguard up into the nose.
  for (const x of [-0.14, 0.14]) rig.add(rod(new THREE.Vector3(x, 0.38, 1.0), new THREE.Vector3(x * 0.8, 0.6, 0.98), 0.025, C.chrome, false));

  // Canopy: roof, back wall, side curtains, front pillars, windscreen.
  rig.add(part(rbox(1.9, 0.13, 2.6, 0.06), C.black, 0, 2.48, -0.35));
  rig.add(part(rbox(1.78, 1.45, 0.12, 0.05), C.black, 0, 1.78, -1.55));
  for (const x of [-0.9, 0.9]) {
    rig.add(part(rbox(0.07, 1.05, 1.5, 0.03), C.black, x, 1.95, -0.75));
    rig.add(rod(new THREE.Vector3(x * 0.92, 1.3, 0.74), new THREE.Vector3(x * 0.96, 2.43, 0.82), 0.04, C.black));
  }
  const glass = new THREE.MeshBasicMaterial({ color: "#bcd7e6", transparent: true, opacity: 0.22, depthWrite: false });
  const shield = part(new THREE.PlaneGeometry(1.6, 0.9), glass, 0, 1.9, 0.8, false);
  shield.rotation.x = -0.1;
  rig.add(shield);
  rig.add(part(rbox(1.66, 0.06, 0.06, 0.02), C.black, 0, 2.36, 0.78));
  rig.add(part(rbox(1.66, 0.06, 0.06, 0.02), C.black, 0, 1.45, 0.84));
  // A wiper resting on the glass.
  const wiper = rod(new THREE.Vector3(-0.1, 1.5, 0.85), new THREE.Vector3(0.45, 1.68, 0.84), 0.012, C.ink, false);
  rig.add(wiper);

  // Roof sign: the brand.
  const sign = canvasTexture(512, 128, (g) => {
    g.fillStyle = C.ink;
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = C.yellow;
    g.font = "bold 62px ui-monospace, Menlo, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("</> AUTODEV", 256, 68);
  });
  rig.add(part(rbox(1.0, 0.26, 0.08, 0.04), C.black, 0, 2.7, 0.62));
  rig.add(part(new THREE.PlaneGeometry(0.92, 0.2), new THREE.MeshBasicMaterial({ map: sign }), 0, 2.7, 0.665, false));
  for (const x of [-0.35, 0.35]) rig.add(rod(new THREE.Vector3(x, 2.54, 0.6), new THREE.Vector3(x, 2.58, 0.62), 0.02, C.black, false));

  // Side mirrors on stalks.
  for (const s of [-1, 1]) {
    rig.add(rod(new THREE.Vector3(s * 0.55, 1.52, 0.66), new THREE.Vector3(s * 0.98, 1.92, 0.74), 0.018, C.black, false));
    rig.add(part(zAxis(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 18)), C.black, s * 1.0, 1.96, 0.74));
    rig.add(part(new THREE.CircleGeometry(0.08, 18), C.chrome, s * 1.0, 1.96, 0.76, false));
  }

  // Handlebar with grips, on its stem.
  rig.add(part(xAxis(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 10)), C.black, 0, 1.55, 0.62));
  for (const x of [-0.46, 0.46]) rig.add(part(xAxis(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10)), C.ink, x, 1.55, 0.62, false));
  rig.add(part(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), C.black, 0, 1.4, 0.7));

  // ---------- the driver: the developer ----------
  const driver = new THREE.Group();
  driver.position.set(0, 0, 0.05);
  rig.add(driver);
  driver.add(part(rbox(1.1, 0.14, 0.55, 0.06), C.seat, 0, 1.2, 0));
  driver.add(part(new THREE.CapsuleGeometry(0.29, 0.38, 6, 14), C.hoodie, 0, 1.58, 0));
  for (const x of [-0.08, 0.08]) driver.add(part(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), "#f6efe2", x, 1.68, 0.27, false));
  const badge = new THREE.Mesh(
    keep(new THREE.CircleGeometry(0.09, 24)),
    keep(
      new THREE.MeshBasicMaterial({
        map: canvasTexture(128, 128, (g) => {
          g.fillStyle = C.yellow;
          g.beginPath();
          g.arc(64, 64, 62, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = C.ink;
          g.font = "bold 54px ui-monospace, Menlo, monospace";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("</>", 64, 68);
        }),
      }),
    ),
  );
  badge.position.set(0.15, 1.52, 0.285);
  driver.add(badge);

  const head = new THREE.Group();
  head.position.set(0, 2.06, 0.03);
  driver.add(head);
  head.add(part(new THREE.SphereGeometry(0.28, 24, 18), C.skin));
  const hair = part(new THREE.SphereGeometry(0.295, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), C.hair);
  hair.position.set(0, 0.03, -0.03);
  hair.rotation.x = -0.32;
  head.add(hair);
  for (const x of [-0.28, 0.28]) head.add(part(new THREE.SphereGeometry(0.045, 10, 8), C.skin, x, -0.02, 0, false));
  const eyes: THREE.Group[] = [];
  for (const x of [-0.1, 0.1]) {
    const e = part(new THREE.SphereGeometry(0.03, 10, 8), C.ink, x, 0.04, 0.255, false);
    head.add(e);
    eyes.push(e);
    head.add(part(new THREE.TorusGeometry(0.07, 0.014, 8, 20), C.ink, x, 0.04, 0.27, false));
  }
  head.add(part(xAxis(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 6)), C.ink, 0, 0.05, 0.275, false));
  const smile = part(new THREE.TorusGeometry(0.07, 0.013, 6, 14, Math.PI), C.ink, 0, -0.08, 0.245, false);
  smile.rotation.z = Math.PI;
  head.add(smile);
  // Headphones: band over the top, cups on the ears.
  head.add(part(new THREE.TorusGeometry(0.315, 0.032, 8, 28, Math.PI), C.accent, 0, 0.02, -0.02));
  for (const x of [-0.3, 0.3]) head.add(part(xAxis(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 16)), C.accent, x, -0.02, -0.02));

  // Arms from the shoulders to the grips.
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * 0.27, 1.78, 0.02);
    const b = new THREE.Vector3(s * 0.44, 1.56, 0.55);
    const d = b.clone().sub(a);
    const arm = part(new THREE.CapsuleGeometry(0.075, d.length() - 0.06, 4, 10), C.hoodie);
    arm.position.copy(a).add(b).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(up, d.normalize());
    driver.add(arm);
    driver.add(part(new THREE.SphereGeometry(0.08, 12, 10), C.skin, s * 0.46, 1.58, 0.57));
  }

  // Soft shadow on the ground.
  const blob = new THREE.Mesh(
    keep(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)),
    keep(new THREE.MeshBasicMaterial({ color: "#3a2a1a", transparent: true, opacity: 0.18, depthWrite: false })),
  );
  blob.scale.set(1.35, 1, 1.9);
  blob.position.set(0, 0.01, -0.05);
  auto.add(blob);

  // ---------- light and camera ----------
  scene.add(new THREE.HemisphereLight("#fff6e8", "#c9b79a", 1.7));
  const sun = new THREE.DirectionalLight("#ffffff", 2.1);
  sun.position.set(4, 7, 6);
  scene.add(sun);

  const look = new THREE.Vector3(0, 1.32, 0);
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (!lowPower) window.addEventListener("pointermove", onMove, { passive: true });

  let aspect = 1;
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // ---------- animation ----------
  let last = performance.now();
  const t0 = last;
  let raf = 0;
  let yaw = -0.42;
  let blinkAt = 1.2;
  let prevZ = 0;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.active) return;
    const t = (now - t0) / 1000;
    const still = state.reduced;
    const s = state.scroll;

    // Turn towards the viewer as you scroll; until then, follow the pointer.
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    const straighten = smooth(0.05, 0.3, s);
    const idle = still ? 0 : Math.sin(t * 0.55) * 0.06;
    const wantYaw = (-0.42 + pointer.x * 0.38 + idle) * (1 - straighten);
    yaw += (wantYaw - yaw) * Math.min(1, dt * 5);
    auto.rotation.y = yaw;
    auto.rotation.x = pointer.y * 0.04 * (1 - straighten);

    // Then it pulls off, straight at you.
    const go = smooth(0.25, 0.58, s);
    auto.position.z = go * go * 7.4;
    const vz = (auto.position.z - prevZ) / Math.max(dt, 1e-3);
    prevZ = auto.position.z;
    for (const w of wheels) w.rotation.x += ((vz + (go > 0 ? 2 : 0)) / 0.36) * dt;

    // Engine shake (autos never sit still), a little hop on a honk.
    const since = (now - state.honkAt) / 1000;
    const hop = since < 0.5 ? Math.sin((since / 0.5) * Math.PI) * 0.07 : 0;
    rig.position.y = (still ? 0 : Math.sin(t * 31) * 0.006 + Math.max(0, Math.sin(t * 1.7)) ** 14 * 0.03) + hop;
    rig.rotation.z = still ? 0 : Math.sin(t * 23) * 0.004;
    charm.rotation.z = still ? 0 : Math.sin(t * 3.1) * 0.18 + Math.sin(t * 31) * 0.03 + (hop ? Math.sin(since * 30) * 0.25 : 0);
    charm.rotation.x = -go * 0.6;

    // Headlight: on once the ride starts, flashing on a honk.
    const flash = since < 0.9 ? (Math.sin(since * 22) > 0 ? 1 : 0.55) * (1 - since / 0.9) : 0;
    const beam = 0.35 + go * 0.5 + flash * 0.65;
    glowMat.opacity = Math.min(1, beam);
    glow.scale.setScalar(0.85 + beam * 1.3);
    lensMat.color.setRGB(1, 0.93 + flash * 0.07, 0.72 + flash * 0.25);
    const blink = since < 1.2 && Math.floor(since * 6) % 2 === 0;
    for (const m of blinkers) m.color.set(blink ? "#ffb347" : "#e08a2c");

    // The driver looks where you point, and blinks.
    head.rotation.y = pointer.x * 0.45 * (1 - straighten * 0.7);
    head.rotation.x = pointer.y * 0.12;
    head.rotation.z = hop ? 0.12 : 0;
    if (t > blinkAt + 0.12) blinkAt = t + 2 + Math.random() * 2.5;
    const shut = t > blinkAt;
    for (const e of eyes) e.scale.y = shut ? 0.15 : 1;

    // Camera: slightly above, further back on tall screens.
    const back = aspect < 0.8 ? 1.45 : aspect < 1.1 ? 1.2 : 1;
    camera.position.set(0.25 + pointer.x * 0.3, 1.95 - pointer.y * 0.15, 8.6 * back);
    camera.lookAt(look);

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
