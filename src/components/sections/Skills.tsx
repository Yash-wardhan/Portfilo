import { BrainCircuit, Database, LayoutPanelTop, Server, type LucideIcon } from "lucide-react";
import { skills } from "@/content/site";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";

const icons: Record<(typeof skills)[number]["id"], LucideIcon> = {
  frontend: LayoutPanelTop,
  backend: Server,
  infra: Database,
  ai: BrainCircuit,
};

export function Skills() {
  return (
    <Section id="skills" title="Technical capabilities.">
      <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {skills.map((group, i) => {
          const Icon = icons[group.id];
          return (
            <Reveal key={group.id} delay={i * 0.06} className="bg-ink/95 p-7 md:p-8">
              <Icon size={20} strokeWidth={1.25} className="text-silver" aria-hidden />
              <h3 className="mt-6 text-lg font-medium">{group.title}</h3>
              <p className="mt-1 text-sm text-mute">{group.note}</p>
              <ul className="mt-6 space-y-2.5 border-t border-line pt-6 text-sm text-silver">
                {group.items.map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <span aria-hidden className="h-px w-3 bg-paper/30" />
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}
