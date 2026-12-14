import type { MetadataRoute } from "next";
import { sql } from "@/lib/db";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await sql`
    SELECT slug, '/projects/' AS prefix, COALESCE((to_jsonb(projects)->>'updated_at')::timestamptz, created_at) AS modified FROM projects
    UNION ALL
    SELECT slug, '/blog/' AS prefix, COALESCE((to_jsonb(blogs)->>'updated_at')::timestamptz, created_at) AS modified FROM blogs WHERE published
    ORDER BY slug
  `;
  return [
    ...["/", "/projects", "/about", "/blog", "/contact", "/privacy"].map(path => ({ url: siteUrl + path })),
    ...rows.map(row => ({
      url: siteUrl + row.prefix + encodeURIComponent(String(row.slug)),
      lastModified: new Date(String(row.modified)),
    })),
  ];
}
