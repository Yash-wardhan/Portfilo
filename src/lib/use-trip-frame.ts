"use client";

import { useEffect } from "react";
import { onFrameRequest, sceneStore } from "./scene-store";

/**
 * Call fn with the (lightly smoothed) trip position on animation frames while
 * the trip is changing, sleeping when settled so idle pages run zero rAF work.
 */
export function useTripFrame(fn: (trip: number) => void) {
  useEffect(() => {
    let raf = 0;
    let t = sceneStore.trip;
    let last = -1;
    const loop = () => {
      raf = 0;
      const diff = sceneStore.trip - t;
      if (Math.abs(diff) < 1e-4) {
        t = sceneStore.trip;
        if (Math.abs(t - last) > 1e-4) {
          last = t;
          fn(t);
        }
        return;
      }
      t += diff * (sceneStore.reducedMotion ? 1 : 0.06);
      if (Math.abs(t - last) > 1e-4) {
        last = t;
        fn(t);
      }
      raf = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    fn(t);
    last = t;
    const unsub = onFrameRequest(wake);
    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [fn]);
}
