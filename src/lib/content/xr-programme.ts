/**
 * Flagship Academy programme: AR / VR / XR & Spatial Computing.
 *
 * Pure module (no database, no React): the typed default content for the page, and the merge that lets the CMS
 * override any part of it. Editors change this page in /admin/cms/programme (entry slug "ar-vr-xr-spatial-computing");
 * every field they leave empty falls back to the defaults below, so the page never renders half-empty.
 *
 * DRAFT CONTENT — written from the programme brief and to be reviewed by the Academy team before launch.
 * Deliberately not stated: fees, batch dates, certificates, accreditation, placement outcomes, partnerships,
 * and any lab equipment as "available" until an editor confirms it in the CMS.
 */

export const XR_SLUG = "ar-vr-xr-spatial-computing";
export const XR_PATH = `/academy/programmes/${XR_SLUG}`;
/** The CMS entry type that holds editor overrides for flagship programme pages. */
export const XR_ENTRY_TYPE = "programme";
/** Shown in the Academy enquiry form and recorded on the anonymous lead. */
export const XR_ENQUIRY_OPTION = "AR / VR / XR & Spatial Computing";

export const STAGES = ["Foundations", "Core", "Advanced specialisation", "Capstone"] as const;
export type Stage = (typeof STAGES)[number];
export const AUDIENCE_KEYS = ["student", "professional", "founder"] as const;
export const DEEP_DIVE_KEYS = ["ar", "vr", "mr", "webxr", "modelling", "printing", "ai", "industrial"] as const;
export type DeepDiveKey = (typeof DEEP_DIVE_KEYS)[number];
export const LAB_GROUPS = ["XR hardware", "3D production", "Software"] as const;
/** Only "Available" is ever presented as something the learner can use today. */
export const LAB_STATUSES = ["To be confirmed", "Available", "Planned"] as const;
export const LAB_MODES = ["Hands-on", "Demonstration", "Theory only"] as const;

export type XrModule = { title: string; stage: Stage; summary: string; topics: string[]; practical: string };
export type XrAudience = { key: (typeof AUDIENCE_KEYS)[number]; name: string; summary: string; outcomes: string[]; modules: number[] };
export type XrDeepDive = { key: DeepDiveKey; heading: string; intro: string; points: string[]; note: string };
export type XrLabItem = { group: (typeof LAB_GROUPS)[number]; name: string; detail: string; status: (typeof LAB_STATUSES)[number]; mode: (typeof LAB_MODES)[number] };
export type XrFaculty = { name: string; role: string; bio: string; image: string };

export type XrContent = {
  metaTitle: string;
  metaDescription: string;
  h1: string;
  ogImage: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  positioning: string;
  heroHeadline: string;
  heroText: string;
  heroImage: string;
  heroImageAlt: string;
  primaryCta: string;
  secondaryCta: string;
  overviewHeading: string;
  overview: string;
  duration: string;
  format: string[];
  audiences: XrAudience[];
  learn: { title: string; text: string }[];
  pathways: { name: string; duration: string; summary: string }[];
  modules: XrModule[];
  deepDives: XrDeepDive[];
  projects: { title: string; summary: string; skills: string }[];
  labIntro: string;
  lab: XrLabItem[];
  methodology: { title: string; text: string }[];
  careers: { role: string; text: string }[];
  startupHeading: string;
  startupText: string;
  startupPoints: string[];
  faculty: XrFaculty[];
  faqs: { q: string; a: string }[];
  finalHeading: string;
  finalText: string;
  links: { label: string; href: string }[];
};

const mod = (title: string, stage: Stage, summary: string, topics: string[], practical: string): XrModule => ({ title, stage, summary, topics, practical });

