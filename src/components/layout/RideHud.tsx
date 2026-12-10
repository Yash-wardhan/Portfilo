"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ride from "@/content/ride-summary.json";
import {
  arrived,
  FAREWELL,
  GREETING,
  SPEAKERS,
  TALK,
  type Speaker,
} from "@/content/ride-talk";
import { clockLabel, LAST_STOP } from "@/lib/daytime";
import { ease, moveAt, splits, TALK_HOLD } from "@/components/map/ride";
import { useTripFrame } from "@/lib/use-trip-frame";

/**
 * The ride panel, top right: the auto (or the plane) in its live state, what
 * the driver says, and the stages to the next stop. It opens up while you
 * travel and folds down to a small status while you read a stop's chapter.
 */

type Mode =
  | "start"
  | "park"
  | "talk"
  | "drive"
  | "break"
  | "board"
  | "fly"
  | "land"
  | "end";
type View = {
  mode: Mode;
  stop: number;
  leg: number;
  seg: number;
  open: boolean;
};

const SPLITS = ride.legs.map((l) => splits(l.segs));
const LAST_LEG = ride.legs.length - 1;

const km = (m: number) =>
  m >= 100_000
    ? `${Math.round(m / 1000).toLocaleString("en-IN")} km`
    : m >= 1000
      ? `${(m / 1000).toFixed(1)} km`
      : `${Math.round(m / 10) * 10} m`;
const FOOD: Record<string, string> = {
  litti: "Litti chokha",
  vadapav: "Vada pav",
  college: "D. Y. Patil gate",
};
const two = (n: number) => String(n).padStart(2, "0");
const speakerAt = (stop: number): Speaker =>
  ride.stops[stop]?.area === "Patna" ? "patna" : "pune";

function viewAt(trip: number, wide: boolean): View & { u: number } {
  if (trip >= LAST_STOP - 0.02)
    return {
      mode: "end",
      stop: LAST_STOP,
      leg: LAST_LEG,
      seg: 0,
      open: false,
      u: 0,
    };
  const i = Math.min(LAST_LEG, Math.floor(Math.max(0, trip)));
  const d = Math.max(0, trip) - i;
  if (d < 0.02 || d > 0.98) {
    const stop = d < 0.02 ? i : i + 1;
    const start = stop === 0;
    return {
      mode: start ? "start" : "park",
      stop,
      leg: Math.min(LAST_LEG, stop),
      seg: 0,
      open: start && wide,
      u: 0,
    };
  }
  // Engine on, driver talking: the auto waits for you to read before it goes.
  if (d < TALK_HOLD)
    return { mode: "talk", stop: i, leg: i, seg: 0, open: true, u: 0 };
  const m = moveAt(d);
  const w = SPLITS[i];
  let j = 0;
  while (j < w.length - 2 && m > w[j + 1]) j++;
  const u = Math.min(1, Math.max(0, (m - w[j]) / (w[j + 1] - w[j])));
  const kind = ride.legs[i].segs[j].mode;
  const fly = kind === "fly";
  const mode: Mode =
    kind === "break"
      ? "break"
      : !fly
        ? "drive"
        : u < 0.04
          ? "board"
          : u > 0.96
            ? "land"
            : "fly";
  return { mode, stop: i, leg: i, seg: j, open: true, u };
}

const STATUS: Record<Mode, string> = {
  start: "Waiting for you",
  park: "Parked",
  talk: "Engine on",
  drive: "On the road",
  break: "Snack break",
  board: "Boarding",
  fly: "In the air",
  land: "Landed",
  end: "Ride over",
};

export function RideHud() {
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (!desktop) return null;
  return <RideHudPanel />;
}

