import { ArrowUp } from "lucide-react";
import { profile } from "@/content/site";
import { Reveal } from "@/components/ui/Reveal";

const link = "py-3 text-sm text-silver transition-colors hover:text-accent";

/** Last stop: Durga Tekdi in Nigdi, Pune, at night, looking out over the city lights. */
export function Closing() {
  return (
    <section
      id="closing"
      data-chapter
      aria-labelledby="closing-title"
      className="relative flex min-h-[100svh] flex-col items-center justify-end px-4 pb-24 md:min-h-[130svh] md:pb-28"
    >
      <Reveal className="w-full max-w-2xl">
        <div className="card text-center">
          <span
            aria-hidden
            className="absolute -top-5 left-1/2 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full border-2 border-paper bg-accent font-mono text-sm text-ink"
          >
            09
          </span>
          <p className="eyebrow">End of the line · 21:00 · Durga Tekdi, Pune</p>
          <h2 id="closing-title" className="mt-4 font-serif text-[clamp(2.4rem,6vw,4.5rem)] leading-none italic">
            Thanks for riding along.
          </h2>
          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 font-mono text-xs uppercase tracking-[0.16em] text-mute">
            <span>{profile.name}</span>
            <span aria-hidden>/</span>
            <span>{profile.role[0]}</span>
            <span aria-hidden>/</span>
            <span>{profile.role[1]}</span>
          </p>
          <p className="mt-6 text-lg text-paper md:text-xl">{profile.closingLine}</p>
          <nav aria-label="Closing links" className="mt-8 flex flex-wrap items-center justify-center gap-x-7">
            <a className={link} href={profile.github.url} target="_blank" rel="noreferrer">GitHub</a>
            <a className={link} href={`mailto:${profile.email}`}>Email</a>
            {profile.linkedin && <a className={link} href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
            <a className={link} href={profile.resumeUrl} download>Resume</a>
            <a className={`${link} inline-flex items-center gap-1.5 text-paper`} href="#hero">
              Ride again <ArrowUp size={14} strokeWidth={1.75} aria-hidden />
            </a>
          </nav>
          <p className="mt-6 font-mono text-[0.62rem] tracking-[0.14em] text-mute/80">Designed and built by {profile.name}</p>
        </div>
      </Reveal>
    </section>
  );
}
