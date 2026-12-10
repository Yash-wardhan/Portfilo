import { architecture } from "@/content/site";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { ArchitectureDiagram } from "./ArchitectureDiagram";

export function Architecture() {
  return (
    <Section
      id="architecture"
      title={`How ${architecture.subject} fits together.`}
      lede="Save a note, ask a question, get an answer you can check. Guardrails on the way in and out. Select a component to see what it owns and what it talks to."
     
    >
      <Reveal>
        <ArchitectureDiagram />
      </Reveal>
    </Section>
  );
}
