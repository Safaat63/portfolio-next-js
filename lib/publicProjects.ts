import { previewImages } from "./projectCovers";
import { cache } from "react";
import { sql, type Row } from "@/lib/db";
import { mapProject, type Project } from "@/lib/types";

export type PublicProject = Omit<Project, "githubUrl"> & { phoneImage?: string };

function publicProject(row: Row): PublicProject {
  const project = mapProject(row);
  return {
    seo: project.seo, updatedAt: project.updatedAt, id: project.id, title: project.title, slug: project.slug, description: project.description,
    content: project.content, contribution: project.contribution, techStack: project.techStack,
    workCategory: project.workCategory, workScope: project.workScope,
    ...previewImages(project.liveUrl, project.imageUrl),
    createdAt: project.createdAt, featured: project.featured,
  };
}

// Explicit selection keeps private repository addresses out of public routes.
const columns = "id, title, slug, description, content, contribution, work_category, work_scope, tech_stack, live_url, created_at, featured, image_url, to_jsonb(projects)->'seo' AS seo, to_jsonb(projects)->>'updated_at' AS updated_at";

export async function listProjects(featuredOnly = false) {
  const filter = featuredOnly ? "WHERE featured = true" : "";
  const limit = featuredOnly ? "LIMIT 3" : "";
  const rows = await sql.unsafe<Row[]>(
    `SELECT ${columns} FROM projects ${filter} ORDER BY created_at DESC, id DESC ${limit}`
  );
  return rows.map(publicProject);
}

export const findProject = cache(async (slug: string) => {
  const rows = await sql.unsafe<Row[]>(`SELECT ${columns} FROM projects WHERE slug = $1 LIMIT 1`, [slug]);
  return rows[0] ? publicProject(rows[0]) : null;
});

export const projectPath = (slug: string) => "/projects/" + encodeURIComponent(slug);
