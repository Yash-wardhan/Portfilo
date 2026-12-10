import { ArrowUpRight } from "lucide-react";
import { profile, projects } from "@/content/site";
import { DeviceFrame } from "@/components/ui/DeviceFrame";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";

const linkClass =
  "inline-flex items-center gap-1.5 border-b border-paper/30 pb-1.5 pt-2 text-sm text-paper transition-colors hover:border-accent hover:text-accent";

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="eyebrow">{title}</h4>
      <ul className="mt-3 space-y-2 text-sm leading-relaxed text-mute">
        {items.map((it) => (
          <li key={it} className="grid grid-cols-[1rem_1fr]">
            <span aria-hidden className="mt-[0.6em] h-px w-2 bg-paper/40" />
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Projects() {
  return (
    <Section
      id="projects"
      title="Selected engineering work."
      lede="Four builds, each read as a short case study: what it is, how it is put together, and what was hard."
     
    >
      <div className="space-y-16 md:space-y-32">
        {projects.map((p, i) => (
          <article key={p.id} aria-labelledby={`${p.id}-name`} className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <Reveal className={`lg:col-span-6 ${i % 2 ? "lg:order-2" : ""}`}>
              <DeviceFrame kind={p.frame} src={p.screenshot} name={p.name} url={p.live?.replace(/^https?:\/\//, "")} />
            </Reveal>
            <Reveal delay={0.1} className="lg:col-span-6">
              <p className="eyebrow">
                <span className="text-accent">{String(i + 1).padStart(2, "0")}</span>
                <span className="mx-3 inline-block h-px w-6 bg-paper/25 align-middle" />
                {p.kind}
              </p>
              <h3 id={`${p.id}-name`} className="mt-4 text-3xl font-medium tracking-tight md:text-4xl">
                {p.name}
              </h3>
              <p className="mt-4 text-base leading-relaxed text-silver">{p.overview}</p>
              <div className="mt-8 grid gap-8 sm:grid-cols-2">
                <List title="Architecture" items={p.architecture} />
                <List title="Engineering challenges" items={p.challenges} />
              </div>
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="Technology stack">
                {p.stack.map((s) => (
                  <li key={s} className="rounded-full border border-line px-3 py-1 font-mono text-xs text-silver">
                    {s}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-6">
                <a className={linkClass} href={p.repo ?? profile.github.url} target="_blank" rel="noreferrer">
                  {p.repo ? "Source on GitHub" : "GitHub profile"}
                  <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden />
                </a>
                {p.live && (
                  <a className={linkClass} href={p.live} target="_blank" rel="noreferrer">
                    Live project <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden />
                  </a>
                )}
              </div>
            </Reveal>
          </article>
        ))}
      </div>
    </Section>
  );
}
