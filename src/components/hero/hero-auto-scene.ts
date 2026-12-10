import * as THREE from "three";
import { buildRealAuto, studioLight } from "@/components/canvas/realAuto";

/**
 * The hero's 3D auto-rickshaw, seen from the front: a realistic auto (see
 * `realAuto`) with the developer at the handlebar and a passenger on the
 * back seat.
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

  // ---------- the auto: realistic, the developer driving, a passenger in the back ----------
  const model = buildRealAuto({ lowPower });
  trash.push(model);
  trash.push({ dispose: studioLight(renderer, scene, 0.8) });
  const auto = model.root;
  scene.add(auto);
  const { rig, wheels, glow, glowMat, lens: lensMat, blinkers, charm, riders } = model;
  const { head, eyes } = model.driver;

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

    // The passenger looks out, follows your pointer, jolts on a honk and rocks back as it pulls off.
    for (const r of riders) {
      r.head.rotation.y = (still ? 0.2 : 0.25 + pointer.x * 0.45 + Math.sin(t * 0.5) * 0.15) * (1 - straighten * 0.6);
      r.head.rotation.x = pointer.y * 0.1 - go * 0.25;
      r.head.rotation.z = hop ? 0.14 : 0;
      const closed = (t * 0.31 + 0.5) % 1 < 0.035;
      for (const e of r.eyes) e.scale.y = closed ? 0.15 : 1;
    }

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
