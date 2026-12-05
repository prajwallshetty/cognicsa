import { BrainCircuit, Code2, GraduationCap, Presentation, type LucideIcon } from "lucide-react";

export type Track = {
  id: string;
  title: string;
  icon: LucideIcon;
  summary: string;
  topics: string[];
  format: string;
  href: string;
};

/**
 * Programme tracks. Durations shown are programme formats; batch dates,
 * fees and seat availability are intentionally not published here and are
 * shared during counselling.
 */
export const tracks: Track[] = [
  {
    id: "ai-applied-technology",
    title: "AI & Applied Technology",
    icon: BrainCircuit,
    summary: "Learn to build working AI applications — from Python fundamentals to generative AI and automation.",
    topics: ["Artificial Intelligence", "Machine Learning", "Generative AI", "Python programming", "AI application development", "AI automation"],
    format: "Structured modules with weekly builds",
    href: "/academy/programmes#ai-applied-technology",
  },
  {
    id: "software-development",
    title: "Software Development",
    icon: Code2,
    summary: "Become a capable full-stack developer through real project work across frontend, backend and data.",
    topics: ["Full-stack development", "Frontend engineering", "Backend development", "Database engineering", "API development", "Software project development"],
    format: "Project-based, team delivery",
    href: "/academy/programmes/software-development-training",
  },
  {
    id: "finishing-school",
    title: "Professional Finishing School",
    icon: GraduationCap,
    summary: "A four-to-six-month industry-readiness programme combining applied AI, engineering practice and career preparation.",
    topics: ["Programming foundations", "Applied AI", "Practical projects", "Git & collaboration", "Portfolio development", "Interview preparation"],
    format: "Four to six months, cohort-based",
    href: "/academy/programmes/ai-finishing-school",
  },
  {
    id: "workshops",
    title: "Workshops & Corporate Training",
    icon: Presentation,
    summary: "Focused, hands-on learning for colleges and teams — from two-day AI workshops to custom programmes.",
    topics: ["Two-day AI workshops", "College technical workshops", "Corporate technology training", "Practical bootcamps", "Custom learning programmes"],
    format: "One day to several weeks",
    href: "/academy/workshops",
  },
];

export type Course = {
  id: string;
  track: string;
  title: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  duration: string;
  mode: string;
  summary: string;
  outcomes: string[];
  modules: string[];
};

export const courses: Course[] = [
  {
    id: "python-for-ai",
    track: "ai-applied-technology",
    title: "Python for AI",
    level: "Beginner",
    duration: "6 weeks",
    mode: "Classroom / Live online",
    summary: "Programming fundamentals in Python with a focus on data handling and the libraries used in AI work.",
    outcomes: ["Write clean, structured Python", "Work with files, APIs and data", "Use NumPy and pandas confidently"],
    modules: ["Python fundamentals", "Data structures & functions", "Working with data", "NumPy & pandas", "Mini project"],
  },
  {
    id: "applied-machine-learning",
    track: "ai-applied-technology",
    title: "Applied Machine Learning",
    level: "Intermediate",
    duration: "8 weeks",
    mode: "Classroom / Live online",
    summary: "Build, evaluate and deploy machine learning models on realistic datasets.",
    outcomes: ["Frame problems as ML tasks", "Train and evaluate models honestly", "Deploy a model behind an API"],
    modules: ["ML foundations", "Feature engineering", "Supervised learning", "Evaluation & validation", "Model deployment"],
  },
  {
    id: "generative-ai-engineering",
    track: "ai-applied-technology",
    title: "Generative AI Engineering",
    level: "Intermediate",
    duration: "8 weeks",
    mode: "Classroom / Live online",
    summary: "Design and build LLM-powered applications, retrieval systems and AI agents.",
    outcomes: ["Integrate LLM APIs into applications", "Build RAG systems with evaluation", "Design tool-using AI agents"],
    modules: ["LLM fundamentals & prompting", "Embeddings & vector search", "Retrieval-augmented generation", "Agents & tool use", "Capstone application"],
  },
  {
    id: "ai-automation",
    track: "ai-applied-technology",
    title: "AI Automation",
    level: "Beginner",
    duration: "4 weeks",
    mode: "Live online / Weekend",
    summary: "Automate everyday business workflows by combining AI models with integration tools.",
    outcomes: ["Map processes for automation", "Connect AI to business tools", "Build reliable automated workflows"],
    modules: ["Process mapping", "AI building blocks", "Integrations & webhooks", "Workflow project"],
  },
  {
    id: "full-stack-development",
    track: "software-development",
    title: "Full-Stack Web Development",
    level: "Beginner",
    duration: "16 weeks",
    mode: "Classroom / Hybrid",
    summary: "Build complete web applications with modern frontend, backend and database technologies.",
    outcomes: ["Build responsive interfaces", "Design REST APIs and data models", "Ship a deployed full-stack project"],
    modules: ["HTML, CSS & JavaScript", "React & TypeScript", "Node.js & APIs", "Databases & SQL", "Deployment & team project"],
  },
  {
    id: "frontend-engineering",
    track: "software-development",
    title: "Frontend Engineering",
    level: "Intermediate",
    duration: "8 weeks",
    mode: "Live online",
    summary: "Professional frontend practice: component architecture, accessibility, performance and testing.",
    outcomes: ["Architect scalable component systems", "Meet accessibility standards", "Test and optimise interfaces"],
    modules: ["Advanced React patterns", "State & data fetching", "Accessibility", "Performance", "Testing"],
  },
  {
    id: "backend-api-development",
    track: "software-development",
    title: "Backend & API Development",
    level: "Intermediate",
    duration: "8 weeks",
    mode: "Live online",
    summary: "Design secure, well-structured services, APIs and data layers.",
    outcomes: ["Design and version APIs", "Model data in SQL and NoSQL", "Secure and test backend services"],
    modules: ["Service design", "API design & documentation", "Database engineering", "Auth & security", "Testing & observability"],
  },
];

