"use server";

import { revalidatePath } from "next/cache";
import { AuthError } from "next-auth";
import { signIn, signOut, auth } from "@/auth";
import { sql, editorSql } from "@/lib/db";
import { sendEmail, contactAlertHtml, replyEmailHtml } from "@/lib/resend";
import {
  contactSchema,
  projectSchema,
  blogSchema,
  replySchema,
  parseWithErrors,
  type ContactInput,
} from "@/lib/validation";
import { importProject } from "@/lib/projectImport";
import { slugify } from "@/lib/utils";
import { mapMessage } from "@/lib/types";

// During staged rollouts ordinary saves must still work on the previous schema.
async function seoColumns(table: "blogs" | "projects", fields?: Record<string, string>) {
  const [row] = await editorSql`
    SELECT count(*)::int AS total FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = ${table}
      AND column_name IN ('seo', 'updated_at', 'published_at')
  `;
  const ready = row.total >= (table === "blogs" ? 3 : 2);
  if (!ready && fields && Object.values(fields).some(Boolean)) {
    throw new Error("SEO_MIGRATION_REQUIRED");
  }
  return ready;
}

async function requireAdmin() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("You must be signed in to perform this action.");
  }
}

function toNullableString(value: unknown): string | null {
  const str = typeof value === "string" ? value.trim() : "";
  return str.length > 0 ? str : null;
}

export type LoginState = {
  error?: string;
};

export async function loginAction(prevState: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const callbackUrl = (formData.get("callbackUrl") as string) || "/admin";

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: callbackUrl,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid email or password. Please try again." };
    }
    throw error;
  }

  return {};
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}

// ==================== CONTACT ====================

export type ContactState = {
  success?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<keyof ContactInput, string>>;
};

export async function submitContact(prevState: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = parseWithErrors(contactSchema, {
    name: formData.get("name"),
    email: formData.get("email"),
    subject: formData.get("subject"),
    message: formData.get("message"),
  });

  if (!parsed.success) {
    return { error: "Please fix the highlighted fields and try again.", fieldErrors: parsed.errors };
  }

  const { name, email, subject, message } = parsed.data;

  try {
    await sql`
      INSERT INTO messages (name, email, subject, message)
      VALUES (${name}, ${email}, ${subject}, ${message})
    `;
  } catch {
    return { error: "We could not save your message right now. Please try again in a moment." };
  }

  const recipient = process.env.CONTACT_EMAIL_RECIPIENT;
  if (recipient) {
    try {
      await sendEmail({
        to: recipient,
        subject: `New contact message: ${subject}`,
        html: contactAlertHtml({ name, email, subject, message }),
        replyTo: email,
      });
    } catch {
      // Email alert is best-effort; the message is already persisted.
    }
  }

  return { success: true };
}

// ==================== PROJECTS ====================

export type ActionResult<T = undefined> =
  | { success: true; data?: T }
  | { success: false; error: string; fieldErrors?: Record<string, string> };

export async function createProject(input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = parseWithErrors(projectSchema, input);
  if (!parsed.success) {
    return { success: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.errors };
  }

  const { title, description, content, techStack, featured } = parsed.data;
  const slug = parsed.data.slug?.trim() || slugify(title);
  const liveUrl = toNullableString(parsed.data.liveUrl);
  const githubUrl = toNullableString(parsed.data.githubUrl);
  const imageUrl = toNullableString(parsed.data.imageUrl);

  try {
    const ready = await seoColumns("projects", parsed.data.seo);
    await editorSql`
      INSERT INTO projects (title, slug, description, content, tech_stack, live_url, github_url, image_url, featured, work_category, work_scope, contribution${ready ? editorSql`, seo` : editorSql``})
      VALUES (${title}, ${slug}, ${description}, ${content}, ${techStack}, ${liveUrl}, ${githubUrl}, ${imageUrl}, ${featured}, ${parsed.data.workCategory}, ${parsed.data.workScope}, ${parsed.data.contribution}${ready ? editorSql`, ${JSON.stringify(parsed.data.seo ?? {})}::text::jsonb` : editorSql``})
    `;
  } catch (error) {
    return projectWriteError(error);
  }

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  return { success: true };
}

