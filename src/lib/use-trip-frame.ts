"use client";

import { useEffect } from "react";
import { sceneStore } from "./scene-store";

/**
 * Call fn with the (lightly smoothed) trip position on every animation frame,
 * for DOM bits that track the ride without re-rendering React.
 */
export function useTripFrame(fn: (trip: number) => void) {
  useEffect(() => {
    let raf = 0;
    let t = sceneStore.trip;
    let last = -1;
    const loop = () => {
      t += (sceneStore.trip - t) * (sceneStore.reducedMotion ? 1 : 0.06);
      if (Math.abs(t - last) > 1e-4) {
        last = t;
        fn(t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fn]);
}
