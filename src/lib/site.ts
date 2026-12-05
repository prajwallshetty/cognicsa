/**
 * Central site configuration.
 *
 * EDITABLE PLACEHOLDERS — values marked `PLACEHOLDER` have not been verified
 * and must be confirmed by the Cognicsa team before launch. Fields set to
 * `null` are hidden from the UI until they are filled in.
 */
export const site = {
  name: "Cognicsa",
  wordmark: "COGNICSA",
  tagline: "Engineering Intelligence. Building What's Next.",
  description:
    "Cognicsa is a technology and engineering company working across enterprise software, applied AI, embedded systems, technology education and product innovation.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://cognicsa.com",
  locale: "en_IN",
  contact: {
    // PLACEHOLDER — confirm the public enquiry mailbox.
    email: "hello@cognicsa.com",
    // PLACEHOLDER — add a phone number, e.g. "+91 00000 00000". Hidden while null.
    phone: null as string | null,
    // PLACEHOLDER — add a registered / office address. Hidden while null.
    address: null as string | null,
    hours: "Monday to Friday, 9:30 am – 6:30 pm IST",
  },
  // PLACEHOLDER — replace with verified profile URLs. Entries with an empty
  // href are not rendered.
  social: [
    { label: "LinkedIn", href: "https://www.linkedin.com/company/cognicsa" },
    { label: "Instagram", href: "https://www.instagram.com/cognicsa" },
    { label: "X", href: "https://x.com/cognicsa" },
    { label: "YouTube", href: "https://www.youtube.com/@cognicsa" },
  ],
} as const;

export type NavChild = { label: string; href: string; description?: string };
export type NavItem = { label: string; href: string; intro?: string; children?: NavChild[] };

export const mainNav: NavItem[] = [
  { label: "Home", href: "/" },
  {
    label: "Technologies",
    href: "/technologies",
    intro: "Software, AI, embedded and automation engineering for real-world operations.",
    children: [
      { label: "Artificial Intelligence", href: "/technologies/artificial-intelligence", description: "Applied AI, LLM systems and computer vision" },
      { label: "Software Engineering", href: "/technologies/software-engineering", description: "Enterprise, SaaS, web and mobile platforms" },
      { label: "Embedded Systems", href: "/technologies/embedded-systems", description: "Firmware, IoT and edge computing" },
      { label: "Industrial Automation", href: "/technologies/industrial-automation", description: "Monitoring, control and smart infrastructure" },
      { label: "Digital Transformation", href: "/technologies/digital-transformation", description: "Modernisation, integration and cloud" },
    ],
  },
  {
    label: "Academy",
    href: "/academy",
    intro: "Practical, project-based programmes that prepare people for the technology industry.",
    children: [
      { label: "All Programmes", href: "/academy/programmes", description: "AI, software development and finishing school" },
      { label: "AI Finishing School", href: "/academy/programmes/ai-finishing-school", description: "Our flagship industry-readiness programme" },
      { label: "Workshops & Corporate Training", href: "/academy/workshops", description: "Two-day workshops, bootcamps and team training" },
    ],
  },
  {
    label: "Innovations",
    href: "/innovations",
    intro: "Research, product development and intelligent systems built by Cognicsa.",
    children: [
      { label: "Product Development", href: "/innovations#product-development", description: "SaaS, business platforms and AI applications" },
      { label: "Research & Development", href: "/innovations#research-development", description: "Applied AI, automation and embedded research" },
      { label: "Intelligent Systems", href: "/innovations#intelligent-systems", description: "Connected hardware, IoT and edge AI" },
      { label: "Partner With Us", href: "/innovations#partner", description: "Product, research and technology partnerships" },
    ],
  },
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const divisions = [
  { name: "Cognicsa Technologies", href: "/technologies" },
  { name: "Cognicsa Academy", href: "/academy" },
  { name: "Cognicsa Innovations", href: "/innovations" },
] as const;
