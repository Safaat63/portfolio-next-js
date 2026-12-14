import { marked } from "marked";
import { slugify } from "./utils";

const field = /^(?:[-*]\s+)?(?:\*\*)?(title|slug|tags|excerpt|summary|cover image|content|body)(?:\*\*)?\s*:(?:\*\*)?\s*(.*)$/i;

type MetadataFields = Partial<Record<"title" | "slug" | "tags" | "excerpt" | "coverImage", string>>;

function shorten(value: string, limit: number) {
  return value.length <= limit ? value : value.slice(0, limit - 1).replace(/\s+\S*$/, "").trimEnd() + "…";
}

const commonWords = new Set(
  "the and for with from this that are you your how why what when where which will can have has into using use our about more than these those their they not but also its all out one some each then here there was were been being should would could just first new get make need through article guide learn build building".split(" ")
);

function suggestTags(text: string) {
  const terms = new Map<string, { label: string; score: number }>();
  for (const word of text.match(/[\p{L}\p{M}][\p{L}\p{M}\d]*(?:[./-][\p{L}\p{M}\d]+)*(?:\+\+|#)?/gu) ?? []) {
    const key = word.toLowerCase();
    if (word.length > 50 || commonWords.has(key) || (word.length < 3 && !/^[A-Z]{2}$/.test(word))) continue;
    const term = terms.get(key) ?? { label: word, score: /[A-Z].*[A-Z]|[./#+]/.test(word) ? 2 : 0 };
    term.score++;
    terms.set(key, term);
  }
  const ranked = [...terms.values()].sort((a, b) => b.score - a.score);
  const relevant = ranked.filter(({ score }) => score >= 3);
  return (relevant.length ? relevant : ranked.slice(0, 2))
    .slice(0, 5).map(({ label }) => label).join(", ");
}

export function parseArticlePaste(source: string, current: MetadataFields = {}) {
  const tokens = marked.lexer(source.trim().replace(/\r\n?/g, "\n"));
  const start = tokens.findIndex((token) =>
    (token.type === "heading" && token.depth === 1) ||
    token.raw.split("\n", 1)[0].match(field)?.[1]?.toLowerCase() === "title"
  );
  // Keep ordinary opening paragraphs, even if an H1 appears later in the body.
  const offset = start > 0 && /^(?:I['’]ve (?:refined|rewritten|edited|updated)|Here(?:'s|’s| is) (?:your|the) (?:revised|updated|refined|article))/i.test(source.trim()) ? start : 0;

  // Only treat standalone editorial notes outside code blocks as a footer.
  const end = tokens.findIndex((token, i) => i > offset && token.type === "paragraph" &&
    /^\*\*Technical changes I made to the original article:\*\*\s*$/i.test(token.raw.trim()));
  const article = tokens.slice(offset, end < 0 ? undefined : end);
  const first = article[0];
  const fields: Record<string, string> = {};
  if (first?.type === "heading" && first.depth === 1) {
    fields.title = first.text;
    article.shift();
  }

  const lines = article.map((token) => token.raw).join("").split("\n");
  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const match = line.match(field);
    if (!match) break;
    const key = match[1].toLowerCase();
    if (key === "content" || key === "body") {
      lines[i] = match[2];
      break;
    }
    fields[key] = match[2].trim().replace(/^`(.*)`$/, "$1");
  }

  const body = lines.slice(i).join("\n").trim();
  if (!body) throw new Error("Paste the article body to fill the form.");
  const content = marked.parse(body, { async: false });
  // A template lets us read formatted text without loading images or running scripts.
  const template = document.createElement("template");
  template.innerHTML = content;
  const root = template.content;
  root.querySelectorAll("pre, script, style").forEach((node) => node.remove());
  const text = (el: Node | null) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const heading = text(root.querySelector("h1,h2,h3,h4,h5,h6"));
  const intro = Array.from(root.querySelectorAll("p"), text).find(Boolean) || text(root);
  const title = fields.title || current.title || shorten(heading || intro.split(/[.!?](?:\s|$)/)[0], 90);
  const image = Array.from(root.querySelectorAll("img"), (el) => el.getAttribute("src") ?? "")
    .find((src) => /^https?:\/\//i.test(src) && URL.canParse(src));
  const cover = fields["cover image"];
  if (cover && (!/^https?:\/\//i.test(cover) || !URL.canParse(cover))) {
    throw new Error("Use a full http or https URL for the cover image.");
  }
  return {
    title,
    slug: fields.slug || current.slug || slugify(title),
    tags: fields.tags || current.tags || suggestTags([title, text(root)].join(" ")),
    excerpt: fields.excerpt || fields.summary || current.excerpt || shorten(intro, 240),
    coverImage: cover || current.coverImage || image || "",
    content,
    skippedNotes: offset > 0 || end >= 0,
  };
}
