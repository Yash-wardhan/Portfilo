import { ArrowDownToLine, ArrowRight } from "lucide-react";
import { profile } from "@/content/site";
import { HERO_INTRO } from "@/content/autodev-talk";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Road } from "@/components/ui/Road";
import { HeroStage } from "@/components/hero/HeroStage";
import { TypeStream } from "@/components/hero/TypeStream";
import { HeroThemePicker } from "@/components/hero/HeroThemePicker";

const [first, ...rest] = profile.name.split(" ");

/**
 * Stop 00: me on the left, my auto on the right, face to face. Scroll and the
 * auto pulls off into the map: the Patna → Pune ride begins.
 */
export function Hero() {
  return (
    <section id="hero" data-chapter data-theme="night" aria-labelledby="hero-title" className="relative">
      <HeroStage>
        <p className="eyebrow flex items-center gap-3">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inset-0 rounded-full bg-accent motion-safe:animate-[ping-dot_1.6s_ease-out_infinite]" />
            <span className="relative h-2 w-2 rounded-full bg-accent" />
          </span>
          Sunrise · Bihar Museum, Patna
        </p>
        <h1 id="hero-title" className="mt-3 leading-[0.9] tracking-[-0.02em] sm:mt-5">
          <span className="block text-[clamp(2.2rem,7.5vw,6.5rem)] font-medium uppercase">{first}</span>
          <span className="block font-serif text-[clamp(2.5rem,8.5vw,7.5rem)] italic">{rest.join(" ")}</span>
        </h1>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[0.68rem] uppercase tracking-[0.14em] text-mute sm:mt-5 sm:gap-x-3 sm:text-xs sm:tracking-[0.16em]">
          <span>{profile.role[0]}</span>
          <span aria-hidden>/</span>
          <span>{profile.role[1]}</span>
        </p>

        {/* AutoDev, introducing me like a reply being generated. */}
        <div className="ai-bubble mt-4 max-w-lg sm:mt-7">
          <p className="flex items-center gap-2 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-mute">
            <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-auto text-[0.7rem]">
              🛺
            </span>
            AutoDev AI · Auto-wala developer
          </p>
          <p className="mt-1.5 text-[0.88rem] leading-relaxed text-paper sm:mt-2 sm:text-[0.95rem] md:text-base">
            <TypeStream text={HERO_INTRO} />
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5 sm:mt-7 sm:gap-3">
          <ButtonLink href="#about" variant="primary">
            Start the ride <ArrowRight size={16} strokeWidth={1.75} aria-hidden />
          </ButtonLink>
          {/* Phones: the menu already jumps to any stop; two buttons keep the first screen calm. */}
          <ButtonLink href="#projects" className="max-sm:hidden">
            Skip to projects
          </ButtonLink>
          <ButtonLink href={profile.resumeUrl} download variant="ghost">
            <ArrowDownToLine size={16} strokeWidth={1.75} aria-hidden /> Resume
          </ButtonLink>
        </div>
        <HeroThemePicker />
      </HeroStage>
      <Road />
    </section>
  );
}
