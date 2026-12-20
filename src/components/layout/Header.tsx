"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { CHAPTERS } from "@/lib/chapters";
import { profile } from "@/content/site";
import ride from "@/content/ride-summary.json";
import { clockLabel, phaseLabel } from "@/lib/daytime";
import { useActiveChapter } from "@/lib/use-active-chapter";
import { useTripFrame } from "@/lib/use-trip-frame";
import { AutoGlyph } from "@/components/ui/AutoGlyph";

const NAV = [
  { href: "#about", label: "The ride", match: [0, 1, 2] },
  { href: "#projects", label: "Projects", match: [3, 4, 5, 6] },
  { href: "#contact", label: "Contact", match: [7, 8, 9] },
];

const [first, ...rest] = profile.name.split(" ");

export function Header() {
  const [open, setOpen] = useState(false);
  const active = useActiveChapter();
  const toggle = useRef<HTMLButtonElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const rider = useRef<HTMLSpanElement>(null);
  const at = NAV.findIndex((n) => n.match.includes(active));

  // The auto drives to the active nav item: slide, wheels spinning, facing the way it goes.
  useLayoutEffect(() => {
    const el = rider.current;
    if (!el) return;
    let timer = 0;
    let from = Number(el.dataset.at ?? -1);
    const place = (animate: boolean) => {
      const link = links.current[at];
      if (!link) return void (el.style.opacity = "0");
      el.style.opacity = "1";
      el.style.width = `${link.offsetWidth}px`;
      el.style.transform = `translateX(${link.offsetLeft}px)`;
      if (animate && from >= 0 && from !== at) {
        el.dataset.dir = at < from ? "left" : "right";
        el.toggleAttribute("data-moving", true);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => el.removeAttribute("data-moving"), 750);
      }
      el.dataset.at = String(at);
      from = at;
    };
    place(true);
    const onResize = () => place(false);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
    };
  }, [at]);

  const onTrip = useCallback((trip: number) => {
    if (clock.current) clock.current.textContent = `${clockLabel(trip)} · ${phaseLabel(trip)}`;
  }, []);
  useTripFrame(onTrip);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40">
      <div className="flex items-start justify-between gap-2.5 px-3 pt-3 sm:gap-4 sm:px-4 sm:pt-4 md:px-8 md:pt-5">
        <a href="#hero" className="pill pointer-events-auto flex min-h-11 min-w-0 max-w-full flex-col justify-center rounded-full px-4 py-1.5 sm:rounded-2xl sm:py-2" aria-label={`${profile.name}, back to the start`}>
          <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-none">
            <span className="text-xs font-medium uppercase tracking-[0.14em] sm:text-sm">{first}</span>
            <span className="font-serif text-lg italic sm:text-xl">{rest.join(" ")}</span>
            <span className="font-mono text-[0.56rem] uppercase tracking-[0.14em] text-mute sm:ml-1 sm:text-[0.6rem] sm:tracking-[0.16em]">/ {ride.stops[active]?.area ?? "Patna"}</span>
          </span>
          {/* Phones: the route bar at the bottom already says which stop you're at. */}
          <span className="mt-1 hidden truncate font-mono sm:block text-[0.56rem] uppercase tracking-[0.14em] text-mute sm:text-[0.6rem] sm:tracking-[0.16em]">
            <span ref={clock}>06:10 AM · Sunrise</span> · Stop {String(active).padStart(2, "0")}/09
          </span>
        </a>
        <nav aria-label="Primary" className="pill pointer-events-auto relative hidden items-center gap-1 rounded-full p-1 md:flex">
          {/* The active marker: a dark pill with the auto in it, driving between items. */}
          <span ref={rider} aria-hidden className="nav-rider absolute left-0 top-1 h-9 rounded-full bg-paper opacity-0">
            <AutoGlyph className="nav-rider-auto absolute left-1.5 top-1/2 h-6 w-9 -translate-y-1/2" />
          </span>
          {NAV.map((n, k) => {
            const on = k === at;
            return (
              <a
                key={n.href}
                ref={(el) => {
                  links.current[k] = el;
                }}
                href={n.href}
                aria-current={on ? "true" : undefined}
                className={`relative flex h-9 items-center gap-2 rounded-full pl-3 pr-4 font-mono text-[0.68rem] uppercase tracking-[0.16em] transition-colors duration-500 ${
                  on ? "text-ink" : "text-silver hover:bg-paper/10"
                }`}
              >
                {/* Room for the auto; a stop dot where it isn't. */}
                <span aria-hidden className="flex w-8 justify-center">
                  <span className={`h-1.5 w-1.5 rounded-full border border-current transition-opacity duration-300 ${on ? "opacity-0" : "opacity-60"}`} />
                </span>
                {n.label}
              </a>
            );
          })}
          <span aria-hidden className="mx-1 h-5 w-px bg-paper/15" />
          <a
            className="flex h-9 items-center rounded-full bg-auto px-4 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-paper transition-colors hover:bg-accent hover:text-ink"
            href={profile.resumeUrl}
            download
          >
            Resume
          </a>
        </nav>
        <button
          ref={toggle}
          type="button"
          className="pill pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Chapters" className="pointer-events-auto fixed inset-0 -z-10 overflow-y-auto bg-ink px-6 pb-10 pt-24 md:hidden">
          <ol className="divide-y divide-line border-y border-line">
            {CHAPTERS.map((c, i) => (
              <li key={c.id}>
                <a
                  href={`#${c.id}`}
                  onClick={() => setOpen(false)}
                  aria-current={i === active ? "true" : undefined}
                  className={`flex items-baseline gap-4 py-4 text-lg ${i === active ? "text-paper" : "text-mute"}`}
                >
                  {i === active ? (
                    <AutoGlyph className="h-4 w-6 self-center" />
                  ) : (
                    <span className="w-6 font-mono text-xs text-accent">{String(i).padStart(2, "0")}</span>
                  )}
                  {c.label}
                </a>
              </li>
            ))}
          </ol>
          <a href={profile.resumeUrl} download className="mt-8 inline-block text-sm text-paper underline underline-offset-4">
            Download resume
          </a>
        </nav>
      )}
    </header>
  );
}
