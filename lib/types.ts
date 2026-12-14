import { readSeo, type Seo } from "./seo";
import type { Row } from "@/lib/db";
import { projectClassification, type WorkCategory, type WorkScope } from "./contributions";

export type Project = {
  seo?: Seo;
  updatedAt?: string;
  id: string;
  title: string;
  slug: string;
  description: string;
  content: string;
  techStack: string[];
  workCategory: WorkCategory;
  workScope: WorkScope;
  contribution: string;
  liveUrl: string | null;
  githubUrl: string | null;
  featured: boolean;
  imageUrl: string | null;
  createdAt: string;
};

export type Blog = {
  seo?: Seo;
  updatedAt?: string;
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  tags: string[];
  publishedAt?: string;
  published: boolean;
  createdAt: string;
};

export type Message = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  read: boolean;
  createdAt: string;
};

function asString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : "";
}

function asBool(value: unknown): boolean {
  return value === true || value === "true" || value === 1 || value === "1";
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => asString(item)) : [];
}

function asNullableString(value: unknown): string | null {
  const str = asString(value);
  return str.length > 0 ? str : null;
}

export function mapProject(row: Row): Project {
  return {
    id: asString(row.id),
    title: asString(row.title),
    seo: readSeo(row.seo),
    updatedAt: asString(row.updated_at),
    slug: asString(row.slug),
    description: asString(row.description),
    content: asString(row.content),
    techStack: asStringArray(row.tech_stack),
    ...projectClassification(row.work_category, row.work_scope),
    contribution: asString(row.contribution),
    liveUrl: asNullableString(row.live_url),
    githubUrl: asNullableString(row.github_url),
    featured: asBool(row.featured),
    imageUrl: asNullableString(row.image_url),
    createdAt: asString(row.created_at),
  };
}

export function mapBlog(row: Row): Blog {
  return {
    id: asString(row.id),
    title: asString(row.title),
    seo: readSeo(row.seo),
    updatedAt: asString(row.updated_at),
    slug: asString(row.slug),
    excerpt: asString(row.excerpt),
    content: asString(row.content),
    coverImage: asNullableString(row.cover_image),
    tags: asStringArray(row.tags),
    publishedAt: asString(row.published_at),
    published: asBool(row.published),
    createdAt: asString(row.created_at),
  };
}

export function mapMessage(row: Row): Message {
  return {
    id: asString(row.id),
    name: asString(row.name),
    email: asString(row.email),
    subject: asString(row.subject),
    message: asString(row.message),
    read: asBool(row.read),
    createdAt: asString(row.created_at),
  };
}
