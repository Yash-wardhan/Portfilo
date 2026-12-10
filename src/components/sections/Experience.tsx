import { experience } from "@/content/site";
import { Pending } from "@/components/ui/Pending";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";

export function Experience() {
  return (
    <Section id="experience" title="Professional experience." lede="Product engineering in two teams, most recently on AI-assisted assessment software.">
      <ol className="relative max-w-2xl border-l border-line">
        {experience.map((role, i) => (
          <li key={role.company} className="relative pb-14 pl-8 last:pb-0 md:pl-10">
            <span
              aria-hidden
              className={`absolute -left-[5px] top-2 h-[9px] w-[9px] rounded-full border ${
                role.status === "Current" ? "border-accent bg-accent" : "border-paper/40 bg-ink"
              }`}
            />
            <Reveal delay={i * 0.08}>
              <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className={role.status === "Current" ? "text-accent" : undefined}>{role.status}</span>
                <span aria-hidden className="h-px w-5 bg-paper/25" />
                {role.period ? <span>{role.period}</span> : <Pending what="Dates" />}
              </p>
              <h3 className="mt-3 text-2xl font-medium tracking-tight md:text-3xl">{role.company}</h3>
              <p className="mt-1 text-base text-silver">
                {role.title ?? <Pending what="Role title" />}
                {role.location && <span className="text-mute"> · {role.location}</span>}
              </p>
              <p className="mt-5 text-base leading-relaxed text-silver">{role.summary}</p>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-mute">
                {role.responsibilities.map((r) => (
                  <li key={r} className="grid grid-cols-[1rem_1fr]">
                    <span aria-hidden className="mt-[0.6em] h-px w-2 bg-paper/40" />
                    {r}
                  </li>
                ))}
              </ul>
              {role.achievements.length > 0 && (
                <div className="mt-6">
                  <h4 className="eyebrow">Outcomes</h4>
                  <ul className="mt-3 space-y-2 text-sm leading-relaxed text-paper">
                    {role.achievements.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
              <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-xs text-mute" aria-label="Technologies">
                {role.stack.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Reveal>
          </li>
        ))}
      </ol>
    </Section>
  );
}
