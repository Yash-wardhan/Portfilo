"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { AutoGlyph } from "@/components/ui/AutoGlyph";
import { honk, onHonk } from "@/lib/horn";
import { onBoarded, onBoardingLeaving } from "@/lib/scene-store";
import type { HeroAutoState } from "./hero-auto-scene";

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * The hero as a pinned stage. While it is pinned, scrolling plays a short
 * sequence: the intro slides away, the auto turns to face you and pulls off
 * straight at the camera, "Autowala Dev — chalo, Patna → Pune!" fills the
 * screen, and the paper backdrop lifts to reveal the real map underneath.
 * Everything is set straight on the DOM each frame; React renders once.
 */
export function HeroStage({ children }: { children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const autoBox = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const go = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const rider = useRef<HTMLSpanElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const scene = useRef<HeroAutoState>({ scroll: 0, active: true, reduced: false, honkAt: -1e9 });
  const [three, setThree] = useState<"pending" | "on" | "off">("pending");
  const [peep, setPeep] = useState(0);

  // Scroll → one number, 0 → 1 across the pinned stage.
  useEffect(() => {
    const root = document.documentElement;
    let raf = 0;
    let honked = false;
    let scrolled = false;
    // Nobody has scrolled a few seconds after the opening screen went: make the cue bounce for attention.
    let nudge = 0;
    const offBoarded = onBoarded(() => {
      nudge = window.setTimeout(() => {
        if (!scrolled && cue.current) cue.current.dataset.nudge = "true";
      }, 2500);
    });
    const update = () => {
      raf = 0;
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? clamp(-r.top / span) : 0;
      scene.current.scroll = p;
      scene.current.active = r.bottom > 0 && p < 0.98;

      const out = smooth(0, 0.3, p);
      if (intro.current) {
        intro.current.style.opacity = String(1 - out);
        intro.current.style.transform = `translate3d(${-out * 14}vw,0,0)`;
        intro.current.style.pointerEvents = out > 0.5 ? "none" : "";
      }
      if (cue.current) {
        const fade = smooth(0, 0.08, p);
        cue.current.style.opacity = String(1 - fade);
        cue.current.style.pointerEvents = fade > 0.5 ? "none" : "";
        // Once they've scrolled, they know: stop nudging.
        if (p > 0.01) {
          scrolled = true;
          cue.current.dataset.nudge = "false";
        }
      }
      // Centre the auto as it turns to face you, then let the 3D take it towards the camera.
      if (autoBox.current) {
        const c = smooth(0.05, 0.35, p);
        autoBox.current.style.setProperty("--hero-shift", String(c));
        autoBox.current.style.opacity = String(1 - smooth(0.46, 0.58, p));
      }
      const show = smooth(0.52, 0.64, p) * (1 - smooth(0.9, 0.99, p));
      if (go.current) {
        go.current.style.opacity = String(show);
        go.current.style.transform = `scale(${0.92 + smooth(0.52, 0.7, p) * 0.08})`;
        go.current.style.visibility = show > 0.01 ? "visible" : "hidden";
      }
      const route = smooth(0.62, 0.92, p);
      if (fill.current) fill.current.style.transform = `scaleX(${route})`;
      if (rider.current) rider.current.style.left = `${route * 100}%`;
      if (backdrop.current) backdrop.current.style.opacity = String(1 - smooth(0.66, 0.92, p));
      // The ride panel and route bar stay out of the way until the map shows.
      root.dataset.hero = p < 0.86 ? "on" : "off";
      // One honk as the meter goes down.
      if (p > 0.3 && !honked) {
        honked = true;
        honk();
      } else if (p < 0.2) honked = false;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(nudge);
      offBoarded();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      delete root.dataset.hero;
    };
  }, []);

  // The 3D auto, its own chunk — mounted once the opening curtain starts lifting so it doesn't compete with initial load.
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    scene.current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = (() => {
      try {
        const c = document.createElement("canvas");
        return !!(c.getContext("webgl2") || c.getContext("webgl"));
      } catch {
        return false;
      }
    })();
    if (!gl) {
      setThree("off");
      return;
    }
    const off = onBoardingLeaving(() => {
      import("./hero-auto-scene")
        .then((m) => {
          if (cancelled || !stage.current) return;
          dispose = m.mountHeroAuto(stage.current, scene.current);
          setThree("on");
        })
        .catch(() => {
          if (!cancelled) setThree("off");
        });
    });
    return () => {
      cancelled = true;
      off();
      dispose?.();
    };
  }, []);

  // Any honk (here, or from the chat) flashes the headlight and pops a "peep".
  useEffect(
    () =>
      onHonk(() => {
        scene.current.honkAt = performance.now();
        setPeep((n) => n + 1);
      }),
    [],
  );

  return (
    <div ref={wrap} className="relative h-[230svh]">
      <div className="sticky top-0 h-svh overflow-hidden">
        <div ref={backdrop} aria-hidden className="hero-backdrop absolute inset-0" />

        <div className="shell relative grid h-full grid-rows-[auto_auto] content-center items-center gap-2 pb-16 pt-16 sm:gap-4 sm:pt-20 md:grid-cols-[1.05fr_1fr] md:grid-rows-1 md:gap-8 md:pb-0 md:pt-16">
          <div ref={intro} className="relative z-10 row-start-2 md:row-start-1">
            {children}
          </div>

          <div
            ref={autoBox}
            className="hero-auto relative row-start-1 h-[24svh] min-h-[145px] sm:h-[32svh] md:h-[min(78svh,44rem)] md:min-h-[240px]"
            style={{ ["--hero-shift" as string]: 0 }}
          >
            <div ref={stage} aria-hidden className="absolute inset-0">
              {three === "off" && (
                <div className="flex h-full items-center justify-center">
                  <AutoGlyph className="h-28 w-40 sm:h-32 sm:w-48" />
                </div>
              )}
            </div>
            {peep > 0 && (
              <span key={peep} aria-hidden className="hero-peep">
                Peep peep! 📯
              </span>
            )}
            <button
              type="button"
              onClick={() => honk(true)}
              className="hero-honk absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-paper px-3 py-1.5 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-ink shadow-[0_12px_30px_-14px_rgb(31_28_25/0.9)] transition-colors hover:bg-accent sm:bottom-[6%] sm:px-4 sm:py-2 sm:text-[0.66rem] sm:tracking-[0.16em]"
            >
              📯 Honk the horn
            </button>
          </div>
        </div>

        {/* Meter down: the title card between the hero and the map. */}
        <div
          ref={go}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center"
          style={{ opacity: 0, visibility: "hidden" }}
        >
          <p className="eyebrow">Meter down · Stop 00 → 01</p>
          <p className="mt-5 leading-[0.88]">
            <span className="block text-[clamp(3rem,11vw,9rem)] font-medium uppercase tracking-[-0.03em]">Autowala</span>
            <span className="block font-serif text-[clamp(3.4rem,12vw,10rem)] italic text-accent">Dev</span>
          </p>
          <p className="mt-6 font-serif text-xl italic text-silver sm:text-2xl md:text-4xl">Chalo! Let&apos;s go — the Patna → Pune journey</p>
          <div className="mt-10 w-[min(36rem,84vw)]">
            <div className="relative h-[3px] rounded-full bg-paper/15">
              <span ref={fill} className="absolute inset-0 origin-left rounded-full bg-accent" style={{ transform: "scaleX(0)" }} />
              <span ref={rider} className="absolute top-1/2 -translate-x-1/2 -translate-y-[60%] text-2xl" style={{ left: 0 }}>
                🛺
              </span>
              <span className="absolute -left-1 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-paper bg-ink" />
              <span className="absolute -right-1 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-paper bg-accent" />
            </div>
            <div className="mt-4 flex justify-between gap-2 font-mono text-[0.56rem] uppercase tracking-[0.14em] text-mute sm:text-[0.66rem] sm:tracking-[0.18em]">
              <span>Patna · Bihar Museum</span>
              <span>1,389 km</span>
              <span>Pune · Durga Tekdi</span>
            </div>
          </div>
        </div>

        {/* The "scroll down" cue: one bold chip on every screen, and a button too — tap it and the ride starts. */}
        <div ref={cue} data-nudge="false" className="hero-cue absolute bottom-12 left-1/2 z-30 -translate-x-1/2 md:bottom-24">
          <button
            type="button"
            onClick={() => window.scrollBy({ top: window.innerHeight * 0.9, behavior: "smooth" })}
            className="hero-cue-chip flex items-center gap-2.5 whitespace-nowrap rounded-full bg-accent py-2 pl-2 pr-4 font-mono text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-ink shadow-[0_14px_34px_-12px_rgb(0_0_0/0.85)] md:py-2.5 md:pl-2.5 md:pr-5 md:text-[0.72rem]"
          >
            <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-ink/15 md:h-8 md:w-8">
              <ChevronDown size={17} strokeWidth={2.5} className="motion-safe:animate-[cue-bob_1.2s_ease-in-out_infinite]" />
            </span>
            <span className="md:hidden">Swipe up to start the ride</span>
            <span className="hidden md:inline">Scroll down to start the ride</span>
          </button>
        </div>
      </div>
    </div>
  );
}
