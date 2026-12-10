/**
 * Single source of truth for everything the site says.
 *
 * `null` means "not verified yet": the UI renders a quiet "to be confirmed"
 * marker instead of inventing a value. Fill these in and the markers go away.
 * Search for `CONFIRM` to find copy that was drafted from the brief and
 * should be checked against reality before publishing.
 */

export const profile = {
  name: "Yash Wardhan",
  role: ["Full-Stack Software Engineer", "Backend & AI Systems"],
  tagline: "Building scalable applications and intelligent software systems.",
  experienceLine: "Nearly 2 years of professional development experience.",
  closingLine: "Building software. Engineering intelligence.",
  email: "yashwdan@gmail.com",
  github: { label: "github.com/Yash-wardhan", url: "https://github.com/Yash-wardhan" },
  portfolio: { label: "yashwadan.vercel.app", url: "https://yashwdan.vercel.app" },
  linkedin: "https://www.linkedin.com/in/yashwdan/" as string | null,
  location: "Pune, Maharashtra, India",
  availability: "Open to Remote Opportunities",
  /** public/resume.pdf, a copy of src/resume/Yash Wardhan - CV.pdf. */
  resumeUrl: "/resume.pdf",
};

export const about = {
  title: "Hi, I'm Yash. I build AI people can trust.",
  /** Who I am. */
  intro: [
    "I'm Yash Wardhan, a full-stack and AI engineer. My road runs from Patna to Pune: I did my MCA at D. Y. Patil in Akurdi, and for nearly two years I've been shipping real products.",
    "I work across the whole request path: the interface, the API behind it, the data underneath, and the model calls that increasingly sit in the middle.",
  ],
  /** What I'm passionate about. */
  passions: [
    {
      title: "AI for Indian languages",
      body: "Tech that works in Hindi and Hinglish, not just English. My voice assistant understands yaar, bindaas and kya scene hai.",
    },
    {
      title: "AI you can trust",
      body: "Answers grounded in your own data, with sources you can click and guardrails on the way in and out.",
    },
    {
      title: "Building the whole product",
      body: "From idea to deploy: interface, API, database and model calls, shipped as one system rather than separate halves.",
    },
    {
      title: "Interfaces people enjoy",
      body: "Software that feels good to use. This portfolio, a 3D auto ride from Patna to Pune, is one example.",
    },
  ],
  dream: {
    text: "To build my own AI product, used by millions of people every day.",
    note: "Every project on this ride is a step down that road.",
  },
  /** What I do. */
  focus: [
    {
      title: "Full-stack application development",
      body: "React and Next.js interfaces backed by Python services, built and shipped as one system rather than two halves.",
    },
    {
      title: "Backend engineering",
      body: "Django and FastAPI services with explicit data models, background work and clear failure behaviour.",
    },
    {
      title: "Scalable API architecture",
      body: "REST and GraphQL contracts designed around caching, pagination and access control from the first endpoint.",
    },
    {
      title: "AI-powered applications",
      body: "Features where retrieval and generation are part of the product, with the plumbing to keep answers grounded.",
    },
    {
      title: "LLM integrations and automation",
      body: "Tool calling, agents and LangGraph workflows that take over multi-step tasks and stay observable while they do.",
    },
  ],
};

export type Role = {
  company: string;
  status: "Current" | "Previous" | "Internship";
  title: string | null;
  period: string | null;
  location: string | null;
  summary: string;
  responsibilities: string[];
  /** Measurable outcomes only. Leave empty until there are verified numbers. */
  achievements: string[];
  stack: string[];
};

