"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { IAllProps } from "@tinymce/tinymce-react";
import type { Editor as TinyMCEEditor } from "tinymce";

const Editor = dynamic(
  () => import("@tinymce/tinymce-react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-[500px] place-items-center rounded-xl border border-white/10 bg-white/5 text-sm text-slate-400">
        Loading editor...
      </div>
    ),
  }
);

const TINYMCE_SCRIPT_SRC = "/tinymce/tinymce.min.js";

const FILE_ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.ai,.psd,.zip,.txt,.csv,.svg,image/*,application/pdf";

type EditorInit = NonNullable<IAllProps["init"]>;

async function uploadToCloudinary(file: File, cloudName: string): Promise<string> {
  const timestamp = Math.round(Date.now() / 1000);
  const folder = "portfolio/files";

  const signResponse = await fetch("/api/cloudinary-signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ paramsToSign: { folder, timestamp } }),
  });
  if (!signResponse.ok) throw new Error("Could not sign the upload request.");

  const { signature, api_key } = (await signResponse.json()) as {
    signature: string;
    api_key: string;
  };

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", api_key);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  form.append("folder", folder);

  const uploadResponse = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
    { method: "POST", body: form }
  );
  if (!uploadResponse.ok) {
    const detail = await uploadResponse.text().catch(() => "");
    throw new Error(detail || "Upload failed. Check the file size and try again.");
  }

  const data = (await uploadResponse.json()) as { secure_url?: string };
  if (!data.secure_url) throw new Error("Upload did not return a file URL.");
  return data.secure_url;
}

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
  cloudName,
}: {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  cloudName?: string;
}) {
  const init = useMemo<EditorInit>(
    () => ({
      height: 500,
      menubar: "file edit view insert format tools table help",
      branding: false,
      promotion: false,
      skin: "oxide-dark",
      content_css: "dark",
      resize: true,
      convert_urls: false,
      browser_spellcheck: true,
      contextmenu: "link image table",
      plugins:
        "advlist anchor autolink charmap code codesample directionality emoticons fullscreen help image importcss insertdatetime link lists media nonbreaking pagebreak preview quickbars searchreplace table visualblocks visualchars wordcount",
      toolbar: [
        "undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | forecolor backcolor | removeformat",
        "alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link unlink anchor image media table uploadfile | codesample charmap emoticons",
        "searchreplace visualblocks visualchars | insertdatetime pagebreak nonbreaking | code preview fullscreen | help",
      ],
      toolbar_mode: "wrap",
      block_formats:
        "Paragraph=p; Heading 1=h1; Heading 2=h2; Heading 3=h3; Heading 4=h4",
      image_advtab: true,
      image_caption: true,
      media_live_embeds: true,
      content_style:
        "body { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 15px; line-height: 1.7; }",
      setup: (editor) => {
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
