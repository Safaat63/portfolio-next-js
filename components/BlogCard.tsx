import { CloudImage } from "@/components/ui/CloudImage";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, FileText } from "lucide-react";
import type { Blog } from "@/lib/types";
import { formatDate, estimateReadTime } from "@/lib/utils";
import { withTransform } from "@/lib/cloudinary";

export function BlogCard({ blog, home }: { blog: Blog; home?: boolean }) {
  const Heading = home ? "h3" : "h2";
  return (
    <article className="work-card group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121214]">
      <div className="relative aspect-[8/5] overflow-hidden border-b border-white/10 bg-zinc-900">
        {blog.coverImage ? (
          <CloudImage
            src={withTransform(blog.coverImage, "w_1000,q_auto,f_auto")}
            alt={blog.seo?.alt || ""}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div aria-hidden className="grid h-full place-items-center bg-gradient-to-tr from-black via-zinc-900 to-amber-900/50 text-yellow-400"><FileText size={64} strokeWidth={1} /></div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5 xl:p-6">
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDate(blog.createdAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            {estimateReadTime(blog.content)} min read
          </span>
        </div>

        <Heading className="mt-3 break-words text-xl font-semibold text-white transition-colors group-hover:text-yellow-400">
          <Link href={"/blog/" + encodeURIComponent(blog.slug)} className="after:absolute after:inset-0 focus-visible:underline">{blog.title}</Link>
        </Heading>
        <p className="mt-2 line-clamp-3 break-words leading-relaxed text-zinc-400">
          {blog.excerpt}
        </p>

        <div className="mt-auto pt-4 flex flex-wrap gap-2">
          {blog.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="stack-tag break-all"
            >
              #{tag}
            </span>
          ))}
        </div>

        <span
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-yellow-400 transition-colors hover:text-yellow-300"
        >
          Read article
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </article>
  );
}