export async function updateProject(id: string, input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = parseWithErrors(projectSchema, input);
  if (!parsed.success) {
    return { success: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.errors };
  }

  const { title, description, content, techStack, featured } = parsed.data;
  const slug = parsed.data.slug?.trim() || slugify(title);
  const liveUrl = toNullableString(parsed.data.liveUrl);
  const githubUrl = toNullableString(parsed.data.githubUrl);
  const imageUrl = toNullableString(parsed.data.imageUrl);

  try {
    const ready = await seoColumns("projects", parsed.data.seo);
    const updated = await editorSql`
      UPDATE projects
      SET title = ${title},
          ${ready ? editorSql`updated_at = now(),
          seo = COALESCE(${parsed.data.seo ? JSON.stringify(parsed.data.seo) : null}::text::jsonb, seo),` : editorSql``}
          slug = ${slug},
          description = ${description},
          content = ${content},
          tech_stack = ${techStack},
          live_url = ${liveUrl},
          github_url = ${githubUrl},
          image_url = ${imageUrl},
          featured = ${featured},
          work_category = ${parsed.data.workCategory},
          work_scope = ${parsed.data.workScope},
          contribution = ${parsed.data.contribution}
      WHERE id = ${id}
      RETURNING id
    `;
    if (!updated.length) return { success: false, error: "This project no longer exists." };
  } catch (error) {
    return projectWriteError(error);
  }

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  return { success: true };
}

function projectWriteError(error: unknown): ActionResult {
  if (error instanceof Error && error.message === "SEO_MIGRATION_REQUIRED") {
    return { success: false, error: "SEO settings need the database migration. Your draft has been kept." };
  }
  if (error && typeof error === "object" && "code" in error && error.code === "23505") {
    return { success: false, error: "Another project uses this slug. Choose a different slug." };
  }
  return { success: false, error: "The database could not save this project. Please try again." };
}

export async function deleteProject(id: string): Promise<ActionResult> {
  await requireAdmin();
  await sql`DELETE FROM projects WHERE id = ${id}`;
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  return { success: true };
}

export async function toggleProjectFeatured(id: string, featured: boolean): Promise<ActionResult> {
  await requireAdmin();
  await sql`UPDATE projects SET featured = ${featured} WHERE id = ${id}`;
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  return { success: true };
}

export async function fetchProjectDetails(liveUrl: string) {
  await requireAdmin();
  try {
    return { success: true as const, details: await importProject(liveUrl) };
  } catch {
    return { success: false as const, error: "Could not read this public website. Check the URL or enter the details manually." };
  }
}

// ==================== BLOGS ====================

function blogWriteError(error: unknown): ActionResult {
  if (error instanceof Error && error.message === "SEO_MIGRATION_REQUIRED") {
    return { success: false, error: "SEO settings need the database migration. Your draft has been kept." };
  }
  if (error && typeof error === "object" && "code" in error && error.code === "23505") {
    return { success: false, error: "That slug is already in use. Choose a different slug." };
  }
  return { success: false, error: "The database could not save the post. Please try again." };
}