function RideHudPanel() {
  const [view, setView] = useState<View>({
    mode: "start",
    stop: 0,
    leg: 0,
    seg: 0,
    open: true,
  });
  const root = useRef<HTMLDivElement>(null);
  const fills = useRef<(HTMLSpanElement | null)[]>([]);
  const left = useRef<HTMLSpanElement>(null);
  const plane = useRef<SVGGElement>(null);

  const onTrip = useCallback((trip: number) => {
    const v = viewAt(trip, window.innerWidth >= 768);
    const leg = ride.legs[v.leg];
    const moving =
      v.mode !== "start" &&
      v.mode !== "park" &&
      v.mode !== "talk" &&
      v.mode !== "end";
    // Progress of each stage of the leg, and what's left of the whole leg.
    let rest = 0;
    leg.segs.forEach((s, k) => {
      const f = !moving || k > v.seg ? 0 : k < v.seg ? 1 : ease(v.u);
      const el = fills.current[k];
      if (el) el.style.transform = `scaleX(${f})`;
      rest += s.distance * (1 - f);
    });
    if (left.current)
      left.current.textContent =
        v.mode === "end"
          ? ""
          : moving
            ? `${km(rest)} to go`
            : `Next stop · ${km(rest)}`;
    if (plane.current) {
      const e =
        v.mode === "fly" || v.mode === "board" || v.mode === "land"
          ? ease(v.u)
          : 0;
      // Along the arc in the pass (quadratic from (18,31) over (75,-1) to (132,31)), nose on the tangent.
      const x = 18 + 114 * e,
        y = 31 - 64 * e * (1 - e);
      const tilt = (Math.atan2(-64 * (1 - 2 * e), 114) * 180) / Math.PI;
      plane.current.setAttribute(
        "transform",
        `translate(${x} ${y}) rotate(${tilt}) scale(1.1)`,
      );
    }
    setView((p) =>
      p.mode === v.mode &&
      p.stop === v.stop &&
      p.leg === v.leg &&
      p.seg === v.seg &&
      p.open === v.open
        ? p
        : { mode: v.mode, stop: v.stop, leg: v.leg, seg: v.seg, open: v.open },
    );
  }, []);
  useTripFrame(onTrip);

  const { mode, stop, leg: li, seg: sj, open } = view;
  const leg = ride.legs[li];
  const seg = leg.segs[sj];
  const air = mode === "board" || mode === "fly" || mode === "land";

  const food = leg.segs.find((s) => s.mode === "break")?.food ?? "litti";
  const headline =
    mode === "break"
      ? FOOD[food]
      : mode === "drive" || mode === "fly" || mode === "talk"
        ? `→ ${seg.to}`
        : mode === "board"
          ? "Patna Airport"
          : mode === "land"
            ? "Pune Airport"
            : ride.stops[stop].name;
  const label =
    mode === "park"
      ? `Parked · Stop ${two(stop)}`
      : mode === "end"
        ? "Ride over · 21:00"
        : mode === "break" && food === "college"
          ? "At the college gate"
          : STATUS[mode];

  const line =
    mode === "start"
      ? GREETING
      : mode === "end"
        ? { by: "pune" as Speaker, text: FAREWELL }
        : mode === "park"
          ? { by: speakerAt(stop), text: arrived(ride.stops[stop].name) }
          : mode === "land"
            ? TALK[li][sj + 1]
            : TALK[li][sj];
  const who = SPEAKERS[line.by];

  return (
    <aside
      aria-hidden
      className={`hero-hide pointer-events-none fixed right-3 top-[5.6rem] z-30 md:right-8 md:top-[5.5rem] transition-[width] duration-500 ease-out ${open ? "w-[min(19.5rem,calc(100vw-1.5rem))]" : "w-[15rem]"}`}
    >
      <div
        ref={root}
        data-state={mode}
        data-food={food}
        className="ride-hud pill rounded-[1.4rem] p-2"
      >
        <div className="flex items-center gap-3">
          <div className="hud-stage relative h-14 w-24 shrink-0 overflow-hidden rounded-2xl">
            <span className="hud-road" />
            <span className="hud-clouds" />
            <AutoArt />
            <PlaneArt />
            <FoodArt food={food} />
          </div>
          <div className="min-w-0 pr-2">
            <p className="flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.16em] text-mute">
              <span className="hud-dot relative inline-flex h-1.5 w-1.5 rounded-full" />
              {label}
            </p>
            <p
              key={headline}
              className="hud-in truncate font-serif text-[1.05rem] italic leading-tight"
            >
              {headline}
            </p>
            <p className="font-mono text-[0.58rem] uppercase tracking-[0.16em] text-mute">
              <span ref={left}>{km(leg.distance)} to go</span>
            </p>
          </div>
        </div>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
        >
          <div className="min-h-0 overflow-hidden">
            {/* What the driver says. */}
            <div
              key={line.text}
              className="hud-bubble relative mt-3 rounded-2xl bg-paper px-3.5 pb-3 pt-2.5 text-ink"
            >
              <p className="font-mono text-[0.56rem] uppercase tracking-[0.16em] text-ink/55">
                {who.name} · {who.role}
              </p>
              <p className="mt-1 text-[0.9rem] leading-snug">{line.text}</p>
              {line.en && (
                <p className="mt-1 font-serif text-[0.82rem] italic leading-snug text-ink/60">
                  {line.en}
                </p>
              )}
            </div>

            {/* The flight, as a boarding pass. */}
            {leg.fly && (
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-500 ${air ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
              >
                <div className="min-h-0 overflow-hidden">
                  <BoardingPass leg={li} planeRef={plane} />
                </div>
              </div>
            )}

            {/* Stages to the next stop. */}
            <div className={air ? "max-md:hidden" : undefined}>
              <p className="mt-3 px-1 font-mono text-[0.56rem] uppercase tracking-[0.16em] text-mute">
                Next stop · {two(li + 1)} {ride.stops[li + 1]?.name}
              </p>
              <ol className="mt-1.5 space-y-1.5 px-1 pb-1">
                {leg.segs.map((s, k) => {
                  const now = (mode === "drive" || air) && k === sj;
                  return (
                    <li
                      key={k}
                      className={`flex items-center gap-2 ${now ? "" : "text-mute"}`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${now ? "bg-auto text-paper" : "bg-paper/8"}`}
                      >
                        {s.mode === "fly" ? (
                          <PlaneIcon />
                        ) : s.mode === "break" && s.food === "college" ? (
                          <CapIcon />
                        ) : s.mode === "break" ? (
                          <BowlIcon />
                        ) : (
                          <AutoIcon />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2 text-[0.78rem]">
                          <span className="truncate">
                            {s.mode === "break" && s.food === "college"
                              ? "Stop at the college gate"
                              : s.mode === "break"
                                ? `Eat ${FOOD[s.food ?? "litti"].toLowerCase()}`
                                : s.to}
                          </span>
                          <span className="shrink-0 font-mono text-[0.58rem] uppercase tracking-[0.12em] text-mute">
                            {s.mode === "fly"
                              ? `Flight · ${km(s.distance)}`
                              : s.mode === "break" && s.food === "college"
                                ? "Stop · 2 min"
                                : s.mode === "break"
                                  ? "Break · 10 min"
                                  : `Auto · ${km(s.distance)}`}
                          </span>
                        </span>
                        <span className="mt-1 block h-[3px] overflow-hidden rounded-full bg-paper/10">
                          <span
                            ref={(el) => {
                              fills.current[k] = el;
                            }}
                            className="block h-full origin-left rounded-full bg-accent"
                            style={{ transform: "scaleX(0)" }}
                          />
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function BoardingPass({
  leg,
  planeRef,
}: {
  leg: number;
  planeRef: React.RefObject<SVGGElement | null>;
}) {
  const segs = ride.legs[leg].segs;
  const j = segs.findIndex((s) => s.mode === "fly");
  const w = SPLITS[leg];
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-[#fbf8f1]">
      <div className="hud-sky relative h-[4.6rem]">
        <span className="hud-clouds" />
        <svg
          viewBox="0 0 150 40"
          className="absolute inset-0 h-full w-full"
          aria-hidden
        >
          <path
            d="M18 31 Q75 -1 132 31"
            fill="none"
            stroke="#fbf8f1"
            strokeWidth="0.8"
            strokeDasharray="2.5 2.5"
          />
          <circle cx="18" cy="31" r="1.6" fill="#fbf8f1" />
          <circle cx="132" cy="31" r="1.6" fill="#fbf8f1" />
          <g ref={planeRef} transform="translate(18 31)">
            <path
              d="M-6 0.2 L5 -0.6 Q7.5 -0.5 7.5 0 Q7.5 0.5 5 0.6 L-6 0.6 Z M-1 -0.4 L-4 -4.5 L-2.4 -4.5 L2.2 -0.5 Z M-1 0.5 L-3 3.2 L-1.6 3.2 L2 0.6 Z M-6 0.2 L-7.4 -2.6 L-6.3 -2.6 L-4.4 0 Z"
              fill="#fbf8f1"
              stroke="#25211e"
              strokeWidth="0.35"
            />
          </g>
        </svg>
        <span className="absolute left-3 top-2 font-mono text-[0.52rem] uppercase tracking-[0.2em] text-[#fbf8f1]">
          Boarding pass · YW 909
        </span>
      </div>
      <div className="flex items-end justify-between whitespace-nowrap px-3 pb-2.5 pt-2 font-mono text-[0.52rem] uppercase tracking-[0.14em] text-mute">
        <span>
          <span className="block text-lg leading-none tracking-normal text-paper">
            PAT
          </span>
          Patna · {clockLabel(leg + w[j])}
        </span>
        <span className="text-center">
          Seat 9A
          <br />
          {km(segs[j].distance)}
        </span>
        <span className="text-right">
          <span className="block text-lg leading-none tracking-normal text-paper">
            PNQ
          </span>
          Pune · {clockLabel(leg + w[j + 1])}
        </span>
      </div>
    </div>
  );
}

/** Side view of the auto, facing right. Wheels spin and the body bobs while driving. */
function AutoArt() {
  return (
    <svg
      viewBox="0 0 120 80"
      className="hud-auto absolute inset-x-0 bottom-0 mx-auto h-full w-full"
      aria-hidden
    >
      <g
        className="hud-speed"
        stroke="#25211e"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M2 34 h10" />
        <path d="M0 44 h8" />
        <path d="M4 54 h9" />
      </g>
      <ellipse cx="62" cy="73" rx="44" ry="3.5" fill="#000" opacity="0.18" />
      <g className="hud-body">
        <path
          d="M18 40 C18 20 28 13 44 13 L80 13 C88 13 92 17 94 23 L100 44 L18 44 Z"
          fill="#25211e"
        />
        <path d="M30 21 H64 V42 H30 Z" fill="#f6efe2" />
        <path d="M70 21 H84 L90 42 H70 Z" fill="#bcd7e6" />
        <circle cx="46" cy="29" r="4.2" fill="#25211e" />
        <path d="M39 42 C39 35 53 35 53 42 Z" fill="#b54a24" />
        <circle cx="79" cy="29" r="3.6" fill="#25211e" />
        <path
          d="M12 44 H104 Q109 44 109 49 V57 Q109 62 104 62 H15 Q11 62 11 58 V48 Q11 44 12 44 Z"
          fill="#f2c14a"
          stroke="#25211e"
          strokeWidth="1.6"
        />
        <path d="M12 52 H108" stroke="#3e7d4f" strokeWidth="3" />
        <circle
          cx="106"
          cy="48"
          r="2.4"
          fill="#fff8dc"
          stroke="#25211e"
          strokeWidth="1"
        />
      </g>
      <g className="hud-wheel" style={{ transformOrigin: "32px 64px" }}>
        <circle cx="32" cy="64" r="9" fill="#25211e" />
        <path d="M32 57 V71 M25 64 H39" stroke="#8a8279" strokeWidth="1.6" />
      </g>
      <g className="hud-wheel" style={{ transformOrigin: "94px 65px" }}>
        <circle cx="94" cy="65" r="8" fill="#25211e" />
        <path d="M94 59 V71 M88 65 H100" stroke="#8a8279" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

function PlaneArt() {
  return (
    <svg
      viewBox="0 0 120 80"
      className="hud-plane absolute inset-0 h-full w-full"
      aria-hidden
    >
      <g transform="translate(60 40) scale(4.4)">
        <path
          d="M-6 0.2 L5 -0.6 Q7.5 -0.5 7.5 0 Q7.5 0.5 5 0.6 L-6 0.6 Z M-1 -0.4 L-4 -4.5 L-2.4 -4.5 L2.2 -0.5 Z M-1 0.5 L-3 3.2 L-1.6 3.2 L2 0.6 Z M-6 0.2 L-7.4 -2.6 L-6.3 -2.6 L-4.4 0 Z"
          fill="#fbf8f1"
          stroke="#25211e"
          strokeWidth="0.3"
        />
      </g>
    </svg>
  );
}

function AutoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
      <path d="M4 15 C4 8 7 6 10 6 H16 L19 12 V15 Z" fill="currentColor" />
      <circle cx="7" cy="17" r="2" fill="currentColor" />
      <circle cx="18" cy="17" r="2" fill="currentColor" />
    </svg>
  );
}

/** The snack, with steam rising: litti chokha in Patna, vada pav in Pune. */
function FoodArt({ food }: { food: string }) {
  return (
    <svg
      viewBox="0 0 120 80"
      className="hud-food absolute inset-0 h-full w-full"
      aria-hidden
    >
      <g
        className="hud-steam"
        fill="none"
        stroke="#fbf8f1"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <path d="M48 30 q-4 -6 0 -11 q4 -5 0 -11" />
        <path d="M60 28 q-4 -6 0 -11 q4 -5 0 -11" />
        <path d="M72 30 q-4 -6 0 -11 q4 -5 0 -11" />
      </g>
      {food === "college" ? (
        <g stroke="#25211e" strokeWidth="1.6" strokeLinejoin="round">
          <path
            d="M60 24 L100 40 L60 56 L20 40 Z"
            fill="#25211e"
            stroke="#fbf8f1"
          />
          <path
            d="M38 48 V60 Q60 72 82 60 V48 L60 56 Z"
            fill="#25211e"
            stroke="#fbf8f1"
          />
          <path d="M96 42 V58" stroke="#f2c14a" strokeWidth="2.4" />
          <circle cx="96" cy="61" r="3.4" fill="#f2c14a" />
        </g>
      ) : food === "vadapav" ? (
        <g stroke="#25211e" strokeWidth="1.4">
          <ellipse cx="60" cy="68" rx="34" ry="5" fill="#f6efe2" />
          <path d="M33 60 Q33 66 40 66 H80 Q87 66 87 60 Z" fill="#d99a52" />
          <path d="M36 59 H84" stroke="#b5402a" strokeWidth="3" />
          <ellipse cx="60" cy="55" rx="23" ry="7" fill="#e3a83c" />
          <path d="M34 53 Q36 33 60 33 Q84 33 86 53 Z" fill="#e0a45c" />
          <path
            d="M44 42 q2 -1 4 0 M58 39 q2 -1 4 0 M70 43 q2 -1 4 0"
            stroke="#fbf8f1"
            strokeWidth="1.2"
          />
          <path
            d="M90 62 Q100 50 104 38"
            stroke="#3e7d4f"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g stroke="#25211e" strokeWidth="1.4">
          <ellipse cx="60" cy="64" rx="44" ry="10" fill="#d9d2c4" />
          <ellipse cx="60" cy="62" rx="38" ry="7.5" fill="#f6efe2" />
          <circle cx="42" cy="54" r="9" fill="#8a5a2b" />
          <circle cx="58" cy="52" r="9.5" fill="#7a4d24" />
          <path
            d="M39 51 l3 1 M55 48 l3 2 M44 57 l2 -1 M60 55 l3 -1"
            stroke="#3a2412"
            strokeWidth="1.6"
          />
          <path d="M68 60 Q70 46 80 46 Q91 46 93 60 Z" fill="#c8783a" />
          <circle cx="77" cy="52" r="1.2" fill="#3e7d4f" stroke="none" />
          <circle cx="84" cy="54" r="1.2" fill="#3e7d4f" stroke="none" />
          <path
            d="M24 60 Q30 54 36 58"
            stroke="#3e7d4f"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

function CapIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
      <path d="M12 4 1.5 9 12 14l10.5-5z" fill="currentColor" />
      <path
        d="M6 11.4V16c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8v-4.6L12 14.3z"
        fill="currentColor"
      />
    </svg>
  );
}

function BowlIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
      <path d="M3 12 H21 Q21 19 12 19 Q3 19 3 12 Z" fill="currentColor" />
      <path
        d="M9 9 q-1.5 -2 0 -4 M13 9 q-1.5 -2 0 -4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PlaneIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
      <path
        d="M21 12 L14 10.5 L9 3 H7 L9.5 10 L5 9.6 L3.5 7.5 H2 L3 12 L2 16.5 H3.5 L5 14.4 L9.5 14 L7 21 H9 L14 13.5 Z"
        fill="currentColor"
      />
    </svg>
  );
}
