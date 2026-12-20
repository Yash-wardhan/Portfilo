"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Swatches that re-colour the hero: the colours themselves live in globals.css
 * (#hero[data-theme=…]). The choice is kept for the next visit.
 */

/** Night Shift first: it is the default (also set on the section in Hero.tsx, so the server HTML matches). */
const THEMES = [
  { id: "night", name: "Night Shift", bg: "#14161b", dot: "#f2c14a" },
  { id: "sunrise", name: "Sunrise", bg: "#f6f1e6", dot: "#b54a24" },
  { id: "yellow", name: "Dev Yellow", bg: "#f7c934", dot: "#16130f" },
  { id: "terminal", name: "Terminal", bg: "#0c130f", dot: "#3ddc84" },
] as const;
type ThemeId = (typeof THEMES)[number]["id"];

const KEY = "hero-theme";
const DEFAULT: ThemeId = "night";
const isTheme = (x: unknown): x is ThemeId => THEMES.some((t) => t.id === x);

// The chosen theme, read once from localStorage (if allowed) and kept in memory.
let chosen: ThemeId | null = null;
const listeners = new Set<() => void>();
const getTheme = (): ThemeId => {
  if (chosen === null) {
    try {
      const saved = localStorage.getItem(KEY);
      chosen = isTheme(saved) ? saved : DEFAULT;
    } catch {
      chosen = DEFAULT;
    }
  }
  return chosen;
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
function setTheme(id: ThemeId) {
  chosen = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {}
  listeners.forEach((l) => l());
}

export function HeroThemePicker() {
  const root = useRef<HTMLDivElement>(null);
  // Server render: the default; the saved choice applies on hydration, under the opening screen.
  const theme = useSyncExternalStore(subscribe, getTheme, () => DEFAULT);

  useEffect(() => {
    const hero = root.current?.closest<HTMLElement>("#hero");
    if (!hero) return;
    // Sunrise has no rule of its own: it is the base #hero palette.
    hero.dataset.theme = theme;
  }, [theme]);

  const current = THEMES.find((t) => t.id === theme)!;

  return (
    // Hidden on phones: the bottom of the hero belongs to the scroll cue there. The saved theme still applies.
    <div ref={root} className="mt-4 hidden items-center gap-3 sm:mt-6 sm:flex">
      <span className="font-mono text-[0.58rem] uppercase tracking-[0.16em] text-mute sm:text-[0.6rem] sm:tracking-[0.18em]">
        Paint the auto · <span className="text-paper">{current.name}</span>
      </span>
      <div role="radiogroup" aria-label="Hero colour theme" className="flex items-center gap-2">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={t.id === theme}
            aria-label={t.name}
            title={t.name}
            onClick={() => setTheme(t.id)}
            className="theme-swatch"
            style={{ background: t.bg }}
          >
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: t.dot }} />
          </button>
        ))}
      </div>
    </div>
  );
}
