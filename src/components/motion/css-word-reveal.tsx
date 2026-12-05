import { createElement } from "react";

const NBSP = " ";

/**
 * Server-rendered, CSS-only word reveal for above-the-fold headlines, so the
 * LCP element paints without waiting for JavaScript. A "\n" in the text
 * forces a line break from the `sm` breakpoint up.
 */
export function CssWordReveal({
  text,
  as = "h1",
  className,
  delay = 0,
  highlight,
  highlightClassName = "text-cobalt",
}: {
  text: string;
  as?: "h1" | "h2" | "p";
  className?: string;
  delay?: number;
  /** Words (exact match) rendered in the accent colour. */
  highlight?: string[];
  highlightClassName?: string;
}) {
  const lines = text.split("\n");
  let n = 0;
  return createElement(
    as,
    { className },
    <span className="sr-only">{text.replace(/\n/g, " ")}</span>,
    lines.map((line, li) => {
      const words = line.split(" ");
      return (
        <span key={li} aria-hidden className={lines.length > 1 ? "sm:block" : undefined}>
          {words.map((w, i) => {
            const idx = n++;
            const last = i === words.length - 1 && li === lines.length - 1;
            return (
              <span key={i} className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-top">
                <span
                  className={`inline-block animate-[word-up_1s_var(--ease-out-expo)_both] ${highlight?.includes(w) ? highlightClassName : ""}`}
                  style={{ animationDelay: `${delay + idx * 0.07}s` }}
                >
                  {w}
                  {last ? "" : NBSP}
                </span>
              </span>
            );
          })}
        </span>
      );
    }),
  );
}
