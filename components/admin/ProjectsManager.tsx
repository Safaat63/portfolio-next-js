"use client";

import { MiniStats } from "@/components/analytics/MiniStats";
import type { ContentTraffic } from "@/lib/analytics/summary";

import { SeoAssistant } from "./SeoAssistant";
import type { Seo, Suggestion } from "@/lib/seo";
import { previewImages } from "@/lib/projectCovers";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Plus,
  Pencil,
  Trash2,
  Star,
  StarOff,
  LoaderCircle,
  Save,
  Wand2,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Modal } from "@/components/ui/Modal";
import { CldUploadWrapper } from "@/components/CldUploadWrapper";
import {
  createProject,
  updateProject,
  deleteProject,
  toggleProjectFeatured,
  fetchProjectDetails,
  type ActionResult,
} from "@/app/actions";
import type { Project } from "@/lib/types";
import { categoryGroups, contributionLabel, projectClassification, scopeLabels } from "@/lib/contributions";
import { cn, slugify } from "@/lib/utils";
import { projectSchema, parseWithErrors } from "@/lib/validation";
import { readDraft, useLocalDraft } from "./useLocalDraft";

type ProjectFormValue = {
  seo?: Seo;
  title: string;
  slug: string;
  description: string;
  content: string;
  techStack: string;
  liveUrl: string;
  githubUrl: string;
  imageUrl: string;
  featured: boolean;
  workCategory: Project["workCategory"];
  workScope: Project["workScope"];
  contribution: string;
};

const emptyForm: ProjectFormValue = {
  title: "",
  slug: "",
  description: "",
  content: "",
  techStack: "",
  liveUrl: "",
  githubUrl: "",
  imageUrl: "",
  featured: false,
  workCategory: "",
  workScope: "",
  contribution: "",
};

function toForm(project: Project | null): ProjectFormValue {
  if (!project) return emptyForm;
  return {
    seo: project.seo,
    title: project.title,
    slug: project.slug,
    description: project.description,
    content: project.content,
    techStack: project.techStack.join(", "),
    liveUrl: project.liveUrl ?? "",
    githubUrl: project.githubUrl ?? "",
    imageUrl: project.imageUrl ?? "",
    featured: project.featured,
    workCategory: project.workCategory,
    workScope: project.workScope,
    contribution: project.contribution,
  };
}

