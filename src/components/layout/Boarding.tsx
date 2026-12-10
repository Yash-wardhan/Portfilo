"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/content/site";
import { sceneStore, setBoarded, setBoardingLeaving } from "@/lib/scene-store";
import { resolveWorld } from "@/lib/world";
import { AutoGlyph } from "@/components/ui/AutoGlyph";
import type { BoardingState } from "./boarding-scene";

/**
 * Opening screen: a cartoon developer drives an auto in 3D while the page
 * counts 0 → 100 as the map loads, offers litti chokha, then speeds off into
 * the site. The 3D is its own chunk; without WebGL a flat auto stands in.
 * On the real map the count is real: the map flies through the whole ride
 * behind this screen (see warmUp in RealMap.tsx) and reports how far it got,
 * so the ride scrolls smoothly afterwards. Other worlds ease towards 90 and
 * finish once their scene has drawn.
 */

const MIN_MS = 1800; // never flash by
const MAX_MS = 45000; // never hold the page hostage to a slow tile server: Skip is always there too

type Phase = "loading" | "go" | "gone";

export function Boarding() {
  const [phase, setPhase] = useState<Phase>("loading");
  const count = useRef<HTMLSpanElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<BoardingState>({ progress: 0, phase: "loading", reduced: false });
  const [three, setThree] = useState<"pending" | "on" | "off">("pending");
  const fill = useRef<HTMLSpanElement>(null);
  const where = useRef<HTMLSpanElement>(null);
  const skip = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    root.style.overflow = "hidden";
    window.scrollTo(0, 0);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scene.current.reduced = reduced;
    const start = performance.now();
    const realMap = resolveWorld(window.location.search) === "real";
    let label = "";
    let p = 0;
    let raf = 0;
    let done = false;

    const tick = (now: number) => {
      const t = Math.max(0, now - start); // the first frame can be stamped before start
      const gaveUp = skip.current || t > MAX_MS;
      if (gaveUp) sceneStore.loadSkipped = true; // the map stops preloading and shows what it has
      const ready = gaveUp || (sceneStore.sceneReady && t > MIN_MS);
      const lp = sceneStore.loadProgress;
      const target = ready
        ? 100
        : realMap
          ? lp < 0
            ? Math.min(6, t / 120) // the map is still starting up
            : 6 + 92 * lp
          : 90 * (1 - Math.exp(-t / 1400));
      // Ease towards the target, never backwards.
      p += (Math.max(target, p) - p) * (reduced ? 1 : ready ? 0.12 : 0.08);
      if (sceneStore.loadLabel !== label && where.current) {
        label = sceneStore.loadLabel;
        where.current.textContent = `Loading the map · ${label}…`;
      }
      if ((ready && p > 99.6) || skip.current) p = 100;
      const n = Math.floor(p);
      if (count.current) count.current.textContent = String(n).padStart(3, "0");
      scene.current.progress = p;
      if (fill.current) fill.current.style.transform = `scaleX(${p / 100})`;
      if (p >= 100 && !done) {
        done = true;
        scene.current.phase = "go";
        setBoardingLeaving();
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

      <div className="flex items-start justify-between p-4 sm:p-5 md:p-8">
        <p className="leading-none">
          <span className="text-sm font-medium uppercase tracking-[0.14em]">{profile.name.split(" ")[0]}</span>{" "}
          <span className="font-serif text-xl italic">{profile.name.split(" ").slice(1).join(" ")}</span>
          <span className="mt-2 block font-mono text-[0.58rem] uppercase tracking-[0.16em] text-mute sm:text-[0.62rem] sm:tracking-[0.18em]">Auto-wala developer · Patna → Pune</span>
        </p>
        <button
          type="button"
          onClick={() => {
            skip.current = true;
          }}
          className="shrink-0 font-mono text-[0.62rem] uppercase tracking-[0.18em] text-mute underline-offset-4 hover:text-paper hover:underline"
        >
          Skip
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 sm:px-6">
        {/* The driver's offer. */}
        <div key={phase} className="boarding-bubble relative max-w-md rounded-3xl bg-paper px-4 pb-3 pt-2.5 text-center text-ink sm:px-6 sm:pb-4 sm:pt-3.5">
          <p className="font-mono text-[0.54rem] uppercase tracking-[0.16em] text-ink/55 sm:text-[0.58rem] sm:tracking-[0.18em]">Dev bhaiya · Auto-wala developer</p>
          <p className="mt-1 font-serif text-xl italic leading-tight sm:mt-1.5 sm:text-2xl md:text-3xl">
            {go ? "Chalo! Baithiye, bhaiya." : "Bhaiya, litti chokha khaane chaloge?"}
          </p>
          <p className="mt-1 text-xs text-ink/65 sm:mt-1.5 sm:text-sm">{go ? "Let's go. Hold the rail!" : "Fancy some litti chokha? Hop in, I'll show you my code on the way."}</p>
        </div>

        {/* The 3D driver. */}
        <div ref={stage} className="boarding-stage relative -mt-2 h-[30svh] min-h-[160px] w-full sm:h-[38svh] md:h-[44svh] md:min-h-[260px]">
          {three === "off" && (
            <div className="boarding-auto absolute inset-0 flex items-center justify-center">
              <AutoGlyph className="h-24 w-36 sm:h-28 sm:w-40" />
            </div>
          )}
        </div>

        <div className="relative w-full max-w-2xl">
          <div className="relative h-1 overflow-hidden rounded-full bg-paper/10">
            <span ref={fill} className="absolute inset-0 origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
          </div>
          <div className="mt-2.5 flex justify-between gap-2 font-mono text-[0.56rem] uppercase tracking-[0.14em] text-mute sm:mt-3 sm:text-[0.62rem] sm:tracking-[0.18em]">
            <span>Bihar Museum</span>
            <span>Litti chokha</span>
            <span>Pune</span>
          </div>
        </div>
      </div>

      <div className="flex items-end justify-between gap-3 p-4 sm:p-5 md:p-8">
        <p className="max-w-[12rem] font-mono text-[0.56rem] uppercase leading-relaxed tracking-[0.15em] text-mute sm:max-w-[16rem] sm:text-[0.62rem] sm:tracking-[0.18em]">
          <span ref={where}>Loading the ride: satellite, streets, 3D buildings… and litti.</span>
        </p>
        <p className="shrink-0 font-serif leading-none">
          <span ref={count} className="text-5xl tabular-nums sm:text-7xl md:text-9xl">
            000
          </span>
          <span className="ml-1 align-top font-mono text-xs text-mute sm:text-sm">%</span>
        </p>
      </div>
    </div>
  );
}
