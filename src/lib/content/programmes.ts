import { courses, workshopFormats } from "./academy";
import type { WhatsAppContext } from "@/lib/whatsapp";

/**
 * SEO landing pages for individual Academy programmes.
 *
 * DRAFT CONTENT — module outlines, formats and FAQs are written from the programme descriptions
 * elsewhere on the site and must be reviewed by the Academy team before launch. Fees, batch dates,
 * certificates and placement outcomes are deliberately not stated: they are shared in counselling.
 */
export type Programme = {
  slug: string;
  path: string;
  parent: { name: string; path: string };
  /** Full <title>, used as written. */
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  highlight?: string[];
  intro: string;
  facts: { label: string; value: string }[];
  overview: { heading: string; text: string };
  audience: string;
  curriculumHeading: string;
  modules: { title: string; when?: string; items: string[] }[];
  outcomes: string[];
  faqs: { q: string; a: string }[];
  /** Which enquiry form fits: individual learners use the Academy form, institutions the general one. */
  enquiry: { kind: "academy"; programme: string } | { kind: "general"; enquiryType: "Academy & training" };
  enquiryCta: string;
  whatsapp: { context: WhatsAppContext; label: string };
  /** schema.org course mode(s). */
  courseMode: string[];
  /** ISO 8601 duration of the workload, when the programme has a fixed length. */
  workload?: string;
};

const swCourses = courses.filter((c) => c.track === "software-development");
const swWeeks = swCourses.map((c) => parseInt(c.duration, 10));
const twoDay = workshopFormats.find((w) => w.title === "Two-Day AI Workshop")!;
const college = workshopFormats.find((w) => w.title === "College Technical Workshops")!;

