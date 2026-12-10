"use client";

import { useEffect, useRef, useState } from "react";
import { ragStages } from "@/content/site";
import { setRagStage } from "@/lib/scene-store";

/**
 * The RAG pipeline as a row of selectable stages. The selection is mirrored
 * into the scene store so the 3D rail highlights the same stage.
 * Arrow keys move between stages (roving tabindex, tab pattern).
 */
export function RagDiagram() {
  const [stage, setStage] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    setRagStage(stage);
  }, [stage]);

  const onKey = (e: React.KeyboardEvent) => {
    const n = ragStages.length;
    let next = stage;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (stage + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (stage + n - 1) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    setStage(next);
    tabs.current[next]?.focus();
  };

  const current = ragStages[stage];

  return (
    <div>
      <div
        role="tablist"
        aria-label="RAG pipeline stages"
        onKeyDown={onKey}
        className="grid gap-2 md:grid-cols-6 md:gap-0"
      >
        {ragStages.map((s, i) => {
          const on = i === stage;
          const done = i < stage;
          return (
            <button
              key={s.short}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              role="tab"
              id={`rag-tab-${i}`}
              aria-selected={on}
              aria-controls="rag-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setStage(i)}
              className="group relative flex items-center gap-4 text-left md:block md:pr-4"
            >
              {/* connector + node */}
              <span className="relative flex h-10 w-4 shrink-0 items-center justify-center md:h-4 md:w-full md:justify-start" aria-hidden>
                <span
                  className={`absolute left-1/2 top-0 h-full w-px -translate-x-1/2 md:left-0 md:top-1/2 md:h-px md:w-full md:translate-x-0 md:-translate-y-1/2 ${
                    done || on ? "bg-accent/60" : "bg-paper/15"
                  }`}
                />
                <span
                  className={`relative h-2.5 w-2.5 rounded-full border transition-colors duration-300 ${
                    on ? "border-accent bg-accent" : done ? "border-accent/70 bg-ink" : "border-paper/40 bg-ink group-hover:border-paper"
                  }`}
                />
              </span>
              <span className="md:mt-4 md:block">
                <span className="mr-3 font-mono text-[0.68rem] text-mute md:mr-0 md:block">{String(i + 1).padStart(2, "0")}</span>
                <span
                  className={`text-sm font-medium transition-colors md:mt-1 md:block md:text-base ${
                    on ? "text-paper" : "text-mute group-hover:text-paper"
                  }`}
                >
                  {s.short}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="rag-panel"
        role="tabpanel"
        aria-labelledby={`rag-tab-${stage}`}
        tabIndex={0}
        className="mt-8 grid gap-6 rounded-lg border border-line bg-graphite/80 p-4 sm:p-6 md:mt-10 md:grid-cols-[1fr_18rem] md:gap-10 md:p-8"
      >
        <div>
          <h3 className="text-xl font-medium">{current.title}</h3>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-silver md:text-base">{current.body}</p>
        </div>
        <p className="self-end border-t border-line pt-4 font-mono text-xs leading-relaxed text-mute md:border-l md:border-t-0 md:pl-8 md:pt-0">
          {current.detail}
        </p>
      </div>
    </div>
  );
}
