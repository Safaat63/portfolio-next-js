"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { emptySeo, snippet, type Seo, type Suggestion } from "@/lib/seo";
import { siteName, siteUrl } from "@/lib/site";

type Props = {
  section: "blog" | "projects";
  title: string;
  description: string;
  slug: string;
  content: string;
  image: string;
  seo?: Seo;
  links: Suggestion[];
  onChange: (value: Seo) => void;
};

function analyze(content: string, article: boolean) {
  // Inspect strings without inserting draft HTML or loading its resources.
  const html = article ? content.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, "") : "";
  const text = (article ? html.replace(/<[^>]+>|&nbsp;/gi, " ") : content).replace(/\s+/g, " ").trim();
  const sentences = text.split(/[.!?。！？।]+/u).filter(s => s.trim());
  const long = sentences.filter(s => s.trim().split(/\s+/).length > 25).length;
  const headings = Array.from(html.matchAll(/<h([1-6])\b/gi), m => Number(m[1]));
  const images = (html.match(/<img\b[^>]*>/gi) ?? []).filter(img => !img.match(/\salt\s*=\s*(["'])(.*?)\1/i)?.[2].trim());
  const urls = Array.from(html.matchAll(/<a\b[^>]*\shref=["']([^"']+)["']/gi), m => m[1]);
  return { text, long, headings, missing: images.length, urls };
}

export function SeoAssistant({ section, title, description, slug, content, image, seo = emptySeo, links, onChange }: Props) {
  const [copied, setCopied] = useState("");
  const article = section === "blog";
  const draft = useDeferredValue(content);
  const body = useMemo(() => analyze(draft, article), [draft, article]);
  const meta = snippet(title, description, seo);
  const displayTitle = seo.title.trim() || (title ? title + " | " + siteName : "");
  const path = "/" + section + "/" + encodeURIComponent(slug);
  const keyword = seo.keyword.trim().toLowerCase();
  const tokens = new Set((title+" "+keyword+" "+description).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu));
  const related = links.filter(link => link.path !== path).map(link => ({
    ...link, score: (link.title.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(word => tokens.has(word)).length,
  })).sort((a,b) => b.score-a.score).slice(0,3);
  const internal = body.urls.flatMap(href => {
    try {
      const url = new URL(href, siteUrl + path);
      return url.origin === new URL(siteUrl).origin && url.pathname !== path ? [url.pathname.replace(/\/$/, "") || "/"] : [];
    } catch { return []; }
  });
  const known = new Set(["/", "/blog", "/projects", "/about", "/contact", "/privacy", ...links.map(l => l.path)]);
  const unknown = internal.filter(url => !known.has(url) && !/\.\w+$/.test(url));
  const checks: [boolean, string][] = [
    [!!keyword, "Choose a focus phrase"],
    [!!keyword && meta.title.toLowerCase().includes(keyword), "Use the phrase naturally in the title"],
    [!!keyword && (body.text+" "+description).toLowerCase().includes(keyword), "Mention it in the visible copy"],
    [displayTitle.length >= 20 && displayTitle.length <= 65, "Aim for 20–65 characters in the search title"],
    [meta.description.length >= 70 && meta.description.length <= 165, "Summarize the page in 70–165 characters"],
    [/^[\p{Ll}\p{Lo}\p{M}\d]+(?:-[\p{Ll}\p{Lo}\p{M}\d]+)*$/u.test(slug) && slug.length <= 85, "Use a short hyphenated slug"],
    [!!image, "Choose a sharing image"],
    [!image || !!seo.alt.trim(), "Describe the cover image"],
    [!!body.text && !body.long, body.long ? "Review long sentences (" + body.long + " over 25 words)" : "Keep sentences easy to scan"],
  ];
  if (article) checks.push(
    [body.headings.every((n,i) => n > 1 && n <= (body.headings[i-1] || 1)+1) && (body.text.length < 1600 || body.headings.length > 0), "Use H2 sections and avoid skipped heading levels"],
    [!body.missing, body.missing ? "Check image descriptions (" + body.missing + " empty or missing)" : "Check inline image descriptions"],
    [internal.some(p => known.has(p)), "Link to another relevant page"],
    [!unknown.length, "Review unrecognized internal links " + unknown.join(", ")]
  );
  const score = Math.round(100*checks.filter(([ok]) => ok).length/checks.length);
  const fields = [["keyword","Focus phrase",120],["title","Search title",200],["description","Meta description",500],["alt","Cover image alt text",300]] as const;
  return (
    <details className="min-w-0 rounded-xl border border-white/15 bg-black/15 p-4 text-sm text-zinc-200">
      <summary className="cursor-pointer font-semibold">SEO assistant <span className="float-right text-yellow-300">{score}/100</span></summary>
      <div className="mt-4 grid min-w-0 gap-4 [overflow-wrap:anywhere]">
        <p className="text-xs leading-5 text-zinc-400">Optional editorial checks only. Leave the title and description blank to use the page copy. The focus phrase stays private.</p>
        {fields.map(([key,label,max]) => <label key={key} className="grid min-w-0 gap-1">{label}
          {key==="description" ? <textarea rows={4} maxLength={max} className="input-field" value={seo[key]} placeholder={description} onChange={e=>onChange({...seo,[key]:e.target.value})} />
          : <input className="input-field min-w-0" maxLength={max} value={seo[key]} placeholder={key==="title" ? title : ""} onChange={e=>onChange({...seo,[key]:e.target.value})} />}
        </label>)}
        <div className="rounded-lg bg-white p-3 text-sm text-zinc-700">
          <p className="text-xs font-semibold">Search preview · {displayTitle.length} / {meta.description.length} characters</p>
          <p className="mt-2 text-xs">{siteUrl + path}</p>
          <p className="my-1 text-lg leading-tight text-blue-800">{displayTitle || "Page title"}</p>
          <p className="line-clamp-3">{meta.description}</p>
        </div>
        <div className="overflow-hidden rounded-lg border border-white/15">
          <p className="p-2 text-xs">Social preview</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" src={image || "/social.png"} referrerPolicy="no-referrer" alt={seo.alt} className="aspect-[1.91] w-full object-cover" />
          <p className="p-2 font-medium">{meta.title}</p><p className="line-clamp-2 px-2 text-xs text-zinc-400">{meta.description}</p>
        </div>
        <div><h3 className="mb-2 font-semibold">Publishing checklist</h3>
          <ul className="grid gap-2 text-xs leading-5">{checks.map(([ok,label]) => <li key={label} className={ok ? "text-emerald-300" : "text-amber-200"}>{ok ? "✓" : "○"} {label}</li>)}</ul>
        </div>
        {!!related.length && <div><h3 className="font-semibold">Related links</h3>
          {related.map(l => <button key={l.path} type="button" className="mt-2 block w-full rounded-lg border border-white/10 p-2 text-left text-xs hover:border-yellow-300" onClick={async()=>{
            const url = siteUrl+l.path;
            try { await navigator.clipboard.writeText(url); setCopied(l.path); } catch { window.prompt("Copy this URL",url); }
          }}>{l.title}<span className="mt-1 block text-yellow-300">{copied===l.path ? "Copied" : "Copy link"}</span></button>)}
        </div>}
      </div>
    </details>
  );
}
