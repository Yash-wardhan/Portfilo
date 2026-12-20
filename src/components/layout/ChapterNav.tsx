"use client";

import { useCallback, useRef } from "react";
import { CHAPTERS } from "@/lib/chapters";
import { LAST_STOP } from "@/lib/daytime";
import { useActiveChapter } from "@/lib/use-active-chapter";
import { useTripFrame } from "@/lib/use-trip-frame";

/**
 * The route bar: every chapter is a stop on one line, and a little auto
 * moves along it as you scroll. Stops are links; labels show on hover and focus.
 */
export function ChapterNav() {
  const active = useActiveChapter();
  const marker = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);

  const onTrip = useCallback((trip: number) => {
    const p = `${(Math.min(trip, LAST_STOP) / LAST_STOP) * 100}%`;
    if (marker.current) marker.current.style.left = p;
    if (fill.current) fill.current.style.width = p;
  }, []);
  useTripFrame(onTrip);

  return (
    <nav
      aria-label="Chapters"
      className="route-bar fixed bottom-4 left-1/2 z-30 flex h-12 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-paper pl-4 pr-3.5 text-ink shadow-[0_18px_40px_-18px_rgb(31_28_25/0.8)] sm:gap-4 sm:pl-5 sm:pr-6"
    >
      <span className="w-[4.6rem] shrink-0 truncate font-mono text-[0.58rem] uppercase tracking-[0.12em] text-ink/70 sm:w-28 sm:text-[0.62rem] sm:tracking-[0.16em]">
        <span className="text-accent">{String(active).padStart(2, "0")}</span> {CHAPTERS[active].label}
      </span>
      <div className="relative w-[min(56vw,30rem)] sm:w-[min(62vw,30rem)]">
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ink/25" />
        <span ref={fill} aria-hidden className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-accent" />
        <ol className="relative flex items-center justify-between">
          {CHAPTERS.map((c, i) => {
            const on = i === active;
            return (
              <li key={c.id}>
                <a
                  href={`#${c.id}`}
                  aria-current={on ? "true" : undefined}
                  className="group relative flex h-8 w-4 items-center justify-center sm:w-6"
                >
                  <span
                    className={`block rounded-full border border-ink/70 transition-all duration-300 ${
                      on ? "h-3 w-3 bg-accent" : i < active ? "h-2 w-2 bg-ink" : "h-2 w-2 bg-paper"
                    }`}
                  />
                  <span className="pointer-events-none absolute bottom-full mb-2 whitespace-nowrap rounded-full bg-paper px-2.5 py-1 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-ink opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    {String(i).padStart(2, "0")} {c.label}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
        {/* The auto, riding the line. */}
        <span ref={marker} aria-hidden className="pointer-events-none absolute -top-3 -translate-x-1/2">
          <svg width="22" height="16" viewBox="0 0 22 16">
            <rect x="2" y="1" width="16" height="3" rx="1" fill="#2b2a28" />
            <path d="M3 4h13l3 3v4H3z" fill="#f2c14a" stroke="#1f1c19" strokeWidth="1" />
            <circle cx="6" cy="12.5" r="2" fill="#1f1c19" />
            <circle cx="16" cy="12.5" r="2" fill="#1f1c19" />
          </svg>
        </span>
      </div>
    </nav>
  );
}
