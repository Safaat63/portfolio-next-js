import "highlight.js/styles/github-dark.css";
import { ContentSchema } from "@/components/ContentSchema";
import { cache } from "react";
import { pageMetadata } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleContents } from "@/components/ArticleContents";
import ArticleBody from "@/components/ArticleBody";
import { CalendarDays, Clock, ArrowLeft, Tag } from "lucide-react";
import { sql } from "@/lib/db";
import { mapBlog } from "@/lib/types";
import { formatDate, estimateReadTime } from "@/lib/utils";
import { withTransform } from "@/lib/cloudinary";
import { CloudImage } from "@/components/ui/CloudImage";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

const findArticle = cache(async (slug: string) => {
  const rows = await sql`SELECT * FROM blogs WHERE slug = ${slug} AND published = true LIMIT 1`;
  return rows[0] ? mapBlog(rows[0]) : null;
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const blog = await findArticle((await params).slug);
  if (!blog) return { title: "Article Not Found" };
  const meta = pageMetadata("/blog/" + encodeURIComponent(blog.slug), blog.title, blog.excerpt, blog.coverImage, blog.seo);
  return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: blog.publishedAt || blog.createdAt, modifiedTime: blog.updatedAt || undefined } };
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const blog = await findArticle((await params).slug);
  if (!blog) notFound();
  const readTime = estimateReadTime(blog.content);

  return (
    <article className="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pt-36">
      <ContentSchema item={blog} />
      <Link
        href="/blog"
        className="inline-flex items-center gap-2 text-sm text-zinc-400 transition-colors hover:text-yellow-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Blog
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-4 text-xs font-mono text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDate(blog.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {readTime} min read
            </span>
          </div>

          <h1 className="text-3xl font-extrabold leading-tight text-white sm:text-5xl">
            {blog.title}
          </h1>

          <p className="mt-4 text-lg leading-relaxed text-zinc-400">{blog.excerpt}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            {blog.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-yellow-400/20 bg-yellow-400/5 px-3 py-1 font-mono text-xs text-yellow-400"
              >
                <Tag className="h-3 w-3" />
                {tag}
              </span>
            ))}
          </div>

          {blog.coverImage && (
            <div className="relative mt-8 aspect-video w-full overflow-hidden rounded-2xl border border-white/10">
              <CloudImage
                src={withTransform(blog.coverImage, "w_1600,q_auto,f_auto")}
                alt={blog.seo?.alt || blog.title}
                fill
                sizes="(max-width: 1024px) 100vw, 70vw"
                className="object-cover"
                priority
              />
            </div>
          )}

          <div className="prose-blog mt-10">
            <ArticleBody content={blog.content} />
          </div>
        </div>

        <ArticleContents key={blog.slug} />
      </div>
    </article>
  );
}