export const xrDefaults: XrContent = {
  metaTitle: "AR VR XR Course in Bangalore | Spatial Computing & 3D Printing | Cognicsa",
  metaDescription: "Learn AR, VR, XR, Spatial Computing, Babylon.js, 3D Modelling and 3D Printing through practical projects at Cognicsa Academy in Bangalore.",
  h1: "AR VR XR & Spatial Computing Course in Bangalore",
  ogImage: "",
  eyebrow: "Cognicsa Academy · Flagship programme",
  title: "AR / VR / XR & Spatial Computing",
  subtitle: "From 3D Foundations to Immersive Experiences and Real-World XR Applications.",
  positioning: "Technology. Innovation. Education.",
  heroHeadline: "Build the next dimension.",
  heroText: "Master Augmented Reality, Virtual Reality, Spatial Computing and 3D Printing through practical projects and real-world technology development.",
  heroImage: "",
  heroImageAlt: "",
  primaryCta: "Explore the Curriculum",
  secondaryCta: "Enquire About the Programme",
  overviewHeading: "A structured route from 3D basics to working XR products.",
  overview:
    "Immersive technology spans many disciplines: 3D graphics, programming, interaction design, hardware, scanning and fabrication. Nobody masters all of it in a few months, so this programme is built in stages. You start with the foundations every XR developer needs, build core AR, VR and WebXR skills on real projects, choose advanced specialisations that fit your goals, and finish with a capstone you can demonstrate and add to your portfolio.",
  duration: "4–6 months, depending on the pathway and batch",
  format: [
    "Instructor-led sessions",
    "Hands-on lab work",
    "Weekly assignments",
    "Guided development",
    "Individual and team projects",
    "Technical reviews",
    "Capstone demonstration",
    "Portfolio development",
  ],
  audiences: [
    {
      key: "student",
      name: "Students & fresh graduates",
      summary: "Engineering, computer science, design and science students who want practical, portfolio-ready skills in a fast-growing field.",
      outcomes: [
        "Understand how AR, VR, MR and XR differ and where each is used",
        "Build interactive 3D scenes and AR/VR experiences from scratch",
        "Create, optimise and export 3D assets for real-time use",
        "Finish with documented projects for your portfolio and GitHub",
      ],
      modules: [1, 2, 3, 4, 5, 7, 12],
    },
    {
      key: "professional",
      name: "Working professionals & industry engineers",
      summary: "Software, mechanical, manufacturing and design engineers adding immersive technology, digital twins and 3D workflows to their work.",
      outcomes: [
        "Prototype AR work instructions, VR training and 3D visualisations",
        "Use scanning, photogrammetry and 3D printing in engineering workflows",
        "Understand digital-twin concepts and how XR connects to industrial data",
        "Judge which platform, device and toolchain suits a given project",
      ],
      modules: [1, 3, 4, 5, 7, 8, 9, 11, 12],
    },
    {
      key: "founder",
      name: "Startup founders & entrepreneurs",
      summary: "Founders and product leaders exploring an XR or 3D product, who need to validate ideas and build credible prototypes.",
      outcomes: [
        "Turn an XR idea into a scoped, testable prototype",
        "Choose between WebXR, Unity and Unreal for your product",
        "Plan deployment, performance and device constraints early",
        "Present a working demo to users, partners or investors",
      ],
      modules: [1, 6, 7, 10, 11, 12],
    },
  ],
  learn: [
    { title: "3D and XR foundations", text: "Coordinate systems, cameras, lighting, materials and the real-time rendering pipeline." },
    { title: "AR and VR development", text: "Marker-based, markerless and location-aware AR; VR interaction, locomotion and comfort." },
    { title: "WebXR with Babylon.js", text: "Immersive experiences that run in the browser, with an introduction to Unity and Unreal." },
    { title: "3D modelling, scanning and printing", text: "Model, scan, clean and prepare assets for real-time scenes and for fabrication." },
    { title: "AI in immersive experiences", text: "Computer vision, object detection and AI-assisted interaction inside XR applications." },
    { title: "XR products and deployment", text: "Requirements, UX, testing, performance and shipping an XR application to real users." },
  ],
  pathways: [
    { name: "Foundation", duration: "About 4 months", summary: "XR fundamentals, programming, 3D modelling, AR and VR basics, and a guided project." },
    { name: "Professional", duration: "About 5 months", summary: "Adds WebXR, scanning, 3D printing and industrial XR, with a team project and technical reviews." },
    { name: "Innovation & Product Development", duration: "About 6 months", summary: "Adds AI + XR, spatial computing and product development, ending in a full capstone demonstration." },
  ],
  modules: [
    mod("XR Fundamentals", "Foundations", "What AR, VR, MR, XR and spatial computing are, how they work, and where they are used.",
      ["AR vs VR vs MR vs XR", "Spatial computing concepts", "Tracking, displays and input", "Human factors, comfort and accessibility", "Industry use cases"],
      "Review and present three real XR applications and the technology behind them."),
    mod("Programming Foundations for XR", "Foundations", "The programming and maths needed for interactive 3D applications.",
      ["JavaScript / TypeScript essentials", "C# basics for Unity", "Vectors, transforms and quaternions", "Events, game loops and state", "Git and GitHub workflow"],
      "Build a small interactive 3D scene driven by code and keep it under version control."),
    mod("3D Modelling and Asset Creation", "Foundations", "Creating and preparing 3D assets for real-time engines and for fabrication.",
      ["Blender modelling basics", "UV mapping, textures and PBR materials", "Optimisation and level of detail", "Formats: GLB, glTF, FBX, OBJ and STL", "Exporting for engines and slicers"],
      "Model, texture and export an asset in GLB for an XR scene and STL for printing."),
    mod("AR Development", "Core", "Building augmented reality experiences for phones and tablets.",
      ["Marker-based and markerless AR", "Plane detection and anchors", "Image tracking", "WebXR AR and native AR frameworks", "AR UX patterns"],
      "Create a mobile AR app that places and interacts with 3D objects in the real world."),
    mod("VR Development", "Core", "Designing and building virtual reality experiences.",
      ["VR interaction and controllers", "Locomotion and comfort", "Spatial UI", "Physics and hand interaction", "Performance targets for headsets"],
      "Build a VR scene with grab, teleport and UI interactions."),
    mod("MR, XR and Spatial Computing", "Advanced specialisation", "Mixed reality and spatial computing concepts, practised where supported hardware is available.",
      ["Passthrough and scene understanding", "Spatial anchors and persistence", "Hand and eye tracking concepts", "Designing for spatial interfaces", "Platform landscape and constraints"],
      "Prototype a spatial interface; on supported hardware where available, otherwise in simulation."),
    mod("Babylon.js and WebXR", "Core", "Browser-based XR with Babylon.js, and how it compares with Unity and Unreal.",
      ["Babylon.js scene graph, cameras and lights", "Loading glTF/GLB assets", "WebXR sessions for AR and VR", "Physics, GUI and interaction", "Babylon.js vs Unity vs Unreal: when to choose each"],
      "Publish a WebXR experience built with Babylon.js that runs in the browser."),
    mod("3D Scanning and Photogrammetry", "Advanced specialisation", "Capturing real objects and spaces as 3D models.",
      ["Photogrammetry principles", "Structured-light and LiDAR scanning", "Capture planning and lighting", "Mesh cleanup and retopology", "Accuracy and limitations"],
      "Scan or photograph a real object, clean the mesh and use it in an XR scene."),
    mod("3D Printing and Digital Fabrication", "Advanced specialisation", "From digital model to physical part, with clear separation of hands-on and theory-only technologies.",
      ["FDM and resin (SLA/MSLA) printing", "Slicers, supports and print settings", "Materials and their properties", "Design for additive manufacturing", "Industrial processes (SLS, metal) — theory overview"],
      "Design, slice and print a part; hands-on scope depends on the lab equipment confirmed for your batch."),
    mod("AI + XR", "Advanced specialisation", "Using AI and computer vision inside immersive applications.",
      ["Computer vision for AR", "Object detection and tracking", "AI-assisted 3D content creation", "Voice and conversational interfaces in XR", "Responsible use of AI"],
      "Add an AI or computer-vision feature to an AR or VR prototype."),
    mod("Industrial XR and Digital Twins", "Advanced specialisation", "How XR supports training, maintenance and visualisation in industry.",
      ["Digital-twin concepts", "AR work instructions and remote assistance", "VR training simulators", "Connecting XR to data (simulated feeds)", "Safety, accuracy and deployment considerations"],
      "Build a digital-twin style visualisation driven by simulated machine data."),
    mod("XR Product Development and Deployment", "Capstone", "Taking an XR idea from requirements to a deployed, demonstrable product.",
      ["Requirements and user research", "XR UX and usability testing", "Performance profiling and optimisation", "Deployment to web, mobile and headsets", "Documentation and demo preparation"],
      "Plan, build and demonstrate your capstone project with a technical review."),
  ],
  deepDives: [
    { key: "ar", heading: "Augmented Reality", intro: "Digital content anchored to the physical world, on the phones and tablets people already carry.", points: ["Plane detection, anchors and image tracking", "Mobile AR with WebXR and native frameworks", "AR product visualisation and guided instructions"], note: "" },
    { key: "vr", heading: "Virtual Reality", intro: "Fully immersive environments for training, design review and simulation.", points: ["Interaction design for controllers and hands", "Locomotion that keeps users comfortable", "Performance budgets for standalone headsets"], note: "" },
    { key: "mr", heading: "Mixed Reality & Spatial Computing", intro: "Interfaces that understand the room around the user and blend digital objects into it.", points: ["Scene understanding and spatial anchors", "Hand-tracked and gaze-aware interfaces", "Designing for spatial, not flat, screens"], note: "Practised on supported hardware where available; otherwise in simulation." },
    { key: "webxr", heading: "Babylon.js & WebXR", intro: "Immersive experiences that open from a link: no app store and no install. Babylon.js gets special attention, alongside an introduction to Unity and Unreal.", points: ["Babylon.js for browser-based AR and VR", "Unity for cross-platform apps and a large asset ecosystem", "Unreal Engine for high-fidelity visuals", "How to choose the right engine for a project"], note: "" },
    { key: "modelling", heading: "3D Modelling & Asset Creation", intro: "Every XR experience is only as good as its assets.", points: ["Modelling, UVs and PBR textures in Blender", "Optimising meshes for real-time use", "GLB, glTF, FBX, OBJ and STL: what each is for"], note: "" },
    { key: "printing", heading: "3D Printing & Digital Fabrication", intro: "Turn digital models into physical parts, prototypes and fixtures.", points: ["FDM and resin printing workflows", "Slicing, supports and materials", "Scanning-to-print and reverse-engineering basics"], note: "Hands-on work covers only the equipment confirmed in our lab; other processes are taught as theory." },
    { key: "ai", heading: "AI + XR", intro: "Computer vision and AI make immersive applications aware of what they see and hear.", points: ["Object detection and tracking in AR", "AI-assisted 3D content creation", "Voice and conversational interfaces"], note: "" },
    { key: "industrial", heading: "Industrial XR & Digital Twins", intro: "Where XR meets engineering: training, maintenance, inspection and visualisation.", points: ["AR work instructions and remote assistance concepts", "VR training simulators", "Digital-twin visualisations with simulated data"], note: "Projects use simulated or sample data; live industrial integrations are not part of the programme." },
  ],
  projects: [
    { title: "AR product visualiser", summary: "Place true-to-scale 3D products in a room from a phone browser.", skills: "WebXR · Babylon.js · GLB" },
    { title: "VR safety training simulator", summary: "A guided VR scenario that teaches a safety procedure step by step.", skills: "VR interaction · Unity or Babylon.js" },
    { title: "AR maintenance guide", summary: "Overlay step-by-step instructions on a machine or device.", skills: "Image tracking · AR UX" },
    { title: "Digital-twin dashboard", summary: "A 3D model of a machine driven by simulated sensor data.", skills: "3D visualisation · Data binding" },
    { title: "Virtual campus or museum tour", summary: "An explorable VR or WebXR space with information hotspots.", skills: "Scene design · Navigation" },
    { title: "Scan-to-print replica", summary: "Scan a real object, clean the mesh and print a replica.", skills: "Photogrammetry · Mesh repair · Slicing" },
    { title: "AI object-recognition AR app", summary: "Recognise objects through the camera and show contextual information.", skills: "Computer vision · AR" },
    { title: "Collaborative 3D design review", summary: "Review a 3D model together in VR or the browser with annotations.", skills: "Multi-user concepts · Spatial UI" },
    { title: "AR anatomy or science explainer", summary: "An interactive 3D teaching model for a classroom topic.", skills: "3D modelling · AR interaction" },
    { title: "Spatial productivity prototype", summary: "A spatial interface concept for a real workflow, on supported hardware where available.", skills: "Spatial computing · UX" },
  ],
  labIntro:
    "Learning XR means working with real devices and real 3D workflows. The lab list below shows what each part of the programme uses. Items are marked available only once they are confirmed for your batch; ask us for the current list when you enquire.",
  lab: [
    { group: "XR hardware", name: "VR / MR headsets", detail: "Standalone headsets for VR and mixed-reality practice", status: "To be confirmed", mode: "Hands-on" },
    { group: "XR hardware", name: "AR-capable mobile devices", detail: "Phones and tablets with AR support", status: "To be confirmed", mode: "Hands-on" },
    { group: "XR hardware", name: "Controllers and tracking", detail: "Motion controllers and tracking accessories", status: "To be confirmed", mode: "Hands-on" },
    { group: "XR hardware", name: "Development workstations", detail: "GPU workstations for real-time 3D development", status: "To be confirmed", mode: "Hands-on" },
    { group: "3D production", name: "FDM 3D printers", detail: "Filament printers for prototypes and fixtures", status: "To be confirmed", mode: "Hands-on" },
    { group: "3D production", name: "Resin 3D printers", detail: "SLA/MSLA printers for detailed parts", status: "To be confirmed", mode: "Hands-on" },
    { group: "3D production", name: "3D scanners", detail: "Structured-light or handheld scanners", status: "To be confirmed", mode: "Hands-on" },
    { group: "3D production", name: "Filaments, resins and finishing tools", detail: "Materials and post-processing tools", status: "To be confirmed", mode: "Hands-on" },
    { group: "Software", name: "Babylon.js and WebXR", detail: "Browser-based 3D and XR", status: "Available", mode: "Hands-on" },
    { group: "Software", name: "Unity and Unreal Engine", detail: "Game engines for XR applications", status: "Available", mode: "Hands-on" },
    { group: "Software", name: "Blender and CAD tools", detail: "3D modelling and engineering design", status: "Available", mode: "Hands-on" },
    { group: "Software", name: "Slicers", detail: "Print preparation software", status: "Available", mode: "Hands-on" },
    { group: "Software", name: "Git and GitHub", detail: "Version control and portfolio hosting", status: "Available", mode: "Hands-on" },
    { group: "Software", name: "AI and computer-vision APIs", detail: "Libraries and services for AI + XR projects", status: "Available", mode: "Hands-on" },
  ],
  methodology: [
    { title: "Learn the concept", text: "Short instructor-led sessions introduce each idea with real examples." },
    { title: "Build it in the lab", text: "Every module ends in a practical, guided by mentors." },
    { title: "Weekly assignments", text: "Regular work keeps skills moving and builds your portfolio." },
    { title: "Technical reviews", text: "Code and design reviews, the way engineering teams work." },
    { title: "Team projects", text: "Collaborate on larger builds with version control and clear roles." },
    { title: "Demonstrate", text: "Present your capstone and document it for your portfolio." },
  ],
  careers: [
    { role: "AR / VR developer", text: "Builds immersive applications for mobile, web and headsets." },
    { role: "XR / WebXR engineer", text: "Specialises in browser-based 3D and immersive experiences." },
    { role: "Unity / Unreal developer", text: "Builds real-time 3D applications, simulations and games." },
    { role: "3D artist / technical artist", text: "Creates and optimises assets for real-time engines." },
    { role: "Digital-twin / simulation engineer", text: "Builds 3D visualisations and simulations for industry." },
    { role: "3D printing / prototyping specialist", text: "Takes designs from model to physical part." },
  ],
  startupHeading: "Building an XR product? Start with a prototype you can test.",
  startupText:
    "The Innovation & Product Development pathway is designed for founders and product teams. You scope an idea, choose the right platform, build a working prototype and learn what it takes to deploy and support it.",
  startupPoints: [
    "Validate the problem before building the product",
    "Choose WebXR, Unity or Unreal for the right reasons",
    "Build a demo you can put in front of users",
    "Plan devices, performance and deployment from day one",
  ],
  faculty: [],
  faqs: [
    { q: "Do I need prior experience in 3D or programming?", a: "No. The Foundation pathway starts with XR fundamentals, programming basics and 3D modelling. Some programming exposure helps, and the counselling session will help you choose the right pathway." },
    { q: "How long is the programme?", a: "Between four and six months, depending on the pathway you choose and the batch schedule. Exact dates and timings are shared during counselling." },
    { q: "Will I master every XR technology in this programme?", a: "No programme can promise that. You will build solid foundations, practical skills in AR, VR and WebXR, and depth in the specialisations you choose, with a capstone that shows what you can do." },
    { q: "Which tools and engines will I use?", a: "Babylon.js and WebXR get special attention, with an introduction to Unity and Unreal Engine, plus Blender, CAD tools, slicers and Git/GitHub." },
    { q: "Will I get hands-on time with headsets and 3D printers?", a: "Hands-on work uses the lab equipment confirmed for your batch. Anything not available is taught as theory or demonstration. Ask us for the current lab list when you enquire." },
    { q: "Is this programme suitable for working professionals?", a: "Yes. The Professional pathway focuses on industrial XR, scanning, 3D printing and digital twins. Ask about the learning modes available for your batch." },
    { q: "Do you guarantee a job or placement?", a: "We do not promise placements or jobs. The programme focuses on practical skills and a portfolio of projects you can show employers or investors." },
    { q: "What are the fees?", a: "Fees depend on the pathway and learning mode and are shared during counselling." },
  ],
  finalHeading: "Ready to build the next dimension?",
  finalText: "Tell us where you are starting from and what you want to build. The Academy team will help you choose the right pathway.",
  links: [
    { label: "AI Finishing School", href: "/academy/programmes/ai-finishing-school" },
    { label: "Software Development Training", href: "/academy/programmes/software-development-training" },
    { label: "Four-Week AI Training", href: "/academy/programmes/four-week-ai-training" },
    { label: "All Academy programmes", href: "/academy/programmes" },
  ],
};

