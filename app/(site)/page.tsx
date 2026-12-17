import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Hero } from "@/components/Hero";
import { FeaturedProjects } from "@/components/FeaturedProjects";
import { TechStack } from "@/components/TechStack";
import { sql } from "@/lib/db";
import { listProjects } from "@/lib/publicProjects";
import { pageMetadata, person, siteName, siteUrl } from "@/lib/site";
import { mapBlog } from "@/lib/types";
import { BlogCard } from "@/components/BlogCard";
import { WorkStrip } from "@/components/WorkStrip";

export const dynamic = "force-dynamic";
const headline = "Safaat Munazat — React & Next.js Frontend Developer";
export const metadata = {
  ...pageMetadata("/", headline, `Explore projects and articles by ${person.name} (${person.alternateName}), a React and Next.js developer based in Bangladesh and available worldwide.`),
  title: { absolute: headline },
};

export default async function HomePage() {
  const [projects, articles] = await Promise.all([
    listProjects(true),
    sql`SELECT * FROM blogs WHERE published = true ORDER BY created_at DESC LIMIT 3`,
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
      {articles.length > 0 && (
        <section className="portfolio-width home-section">
          <div className="section-heading">
            <h2>Latest writing<span>.</span></h2>
            <Link className="text-link" href="/blog">All articles <ArrowRight size={18} /></Link>
          </div>
          <WorkStrip item="article">
            {articles.map(mapBlog).map(blog => <BlogCard home key={blog.id} blog={blog} />)}
          </WorkStrip>
        </section>
      )}
      <TechStack />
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
