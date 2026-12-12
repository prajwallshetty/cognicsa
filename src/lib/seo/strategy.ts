import { XR_GUARDRAILS, XR_KEYWORDS } from "./programme-priority.ts";
/**
 * Cognicsa's keyword strategy: the business areas to cover and conservative seed phrases for each. Seeds are STARTING
 * POINTS typed by a person, not search data: volume, difficulty and demand only ever come from Search Console or a
 * connected metrics provider. Targeting a phrase does not mean the website may claim what the phrase implies.
 */
export const strategyAreas: { key: string; label: string; seeds: string[] }[] = [
  { key: "custom-software", label: "Custom software development", seeds: ["custom software development company bengaluru", "custom software development india", "bespoke software development services"] },
  { key: "web-apps", label: "Web application development", seeds: ["web application development company bengaluru", "web app development services india"] },
  { key: "mobile", label: "Mobile app development", seeds: ["mobile app development company bengaluru", "android and ios app development india"] },
  { key: "erp-crm", label: "ERP and CRM solutions", seeds: ["custom erp development bengaluru", "crm software development company india"] },
  { key: "ai-dev", label: "Artificial intelligence development", seeds: ["ai development company bengaluru", "ai software development services india", "enterprise ai solutions india"] },
  { key: "ml", label: "Machine learning", seeds: ["machine learning development services india", "machine learning consulting bengaluru"] },
  { key: "genai", label: "Generative AI", seeds: ["generative ai development company india", "llm application development services", "generative ai solutions for business"] },
  { key: "ai-automation", label: "AI automation", seeds: ["ai automation services for business", "business process automation using ai india"] },
  { key: "agents", label: "AI agents and chatbots", seeds: ["ai agent development company", "custom chatbot development india", "ai chatbot for business bengaluru"] },
  { key: "digital-transformation", label: "Digital transformation", seeds: ["digital transformation services india", "digital transformation consulting bengaluru"] },
  { key: "saas", label: "SaaS product development", seeds: ["saas product development company india", "saas development services bengaluru"] },
  { key: "consulting", label: "Technology consulting", seeds: ["technology consulting company bengaluru", "it consulting services india"] },
  { key: "ai-training", label: "AI training", seeds: ["ai training course bengaluru", "generative ai course in bengaluru", "machine learning training india"] },
  { key: "xr", label: "AR / VR / XR & Spatial Computing", seeds: XR_KEYWORDS },
  { key: "software-training", label: "Software development training", seeds: ["software development training bengaluru", "python training in bengaluru", "full stack development course bengaluru"] },
  { key: "industrial-training", label: "Industrial training", seeds: ["industrial training for engineering students bengaluru", "industrial training in bengaluru for btech students"] },
  { key: "internships", label: "Engineering student internships", seeds: ["internship for engineering students in bengaluru", "software internship bengaluru for students", "ai internship for engineering students"] },
  { key: "vtu", label: "VTU internship demand", seeds: ["vtu internship", "vtu internship portal", "vtu internship for engineering students"] },
  { key: "poland", label: "Technology services in Poland and Warsaw", seeds: ["software development company in warsaw", "custom software development in poland", "ai development services in poland", "ai automation solutions in poland", "hardware and iot solutions in poland", "digital transformation services in poland", "technology consulting in warsaw"] },
  { key: "brand", label: "Brand", seeds: ["cognicsa", "cognicsa software", "cognicsa ai"] },
  { key: "free-internship", label: "Free internship demand (subject to availability)", seeds: ["free internship for engineering students", "free ai internship india"] },
];

export const strategySeeds = () => strategyAreas.flatMap((a) => a.seeds.map((term) => ({ term, area: a.label })));

export const strategyGuardrails = [
  "Prioritise India and Bengaluru intent where relevant, and Poland and Warsaw intent for the Poland terms.",
  "Do not invent a Warsaw office address, local registration, certifications, client references or local presence beyond what the team has confirmed.",
  "Do not create many thin pages to target keywords: one strong landing page or article per cluster.",
  "Do not claim free internships, VTU approval or affiliation, guaranteed certificates or placements, or hiring partnerships unless an administrator has confirmed them.",
  "Do not invent statistics, customer stories, case studies or certifications.",
  "The AI Finishing School remains the top Academy priority; the AR / VR / XR & Spatial Computing programme comes next and must not displace it.",
  ...XR_GUARDRAILS,
];
