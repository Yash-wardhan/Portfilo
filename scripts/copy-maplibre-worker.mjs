#!/usr/bin/env node
/**
 * MapLibre loads its tile worker from a separate file at runtime, which the
 * bundler does not emit. Copy it into public/ so it is served at
 * /vendor/maplibre-gl-worker.mjs (see src/components/map/RealMap.tsx).
 * Runs automatically before `npm run dev` and `npm run build`.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = path.join(ROOT, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs");
const out = path.join(ROOT, "public/vendor/maplibre-gl-worker.mjs");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.copyFileSync(src, out);
console.log("Copied MapLibre worker to public/vendor/");
