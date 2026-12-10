/**
 * Map cache. Keeps satellite imagery, building tiles and the ride data on the
 * device, so a second visit (or scrolling back) draws from disk instead of the
 * network. Registered from src/components/layout/CanvasMount.tsx; in development
 * with ?tiles-only, so edits to /map files show on reload.
 *
 *   tiles      cache first: a tile at a given z/x/y never changes in practice
 *   tilejson   network first: it names the current OpenFreeMap tileset version
 *   /map, /vendor  stale-while-revalidate: instant, refreshed in the background
 */
const VERSION = "v1";
const TILES = `map-tiles-${VERSION}`;
const DATA = `map-data-${VERSION}`;
/** Enough for the whole Patna → Pune ride at the zooms it is seen at (roughly 100 MB). */
const MAX_TILES = 4500;
const TILES_ONLY = new URL(self.location.href).searchParams.has("tiles-only");

const isImagery = (u) =>
  u.hostname === "server.arcgisonline.com" && u.pathname.includes("/World_Imagery/MapServer/tile/");
// OpenFreeMap tiles live under a dated path (/planet/20250101_000000_pt/14/1/2.pbf), so they are immutable.
const isVectorTile = (u) => u.hostname === "tiles.openfreemap.org" && /\/\d+\/\d+\/\d+\.pbf$/.test(u.pathname);
const isTileJson = (u) => u.hostname === "tiles.openfreemap.org" && u.pathname === "/planet";
const isOwnData = (u) =>
  u.origin === self.location.origin && (u.pathname.startsWith("/map/") || u.pathname.startsWith("/vendor/"));

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([TILES, DATA]);
      for (const key of await caches.keys()) {
        if (key.startsWith("map-") && !keep.has(key)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (isImagery(url) || isVectorTile(url)) event.respondWith(cacheFirst(req, event));
  else if (isTileJson(url)) event.respondWith(networkFirst(req));
  else if (isOwnData(url) && !TILES_ONLY) event.respondWith(staleWhileRevalidate(req, event));
});

/** Only keep real, complete answers: never an error page or an opaque response. */
const cacheable = (res) => res && res.ok && res.status === 200 && res.type !== "opaque";

async function cacheFirst(req, event) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (cacheable(res)) {
    event.waitUntil(cache.put(req, res.clone()).then(scheduleTrim));
  }
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(DATA);
  try {
    const res = await fetch(req);
    if (cacheable(res)) await cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(req, event) {
  const cache = await caches.open(DATA);
  const hit = await cache.match(req);
  const fresh = fetch(req).then((res) => {
    if (cacheable(res)) return cache.put(req, res.clone()).then(() => res);
    return res;
  });
  if (hit) {
    event.waitUntil(fresh.catch(() => {}));
    return hit;
  }
  return fresh;
}

// Keep the tile cache bounded: drop the oldest entries (insertion order) past MAX_TILES.
let trimTimer = 0;
function scheduleTrim() {
  if (trimTimer) return;
  trimTimer = setTimeout(async () => {
    trimTimer = 0;
    const cache = await caches.open(TILES);
    const keys = await cache.keys();
    const extra = keys.length - MAX_TILES;
    for (let k = 0; k < extra; k++) await cache.delete(keys[k]);
  }, 5000);
}
