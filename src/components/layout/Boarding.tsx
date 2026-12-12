"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/content/site";
import { sceneStore, setBoarded, setBoardingLeaving } from "@/lib/scene-store";
import { resolveWorld } from "@/lib/world";
import { AutoGlyph } from "@/components/ui/AutoGlyph";
import type { BoardingState } from "./boarding-scene";

/**
 * Opening screen: a full-bleed 3D Patna street where the developer drives a
 * realistic auto, a passenger in the back, while the page counts 0 → 100 as
 * the map loads; offers litti chokha, then pulls away into the site. The 3D is its own chunk; without WebGL a flat auto stands in.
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
  const line = useRef<HTMLDivElement>(null);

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

  // "Chalo!": replay the line's pop on the elements already there.
  useEffect(() => {
    if (phase !== "go" || !line.current?.animate) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    line.current.animate(
      [{ opacity: 0, transform: "translateY(-6px) scale(0.94)" }, { opacity: 1, transform: "none" }],
      { duration: 550, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.25)" },
    );
  }, [phase]);

  if (phase === "gone") return null;
  const go = phase === "go";

  return (
    <div role="status" aria-label="Loading the ride" data-phase={phase} className="boarding fixed inset-0 z-[60] overflow-hidden bg-ink text-paper">
      <noscript>
        <style>{".boarding{display:none!important}"}</style>
      </noscript>

      {/* The 3D street, full-bleed. */}
      <div ref={stage} aria-hidden className="absolute inset-0">
        {three === "off" && (
          <div className="boarding-auto absolute inset-0 flex items-center justify-center md:justify-end md:pr-[14vw]">
            <AutoGlyph className="h-28 w-40 sm:h-36 sm:w-52" />
          </div>
        )}
      </div>
      {/* A wash behind the words so they read over the scene. */}
      <div aria-hidden className="boarding-wash pointer-events-none absolute inset-0" />

      <div className="relative flex h-full flex-col">
        <div className="flex items-start justify-between p-4 sm:p-5 md:p-8 lg:px-14">
          <p className="leading-none">
            <span className="text-sm font-medium uppercase tracking-[0.14em]">{profile.name.split(" ")[0]}</span>{" "}
            <span className="font-serif text-xl italic">{profile.name.split(" ").slice(1).join(" ")}</span>
            <span className="mt-2 block font-mono text-[0.58rem] uppercase tracking-[0.16em] text-paper/60 sm:text-[0.62rem] sm:tracking-[0.18em]">Auto-wala developer · Patna → Pune</span>
          </p>
          <button
            type="button"
            onClick={() => {
              skip.current = true;
            }}
            className="shrink-0 rounded-full bg-paper/10 px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.18em] text-paper backdrop-blur-sm transition-colors hover:bg-paper hover:text-ink"
          >
            Skip
          </button>
        </div>

        <div className="flex flex-1 items-end px-4 pb-5 sm:px-6 sm:pb-8 md:items-center md:px-8 md:pb-0 lg:px-14">
          <div className="w-full max-w-xl">
            {/* The driver's offer. Same elements throughout, only the words change (see the
                phase effect above): new big text at the end would count as the page's Largest
                Contentful Paint, and push it out to when the map finished loading. */}
            <div ref={line} className="boarding-line">
              <p className="font-mono text-[0.58rem] uppercase tracking-[0.18em] text-paper/60 sm:text-[0.64rem]">Dev bhaiya · Auto-wala developer</p>
              <p className="mt-2 font-serif text-[clamp(2rem,6vw,4.6rem)] italic leading-[0.98] tracking-[-0.01em] sm:mt-3">
                {go ? "Chalo! Baithiye, bhaiya." : "Bhaiya, litti chokha khaane chaloge?"}
              </p>
              <p className="mt-2 max-w-md text-sm text-paper/70 sm:mt-3 sm:text-base">
                {go ? "Let's go. Hold the rail!" : "Fancy some litti chokha? Hop in, I'll show you my code on the way."}
              </p>
            </div>

            {/* Trip meter: the load, as the ride from Patna. */}
            <div className="mt-6 sm:mt-9">
              <div className="flex items-end justify-between gap-4">
                <p className="max-w-[15rem] font-mono text-[0.56rem] uppercase leading-relaxed tracking-[0.15em] text-paper/60 sm:max-w-[20rem] sm:text-[0.62rem] sm:tracking-[0.18em]">
                  <span ref={where}>Loading the ride: satellite, streets, 3D buildings… and litti.</span>
                </p>
                <p className="shrink-0 font-serif leading-none">
                  <span ref={count} className="text-5xl tabular-nums sm:text-6xl md:text-7xl">
                    000
                  </span>
                  <span className="ml-1 align-top font-mono text-xs text-paper/60 sm:text-sm">%</span>
                </p>
              </div>
              <div className="relative mt-3 h-1 overflow-hidden rounded-full bg-paper/15">
                <span ref={fill} className="absolute inset-0 origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
              </div>
              <div className="mt-2.5 flex justify-between gap-2 font-mono text-[0.56rem] uppercase tracking-[0.14em] text-paper/60 sm:mt-3 sm:text-[0.62rem] sm:tracking-[0.18em]">
                <span>Bihar Museum</span>
                <span>Litti chokha</span>
                <span>Pune</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
