/**
 * Central configuration for Cognicsa Academy.
 *
 * Every value that has NOT been verified is `null` (or an empty list) and is
 * hidden from the UI and from structured data until it is filled in. Nothing
 * here is invented. See LAUNCH-CHECKLIST.md.
 */
export const site = {
  name: "Cognicsa Academy",
  parent: "Cognicsa",
  parentUrl: "https://cognicsa.com",
  tagline: "Learn AI. Build Technology. Become Industry Ready.",
  description:
    "Cognicsa Academy offers practical, project-based AI, machine learning, generative AI, Python and software development training for students and professionals in Bengaluru and across India.",
  /** Canonical origin. Override with NEXT_PUBLIC_SITE_URL for previews only. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://cognicsa.com",
  locale: "en_IN",
  city: "Bengaluru",
  region: "Karnataka",
  country: "IN",
  contact: {
    // PLACEHOLDER — confirm the Academy's public enquiry mailbox.
    email: "academy@cognicsa.com",
    // VERIFY — e.g. "+91 98xxx xxxxx". Hidden while null.
    phone: null as string | null,
    // VERIFY — only a real, operating Academy address. Hidden while null.
    address: null as null | { street: string; locality: string; postalCode: string },
    hours: null as string | null, // e.g. "Monday to Saturday, 9:30 am – 6:30 pm IST"
    // VERIFY — Google Business Profile URLs. Leave null until the profile is verified.
    googleBusinessProfileUrl: null as string | null,
    googleReviewUrl: null as string | null,
    mapEmbedUrl: null as string | null,
    geo: null as null | { lat: number; lng: number },
  },
  /**
   * WhatsApp number in international format, digits only, e.g. "919876543210".
   * Set NEXT_PUBLIC_WHATSAPP_NUMBER. Until it is set the floating button falls
   * back to the admissions page instead of opening a chat.
   */
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "") || null,
  // VERIFY — only verified profiles are rendered.
  social: [] as { label: string; href: string }[],
} as const;

/** Canonical absolute URL for a site-relative path ("/courses" → https://cognicsa.com/courses). */
export function absoluteUrl(path: string) {
  return path === "/" ? `${site.url}/` : `${site.url}${path}`;
}

export function whatsappLink(message: string) {
  const text = encodeURIComponent(message);
  return site.whatsappNumber ? `https://wa.me/${site.whatsappNumber}?text=${text}` : null;
}

export type NavChild = { label: string; href: string; description?: string };
export type NavItem = { label: string; href: string; intro?: string; children?: NavChild[] };

export const mainNav: NavItem[] = [
  {
    label: "Courses",
    href: "/courses",
    intro: "Project-based AI, machine learning, generative AI, Python and software development programmes in Bengaluru.",
    children: [
      { label: "AI & Machine Learning", href: "/courses/ai-machine-learning" },
      { label: "AI Finishing School (6 months)", href: "/courses/ai-finishing-school" },
      { label: "Four-Week AI Training", href: "/courses/four-week-ai-training" },
      { label: "Generative AI", href: "/courses/generative-ai" },
      { label: "Python Programming", href: "/courses/python-programming" },
      { label: "Software Development", href: "/courses/software-development" },
    ],
  },
  {
    label: "Workshops",
    href: "/workshops",
    intro: "Hands-on AI workshops for students, colleges and teams.",
    children: [
      { label: "Two-Day AI Workshop", href: "/workshops/two-day-ai-workshop" },
      { label: "College AI Workshops", href: "/workshops/college-ai-workshops" },
    ],
  },
  { label: "Projects", href: "/projects" },
  { label: "Faculty", href: "/faculty" },
  { label: "Learn", href: "/blog" },
  { label: "About", href: "/about" },
];

/**
 * Normalises a URL path from stored or third-party data (Search Console, GA4) to the current route layout.
 * Earlier deployments served the Academy under "/academy" with its blog at "/learn"; those paths still
 * appear in historical rows, so they are mapped to "/..." and "/blog/...".
 */
export function normalizePath(path: string) {
  let p = path.replace(/[?#].*$/, "");
  p = p.replace(/^\/academy(?=\/(courses|workshops|learn|blog|about|admissions|faculty|projects|contact|privacy|terms)(\/|$))/, "");
  p = p.replace(/^\/learn(?=\/|$)/, "/blog");
  return (p || "/").replace(/\/$/, "") || "/";
}