export function ProjectsManager({
  authorId,
  projects,
  cloudName,
  traffic,
  links,
  cloudApiKey,
}: {
  authorId: string;
  projects: Project[];
  cloudName?: string;
  traffic: Record<string,ContentTraffic> | null;
  links: Suggestion[];
  cloudApiKey?: string;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState<ProjectFormValue>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [autoFill, setAutoFill] = useState(true);
  const [importedUrl, setImportedUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const [original, setOriginal] = useState(emptyForm);
  const [closing, setClosing] = useState(false);
  const [notice, setNotice] = useState("");
  const [draftKeys, setDraftKeys] = useState<string[]>([]);
  const prefix = "portfolio:project:" + authorId + ":";
  const keyFor = (project: Project | null) => prefix + (project?.id ?? "new");
  const dirty = modalOpen && form !== original;
  const draft = useLocalDraft(keyFor(editing), form, dirty);
  const busy = saving || importing;
  const slug = form.slug.trim() || slugify(form.title);
  const duplicate = slug && projects.some(project => project.id !== editing?.id && project.slug === slug);

  useEffect(() => {
    if (!modalOpen) {
      try {
        setDraftKeys(Object.keys(localStorage).filter(key => key.startsWith(prefix)));
      } catch {
        setNotice("Browser storage is unavailable. Local drafts are disabled.");
      }
      return;
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [modalOpen, prefix]);

  const openProject = (project: Project | null) => {
    const initial = toForm(project);
    let restored = null;
    setError(null);
    try {
      restored = readDraft(keyFor(project), initial, ["seo", "workCategory", "workScope", "contribution"]);
      if (restored) Object.assign(restored, projectClassification(restored.workCategory, restored.workScope));
    } catch {
      setError("Could not read local drafts. Check browser storage before leaving.");
    }
    setAutoFill(!project && !restored);
    setImportedUrl("");
    setOriginal(initial);
    setEditing(project);
    setForm(restored ?? initial);
    setNotice(restored ? "Local changes restored. Review before saving." : "");
    setImportNotice(null);
    setClosing(false);
    setModalOpen(true);
  };

  const finish = (message: string, keep = false) => {
    if (keep && !draft.save()) return;
    if (!keep && dirty) {
      try { localStorage.removeItem(keyFor(editing)); }
      catch { message += " Could not clear the local copy."; }
    }
    setModalOpen(false);
    setError(null);
    setNotice(message);
  };

  const requestClose = () => {
    if (busy) return;
    if (dirty) setClosing(true);
    else finish("");
  };

  const fillFromUrl = async (input: string) => {
    if (busy) return;
    const raw = input.trim();
    const normalized = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : "https://" + raw;
    if (!raw || !URL.canParse(normalized) || !/^https?:\/\//i.test(normalized)) {
      setImportNotice("Enter a public website URL.");
      return;
    }
    const url = new URL(normalized).href;
    setImporting(true);
    setError(null);
    setImportNotice(null);
    setForm(prev => ({ ...prev, liveUrl: url }));
    try {
      const result = await fetchProjectDetails(url);
      setImportedUrl(url);
      if (!result.success) return setImportNotice(result.error);
      const details = result.details;
      const title = form.title.trim() || details.title;
      const suggestions = {
        title: details.title,
        slug: slugify(title),
        description: details.description,
        content: details.content,
        techStack: details.techStack,
        githubUrl: details.githubUrl,
        imageUrl: details.imageUrl,
      };
      const additions = Object.entries(suggestions).filter(([key, value]) =>
        value && !form[key as keyof typeof suggestions].trim()
      );
      setForm(prev => ({ ...prev, ...Object.fromEntries(additions) }));
      setImportNotice(additions.length
        ? "Filled " + additions.length + " fields. Review the website details and select your contribution."
        : "No additional details found. Existing fields were kept.");
    } catch {
      setImportNotice("Could not read this site. You can still enter everything manually.");
    } finally {
      setImporting(false);
    }
  };

  const handleSave = async () => {
    if (busy || duplicate) return;
    setError(null);
    const parsed = parseWithErrors(projectSchema, {
      ...form,
      slug,
      liveUrl: form.liveUrl.trim(),
      githubUrl: form.githubUrl.trim(),
      techStack: form.techStack.split(",").map(item => item.trim()).filter(Boolean),
    });
    if (!parsed.success) {
      setError(Object.entries(parsed.errors).map(([key, message]) => key + ": " + message).join(" · "));
      return;
    }
    if (!slug || /[/?#%\\\s]/.test(slug) || slug === "." || slug === "..") {
      setError("Enter a URL slug such as my-first-project.");
      return;
    }

    setSaving(true);
    try {
      const payload = parsed.data;
      let missingImage = false;
      if (autoFill && !payload.imageUrl && payload.liveUrl && payload.liveUrl !== importedUrl) {
        const fetched = await fetchProjectDetails(payload.liveUrl).catch(() => null);
        if (fetched?.success && fetched.details.imageUrl) {
          payload.imageUrl = fetched.details.imageUrl;
          updateField("imageUrl", fetched.details.imageUrl);
        } else missingImage = true;
      }
      const result = editing
        ? await updateProject(editing.id, payload)
        : await createProject(payload);
      if (!result.success) {
        setError(Object.values(result.fieldErrors ?? {}).join(" · ") || result.error);
        return;
      }
      finish(missingImage ? "Project saved without a preview image." : "Project saved.");
      router.refresh();
    } catch {
      setError("Could not confirm the save. Check your connection and sign-in before retrying.");
    } finally {
      setSaving(false);
    }
  };

  const runProjectAction = async (project: Project, action: () => Promise<ActionResult>) => {
    setBusyId(project.id);
    setError(null);
    setNotice("");
    try {
      const result = await action();
      if (!result.success) return setError(result.error);
      router.refresh();
    } catch {
      setError("Could not confirm the change. Refresh to check the project.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (project: Project) => {
    if (!window.confirm('Delete "' + project.title + '"? This cannot be undone.')) return;
    void runProjectAction(project, () => deleteProject(project.id));
  };

  const updateField = <K extends keyof ProjectFormValue>(key: K, value: ProjectFormValue[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{projects.length} projects in the database</p>
        <button type="button" onClick={() => openProject(null)} className="btn-primary">
          <Plus className="h-4 w-4" />
          {draftKeys.includes(keyFor(null)) ? "Resume draft" : "New Project"}
        </button>
      </div>

      {!modalOpen && notice && <p role="status" className="text-sm text-teal-300">{notice}</p>}
      {!modalOpen && error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      {projects.length === 0 ? (
        <GlassCard className="p-10 text-center text-slate-400">
          No projects yet. Create your first one.
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {projects.map((project) => (
            <GlassCard
              key={project.id}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                {project.imageUrl ? (
                  <Image
                    src={project.imageUrl}
                    alt={project.title}
                    fill
                    sizes="112px"
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-[11px] text-slate-500">
                    No image
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="break-all font-semibold text-white">{project.title}</h3>
                  {(project.workCategory || project.workScope) && <span className="break-words text-xs text-teal-300">{contributionLabel(project)}</span>}
                  {draftKeys.includes(keyFor(project)) && (
                    <button onClick={() => openProject(project)} className="text-sm text-teal-300 underline">Resume changes</button>
                  )}
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[11px] font-mono font-bold",
                      project.featured
                        ? "border-yellow-400/40 bg-yellow-400/10 text-yellow-300"
                        : "border-white/10 bg-white/5 text-zinc-500"
                    )}
                  >
                    {project.featured ? "Featured" : "Standard"}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-zinc-500">/{project.slug}</p>
                <p className="mt-1 line-clamp-1 text-sm text-zinc-400">{project.description}</p>
                {traffic && <MiniStats traffic={traffic["/projects/" + project.slug]} />}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => runProjectAction(project, () => toggleProjectFeatured(project.id, !project.featured))}
                  disabled={busyId === project.id}
                  title={project.featured ? "Unfeature" : "Feature"}
                  className={cn(
                    "grid h-9 w-9 place-items-center rounded-xl border transition-all duration-200",
                    project.featured
                      ? "border-yellow-400/50 bg-yellow-400/15 text-yellow-300"
                      : "border-white/10 bg-white/5 text-zinc-400 hover:border-yellow-400/40 hover:text-yellow-300"
                  )}
                >
                  {project.featured ? (
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  ) : (
                    <StarOff className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openProject(project)}
                  className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-all duration-200 hover:border-sky-400/50 hover:text-sky-300"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(project)}
                  disabled={busyId === project.id}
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

      {modalOpen && (
        <Modal
          title={editing ? "Edit Project" : "New Project"}
          onClose={requestClose}
          closeOnBackdrop={false}
          className="flex max-h-[calc(100dvh-2rem)] flex-col !p-4 sm:!p-6 [&>div:first-child]:mb-3"
        >
          <div className="min-h-0 overflow-y-auto overscroll-contain px-1 pb-4">
            <fieldset disabled={busy || closing} className="min-w-0 space-y-4 max-sm:[&_input]:text-base max-sm:[&_textarea]:text-base">
              <div className="space-y-3 rounded-xl border border-white/10 bg-zinc-900 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="project-live" className="label-field !mb-0">Live URL</label>
                  <label className="flex items-center gap-2 text-xs text-zinc-300">
                    <input type="checkbox" checked={autoFill} className="accent-yellow-400"
                      onChange={e => setAutoFill(e.target.checked)} />
                    Autofill on paste
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input id="project-live" type="url" className="input-field min-w-0 flex-[1_1_200px]"
                    value={form.liveUrl} placeholder="https://example.com"
                    onChange={e => { updateField("liveUrl", e.target.value); setImportNotice(null); }}
                    onPaste={e => {
                      const text = e.clipboardData.getData("text/plain").trim();
                      if (!autoFill || !text || /\s/.test(text) || !text.includes(".")) return;
                      e.preventDefault();
                      void fillFromUrl(text);
                    }} />
                  <button type="button" className="btn-ghost !px-3 !py-2 text-sm"
                    disabled={!form.liveUrl.trim()} onClick={() => fillFromUrl(form.liveUrl)}>
                    {importing ? <LoaderCircle size={16} className="animate-spin" /> : <Wand2 size={16} />}
                    {importing ? "Reading site…" : "Fill empty fields"}
                  </button>
                </div>
                <p role="status" className="text-xs text-zinc-300">{importNotice ||
                  (autoFill ? "Paste a link to suggest project details. Your entries are preserved." : "Manual entry. Use Fill empty fields only if you want suggestions.")}</p>
              </div>

              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field" htmlFor="project-category">IT category</label>
                  <select className="input-field !bg-zinc-900" id="project-category"
                    value={form.workCategory.startsWith("custom:") ? "custom:" : form.workCategory}
                    onChange={e => updateField("workCategory", e.target.value as Project["workCategory"])}>
                    <option value="">Unspecified</option>
                    {Object.entries(categoryGroups).map(([group, options]) => (
                      <optgroup key={group} label={group}>
                        {Object.entries(options).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </optgroup>
                    ))}
                    <option value="custom:">Other IT category…</option>
                  </select>
                  {form.workCategory.startsWith("custom:") && (
                    <div className="mt-3">
                      <label className="label-field" htmlFor="project-custom-scope">Custom IT category</label>
                      <input id="project-custom-scope" className="input-field" maxLength={80} required
                        placeholder="Enter your specialty" value={form.workCategory.slice(7)}
                        onChange={e => updateField("workCategory", `custom:${e.target.value}`)} />
                    </div>
                  )}
                </div>
                <div>
                  <label className="label-field" htmlFor="project-scope">My contribution</label>
                  <select className="input-field !bg-zinc-900" id="project-scope" value={form.workScope}
                    onChange={e => updateField("workScope", e.target.value as Project["workScope"])}>
                    {Object.entries(scopeLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="label-field" htmlFor="project-contribution">What I worked on (optional)</label>
                <textarea id="project-contribution" className="input-field resize-y" rows={2}
                  maxLength={400} value={form.contribution} onChange={e => updateField("contribution", e.target.value)}
                  placeholder="Describe your own work. This appears on the project card." />
              </div>
              <div>
                <label htmlFor="project-title" className="label-field">
                  Title
                </label>
                <input
                  id="project-title"
                  className="input-field"
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  placeholder="My Amazing Project"
                  required
                />
              </div>

              <div>
                <label htmlFor="project-slug" className="label-field">
                  Slug <span className="normal-case text-slate-500">(auto from title if empty)</span>
                </label>
                <input
                  id="project-slug"
                  className="input-field"
                  value={form.slug}
                  onChange={(e) => updateField("slug", e.target.value)}
                  placeholder={slugify(form.title) || "my-amazing-project"}
                />
              </div>

              <div>
                <label htmlFor="project-desc" className="label-field">
                  Description
                </label>
                <textarea
                  id="project-desc"
                  className="input-field resize-y"
                  rows={2}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Short summary shown on cards"
                />
              </div>

              <div>
                <label htmlFor="project-content" className="label-field">
                  Content
                </label>
                <textarea
                  id="project-content"
                  className="input-field resize-y font-mono"
                  rows={5}
                  value={form.content}
                  onChange={(e) => updateField("content", e.target.value)}
                  placeholder="Public project overview. Leave out private links and confidential details."
                />
              </div>

              <div>
                <label htmlFor="project-tech" className="label-field">
                  Tech Stack <span className="normal-case text-slate-500">(comma separated)</span>
                </label>
                <input
                  id="project-tech"
                  className="input-field"
                  value={form.techStack}
                  onChange={(e) => updateField("techStack", e.target.value)}
                  placeholder="Next.js, TypeScript, Tailwind CSS"
                />
              </div>

              <div>
                  <label htmlFor="project-github" className="label-field">
                    GitHub URL (private, admin only)
                  </label>
                  <input
                    id="project-github"
                    type="url"
                    className="input-field"
                    value={form.githubUrl}
                    onChange={(e) => updateField("githubUrl", e.target.value)}
                    placeholder="https://github.com/user/repo"
                  />
              </div>

              <CldUploadWrapper
                label="Project Image"
                value={form.imageUrl}
                cloudName={cloudName}
                apiKey={cloudApiKey}
                onUploaded={(url) => updateField("imageUrl", url)}
              />

            <SeoAssistant section="projects" seo={form.seo} title={form.title} slug={slug}
              description={form.description} content={form.contribution + " " + form.content}
              image={previewImages(form.liveUrl, form.imageUrl).imageUrl || ""} links={links} onChange={seo => updateField("seo", seo)} />


              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => updateField("featured", e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 accent-yellow-400"
                />
                <span className="text-sm text-slate-300">
                  Feature on homepage (three most recently added featured projects)
                </span>
              </label>

            </fieldset>
          </div>
          <div className="max-h-[46dvh] shrink-0 space-y-2 overflow-y-auto border-t border-white/10 pt-3">
            <p role="status" className="text-xs text-teal-300">{notice} {draft.status}</p>
            {closing ? (
              <div role="alertdialog" aria-label="Unsaved project changes" className="space-y-2">
                <p className="text-sm">Keep your changes in this browser?</p>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <button autoFocus className="btn-primary" onClick={() => finish("Draft kept in this browser.", true)}>Keep draft</button>
                  <button onClick={() => setClosing(false)}>Continue editing</button>
                  <button className="text-rose-300" onClick={() => finish("Local changes discarded.")}>Discard</button>
                </div>
              </div>
            ) : (
              <>
                {(duplicate || error) && <p role="alert" className="text-sm text-rose-300">
                  {duplicate ? "Another project uses this slug. Choose a different slug." : error}
                </p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" disabled={busy} onClick={requestClose} className="btn-ghost max-sm:!px-3">Cancel</button>
                  <button type="button" onClick={handleSave} disabled={busy || !!duplicate} className="btn-primary max-sm:!px-3">
                    {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {saving ? "Saving…" : "Save Project"}
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
