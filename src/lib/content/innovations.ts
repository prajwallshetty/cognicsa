import { Boxes, FlaskConical, Handshake, RadioTower, type LucideIcon } from "lucide-react";

export type InnovationArea = { id: string; title: string; icon: LucideIcon; summary: string; items: string[] };

export const innovationAreas: InnovationArea[] = [
  {
    id: "product-development",
    title: "Product Development",
    icon: Boxes,
    summary: "Designing and building technology products we own, support and improve over time.",
    items: ["SaaS products", "Business software platforms", "AI-powered applications", "Enterprise technology products", "Digital tools"],
  },
  {
    id: "research-development",
    title: "Research & Development",
    icon: FlaskConical,
    summary: "Structured experimentation that turns emerging technology into practical capability.",
    items: ["Applied AI research", "Intelligent systems", "Automation research", "Embedded innovation", "Emerging technology experimentation"],
  },
  {
    id: "intelligent-systems",
    title: "Intelligent Systems",
    icon: RadioTower,
    summary: "Hardware and software designed together — from connected sensors to edge AI.",
    items: ["Connected hardware", "IoT products", "Smart devices", "Edge AI", "Hardware-software ecosystems"],
  },
  {
    id: "innovation-partnerships",
    title: "Innovation Partnerships",
    icon: Handshake,
    summary: "Working with industry, institutions and founders to build what neither could alone.",
    items: ["Industry collaboration", "Technology partnerships", "Product engineering partnerships", "Research collaborations"],
  },
];

export const innovationProcess = [
  { step: "01", title: "Explore", description: "Identify a real problem worth solving and the technology that could change how it is solved." },
  { step: "02", title: "Prototype", description: "Build quickly to learn: proofs of concept, technical spikes and early user feedback." },
  { step: "03", title: "Validate", description: "Pilot with real users and partners, measure results and refine the product." },
  { step: "04", title: "Scale", description: "Engineer for reliability, security and growth, then support the product long term." },
];

export type ProductStage = "Research" | "Prototype" | "Pilot" | "Available";
export type Product = {
  name: string;
  category: string;
  stage: ProductStage;
  summary: string;
  href?: string;
};

/**
 * Product showcase. Add products here as they become public — the showcase
 * on /innovations and the homepage renders entries automatically. Only list
 * products that exist; nothing is pre-populated.
 */
export const products: Product[] = [];
