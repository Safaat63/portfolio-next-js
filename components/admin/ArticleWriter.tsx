"use client";

import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import Highlight from "@tiptap/extension-highlight";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Braces, Code, Highlighter,
  ImagePlus, Italic, Link, List, ListOrdered, Paperclip, Quote, Redo2,
  Download, Search, RemoveFormatting, Strikethrough, Table2, Underline, Undo2, type LucideIcon,
} from "lucide-react";
import { uploadToCloudinary } from "./uploadArticleFile";

type Props = {
  value: string;
  onChange: (html: string) => void;
  cloudName?: string;
  onUploading: (busy: boolean) => void;
  metadata: { title: string; slug: string; tags: string; excerpt: string; coverImage: string };
};

const extensions = [
  StarterKit.configure({ link: { openOnClick: false, defaultProtocol: "https" } }),
  TextStyleKit,
  Markdown,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  TableKit.configure({ table: { resizable: true } }),
  Image.configure({ resize: { enabled: true, minWidth: 48, alwaysPreserveAspectRatio: true } }),
];

function Tool({ name, icon: Icon, active, run }: {
  name: string; icon: LucideIcon; active?: boolean; run: () => void;
}) {
  return (
    <button type="button" title={name} aria-label={name} aria-pressed={active}
      onMouseDown={(event) => event.preventDefault()} onClick={run}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-zinc-300 hover:bg-white/10 hover:text-white aria-pressed:bg-yellow-400/15 aria-pressed:text-yellow-300">
      <Icon size={16} />
    </button>
  );
}