// ---------- merging CMS overrides

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const lines = (v: unknown) => s(v).split(/\r?\n/).map((x) => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
const arr = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]).filter((x) => x && typeof x === "object") : []);
const pick = <T extends string>(v: unknown, opts: readonly T[], dflt: T): T => (opts.includes(s(v) as T) ? (s(v) as T) : dflt);
const nums = (v: unknown) => s(v).split(/[\s,]+/).map((x) => parseInt(x, 10)).filter((n) => n >= 1 && n <= 30);
/** A CMS list replaces the default list only when at least one of its items has the required field. */
function list<T>(v: unknown, req: string, map: (x: Record<string, unknown>) => T, dflt: T[]): T[] {
  const items = arr(v).filter((x) => s(x[req]));
  return items.length ? items.map(map) : dflt;
}

/** Applies the published CMS entry's data over the defaults: empty fields keep the default. */
export function mergeXrContent(data: Record<string, unknown> | null | undefined): XrContent {
  const d = data ?? {};
  const D = xrDefaults;
  const str = (k: keyof XrContent) => s(d[k]) || (D[k] as string);
  return {
    metaTitle: str("metaTitle"),
    metaDescription: str("metaDescription"),
    h1: str("h1"),
    ogImage: str("ogImage"),
    eyebrow: str("eyebrow"),
    title: str("title"),
    subtitle: str("subtitle"),
    positioning: str("positioning"),
    heroHeadline: str("heroHeadline"),
    heroText: str("heroText"),
    heroImage: str("heroImage"),
    heroImageAlt: str("heroImageAlt"),
    primaryCta: str("primaryCta"),
    secondaryCta: str("secondaryCta"),
    overviewHeading: str("overviewHeading"),
    overview: str("overview"),
    duration: str("duration"),
    format: list(d.format, "text", (x) => s(x.text), D.format),
    audiences: list(d.audiences, "name", (x) => ({ key: pick(x.key, AUDIENCE_KEYS, "student"), name: s(x.name), summary: s(x.summary), outcomes: lines(x.outcomes), modules: nums(x.modules) }), D.audiences),
    learn: list(d.learn, "title", (x) => ({ title: s(x.title), text: s(x.text) }), D.learn),
    pathways: list(d.pathways, "name", (x) => ({ name: s(x.name), duration: s(x.duration), summary: s(x.summary) }), D.pathways),
    modules: list(d.modules, "title", (x) => ({ title: s(x.title), stage: pick(x.stage, STAGES, "Core"), summary: s(x.summary), topics: lines(x.topics), practical: s(x.practical) }), D.modules),
    deepDives: mergeDeepDives(d.deepDives),
    projects: list(d.projects, "title", (x) => ({ title: s(x.title), summary: s(x.summary), skills: s(x.skills) }), D.projects),
    labIntro: str("labIntro"),
    lab: list(d.lab, "name", (x) => ({ group: pick(x.group, LAB_GROUPS, "XR hardware"), name: s(x.name), detail: s(x.detail), status: pick(x.status, LAB_STATUSES, "To be confirmed"), mode: pick(x.mode, LAB_MODES, "Hands-on") }), D.lab),
    methodology: list(d.methodology, "title", (x) => ({ title: s(x.title), text: s(x.text) }), D.methodology),
    careers: list(d.careers, "role", (x) => ({ role: s(x.role), text: s(x.text) }), D.careers),
    startupHeading: str("startupHeading"),
    startupText: str("startupText"),
    startupPoints: lines(d.startupPoints).length ? lines(d.startupPoints) : D.startupPoints,
    // Faculty is never defaulted: only real people whose listing an editor confirmed.
    faculty: arr(d.faculty).filter((x) => s(x.name) && s(x.approved) === "yes").map((x) => ({ name: s(x.name), role: s(x.role), bio: s(x.bio), image: s(x.image) })),
    faqs: list(d.faqs, "q", (x) => ({ q: s(x.q), a: s(x.a) }), D.faqs).filter((f) => f.a),
    finalHeading: str("finalHeading"),
    finalText: str("finalText"),
    links: list(d.links, "href", (x) => ({ label: s(x.label) || s(x.href), href: s(x.href) }), D.links).filter((l) => /^\/(?!\/)/.test(l.href)),
  };
}