export type FinishingSchoolPhase = { phase: string; title: string; weeks: string; items: string[] };

export const finishingSchool = {
  duration: "Four to six months",
  format: "Cohort-based, classroom and hybrid options",
  eligibility: "Graduates and final-year students in engineering, computer applications, science and related fields. No prior industry experience required.",
  phases: [
    { phase: "01", title: "Programming Foundations", weeks: "Month 1", items: ["Python and core programming", "Data structures and problem solving", "Linux, terminal and tooling", "Git fundamentals"] },
    { phase: "02", title: "Software Engineering Practice", weeks: "Month 2", items: ["Web fundamentals and APIs", "Databases and SQL", "Git workflows and code review", "Testing basics"] },
    { phase: "03", title: "Applied AI", weeks: "Months 3–4", items: ["Machine learning essentials", "Generative AI and LLM integration", "Retrieval and AI agents", "Responsible AI practice"] },
    { phase: "04", title: "Industry Projects", weeks: "Months 4–5", items: ["Team-based capstone project", "Agile delivery and stand-ups", "Documentation and demos", "Supervised industry project, where available"] },
    { phase: "05", title: "Career Readiness", weeks: "Final month", items: ["Portfolio and GitHub profile", "Technical assessments", "Mock interviews", "Professional communication"] },
  ] satisfies FinishingSchoolPhase[],
  outcomes: [
    "Build and deploy complete applications that use AI meaningfully",
    "Collaborate professionally using Git, code review and agile practice",
    "Present a portfolio of real projects with documentation",
    "Approach technical interviews and assessments with confidence",
    "Communicate clearly in professional technical settings",
  ],
};

export const academyFaqs = [
  { q: "Who are the programmes designed for?", a: "Students, recent graduates, career changers and working professionals. Each programme lists its recommended starting level, and counselling helps you choose the right one." },
  { q: "Are classes online or in person?", a: "Programmes run in classroom, live online or hybrid formats depending on the course and batch. Your preferred mode can be noted on the enquiry form." },
  { q: "What will I build during the programme?", a: "Every programme is project-based. You will build working applications and leave with code, documentation and demos you can show to employers." },
  { q: "Do you provide placement?", a: "We provide structured career preparation — portfolio reviews, technical assessments and mock interviews — and share industry project or internship opportunities where available. We do not guarantee placement." },
  { q: "How do I learn about fees and batch dates?", a: "Fees, schedules and seat availability vary by programme and batch. Book a counselling session and we will share current details." },
  { q: "Do you run workshops for colleges and companies?", a: "Yes. We run two-day AI workshops, technical workshops for colleges and custom training for corporate teams." },
];

/** Workshop formats offered on request. */
export const workshopFormats = [
  { title: "Two-Day AI Workshop", duration: "2 days", audience: "Colleges, students, early professionals", summary: "A hands-on introduction to AI and generative AI where participants build and present a working AI application." },
  { title: "College Technical Workshops", duration: "1–3 days", audience: "Engineering and computer science departments", summary: "Practical sessions on AI, full-stack development, IoT or software engineering practice aligned to your curriculum." },
  { title: "Corporate Technology Training", duration: "Custom", audience: "Engineering, product and operations teams", summary: "Role-specific training on applied AI, modern development practices and automation for working teams." },
  { title: "Practical Bootcamps", duration: "1–4 weeks", audience: "Students and professionals", summary: "Intensive, build-focused programmes that take participants from fundamentals to a finished project." },
  { title: "Custom Learning Programmes", duration: "Custom", audience: "Institutions and organisations", summary: "Programmes co-designed with you around specific skills, tools and outcomes." },
];

/**
 * Public workshop calendar. Add scheduled sessions here; the calendar
 * renders them automatically. Use ISO dates (YYYY-MM-DD).
 */
export type ScheduledWorkshop = { title: string; date: string; location: string; mode: "In person" | "Online" | "Hybrid"; registerHref?: string };
export const scheduledWorkshops: ScheduledWorkshop[] = [];

/** Verified student testimonials only. Rendered when non-empty. */
export const testimonials: { quote: string; name: string; programme: string }[] = [];
