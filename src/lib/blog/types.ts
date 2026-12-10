/**
 * Blog articles managed by the admin panel (SEO Engine → Content). The original website had no blog; articles
 * are stored in the database and appear at /blog using the website's own page components.
 */
export type Block = string | { list: string[] } | { code: string; lang?: string } | { note: string };
export type Section = { h: string; body: Block[] };
export type Post = {
  slug: string;
  title: string;
  /** Optional shorter <title> (≤ 65 chars). */
  metaTitle?: string;
  description: string;
  category: string;
  author: string;
  published: string; // ISO date
  updated?: string;
  readMinutes: number;
  /** Offering (programme, workshop or service page) the article points readers to; stored as `courseSlug`. */
  courseSlug: string;
  intro: string;
  sections: Section[];
  faqs?: { q: string; a: string }[];
  isDb?: boolean;
  /** External references retrieved while researching the article. */
  references?: { title: string; url: string }[];
  /** Image hosted on this site, with its credit. */
  image?: { url: string; alt: string; credit: string };
  /** Subject-matter reviewer. Leave null until an expert has reviewed the article. */
  reviewedBy: string | null;
};

/** Topics follow the website's own divisions and capability pages. */
export const categories = [
  { slug: "artificial-intelligence", name: "Artificial Intelligence", blurb: "Applied AI, machine learning and generative AI in real products and operations." },
  { slug: "software-engineering", name: "Software Engineering", blurb: "Building, modernising and running dependable software." },
  { slug: "embedded-systems", name: "Embedded Systems & IoT", blurb: "Firmware, connected devices and edge computing." },
  { slug: "industrial-automation", name: "Industrial Automation", blurb: "Monitoring, control and smart infrastructure." },
  { slug: "digital-transformation", name: "Digital Transformation", blurb: "Modernising processes and systems with technology." },
  { slug: "training-and-careers", name: "Training & Careers", blurb: "Learning AI and software skills, and building a technology career." },
  { slug: "innovation", name: "Innovation", blurb: "Research, prototypes and new products." },
] as const;
export type CategorySlug = (typeof categories)[number]["slug"];

export const authors = [
  { slug: "cognicsa-team", name: "Cognicsa Team", role: "Engineering and editorial team", bio: "Articles are written and reviewed by the Cognicsa team." },
] as const;

export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);
export const getAuthor = (slug: string) => authors.find((a) => a.slug === slug);
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
