import { ArrowUpRight } from "lucide-react";
import { education } from "@/content/site";
import { Pending } from "@/components/ui/Pending";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";

/** Stop 07: the college up front as a large card, then the other degree and certifications. */
export function Education() {
  const [college, ...rest] = education;
  return (
    <Section id="education" title="Education and certifications.">
      <div className="max-w-xl">
        <Reveal className="relative overflow-hidden rounded-3xl bg-paper p-6 text-ink md:p-8">
          {/* A big graduation cap in the corner. */}
          <svg viewBox="0 0 24 24" aria-hidden className="absolute -right-6 -top-6 h-40 w-40 rotate-12 text-ink/[0.07]">
            <path d="M12 4 1.5 9 12 14l10.5-5z" fill="currentColor" />
            <path d="M6 11.4V16c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8v-4.6L12 14.3z" fill="currentColor" />
          </svg>
          <p className="flex flex-wrap items-center gap-x-3 font-mono text-[0.68rem] uppercase tracking-[0.18em] text-auto">
            <span>My college</span>
            <span aria-hidden className="h-px w-5 bg-ink/30" />
            <span className="text-ink/60">{college.place}</span>
          </p>
          <h3 className="mt-4 font-serif text-3xl leading-tight md:text-4xl">{college.org}</h3>
          <p className="mt-3 text-lg">{college.title}</p>
          <p className="mt-1 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-ink/60">
            {college.period ?? "Dates to be confirmed"}
          </p>
          <p className="mt-5 max-w-md border-t border-ink/15 pt-4 font-serif text-lg italic leading-snug text-ink/85">
            {college.story ?? "Where the auto pulls up at the gate: the campus is lit on the map behind this card."}
          </p>
        </Reveal>

        <ol className="mt-8 border-t border-line">
          {rest.map((e, i) => (
            <li key={e.title} className="border-b border-line">
              <Reveal delay={i * 0.06} className="py-7">
                <p className="eyebrow flex flex-wrap items-center gap-x-3">
                  <span>{e.kind}</span>
                  <span aria-hidden className="h-px w-5 bg-paper/25" />
                  {e.period ? <span>{e.period}</span> : <Pending what="Dates" />}
                </p>
                <h3 className="mt-3 text-xl font-medium tracking-tight">{e.title}</h3>
                <p className="mt-1 text-sm text-mute">{e.org ?? <Pending what="Issuer" />}</p>
                {e.credential && (
                  <a
                    href={e.credential}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-sm text-paper underline decoration-paper/30 underline-offset-4 hover:text-accent"
                  >
                    View credential <ArrowUpRight size={14} aria-hidden />
                  </a>
                )}
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
