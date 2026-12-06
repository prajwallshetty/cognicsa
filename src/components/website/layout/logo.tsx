import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import logo from "../../../../public/brand/cognicsa-logo.png";
import logoWhite from "../../../../public/brand/cognicsa-logo-white.png";

/** Official Cognicsa logo (supplied asset). `tone="light"` swaps the wordmark to white for dark surfaces. */
export function Logo({ tone = "dark", className, priority }: { tone?: "dark" | "light"; className?: string; priority?: boolean }) {
  return (
    <Link href="/" aria-label="Cognicsa Academy — home" className={cn("inline-flex shrink-0 items-center", className)}>
      <Image
        src={tone === "light" ? logoWhite : logo}
        alt="Cognicsa"
        priority={priority}
        sizes="180px"
        className="h-7 w-auto sm:h-8"
      />
      <span className="ml-2.5 border-l border-line-strong pl-2.5 font-display text-[0.8125rem] leading-none font-semibold tracking-tight text-navy-900 sm:text-sm">
        <span className={tone === "light" ? "text-white" : ""}>Academy</span>
      </span>
    </Link>
  );
}
