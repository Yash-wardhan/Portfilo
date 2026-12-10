/**
 * Background tile prefetch for the ride. Instead of flying the map's camera
 * through every view behind the opening screen (slow, and it holds the page
 * up), work out roughly which imagery and building tiles each upcoming view
 * needs and fetch them quietly, a few at a time, at low priority. They land in
 * the map's service-worker cache (public/map-sw.js) or the HTTP cache, so when
 * the reader scrolls there MapLibre's own requests are answered from disk.
 */

export type CameraView = { center: [number, number]; zoom: number; bearing: number; pitch: number };

export type TileTemplates = {
  /** e.g. https://…/tile/{z}/{y}/{x}, 256 px tiles. */
  raster: string;
  rasterMax: number;
  /** Vector (512 px) tile template, from the source's TileJSON; null to skip. */
  vector: string | null;
  vectorMax: number;
};

/** Fractional Web-Mercator tile coordinates of a point. */
function tileXY(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
}

/**
 * Tiles in a grid turned to the camera's bearing: `side` either way across,
 * from `back` behind the centre to `ahead` in front (a pitched camera sees far
 * ahead and little behind).
 */
function grid(out: Set<string>, tpl: string, v: CameraView, z: number, side: number, back: number, ahead: number) {
  const [cx, cy] = tileXY(v.center[0], v.center[1], z);
  const b = (v.bearing * Math.PI) / 180;
  const n = 2 ** z;
  for (let a = -side; a <= side; a++)
    for (let f = -back; f <= ahead; f++) {
      const x = Math.floor(cx + a * Math.cos(b) + f * Math.sin(b));
      const y = Math.floor(cy + a * Math.sin(b) - f * Math.cos(b));
      if (y < 0 || y >= n) continue;
      out.add(tpl.replace("{z}", String(z)).replace("{x}", String(((x % n) + n) % n)).replace("{y}", String(y)));
    }
}

/** Roughly the tiles MapLibre requests to draw this view. */
export function tilesFor(v: CameraView, t: TileTemplates): string[] {
  const out = new Set<string>();
  const pitched = v.pitch > 45;
  // Raster tiles are 256 px, so MapLibre asks for one zoom level deeper than the map zoom, rounded.
  const rz = Math.max(0, Math.min(t.rasterMax, Math.round(v.zoom + 1)));
  grid(out, t.raster, v, rz, 2, 1, pitched ? 3 : 1);
  if (pitched && rz > 0) grid(out, t.raster, v, rz - 1, 2, 0, 3);
  if (t.vector) {
    const vz = Math.max(0, Math.min(t.vectorMax, Math.floor(v.zoom)));
    if (vz >= 13) grid(out, t.vector, v, vz, 1, 1, pitched ? 2 : 1);
    else grid(out, t.vector, v, vz, 1, 0, 1);
  }
  return [...out];
}

/** A small, polite download queue: a few requests at a time, low priority, cancellable. */
export function createPrefetcher(opts: { concurrency: number; onDrained?: () => void }) {
  const seen = new Set<string>();
  const queue: string[] = [];
  const ctrl = new AbortController();
  let running = 0;
  let failed = 0;
  let stopped = false;
  let paused = false;
  let resumeTimer = 0;

  const pump = () => {
    while (!stopped && !paused && running < opts.concurrency && queue.length) {
      const url = queue.shift()!;
      running++;
      fetch(url, { signal: ctrl.signal, priority: "low" } as RequestInit)
        .then((r) => {
          if (!r.ok) failed++;
          // Read the body so the response is complete and cacheable.
          return r.arrayBuffer();
        })
        .catch(() => {
          if (!ctrl.signal.aborted) failed++;
        })
        .finally(() => {
          running--;
          if (!stopped && !paused && running === 0 && queue.length === 0) opts.onDrained?.();
          pump();
        });
    }
  };

  return {
    /** Queue these tiles (ones already queued or fetched are skipped). */
    want(urls: string[]) {
      for (const u of urls) {
        if (seen.has(u)) continue;
        seen.add(u);
        queue.push(u);
      }
      pump();
    },
    /** Hold back new requests (ones in flight finish), e.g. while the map is moving. */
    pause() {
      window.clearTimeout(resumeTimer);
      resumeTimer = 0;
      paused = true;
    },
    /** Carry on, once the map has been still for a moment and its own tiles are in. */
    resume(afterMs = 800) {
      if (!paused || resumeTimer) return;
      resumeTimer = window.setTimeout(() => {
        resumeTimer = 0;
        paused = false;
        pump();
      }, afterMs);
    },
    /** Requests that failed so far. */
    get failed() {
      return failed;
    },
    dispose() {
      window.clearTimeout(resumeTimer);
      stopped = true;
      queue.length = 0;
      ctrl.abort();
    },
  };
}
