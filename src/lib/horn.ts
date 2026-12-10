/**
 * The auto's horn: a synthesised two-tone "peep-peeep" (Web Audio, no sound
 * files) plus a tiny event bus so the 3D auto can flash its headlight and the
 * AutoDev chat can shake its badge whenever anyone honks.
 *
 * Sound is on unless the visitor has muted it (remembered between visits).
 * Browsers only allow audio after a tap, click or key press, so the audio is
 * unlocked on the visitor's first such gesture anywhere on the page; from then
 * on every stop's horn is heard. Scrolling alone does not count as a gesture.
 */

type Listener = () => void;

const KEY = "autodev-horn";
let ctx: AudioContext | null = null;
let soundOn = false;
let loaded = false;
const honkListeners = new Set<Listener>();
const soundListeners = new Set<Listener>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    soundOn = window.localStorage.getItem(KEY) !== "off";
  } catch {
    soundOn = true;
  }
  listenForGesture();
}

const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown", "click"] as const;

/** Start the audio on the first tap, click or key press, so later horns can sound. */
function listenForGesture() {
  const unlock = () => {
    if (!soundOn) return; // muted: nothing to unlock yet; the mute button's click does it
    const a = audio();
    if (a?.state === "running") {
      GESTURES.forEach((e) => window.removeEventListener(e, unlock, true));
    } else {
      // resume() settles asynchronously; check again once it has.
      void a?.resume().then(() => {
        if (a.state === "running") GESTURES.forEach((e) => window.removeEventListener(e, unlock, true));
      });
    }
  };
  GESTURES.forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));
}

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** One blast: two detuned square waves through a band-pass, like a cheap electric horn. */
function blast(a: AudioContext, t0: number, dur: number, out: AudioNode) {
  const g = a.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.16, t0 + 0.015);
  g.gain.setValueAtTime(0.16, t0 + dur - 0.05);
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1100;
  f.Q.value = 1.4;
  f.connect(g).connect(out);
  for (const hz of [430, 545]) {
    const o = a.createOscillator();
    o.type = "square";
    o.frequency.setValueAtTime(hz * 0.97, t0);
    o.frequency.linearRampToValueAtTime(hz, t0 + 0.04);
    o.connect(f);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
}

function play() {
  // No tap or click yet: the browser would refuse (and warn), so stay quiet.
  if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  const a = audio();
  if (!a || a.state !== "running") return;
  const out = a.createDynamicsCompressor();
  out.connect(a.destination);
  const now = a.currentTime + 0.01;
  blast(a, now, 0.14, out);
  blast(a, now + 0.2, 0.34, out);
}

/**
 * Honk. Visuals always fire; sound plays if the visitor has turned it on, or
 * when `byUser` (a click) — which also turns it on for the rest of the ride.
 */
export function honk(byUser = false) {
  load();
  if (byUser && !soundOn) setHornSound(true);
  if (soundOn) play();
  honkListeners.forEach((l) => l());
}

export function onHonk(l: Listener) {
  honkListeners.add(l);
  return () => {
    honkListeners.delete(l);
  };
}

export function hornSound() {
  load();
  return soundOn;
}

export function setHornSound(on: boolean) {
  load();
  soundOn = on;
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* private mode: fine, just not remembered */
  }
  if (on) audio();
  soundListeners.forEach((l) => l());
}

export function subscribeHornSound(l: Listener) {
  soundListeners.add(l);
  return () => {
    soundListeners.delete(l);
  };
}
