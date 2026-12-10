import { aiTopics } from "@/content/site";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { RagDiagram } from "./RagDiagram";

export function AiEngineering() {
  return (
    <Section
      id="ai"
      title="Retrieval-augmented generation, end to end."
      lede="A language model only knows what it is shown. RAG is the engineering that decides what that is. Select a stage to follow one request through the pipeline."
     
    >
      <RagDiagram />
      <div className="mt-20">
        <Reveal>
          <h3 className="eyebrow">Around the pipeline</h3>
        </Reveal>
        <dl className="mt-6 grid gap-x-10 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
          {aiTopics.map((t, i) => (
            <Reveal key={t.title} delay={(i % 3) * 0.06} className="border-b border-line py-7">
              <dt className="text-base font-medium text-paper">{t.title}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-mute">{t.body}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </Section>
  );
}
