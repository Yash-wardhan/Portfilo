"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/content/site";
import { sceneStore, setBoarded } from "@/lib/scene-store";
import { AutoGlyph } from "@/components/ui/AutoGlyph";
import type { BoardingState } from "./boarding-scene";

/**
 * Opening screen: a cartoon developer drives an auto in 3D while the page
 * counts 0 → 100 as the map loads, offers litti chokha, then speeds off into
 * the site. The 3D is its own chunk; without WebGL a flat auto stands in.
 * Progress eases towards 90 on its own and finishes once the map has drawn.
 */

const MIN_MS = 1800; // never flash by
const MAX_MS = 8000; // never hold the page hostage to a slow tile server

type Phase = "loading" | "go" | "gone";

export function Boarding() {
  const [phase, setPhase] = useState<Phase>("loading");
  const count = useRef<HTMLSpanElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<BoardingState>({ progress: 0, phase: "loading", reduced: false });
  const [three, setThree] = useState<"pending" | "on" | "off">("pending");
  const fill = useRef<HTMLSpanElement>(null);
  const skip = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    root.style.overflow = "hidden";
    window.scrollTo(0, 0);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scene.current.reduced = reduced;
    const start = performance.now();
    let p = 0;
    let raf = 0;
    let done = false;

    const tick = (now: number) => {
      const t = Math.max(0, now - start); // the first frame can be stamped before start
      const ready = skip.current || (sceneStore.sceneReady && t > MIN_MS) || t > MAX_MS;
      const target = ready ? 100 : 90 * (1 - Math.exp(-t / 1400));
      p += (target - p) * (reduced ? 1 : ready ? 0.12 : 0.08);
      if ((ready && p > 99.6) || skip.current) p = 100;
      const n = Math.floor(p);
      if (count.current) count.current.textContent = String(n).padStart(3, "0");
      scene.current.progress = p;
      if (fill.current) fill.current.style.transform = `scaleX(${p / 100})`;
      if (p >= 100 && !done) {
        done = true;
        scene.current.phase = "go";
        setPhase("go");
        window.setTimeout(() => {
          root.style.overflow = "";
          setPhase("gone");
          setBoarded();
        }, reduced ? 300 : 2000);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      root.style.overflow = "";
    };
  }, []);

  // The 3D driver, loaded as its own chunk.
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    import("./boarding-scene")
      .then((m) => {
        if (cancelled || !stage.current) return;
        dispose = m.mountBoardingScene(stage.current, scene.current);
        setThree("on");
      })
      .catch(() => setThree("off"));
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  if (phase === "gone") return null;
  const go = phase === "go";

  return (
    <div role="status" aria-label="Loading the ride" data-phase={phase} className="boarding fixed inset-0 z-[60] flex flex-col bg-ink text-paper">
      <noscript>
        <style>{".boarding{display:none!important}"}</style>
      </noscript>

      <div className="flex items-start justify-between p-5 md:p-8">
        <p className="leading-none">
          <span className="text-sm font-medium uppercase tracking-[0.14em]">{profile.name.split(" ")[0]}</span>{" "}
          <span className="font-serif text-xl italic">{profile.name.split(" ").slice(1).join(" ")}</span>
          <span className="mt-2 block font-mono text-[0.62rem] uppercase tracking-[0.18em] text-mute">Auto-wala developer · Patna → Pune</span>
        </p>
        <button
          type="button"
          onClick={() => {
            skip.current = true;
          }}
          className="font-mono text-[0.62rem] uppercase tracking-[0.18em] text-mute underline-offset-4 hover:text-paper hover:underline"
        >
          Skip
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6">
        {/* The driver's offer. */}
        <div key={phase} className="boarding-bubble relative max-w-md rounded-3xl bg-paper px-6 pb-4 pt-3.5 text-center text-ink">
          <p className="font-mono text-[0.58rem] uppercase tracking-[0.18em] text-ink/55">Dev bhaiya · Auto-wala developer</p>
          <p className="mt-1.5 font-serif text-2xl italic leading-tight md:text-3xl">
            {go ? "Chalo! Baithiye, bhaiya." : "Bhaiya, litti chokha khaane chaloge?"}
          </p>
          <p className="mt-1.5 text-sm text-ink/65">{go ? "Let's go. Hold the rail!" : "Fancy some litti chokha? Hop in, I'll show you my code on the way."}</p>
        </div>

        {/* The 3D driver. */}
        <div ref={stage} className="boarding-stage relative -mt-2 h-[44svh] min-h-[260px] w-screen">
          {three === "off" && (
            <div className="boarding-auto absolute inset-0 flex items-center justify-center">
              <AutoGlyph className="h-28 w-40" />
            </div>
          )}
        </div>

        <div className="relative w-full max-w-2xl">
          <div className="relative h-1 overflow-hidden rounded-full bg-paper/10">
            <span ref={fill} className="absolute inset-0 origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
          </div>
          <div className="mt-3 flex justify-between font-mono text-[0.62rem] uppercase tracking-[0.18em] text-mute">
            <span>Bihar Museum</span>
            <span>Litti chokha</span>
            <span>Pune</span>
          </div>
        </div>
      </div>

      <div className="flex items-end justify-between p-5 md:p-8">
        <p className="max-w-[16rem] font-mono text-[0.62rem] uppercase leading-relaxed tracking-[0.18em] text-mute">
          Loading the ride: satellite, streets, 3D buildings… and litti.
        </p>
        <p className="font-serif leading-none">
          <span ref={count} className="text-7xl tabular-nums md:text-9xl">
            000
          </span>
          <span className="ml-1 align-top font-mono text-sm text-mute">%</span>
        </p>
      </div>
    </div>
  );
}
