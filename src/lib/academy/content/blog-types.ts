export type Block = string | { list: string[] } | { code: string; lang?: string } | { note: string };
export type Section = { h: string; body: Block[] };
export type Post = {
  slug: string;
  title: string;
  /** Optional shorter <title> (≤ 65 chars). */
  metaTitle?: string;
  description: string;
  category: CategorySlug;
  author: string;
  published: string; // ISO date
  updated?: string;
  readMinutes: number;
  /** Course to promote at the end of the article. */
  courseSlug: string;
  intro: string;
  sections: Section[];
  faqs?: { q: string; a: string }[];
  /** True for articles published from the admin CMS. */
  isDb?: boolean;
  /** Subject-matter reviewer. Leave null until an expert has reviewed the article. */
  reviewedBy: string | null;
};

export const categories = [
  { slug: "ai-fundamentals", name: "AI Fundamentals", blurb: "Plain-language explanations of how AI works and what it can do." },
  { slug: "machine-learning", name: "Machine Learning", blurb: "Practical machine learning: data, models, evaluation and deployment." },
  { slug: "generative-ai", name: "Generative AI", blurb: "Large language models, retrieval, prompting and building reliable AI applications." },
  { slug: "python", name: "Python", blurb: "Python for beginners, data work and AI." },
  { slug: "ai-careers", name: "AI Careers", blurb: "Roles, skills and honest guidance for building a career in AI." },
  { slug: "student-projects", name: "Student Projects", blurb: "How to plan, build and present projects that demonstrate real skill." },
  { slug: "software-development", name: "Software Development", blurb: "Engineering practice for new developers: Git, testing, APIs and teamwork." },
] as const;
export type CategorySlug = (typeof categories)[number]["slug"];

export const authors = [
  {
    slug: "cognicsa-academy-team",
    name: "Cognicsa Academy Editorial Team",
    role: "Curriculum and editorial team",
    bio: "Articles are written by the Cognicsa Academy curriculum team from the practical material we teach. Individual faculty profiles will be added as they are published.",
  },
] as const;
