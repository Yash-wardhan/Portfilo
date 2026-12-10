import type { SceneWorldId } from "@/lib/world";

export type V3 = [number, number, number];

/** [chapter, position within chapter 0..1, camera position, look-at target, lens shift] in world space. */
export type ShotDef = [number, number, V3, V3, number];

export type WorldConfig = {
  id: SceneWorldId;
  shots: ShotDef[];
  camera: { fov: number; near: number; far: number };
  fog: [number, number];
  light: { offset: V3; intensity: number; color: string; extent: number; far: number; mapSize?: number };
  /** How far the camera drifts with the pointer, in scene units. */
  sway: number;
  /** Hemisphere fill: sky colour, ground colour, intensity. */
  hemi: [string, string, number];
  toneMapping: "aces" | "neutral";
  /** Background and fog colour (defaults to the page ink). */
  bg?: string;
  /**
   * Interpolate the camera as an orbit around the moving look-at point instead of
   * a straight line, map fly-to style: between distant targets the camera rises
   * (arc, as a fraction of the distance travelled) and tilts toward top-down (dip, radians).
   */
  orbit?: { arc: number; dip: number };
  /** The world drives its own camera and lights (no CameraRig, no hemisphere light from the canvas). */
  selfRig?: boolean;
  /** Distance multiplier on portrait screens so the subject still fits. */
  portraitPullback: number;
};
