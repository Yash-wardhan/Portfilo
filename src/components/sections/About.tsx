import { about } from "@/content/site";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";

const label = "font-mono text-[0.68rem] uppercase tracking-[0.18em] text-mute";

/** Stop 01: who I am, what I care about, the dream, and what I do. */
export function About() {
  return (
    <Section id="about" title={about.title}>
      <div className="max-w-xl">
        <Reveal>
          <div className="space-y-5 text-base leading-relaxed text-silver md:text-lg">
            {about.intro.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Reveal>

        <h3 className={`mt-12 ${label}`}>What I&apos;m passionate about</h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {about.passions.map((f, i) => (
            <li key={f.title}>
              <Reveal delay={i * 0.05} className="h-full rounded-2xl border border-line bg-graphite/50 p-4">
                <p className="font-medium text-paper">{f.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-mute">{f.body}</p>
              </Reveal>
            </li>
          ))}
        </ul>

        <Reveal className="mt-10 rounded-2xl bg-paper px-6 py-5 text-ink">
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.18em] text-auto">The dream</p>
          <p className="mt-2 font-serif text-2xl italic leading-snug md:text-[1.75rem]">{about.dream.text}</p>
          <p className="mt-2 text-sm text-ink/65">{about.dream.note}</p>
        </Reveal>

        <h3 className={`mt-12 ${label}`}>What I do</h3>
        <ol className="mt-3 border-t border-line">
          {about.focus.map((f, i) => (
            <li key={f.title} className="border-b border-line">
              <Reveal delay={i * 0.05} className="grid grid-cols-[2.5rem_1fr] gap-x-2 py-5">
                <span className="pt-1 font-mono text-xs text-mute">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h4 className="text-base font-medium text-paper">{f.title}</h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-mute">{f.body}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
