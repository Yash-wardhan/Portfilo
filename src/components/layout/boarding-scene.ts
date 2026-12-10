import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * The opening screen's 3D scene: a cartoon developer driving an auto-rickshaw
 * down a road while the page loads. Toon shading with inked outlines, built
 * from primitives (no model files). The auto faces +x; it drives in the left
 * lane (-z), the camera watches from the kerb side.
 */

export type BoardingState = { progress: number; phase: "loading" | "go" | "gone"; reduced: boolean };

const C = {
  ink: "#221e1b",
  yellow: "#f2c14a",
  green: "#3e7d4f",
  black: "#2a2623",
  skin: "#d9a174",
  hair: "#2b1d15",
  hoodie: "#4f5bd5",
  accent: "#d8643c",
  seat: "#8c2f2a",
  road: "#4a433d",
  ground: "#efe2cb",
  leaf: "#6aa864",
  trunk: "#7a5230",
  pole: "#6f6a64",
};

export function mountBoardingScene(host: HTMLElement, state: BoardingState) {
  const lowPower = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: !lowPower, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#f3e6d2", 16, 34);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => {
    trash.push(x);
    return x;
  };

  // Three-step toon ramp, and an inverted-hull outline pushed out along normals.
  const ramp = keep(new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1));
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
      uniforms: { t: { value: 0.028 }, c: { value: new THREE.Color(C.ink) } },
      vertexShader: "uniform float t; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * t, 1.0); }",
      fragmentShader: "uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }",
      side: THREE.BackSide,
    }),
  );

  /** A toon mesh with its ink outline. */
  function part(geo: THREE.BufferGeometry, mat: string | THREE.Material, x = 0, y = 0, z = 0, line = true) {
    keep(geo);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, typeof mat === "string" ? toon(mat) : mat));
    if (line) g.add(new THREE.Mesh(geo, outline));
    g.position.set(x, y, z);
    return g;
  }
  const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);
  const zAxis = <T extends THREE.BufferGeometry>(g: T) => g.rotateX(Math.PI / 2);

  function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d")!);
    const t = keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // ---------- the auto ----------
  const auto = new THREE.Group();
  const rig = new THREE.Group(); // bobs on its springs
  auto.add(rig);
  auto.position.z = -0.9;
  scene.add(auto);

  rig.add(part(rbox(2.5, 0.75, 1.45, 0.22), C.yellow, -0.1, 0.8, 0));
  rig.add(part(rbox(0.75, 1.0, 1.05, 0.28), C.yellow, 1.2, 0.98, 0));
  rig.add(part(rbox(2.53, 0.1, 1.48, 0.04), C.green, -0.1, 0.62, 0, false));
  rig.add(part(rbox(0.78, 0.1, 1.08, 0.04), C.green, 1.2, 0.72, 0, false));
  const lamp = part(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff4c8" }), 1.58, 1.18, 0);
  keep((lamp.children[0] as THREE.Mesh).material as THREE.Material);
  rig.add(lamp);
  // Canopy: roof, back, two front pillars, windshield.
  rig.add(part(rbox(2.55, 0.14, 1.6, 0.06), C.black, -0.15, 2.48, 0));
  rig.add(part(rbox(0.4, 1.35, 1.45, 0.15), C.black, -1.15, 1.82, 0));
  // Only the far front pillar: the near one would cut across the driver's face.
  rig.add(part(new THREE.CylinderGeometry(0.045, 0.045, 1.3, 8), C.black, 0.95, 1.83, -0.68));
  const glass = keep(new THREE.MeshBasicMaterial({ color: "#bcd7e6", transparent: true, opacity: 0.35, depthWrite: false }));
  const shield = part(new THREE.PlaneGeometry(1.25, 0.95).rotateY(Math.PI / 2), glass, 1.0, 1.95, 0, false);
  shield.rotation.z = -0.12;
  rig.add(shield);
  // Seat, and the laptop on it showing code.
  rig.add(part(rbox(0.26, 0.42, 1.3, 0.1), C.seat, -0.86, 1.4, 0));
  rig.add(part(rbox(0.75, 0.16, 1.3, 0.07), C.seat, -0.55, 1.22, 0));
  const code = canvasTexture(256, 160, (g) => {
    g.fillStyle = "#16181d";
    g.fillRect(0, 0, 256, 160);
    const cols = ["#f2c14a", "#7fd1a8", "#8fb3ff", "#d8643c", "#e6e1d8"];
    for (let i = 0; i < 9; i++) {
      let x = 14 + (i % 3) * 14;
      for (let k = 0; k < 3; k++) {
        const w = 20 + ((i * 37 + k * 53) % 60);
        g.fillStyle = cols[(i + k) % cols.length];
        g.fillRect(x, 14 + i * 15, w, 7);
        x += w + 8;
      }
    }
  });
  // Laptop on the back seat, lid up, screen turned towards you.
  const laptop = new THREE.Group();
  laptop.add(part(new THREE.BoxGeometry(0.6, 0.035, 0.42), "#c9c4bc"));
  const lid = new THREE.Group();
  lid.position.set(0, 0.02, -0.2);
  lid.rotation.x = -0.28;
  lid.add(part(new THREE.BoxGeometry(0.6, 0.42, 0.03), "#c9c4bc", 0, 0.21, 0));
  const screen = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.54, 0.36)), keep(new THREE.MeshBasicMaterial({ map: code })));
  screen.position.set(0, 0.21, 0.017);
  lid.add(screen);
  laptop.add(lid);
  laptop.position.set(-0.5, 1.32, 0.3);
  laptop.rotation.y = 0.35;
  rig.add(laptop);

  // Wheels: one in front, two behind. Tyre ring plus hub, spinning about z.
  const wheels: THREE.Group[] = [];
  for (const [x, z] of [
    [1.25, 0],
    [-0.85, -0.78],
    [-0.85, 0.78],
  ]) {
    const w = new THREE.Group();
    w.add(part(new THREE.TorusGeometry(0.24, 0.11, 10, 24), C.black));
    w.add(part(zAxis(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12)), "#cfc8bd"));
    w.add(part(new THREE.BoxGeometry(0.26, 0.05, 0.14), "#8a8279", 0, 0, 0, false));
    w.position.set(x, 0.35, z);
    auto.add(w);
    wheels.push(w);
  }
  // Handlebar on its stem.
  rig.add(part(zAxis(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8)), C.black, 0.82, 1.55, 0));
  rig.add(part(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), C.black, 0.92, 1.4, 0));

  // ---------- the driver: a developer ----------
  const driver = new THREE.Group();
  driver.position.set(0.18, 0, 0);
  rig.add(driver);
  driver.add(part(new THREE.CapsuleGeometry(0.29, 0.4, 6, 14), C.hoodie, 0, 1.42, 0));
  // Hoodie strings and a </> badge.
  for (const z of [-0.08, 0.08]) driver.add(part(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), "#f6efe2", 0.27, 1.55, z, false));
  const badge = new THREE.Mesh(
    keep(new THREE.CircleGeometry(0.1, 24)),
    keep(
      new THREE.MeshBasicMaterial({
        map: canvasTexture(128, 128, (g) => {
          g.fillStyle = "#f2c14a";
          g.beginPath();
          g.arc(64, 64, 62, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "#221e1b";
          g.font = "bold 54px ui-monospace, Menlo, monospace";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("</>", 64, 68);
        }),
      }),
    ),
  );
  badge.position.set(0.17, 1.42, 0.25);
  badge.rotation.y = 0.55;
  driver.add(badge);

  const head = new THREE.Group();
  head.position.set(0.04, 2.02, 0);
  driver.add(head);
  head.add(part(new THREE.SphereGeometry(0.3, 24, 18), C.skin));
  const hair = part(new THREE.SphereGeometry(0.31, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), C.hair);
  hair.position.set(-0.05, 0.04, 0);
  hair.rotation.z = 0.35;
  head.add(hair);
  head.add(part(new THREE.SphereGeometry(0.045, 10, 8), C.skin, 0.3, -0.02, 0, false));
  const eyes: THREE.Group[] = [];
  for (const z of [-0.11, 0.11]) {
    const e = part(new THREE.SphereGeometry(0.032, 10, 8), C.ink, 0.27, 0.05, z, false);
    head.add(e);
    eyes.push(e);
    head.add(part(new THREE.TorusGeometry(0.075, 0.016, 8, 20).rotateY(Math.PI / 2), C.ink, 0.29, 0.05, z, false));
  }
  head.add(part(zAxis(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6)), C.ink, 0.3, 0.06, 0, false));
  const smile = part(new THREE.TorusGeometry(0.075, 0.014, 6, 14, Math.PI).rotateY(Math.PI / 2), C.ink, 0.28, -0.1, 0, false);
  smile.rotation.x = Math.PI;
  head.add(smile);
  // Headphones: band over the head, cups on the ears.
  head.add(part(new THREE.TorusGeometry(0.335, 0.035, 8, 28, Math.PI).rotateY(Math.PI / 2), C.accent, -0.02, 0.02, 0));
  for (const z of [-0.32, 0.32]) head.add(part(zAxis(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16)), C.accent, -0.02, -0.02, z));

  // Arms from shoulders to the handlebar, hands on the grips.
  const up = new THREE.Vector3(0, 1, 0);
  for (const z of [-0.27, 0.27]) {
    const a = new THREE.Vector3(0.1, 1.68, z);
    const b = new THREE.Vector3(0.62, 1.55, z * 1.25);
    const d = b.clone().sub(a);
    const arm = part(new THREE.CapsuleGeometry(0.08, d.length() - 0.08, 4, 10), C.hoodie);
    arm.position.copy(a).add(b).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(up, d.normalize());
    driver.add(arm);
    driver.add(part(new THREE.SphereGeometry(0.085, 12, 10), C.skin, 0.66, 1.55, z * 1.25));
  }

  // Shadow under the auto.
  const blob = new THREE.Mesh(
    keep(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2)),
    keep(new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.2, depthWrite: false })),
  );
  blob.scale.set(1.9, 1, 1.0);
  blob.position.set(0.15, 0.012, 0);
  auto.add(blob);

  // ---------- the road, and things rushing past ----------
  scene.add(part(new THREE.PlaneGeometry(120, 60).rotateX(-Math.PI / 2), C.ground, 0, 0, 0, false));
  scene.add(part(new THREE.PlaneGeometry(120, 4.6).rotateX(-Math.PI / 2), C.road, 0, 0.005, 0, false));
  for (const z of [-2.2, 2.2]) scene.add(part(new THREE.PlaneGeometry(120, 0.12).rotateX(-Math.PI / 2), "#f6efe2", 0, 0.01, z, false));
  const dashes = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, 0.14).rotateX(-Math.PI / 2)), toon("#f6efe2"), 30);
  scene.add(dashes);
  const props: THREE.Group[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    if (i % 3 === 2) {
      g.add(part(new THREE.CylinderGeometry(0.05, 0.07, 2.8, 8), C.pole, 0, 1.4, 0));
      g.add(part(new THREE.BoxGeometry(0.6, 0.08, 0.14), C.pole, 0.25, 2.8, 0));
      g.add(part(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffe2a0" }), 0.5, 2.72, 0, false));
      keep((g.children[2].children[0] as THREE.Mesh).material as THREE.Material);
    } else {
      const s = 0.8 + (i % 2) * 0.35;
      g.add(part(new THREE.CylinderGeometry(0.1, 0.14, 1.0, 8), C.trunk, 0, 0.5, 0));
      g.add(part(new THREE.IcosahedronGeometry(0.75 * s, 1), C.leaf, 0, 1.1 + 0.6 * s, 0));
    }
    g.position.set(-20 + i * 5.3, 0, i % 2 ? -3.4 : -4.4);
    scene.add(g);
    props.push(g);
  }
  // Little bushes on the near kerb, kept low so they never hide the auto.
  for (let i = 0; i < 5; i++) {
    const b = part(new THREE.IcosahedronGeometry(0.32, 1), "#7db46e", -18 + i * 9.6, 0.2, 2.9);
    b.scale.y = 0.7;
    scene.add(b);
    props.push(b);
  }

  // Exhaust puffs.
  const puffs = Array.from({ length: 10 }, () => {
    const m = keep(new THREE.MeshToonMaterial({ color: "#e9e4dc", gradientMap: ramp, transparent: true, opacity: 0 }));
    const p = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.16, 1)), m);
    scene.add(p);
    return { p, m, age: 99 };
  });

  // ---------- light and camera ----------
  scene.add(new THREE.HemisphereLight("#fff6e8", "#c9b79a", 1.6));
  const sun = new THREE.DirectionalLight("#ffffff", 2.2);
  sun.position.set(3, 6, 5);
  scene.add(sun);

  const look = new THREE.Vector3(0.35, 1.35, -0.9);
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
  const m4 = new THREE.Matrix4();
  let road = 0;
  let speed = 7;
  let goX = 0;
  let goV = 0;
  let puffClock = 0;
  let nextPuff = 0;
  let blinkAt = 1.5;
  let glanceAt = 2.5;
  let yaw = 0;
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

    // Road speed rises a little with progress; at the end the auto shoots off.
    speed = THREE.MathUtils.lerp(speed, still ? 0 : 6 + state.progress * 0.05, 0.05);
    if (go && !still) {
      goV += dt * 26;
      goX += goV * dt;
    }
    auto.position.x = goX;
    road = (road + speed * dt) % 2;

    for (let i = 0; i < 30; i++) {
      m4.makeTranslation(-30 + i * 2 - road, 0.012, 0);
      dashes.setMatrixAt(i, m4);
    }
    dashes.instanceMatrix.needsUpdate = true;
    for (const p of props) {
      p.position.x -= speed * dt;
      if (p.position.x < -24) p.position.x += 48;
    }
    const spin = ((speed + goV) / 0.35) * dt;
    for (const w of wheels) w.rotation.z -= spin;

    // Springs, bumps and a nodding head.
    const bob = still ? 0 : Math.sin(t * 17) * 0.018 + Math.max(0, Math.sin(t * 2.3)) ** 12 * 0.06;
    rig.position.y = bob;
    rig.rotation.z = still ? 0 : Math.sin(t * 9) * 0.008 + (go ? 0.04 : 0);
    head.position.y = 2.02 + (still ? 0 : Math.sin(t * 17 + 0.8) * 0.012);

    // Glances at you now and then; looks at you once loaded.
    if (t > glanceAt) glanceAt = t + 3.5 + Math.random() * 2;
    const glancing = t > glanceAt - 1.1;
    const wantYaw = go || state.progress > 96 || glancing ? -0.75 : 0;
    yaw += (wantYaw - yaw) * Math.min(1, dt * 8);
    head.rotation.y = yaw;
    head.rotation.z = go ? 0.12 : 0;
    // Blink.
    if (t > blinkAt + 0.12) blinkAt = t + 2.2 + Math.random() * 2.5;
    const shut = t > blinkAt;
    for (const e of eyes) e.scale.y = shut ? 0.15 : 1;

    // Exhaust puffs out of the back.
    puffClock += dt;
    if (!still && puffClock > (go ? 0.05 : 0.16)) {
      puffClock = 0;
      const pf = puffs[nextPuff++ % puffs.length];
      pf.age = 0;
      pf.p.position.set(auto.position.x - 1.4, 0.45, -1.35);
    }
    for (const pf of puffs) {
      pf.age += dt;
      const k = pf.age / 0.9;
      pf.m.opacity = k < 1 ? 0.85 * (1 - k) : 0;
      pf.p.visible = k < 1;
      pf.p.scale.setScalar(0.6 + k * 2.2);
      pf.p.position.x -= (speed * 0.6 + 1) * dt;
      pf.p.position.y += dt * 0.6;
    }

    // Camera: three-quarter view from the kerb, a little parallax with the pointer; further back on tall screens.
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    const back = aspect < 1 ? 1.55 : aspect < 1.4 ? 1.2 : 1;
    camera.position.set(look.x + (4.6 + pointer.x * 1.0) * back, look.y + (1.1 - pointer.y * 0.4) * back, look.z + 5.4 * back);
    camera.lookAt(look);

    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("pointermove", onMove);
    dashes.dispose();
    trash.forEach((x) => x.dispose());
    renderer.dispose();
    renderer.domElement.remove();
  };
}
