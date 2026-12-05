/**
 * Programme catalogue.
 *
 * DRAFT CURRICULA — the syllabus, weekly outcomes, projects and assessments
 * below are original drafts written for the Academy to review and approve.
 * Fees, batch dates and seat availability are deliberately NOT published:
 * add them to `fees` and `batches` once confirmed (see LAUNCH-CHECKLIST.md).
 */
export type Week = { w: string; title: string; outcome: string };
export type Course = {
  slug: string;
  name: string;
  short: string;
  level: "Beginner" | "Beginner to Intermediate" | "Intermediate";
  duration: string;
  durationIso: string;
  weeksTotal: number;
  mode: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  lead: string;
  overview: string[];
  audience: string[];
  eligibility: string;
  syllabus: { title: string; topics: string[] }[];
  weeks: Week[];
  projects: { title: string; text: string }[];
  assessment: string[];
  careers: string[];
  tools: string[];
  faqs: { q: string; a: string }[];
  waMessage: string;
  related: string[];
  /** Fee string once confirmed, e.g. "₹XX,XXX incl. GST". Null = shared during counselling. */
  fees: string | null;
  /** Confirmed batches. Empty = shared during counselling. */
  batches: { start: string; schedule: string; mode: string }[];
};

const commonFaqs = (name: string) => [
  { q: "How do I know current fees and batch dates?", a: `Fees, schedules and seat availability for ${name} change by batch. Request counselling or message us on WhatsApp and we will share the current details in writing.` },
  { q: "Do you guarantee placement?", a: "No. We provide structured career preparation — portfolio and GitHub review, technical assessments and mock interviews — but we do not guarantee jobs, salaries or placement outcomes." },
  { q: "Is the programme classroom or online?", a: "Formats vary by batch (classroom, live online or hybrid). Tell us your preference on the admissions form and we will confirm what is available for the batch you are considering." },
];

