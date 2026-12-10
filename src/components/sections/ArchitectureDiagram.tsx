"use client";

import { useEffect, useState } from "react";
import { architecture } from "@/content/site";
import { setArchLayer } from "@/lib/scene-store";

const { nodes, edges } = architecture;
const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

/**
 * Interactive system diagram. Nodes are real buttons; edges are an SVG drawn
 * underneath. Selecting a node highlights its connections, opens its notes,
 * and outlines the matching floor of the 3D model.
 */
export function ArchitectureDiagram() {
  const [selected, setSelected] = useState("api");
  const node = byId[selected];

  useEffect(() => {
    setArchLayer(node.layer);
    return () => setArchLayer(-1);
  }, [node.layer]);

  const connected = new Set(
    edges.flatMap(([a, b]) => (a === selected ? [b] : b === selected ? [a] : [])),
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:gap-10">
      {/* Diagram (tablet and up) */}
      <div className="relative hidden aspect-[16/9] rounded-lg border border-line bg-graphite/70 md:block">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {edges.map(([a, b]) => {
            const on = a === selected || b === selected;
            return (
              <line
                key={`${a}-${b}`}
                x1={byId[a].x}
                y1={byId[a].y}
                x2={byId[b].x}
                y2={byId[b].y}
                vectorEffect="non-scaling-stroke"
                stroke={on ? "#b54a24" : "rgb(31 28 25 / 0.2)"}
                strokeWidth={on ? 1.25 : 1}
                strokeDasharray={on ? "4 4" : undefined}
                className={on ? "motion-safe-anim [animation:dash-flow_1.2s_linear_infinite]" : undefined}
              />
            );
          })}
        </svg>
        {nodes.map((n) => {
          const on = n.id === selected;
          const near = connected.has(n.id);
          return (
            <button
              key={n.id}
              type="button"
              aria-pressed={on}
              onClick={() => setSelected(n.id)}
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
              className={`absolute w-[19%] -translate-x-1/2 -translate-y-1/2 rounded-md border px-3 py-2.5 text-left transition-colors duration-200 ${
                on
                  ? "border-accent bg-ink text-paper"
                  : near
                    ? "border-paper/35 bg-ink text-paper hover:border-paper/70"
                    : "border-line bg-ink text-mute hover:border-paper/50 hover:text-paper"
              }`}
            >
              <span className="block text-sm font-medium leading-tight">{n.label}</span>
              <span className="mt-1 block truncate font-mono text-[0.62rem] text-mute">{n.tech}</span>
            </button>
          );
        })}
      </div>

      {/* Component list (phones) */}
      <ul className="grid grid-cols-2 gap-2 md:hidden">
        {nodes.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              aria-pressed={n.id === selected}
              onClick={() => setSelected(n.id)}
              className={`h-full w-full rounded-md border px-3 py-3 text-left text-sm ${
                n.id === selected ? "border-accent text-paper" : "border-line text-mute"
              }`}
            >
              {n.label}
            </button>
          </li>
        ))}
      </ul>

      <div aria-live="polite" className="rounded-lg border border-line bg-graphite/80 p-6 md:p-7">
        <p className="eyebrow">Component</p>
        <h3 className="mt-3 text-xl font-medium">{node.label}</h3>
        <p className="mt-1 font-mono text-xs text-accent">{node.tech}</p>
        <p className="mt-4 text-sm leading-relaxed text-silver">{node.body}</p>
        <ul className="mt-5 space-y-2 border-t border-line pt-5 text-sm text-mute">
          {node.points.map((pt) => (
            <li key={pt} className="grid grid-cols-[1rem_1fr]">
              <span aria-hidden className="mt-[0.6em] h-px w-2 bg-paper/40" />
              {pt}
            </li>
          ))}
        </ul>
        {connected.size > 0 && (
          <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-mute">
            Talks to:{" "}
            {[...connected].map((id, i) => (
              <span key={id}>
                {i > 0 && ", "}
                <button type="button" className="text-silver underline decoration-paper/30 underline-offset-4 hover:text-accent" onClick={() => setSelected(id)}>
                  {byId[id].label}
                </button>
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}
