"use client";

import { MiniStats } from "@/components/analytics/MiniStats";
import type { ContentTraffic } from "@/lib/analytics/summary";

import { SeoAssistant } from "./SeoAssistant";
import type { Seo, Suggestion } from "@/lib/seo";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { marked } from "marked";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  LoaderCircle,
  Save,
  CheckCircle2,
  PanelRightOpen,
  PanelRightClose,
  X,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { readDraft, useLocalDraft } from "./useLocalDraft";
import { CldUploadWrapper } from "@/components/CldUploadWrapper";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import {
  createBlog,
  updateBlog,
  deleteBlog,
  toggleBlogPublished,
} from "@/app/actions";
import type { Blog } from "@/lib/types";
import { cn, slugify, countWords } from "@/lib/utils";
import { parseArticlePaste } from "@/lib/articlePaste";
import { blogSchema, parseWithErrors } from "@/lib/validation";

const ArticleWriter = dynamic(() => import("./ArticleWriter"), { ssr: false });
const ArticleBody = dynamic(() => import("@/components/ArticleBody"));

type BlogFormValue = {
  seo?: Seo;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  tags: string;
  coverImage: string;
  published: boolean;
};

const emptyForm: BlogFormValue = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  tags: "",
  coverImage: "",
  published: false,
};

function toForm(blog: Blog | null): BlogFormValue {
  if (!blog) return emptyForm;
  return {
    seo: blog.seo,
    title: blog.title,
    slug: blog.slug,
    excerpt: blog.excerpt,
    content: markdownToHtml(blog.content),
    tags: blog.tags.join(", "),
    coverImage: blog.coverImage ?? "",
    published: blog.published,
  };
}

function looksLikeHtml(value: string): boolean {
  return /^\s*<(?:p|h[1-6]|ul|ol|li|blockquote|pre|div|figure|figcaption|table|section|article|hr)\b/i.test(
    value
  );
}

function markdownToHtml(value: string): string {
  if (!value.trim() || looksLikeHtml(value)) return value;
  return marked.parse(value, { async: false }) as string;
}

