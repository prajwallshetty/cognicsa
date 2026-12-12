"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [["", "Overview"], ["pages", "Pages"], ["blog", "Blog"], ["media", "Media"], ["navigation", "Navigation"], ["forms", "Forms"], ["submissions", "Submissions"], ["service", "Services"], ["course", "Courses"], ["programme", "Programmes"], ["team", "Team"], ["testimonial", "Testimonials"], ["faq", "FAQs"], ["client", "Clients"], ["company", "Company"], ["reusable", "Reusable"], ["footer", "Footer"], ["settings", "Settings"], ["activity", "Activity"]] as const;
const href = (t: string) => (["", "pages", "blog", "media", "navigation", "forms", "submissions", "footer", "settings", "activity"].includes(t) ? `/admin/cms${t ? `/${t}` : ""}` : `/admin/cms/${t}`);

export function CmsTabs() {
  const p = usePathname();
  return (
    <nav aria-label="Website CMS" className="mb-5 flex gap-1 overflow-x-auto border-b border-line pb-px">
      {tabs.map(([k, label]) => {
        const h = href(k), on = k === "" ? p === "/admin/cms" : p === h || p.startsWith(`${h}/`);
        return <Link key={k} href={h} aria-current={on ? "page" : undefined} className={`shrink-0 rounded-t-[8px] px-3 py-2 text-sm ${on ? "border-b-2 border-royal font-medium text-royal" : "text-ink/70 hover:text-royal"}`}>{label}</Link>;
      })}
    </nav>
  );
}
