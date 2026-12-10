/**
 * Mutable bridge between the DOM and the Three.js scene.
 *
 * Scroll position, pointer and "which diagram item is selected" change far
 * more often than React should re-render, so they live here as plain fields
 * that the render loop reads every frame. Only the integer active chapter is
 * exposed to React (via useSyncExternalStore).
 */
import { CHAPTERS } from "./chapters";

type Listener = () => void;

export const sceneStore = {
  /** Continuous chapter position: 2.5 = middle of the third chapter. */
  progress: 0.5,
  /**
   * Position on the ride: an integer while reading a chapter (parked at its stop),
   * fractional while scrolling through the open road after it.
   */
  trip: 0,
  /** Selected RAG pipeline stage (0-5). */
  ragStage: 0,
  /** Selected architecture layer (0 client, 1 services, 2 data), -1 for none. */
  archLayer: -1,
  pointerX: 0,
  pointerY: 0,
  reducedMotion: false,
  /** The background has drawn its first frame (or there is none to wait for). */
  sceneReady: false,
  /**
   * How much of the ride's map has been loaded behind the opening screen, 0 to 1,
   * or -1 while unknown (not started yet, or a world that does not report it).
   */
  loadProgress: -1,
  /** Name of the place whose map is loading now, for the opening screen. */
  loadLabel: "",
  /** The visitor skipped the opening screen (or it gave up waiting): stop preloading. */
  loadSkipped: false,
  /** The opening screen has gone: the hero is on show. */
  boarded: false,
  /** The opening screen has started sliding away. */
  boardingLeaving: false,
};

const boardListeners = new Set<() => void>();
const leaveListeners = new Set<() => void>();

/** Called when the opening screen begins sliding away. */
export function setBoardingLeaving() {
  if (sceneStore.boardingLeaving) return;
  sceneStore.boardingLeaving = true;
  leaveListeners.forEach((l) => l());
  leaveListeners.clear();
}

/** Run l once the opening screen begins sliding away (now, if it already has). */
export function onBoardingLeaving(l: () => void) {
  if (sceneStore.boardingLeaving) {
    l();
    return () => {};
  }
  leaveListeners.add(l);
  return () => {
    leaveListeners.delete(l);
  };
}

/** Called by the opening screen once it has slid away. */
export function setBoarded() {
  if (sceneStore.boarded) return;
  sceneStore.boarded = true;
  boardListeners.forEach((l) => l());
  boardListeners.clear();
}

/** Run l once the opening screen has gone (now, if it already has). */
export function onBoarded(l: () => void) {
  if (sceneStore.boarded) {
    l();
    return () => {};
  }
  boardListeners.add(l);
  return () => {
    boardListeners.delete(l);
  };
}

let active = 0;
const activeListeners = new Set<Listener>();
const frameListeners = new Set<Listener>();

/** Ask the canvas for a new frame (only matters in on-demand rendering). */
export function requestFrame() {
  frameListeners.forEach((l) => l());
}

export function onFrameRequest(l: Listener) {
  frameListeners.add(l);
  return () => {
    frameListeners.delete(l);
  };
}

export function setProgress(p: number, trip = p) {
  sceneStore.progress = p;
  sceneStore.trip = trip;
  const next = Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor(p)));
  if (next !== active) {
    active = next;
    activeListeners.forEach((l) => l());
  }
  requestFrame();
}

export function setRagStage(i: number) {
  sceneStore.ragStage = i;
  requestFrame();
}

export function setArchLayer(i: number) {
  sceneStore.archLayer = i;
  requestFrame();
}

export function subscribeActive(l: Listener) {
  activeListeners.add(l);
  return () => {
    activeListeners.delete(l);
  };
}

export const getActive = () => active;
export const getServerActive = () => 0;
