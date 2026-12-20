import { CanvasMount } from "@/components/layout/CanvasMount";
import { ChapterNav } from "@/components/layout/ChapterNav";
import { RideHud } from "@/components/layout/RideHud";
import { AutoDevChat } from "@/components/layout/AutoDevChat";
import { Boarding } from "@/components/layout/Boarding";
import { Header } from "@/components/layout/Header";
import { ScrollController } from "@/components/layout/ScrollController";
import { ScrollCue } from "@/components/layout/ScrollCue";
import { Providers } from "@/components/ui/Providers";
import { Hero } from "@/components/sections/Hero";
import { About } from "@/components/sections/About";
import { Experience } from "@/components/sections/Experience";
import { Skills } from "@/components/sections/Skills";
import { AiEngineering } from "@/components/sections/AiEngineering";
import { Projects } from "@/components/sections/Projects";
import { Architecture } from "@/components/sections/Architecture";
import { Education } from "@/components/sections/Education";
import { Contact } from "@/components/sections/Contact";
import { Closing } from "@/components/sections/Closing";
import { structuredData } from "@/lib/seo";

export default function Home() {
  return (
    <Providers>
      {/* Structured data for search engines: who this page is about. "<" escaped so text can't close the tag. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, "\\u003c") }}
      />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
      >
        Skip to content
      </a>
      <Boarding />
      <CanvasMount />
      <Header />
      <ChapterNav />
      <RideHud />
      <AutoDevChat />
      <ScrollCue />
      <main id="main" className="relative z-10">
        <Hero />
        <About />
        <Experience />
        <Skills />
        <AiEngineering />
        <Projects />
        <Architecture />
        <Education />
        <Contact />
        <Closing />
      </main>
      <ScrollController />
    </Providers>
  );
}
