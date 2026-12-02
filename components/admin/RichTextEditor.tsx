"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { IAllProps } from "@tinymce/tinymce-react";

const Editor = dynamic(
  () => import("@tinymce/tinymce-react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-[420px] place-items-center rounded-xl border border-white/10 bg-white/5 text-sm text-slate-400">
        Loading editor...
      </div>
    ),
  }
);

const TINYMCE_SCRIPT_SRC = "/tinymce/tinymce.min.js";

type EditorInit = NonNullable<IAllProps["init"]>;

export function RichTextEditor({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: string;
  onChange: (html: string) => void;
}) {
  const init = useMemo<EditorInit>(
    () => ({
      height: 420,
      menubar: false,
      branding: false,
      promotion: false,
      skin: "oxide-dark",
      content_css: "dark",
      resize: true,
      convert_urls: false,
      browser_spellcheck: true,
      plugins:
        "lists link autolink code codesample table image fullscreen searchreplace wordcount",
      toolbar:
        "undo redo | blocks | bold italic underline strikethrough | bullist numlist outdent indent | link image table | codesample code | removeformat fullscreen",
      toolbar_mode: "wrap",
      block_formats:
        "Paragraph=p; Heading 1=h1; Heading 2=h2; Heading 3=h3; Heading 4=h4",
      content_style:
        "body { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 15px; line-height: 1.7; }",
    }),
    []
  );

  return (
    <div className="overflow-hidden rounded-xl border border-white/10">
      <Editor
        id={id}
        tinymceScriptSrc={TINYMCE_SCRIPT_SRC}
        licenseKey="gpl"
        value={value}
        init={init}
        onEditorChange={(html) => onChange(html)}
      />
    </div>
  );
}
