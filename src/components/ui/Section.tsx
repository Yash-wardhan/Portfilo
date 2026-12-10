import { CHAPTERS, chapterIndex, type ChapterId } from "@/lib/chapters";
import ride from "@/content/ride-summary.json";
import { Reveal } from "./Reveal";
import { Road } from "./Road";

type Props = {
  id: ChapterId;
  title: string;
  lede?: string;
  children: React.ReactNode;
};

const PLACE = {
  left: "mr-auto max-w-[38rem]",
  right: "ml-auto max-w-[38rem]",
  wide: "mx-auto max-w-6xl",
} as const;

/**
 * One stop on the ride: a paper card beside the landmark, then the open road
 * to the next stop. Cards alternate sides; the camera frames the landmark opposite.
 */
export function Section({ id, title, lede, children }: Props) {
  const i = chapterIndex(id);
  const n = String(i).padStart(2, "0");
  return (
    <section id={id} data-chapter aria-labelledby={`${id}-title`} className="relative pt-[12svh] md:pt-[18svh]">
      <div className="shell">
        <Reveal className={PLACE[CHAPTERS[i].side]}>
          <article className="card">
            <span
              aria-hidden
              className="absolute -top-5 left-5 flex h-11 w-11 items-center justify-center rounded-full border-2 border-paper bg-accent font-mono text-sm text-ink md:left-10"
            >
              {n}
            </span>
            <p className="eyebrow flex flex-wrap items-center gap-x-3">
              <span className="text-accent">Stop {n}</span>
              <span className="inline-block h-px w-6 bg-paper/25" />
              {CHAPTERS[i].label}
              <span className="font-serif text-sm normal-case italic tracking-normal text-mute">· {ride.stops[i].name}</span>
            </p>
            <h2
              id={`${id}-title`}
              className="mt-4 max-w-3xl font-serif text-3xl leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-6xl"
            >
              {title}
            </h2>
            {lede && <p className="mt-4 max-w-xl text-base leading-relaxed text-mute md:text-lg">{lede}</p>}
            <div className="mt-7 md:mt-12">{children}</div>
          </article>
        </Reveal>
      </div>
      {i < CHAPTERS.length - 1 && <Road />}
    </section>
  );
}
