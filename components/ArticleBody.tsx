import type { Root } from "mdast";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";

const sanitizeSchema: typeof defaultSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "className", "style"],
    a: [...(defaultSchema.attributes?.a ?? []), "target", "rel"],
    img: [...(defaultSchema.attributes?.img ?? []), "width", "height"],
    th: [...(defaultSchema.attributes?.th ?? []), "colspan", "rowspan"],
    td: [...(defaultSchema.attributes?.td ?? []), "colspan", "rowspan"],
  },
};

// Keep TinyMCE HTML intact until rehypeRaw parses it. Markdown parsing can
// otherwise turn blank lines and indented text inside <pre> into nested code.
function richTextDocument(content: string) {
  return () => (tree: Root) => {
    tree.children = [{ type: "html", value: content }];
  };
}

export default function ArticleBody({ content }: { content: string }) {
  const isRichText = /^\s*<(?:p|h[1-6]|ul|ol|blockquote|pre|div|figure|table|section|article|hr)\b/i.test(content);
  return (
    <ReactMarkdown
      remarkPlugins={isRichText ? [richTextDocument(content)] : [remarkGfm]}
      rehypePlugins={[
        rehypeRaw,
        [rehypeSanitize, sanitizeSchema],
        rehypeSlug,
        rehypeHighlight,
      ]}
      components={{
        a: (props) => (
          <a {...props} target="_blank" rel="noopener noreferrer" />
        ),
        img: (props) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            {...props}
            className="my-6 rounded-xl border border-white/10"
            alt={props.alt ?? ""}
          />
        ),
      }}
    >
      {isRichText ? "" : content}
    </ReactMarkdown>
  );
}
