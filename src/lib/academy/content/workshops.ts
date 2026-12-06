export type Workshop = {
  slug: string;
  name: string;
  duration: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  lead: string;
  audience: string[];
  outcomes: string[];
  agenda: { day: string; items: string[] }[];
  deliverables: string[];
  requirements: string[];
  faqs: { q: string; a: string }[];
  waMessage: string;
};

export const workshops: Workshop[] = [
  {
    slug: "two-day-ai-workshop",
    name: "Two-Day AI Workshop",
    duration: "2 days",
    metaTitle: "Two-Day AI Workshop in Bengaluru — Hands-On AI for Students",
    metaDescription: "A hands-on two-day AI workshop in Bengaluru: understand modern AI, build a working AI application and present it. For students, colleges and early professionals.",
    h1: "Two-Day AI Workshop in Bengaluru",
    lead: "Two focused days: learn how modern AI works, then build and present a working AI application.",
    audience: ["Engineering and science students", "College clubs, departments and student chapters", "Early-career professionals"],
    outcomes: ["Explain how modern AI models work and where they fail", "Write effective prompts and evaluate AI output", "Build a small working AI application", "Present your project and plan next learning steps"],
    agenda: [
      { day: "Day 1 — Understand and use AI", items: ["How modern AI works, in plain language", "Prompting techniques and evaluating output", "Calling an AI model from code", "Mini-build: a first AI feature"] },
      { day: "Day 2 — Build and present", items: ["Grounding AI with your own documents", "Team build session with mentor support", "Project presentations and feedback", "Where to go next: learning paths"] },
    ],
    deliverables: ["A working project each participant or team can demonstrate", "Reference material from the sessions", "Certificate of participation"],
    requirements: ["A laptop with a modern browser and internet access", "No prior AI experience; basic programming helps but is optional"],
    faqs: [
      { q: "Is the workshop open to individuals?", a: "Public workshop dates are published when scheduled. Colleges and groups can request a dedicated session through the enquiry form." },
      { q: "What is the fee?", a: "Fees depend on group size, location and format, and are shared in writing after you enquire." },
    ],
    waMessage: "Hi Cognicsa Academy, I'd like to enquire about the Two-Day AI Workshop in Bengaluru.",
  },
  {
    slug: "college-ai-workshops",
    name: "College AI Workshops",
    duration: "1–3 days",
    metaTitle: "AI Workshops for Colleges in Bengaluru and India",
    metaDescription: "Hands-on AI and technology workshops for engineering and science colleges: customised sessions on AI, generative AI, Python and software development.",
    h1: "AI Workshops for Colleges",
    lead: "Practical, curriculum-aligned workshops for departments, clubs and placement cells — designed with your faculty.",
    audience: ["Engineering and computer applications departments", "Technical clubs and student chapters", "Training and placement cells"],
    outcomes: ["Give students hands-on exposure to applied AI and modern software practice", "Complement your curriculum with project-based sessions", "Equip faculty with current practical context"],
    agenda: [
      { day: "Typical format (customised with you)", items: ["Planning call to agree goals, audience size and prerequisites", "One to three days of hands-on sessions on AI, generative AI, Python or software development", "A guided mini-project with mentor support", "Showcase and feedback session"] },
    ],
    deliverables: ["A session plan agreed with your faculty", "Hands-on exercises and reference material", "Certificates of participation for attendees"],
    requirements: ["A classroom or lab with internet access and a projector", "Student laptops or lab machines (details agreed in the planning call)"],
    faqs: [
      { q: "Do you travel outside Bengaluru?", a: "We are based in Bengaluru and plan to serve colleges across India. Travel and online formats are discussed case by case." },
      { q: "Can the topics be customised?", a: "Yes. Topics, duration and depth are agreed with your faculty before the workshop." },
    ],
    waMessage: "Hi Cognicsa Academy, we'd like to arrange an AI workshop for our college. Please share the process and details.",
  },
];
export const getWorkshop = (slug: string) => workshops.find((w) => w.slug === slug);
