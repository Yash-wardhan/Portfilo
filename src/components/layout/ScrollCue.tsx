"use client";

import { useCallback, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { CHAPTERS } from "@/lib/chapters";
import { LAST_STOP } from "@/lib/daytime";
import { useTripFrame } from "@/lib/use-trip-frame";

/**
 * On the open road between stops nothing but the map is on screen, so readers
 * think the page has ended. This pill says "keep scrolling" and names the next stop.
 * Set straight on the DOM each frame; React renders once.
 */
export function ScrollCue() {
  const el = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLSpanElement>(null);
  const shown = useRef(-1);

  const onTrip = useCallback((trip: number) => {
    const node = el.current;
    if (!node) return;
    const i = Math.floor(Math.max(0, trip));
    const d = trip - i;
    // The hero's own cue covers the start; past the last stop there is nowhere to go.
    const on = trip > 0.05 && i < LAST_STOP && d > 0.06 && d < 0.94;
    node.dataset.on = on ? "true" : "false";
    if (on && shown.current !== i && next.current) {
      shown.current = i;
      const c = CHAPTERS[i + 1];
      next.current.textContent = `Stop ${String(i + 1).padStart(2, "0")} · ${c.label}`;
    }
  }, []);
  useTripFrame(onTrip);

  return (
    <div ref={el} aria-hidden data-on="false" className="scroll-cue pointer-events-none fixed inset-x-0 bottom-[4.6rem] z-30 flex justify-center px-4">
      <p className="flex items-center gap-2.5 rounded-full bg-paper py-2 pl-2 pr-4 text-ink shadow-[0_18px_40px_-18px_rgb(31_28_25/0.8)]">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent">
          <ChevronDown size={16} strokeWidth={2} className="motion-safe:animate-[cue-bob_1.2s_ease-in-out_infinite]" />
        </span>
        <span className="leading-tight">
          <span className="block font-mono text-[0.56rem] uppercase tracking-[0.16em] text-ink/60">Keep scrolling to drive</span>
          <span ref={next} className="block text-[0.82rem] font-medium">
            Next stop
          </span>
        </span>
      </p>
    </div>
  );
}
