import type { CategorySlug } from "@/lib/academy/content/blog-types";

/** Code-drawn featured image per category (no stock photography). Decorative: alt is empty by design, the card heading carries the meaning. */
const hue: Record<CategorySlug, [string, string]> = {
  "ai-fundamentals": ["#101b35", "#244dd8"],
  "machine-learning": ["#0b2fb0", "#0a9dfc"],
  "generative-ai": ["#17254a", "#3d75f5"],
  python: ["#22325f", "#0a9dfc"],
  "ai-careers": ["#101b35", "#3d75f5"],
  "student-projects": ["#244dd8", "#0a9dfc"],
  "software-development": ["#0a1226", "#244dd8"],
};

export function PostArt({ category, className }: { category: CategorySlug; className?: string }) {
  const [a, b] = hue[category];
  const id = `g-${category}`;
  return (
    <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
      </defs>
      <rect width="400" height="160" fill={`url(#${id})`} />
      <g stroke="#fff" strokeOpacity="0.12">
        {Array.from({ length: 13 }, (_, i) => <line key={i} x1={i * 32} y1="0" x2={i * 32} y2="160" />)}
        {Array.from({ length: 6 }, (_, i) => <line key={i} x1="0" y1={i * 32} x2="400" y2={i * 32} />)}
      </g>
      <g fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2">
        <circle cx="120" cy="80" r="26" /><circle cx="250" cy="45" r="14" /><circle cx="290" cy="115" r="18" />
        <path d="M146 80 H200 L236 52 M200 80 L272 104" />
      </g>
      <circle cx="120" cy="80" r="6" fill="#fff" /><circle cx="250" cy="45" r="4" fill="#9ad4ff" /><circle cx="290" cy="115" r="5" fill="#9ad4ff" />
    </svg>
  );
}
