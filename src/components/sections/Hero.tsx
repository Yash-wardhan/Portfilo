import { ArrowDownToLine, ArrowRight } from "lucide-react";
import { profile } from "@/content/site";
import { HERO_INTRO } from "@/content/autodev-talk";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Road } from "@/components/ui/Road";
import { HeroStage } from "@/components/hero/HeroStage";
import { TypeStream } from "@/components/hero/TypeStream";

const [first, ...rest] = profile.name.split(" ");

/**
 * Stop 00: me on the left, my auto on the right, face to face. Scroll and the
 * auto pulls off into the map: the Patna → Pune ride begins.
 */
export function Hero() {
  return (
    <section id="hero" data-chapter aria-labelledby="hero-title" className="relative">
      <HeroStage>
        <p className="eyebrow flex items-center gap-3">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inset-0 rounded-full bg-accent motion-safe:animate-[ping-dot_1.6s_ease-out_infinite]" />
            <span className="relative h-2 w-2 rounded-full bg-accent" />
          </span>
          Sunrise · Bihar Museum, Patna
        </p>
        <h1 id="hero-title" className="mt-5 leading-[0.9] tracking-[-0.02em]">
          <span className="block text-[clamp(2.6rem,7.5vw,6.5rem)] font-medium uppercase">{first}</span>
          <span className="block font-serif text-[clamp(3rem,8.5vw,7.5rem)] italic">{rest.join(" ")}</span>
        </h1>
        <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs uppercase tracking-[0.16em] text-mute">
          <span>{profile.role[0]}</span>
          <span aria-hidden>/</span>
          <span>{profile.role[1]}</span>
        </p>

        {/* AutoDev, introducing me like a reply being generated. */}
        <div className="ai-bubble mt-7 max-w-lg">
          <p className="flex items-center gap-2 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-mute">
            <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-auto text-[0.7rem]">
              🛺
            </span>
            AutoDev AI · Auto-wala developer
          </p>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-paper md:text-base">
            <TypeStream text={HERO_INTRO} />
          </p>
        </div>

        <div className="mt-7 flex flex-wrap gap-3">
          <ButtonLink href="#about" variant="primary">
            Start the ride <ArrowRight size={16} strokeWidth={1.75} aria-hidden />
          </ButtonLink>
          <ButtonLink href="#projects">Skip to projects</ButtonLink>
          <ButtonLink href={profile.resumeUrl} download variant="ghost">
            <ArrowDownToLine size={16} strokeWidth={1.75} aria-hidden /> Resume
          </ButtonLink>
        </div>
      </HeroStage>
      <Road />
    </section>
  );
}