// From the resume (src/resume/Yash Wardhan - CV.pdf).
export const experience: Role[] = [
  {
    company: "Progreva",
    status: "Current",
    title: "Associate Software Developer",
    period: "Apr 2025 - Present",
    location: "Pune",
    summary:
      "Production full-stack and AI work: Django and Node.js services, React and Next.js interfaces, and an AI memory system on PostgreSQL and pgvector.",
    responsibilities: [
      "Developed and maintained production applications using Python, Django, Node.js, React, Next.js and PostgreSQL.",
      "Built and integrated REST APIs and backend services using Python/Django and Node.js for application workflows and business logic.",
      "Owned the design and implementation of an AI Memory system using PostgreSQL and pgvector for persistent user context, embedding storage and semantic retrieval.",
      "Implemented the end-to-end memory workflow: conversation memory extraction → embedding generation → vector storage → semantic retrieval.",
      "Built an asynchronous memory-processing pipeline using Redis as a message broker and parallel workers, processing conversation data independently of the main application flow.",
      "Implemented API validation, exception handling, logging and debugging across backend services to improve application reliability.",
      "Collaborated with cross-functional engineers through code reviews, Agile development, debugging and production feature delivery.",
    ],
    achievements: ["~40% faster API responses by moving heavy embedding work off the main thread onto Redis-backed parallel workers."],
    stack: ["Python", "Django", "Node.js", "React", "Next.js", "TypeScript", "PostgreSQL", "pgvector", "Redis", "LLMs", "FastAPI", "Docker", "AWS", "NGINX"],
  },
  {
    company: "Hats Off Digital",
    status: "Internship",
    title: "Full Stack Developer Intern",
    period: "Oct 2024 - Mar 2025",
    location: "Pune",
    summary: "React and Next.js front ends wired to REST and GraphQL back ends, shipped in 2-week Agile sprints.",
    responsibilities: [
      "Developed reusable React.js and Next.js components and integrated REST/GraphQL APIs, reducing frontend feature delivery time across 2-week Agile sprints.",
      "Built and integrated backend APIs and GraphQL services to support application workflows and frontend functionality.",
      "Implemented request validation, API validation, exception handling, structured error handling and application logging to improve backend reliability and troubleshooting.",
      "Developed reusable React components and integrated frontend interfaces with backend services.",
      "Worked in 2-week Agile sprints, participating in code reviews, debugging and feature development, and incorporating feedback from senior engineers.",
    ],
    achievements: ["15+ reusable React.js and Next.js components shipped."],
    stack: ["React", "Next.js", "TypeScript", "JavaScript", "Node.js", "GraphQL", "REST APIs", "CSS"],
  },
];

export const skills = [
  {
    id: "frontend",
    title: "Frontend Engineering",
    note: "Typed, component-driven interfaces.",
    items: ["React", "Next.js", "JavaScript", "TypeScript", "Tailwind CSS", "shadcn/ui", "Zustand", "HTML", "CSS"],
  },
  {
    id: "backend",
    title: "Backend Engineering",
    note: "Services and API contracts.",
    items: ["Python", "Django", "Django REST Framework", "FastAPI", "Node.js", "Express.js", "REST APIs", "GraphQL"],
  },
  {
    id: "infra",
    title: "Infrastructure",
    note: "Storage, caching and deployment.",
    items: ["PostgreSQL", "MySQL", "pgvector", "Redis", "MongoDB", "Docker", "AWS", "Git", "Postman"],
  },
  {
    id: "ai",
    title: "AI Engineering",
    note: "Retrieval, agents and evaluation.",
    items: [
      "LLMs",
      "OpenAI API",
      "LangChain",
      "LangGraph",
      "RAG",
      "Embeddings",
      "Vector databases",
      "pgvector",
      "Semantic retrieval",
      "AI memory",
      "Tool calling",
      "AI agents",
    ],
  },
] as const;

export const ragStages = [
  {
    short: "Query",
    title: "User query",
    body: "The question arrives as free text. Before anything else it is normalised, and in a conversation it is rewritten into a standalone query so retrieval does not depend on earlier turns.",
    detail: "Input: natural language. Output: a clean, self-contained query.",
  },
  {
    short: "Embedding",
    title: "Embedding",
    body: "An embedding model maps the query to a dense vector. The same model must have embedded the documents, otherwise the two live in different spaces and similarity is meaningless.",
    detail: "Input: query text. Output: a fixed-length float vector.",
  },
  {
    short: "Vector DB",
    title: "Vector database",
    body: "Document chunks are stored with their vectors and metadata, here in PostgreSQL with pgvector. An approximate-nearest-neighbour index (HNSW or IVFFlat) keeps search fast as the corpus grows.",
    detail: "Query: ORDER BY embedding <=> $1 LIMIT k, with metadata filters.",
  },
  {
    short: "Retrieval",
    title: "Context retrieval",
    body: "The top-k chunks are filtered, optionally re-ranked, de-duplicated and trimmed to a token budget. What survives is the only knowledge the model will be allowed to rely on.",
    detail: "Input: k candidates. Output: an ordered, budgeted context block.",
  },
  {
    short: "LLM",
    title: "LLM",
    body: "The prompt combines instructions, retrieved context and the question. The model is told to answer from the context and to say so when the context does not contain the answer.",
    detail: "Input: system prompt + context + query. Output: token stream.",
  },
  {
    short: "Response",
    title: "Response",
    body: "The answer streams back with references to the chunks it used, so a reader can check the source. The full trace is logged for evaluation.",
    detail: "Output: grounded answer + citations + trace.",
  },
] as const;

