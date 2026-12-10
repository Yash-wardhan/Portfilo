/**
 * What "AutoDev AI" — the auto-wala developer — says when the horn goes at
 * each stop. Built from site.ts so the facts stay in one place; only the
 * Hinglish auto-wala patter is written here.
 */
import type { ChapterId } from "@/lib/chapters";
import { about, education, experience, profile, projects, skills } from "./site";

const first = profile.name.split(" ")[0];
const job = experience[0];
const skill = (id: (typeof skills)[number]["id"], n = 4) =>
  skills.find((s) => s.id === id)?.items.slice(0, n).join(", ") ?? "";

/** Typed out in the hero, under the name. */
export const HERO_INTRO = `Namaste! 🙏 Main hoon ${first} — ${profile.role[0].toLowerCase()} aur ${profile.role[1]}. ${profile.experienceLine} Baithiye, meter down karte hain: Patna se Pune tak, har stop pe ek chapter. Scroll kijiye, chalte hain! 🛺`;

export type HornMsg = { stop: string; text: string };

export const HORN: Partial<Record<ChapterId, HornMsg>> = {
  about: {
    stop: "About",
    text: `Bhaiya, pehla stop! Ye hain ${first}: ${profile.role[0]} + ${profile.role[1]}, MCA from D. Y. Patil, Akurdi. Passion? ${about.passions[0].title} aur ${about.passions[1].title.toLowerCase()}. Sapna: "${about.dream.text}"`,
  },
  experience: {
    stop: "Experience",
    text: `Abhi ${job.company} mein gaadi chal rahi hai 🚀 ${job.summary} Kaam: ${job.responsibilities[0].replace(/\.$/, "")}. Stack: ${job.stack.slice(0, 5).join(", ")}.`,
  },
  skills: {
    stop: "Skills",
    text: `Engine check 🔧 Aage: ${skill("frontend")}. Peeche: ${skill("backend")}. Neeche: ${skill("infra")}. Aur turbo: ${skill("ai", 5)}.`,
  },
  ai: {
    stop: "AI Engineering",
    text: `Ab asli masala 🤖 RAG pipelines, LangGraph agents, function calling, evals aur tracing. Jawab aapke data se, source ke saath — hawa-hawai nahi!`,
  },
  projects: {
    stop: "Projects",
    text: `Garage mein ${projects.length} gaadiyan khadi hain 🛠️ ${projects.map((p) => p.name).join(", ")}. Har ek pe click karke dekh lijiye, code bhi khula hai.`,
  },
  architecture: {
    stop: "Architecture",
    text: `Bonnet khol ke dekhte hain 🔍 Knowledge Inbox: Next.js → FastAPI → PostgreSQL + pgvector, guardrails dono taraf. Har layer pe click kijiye.`,
  },
  education: {
    stop: "Education",
    text: `College aa gaya 🎓 ${education
      .filter((e) => e.kind === "Degree")
      .map((e) => e.title.replace(/\s*\(.*\)/, "").replace("Master of Computer Applications", "MCA").replace("Bachelor of Computer Applications", "BCA"))
      .join(" aur ")}, plus certification: ${education.find((e) => e.kind === "Certification")?.title ?? "Agentic AI"}.`,
  },
  contact: {
    stop: "Contact",
    text: `Sawari pasand aayi? 📞 ${profile.availability}. Mail kijiye: ${profile.email} — meter abhi bhi chalu hai!`,
  },
  closing: {
    stop: "Ride over",
    text: `Durga Tekdi aa gaya, shehar ki lights dekhiye ✨ Ride khatam. Dhanyavaad, phir aaiyega! 🙏`,
  },
};
