"use client";

import { uploadToCloudinary } from "./uploadArticleFile";
import "./tiny-writer.css";
import dynamic from "next/dynamic";
import { useMemo, useRef } from "react";
import type { IAllProps } from "@tinymce/tinymce-react";
import type { Editor as TinyMCEEditor } from "tinymce";

const Editor = dynamic(
  () => import("@tinymce/tinymce-react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full place-items-center text-sm text-zinc-400">
        Loading editor...
      </div>
    ),
  }
);

const TINYMCE_SCRIPT_SRC = "/tinymce/tinymce.min.js";

const FILE_ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.ai,.psd,.zip,.txt,.csv,.svg,image/*,application/pdf";

type EditorInit = NonNullable<IAllProps["init"]>;

function insertUploadedFile(editor: TinyMCEEditor, url: string, file: File) {
  const safeName = file.name.replace(/[<>&"]/g, "");
  const isImage = file.type.startsWith("image/") && !/\.(ai|psd)$/i.test(file.name);

  if (isImage) {
    editor.insertContent(`<img src="${url}" alt="${safeName}" />`);
    return;
  }

  editor.insertContent(
    `<p><a href="${url}" target="_blank" rel="noopener noreferrer">${safeName}</a></p>`
  );
}

function openFilePicker(editor: TinyMCEEditor, cloudName?: string) {
  if (!cloudName) {
    editor.windowManager.alert(
      "File uploads are not configured. Set CLOUDINARY_CLOUD_NAME to enable them."
    );
    return;
  }

  const input = document.createElement("input");
  input.type = "file";
  input.accept = FILE_ACCEPT;
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;

    const notification = editor.notificationManager.open({
      text: `Uploading ${file.name}...`,
      timeout: 0,
    });

    try {
      const url = await uploadToCloudinary(file, cloudName);
      notification.close();
      insertUploadedFile(editor, url, file);
    } catch (error) {
      notification.close();
      editor.windowManager.alert(
        error instanceof Error ? error.message : "Upload failed."
      );
    }
  };
  input.click();
}

export function RichTextEditor({
  id,
  value,
  onChange,
  onSaveLocal,
  cloudName,
}: {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  onSaveLocal: () => void;
  cloudName?: string;
}) {
  const saveLocal = useRef(onSaveLocal);
  saveLocal.current = onSaveLocal;
  const init = useMemo<EditorInit>(
    () => ({
      min_height: 240,
      autoresize_bottom_margin: 12,
      menubar: "file edit view insert format tools table help",
      branding: false,
      promotion: false,
      skin: "oxide-dark",
      content_css: "dark",
      resize: false,
      statusbar: false,
      convert_urls: false,
      browser_spellcheck: true,
      contextmenu: "link image table",
      plugins:
        "autoresize advlist anchor autolink charmap code codesample directionality emoticons fullscreen help image importcss insertdatetime link lists media nonbreaking pagebreak preview quickbars searchreplace table visualblocks visualchars wordcount",
      toolbar: [
        "undo redo", "blocks", "bold italic underline", "image uploadfile link",
        "fontfamily fontsize", "forecolor backcolor", "bullist numlist", "table codesample fullscreen",
        "alignleft aligncenter alignright alignjustify", "strikethrough removeformat",
        "outdent indent", "unlink anchor media", "charmap emoticons searchreplace",
        "visualblocks visualchars", "insertdatetime pagebreak nonbreaking", "code preview help",
      ].join(" | "),
      toolbar_mode: "floating",
      font_family_formats: [
        "Inter=Inter,system-ui,sans-serif",
        "Andale Mono=andale mono,monospace",
        "Arial=arial,helvetica,sans-serif",
        "Arial Black=arial black,sans-serif",
        "Book Antiqua=book antiqua,palatino,serif",
        "Comic Sans MS=comic sans ms,sans-serif",
        "Courier New=courier new,courier,monospace",
        "Georgia=georgia,palatino,serif",
        "Helvetica=helvetica,arial,sans-serif",
        "Impact=impact,sans-serif",
        "Symbol=symbol",
        "Tahoma=tahoma,arial,helvetica,sans-serif",
        "Terminal=terminal,monaco,monospace",
        "Times New Roman=times new roman,times,serif",
        "Trebuchet MS=trebuchet ms,geneva,sans-serif",
        "Verdana=verdana,geneva,sans-serif",
        "Webdings=webdings",
        "Wingdings=wingdings,zapf dingbats",
      ].join(";"),
      font_size_formats: "8px 10px 12px 14px 16px 18px 20px 24px 28px 32px 36px 48px 64px 72px 96px",
      block_formats:
        "Paragraph=p; Heading 1=h1; Heading 2=h2; Heading 3=h3; Heading 4=h4",
      image_advtab: true,
      image_caption: true,
      images_upload_handler: cloudName ? (image) =>
        uploadToCloudinary(new File([image.blob()], image.filename(), { type: image.blob().type }), cloudName)
        : undefined,
      media_live_embeds: true,
      content_style: `
        html { background: #09090b; color-scheme: dark; }
        body.mce-content-body {
          margin: 0; padding: 28px 40px 64px !important; background: #09090b;
          color: #d1d5db; font: 18px/1.78 Inter, system-ui, sans-serif;
          caret-color: #facc15; overflow-wrap: anywhere;
        }
        @media (max-width: 639px) { body.mce-content-body { padding: 24px 20px 48px !important; } }
        p { margin: 1.33em 0; }
        h1,h2,h3,h4,h5,h6 { color: white; line-height: 1.3; font-weight: 700; margin: 1.7em 0 .9em; }
        h1 { font-size: 48px; } h2 { font-size: 30px; } h3 { font-size: 24px; }
        body > :first-child { margin-top: 0; }
        a { color: #facc15; }
        blockquote { margin-inline: 0; padding-left: 1em; border-left: 3px solid #a16207; color: #cbd5e1; }
        img,video { max-width: 100%; height: auto; }
        pre { overflow: auto; padding: 1em; border: 1px solid #27272a; border-radius: 10px; background: #101013; }
        code { color: #fde047; font-size: .88em; }
        ::selection { background: #facc15; color: #09090b; }
      `,
      setup: (editor) => {
        editor.on("init", () => {
          document.fonts.forEach(face => {
            if (face.family.includes("Inter")) editor.getDoc().fonts.add(face);
          });
        });
        editor.addShortcut("meta+s", "Save local draft", () => saveLocal.current());
        editor.ui.registry.addButton("uploadfile", {
          icon: "upload",
          tooltip: "Upload PDF, DOC, AI, PSD, or any file",
          onAction: () => openFilePicker(editor, cloudName),
        });
      },
    }),
    [cloudName]
  );

  return (
    <div className="tiny-writer mx-auto w-full max-w-5xl">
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
