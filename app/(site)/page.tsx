import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Hero } from "@/components/Hero";
import { FeaturedProjects } from "@/components/FeaturedProjects";
import { TechStack } from "@/components/TechStack";
import { sql } from "@/lib/db";
import { listProjects } from "@/lib/publicProjects";
import { pageMetadata, person, siteName, siteUrl } from "@/lib/site";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
const headline = "Safaat Munazat — React & Next.js Frontend Developer";
export const metadata = {
  ...pageMetadata("/", headline, "Explore Safaat Munazat’s web projects and articles on React, Next.js and TypeScript. Based in Bangladesh and available for remote work worldwide."),
  title: { absolute: headline },
};

export default async function HomePage() {
  const [projects, articles] = await Promise.all([
    listProjects(true),
    sql`SELECT title, slug, created_at FROM blogs WHERE published = true ORDER BY created_at DESC LIMIT 3`,
  ]);
  const identity = {
    "@context": "https://schema.org",
    "@graph": [
      person,
      { "@type": "WebSite", name: siteName, url: siteUrl, author: { "@id": siteUrl + "/#person" } },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(identity).replace(/</g, "\\u003c") }} />
      <Hero />
      <FeaturedProjects projects={projects} />
      <TechStack />
      {articles.length > 0 && (
        <section className="portfolio-width home-section">
          <div className="section-heading">
            <h2>Latest writing<span>.</span></h2>
            <Link className="text-link" href="/blog">All articles <ArrowRight size={18} /></Link>
          </div>
          <div className="divide-y divide-white/10">
            {articles.map(article => (
              <Link href={"/blog/" + encodeURIComponent(String(article.slug))} key={String(article.slug)}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 py-5 sm:grid-cols-[10rem_1fr_auto]">
                <span className="col-span-2 font-mono text-sm text-zinc-400 sm:col-span-1">{formatDate(String(article.created_at))}</span>
                <span className="text-lg font-semibold text-zinc-100 group-hover:text-yellow-300 sm:text-xl">{String(article.title)}</span>
                <ArrowUpRight size={20} className="text-yellow-400" />
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="portfolio-width home-section flex flex-wrap items-center justify-between gap-6">
        <div className="section-heading !mb-0 !block">
          <h2>Have a project in mind<span>?</span></h2>
          <p className="mt-4 text-zinc-400">Tell me what you’re building. I usually reply within 24 hours.</p>
        </div>
        <Link href="/contact" className="btn-primary">Get in touch <ArrowUpRight size={18} /></Link>
      </section>
    </>
  );
}
