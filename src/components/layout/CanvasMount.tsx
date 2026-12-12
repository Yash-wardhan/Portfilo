"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { resolveWorld, type WorldId } from "@/lib/world";
import { sceneStore } from "@/lib/scene-store";
import { WorldCaption } from "./WorldCaption";

// Three.js and the scene are a separate chunk, fetched after first paint.
const SceneCanvas = dynamic(() => import("../canvas/SceneCanvas"), { ssr: false });
// MapLibre is its own chunk too, only loaded for the real-map world.
const RealMap = dynamic(() => import("../map/RealMap"), { ssr: false });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const CREDIT = "fixed bottom-1.5 right-3 z-20 rounded bg-ink/80 px-1.5 text-[0.62rem] text-mute transition-colors hover:text-paper";

type Mode = { world: WorldId; lowPower: boolean; reducedMotion: boolean };

/**
 * Mounts the 3D scene behind the page once the browser is idle. If WebGL is
 * missing, the static CSS backdrop simply stays and the site works as HTML.
 */
export function CanvasMount() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => {
    sceneStore.sceneReady = true;
    setReady(true);
  }, []);

  // Map tiles and ride data are kept on the device between visits (public/map-sw.js).
  // In development only the tiles: caching /map files would hide edits to them.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const url = process.env.NODE_ENV === "production" ? "/map-sw.js" : "/map-sw.js?tiles-only";
    navigator.serviceWorker.register(url).catch(() => {});
  }, []);

  useEffect(() => {
    if (!hasWebGL()) {
      sceneStore.sceneReady = true;
      return;
    }
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(max-width: 767px), (pointer: coarse)");
    const apply = () =>
      setMode({ world: resolveWorld(window.location.search), lowPower: small.matches, reducedMotion: motion.matches });

    // Start downloading the background's code now; mounting it can wait for an idle moment.
    if (resolveWorld(window.location.search) === "real") import("../map/RealMap").catch(() => {});
    else import("../canvas/SceneCanvas").catch(() => {});

    // On a busy phone "idle" can take seconds: mount within 300 ms regardless.
    const idle = window.requestIdleCallback
      ? (cb: () => void) => window.requestIdleCallback(cb, { timeout: 300 })
      : (cb: () => void) => window.setTimeout(cb, 50);
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(apply);
    motion.addEventListener("change", apply);
    return () => {
      cancel(id);
      motion.removeEventListener("change", apply);
    };
  }, []);

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
        <div className="fallback-backdrop absolute inset-0" />
        {mode && (
          <div className="absolute inset-0 transition-opacity duration-1000" style={{ opacity: ready ? 1 : 0 }}>
            {mode.world === "real" ? (
              <RealMap
                key={`${mode.lowPower}-${mode.reducedMotion}`}
                lowPower={mode.lowPower}
                reducedMotion={mode.reducedMotion}
                onReady={onReady}
              />
            ) : (
              <SceneCanvas
                key={`${mode.world}-${mode.lowPower}-${mode.reducedMotion}`}
                world={mode.world}
                lowPower={mode.lowPower}
                reducedMotion={mode.reducedMotion}
                onReady={onReady}
              />
            )}
          </div>
        )}
      </div>
      {mode?.world === "patna" && ready && (
        <>
          <WorldCaption world="patna" />
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className={CREDIT}>
            Map data © OpenStreetMap contributors
          </a>
        </>
      )}
      {mode?.world === "real" && ready && (
        <>
          <p className={`${CREDIT} pointer-events-none`}>
            Imagery © Esri, Maxar, Earthstar Geographics ·{" "}
            <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className="pointer-events-auto hover:text-paper">
              OpenFreeMap
            </a>{" "}
            ·{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="pointer-events-auto hover:text-paper"
            >
              © OpenMapTiles © OpenStreetMap contributors
            </a>{" "}
            · Routes{" "}
            <a href="https://project-osrm.org" target="_blank" rel="noreferrer" className="pointer-events-auto hover:text-paper">
              OSRM
            </a>
          </p>
        </>
      )}
    </>
  );
}
