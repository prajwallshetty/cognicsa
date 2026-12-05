import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";

/* ---------------------------- vignettes ---------------------------- */
/* Small, purpose-drawn visuals that describe each capability. */

function AiVignette() {
  const steps = ["Query", "Retrieve", "Ground", "Answer"];
  const bars = [62, 74, 70, 86, 81, 92];
  return (
    <div className="grid h-full grid-cols-[1.2fr_1fr] gap-4">
      <ol className="flex flex-col justify-between gap-2">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3">
            <span className="flex size-7 items-center justify-center rounded-full border border-royal/30 bg-white font-mono text-[0.625rem] text-royal">
              {i + 1}
            </span>
            <span className="h-8 flex-1 rounded-[8px] border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink shadow-[0_1px_2px_rgb(16_27_53/0.05)]">
              {s}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col rounded-[10px] border border-line bg-white p-3">
        <span className="font-mono text-[0.625rem] tracking-wider text-subtle uppercase">Evaluation</span>
        <div className="mt-auto flex h-24 items-end gap-1.5">
          {bars.map((b, i) => (
            <span
              key={i}
              className="flex-1 origin-bottom rounded-t-[3px] bg-gradient-to-t from-royal to-electric transition-transform duration-700 group-hover:scale-y-105"
              style={{ height: `${b}%`, opacity: 0.45 + i * 0.1 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function SoftwareVignette() {
  const layers = [
    { l: "Web & mobile clients", w: "100%" },
    { l: "API gateway", w: "86%" },
    { l: "Services", w: "72%" },
    { l: "Data", w: "58%" },
  ];
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      {layers.map((x, i) => (
        <div
          key={x.l}
          className="flex h-8 items-center justify-between rounded-[8px] border border-line bg-white px-3 text-xs text-ink transition-transform duration-500 group-hover:translate-x-1"
          style={{ width: x.w, transitionDelay: `${i * 40}ms` }}
        >
          {x.l}
          <span className="size-1.5 rounded-full bg-royal" style={{ opacity: 1 - i * 0.2 }} />
        </div>
      ))}
    </div>
  );
}

function EmbeddedVignette() {
  return (
    <svg viewBox="0 0 220 120" className="h-full w-full" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} stroke="#cfd7e4" strokeWidth="2">
          <line x1={48 + i * 10} y1="20" x2={48 + i * 10} y2="30" />
          <line x1={48 + i * 10} y1="90" x2={48 + i * 10} y2="100" />
        </g>
      ))}
      <rect x="38" y="30" width="70" height="60" rx="8" fill="#101b35" />
      <rect x="54" y="46" width="38" height="28" rx="4" fill="#244dd8" />
      <path
        d="M120 60 H136 L142 44 L150 76 L158 44 L166 76 L172 60 H206"
        fill="none"
        stroke="#0a9dfc"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeDasharray="4 4"
        className="animate-dash"
      />
      <text x="120" y="104" fontSize="8" fill="#8b94a7" className="font-mono">
        UART · CAN · MQTT
      </text>
    </svg>
  );
}

function IndustrialVignette() {
  const pts = [40, 46, 42, 55, 50, 58, 54, 64, 60, 66];
  return (
    <svg viewBox="0 0 220 120" className="h-full w-full" aria-hidden>
      <path d="M22 96 A44 44 0 0 1 110 96" fill="none" stroke="#e3e8f0" strokeWidth="8" strokeLinecap="round" />
      <path d="M22 96 A44 44 0 0 1 92 62" fill="none" stroke="#244dd8" strokeWidth="8" strokeLinecap="round" />
      <line x1="66" y1="96" x2="88" y2="70" stroke="#101b35" strokeWidth="2.5" strokeLinecap="round" className="origin-[66px_96px] transition-transform duration-700 group-hover:rotate-[18deg]" />
      <circle cx="66" cy="96" r="4" fill="#101b35" />
      <polyline points={pts.map((v, i) => `${124 + i * 9},${100 - v}`).join(" ")} fill="none" stroke="#0a9dfc" strokeWidth="2" strokeLinejoin="round" />
      <line x1="124" y1="100" x2="205" y2="100" stroke="#e3e8f0" />
      <text x="124" y="114" fontSize="8" fill="#8b94a7" className="font-mono">
        LINE 2 · OEE
      </text>
    </svg>
  );
}

function EnterpriseVignette() {
  const mods = ["ERP", "CRM", "HR", "Finance", "Supply", "BI"];
  return (
    <div className="relative grid h-full grid-cols-3 content-center gap-2">
      {mods.map((m) => (
        <span
          key={m}
          className="flex h-10 items-center justify-center rounded-[8px] border border-line bg-white text-xs font-medium text-ink transition-colors duration-500 group-hover:border-royal/30"
        >
          {m}
        </span>
      ))}
    </div>
  );
}

function TransformVignette() {
  const steps = ["Assess", "Prioritise", "Modernise", "Integrate", "Measure"];
  return (
    <ol className="flex h-full flex-wrap content-center items-center justify-center gap-2 sm:flex-nowrap">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2 sm:flex-1">
          <span
            className={cn(
              "flex h-11 flex-1 items-center justify-center rounded-[10px] border px-2 text-xs font-medium whitespace-nowrap",
              i === steps.length - 1 ? "border-royal bg-royal text-white" : "border-line bg-white text-ink",
            )}
          >
            {s}
          </span>
          {i < steps.length - 1 && <span aria-hidden className="h-px w-3 shrink-0 bg-line-strong" />}
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------ grid ------------------------------ */

const items = [
  {
    title: "Artificial Intelligence",
    text: "Applied machine learning, generative AI, retrieval systems and computer vision — evaluated and engineered for production.",
    href: "/technologies/artificial-intelligence",
    Visual: AiVignette,
    span: "lg:col-span-7",
    tall: true,
  },
  {
    title: "Software Engineering",
    text: "Enterprise applications, SaaS platforms, web and mobile products with durable architecture.",
    href: "/technologies/software-engineering",
    Visual: SoftwareVignette,
    span: "lg:col-span-5",
    tall: true,
  },
  {
    title: "Embedded Systems",
    text: "Firmware, electronics, IoT and edge computing for devices that must work in the field.",
    href: "/technologies/embedded-systems",
    Visual: EmbeddedVignette,
    span: "lg:col-span-4",
  },
  {
    title: "Industrial Automation",
    text: "Monitoring, control integration and smart infrastructure for connected operations.",
    href: "/technologies/industrial-automation",
    Visual: IndustrialVignette,
    span: "lg:col-span-4",
  },
  {
    title: "Enterprise Solutions",
    text: "ERP, CRM and integrated platforms that unify how an organisation operates.",
    href: "/technologies/software-engineering",
    Visual: EnterpriseVignette,
    span: "lg:col-span-4",
  },
  {
    title: "Digital Transformation",
    text: "Modernisation, automation, business intelligence and cloud — delivered in measurable, low-risk stages.",
    href: "/technologies/digital-transformation",
    Visual: TransformVignette,
    span: "lg:col-span-12",
    wide: true,
  },
];

export function CapabilityBento() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-5">
      {items.map((it, i) => (
        <Reveal as="li" key={it.title} delay={(i % 3) * 0.07} className={cn("min-w-0", it.span, it.wide && "sm:col-span-2")}>
          <SpotlightCard className="h-full rounded-[var(--radius-lg)]">
            <Link
              href={it.href}
              className={cn(
                "group flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-white transition-[border-color,box-shadow] duration-500 hover:border-royal/30 hover:shadow-lift",
                it.wide && "lg:flex-row",
              )}
            >
              <div
                className={cn(
                  "relative border-b border-line bg-mist p-6",
                  it.tall ? "h-56" : "h-44",
                  it.wide && "lg:order-2 lg:h-auto lg:w-[58%] lg:border-b-0 lg:border-l",
                )}
              >
                <div aria-hidden className="bg-grid absolute inset-0 opacity-60" />
                <div className="relative h-full overflow-hidden">
                  <it.Visual />
                </div>
              </div>
              <div className={cn("flex flex-1 flex-col p-7", it.wide && "lg:justify-center lg:p-10")}>
                <div className="flex items-start justify-between gap-4">
                  <h3 className={cn("font-display font-semibold tracking-tight text-navy-900", it.tall || it.wide ? "text-2xl" : "text-xl")}>{it.title}</h3>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-navy-900 transition-colors duration-300 group-hover:border-royal group-hover:bg-royal group-hover:text-white">
                    <ArrowUpRight className="size-4" aria-hidden />
                  </span>
                </div>
                <p className="mt-3 max-w-xl leading-relaxed text-muted">{it.text}</p>
              </div>
            </Link>
          </SpotlightCard>
        </Reveal>
      ))}
    </ul>
  );
}