export const programmes: Programme[] = [
  {
    slug: "four-week-ai-training",
    path: "/academy/programmes/four-week-ai-training",
    parent: { name: "Programmes", path: "/academy/programmes" },
    metaTitle: "Four-Week AI Training Course in Bengaluru | Cognicsa Academy",
    metaDescription:
      "A practical four-week artificial intelligence course covering Python for AI, machine learning, generative AI and a guided project. Classroom and live online batches from Cognicsa Academy, Bengaluru.",
    eyebrow: "Cognicsa Academy · Four-Week AI Training",
    title: "Four-week AI training, from Python to a working project.",
    highlight: ["AI"],
    intro:
      "A focused introduction to artificial intelligence for students and early professionals: Python for AI, machine learning foundations and generative AI, ending with an application you build yourself.",
    facts: [
      { label: "Duration", value: "Four weeks" },
      { label: "Format", value: "Classroom / live online" },
      { label: "Level", value: "Beginner — no AI experience needed" },
    ],
    overview: {
      heading: "A practical first step into AI.",
      text: "Each week pairs short, structured lessons with hands-on lab work. Rather than surveying every topic, the course covers the core ideas you need to use AI properly — and you finish with a small project you can explain and show.",
    },
    audience:
      "College students, recent graduates and working professionals who want a structured, hands-on introduction to AI and machine learning before committing to a longer programme.",
    curriculumHeading: "Four weeks, four building blocks.",
    modules: [
      { title: "Python for AI", when: "Week 1", items: ["Python essentials for data work", "Notebooks and tooling", "Working with data in pandas", "Visualising data"] },
      { title: "Machine learning foundations", when: "Week 2", items: ["How supervised learning works", "Training models with scikit-learn", "Evaluating models honestly", "Common pitfalls"] },
      { title: "Generative AI", when: "Week 3", items: ["Large language models and prompting", "Calling AI APIs from Python", "Retrieval over your own documents", "Responsible use of AI"] },
      { title: "Project week", when: "Week 4", items: ["Build a small AI application", "Test and evaluate it", "Document your work", "Demo and feedback"] },
    ],
    outcomes: [
      "Write Python to load, clean and explore data",
      "Train and evaluate a machine learning model",
      "Use a large language model inside your own code",
      "Build, document and present a small AI application",
    ],
    faqs: [
      { q: "Do I need programming experience?", a: "No. Week 1 covers the Python you need. Basic comfort with a computer is enough, and counselling will help you judge readiness." },
      { q: "Is it classroom or online?", a: "Batches run in the classroom or live online, depending on the schedule. Your preferred mode is noted when you enquire." },
      { q: "How is this different from the AI Finishing School?", a: "This course is a four-week introduction to AI. The AI Finishing School is a longer industry-readiness programme with team projects, engineering practice and career preparation." },
      { q: "What will I build?", a: "A small AI application of your own in the final week — for example an assistant that answers questions over a set of documents — with a short demo and write-up." },
      { q: "How do I find out about fees and batch dates?", a: "Fees and upcoming batches are shared during a counselling session. Send an enquiry or message us on WhatsApp." },
    ],
    enquiry: { kind: "academy", programme: "Four-Week AI Training" },
    enquiryCta: "Enquire About This Course",
    whatsapp: { context: "academy", label: "Enquire About Courses" },
    courseMode: ["Onsite", "Online"],
    workload: "P4W",
  },
  {
    slug: "software-development-training",
    path: "/academy/programmes/software-development-training",
    parent: { name: "Programmes", path: "/academy/programmes" },
    metaTitle: "Software Development Training in Bengaluru | Full-Stack Courses | Cognicsa Academy",
    metaDescription:
      "Software development training in full-stack web development, frontend engineering and backend API development. Project-based courses with code review and team delivery at Cognicsa Academy, Bengaluru.",
    eyebrow: "Cognicsa Academy · Software Development",
    title: "Software development training built on real projects.",
    highlight: ["Software", "development"],
    intro:
      "Become a capable developer through project work across frontend, backend and data — using the tools, reviews and workflows professional teams use every day.",
    facts: [
      { label: "Courses", value: swCourses.map((c) => c.title).join(" · ") },
      { label: "Duration", value: `${Math.min(...swWeeks)} to ${Math.max(...swWeeks)} weeks per course` },
      { label: "Format", value: "Project-based, team delivery" },
    ],
    overview: {
      heading: "Learn by shipping working software.",
      text: "Every course is organised around building and deploying an application. You write code, receive code reviews, work in a team with Git and finish with projects you can show employers.",
    },
    audience: "Students, graduates and career-changers who want to become professional web or software developers, and developers who want to strengthen frontend or backend skills.",
    curriculumHeading: "Choose a course, or combine them.",
    modules: swCourses.map((c) => ({ title: c.title, when: `${c.duration} · ${c.level}`, items: c.modules })),
    outcomes: [
      "Build and deploy a full-stack web application",
      "Design REST APIs and relational databases",
      "Work in a team with Git, pull requests and code review",
      "Present a portfolio of documented projects",
    ],
    faqs: [
      { q: "Which course should I start with?", a: "Beginners usually start with Full-Stack Web Development. If you already build software, Frontend Engineering or Backend & API Development deepen one side. Counselling will help you choose." },
      { q: "Do I need a computer science degree?", a: "No. You need commitment and regular practice time. Some programming exposure helps for the frontend and backend courses." },
      { q: "Will I work on team projects?", a: "Yes. Projects are delivered with Git workflows, code review and stand-ups, the way professional software teams work." },
      { q: "How do I find out about fees and batch dates?", a: "Fees and upcoming batches are shared during a counselling session. Send an enquiry or message us on WhatsApp." },
    ],
    enquiry: { kind: "academy", programme: "Software Development" },
    enquiryCta: "Enquire About Courses",
    whatsapp: { context: "academy", label: "Enquire About Courses" },
    courseMode: ["Onsite", "Blended"],
  },
  {
    slug: "two-day-ai-workshop",
    path: "/academy/workshops/two-day-ai-workshop",
    parent: { name: "Workshops", path: "/academy/workshops" },
    metaTitle: "Two-Day AI Workshop for Students & Colleges | Cognicsa Academy",
    metaDescription:
      "A hands-on two-day AI workshop for students and colleges: generative AI, prompting and AI APIs on day one, then teams build and present a working AI application. From Cognicsa Academy, Bengaluru.",
    eyebrow: "Cognicsa Academy · Workshops",
    title: "A two-day AI workshop that ends in a working app.",
    highlight: ["AI"],
    intro: twoDay.summary,
    facts: [
      { label: "Duration", value: "Two days" },
      { label: "Audience", value: twoDay.audience },
      { label: "Format", value: "On campus, at your venue or online" },
    ],
    overview: {
      heading: "Learn AI by building with it.",
      text: "Day one explains how modern AI works and gets everyone using it hands-on. Day two is a guided build: participants work in small teams to create and present an AI application of their own.",
    },
    audience: "College students, student clubs and early professionals who want a practical introduction to AI and generative AI in a short, intensive format.",
    curriculumHeading: "Two days, from first prompt to final demo.",
    modules: [
      { title: "Understand and use AI", when: "Day 1", items: ["What AI, machine learning and generative AI are", "Prompting techniques that work", "Calling an AI API from Python", "Responsible and safe use of AI"] },
      { title: "Build and present", when: "Day 2", items: ["Plan an AI application in teams", "Build it with guidance from engineers", "Test it on real examples", "Present and get feedback"] },
    ],
    outcomes: ["Explain how generative AI works and where it fails", "Use AI tools and APIs effectively", "Build a simple AI application in a team", "Present a working demo"],
    faqs: [
      { q: "Do participants need coding experience?", a: "Basic familiarity with programming helps on day two, but teams are mixed and guided, so beginners can take part fully." },
      { q: "Can you run the workshop at our college?", a: "Yes. The workshop can run on your campus, at another venue or online. Share your preferred dates and group size when you enquire." },
      { q: "What do participants need to bring?", a: "A laptop with internet access. Setup instructions are shared before the workshop." },
      { q: "How do we find out about fees and dates?", a: "Send an enquiry or message us on WhatsApp with your group size and preferred dates, and we will share a proposal." },
    ],
    enquiry: { kind: "academy", programme: "Two-Day AI Workshop" },
    enquiryCta: "Register Interest",
    whatsapp: { context: "academy", label: "Enquire About the Workshop" },
    courseMode: ["Onsite", "Online"],
    workload: "P2D",
  },
  {
    slug: "college-workshops",
    path: "/academy/workshops/college-workshops",
    parent: { name: "Workshops", path: "/academy/workshops" },
    metaTitle: "College Technical Workshops on AI, Full-Stack & IoT | Cognicsa Academy",
    metaDescription:
      "Technical workshops for engineering and computer science colleges on AI, generative AI, full-stack development, IoT and software engineering practice, aligned to your curriculum. From Cognicsa Academy, Bengaluru.",
    eyebrow: "Cognicsa Academy · College Workshops",
    title: "Technical workshops for colleges, run by practising engineers.",
    highlight: ["colleges,"],
    intro: college.summary,
    facts: [
      { label: "Duration", value: "One to three days" },
      { label: "Audience", value: college.audience },
      { label: "Format", value: "On campus or online" },
    ],
    overview: {
      heading: "Industry practice, brought to your campus.",
      text: "We plan each workshop with your department: the topic, the students' level and how it fits your curriculum. Sessions are hands-on, and every participant leaves having built something.",
    },
    audience: "Engineering, computer science and IT departments, placement cells and technical clubs that want to give students practical exposure to current technology.",
    curriculumHeading: "Topics colleges choose most.",
    modules: [
      { title: "AI & generative AI", items: ["Machine learning foundations", "Generative AI and prompting", "Building with AI APIs", "Mini project"] },
      { title: "Full-stack development", items: ["Modern web fundamentals", "APIs and databases", "Deploying an application", "Mini project"] },
      { title: "IoT & embedded systems", items: ["Sensors and microcontrollers", "Connectivity and data", "Dashboards for device data", "Mini project"] },
      { title: "Software engineering practice", items: ["Git and collaboration", "Code review", "Testing basics", "Agile teamwork"] },
    ],
    outcomes: [
      "A workshop agenda aligned to your curriculum and students' level",
      "Hands-on sessions where every participant builds something",
      "Exposure to how industry engineering teams work",
      "A clear next step for students who want to go further",
    ],
    faqs: [
      { q: "Can the workshop be tailored to our syllabus?", a: "Yes. We agree the topic, depth and duration with your department before the workshop." },
      { q: "How many students can attend?", a: "Group size depends on the topic and the lab setup. Tell us your expected numbers and we will plan sessions to keep them hands-on." },
      { q: "Do you run workshops outside Bengaluru?", a: "Workshops can be arranged on campus or delivered online. Share your location and preferred dates when you enquire." },
      { q: "How do we arrange a workshop?", a: "Send the request form or message us on WhatsApp with the topic, audience and dates. We will respond with a proposed agenda." },
    ],
    enquiry: { kind: "general", enquiryType: "Academy & training" },
    enquiryCta: "Request a Workshop",
    whatsapp: { context: "academy", label: "Enquire About Workshops" },
    courseMode: ["Onsite", "Online"],
  },
];

export const getProgramme = (slug: string) => programmes.find((p) => p.slug === slug)!;
