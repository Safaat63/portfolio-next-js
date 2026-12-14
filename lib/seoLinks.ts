import { sql } from "./db";
import type { Suggestion } from "./seo";

export async function seoLinks(): Promise<Suggestion[]> {
  const rows = await sql`
    SELECT title, slug, '/blog/' AS prefix FROM blogs WHERE published
    UNION ALL SELECT title, slug, '/projects/' AS prefix FROM projects
    ORDER BY title
  `;
  return rows.map(r => ({ title: String(r.title), path: String(r.prefix) + encodeURIComponent(String(r.slug)) }));
}
