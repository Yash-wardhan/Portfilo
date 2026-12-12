"use client";

import { useEffect } from "react";
import { sceneStore, setProgress } from "@/lib/scene-store";

/**
 * Turns native page scroll into one number for the camera: the chapter under
 * the middle of the viewport plus how far through it we are. ScrollTrigger
 * supplies the scroll/refresh lifecycle; section geometry is cached on refresh
 * so the scroll handler does no layout work.
 */
export function ScrollController() {
  useEffect(() => {
    // GSAP is loaded after first paint, off the critical path: the opening screen holds
    // the page still meanwhile, so nothing scrolls before it is ready.
    let stop: (() => void) | undefined;
    let cancelled = false;
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ default: gsap }, { ScrollTrigger }]) => {
        if (!cancelled) stop = start(gsap, ScrollTrigger);
      })
      .catch((e) => console.error("scroll failed to load", e));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return null;
}

function start(gsap: typeof import("gsap").default, ScrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]"));
  type Box = { top: number; height: number };
  let bounds: Box[] = [];
  /** The open road after each chapter ([data-drive]), where the ride moves to the next stop. */
  let roads: (Box | null)[] = [];

  const box = (el: Element, y: number): Box => {
    const r = el.getBoundingClientRect();
    return { top: r.top + y, height: r.height };
  };
  const measure = () => {
    const y = window.scrollY;
    bounds = sections.map((el) => box(el, y));
    roads = sections.map((el) => {
      const road = el.querySelector("[data-drive]");
      return road ? box(road, y) : null;
    });
  };

  const update = () => {
    const mid = window.scrollY + window.innerHeight / 2;
    let i = 0;
    while (i < bounds.length - 1 && mid >= bounds[i + 1].top) i++;
    const b = bounds[i];
    if (!b) return;
    const f = Math.min(0.999, Math.max(0, (mid - b.top) / b.height));
    const road = roads[i];
    const d = road ? Math.min(1, Math.max(0, (mid - road.top) / road.height)) : 0;
    setProgress(i + f, i + d);
  };

  const trigger = ScrollTrigger.create({
    start: 0,
    end: "max",
    onUpdate: update,
    onRefresh: () => {
      measure();
      update();
    },
  });
  measure();
  update();

  const fine = window.matchMedia("(pointer: fine)");
  const onPointer = (e: PointerEvent) => {
    if (!fine.matches) return;
    sceneStore.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
    sceneStore.pointerY = -((e.clientY / window.innerHeight) * 2 - 1);
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  return () => {
    trigger.kill();
    window.removeEventListener("pointermove", onPointer);
  };
}
