/**
 * VERIFIED CONTENT ONLY. These lists are intentionally empty until real,
 * consented entries exist. Pages show honest empty states and stay out of the
 * sitemap (faculty) until populated.
 */
export type Faculty = { slug: string; name: string; title: string; bio: string; expertise: string[]; photo?: string; linkedin?: string };
export const faculty: Faculty[] = [];

export type StudentProject = { slug: string; title: string; summary: string; tech: string[]; student: string; programme: string; repo?: string; demo?: string; image?: string };
export const studentProjects: StudentProject[] = [];

export type Testimonial = { quote: string; name: string; programme: string; year: string };
export const testimonials: Testimonial[] = [];
