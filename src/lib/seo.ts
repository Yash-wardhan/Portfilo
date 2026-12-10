import { education, experience, profile, skills } from "@/content/site";
import { SITE_URL } from "./site-url";

/** Search-result title: name first, then what people search for. */
export const SEO_TITLE = `${profile.name} — ${profile.role.join(" | ")}`;

/** Search snippet, under ~160 characters so it is not cut off. */
export const SEO_DESCRIPTION =
  "Yash Wardhan is a full-stack software engineer in Pune, India, building backend and AI systems with Python, Django, Node.js, Next.js, pgvector and RAG.";

/** Google Search Console ownership check: rendered as <meta name="google-site-verification">. */
export const GOOGLE_SITE_VERIFICATION = "hQzsna0g7HecpsliKheACcdqSOGRzXzY7eKei-d3rl4";

/** Short line for link previews (LinkedIn, WhatsApp, X). */
export const SHARE_DESCRIPTION = `${profile.role.join(" · ")}. ${profile.tagline}`;

const current = experience.find((r) => r.status === "Current") ?? experience[0];
const college = education.find((e) => e.kind === "Degree");
const allSkills = [...new Set(skills.flatMap((s) => [...s.items]))];

export const SEO_KEYWORDS = [
  profile.name,
  "Yash Wardhan portfolio",
  "full-stack software engineer",
  "backend engineer",
  "AI engineer",
  "software developer Pune",
  "Django developer",
  "Next.js developer",
  "RAG",
  "AI agents",
  "pgvector",
  "LangChain",
  "LangGraph",
];

/**
 * Structured data (schema.org) for search engines and AI assistants: a profile page about
 * one person, with the site it lives on. Everything here is already shown on the page.
 */
export function structuredData() {
  const person = `${SITE_URL}/#person`;
  const website = `${SITE_URL}/#website`;
  const [locality, region] = profile.location.split(",").map((s) => s.trim());
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": website,
        url: SITE_URL,
        name: profile.name,
        description: SHARE_DESCRIPTION,
        inLanguage: "en",
        publisher: { "@id": person },
      },
      {
        "@type": "ProfilePage",
        "@id": `${SITE_URL}/#profile`,
        url: SITE_URL,
        name: SEO_TITLE,
        description: SEO_DESCRIPTION,
        isPartOf: { "@id": website },
        mainEntity: { "@id": person },
      },
      {
        "@type": "Person",
        "@id": person,
        name: profile.name,
        url: SITE_URL,
        description: SEO_DESCRIPTION,
        jobTitle: current.title ?? profile.role[0],
        worksFor: { "@type": "Organization", name: current.company },
        email: `mailto:${profile.email}`,
        address: { "@type": "PostalAddress", addressLocality: locality, addressRegion: region, addressCountry: "IN" },
        ...(college?.org ? { alumniOf: { "@type": "CollegeOrUniversity", name: college.org } } : {}),
        knowsAbout: allSkills,
        sameAs: [profile.github.url, profile.linkedin].filter((u): u is string => !!u),
      },
    ],
  };
}
