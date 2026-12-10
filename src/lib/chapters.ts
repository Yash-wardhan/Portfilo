export const CHAPTERS = [
  { id: "hero", label: "Intro", side: "left" },
  { id: "about", label: "About", side: "right" },
  { id: "experience", label: "Experience", side: "left" },
  { id: "skills", label: "Skills", side: "wide" },
  { id: "ai", label: "AI Engineering", side: "wide" },
  { id: "projects", label: "Projects", side: "wide" },
  { id: "architecture", label: "Architecture", side: "wide" },
  { id: "education", label: "Education", side: "right" },
  { id: "contact", label: "Contact", side: "wide" },
  { id: "closing", label: "Close", side: "wide" },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];
/** Where a chapter's card sits; the camera frames its landmark on the other side. */
export type CardSide = (typeof CHAPTERS)[number]["side"];

export const chapterIndex = (id: ChapterId) => CHAPTERS.findIndex((c) => c.id === id);
