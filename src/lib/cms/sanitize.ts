import * as cheerio from "cheerio";

/**
 * Allow-list HTML and SVG sanitisers (no scripts, event handlers, styles, iframes, forms or javascript: URLs).
 * Anything not on the list is removed; disallowed wrapper tags keep their text.
 */
const TAGS = new Set(["p", "br", "h2", "h3", "h4", "ul", "ol", "li", "strong", "em", "b", "i", "u", "s", "a", "blockquote", "code", "pre", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "img", "figure", "figcaption", "hr", "span", "sup", "sub"]);
const DROP_WITH_CONTENT = new Set(["script", "style", "iframe", "object", "embed", "svg", "math", "form", "input", "button", "textarea", "select", "link", "meta", "base", "noscript", "template", "audio", "video", "canvas", "frame", "frameset"]);
const ATTRS: Record<string, string[]> = { a: ["href", "title", "target", "rel"], img: ["src", "alt", "title", "width", "height", "loading"], th: ["colspan", "rowspan", "scope"], td: ["colspan", "rowspan"] };

const okUrl = (v: string) => { const s = v.trim(); return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(s) && !/[\s<>"'`]/.test(s) && !/^(javascript|data|vbscript):/i.test(s); };

export function sanitizeHtml(input: string): string {
  const $ = cheerio.load(`<div id="root">${input}</div>`, null, false);
  const root = $("#root");
  const walk = (el: cheerio.Cheerio<never>) => {
    el.contents().each((_, node) => {
      if (node.type === "comment" || node.type === "directive") { $(node).remove(); return; }
      // cheerio types <script> and <style> elements as "script"/"style", not "tag": drop them with their content.
      if (node.type === "script" || node.type === "style") { $(node).remove(); return; }
      if (node.type !== "tag") return;
      const tag = node.name.toLowerCase();
      const $n = $(node);
      if (DROP_WITH_CONTENT.has(tag)) { $n.remove(); return; }
      if (!TAGS.has(tag)) { walk($n as never); $n.replaceWith($n.contents()); return; }
      const allowed = ATTRS[tag] ?? [];
      for (const name of Object.keys(node.attribs ?? {})) {
        const v = node.attribs[name];
        if (!allowed.includes(name.toLowerCase())) { $n.removeAttr(name); continue; }
        if ((name === "href" || name === "src") && !okUrl(v)) $n.removeAttr(name);
        if (name === "target" && !["_blank", "_self"].includes(v)) $n.removeAttr(name);
        if ((name === "width" || name === "height" || name === "colspan" || name === "rowspan") && !/^\d{1,4}$/.test(v)) $n.removeAttr(name);
      }
      if (tag === "a") { if ($n.attr("target") === "_blank") $n.attr("rel", "noopener noreferrer"); else $n.removeAttr("rel"); }
      if (tag === "img") $n.attr("loading", "lazy");
      walk($n as never);
    });
  };
  walk(root as never);
  return root.html() ?? "";
}

const SVG_DROP = new Set(["script", "foreignobject", "iframe", "object", "embed", "audio", "video", "animate", "set", "animatetransform", "animatemotion", "handler", "listener", "style", "image", "use", "a"]);

/** Returns a cleaned SVG string, or null when the input is not a parseable SVG document. */
export function sanitizeSvg(input: string): string | null {
  if (!/<svg[\s>]/i.test(input)) return null;
  const $ = cheerio.load(input, { xmlMode: true });
  if (!$("svg").length) return null;
  $("*").each((_, node) => {
    if (node.type === "script" || node.type === "style") { $(node).remove(); return; }
    if (node.type !== "tag") return;
    const tag = node.name.toLowerCase().replace(/^.*:/, "");
    if (SVG_DROP.has(tag)) { $(node).remove(); return; }
    for (const name of Object.keys(node.attribs ?? {})) {
      const v = node.attribs[name];
      const n = name.toLowerCase();
      if (n.startsWith("on") || /^(xlink:)?href$/.test(n) || /(javascript:|data:text|expression\()/i.test(v) || (n === "style" && /url\(|@import/i.test(v))) $(node).removeAttr(name);
    }
  });
  $("*").contents().each((_, n) => { if (n.type === "comment" || n.type === "directive") $(n).remove(); });
  return $.xml().replace(/<\?xml[^>]*\?>/g, "").trim();
}
