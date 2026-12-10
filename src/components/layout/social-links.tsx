import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { socialProfiles, type SocialLink } from "@/lib/brand/profile";
import { site } from "@/lib/site";

const defaults: SocialLink[] = site.social.map((s) => ({ label: s.label, href: s.href }));

function List({ links, className, linkClass, ariaLabel }: { links: SocialLink[]; className: string; linkClass: string; ariaLabel: string }) {
  if (!links.length) return null;
  return (
    <ul className={className} aria-label={ariaLabel}>
      {links.map((s) => (
        <li key={s.label}>
          <a href={s.href} target="_blank" rel="me noopener noreferrer" className={linkClass} data-social={s.label.toLowerCase()}>
            {s.label}
            <ArrowUpRight className="size-3" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

async function Live(props: Omit<Parameters<typeof List>[0], "links">) {
  return <List {...props} links={await socialProfiles()} />;
}

/** Official profile links. Renders the verified defaults immediately; CMS → Settings → Social links replaces them once resolved (cached, tag-invalidated). */
export function SocialLinks(props: Omit<Parameters<typeof List>[0], "links">) {
  return (
    <Suspense fallback={<List {...props} links={defaults} />}>
      <Live {...props} />
    </Suspense>
  );
}