export const aiTopics = [
  {
    title: "Agent orchestration",
    body: "Multi-step work modelled as a LangGraph state machine: nodes for planning, tool use and review, explicit edges for what may happen next, and checkpoints so a run can pause or resume.",
  },
  {
    title: "Function calling",
    body: "Tools are described with JSON Schema. The model emits a structured call, application code validates and executes it, and the result goes back into the conversation. The model never touches a system directly.",
  },
  {
    title: "Long-term memory",
    body: "Short-term state lives in the conversation. Durable facts are extracted, embedded and stored per user, then retrieved by relevance rather than replayed in full on every turn.",
  },
  {
    title: "Semantic retrieval",
    body: "Chunking strategy, hybrid keyword + vector search and re-ranking decide answer quality long before the model is involved. Retrieval is tuned and measured as its own component.",
  },
  {
    title: "Evaluation and observability",
    body: "Every run is traced: prompts, tool calls, latency and tokens. Fixed evaluation sets catch regressions when a prompt, model or retriever changes.",
  },
  {
    title: "Token and cost optimisation",
    body: "Prompt caching, context trimming, routing simple requests to smaller models and caching repeated answers keep spend proportional to value.",
  },
] as const;

export type Project = {
  id: string;
  name: string;
  kind: string;
  frame: "browser" | "phone";
  /** Path under /public, e.g. "/projects/knowledge-inbox.jpg". null shows a placeholder. */
  screenshot: string | null;
  overview: string;
  architecture: string[];
  challenges: string[];
  stack: string[];
  repo: string | null;
  live: string | null;
};

// From the READMEs and code of the public repos at github.com/Yash-wardhan.
const GH = "https://github.com/Yash-wardhan";

