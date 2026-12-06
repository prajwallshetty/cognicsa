import type { Block, Section } from "./blog-types";
import type { ApprovedLink } from "./live";

/**
 * Places each approved internal link once, inside the first paragraph that
 * contains its anchor text. Links whose anchor is not found are returned in
 * `leftover` so the page can still show them in a "Related reading" list.
 */
export function applyLinks(sections: Section[], links: ApprovedLink[]) {
  const remaining = [...links];
  const out = sections.map((s) => ({
    ...s,
    body: s.body.map((b): Block => {
      if (typeof b !== "string") return b;
      let text = b;
      for (let i = remaining.length - 1; i >= 0; i--) {
        const l = remaining[i];
        const at = text.toLowerCase().indexOf(l.anchor.toLowerCase());
        if (at === -1 || text.slice(0, at).includes("[") && !text.slice(0, at).includes("]")) continue;
        text = `${text.slice(0, at)}[${text.slice(at, at + l.anchor.length)}](${l.toPath})${text.slice(at + l.anchor.length)}`;
        remaining.splice(i, 1);
      }
      return text;
    }),
  }));
  return { sections: out, leftover: remaining };
}
