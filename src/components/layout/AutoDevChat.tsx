"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, Volume2, VolumeX } from "lucide-react";
import { CHAPTERS } from "@/lib/chapters";
import { HORN, type HornMsg } from "@/content/autodev-talk";
import { honk, hornSound, onHonk, setHornSound, subscribeHornSound } from "@/lib/horn";
import { onBoarded } from "@/lib/scene-store";
import { useActiveChapter } from "@/lib/use-active-chapter";

/**
 * AutoDev AI, bottom left, on phones and desktop alike: at each new stop the horn goes "peep peep", the
 * driver "thinks" for a beat, and a message about that chapter streams in
 * like a generated reply. Folds to a small chip after a while; click it to
 * read the conversation again. Each stop speaks once per visit.
 */

type Msg = HornMsg & { id: number; n: number };
type Phase = "horn" | "think" | "stream" | "done";

const HOLD_OPEN_MS = 11000;
/** Phones have less room: fold sooner. */
const HOLD_OPEN_MS_PHONE = 6500;

export function AutoDevChat() {
  const active = useActiveChapter();
  const sound = useSyncExternalStore(subscribeHornSound, hornSound, () => false);
  const [boarded, setBoarded] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [phase, setPhase] = useState<Phase>("done");
  const [shown, setShown] = useState(0);
  const [open, setOpen] = useState(false);
  const [shake, setShake] = useState(0);
  const seen = useRef(new Set<string>());
  const hover = useRef(false);
  const list = useRef<HTMLOListElement>(null);
  const reduced = useRef(false);
  const phone = useRef(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    phone.current = window.matchMedia("(max-width: 767px)").matches;
    return onBoarded(() => setBoarded(true));
  }, []);
  useEffect(() => onHonk(() => setShake((n) => n + 1)), []);

  // A new stop: wait until the reader has settled on it, then honk and talk.
  useEffect(() => {
    if (!boarded) return;
    const id = CHAPTERS[active].id;
    const msg = HORN[id];
    if (!msg || seen.current.has(id)) return;
    const t = window.setTimeout(() => {
      seen.current.add(id);
      setMsgs((m) => [...m, { ...msg, id: Date.now(), n: active }].slice(-6));
      setShown(0);
      // Phones: never pop open over the card being read; the chip gets an unread badge instead.
      if (phone.current) setUnread((n) => n + 1);
      else setOpen(true);
      setPhase("horn");
      honk();
    }, 500);
    return () => window.clearTimeout(t);
  }, [active, boarded]);

  // horn → think → stream → done.
  const current = msgs[msgs.length - 1];
  useEffect(() => {
    if (!current) return;
    if (phase === "horn") {
      const t = window.setTimeout(() => setPhase(reduced.current ? "done" : "think"), 650);
      return () => window.clearTimeout(t);
    }
    if (phase === "think") {
      const t = window.setTimeout(() => setPhase("stream"), 850);
      return () => window.clearTimeout(t);
    }
    if (phase === "stream") {
      let i = 0;
      const t = window.setInterval(() => {
        i = Math.min(current.text.length, i + 1 + Math.floor(Math.random() * 3));
        setShown(i);
        if (i >= current.text.length) {
          window.clearInterval(t);
          setPhase("done");
        }
      }, 24);
      return () => window.clearInterval(t);
    }
    // Done: fold away after a while, unless the reader is looking at it.
    const t = window.setTimeout(
      () => {
        if (!hover.current) setOpen(false);
      },
      window.innerWidth >= 768 ? HOLD_OPEN_MS : HOLD_OPEN_MS_PHONE,
    );
    return () => window.clearTimeout(t);
  }, [phase, current]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: reduced.current ? "auto" : "smooth" });
  }, [shown, msgs.length, open]);

  if (!boarded || msgs.length === 0) return null;

  const soundBtn = (
    <button
      type="button"
      onClick={() => setHornSound(!sound)}
      aria-pressed={sound}
      aria-label={sound ? "Mute the horn" : "Turn the horn sound on"}
      title={sound ? "Horn sound on" : "Horn sound off"}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-mute transition-colors hover:bg-paper/10 hover:text-paper"
    >
      {sound ? <Volume2 size={15} strokeWidth={1.75} /> : <VolumeX size={15} strokeWidth={1.75} />}
    </button>
  );

  return (
    <aside
      aria-label="AutoDev AI messages"
      className={`autodev hero-hide pointer-events-none fixed bottom-[4.75rem] left-3 z-30 md:left-6 ${
        open ? "w-[min(21rem,calc(100vw-1.5rem))]" : "max-w-[calc(100vw-1.5rem)]"
      }`}
      onPointerEnter={() => (hover.current = true)}
      onPointerLeave={() => (hover.current = false)}
      onFocus={() => (hover.current = true)}
      onBlur={() => (hover.current = false)}
    >
      {/* What screen readers hear: each finished message, once. */}
      <p className="sr-only" aria-live="polite">
        {phase === "done" && current ? `AutoDev, ${current.stop}: ${current.text}` : ""}
      </p>

      {open ? (
        <div className="autodev-panel pointer-events-auto overflow-hidden rounded-[1.4rem]">
          <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5">
            <span key={shake} aria-hidden className="autodev-avatar flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-auto text-lg">
              🛺
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-sm font-medium text-paper">AutoDev AI</p>
              <p className="truncate font-mono text-[0.6rem] uppercase tracking-[0.16em] text-mute">
                {phase === "horn" ? "📯 Peep peep!" : phase === "think" ? "thinking…" : phase === "stream" ? "generating…" : `Stop ${String(current.n).padStart(2, "0")} · ${current.stop}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => honk(true)}
              className="rounded-full px-2.5 py-1.5 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-paper transition-colors hover:bg-auto"
            >
              📯 Honk
            </button>
            {soundBtn}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fold the messages away"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-mute transition-colors hover:bg-paper/10 hover:text-paper"
            >
              <ChevronDown size={16} strokeWidth={1.75} />
            </button>
          </div>

          <ol ref={list} aria-hidden className="max-h-[min(15rem,38svh)] space-y-2.5 overflow-y-auto px-3 py-3">
            {msgs.map((m, i) => {
              const last = i === msgs.length - 1;
              return (
                <li key={m.id} className={`autodev-msg ${last ? "" : "opacity-60"}`}>
                  <p className="mb-1 font-mono text-[0.55rem] uppercase tracking-[0.18em] text-accent">
                    Stop {String(m.n).padStart(2, "0")} · {m.stop}
                  </p>
                  <div className="autodev-bubble rounded-2xl rounded-tl-md px-3.5 py-2.5 text-[0.86rem] leading-relaxed text-paper">
                    {!last || phase === "done" ? (
                      m.text
                    ) : phase === "horn" ? (
                      <span className="autodev-horn">📯 PEEP PEEP!</span>
                    ) : phase === "think" ? (
                      <span className="ai-dots">
                        <i />
                        <i />
                        <i />
                      </span>
                    ) : (
                      <>
                        {m.text.slice(0, shown)}
                        <span className="ai-caret" />
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="autodev-panel pointer-events-auto flex items-center gap-1 rounded-full p-1 md:py-1 md:pl-1 md:pr-1.5">
          <button
            type="button"
            onClick={() => {
              setUnread(0);
              setOpen(true);
            }}
            aria-label={`AutoDev AI: ${unread > 0 ? `${unread} new` : msgs.length} message${(unread || msgs.length) > 1 ? "s" : ""}, tap to read`}
            className="relative flex min-w-0 flex-1 items-center gap-2.5 rounded-full text-left md:py-0.5 md:pl-0.5 md:pr-3"
          >
            <span key={shake} aria-hidden className="autodev-avatar flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-auto text-lg md:h-8 md:w-8 md:text-base">
              🛺
            </span>
            {unread > 0 && (
              <span key={unread} aria-hidden className="autodev-badge absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#fbf8f1] bg-accent px-1 font-mono text-[0.6rem] font-semibold text-ink md:hidden">
                {unread}
              </span>
            )}
            {/* Phones: just the avatar, so it never covers the card. */}
            <span className="hidden min-w-0 leading-tight md:block">
              <span className="block text-[0.8rem] font-medium text-paper">AutoDev AI</span>
              <span className="block truncate font-mono text-[0.55rem] uppercase tracking-[0.16em] text-mute">
                {msgs.length} message{msgs.length > 1 ? "s" : ""} · tap to read
              </span>
            </span>
          </button>
          <span className="hidden md:flex">{soundBtn}</span>
        </div>
      )}
    </aside>
  );
}