export async function createBlog(input: unknown): Promise<ActionResult> {
  if (!(await auth())?.user) {
    return { success: false, error: "Session expired. Sign in again in another tab, then retry." };
  }

  const parsed = parseWithErrors(blogSchema, input);
  if (!parsed.success) {
    return { success: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.errors };
  }

  const { title, excerpt, content, tags, published } = parsed.data;
  const slug = parsed.data.slug?.trim() || slugify(title);
  if (!slug || /[/?#%\\\s]/.test(slug) || slug === "." || slug === "..") {
    return { success: false, error: "Enter a URL slug such as my-first-post." };
  }
  const coverImage = toNullableString(parsed.data.coverImage);

  try {
    const ready = await seoColumns("blogs", parsed.data.seo);
    await editorSql`
      INSERT INTO blogs (title, slug, excerpt, content, tags, cover_image, published${ready ? editorSql`, seo, published_at` : editorSql``})
      VALUES (${title}, ${slug}, ${excerpt}, ${content}, ${tags}, ${coverImage}, ${published}${ready ? editorSql`, ${JSON.stringify(parsed.data.seo ?? {})}::text::jsonb, CASE WHEN ${published} THEN now() END` : editorSql``})
    `;
  } catch (error) {
    return blogWriteError(error);
  }

  revalidatePath("/blog");
  revalidatePath("/admin");
  revalidatePath("/admin/blogs");
  return { success: true };
}

export async function updateBlog(id: string, input: unknown): Promise<ActionResult> {
  if (!(await auth())?.user) {
    return { success: false, error: "Session expired. Sign in again in another tab, then retry." };
  }

  const parsed = parseWithErrors(blogSchema, input);
  if (!parsed.success) {
    return { success: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.errors };
  }

  const { title, excerpt, content, tags, published } = parsed.data;
  const slug = parsed.data.slug?.trim() || slugify(title);
  if (!slug || /[/?#%\\\s]/.test(slug) || slug === "." || slug === "..") {
    return { success: false, error: "Enter a URL slug such as my-first-post." };
  }
  const coverImage = toNullableString(parsed.data.coverImage);

  try {
    const ready = await seoColumns("blogs", parsed.data.seo);
    const updated = await editorSql`
      UPDATE blogs
      SET title = ${title},
          ${ready ? editorSql`updated_at = now(),
          seo = COALESCE(${parsed.data.seo ? JSON.stringify(parsed.data.seo) : null}::text::jsonb, seo),` : editorSql``}
          slug = ${slug},
          excerpt = ${excerpt},
          content = ${content},
          tags = ${tags},
          cover_image = ${coverImage},
          ${ready ? editorSql`published_at = CASE WHEN ${published} AND NOT published THEN COALESCE(published_at, now()) ELSE published_at END,` : editorSql``}
          published = ${published}
      WHERE id = ${id}
      RETURNING id
    `;
    if (!updated.length) return { success: false, error: "This post no longer exists." };
  } catch (error) {
    return blogWriteError(error);
  }

  revalidatePath("/blog");
  revalidatePath("/blog/" + slug);
  revalidatePath("/admin");
  revalidatePath("/admin/blogs");
  return { success: true };
}

export async function deleteBlog(id: string): Promise<ActionResult> {
  await requireAdmin();
  await sql`DELETE FROM blogs WHERE id = ${id}`;
  revalidatePath("/blog");
  revalidatePath("/admin");
  revalidatePath("/admin/blogs");
  return { success: true };
}

export async function toggleBlogPublished(id: string, published: boolean): Promise<ActionResult> {
  await requireAdmin();
  const ready = await seoColumns("blogs");
  await editorSql`UPDATE blogs SET published = ${published}
    ${ready ? editorSql`, updated_at = now(), published_at = CASE WHEN ${published} AND NOT published THEN COALESCE(published_at, now()) ELSE published_at END` : editorSql``} WHERE id = ${id}`;
  revalidatePath("/blog");
  revalidatePath("/admin");
  revalidatePath("/admin/blogs");
  return { success: true };
}

// ==================== MESSAGES ====================

export async function markMessageRead(id: string, read: boolean): Promise<ActionResult> {
  await requireAdmin();
  await sql`UPDATE messages SET read = ${read} WHERE id = ${id}`;
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { success: true };
}

export async function replyToMessage(messageId: string, input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = parseWithErrors(replySchema, input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Please enter a reply message.",
      fieldErrors: parsed.errors,
    };
  }

  const rows = await sql`SELECT * FROM messages WHERE id = ${messageId} LIMIT 1`;
  if (rows.length === 0) {
    return { success: false, error: "This message no longer exists." };
  }
  const message = mapMessage(rows[0]);

  const replyTo = process.env.ADMIN_EMAIL;

  try {
    await sendEmail({
      to: message.email,
      subject: `Re: ${message.subject}`,
      html: replyEmailHtml({
        reply: parsed.data.body,
        originalName: message.name,
        originalEmail: message.email,
        originalSubject: message.subject,
        originalMessage: message.message,
      }),
      replyTo: replyTo ?? undefined,
    });
  } catch {
    return { success: false, error: "The reply could not be sent right now. Please try again." };
  }

  await sql`UPDATE messages SET read = true WHERE id = ${messageId}`;
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteMessage(id: string): Promise<ActionResult> {
  await requireAdmin();
  await sql`DELETE FROM messages WHERE id = ${id}`;
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { success: true };
}
