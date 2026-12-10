"use client";

import { formatCoords, patnaPlaces, realPlaces } from "@/content/places";
import { useActiveChapter } from "@/lib/use-active-chapter";

/**
 * Map caption naming the place the camera is looking at, set vertically in the
 * left-hand gutter (large screens only) so it never sits over content.
 */
export function WorldCaption({ world }: { world: "patna" | "real" }) {
  const active = useActiveChapter();
  const list = world === "real" ? realPlaces : patnaPlaces;
  const place = list[active] ?? list[0];
  const area = "area" in place && place.area !== "Patna" && !place.name.includes(place.area) ? place.area : null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed bottom-20 left-5 z-20 hidden rotate-180 items-center gap-3 [writing-mode:vertical-rl] lg:flex"
    >
      <span key={place.name} className="text-xs text-silver motion-safe:animate-[caption-in_0.6s_ease-out]">
        {place.name}
        {area && <span className="text-mute"> · {area}</span>}
      </span>
      <span aria-hidden className="h-6 w-px bg-paper/25" />
      <span className="font-mono text-[0.62rem] tracking-[0.12em] text-mute/80">{formatCoords(place.lat, place.lon)}</span>
    </div>
  );
}