export const courses: Course[] = [
  {
    slug: "ai-machine-learning",
    name: "AI & Machine Learning",
    short: "AI & ML",
    level: "Beginner to Intermediate",
    duration: "8 weeks",
    durationIso: "P8W",
    weeksTotal: 8,
    mode: "Classroom, live online or hybrid (confirmed per batch)",
    metaTitle: "AI & Machine Learning Course in Bengaluru",
    metaDescription: "A practical 8-week AI and machine learning course in Bengaluru: Python, data handling, model training, evaluation and deployment, taught through hands-on projects.",
    h1: "AI & Machine Learning Course in Bengaluru",
    lead: "Learn how machine learning actually works — then build, evaluate and deploy models on realistic datasets, not toy examples.",
    overview: [
      "This programme takes you from working with data in Python to training, evaluating and serving machine learning models. The emphasis is on practice: every week ends with something you built, and every model you train is evaluated honestly rather than just scored once.",
      "You will learn to frame a business problem as a machine learning task, prepare data, choose between model families, avoid common mistakes such as data leakage, and put a model behind a simple API so that other software can use it.",
      "The programme is taught in Bengaluru and designed for learners from across India. Exact batch formats are confirmed during counselling.",
    ],
    audience: ["Engineering, computer science and science students who want job-relevant AI skills", "Recent graduates preparing for AI and data roles", "Software developers moving into machine learning", "Analysts who want to build predictive models"],
    eligibility: "Basic comfort with programming logic and school-level mathematics. If you have not written Python before, start with the Python Programming course or tell us at counselling.",
    syllabus: [
      { title: "Foundations", topics: ["Python for data work", "NumPy and pandas", "Exploratory analysis and visualisation"] },
      { title: "Core machine learning", topics: ["Problem framing and baselines", "Regression and classification", "Feature engineering", "Trees and ensembles"] },
      { title: "Doing it properly", topics: ["Train/validation/test discipline", "Metrics that match the problem", "Cross-validation and leakage", "Error analysis"] },
      { title: "Shipping", topics: ["Saving and loading models", "Serving a model through an API", "Monitoring basics", "Responsible and fair use"] },
    ],
    weeks: [
      { w: "Week 1", title: "Python and data handling", outcome: "Load, clean and summarise a real dataset using pandas." },
      { w: "Week 2", title: "Exploration and visualisation", outcome: "Find and communicate patterns and data-quality problems." },
      { w: "Week 3", title: "Your first models", outcome: "Frame a problem, set a baseline and train a first regression or classification model." },
      { w: "Week 4", title: "Features and model families", outcome: "Improve a model through feature engineering and compare tree-based models." },
      { w: "Week 5", title: "Evaluation", outcome: "Choose metrics that fit the problem and explain a model's errors." },
      { w: "Week 6", title: "Validation and leakage", outcome: "Validate correctly with cross-validation and spot data leakage." },
      { w: "Week 7", title: "Deployment", outcome: "Serve a trained model through a documented API." },
      { w: "Week 8", title: "Capstone and review", outcome: "Present an end-to-end project with evaluation and limitations." },
    ],
    projects: [
      { title: "Weekly build notebooks", text: "A short, reviewed notebook each week applying that week's skills to a new dataset." },
      { title: "Prediction API", text: "Train a model and expose it through an API with input validation and documentation." },
      { title: "Capstone", text: "An end-to-end project of your choice from a reviewed shortlist: data, model, evaluation report and demo." },
    ],
    assessment: ["Weekly practical exercises with written feedback", "Mid-programme practical assessment", "Capstone presentation and code review", "Certificate of completion on meeting attendance and assessment criteria (criteria shared at enrolment)"],
    careers: ["Junior machine learning / AI engineer roles", "Data analyst and data scientist (entry-level) pathways", "Software developer adding ML features", "A foundation for the AI Finishing School"],
    tools: ["Python", "NumPy", "pandas", "scikit-learn", "Jupyter", "Git and GitHub", "FastAPI"],
    faqs: [
      { q: "Do I need strong mathematics?", a: "School-level mathematics is enough to start. Concepts such as averages, probability and simple algebra are introduced as they are needed, with a focus on intuition and practice." },
      { q: "How is this different from the AI Finishing School?", a: "This is a focused 8-week machine learning programme. The AI Finishing School is a longer programme that adds software engineering practice, generative AI, team projects and career preparation." },
      ...commonFaqs("AI & Machine Learning"),
    ],
    waMessage: "Hi Cognicsa Academy, I'd like to know more about the AI & Machine Learning course (8 weeks) — fees, batches and eligibility.",
    related: ["python-programming", "generative-ai", "ai-finishing-school"],
    fees: null,
    batches: [],
  },
  {
    slug: "ai-finishing-school",
    name: "AI Finishing School",
    short: "AI Finishing School",
    level: "Beginner to Intermediate",
    duration: "6 months",
    durationIso: "P6M",
    weeksTotal: 24,
    mode: "Cohort-based; classroom and hybrid options (confirmed per batch)",
    metaTitle: "AI Finishing School in Bengaluru — 6-Month Programme",
    metaDescription: "A six-month AI Finishing School in Bengaluru combining Python, software engineering, machine learning, generative AI, team projects and career preparation.",
    h1: "AI Finishing School in Bengaluru — a Six-Month Industry-Readiness Programme",
    lead: "Six months of structured, project-based learning that turns a degree into a portfolio: programming, software engineering, applied AI and career preparation.",
    overview: [
      "Many graduates know the theory but have not built and shipped anything. The AI Finishing School closes that gap. Over six months you move from programming foundations through software engineering practice and applied AI to a team capstone project, finishing with a month of career preparation.",
      "The programme is cohort-based so you learn alongside peers, review each other's code and work in teams the way engineering organisations do — with Git, pull requests, stand-ups and demos.",
      "We do not promise placement. We promise a rigorous curriculum, honest feedback and a portfolio of real work you can show.",
    ],
    audience: ["Final-year students and graduates in engineering, computer applications and science", "Graduates who want hands-on, job-relevant skills before applying for technology roles", "Career changers with a strong learning commitment"],
    eligibility: "Graduates and final-year students in engineering, computer applications, science and related fields. No prior industry experience required; basic programming exposure helps. Eligibility is confirmed at counselling.",
    syllabus: [
      { title: "Month 1 — Programming foundations", topics: ["Python and core programming", "Data structures and problem solving", "Linux, terminal and tooling", "Git fundamentals"] },
      { title: "Month 2 — Software engineering practice", topics: ["Web fundamentals and APIs", "Databases and SQL", "Git workflows and code review", "Testing basics"] },
      { title: "Months 3–4 — Applied AI", topics: ["Machine learning essentials", "Generative AI and LLM integration", "Retrieval-augmented generation and AI agents", "Evaluation and responsible AI practice"] },
      { title: "Months 4–5 — Team projects", topics: ["Team-based capstone", "Agile delivery and stand-ups", "Documentation and demos", "Supervised industry project, where available"] },
      { title: "Month 6 — Career readiness", topics: ["Portfolio and GitHub profile", "Technical assessments", "Mock interviews", "Professional communication"] },
    ],
    weeks: [
      { w: "Weeks 1–2", title: "Python foundations", outcome: "Write structured Python programs and use the terminal and Git." },
      { w: "Weeks 3–4", title: "Data structures and problem solving", outcome: "Solve problems with core data structures and explain trade-offs." },
      { w: "Weeks 5–6", title: "Web and APIs", outcome: "Build and consume a REST API." },
      { w: "Weeks 7–8", title: "Databases and testing", outcome: "Model data in SQL and write automated tests." },
      { w: "Weeks 9–10", title: "Machine learning essentials", outcome: "Train and evaluate models on real datasets." },
      { w: "Weeks 11–12", title: "Model deployment", outcome: "Serve a model through an API and document it." },
      { w: "Weeks 13–14", title: "Generative AI and LLM apps", outcome: "Integrate an LLM into an application with prompt design and guardrails." },
      { w: "Weeks 15–16", title: "Retrieval and agents", outcome: "Build and evaluate a retrieval-augmented system and a tool-using agent." },
      { w: "Weeks 17–20", title: "Team capstone", outcome: "Deliver a team project using agile practice, code review and CI." },
      { w: "Weeks 21–22", title: "Industry project or extended build", outcome: "Extend the capstone or complete a supervised project, where available." },
      { w: "Weeks 23–24", title: "Career readiness", outcome: "Finalise a portfolio, complete mock interviews and technical assessments." },
    ],
    projects: [
      { title: "Foundation projects", text: "Small programs and a tested API that prove the fundamentals." },
      { title: "Applied AI build", text: "A machine learning or LLM-based application with evaluation, built individually." },
      { title: "Team capstone", text: "A multi-person project delivered with Git workflows, reviews, documentation and a final demo." },
    ],
    assessment: ["Fortnightly practical reviews", "Code-review participation", "Capstone demo and documentation review", "Technical assessment and mock interviews in the final month", "Certificate of completion on meeting published criteria"],
    careers: ["Entry-level software developer and AI engineer pathways", "Junior machine learning and LLM application roles", "Internships and industry projects where available", "No placement or salary is guaranteed"],
    tools: ["Python", "Git and GitHub", "SQL", "FastAPI", "scikit-learn", "LLM APIs", "Vector search", "Docker (introductory)"],
    faqs: [
      { q: "What makes a finishing school different from a regular course?", a: "A finishing school is designed to bridge the gap between a degree and a first technology job: it combines fundamentals, applied AI, engineering practice, team projects and interview preparation in one structured programme." },
      { q: "Is prior coding experience required?", a: "No industry experience is needed, but some exposure to programming is helpful. If you are new to Python, we may suggest completing Python Programming first. Counselling will advise you." },
      ...commonFaqs("the AI Finishing School"),
    ],
    waMessage: "Hi Cognicsa Academy, I'm interested in the 6-month AI Finishing School in Bengaluru. Please share eligibility, fees and the next batch details.",
    related: ["four-week-ai-training", "ai-machine-learning", "software-development"],
    fees: null,
    batches: [],
  },
  {
    slug: "four-week-ai-training",
    name: "Four-Week AI Training",
    short: "4-Week AI Training",
    level: "Beginner",
    duration: "4 weeks",
    durationIso: "P4W",
    weeksTotal: 4,
    mode: "Live online, weekend or classroom (confirmed per batch)",
    metaTitle: "4-Week AI Training in Bengaluru — Practical AI for Beginners",
    metaDescription: "A four-week practical AI training in Bengaluru for students and professionals: use AI tools, build a working AI application and automate real workflows.",
    h1: "Four-Week AI Training in Bengaluru",
    lead: "A fast, practical introduction to AI: understand what it can and cannot do, use it well, and build a working AI application in four weeks.",
    overview: [
      "This short programme is for people who want to become productive with AI quickly. It focuses on practical use: understanding how modern AI models behave, designing good prompts, connecting models to data and tools, and shipping a small working application.",
      "It suits students who want a first practical AI project for their portfolio, and professionals who want to automate parts of their work responsibly.",
    ],
    audience: ["College students looking for a first practical AI project", "Working professionals who want to apply AI in their work", "Learners who want to try AI before committing to a longer programme"],
    eligibility: "No prior AI experience. Basic computer literacy is required; some programming exposure is helpful but not mandatory for the automation modules.",
    syllabus: [
      { title: "How AI works, in practice", topics: ["What modern AI models can and cannot do", "Prompting techniques that work", "Evaluating output and spotting hallucination"] },
      { title: "Building with AI", topics: ["Calling AI models from code", "Working with your own documents", "Simple retrieval-based assistants"] },
      { title: "Automation", topics: ["Mapping a workflow to automate", "Connecting AI to business tools", "Reliability, privacy and human review"] },
    ],
    weeks: [
      { w: "Week 1", title: "Understanding AI", outcome: "Explain how AI models behave and write prompts that give reliable results." },
      { w: "Week 2", title: "Building with AI models", outcome: "Create a small application that calls an AI model." },
      { w: "Week 3", title: "AI with your data", outcome: "Build an assistant that answers questions from a set of documents." },
      { w: "Week 4", title: "Automation and showcase", outcome: "Automate a workflow end to end and present your project." },
    ],
    projects: [
      { title: "Document assistant", text: "A small question-answering assistant grounded in a document set you choose." },
      { title: "Workflow automation", text: "An automated workflow that combines AI with at least one business tool." },
    ],
    assessment: ["Weekly practical tasks", "Final project showcase with feedback", "Certificate of completion on meeting published criteria"],
    careers: ["A practical starting point for AI-related roles", "Useful for adding AI skills to your current role", "A natural step into AI & Machine Learning or the AI Finishing School"],
    tools: ["Large language models via API", "Python (introductory)", "Spreadsheet and workflow tools", "Git and GitHub"],
    faqs: [
      { q: "Is this enough to get an AI job?", a: "It is an introduction, not a job guarantee. It is designed to give you practical skills and a first project, and to help you decide whether to continue with a longer programme." },
      { q: "Can I join if I am not a programmer?", a: "Yes, for most of the programme. The automation modules use low-code tools, and the programming parts are introduced from basics. Tell us your background at counselling." },
      ...commonFaqs("the four-week AI training"),
    ],
    waMessage: "Hi Cognicsa Academy, I'd like details of the 4-week AI training — dates, fees and format.",
    related: ["generative-ai", "ai-machine-learning", "ai-finishing-school"],
    fees: null,
    batches: [],
  },
  {
    slug: "generative-ai",
    name: "Generative AI",
    short: "Generative AI",
    level: "Intermediate",
    duration: "8 weeks",
    durationIso: "P8W",
    weeksTotal: 8,
    mode: "Classroom, live online or hybrid (confirmed per batch)",
    metaTitle: "Generative AI Course in Bengaluru — Build LLM Applications",
    metaDescription: "An 8-week generative AI course in Bengaluru: LLM fundamentals, embeddings, retrieval-augmented generation, agents and evaluation, with a capstone application.",
    h1: "Generative AI Course in Bengaluru",
    lead: "Build real applications on large language models: prompting, embeddings, retrieval, agents — and the evaluation practices that make them trustworthy.",
    overview: [
      "Generative AI is easy to demo and hard to make reliable. This programme teaches both: how to build useful LLM-powered applications and how to measure whether they actually work.",
      "You will design prompts, work with embeddings and vector search, build retrieval-augmented generation (RAG) systems over your own data, create tool-using agents, and write evaluations that catch regressions. Responsible use, privacy and cost awareness are part of every module.",
    ],
    audience: ["Developers and engineering graduates who want to build LLM applications", "Data and ML practitioners adding generative AI to their toolkit", "Product-minded learners with Python experience"],
    eligibility: "Working knowledge of Python (functions, files, APIs). Completing Python Programming or a similar course is sufficient preparation.",
    syllabus: [
      { title: "LLM foundations", topics: ["How language models work at a practical level", "Prompting and structured output", "Cost, latency and context limits"] },
      { title: "Grounding with data", topics: ["Embeddings and vector search", "Chunking and indexing documents", "Retrieval-augmented generation"] },
      { title: "Agents and tools", topics: ["Function calling and tool use", "Agent design patterns and their failure modes", "Human-in-the-loop design"] },
      { title: "Quality and safety", topics: ["Building evaluation sets", "Regression testing prompts", "Privacy, safety and responsible use"] },
    ],
    weeks: [
      { w: "Week 1", title: "LLM fundamentals", outcome: "Use an LLM API and control output with structured prompts." },
      { w: "Week 2", title: "Prompt engineering patterns", outcome: "Apply reusable prompt patterns and compare their reliability." },
      { w: "Week 3", title: "Embeddings and search", outcome: "Build semantic search over a document collection." },
      { w: "Week 4", title: "RAG systems", outcome: "Build a retrieval-augmented question-answering app with citations." },
      { w: "Week 5", title: "Tool use and agents", outcome: "Create an agent that calls tools safely." },
      { w: "Week 6", title: "Evaluation", outcome: "Write an evaluation set and measure quality changes." },
      { w: "Week 7", title: "Safety, privacy and cost", outcome: "Add guardrails and control cost and latency." },
      { w: "Week 8", title: "Capstone", outcome: "Present a working application with an evaluation report." },
    ],
    projects: [
      { title: "Cited document assistant", text: "A RAG application that answers from your documents and shows its sources." },
      { title: "Tool-using agent", text: "An agent that completes a multi-step task using tools you define." },
      { title: "Capstone application", text: "An application of your choice with an evaluation set and written limitations." },
    ],
    assessment: ["Weekly build reviews", "Evaluation-report review", "Capstone demo and code review", "Certificate of completion on meeting published criteria"],
    careers: ["LLM application developer and AI engineer pathways", "AI automation and solutions roles", "Product teams adding generative features"],
    tools: ["Python", "LLM APIs", "Embedding models and vector search", "FastAPI", "Git and GitHub"],
    faqs: [
      { q: "Do you teach image or video generation?", a: "The programme centres on language-model applications: RAG, agents and evaluation. Related topics can be added to workshops on request." },
      { q: "Which models and tools are used?", a: "Tools can change quickly, so the confirmed toolset is shared at counselling for each batch. The curriculum teaches transferable patterns rather than one vendor." },
      ...commonFaqs("the Generative AI course"),
    ],
    waMessage: "Hi Cognicsa Academy, I'm interested in the Generative AI course in Bengaluru. Please share syllabus, fees and batch details.",
    related: ["ai-machine-learning", "python-programming", "ai-finishing-school"],
    fees: null,
    batches: [],
  },
  {
    slug: "python-programming",
    name: "Python Programming",
    short: "Python",
    level: "Beginner",
    duration: "6 weeks",
    durationIso: "P6W",
    weeksTotal: 6,
    mode: "Classroom, live online or weekend (confirmed per batch)",
    metaTitle: "Python Course in Bengaluru — Python for AI & Data",
    metaDescription: "A 6-week beginner-friendly Python course in Bengaluru, built for AI and data work: core programming, data handling, APIs and a final project.",
    h1: "Python Course in Bengaluru — Programming for AI and Data",
    lead: "Learn Python the way AI and software teams use it: clean code, real data, APIs and version control — from zero to a finished project.",
    overview: [
      "Python is the working language of AI and a strong first language for software development. This course teaches it from the beginning with a practical bias: you write programs every session, handle real files and data, call web APIs and keep your work in Git.",
      "It is the recommended starting point for the AI & Machine Learning, Generative AI and Software Development programmes.",
    ],
    audience: ["Complete beginners who want a solid first programming language", "Students preparing for AI and data programmes", "Professionals who want to automate tasks with code"],
    eligibility: "No prior programming experience required.",
    syllabus: [
      { title: "Core language", topics: ["Variables, types and control flow", "Functions and modules", "Lists, dictionaries, sets and tuples"] },
      { title: "Working with the world", topics: ["Files and errors", "Calling web APIs", "Virtual environments and packages"] },
      { title: "Data and quality", topics: ["NumPy and pandas basics", "Object-oriented basics", "Testing and Git"] },
    ],
    weeks: [
      { w: "Week 1", title: "Getting started", outcome: "Write and run programs using variables, conditions and loops." },
      { w: "Week 2", title: "Functions and data structures", outcome: "Organise code into functions and use core data structures." },
      { w: "Week 3", title: "Files, errors and modules", outcome: "Read and write files, handle errors and structure a multi-file program." },
      { w: "Week 4", title: "APIs and packages", outcome: "Fetch data from a web API and use third-party packages." },
      { w: "Week 5", title: "Data with pandas", outcome: "Clean and summarise a dataset with pandas." },
      { w: "Week 6", title: "Testing, Git and final project", outcome: "Complete and present a tested, version-controlled project." },
    ],
    projects: [
      { title: "Command-line tool", text: "A small, useful tool such as an expense tracker or file organiser." },
      { title: "Data report", text: "A script that pulls data from an API and produces a summary report." },
    ],
    assessment: ["Weekly coding exercises", "Final project review", "Certificate of completion on meeting published criteria"],
    careers: ["A foundation for software, data and AI roles", "Automation of everyday work tasks", "Preparation for AI & Machine Learning and Generative AI"],
    tools: ["Python", "VS Code", "pandas", "NumPy", "Git and GitHub", "pytest"],
    faqs: [
      { q: "Is Python enough to get a developer job?", a: "It is a strong foundation, not a job guarantee. Most roles also need data structures, databases, APIs and project experience, which our longer programmes cover." },
      { q: "Can I learn on weekends?", a: "Weekend and evening formats may be offered for some batches. Mention your preference on the admissions form." },
      ...commonFaqs("the Python course"),
    ],
    waMessage: "Hi Cognicsa Academy, I'm interested in the Python course in Bengaluru. Please share the batch and fee details.",
    related: ["ai-machine-learning", "generative-ai", "software-development"],
    fees: null,
    batches: [],
  },
  {
    slug: "software-development",
    name: "Software Development",
    short: "Software Development",
    level: "Beginner to Intermediate",
    duration: "16 weeks",
    durationIso: "P16W",
    weeksTotal: 16,
    mode: "Classroom or hybrid (confirmed per batch)",
    metaTitle: "Full-Stack Software Development Course in Bengaluru",
    metaDescription: "A 16-week full-stack software development course in Bengaluru: web fundamentals, React and TypeScript, Node.js APIs, databases, testing and a team project.",
    h1: "Full-Stack Software Development Course in Bengaluru",
    lead: "Learn to build, test and ship complete web applications — frontend, backend and database — through project work and team delivery.",
    overview: [
      "This programme teaches software development as it is practised in teams: version control, code review, testing and deployment alongside the languages and frameworks. You will build progressively larger applications, finishing with a team project delivered using agile practice.",
      "Frontend work uses React and TypeScript; backend work covers APIs, authentication and relational databases.",
    ],
    audience: ["Students and graduates aiming for software developer roles", "Career changers who want structured, project-based learning", "Learners who want to build their own web products"],
    eligibility: "No prior experience required. Logical thinking and willingness to practise regularly are expected.",
    syllabus: [
      { title: "Web foundations", topics: ["HTML, CSS and responsive layout", "JavaScript fundamentals", "Git and collaboration"] },
      { title: "Frontend engineering", topics: ["React and TypeScript", "State and data fetching", "Accessibility and performance"] },
      { title: "Backend engineering", topics: ["Node.js and REST APIs", "SQL databases", "Authentication and security basics"] },
      { title: "Delivery", topics: ["Automated testing", "Deployment and CI", "Team project with agile practice"] },
    ],
    weeks: [
      { w: "Weeks 1–2", title: "HTML, CSS and layout", outcome: "Build responsive, accessible pages." },
      { w: "Weeks 3–4", title: "JavaScript", outcome: "Write interactive programs and manipulate the DOM." },
      { w: "Weeks 5–6", title: "Git and TypeScript", outcome: "Collaborate with Git and write typed code." },
      { w: "Weeks 7–9", title: "React", outcome: "Build component-based applications with state and routing." },
      { w: "Weeks 10–11", title: "Node.js and APIs", outcome: "Design and build REST APIs." },
      { w: "Weeks 12–13", title: "Databases and auth", outcome: "Model data in SQL and add authentication." },
      { w: "Weeks 14–15", title: "Testing and deployment", outcome: "Test and deploy an application with CI." },
      { w: "Week 16", title: "Team project demo", outcome: "Present a deployed team project." },
    ],
    projects: [
      { title: "Responsive portfolio site", text: "A hand-built, accessible personal site." },
      { title: "Full-stack application", text: "A deployed application with a React frontend, API and database." },
      { title: "Team project", text: "A team-delivered product using agile practice and code review." },
    ],
    assessment: ["Fortnightly code reviews", "Mid-programme practical assessment", "Team project demo and documentation", "Certificate of completion on meeting published criteria"],
    careers: ["Entry-level frontend, backend and full-stack developer pathways", "A foundation for AI application development", "A bridge into the AI Finishing School"],
    tools: ["HTML/CSS", "JavaScript and TypeScript", "React", "Node.js", "SQL", "Git and GitHub"],
    faqs: [
      { q: "Do I need Python first?", a: "No. This course starts from web fundamentals and uses JavaScript and TypeScript. Python is covered in the AI-focused programmes." },
      { q: "Will I build something I can show employers?", a: "Yes. You will leave with a deployed full-stack application, a team project and a GitHub history that shows how you work." },
      ...commonFaqs("the Software Development course"),
    ],
    waMessage: "Hi Cognicsa Academy, I'm interested in the Software Development (full-stack) course in Bengaluru. Please share details.",
    related: ["python-programming", "ai-finishing-school", "generative-ai"],
    fees: null,
    batches: [],
  },
];

export const getCourse = (slug: string) => courses.find((c) => c.slug === slug);

export const featuredOrder = ["ai-finishing-school", "ai-machine-learning", "generative-ai", "four-week-ai-training", "python-programming", "software-development"];
