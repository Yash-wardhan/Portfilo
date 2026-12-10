"use client";

import { useEffect, useRef, useState } from "react";
import { onBoarded } from "@/lib/scene-store";

/**
 * Text that writes itself out, like a reply being generated: a few "thinking"
 * dots, then the words stream in with a caret. Starts once the opening screen
 * has gone. Screen readers get the whole line at once.
 */
export function TypeStream({ text, delay = 350, speed = 22 }: { text: string; delay?: number; speed?: number }) {
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<"wait" | "think" | "stream" | "done">("wait");
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
    const off = onBoarded(() => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setShown(text.length);
        setPhase("done");
        return;
      }
      later(() => setPhase("think"), delay);
      later(() => {
        setPhase("stream");
        let i = 0;
        const id = window.setInterval(() => {
          // Stream a word-ish chunk at a time, like tokens.
          i = Math.min(text.length, i + 1 + Math.floor(Math.random() * 3));
          setShown(i);
          if (i >= text.length) {
            window.clearInterval(id);
            setPhase("done");
          }
        }, speed);
        timers.current.push(id);
      }, delay + 900);
    });
    const list = timers.current;
    return () => {
      off();
      list.forEach((id) => {
        window.clearTimeout(id);
        window.clearInterval(id);
      });
    };
  }, [text, delay, speed]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="relative block">
        {/* Holds the bubble's final size so nothing below jumps. */}
        <span className="invisible block">{text}</span>
        <span className="absolute inset-0 block">
          {phase === "think" || phase === "wait" ? (
            <span className={`ai-dots ${phase === "wait" ? "opacity-0" : ""}`}>
              <i />
              <i />
              <i />
            </span>
          ) : (
            <>
              {text.slice(0, shown)}
              {phase === "stream" && <span className="ai-caret" />}
            </>
          )}
        </span>
      </span>
    </>
  );
}
