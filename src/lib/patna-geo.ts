/**
 * Projection shared by the Patna map build script (scripts/build-patna-map.mjs
 * keeps a copy of these constants) and the scene. Local tangent plane around
 * Gandhi Maidan; 1 scene unit = 20 m; x = east, z = south.
 */
export const ORIGIN = { lat: 25.6177, lon: 85.1445 };
export const METRES_PER_UNIT = 20;
const MX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const MZ = 110574;

export function project(lat: number, lon: number): [number, number] {
  return [((lon - ORIGIN.lon) * MX) / METRES_PER_UNIT, (-(lat - ORIGIN.lat) * MZ) / METRES_PER_UNIT];
}
