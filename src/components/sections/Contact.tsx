import { ArrowDownToLine } from "lucide-react";
import { profile } from "@/content/site";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { ContactForm } from "./ContactForm";

const rowLink = "text-paper underline decoration-paper/25 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent";

export function Contact() {
  const rows: [string, React.ReactNode][] = [
    ["Email", <a key="e" className={rowLink} href={`mailto:${profile.email}`}>{profile.email}</a>],
    ["GitHub", <a key="g" className={rowLink} href={profile.github.url} target="_blank" rel="noreferrer">{profile.github.label}</a>],
    ["Portfolio", <a key="p" className={rowLink} href={profile.portfolio.url} target="_blank" rel="noreferrer">{profile.portfolio.label}</a>],
  ];
  if (profile.linkedin) {
    rows.push(["LinkedIn", <a key="l" className={rowLink} href={profile.linkedin} target="_blank" rel="noreferrer">{profile.linkedin.replace(/^https?:\/\/(www\.)?/, "")}</a>]);
  }
  rows.push(["Location", <span key="loc">{profile.location} <span className="text-mute">|</span> {profile.availability}</span>]);

  return (
    <Section id="contact" title="Let's build something meaningful.">
      <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          <dl className="border-t border-line">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-1 gap-1 border-b border-line py-4 text-sm sm:grid-cols-[6.5rem_1fr] sm:gap-4 md:text-base">
                <dt className="text-mute">{k}</dt>
                <dd className="min-w-0 break-words text-paper">{v}</dd>
              </div>
            ))}
          </dl>
          <ButtonLink href={profile.resumeUrl} download className="mt-8">
            <ArrowDownToLine size={16} strokeWidth={1.75} aria-hidden /> Download Resume
          </ButtonLink>
        </Reveal>
        <Reveal delay={0.1}>
          <ContactForm />
        </Reveal>
      </div>
    </Section>
  );
}
