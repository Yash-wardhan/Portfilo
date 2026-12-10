export const WORLDS = ["real", "town", "patna", "architecture"] as const;
export type WorldId = (typeof WORLDS)[number];
/** Worlds drawn by the Three.js canvas (everything except the real map). */
export type SceneWorldId = Exclude<WorldId, "real">;

/**
 * Background shown by default: the ride across the real map of Patna (satellite
 * imagery, 3D buildings, real streets). Override per visit with ?world=town
 * (miniature toy-map town), ?world=patna (OpenStreetMap model) or ?world=architecture.
 */
export const DEFAULT_WORLD: WorldId = "real";

export function resolveWorld(search: string): WorldId {
  const q = new URLSearchParams(search).get("world");
  return (WORLDS as readonly string[]).includes(q ?? "") ? (q as WorldId) : DEFAULT_WORLD;
}