function ResizableWriter({ children }: { children: React.ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
  const height = () => container.current?.offsetHeight ?? 0;
  useEffect(() => {
    const writer = container.current;
    const pane = writer?.parentElement;
    const title = writer?.previousElementSibling;
    if (!writer || !pane || !title) return;
    const fit = () => {
      if (!pane.clientHeight) return;
      const available = pane.clientHeight - title.getBoundingClientRect().height;
      // Leave room below the grip for a drag without making short screens cramped.
      const clearance = Math.min(88, Math.max(12, (available - 300) * 0.15));
      writer.style.setProperty("--writer-fit", Math.floor(available - clearance) + "px");
    };
    const observer = new ResizeObserver(fit);
    observer.observe(pane);
    observer.observe(title);
    fit();
    return () => observer.disconnect();
  }, []);
  const resize = (next: number) => {
    const writer = container.current;
    if (!writer) return;
    const fit = parseFloat(writer.style.getPropertyValue("--writer-fit")) || height();
    writer.style.setProperty("--writer-offset", Math.max(240, next) - fit + "px");
  };
  return (
    <div ref={container} className="writer-frame relative mx-auto flow-root max-w-5xl">
      {children}
      <button
        type="button"
        title="Drag to resize, click to expand, or press Home to reset"
        aria-label="Resize writing area"
        className="absolute bottom-[14px] right-[10px] z-[2] grid size-8 cursor-ns-resize touch-none select-none place-items-end rounded-lg p-1 text-zinc-400 hover:text-yellow-300 focus-visible:text-yellow-300"
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { y: event.clientY, height: height(), moved: false };
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const delta = event.clientY - start.y;
          if (!start.moved && Math.abs(delta) < 3) return;
          start.moved = true;
          resize(start.height + delta);
        }}
        onPointerCancel={() => { drag.current = null; }}
        onClick={event => {
          if (!drag.current?.moved || event.detail === 0) resize(height() + 160);
          drag.current = null;
          event.currentTarget.scrollIntoView({ block: "nearest" });
        }}
        onKeyDown={event => {
          if (event.key === "Home") container.current?.style.removeProperty("--writer-offset");
          else if (event.key === "ArrowDown") resize(height() + 64);
          else if (event.key === "ArrowUp") resize(height() - 64);
          else return;
          event.preventDefault();
          event.currentTarget.scrollIntoView({ block: "nearest" });
        }}
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
          <path d="M2 16 16 2M8 16 16 8M14 16 16 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

export function BlogsManager({
  authorId,
  blogs,
  cloudName,
  traffic,
  links,
  cloudApiKey,
}: {
  authorId: string;
  blogs: Blog[];
  cloudName?: string;
  traffic: Record<string,ContentTraffic> | null;
  links: Suggestion[];
  cloudApiKey?: string;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Blog | null>(null);
  const [form, setForm] = useState<BlogFormValue>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pasteMessage, setPasteMessage] = useState("");

  const [pasteError, setPasteError] = useState("");
  const [importChange, setImportChange] = useState<{
    previous: BlogFormValue; undone: boolean; summary: string;
  } | null>(null);
  const [importVersion, setImportVersion] = useState(0);

  const showArticle = (article: BlogFormValue) => {
    setForm(article);
    setError(null);
    setPasteError("");
    setPreview(false);
    setImportVersion(version => version + 1);
    if (window.innerWidth < 1024) setSettings(false);
  };

  const fillFromPaste = (text: string) => {
    try {
      const { skippedNotes, ...article } = parseArticlePaste(text, form);
      const count = countWords(article.content);
      setImportChange({
        previous: form,
        undone: false,
        summary: count.toLocaleString() + (count === 1 ? " word" : " words"),
      });
      showArticle({ ...form, ...article });
      setPasteMessage(skippedNotes ? "Introductory or editorial notes were skipped." : "");
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : "Could not read this article.");
    }
  };

  const toggleImport = () => {
    if (!importChange) return;
    const previous = importChange.previous;
    if (previous === original) {
      try { localStorage.removeItem(draftKey); }
      catch { setError("Unable to clear the local copy. Check browser storage before undoing."); return; }
    }
    setImportChange({ ...importChange, previous: form, undone: !importChange.undone });
    setPasteMessage("");
    showArticle(previous);
  };

  const [writer, setWriter] = useState("tiptap");
  const [settings, setSettings] = useState(false);
  const [wide, setWide] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const hideSettings = useRef<HTMLButtonElement>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [closing, setClosing] = useState(false);
  const [original, setOriginal] = useState(emptyForm);
  const prefix = "portfolio:article:" + authorId + ":";
  const editorPreference = "portfolio:writer:" + authorId;
  const keyFor = (blog: Blog | null) => prefix + (blog?.id ?? "new");
  const [localIds, setLocalIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (modalOpen) return;
    function refreshDrafts() {
      try {
        setLocalIds(Object.keys(localStorage).filter(key => key.startsWith(prefix))
          .map(key => key.slice(prefix.length)));
      } catch {
        setNotice("Browser storage is unavailable. Local recovery is disabled.");
      }
    }
    refreshDrafts();
    setReady(true);
    window.addEventListener("storage", refreshDrafts);
    return () => window.removeEventListener("storage", refreshDrafts);
  }, [modalOpen, prefix]);
  const draftKey = keyFor(editing);
  const dirty = modalOpen && form !== original;
  const draft = useLocalDraft(draftKey, form, dirty);
  const words = countWords(form.content);
  const slug = form.slug.trim() || slugify(form.title);
  const duplicate = blogs.some((blog) => blog.id !== editing?.id && blog.slug === slug);

  useEffect(() => {
    if (!modalOpen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const updateWidth = () => {
      setWide(desktop.matches);
      setSettings(desktop.matches);
    };
    desktop.addEventListener("change", updateWidth);
    return () => {
      desktop.removeEventListener("change", updateWidth);
      document.body.style.overflow = overflow;
    };
  }, [modalOpen]);

  const drawerOpen = modalOpen && settings && !wide && !preview && !closing;
  useEffect(() => {
    if (!drawerOpen) return;
    const trigger = settingsButton.current;
    hideSettings.current?.focus({ preventScroll: true });
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setSettings(false);
    };
    window.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("keydown", onEscape);
      trigger?.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  const openEditor = (blog: Blog | null) => {
    setImportChange(null);
    setPasteError("");
    setNotice(null);
    const initial = toForm(blog);
    let preferred = "tiptap";
    let recovered: BlogFormValue | null = null;
    setPasteMessage("");
    try {
      recovered = readDraft(keyFor(blog), initial, ["seo"]);
      if (localStorage.getItem(editorPreference) === "tinymce") preferred = "tinymce";
    } catch (err) {
      if (err instanceof DOMException && err.name === "SecurityError") {
        setPasteMessage("Local recovery is unavailable. Save your work before leaving.");
      } else {
        setError("Could not read this draft. Check browser storage before opening it.");
        return;
      }
    }
    setWriter(blog ? "tinymce" : preferred);
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    setWide(desktop);
    setSettings(desktop);
    setOriginal(initial);
    setForm(recovered ? { ...recovered, published: initial.published } : initial);
    setEditing(blog);
    if (recovered) setPasteMessage("Recovered local changes. Check the publication setting before saving.");
    setError(null);
    setPreview(false);
    setMobile(false);
    setClosing(false);
    setModalOpen(true);
  };

  const closeEditor = (keepLocal = false) => {
    if (keepLocal && !draft.save()) return;
    if (!keepLocal && dirty) {
      try { localStorage.removeItem(draftKey); }
      catch { setNotice("Unable to clear this browser’s local draft."); }
    }
    setModalOpen(false);
    setError(null);
    setClosing(false);
  };

  const handleSave = async () => {
    if (saving) return;
    if (/<img\b[^>]*\bsrc=["'](?:blob:|data:)/i.test(form.content)) {
      setError("Wait for image uploads to finish or replace embedded images with uploaded files.");
      return;
    }
    setError(null);
    const payload = {
      seo: form.seo,
      title: form.title,
      slug: form.slug,
      excerpt: form.excerpt,
      content: form.content,
      tags: form.tags
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      coverImage: form.coverImage,
      published: form.published,
    };

    const validation = parseWithErrors(blogSchema, payload);
    if (!validation.success) {
      setError(Object.entries(validation.errors)
        .map(([field, message]) => field + ": " + message)
        .join(" · "));
      return;
    }
    setSaving(true);
    try {
      const result = editing
        ? await updateBlog(editing.id, payload)
        : await createBlog(payload);
      if (!result.success) {
        const details = Object.entries(result.fieldErrors ?? {})
          .map(([field, message]) => field + ": " + message)
          .join(" · ");
        setError(details || result.error);
        return;
      }
      closeEditor();
      setNotice(form.published ? "Post published." : "Draft saved. Only admins can see it.");
      router.refresh();
    } catch {
      setError("Could not confirm the save. Check your connection and sign-in, then check the post list in another tab before retrying.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (blog: Blog) => {
    setBusyId(blog.id);
    setNotice(null);
    setError(null);
    try {
      const result = await toggleBlogPublished(blog.id, !blog.published);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice(blog.published ? "Post moved to drafts." : "Post published.");
      router.refresh();
    } catch {
      setError("Could not confirm the publishing change. Refresh to check the post status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (blog: Blog) => {
    if (!window.confirm(`Delete "${blog.title}"? This cannot be undone.`)) return;
    setBusyId(blog.id);
    await deleteBlog(blog.id);
    setBusyId(null);
    router.refresh();
  };

  const updateField = <K extends keyof BlogFormValue>(key: K, value: BlogFormValue[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-6" inert={modalOpen}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">
          {blogs.length} posts ({blogs.filter((b) => b.published).length} published)
        </p>
        <button type="button" disabled={!ready} onClick={() => openEditor(null)} className="btn-primary">
          <Plus className="h-4 w-4" />
          {localIds.includes("new") ? "Resume local draft" : "New Post"}
        </button>
      </div>

      {notice && <p role="status" className="text-emerald-300">{notice}</p>}
      {!modalOpen && error && <p role="alert" className="text-rose-300">{error}</p>}
      {blogs.length === 0 ? (
        <GlassCard className="p-10 text-center text-slate-400">
          No blog posts yet. Write your first one.
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {blogs.map((blog) => (
            <GlassCard key={blog.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-white">{blog.title}</h3>
                  {localIds.includes(blog.id) && (
                    <button className="text-sm text-teal-300 underline" onClick={() => openEditor(blog)}>
                      Resume local changes
                    </button>
                  )}
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                      blog.published
                        ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                        : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                    )}
                  >
                    {blog.published ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-slate-500">/{blog.slug}</p>
                <p className="mt-1 line-clamp-1 text-sm text-slate-400">{blog.excerpt}</p>
                {traffic && <MiniStats traffic={traffic["/blog/" + blog.slug]} />}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {blog.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-yellow-400/20 bg-yellow-400/10 px-1.5 py-0.5 font-mono text-[10px] text-yellow-400"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePublished(blog)}
                  disabled={busyId === blog.id}
                  title={blog.published ? "Unpublish" : "Publish"}
                  className={cn(
                    "grid h-9 w-9 place-items-center rounded-xl border transition-all duration-200",
                    blog.published
                      ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                      : "border-white/10 bg-white/5 text-slate-400 hover:border-emerald-400/40 hover:text-emerald-300"
                  )}
                >
                  {blog.published ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(blog)}
                  disabled={!ready}
                  className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-all duration-200 hover:border-sky-400/50 hover:text-sky-300"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(blog)}
                  disabled={busyId === blog.id}
                  className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-all duration-200 hover:border-rose-400/50 hover:text-rose-300"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {modalOpen && createPortal(
        <section role="dialog" aria-modal="true" aria-label="Article editor"
          className="post-workspace fixed inset-x-0 top-0 z-[80] flex h-dvh flex-col bg-zinc-950 text-zinc-100">
          <header inert={closing || drawerOpen} className="shrink-0 border-b border-white/10 bg-zinc-900 px-3 py-2 sm:py-3">
            <div className={cn("relative mx-auto flex max-w-[1550px] flex-wrap items-center gap-2 sm:gap-3", !preview && "min-h-10 pr-12")}>
              <button type="button" disabled={saving || uploading} onClick={() => dirty ? setClosing(true) : closeEditor()}
                className="text-sm text-zinc-300 hover:text-white">← Posts</button>
              <div className="mr-auto">
                <h2 className="font-semibold">{editing ? "Edit post" : "New post"}</h2>
                <p className="text-xs text-zinc-400">{words} words · {Math.max(1, Math.round(words / 200))} min read</p>
              </div>
              <span role="status" className="text-xs text-teal-300">{draft.status}</span>
              {!preview && (
                <select aria-label="Writing editor" value={writer} disabled={uploading || saving}
                  className="rounded-lg border border-white/15 bg-zinc-900 px-1 py-2 text-xs sm:px-2 sm:text-sm"
                  onChange={event => {
                    const next = event.target.value;
                    if (next === "tiptap" && form.content &&
                      !window.confirm("Tiptap can simplify older HTML, including embeds. Check the preview before saving. Continue?")) return;
                    setWriter(next);
                    if (!editing) {
                      try { localStorage.setItem(editorPreference, next); }
                      catch { setError("Editor changed for this session only. Browser storage is unavailable."); }
                    }
                  }}>
                  <option value="tiptap">Tiptap</option>
                  <option value="tinymce">TinyMCE</option>
                </select>
              )}
              <button type="button" className="btn-ghost max-sm:!px-2 max-sm:!py-2 max-sm:!text-xs" onClick={() => setPreview(!preview)}>
                {preview ? "Write" : "Preview"}
              </button>
              <button type="button" onClick={handleSave} disabled={saving || uploading || duplicate} className="btn-primary max-sm:!px-2 max-sm:!py-2 max-sm:!text-xs">
                {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? "Saving…" : form.published ? editing?.published ? "Update live post" : "Publish Post" : editing?.published ? "Move to draft" : "Save Draft"}
              </button>
              {!preview && (
                <button
                  type="button"
                  ref={settingsButton}
                  hidden={drawerOpen}
                  title={settings ? "Hide post settings" : "Show post settings"}
                  aria-label={settings ? "Hide post settings" : "Show post settings"}
                  aria-expanded={settings}
                  aria-controls={settings ? "post-settings" : undefined}
                  onClick={() => setSettings(open => !open)}
                  className="absolute right-0 top-0 grid size-10 place-items-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-yellow-400 aria-expanded:bg-yellow-400/10 aria-expanded:text-yellow-300 [&[hidden]]:hidden"
                >
                  {settings ? <PanelRightClose size={21} /> : <PanelRightOpen size={21} />}
                </button>
              )}
            </div>
            {importChange && (
              <div className="mx-auto mt-2 flex max-w-6xl items-center gap-2 rounded-lg border border-teal-400/20 bg-teal-400/10 px-3 py-2 text-sm text-teal-200">
                <CheckCircle2 size={17} className="shrink-0" />
                <span role="status" className="mr-auto">
                  {importChange.undone ? "Import undone" : "Article imported · " + importChange.summary}
                </span>
                <button disabled={saving || uploading} className="shrink-0 font-semibold underline underline-offset-4" onClick={toggleImport}>
                  {importChange.undone ? "Redo import" : "Undo import"}
                </button>
                <button aria-label="Dismiss import message" className="p-1" onClick={() => setImportChange(null)}><X size={16} /></button>
              </div>
            )}
            {(error || duplicate) && <p role="alert" className="mx-auto mt-2 max-w-6xl text-sm text-rose-300">
              {duplicate ? "Another post uses that slug. Choose a different slug." : error}
            </p>}
          </header>
          <div hidden={!preview} inert={closing} className="flex-1 overflow-y-auto">
            {preview && (
              <div className="mx-auto max-w-4xl px-4 py-8">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                  <button className="btn-ghost" onClick={() => setMobile(!mobile)}>{mobile ? "Desktop width" : "Mobile width"}</button>
                  <p className="text-sm text-zinc-400">{[!form.title && "Add a title", !words && "Check content", !form.excerpt && "Add an excerpt", !form.coverImage && "No cover", !form.tags && "No tags"].filter(Boolean).join(" · ") || "All article fields filled"}</p>
                </div>
                <details className="mb-8 rounded-xl border border-white/10 p-4 text-sm text-zinc-300">
                  <summary className="cursor-pointer font-medium">Search preview and article checks</summary>
                  <p className="mt-4 break-all text-xs text-zinc-400">/blog/{slug}</p>
                  <p className="my-1 text-xl text-sky-300">{form.title || "Untitled"} | Safaat Munazat</p>
                  <p className="line-clamp-2">{form.excerpt || "Add an excerpt to suggest a search description."}</p>
                  <p className="mt-4 text-xs text-zinc-400">
                    {form.title.length} title characters · {form.excerpt.length} excerpt characters ·{" "}
                    {form.content.match(/<h[2-3]\b/gi)?.length ?? 0} section headings
                  </p>
                  {/<img\b(?![^>]*\balt=["'][^"']+["'])/i.test(form.content) && (
                    <p className="mt-2 text-amber-300">Check images without alt text. Decorative images can keep an empty description.</p>
                  )}
                </details>
                <article className={cn("mx-auto break-words", mobile && "max-w-[390px]")}>
                  <h1 className="text-3xl font-bold">{form.title || "Untitled"}</h1>
                  <p className="my-4 text-lg text-zinc-400">{form.excerpt}</p>
                  <p className="mb-4 text-sm text-yellow-400">{form.tags}</p>
                  {/^https?:\/\//i.test(form.coverImage) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="mb-8 w-full rounded-xl" src={form.coverImage} alt="" />
                  )}
                  <div className="prose-blog"><ArticleBody content={form.content} /></div>
                </article>
              </div>
            )}
          </div>
          <div hidden={preview} inert={closing || saving} className="min-h-0 flex-1">
            <div className="mx-auto flex h-full max-w-[1550px] flex-col lg:flex-row">
              <div key={importVersion} inert={drawerOpen} className="writing-pane min-w-0 flex-1 overflow-y-auto bg-zinc-950">
                <div className="mx-auto w-full max-w-5xl shrink-0 px-5 pb-4 pt-6 sm:px-10">
            <div>
              <label htmlFor="blog-title" className="label-field">
                Title
              </label>
              <textarea
                id="blog-title"
                rows={1}
                className="block w-full resize-none bg-transparent text-2xl font-bold tracking-tight text-white outline-none placeholder:text-zinc-600 sm:text-3xl [field-sizing:content]"
                value={form.title}
                onChange={(e) => updateField("title", e.target.value.replace(/[\r\n]+/g, " "))}
                placeholder="Untitled article"
                required
              />
            </div>


                </div>
                <ResizableWriter key={writer}>
                {writer === "tiptap" ? (
                  <ArticleWriter value={form.content} cloudName={cloudName} metadata={{ ...form, slug }}
                    onUploading={setUploading} onChange={(html) => updateField("content", html)} />
                ) : (
                  <RichTextEditor
                    onSaveLocal={draft.save}
                    id="blog-content"
                    value={form.content}
                    cloudName={cloudName}
                    onChange={(html) => updateField("content", html)}
                  />
                )}
                </ResizableWriter>
              </div>
              {drawerOpen && <button tabIndex={-1} aria-label="Close settings" className="absolute inset-0 z-20 bg-black/55" onClick={() => setSettings(false)} />}
              {settings && (
                <aside id="post-settings" aria-label="Post settings" className="absolute inset-y-0 right-0 z-30 w-[min(94%,400px)] space-y-5 overflow-y-auto overscroll-contain border-l border-white/10 bg-zinc-900 p-5 shadow-2xl lg:static lg:w-[clamp(300px,25vw,340px)] lg:shrink-0">
                  <div className="sticky -top-5 z-10 flex items-center justify-between bg-zinc-900 py-3">
                    <h3 className="text-lg font-semibold">Post settings</h3>
                    <button type="button" ref={hideSettings} title="Hide post settings" aria-label="Hide post settings"
                      className="grid size-10 place-items-center rounded-lg bg-yellow-400/10 text-yellow-300 hover:bg-yellow-400/20 lg:hidden"
                      onClick={() => setSettings(false)}>
                      <PanelRightClose size={21} />
                    </button>
                  </div>
            <div className="rounded-xl border border-yellow-400/20 bg-yellow-400/5 p-4">
              <label htmlFor="article-paste" className="label-field">Paste full article</label>
              <textarea
                id="article-paste"
                rows={2}
                className="input-field resize-y"
                disabled={saving || uploading}
                placeholder={importChange && !importChange.undone ? "Paste another article to replace this one" : "Paste Markdown or article text here"}
                value=""
                onChange={(event) => fillFromPaste(event.target.value)}
              />
              {pasteError ? <p role="alert" className="mt-2 text-sm text-rose-300">{pasteError}</p> :
              <p role="status" className="mt-2 text-sm text-slate-300">
                {pasteMessage || "Missing details are suggested from the text and first image. Existing details are kept unless supplied."}
              </p>}
            </div>


            <div className="grid gap-4">
              <div>
                <label htmlFor="blog-slug" className="label-field">
                  Slug <span className="normal-case text-slate-500">(auto from title if empty)</span>
                </label>
                <input
                  id="blog-slug"
                  className="input-field"
                  value={form.slug}
                  onChange={(e) => updateField("slug", e.target.value)}
                  placeholder="my-first-post"
                />
              </div>
              <div>
                <label htmlFor="blog-tags" className="label-field">
                  Tags <span className="normal-case text-slate-500">(comma separated)</span>
                </label>
                <input
                  id="blog-tags"
                  className="input-field"
                  value={form.tags}
                  onChange={(e) => updateField("tags", e.target.value)}
                  placeholder="Next.js, Design, CSS"
                />
              </div>
            </div>

            <div>
              <label htmlFor="blog-excerpt" className="label-field">
                Excerpt
              </label>
              <textarea
                id="blog-excerpt"
                className="input-field resize-y"
                rows={2}
                value={form.excerpt}
                onChange={(e) => updateField("excerpt", e.target.value)}
                placeholder="Short summary shown on cards"
              />
            </div>


            <CldUploadWrapper
              label="Cover Image"
              value={form.coverImage}
              cloudName={cloudName}
              apiKey={cloudApiKey}
              onUploaded={(url) => updateField("coverImage", url)}
            />

            <SeoAssistant section="blog" seo={form.seo} title={form.title} slug={slug}
              description={form.excerpt} content={form.content}
              image={form.coverImage} links={links} onChange={seo => updateField("seo", seo)} />

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => updateField("published", e.target.checked)}
                className="h-4 w-4 rounded border-white/20 accent-yellow-400"
              />
              <span className="text-sm text-slate-300">
                Publish immediately (drafts are hidden from the public site)
              </span>
            </label>


                </aside>
              )}
            </div>
          </div>
          {closing && (
            <div className="absolute inset-0 z-20 grid place-items-center bg-black/80 p-4">
              <div role="alertdialog" aria-label="Unsaved changes" className="max-w-lg rounded-2xl border border-white/10 bg-zinc-900 p-6">
                <h3 className="text-xl font-semibold">Keep your changes?</h3>
                <p className="my-4 text-sm text-zinc-300">Local drafts stay in this browser. Closing won’t change the published article.</p>
                <p className="mb-4 text-sm text-teal-300">{draft.status}</p>
                <div className="flex flex-wrap items-center gap-4">
                  <button autoFocus className="btn-primary" onClick={() => closeEditor(true)}>Keep local draft</button>
                  <button className="btn-ghost" onClick={() => setClosing(false)}>Continue editing</button>
                  <button className="text-sm text-rose-300" onClick={() => closeEditor()}>Discard changes</button>
                </div>
              </div>
            </div>
          )}
        </section>, document.body
      )}
    </div>
  );
}