export const projects: Project[] = [
  {
    id: "knowledge-inbox",
    name: "Knowledge Inbox",
    kind: "Personal AI knowledge assistant",
    frame: "browser",
    screenshot: "/projects/knowledge-inbox.jpg",
    overview:
      "Save notes and web links, then ask questions in a chat. Answers come only from what you saved, with sources you can click, and every question and answer passes through guardrails.",
    architecture: [
      "Next.js 16 and React 19 front end; FastAPI back end with async SQLAlchemy, Alembic and Pydantic.",
      "PostgreSQL 16 with pgvector: items split into chunks with 768-dimension embeddings; conversations and messages stored with their citations.",
      "Ingestion runs as a background task (fetch, chunk, embed, store) while the Library polls for status.",
      "Ask flow: input guardrail, top-5 vector search, LLM answer citing [S1], [S2]…, then an output guardrail before it is shown.",
    ],
    challenges: [
      "Blocking prompt injection, secret leaks and harmful content with NVIDIA NeMo Guardrails on both input and output.",
      "Keeping answers grounded in saved items only, with every claim traceable to a source card.",
      "Running against any OpenAI-compatible model, including a local one through LM Studio.",
    ],
    stack: ["Next.js", "TypeScript", "FastAPI", "PostgreSQL", "pgvector", "NeMo Guardrails", "Docker"],
    repo: `${GH}/AI_knowledge_BOX`,
    live: null,
  },
  {
    id: "hindi-voice",
    name: "AI Voice Agent",
    kind: "Customer calls, answered in Hindi and Hinglish",
    frame: "phone",
    screenshot: null,
    overview:
      "A voice agent for customer call handling. It listens in real time, works out what the caller needs and answers in the same local Hindi or Hinglish style, without translating the conversation into English.",
    architecture: [
      "Pipeline: audio upload → Whisper speech-to-text → GPT-4o-mini intent and reply → OpenAI text-to-speech → base64 audio response.",
      "FastAPI app with versioned routers for voice chat, text chat, sessions and health probes; Pydantic validates every request.",
      "In-memory session history with a TTL; JWT bearer auth on every endpoint.",
    ],
    challenges: [
      "Understanding code-mixed speech and slang (yaar, bindaas, kya scene hai) across eleven intents, from greetings to emergencies.",
      "Replying in the caller's own register, Hindi or Hinglish, instead of falling back to English.",
      "Keeping three model hops fast enough for a natural conversational turn.",
    ],
    stack: ["Python", "FastAPI", "Pydantic", "OpenAI", "Whisper", "GPT-4o-mini", "OpenAI TTS", "JWT"],
    repo: `${GH}/LLM_hindi_Voice`,
    live: null,
  },
  {
    id: "personal-rag",
    name: "RAGPersonal",
    kind: "Ask questions of a PDF",
    frame: "browser",
    screenshot: null,
    overview:
      "Upload a PDF resume and ask questions about it. Answers are grounded in the document, and the service says \"I don't know\" when the answer isn't there.",
    architecture: [
      "FastAPI service: load and split the PDF, embed the chunks with OpenAI, upsert them into a Pinecone index.",
      "Questions retrieve the closest chunks and a ChatOpenAI generator answers from them only.",
      "Loader, splitter, vector store, retriever and generator kept as separate modules behind one RAG service; Docker for deployment.",
    ],
    challenges: [
      "Guardrails that refuse harmful requests and stop the model answering beyond the retrieved context.",
      "PII protection: emails redacted, card-like numbers masked and API keys blocked before anything reaches the model.",
    ],
    stack: ["Python", "FastAPI", "LangChain", "OpenAI", "Pinecone", "Docker"],
    repo: `${GH}/Personal_AI_RAG`,
    live: null,
  },
  {
    id: "all-ai-in-one",
    name: "All-AI-IN-ONE",
    kind: "Full-stack Next.js app with complete auth",
    frame: "browser",
    screenshot: null,
    overview:
      "A Next.js and TypeScript app with the full account lifecycle built in: sign up, verify email, log in, reset a forgotten password, and a protected profile.",
    architecture: [
      "Next.js App Router pages, with API route handlers for signup, login, logout, me, email verification and password reset.",
      "MongoDB through Mongoose for users; passwords hashed with bcrypt; JWT sessions read in middleware to protect routes.",
      "Verification and reset emails sent with Nodemailer using one-time tokens.",
    ],
    challenges: [
      "Getting token-based email verification and password reset right end to end.",
      "Guarding pages in middleware without breaking the public ones.",
    ],
    stack: ["Next.js", "TypeScript", "MongoDB", "Mongoose", "JWT", "Nodemailer", "Tailwind CSS"],
    repo: `${GH}/All-AI-IN-ONE`,
    live: "https://all-ai-in-one.vercel.app",
  },
  // From the resume; no public repo or live link yet.
  {
    id: "stacklinked",
    name: "StackLinked",
    kind: "Developer and student community",
    frame: "browser",
    screenshot: null,
    overview:
      "A full-stack community platform for developers and students: profiles, posts, comments and community interactions, with roles and moderation.",
    architecture: [
      "Django back end on PostgreSQL, with REST APIs for authentication, profiles, posts, comments and community interactions.",
      "Responsive HTML, CSS and JavaScript front end wired to the Django APIs.",
      "Role-based access and content moderation for managing community activity.",
    ],
    challenges: [
      "Optimising PostgreSQL queries and relationships for performance and data consistency as the community grows.",
      "Moderation that keeps the community useful without getting in the way of posting.",
    ],
    stack: ["Python", "Django", "PostgreSQL", "REST APIs", "JavaScript", "HTML", "CSS"],
    repo: null,
    live: null,
  },
];

export type ArchNode = {
  id: string;
  label: string;
  tech: string;
  /** Position in the diagram, in percent. */
  x: number;
  y: number;
  /** Which slab of the 3D model lights up: 0 client, 1 services, 2 data. */
  layer: number;
  body: string;
  points: string[];
};

