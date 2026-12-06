import type { Block, Section } from "@/lib/academy/content/blog-types";

/** Editable plain-text form of an article body. "## Heading", blank-line separated paragraphs, "- " lists, "> " notes, ``` code fences. */
export function sectionsToText(sections: Section[]): string {
  return sections
    .map((s) => `## ${s.h}\n\n${s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.map((i) => `- ${i}`).join("\n") : "note" in b ? `> ${b.note}` : `\`\`\`${b.lang ?? ""}\n${b.code}\n\`\`\``)).join("\n\n")}`)
    .join("\n\n");
}

export function textToSections(text: string): Section[] {
  const sections: Section[] = [];
  let cur: Section | null = null;
  const lines = text.replace(/\r/g, "").split("\n");
  let i = 0;
  let para: string[] = [];
  const flush = () => {
    if (!para.length || !cur) { para = []; return; }
    const joined = para.join("\n");
    let b: Block;
    if (para.every((l) => /^- /.test(l))) b = { list: para.map((l) => l.slice(2).trim()) };
    else if (para.every((l) => /^> /.test(l))) b = { note: para.map((l) => l.slice(2)).join(" ").trim() };
    else b = joined.replace(/\n/g, " ").trim();
    cur.body.push(b);
    para = [];
  };
  while (i < lines.length) {
    const l = lines[i];
    if (/^## /.test(l)) { flush(); cur = { h: l.slice(3).trim(), body: [] }; sections.push(cur); }
    else if (/^```/.test(l) && cur) {
      flush();
      const lang = l.slice(3).trim() || undefined;
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      cur.body.push({ code: code.join("\n"), ...(lang ? { lang } : {}) });
    } else if (!l.trim()) flush();
    else para.push(l);
    i++;
  }
  flush();
  return sections.filter((s) => s.h && s.body.length);
}

export const faqsToText = (f: { q: string; a: string }[] | null | undefined) => (f ?? []).map((x) => `Q: ${x.q}\nA: ${x.a}`).join("\n\n");
export function textToFaqs(t: string) {
  return t.split(/\n\s*\n/).map((b) => { const m = b.match(/^Q:\s*(.+)\nA:\s*([\s\S]+)$/); return m ? { q: m[1].trim(), a: m[2].trim() } : null; }).filter((x): x is { q: string; a: string } => Boolean(x));
}
