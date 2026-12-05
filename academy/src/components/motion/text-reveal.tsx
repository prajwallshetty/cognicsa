"use client";

import { motion } from "framer-motion";
import { createElement } from "react";

type Props = {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  delay?: number;
  /** Animate on mount instead of when scrolled into view. */
  immediate?: boolean;
};

/**
 * Word-by-word masked reveal. The full text stays in the DOM as a single
 * accessible string; animated spans are hidden from assistive technology.
 */
export function TextReveal({ text, as = "h2", className, delay = 0, immediate = false }: Props) {
  const words = text.split(" ");
  const animateProps = immediate
    ? { animate: "show" as const }
    : { whileInView: "show" as const, viewport: { once: true, margin: "0px 0px -10% 0px" } };

  return createElement(
    as,
    { className },
    <>
      <span className="sr-only">{text}</span>
      <motion.span aria-hidden initial="hidden" {...animateProps} transition={{ staggerChildren: 0.06, delayChildren: delay }}>
        {words.map((word, i) => (
          <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-top">
            <motion.span
              className="inline-block"
              variants={{ hidden: { y: "105%" }, show: { y: "0%" } }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            >
              {word}
              {i < words.length - 1 ? " " : ""}
            </motion.span>
          </span>
        ))}
      </motion.span>
    </>,
  );
}
