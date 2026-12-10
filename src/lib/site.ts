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
  // City and region named in the SEO brief. Used for on-page copy and as the organisation's locality in
  // structured data. A street address is deliberately not published until it is verified.
  location: { city: "Bengaluru", region: "Karnataka", country: "IN" },
  /**
   * Every place the business operates from, as confirmed by the Cognicsa team: Bengaluru, India and Warsaw, Poland.
   * Only the city and country are published. No street address, registration or local-office claim is made for either.
   */
  locations: [
    { city: "Bengaluru", region: "Karnataka", country: "IN" },
    { city: "Warsaw", region: null, country: "PL" },
  ],
  /** ISO 3166-1 alpha-2 countries the business serves. */
  areaServed: ["IN", "PL"],
  /**
   * WhatsApp click-to-chat number in international format, digits only (e.g. 9198XXXXXXXX).
   * Set NEXT_PUBLIC_WHATSAPP_NUMBER to a verified company number. While it is empty, every WhatsApp
   * button on the site stays hidden — no number is ever invented.
   */
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "") || null,
  contact: {
    // PLACEHOLDER — confirm the public enquiry mailbox.
    email: "hello@cognicsa.com",
    // Official company telephone, confirmed by the Cognicsa team. Can be overridden under CMS → Settings.
    phone: "+48 729 495 004" as string | null,
    // PLACEHOLDER — add a registered / office address. Hidden while null.
    address: null as string | null,
    hours: "Monday to Friday, 9:30 am – 6:30 pm IST",
  },
  // Official profiles, confirmed by the Cognicsa team. Only profiles that are verified to exist belong here:
  // these URLs feed the footer, the Contact and About pages and the Organization `sameAs` list. Other networks can be
  // added under CMS → Settings → Social links once the profiles exist.
  social: [
    { label: "LinkedIn", href: "https://www.linkedin.com/company/cognicsa" },
    { label: "Instagram", href: "https://www.instagram.com/cognicsa/" },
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
      { label: "Four-Week AI Training", href: "/academy/programmes/four-week-ai-training", description: "Python, machine learning and generative AI" },
      { label: "Software Development Training", href: "/academy/programmes/software-development-training", description: "Full-stack, frontend and backend courses" },
      { label: "Workshops & Corporate Training", href: "/academy/workshops", description: "Two-day AI workshops, college sessions and team training" },
    ],
  },
  { label: "Innovations", href: "/innovations" },
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export type DivisionKey = "technologies" | "academy" | "innovations";

/** The three divisions, in navigation order. Each has its own indexable landing page. */
export const divisions = [
  { key: "technologies", name: "Cognicsa Technologies", short: "Technologies", href: "/technologies", line: "Software, AI, embedded & automation" },
  { key: "academy", name: "Cognicsa Academy", short: "Academy", href: "/academy", line: "Technology education & training" },
  { key: "innovations", name: "Cognicsa Innovations", short: "Innovations", href: "/innovations", line: "Products, research & intelligent systems" },
] as const satisfies readonly { key: DivisionKey; name: string; short: string; href: string; line: string }[];
