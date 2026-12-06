import { Fragment } from "react";
import Link from "next/link";
import type { Block } from "@/lib/academy/content/blog-types";

/** Minimal inline formatting for authored copy: **bold**, *italic*, `code`. */
function inline(text: string) {
  return text.split(/(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((p, i) => {
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (m) return m[2].startsWith("/") ? <Link key={i} href={m[2]} className="font-medium text-royal underline underline-offset-2 hover:text-cobalt">{m[1]}</Link> : <a key={i} href={m[2]} rel="noopener" className="font-medium text-royal underline underline-offset-2 hover:text-cobalt">{m[1]}</a>;
    if (p.startsWith("**")) return <strong key={i} className="font-semibold text-navy-900">{p.slice(2, -2)}</strong>;
    if (p.startsWith("*")) return <em key={i}>{p.slice(1, -1)}</em>;
    if (p.startsWith("`")) return <code key={i} className="rounded bg-cloud px-1.5 py-0.5 font-mono text-[0.9em] text-navy-900">{p.slice(1, -1)}</code>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (typeof b === "string") return <p key={i} className="leading-[1.8] text-ink/80">{inline(b)}</p>;
        if ("list" in b) return <ul key={i} className="space-y-2 pl-1 text-ink/80">{b.list.map((l) => <li key={l} className="flex gap-3 leading-relaxed"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-royal" aria-hidden />{inline(l)}</li>)}</ul>;
        if ("code" in b) return <pre key={i} className="overflow-x-auto rounded-[var(--radius-md)] bg-navy-950 p-5 font-mono text-[0.8125rem] leading-6 text-white/85"><code>{b.code}</code></pre>;
        return <p key={i} className="rounded-[var(--radius-md)] border border-royal/20 bg-royal-soft p-5 text-sm leading-relaxed text-navy-900">{inline(b.note)}</p>;
      })}
    </>
  );
}