/** Deep-dive sections are edited per key: an edited AR section replaces only the AR default. */
function mergeDeepDives(v: unknown): XrDeepDive[] {
  const edited = new Map(arr(v).filter((x) => s(x.heading)).map((x) => [pick(x.key, DEEP_DIVE_KEYS, "ar"), x]));
  return xrDefaults.deepDives.map((dd) => {
    const x = edited.get(dd.key);
    if (!x) return dd;
    return { key: dd.key, heading: s(x.heading), intro: s(x.intro) || dd.intro, points: lines(x.points).length ? lines(x.points) : dd.points, note: s(x.note) || dd.note };
  });
}

/** CMS entry data pre-filled with the defaults, so editors start from the live page rather than a blank form. */
export function xrDefaultsAsEntryData(): Record<string, unknown> {
  const D = xrDefaults;
  return {
    ...Object.fromEntries(Object.entries(D).filter(([, v]) => typeof v === "string")),
    format: D.format.map((text) => ({ text })),
    audiences: D.audiences.map((a) => ({ key: a.key, name: a.name, summary: a.summary, outcomes: a.outcomes.join("\n"), modules: a.modules.join(", ") })),
    learn: D.learn,
    pathways: D.pathways,
    modules: D.modules.map((m) => ({ ...m, topics: m.topics.join("\n") })),
    deepDives: D.deepDives.map((x) => ({ ...x, points: x.points.join("\n") })),
    projects: D.projects,
    lab: D.lab,
    methodology: D.methodology,
    careers: D.careers,
    startupPoints: D.startupPoints.join("\n"),
    faculty: [],
    faqs: D.faqs,
    links: D.links,
  };
}

/** Lab items the page may describe as available today. */
export const confirmedLab = (c: XrContent) => c.lab.filter((x) => x.status === "Available");