function InlineTools({ editor }: { editor: Editor }) {
  const chain = () => editor.chain().focus();
  return <>
    <Tool name="Bold" icon={Bold} active={editor.isActive("bold")} run={() => chain().toggleBold().run()} />
    <Tool name="Italic" icon={Italic} active={editor.isActive("italic")} run={() => chain().toggleItalic().run()} />
    <Tool name="Underline" icon={Underline} active={editor.isActive("underline")} run={() => chain().toggleUnderline().run()} />
    <Tool name="Strikethrough" icon={Strikethrough} active={editor.isActive("strike")} run={() => chain().toggleStrike().run()} />
    <Tool name="Link" icon={Link} active={editor.isActive("link")} run={() => {
      const href = window.prompt("Link URL (leave blank to remove)", editor.getAttributes("link").href ?? "https://");
      if (href === null) return;
      if (!href.trim()) return chain().extendMarkRange("link").unsetLink().run();
      if (!/^(https?:\/\/|mailto:|#|\/)/i.test(href)) return window.alert("Enter a full URL or relative path.");
      if (editor.state.selection.empty && !editor.isActive("link")) {
        chain().insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
      } else chain().extendMarkRange("link").setLink({ href }).run();
    }} />
  </>;
}

export default function ArticleWriter({ value, onChange, cloudName, onUploading, metadata }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const last = useRef(value);
  const editor = useEditor({
    extensions,
    content: value,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        id: "blog-content", role: "textbox", "aria-label": "Article body",
        class: "prose-blog break-words px-5 py-7 outline-none sm:px-10",
      },
    },
    onUpdate: ({ editor }) => {
      last.current = editor.getHTML();
      onChange(last.current);
    },
  });
  useEffect(() => {
    if (editor && value !== last.current) {
      last.current = value;
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) return <p className="p-6 text-zinc-400">Loading writing tools…</p>;
  const chain = () => editor.chain().focus();
  const style = editor.getAttributes("textStyle");
  const level = editor.getAttributes("heading").level;
  const download = () => {
    const header = [
      metadata.title && "# " + metadata.title,
      metadata.slug && "**Slug:** " + metadata.slug,
      metadata.tags && "**Tags:** " + metadata.tags,
      metadata.excerpt && "**Excerpt:** " + metadata.excerpt.replace(/\s+/g, " "),
      metadata.coverImage && "**Cover Image:** " + metadata.coverImage,
    ].filter(Boolean).join("\n\n");
    const link = document.createElement("a");
    link.download = (metadata.slug || "article") + ".md";
    link.href = URL.createObjectURL(new Blob([header, "\n\n", editor.getMarkdown()], { type: "text/markdown" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const find = (replace: boolean) => {
    if (!query) return;
    const { doc, selection } = editor.state;
    const matches: number[] = [];
    doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;
      for (let i = node.text.indexOf(query); i >= 0; i = node.text.indexOf(query, i + query.length)) {
        matches.push(pos + i);
      }
    });
    if (!matches.length) return setMessage("No exact matches.");
    setMessage("");
    const from = matches.find(pos => pos >= (replace ? selection.from : selection.to)) ?? matches[0];
    const action = chain().setTextSelection({ from, to: from + query.length });
    if (replace) {
      if (replacement) action.insertContent({ type: "text", text: replacement });
      else action.deleteSelection();
    }
    action.scrollIntoView().run();
  };
  const { $from, empty } = editor.state.selection;
  const slash = empty && $from.parent.type.name === "paragraph" && $from.parent.textContent === "/" && $from.parentOffset === 1;
  const insert = () => chain().deleteRange({ from: $from.pos - 1, to: $from.pos });
  const attach = async (item: File) => {
    if (!cloudName) return setMessage("Configure Cloudinary to upload files.");
    onUploading(true);
    setMessage("Uploading " + item.name + "…");
    try {
      const href = await uploadToCloudinary(item, cloudName);
      if (editor.isDestroyed) return;
      if (item.type.startsWith("image/")) {
        chain().setImage({ src: href, alt: item.name }).run();
      } else {
        chain().insertContent({ type: "text", text: item.name, marks: [{ type: "link", attrs: { href } }] }).run();
      }
      setMessage("");
    } catch {
      setMessage("Upload failed. Check your connection and file size.");
    } finally {
      onUploading(false);
    }
  };
  const pick = (accept: string) => {
    if (!file.current) return;
    file.current.accept = accept;
    file.current.click();
  };
  return (
    <div className="article-writer min-w-0">
      <div className="sticky top-0 z-10 border-y border-white/10 bg-zinc-900 px-2 py-1.5 shadow-md">
        <div className="writer-tools">
          <Tool name="Undo" icon={Undo2} run={() => chain().undo().run()} />
          <Tool name="Redo" icon={Redo2} run={() => chain().redo().run()} />
          <select aria-label="Block format" value={level ?? 0} onChange={e => {
            const n = Number(e.target.value) as 1 | 2 | 3 | 4;
            if (n) chain().setHeading({ level: n }).run();
            else chain().setParagraph().run();
          }}>
            <option value="0">Paragraph</option>
            {[1,2,3,4].map(n => <option value={n} key={n}>Heading {n}</option>)}
          </select>
          <select aria-label="Font family" value={style.fontFamily ?? ""} onChange={e => e.target.value ? chain().setFontFamily(e.target.value).run() : chain().unsetFontFamily().run()}>
            <option value="">Default font</option>
            {["Arial","Georgia","Verdana","Times New Roman","Courier New"].map(font => <option key={font}>{font}</option>)}
          </select>
          <select aria-label="Font size" value={style.fontSize ?? ""} onChange={e => e.target.value ? chain().setFontSize(e.target.value).run() : chain().unsetFontSize().run()}>
            <option value="">Size</option>
            {[12,14,16,18,20,24,28,32,36,48,64].map(n => <option key={n}>{n}px</option>)}
          </select>
          <InlineTools editor={editor} />
          <label title="Text color" className="relative cursor-pointer border-b-2 border-yellow-300 px-2 font-bold">A
            <input type="color" aria-label="Text color" className="absolute inset-0 w-full cursor-pointer opacity-0" defaultValue="#facc15" onChange={e => chain().setColor(e.target.value).run()} />
          </label>
          <label title="Highlight" className="relative cursor-pointer p-2"><Highlighter size={16} />
            <input type="color" aria-label="Highlight" className="absolute inset-0 w-full cursor-pointer opacity-0" defaultValue="#854d0e" onChange={e => chain().setBackgroundColor(e.target.value).run()} />
          </label>
          <Tool name="Clear formatting" icon={RemoveFormatting} run={() => chain().unsetAllMarks().clearNodes().run()} />
        </div>
        <div className="writer-tools">
          <Tool name="Insert image" icon={ImagePlus} run={() => pick("image/*")} />
          <Tool name="Attach PDF or file" icon={Paperclip} run={() => pick("*/*")} />
          <Tool name="Table" icon={Table2} run={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
          <Tool name="Bullet list" icon={List} active={editor.isActive("bulletList")} run={() => chain().toggleBulletList().run()} />
          <Tool name="Numbered list" icon={ListOrdered} active={editor.isActive("orderedList")} run={() => chain().toggleOrderedList().run()} />
          <Tool name="Align left" icon={AlignLeft} run={() => chain().setTextAlign("left").run()} />
          <Tool name="Align center" icon={AlignCenter} run={() => chain().setTextAlign("center").run()} />
          <Tool name="Align right" icon={AlignRight} run={() => chain().setTextAlign("right").run()} />
          <select aria-label="Line height" value={style.lineHeight ?? ""} onChange={e => e.target.value ? chain().setLineHeight(e.target.value).run() : chain().unsetLineHeight().run()}>
            <option value="">Spacing</option>
            {["1","1.25","1.5","1.75","2"].map(n => <option key={n}>{n}</option>)}
          </select>
          <Tool name="Quote" icon={Quote} active={editor.isActive("blockquote")} run={() => chain().toggleBlockquote().run()} />
          <Tool name="Inline code" icon={Code} active={editor.isActive("code")} run={() => chain().toggleCode().run()} />
          <Tool name="Code block" icon={Braces} active={editor.isActive("codeBlock")} run={() => chain().toggleCodeBlock().run()} />
          <Tool name="Find and replace" icon={Search} active={finding} run={() => { setFinding(!finding); setMessage(""); }} />
          <Tool name="Export Markdown" icon={Download} run={download} />
          {editor.isActive("image") && <button onClick={() => {
            const alt = prompt("Describe the image", editor.getAttributes("image").alt ?? "");
            if (alt !== null) chain().updateAttributes("image", { alt }).run();
          }}>Alt text</button>}
          {editor.isActive("table") && <>
            <button onClick={() => chain().addRowAfter().run()}>+ Row</button>
            <button onClick={() => chain().addColumnAfter().run()}>+ Column</button>
            <button onClick={() => chain().deleteTable().run()}>Remove table</button>
          </>}
        </div>
        {slash && <div className="writer-tools border-t border-white/10 py-1">
          <button onClick={() => insert().setHeading({ level: 2 }).run()}>Heading</button>
          <button onClick={() => insert().toggleBulletList().run()}>List</button>
          <button onClick={() => insert().toggleBlockquote().run()}>Quote</button>
          <button onClick={() => insert().toggleCodeBlock().run()}>Code block</button>
          <button onClick={() => insert().insertTable().run()}>Table</button>
          <button onClick={() => insert().setHorizontalRule().run()}>Divider</button>
        </div>}
        {finding && <div className="writer-tools py-1">
          <input className="w-32 rounded bg-zinc-800 p-2" placeholder="Find exact text" value={query} onChange={e => setQuery(e.target.value)} />
          <input className="w-32 rounded bg-zinc-800 p-2" placeholder="Replace with" value={replacement} onChange={e => setReplacement(e.target.value)} />
          <button onClick={() => find(false)}>Find next</button>
          <button onClick={() => find(true)}>Replace</button>
        </div>}
        {message && <p role="status" className="p-2 text-sm text-yellow-300">{message}</p>}
      </div>
      <input type="file" hidden ref={file} onChange={e => {
        const item = e.target.files?.[0];
        if (item) void attach(item);
        e.target.value = "";
      }} />
      <BubbleMenu editor={editor} className="flex rounded-lg border border-white/15 bg-zinc-900 p-1 shadow-xl">
        <InlineTools editor={editor} />
      </BubbleMenu>
      <div className="writer-body" onDropCapture={e => {
        const item = e.dataTransfer.files[0];
        if (item) { e.preventDefault(); e.stopPropagation(); void attach(item); }
      }} onPasteCapture={e => {
        const item = e.clipboardData.files[0];
        if (item && !e.clipboardData.types.includes("text/html")) {
          e.preventDefault(); e.stopPropagation(); void attach(item);
        }
      }}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