// Knowledge Inbox (github.com/Yash-wardhan/AI_knowledge_BOX), from its README:
// tech stack, RAG pipeline, database design, ask flow and ingestion flow.
export const architecture = {
  subject: "Knowledge Inbox",
  nodes: [
    {
      id: "frontend",
      label: "Frontend",
      tech: "Next.js 16 · React 19 · Tailwind 4",
      x: 11,
      y: 50,
      layer: 0,
      body: "Chat, Library and Add Item. Every conversation has its own URL, and each answer shows the sources it came from.",
      points: ["Chat sessions at /c/<session_id>", "Library with live ingestion status", "Source cards for every citation"],
    },
    {
      id: "api",
      label: "Backend API",
      tech: "FastAPI · Pydantic · async SQLAlchemy",
      x: 36,
      y: 50,
      layer: 1,
      body: "The one entry point. Saves notes and links, runs the ask flow, and keeps conversation history with its citations.",
      points: ["Pydantic validation at the boundary", "Returns at once; slow work goes to a background task", "Alembic migrations"],
    },
    {
      id: "auth",
      label: "Guardrails",
      tech: "NVIDIA NeMo Guardrails",
      x: 36,
      y: 15,
      layer: 1,
      body: "Every question passes an input rail before retrieval, and every answer passes an output rail before it is shown.",
      points: ["Blocks prompt injection", "Stops secret leaks", "Filters harmful content"],
    },
    {
      id: "db",
      label: "Database",
      tech: "PostgreSQL 16 · pgvector",
      x: 62,
      y: 50,
      layer: 2,
      body: "Saved items and their searchable chunks, side by side with chat history.",
      points: ["items → chunks with vector(768) embeddings", "conversations → messages with citations", "Runs in Docker"],
    },
    {
      id: "cache",
      label: "Ingestion",
      tech: "Background task · tiktoken",
      x: 62,
      y: 15,
      layer: 1,
      body: "Turns a saved note or link into something searchable: fetch the page text, split it into chunks, embed them, store them.",
      points: ["Fetches the text of saved web links", "Token-aware chunking with tiktoken", "Status the Library polls for"],
    },
    {
      id: "ai",
      label: "Retrieval and LLM",
      tech: "OpenAI-compatible LLM · 768-d embeddings",
      x: 62,
      y: 86,
      layer: 1,
      body: "Finds the five closest chunks to the question, and has the model answer from those alone, citing each one.",
      points: ["Top-5 vector search", "Answers cite [S1], [S2]…", "z.ai GLM, or a local model through LM Studio"],
    },
    {
      id: "external",
      label: "Outside world",
      tech: "Web pages · Model provider",
      x: 89,
      y: 74,
      layer: -1,
      body: "Saved links come from the open web, and the model sits behind an OpenAI-compatible endpoint, so swapping it is configuration.",
      points: ["Pages fetched for saved links", "Any OpenAI-compatible endpoint", "One command to run it all: make dev"],
    },
  ] as ArchNode[],
  edges: [
    ["frontend", "api"],
    ["api", "auth"],
    ["api", "cache"],
    ["cache", "db"],
    ["api", "ai"],
    ["ai", "db"],
    ["ai", "external"],
    ["cache", "external"],
  ] as [string, string][],
};

export type Education = {
  kind: string;
  title: string;
  org: string | null;
  period: string | null;
  credential: string | null;
  /** Featured entry (the college): where it is, and a line about it. */
  place?: string;
  story?: string | null;
};

/** The first entry is the college, shown as a large card at the Education stop. */
export const education: Education[] = [
  {
    kind: "Degree",
    title: "Master of Computer Applications (MCA)",
    org: "D.Y. Patil Institute of Computer Applications, Pune",
    period: "2023 · SGPA 8.3 · Savitribai Phule Pune University",
    credential: null,
    place: "Akurdi, Pune",
    story: "I graduated with a focus on software engineering and AI, building projects that span from full-stack applications to AI-powered systems.",
  },
  {
    kind: "Certification",
    title: "Agentic AI with LangChain and LangGraph",
    org: "Coursera (IBM)",
    period: "June",
    credential: "https://coursera.org/certificates/agentic-ai-with-langchain-and-langgraph",
  },
  {
    kind: "Certification",
    title: "AI Agents and Production-Ready AI",
    org: "Coursera (IBM)",
    period: null,
    credential: null,
  },
  {
    kind: "Certification",
    title: "React and Next.js",
    org: "Udemy",
    period: null,
    credential: null,
  },
];
