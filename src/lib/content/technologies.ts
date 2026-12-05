import {
  BrainCircuit,
  Code2,
  Cpu,
  Factory,
  Layers3,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type Offering = { title: string; description: string };
export type Capability = {
  slug: string;
  href: string;
  title: string;
  short: string;
  icon: LucideIcon;
  metaTitle: string;
  metaDescription: string;
  heroTitle: string;
  heroIntro: string;
  offerings: Offering[];
  scenarios: { title: string; description: string }[];
  deliverables: string[];
  stack: { group: string; items: string[] }[];
  faqs: { q: string; a: string }[];
};

export const capabilities: Capability[] = [
  {
    slug: "artificial-intelligence",
    href: "/technologies/artificial-intelligence",
    title: "Artificial Intelligence",
    short:
      "Applied machine learning, generative AI and intelligent automation designed around real operational data.",
    icon: BrainCircuit,
    metaTitle: "AI Development Company in Bengaluru — Generative AI & Machine Learning",
    metaDescription:
      "Generative AI development, machine learning, LLM integrations, RAG knowledge systems, AI agents and computer vision from Cognicsa Technologies, an AI development company in Bengaluru.",
    heroTitle: "AI that earns its place in the workflow.",
    heroIntro:
      "We design AI systems that sit inside real processes — grounded in your data, measured against business outcomes and engineered to run reliably in production.",
    offerings: [
      { title: "Applied AI solutions", description: "Problem-first AI scoped against a measurable operational outcome, not a demo." },
      { title: "Machine learning systems", description: "Data pipelines, model training, evaluation and deployment with monitoring built in." },
      { title: "Generative AI applications", description: "Assistants, drafting tools and content workflows with guardrails and human review." },
      { title: "LLM integrations", description: "Connecting language models to your applications, APIs and identity systems safely." },
      { title: "RAG knowledge systems", description: "Retrieval over manuals, policies and records with citations your teams can verify." },
      { title: "AI agents & automation", description: "Task-oriented agents that call tools, follow approvals and leave an audit trail." },
      { title: "Computer vision", description: "Inspection, detection and measurement from camera feeds — on the edge or in the cloud." },
      { title: "Intelligent document processing", description: "Extraction and validation from invoices, forms and technical documents." },
      { title: "Predictive analytics", description: "Forecasting, anomaly detection and risk scoring that feed real decisions." },
    ],
    scenarios: [
      { title: "Knowledge at the point of work", description: "Give service engineers and support teams instant, cited answers from thousands of pages of documentation." },
      { title: "Visual quality inspection", description: "Flag surface defects or assembly errors on a production line before they reach the customer." },
      { title: "Document-heavy operations", description: "Turn incoming PDFs and scans into structured, validated records that flow into your ERP." },
    ],
    deliverables: [
      "Use-case assessment and feasibility review",
      "Data readiness and evaluation plan",
      "Production-grade model or LLM pipeline",
      "Guardrails, monitoring and feedback loops",
      "Documentation and team handover",
    ],
    stack: [
      { group: "Models & frameworks", items: ["PyTorch", "scikit-learn", "Hugging Face", "OpenCV"] },
      { group: "LLM tooling", items: ["Commercial & open-weight LLMs", "Vector databases", "Evaluation harnesses"] },
      { group: "Deployment", items: ["Docker", "Kubernetes", "Edge runtimes", "Cloud ML services"] },
    ],
    faqs: [
      { q: "Do we need large amounts of data to start?", a: "Not always. Many generative AI and retrieval systems work with your existing documents. For predictive models we begin with a data readiness review and tell you plainly what is achievable." },
      { q: "How do you handle data privacy?", a: "We design for least-privilege access, keep sensitive data within agreed environments and can deploy models privately or on-premise where required." },
      { q: "Can AI be added to our existing software?", a: "Yes. Most of our AI work integrates with existing applications through APIs, rather than replacing systems that already work." },
    ],
  },
  {
    slug: "software-engineering",
    href: "/technologies/software-engineering",
    title: "Software Engineering",
    short:
      "Custom enterprise applications, SaaS platforms and integrations engineered for scale, security and maintainability.",
    icon: Code2,
    metaTitle: "Software Development Company in Bengaluru — Custom & Enterprise Software",
    metaDescription:
      "Custom software development, enterprise software solutions, SaaS, ERP and CRM systems, web and mobile apps and API integrations from Cognicsa Technologies in Bengaluru.",
    heroTitle: "Software engineered to outlast its first release.",
    heroIntro:
      "From internal platforms to customer-facing products, we build software with clear architecture, sound engineering practice and the documentation your teams need to own it.",
    offerings: [
      { title: "Custom software development", description: "Purpose-built systems shaped around how your organisation actually works." },
      { title: "Enterprise applications", description: "Role-based platforms with auditability, integrations and performance at scale." },
      { title: "SaaS development", description: "Multi-tenant architecture, billing, onboarding and observability from day one." },
      { title: "ERP & CRM systems", description: "Implementation, customisation and integration of core business systems." },
      { title: "Web applications", description: "Fast, accessible web applications built on modern, well-supported frameworks." },
      { title: "Mobile applications", description: "Cross-platform and native apps for field teams, customers and connected devices." },
      { title: "API development & integrations", description: "Clean, versioned APIs and dependable connections between systems." },
      { title: "Business process digitisation", description: "Replacing paper, spreadsheets and email chains with structured workflows." },
    ],
    scenarios: [
      { title: "Replacing spreadsheet operations", description: "Consolidate critical processes that live in spreadsheets into a secure, auditable application." },
      { title: "Launching a SaaS product", description: "Move from validated idea to a production platform with sound tenancy and billing foundations." },
      { title: "Connecting disconnected systems", description: "Synchronise ERP, CRM and operational tools so data is entered once and trusted everywhere." },
    ],
    deliverables: [
      "Discovery, requirements and solution architecture",
      "UX and interface design",
      "Iterative development with regular demos",
      "Automated testing and CI/CD pipelines",
      "Deployment, documentation and support",
    ],
    stack: [
      { group: "Frontend", items: ["React", "Next.js", "TypeScript", "React Native", "Flutter"] },
      { group: "Backend", items: ["Node.js", "Python", "Java", ".NET", "PostgreSQL"] },
      { group: "Platform", items: ["AWS", "Azure", "Google Cloud", "Docker", "Terraform"] },
    ],
    faqs: [
      { q: "Do you work with existing codebases?", a: "Yes. We regularly start with a technical assessment of an existing system before extending, stabilising or modernising it." },
      { q: "Who owns the code?", a: "Ownership terms are agreed in the contract. Our default is that the client owns the code and documentation we deliver for them." },
      { q: "How do you run projects?", a: "In short iterations with working software demonstrated regularly, a shared backlog and a single accountable point of contact." },
    ],
  },
  {
    slug: "embedded-systems",
    href: "/technologies/embedded-systems",
    title: "Embedded Systems",
    short:
      "Firmware, electronics and connected devices — engineered where software meets hardware.",
    icon: Cpu,
    metaTitle: "Embedded Systems & IoT Development — Firmware and Edge Computing",
    metaDescription:
      "Embedded systems development, IoT development, firmware, hardware-software integration, electronics engineering and edge computing from Cognicsa Technologies.",
    heroTitle: "Where software meets the physical world.",
    heroIntro:
      "We engineer firmware, electronics and connectivity for devices that must work reliably in the field — and connect them to the software that makes their data useful.",
    offerings: [
      { title: "Embedded software development", description: "Firmware for microcontrollers and embedded Linux, written for reliability and testability." },
      { title: "IoT solutions", description: "End-to-end systems from sensor to dashboard, including provisioning and updates." },
      { title: "Hardware-software integration", description: "Bringing boards, drivers, protocols and applications together into one working product." },
      { title: "Electronics engineering", description: "Circuit design, component selection and prototype bring-up." },
      { title: "Industrial communication", description: "Modbus, CAN, RS-485, MQTT, OPC UA and related protocols." },
      { title: "Edge computing", description: "Local processing and inference where latency, bandwidth or privacy demand it." },
      { title: "Device connectivity", description: "Wi-Fi, BLE, cellular and LoRa connectivity with secure cloud links." },
    ],
    scenarios: [
      { title: "Retrofitting legacy equipment", description: "Add sensing and connectivity to existing machines without replacing them." },
      { title: "Productising a prototype", description: "Turn a working proof-of-concept into firmware and hardware ready for pilot production." },
      { title: "Edge inference", description: "Run vision or anomaly models directly on a device where cloud round-trips are impractical." },
    ],
    deliverables: [
      "System and hardware architecture",
      "Firmware with test and update strategy",
      "Prototype boards and bring-up",
      "Cloud connectivity and device management",
      "Technical documentation for production",
    ],
    stack: [
      { group: "Platforms", items: ["ARM Cortex-M", "ESP32", "Embedded Linux", "Raspberry Pi"] },
      { group: "Languages & RTOS", items: ["C", "C++", "Rust", "FreeRTOS", "Zephyr"] },
      { group: "Protocols", items: ["MQTT", "Modbus", "CAN", "BLE", "LoRaWAN"] },
    ],
    faqs: [
      { q: "Can you work with our existing hardware?", a: "Yes. We frequently write firmware and integration software for hardware that is already designed or deployed." },
      { q: "Do you support over-the-air updates?", a: "We design update mechanisms suited to the device and risk profile, including secure, fail-safe OTA where appropriate." },
      { q: "Do you handle mass manufacturing?", a: "We focus on design, firmware and prototype stages and can work alongside your chosen manufacturing partners for production." },
    ],
  },
  {
    slug: "industrial-automation",
    href: "/technologies/industrial-automation",
    title: "Industrial Automation",
    short:
      "Intelligent monitoring, control integration and smart infrastructure for industrial and built environments.",
    icon: Factory,
    metaTitle: "Industrial Automation Solutions — Monitoring, Control & Smart Infrastructure",
    metaDescription:
      "Intelligent automation, industrial monitoring, control systems integration, smart infrastructure, building automation and connected devices from Cognicsa Technologies.",
    heroTitle: "Visibility and control across every connected asset.",
    heroIntro:
      "We connect machines, controllers and buildings to software that monitors, analyses and automates — so teams can act on accurate, real-time information.",
    offerings: [
      { title: "Intelligent automation", description: "Rule-based and AI-assisted automation that reduces manual intervention." },
      { title: "Industrial monitoring", description: "Real-time dashboards, alarms and historical trends for equipment and processes." },
      { title: "Control systems integration", description: "Integrating PLCs, SCADA and controllers with enterprise software." },
      { title: "Smart infrastructure", description: "Sensing and analytics for utilities, facilities and distributed assets." },
      { title: "Building automation", description: "Energy, HVAC, access and lighting systems brought onto one platform." },
      { title: "Connected devices", description: "Sensor networks and gateways engineered for industrial conditions." },
    ],
    scenarios: [
      { title: "Condition monitoring", description: "Track vibration, temperature and power draw to plan maintenance before failures occur." },
      { title: "Energy visibility", description: "Measure consumption by line, floor or asset to identify waste and verify savings." },
      { title: "Shop-floor to ERP", description: "Feed production counts and downtime reasons directly into planning systems." },
    ],
    deliverables: [
      "Site and systems assessment",
      "Integration architecture and data model",
      "Gateways, connectors and dashboards",
      "Alerting and automation rules",
      "Commissioning support and training",
    ],
    stack: [
      { group: "Industrial", items: ["PLC & SCADA integration", "OPC UA", "Modbus TCP/RTU", "BACnet"] },
      { group: "Data", items: ["Time-series databases", "MQTT brokers", "Stream processing"] },
      { group: "Applications", items: ["Operational dashboards", "Alerting", "Analytics & reporting"] },
    ],
    faqs: [
      { q: "Will this disrupt our running operations?", a: "Integration is planned around your production schedule, starting with read-only monitoring before any control changes." },
      { q: "Can you work with equipment from multiple vendors?", a: "Yes. Standard industrial protocols and gateways let us bring mixed-vendor environments onto one platform." },
      { q: "Is the data kept on-site?", a: "It can be. We support on-premise, cloud and hybrid deployments depending on your security requirements." },
    ],
  },
  {
    slug: "digital-transformation",
    href: "/technologies/digital-transformation",
    title: "Digital Transformation",
    short:
      "Modernisation, integration, business intelligence and cloud adoption — sequenced to deliver value at every stage.",
    icon: Workflow,
    metaTitle: "Digital Transformation Services — Modernisation, Integration & Cloud",
    metaDescription:
      "Enterprise modernisation, workflow automation, system integration, business intelligence, cloud solutions and technology consulting from Cognicsa Technologies.",
    heroTitle: "Modernisation with a clear line to business value.",
    heroIntro:
      "Transformation succeeds when it is staged, measurable and owned by the business. We help you prioritise, modernise and integrate — without disrupting what already works.",
    offerings: [
      { title: "Enterprise modernisation", description: "Re-platforming and re-architecting legacy systems in low-risk increments." },
      { title: "Workflow automation", description: "Automating approvals, hand-offs and repetitive tasks across departments." },
      { title: "System integration", description: "Connecting applications, data sources and partners through reliable interfaces." },
      { title: "Business intelligence", description: "Data models, dashboards and reporting that leadership can rely on." },
      { title: "Cloud solutions", description: "Migration, cost governance and cloud-native architecture." },
      { title: "Technology consulting", description: "Independent assessments, roadmaps and architecture guidance." },
    ],
    scenarios: [
      { title: "A roadmap you can act on", description: "Assess current systems, prioritise opportunities and sequence a realistic, budgeted roadmap." },
      { title: "Single source of truth", description: "Consolidate reporting from multiple systems into governed dashboards." },
      { title: "Cloud with cost control", description: "Move workloads to the cloud with clear ownership, tagging and spend visibility." },
    ],
    deliverables: [
      "Current-state assessment",
      "Prioritised transformation roadmap",
      "Target architecture",
      "Phased implementation",
      "Change enablement and training",
    ],
    stack: [
      { group: "Cloud", items: ["AWS", "Microsoft Azure", "Google Cloud"] },
      { group: "Data & BI", items: ["Data warehouses", "ETL / ELT pipelines", "Power BI", "Metabase"] },
      { group: "Automation", items: ["Workflow engines", "Low-code platforms", "Integration middleware"] },
    ],
    faqs: [
      { q: "Where do we start?", a: "Usually with a short assessment: understanding current systems, pain points and goals, then agreeing a few high-value first steps." },
      { q: "Do we have to replace our existing systems?", a: "Rarely all at once. We favour integrating and modernising incrementally so the business keeps running." },
      { q: "Can you support our internal IT team?", a: "Yes. We work alongside internal teams and can include structured training through Cognicsa Academy." },
    ],
  },
];

/** The homepage capability grid includes Enterprise Solutions as a cross-cutting capability. */
export const homeCapabilities = [
  { title: "Artificial Intelligence", description: "Machine learning, generative AI, RAG systems and computer vision, built for production.", href: "/technologies/artificial-intelligence", icon: BrainCircuit },
  { title: "Software Engineering", description: "Enterprise applications, SaaS platforms, web and mobile products with durable architecture.", href: "/technologies/software-engineering", icon: Code2 },
  { title: "Embedded Systems", description: "Firmware, electronics, IoT and edge computing for devices that must work in the field.", href: "/technologies/embedded-systems", icon: Cpu },
  { title: "Industrial Automation", description: "Monitoring, control integration and smart infrastructure for connected operations.", href: "/technologies/industrial-automation", icon: Factory },
  { title: "Enterprise Solutions", description: "ERP, CRM and integrated platforms that unify how an organisation operates.", href: "/technologies/software-engineering", icon: Layers3 },
  { title: "Digital Transformation", description: "Modernisation, automation, business intelligence and cloud, delivered in measurable stages.", href: "/technologies/digital-transformation", icon: Workflow },
];

export function getCapability(slug: string) {
  const c = capabilities.find((x) => x.slug === slug);
  if (!c) throw new Error(`Unknown capability: ${slug}`);
  return c;
}
