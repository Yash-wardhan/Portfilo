/**
 * Patna map stops, one per chapter (same order as lib/chapters.ts).
 * Positions come from OpenStreetMap; r is the highlight ring radius in scene units (0 hides it).
 */
export const patnaPlaces = [
  { name: "Patna, Bihar", lat: 25.5941, lon: 85.1376, r: 0 },
  { name: "Gandhi Maidan", lat: 25.6177, lon: 85.1445, r: 15 },
  { name: "Ashok Rajpath", lat: 25.6185, lon: 85.156, r: 3 },
  { name: "Biscomaun Bhawan", lat: 25.61726, lon: 85.1408, r: 2.6 },
  { name: "Golghar", lat: 25.61998, lon: 85.13898, r: 4.4 },
  { name: "Bihar Museum", lat: 25.60772, lon: 85.12035, r: 7 },
  { name: "Patna Junction", lat: 25.6029, lon: 85.1376, r: 7 },
  { name: "Patna University", lat: 25.62165, lon: 85.1643, r: 6 },
  { name: "Mahatma Gandhi Setu", lat: 25.6265, lon: 85.2095, r: 4 },
  { name: "River Ganga, Patna", lat: 25.6306, lon: 85.1445, r: 0 },
] as const;

/**
 * Camera at each stop of the ride on the real map, one per chapter (same order as lib/chapters.ts).
 * The ride itself (snapped stops, street routes, flights) is in public/map/ride.json.
 * Coordinates are the OpenStreetMap positions of each place.
 * Camera: zoom (MapLibre zoom level), pitch and bearing in degrees.
 * r is the radius of the highlight ring in metres (0 hides it).
 */
export type RealPlace = {
  name: string;
  /** Shorter line under the name, e.g. the city. */
  area: string;
  lat: number;
  lon: number;
  zoom: number;
  pitch: number;
  bearing: number;
  r: number;
};

export const realPlaces: RealPlace[] = [
  { name: "Bihar Museum", area: "Patna", lat: 25.60772, lon: 85.12035, zoom: 16.6, pitch: 62, bearing: 20, r: 0 },
  { name: "Gandhi Maidan", area: "Patna", lat: 25.6177, lon: 85.1445, zoom: 16.1, pitch: 62, bearing: 18, r: 0 },
  { name: "Progreva, Baner", area: "Pune", lat: 18.559, lon: 73.78452, zoom: 16.9, pitch: 64, bearing: -25, r: 0 },
  { name: "Balewadi High Street", area: "Pune", lat: 18.57072, lon: 73.77431, zoom: 17, pitch: 64, bearing: 40, r: 0 },
  { name: "Hinjewadi IT Park", area: "Pune", lat: 18.5925, lon: 73.738, zoom: 15.9, pitch: 62, bearing: -20, r: 0 },
  { name: "Pimpri Chinchwad Science Park", area: "Pune", lat: 18.64022, lon: 73.80003, zoom: 17, pitch: 64, bearing: 30, r: 0 },
  { name: "Morya Gosavi Temple", area: "Chinchwad, Pune", lat: 18.62632, lon: 73.77844, zoom: 17.4, pitch: 62, bearing: -40, r: 0 },
  { name: "D. Y. Patil Institute of MCA", area: "Akurdi, Pune", lat: 18.6467457, lon: 73.7603698, zoom: 17.3, pitch: 64, bearing: 25, r: 0 },
  { name: "Bhakti Shakti, Nigdi", area: "Pune", lat: 18.66256, lon: 73.77457, zoom: 16.9, pitch: 62, bearing: -35, r: 0 },
  // Last stop: from Durga Tekdi, look out over Pimpri-Chinchwad's lights.
  { name: "Durga Tekdi, Nigdi", area: "Pune", lat: 18.6625, lon: 73.7655, zoom: 15.2, pitch: 70, bearing: 150, r: 0 },
];

export const formatCoords = (lat: number, lon: number) => `${lat.toFixed(2)}° N, ${lon.toFixed(2)}° E`;
