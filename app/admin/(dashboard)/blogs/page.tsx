import { contentTraffic } from "@/lib/analytics/summary";
import { seoLinks } from "@/lib/seoLinks";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { mapBlog } from "@/lib/types";
import { BlogsManager } from "@/components/admin/BlogsManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog Manager",
  description: "Write, edit, publish, and manage blog posts.",
};

export default async function AdminBlogsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login");
  const [traffic, links, rows] = await Promise.all([contentTraffic("blog"), seoLinks(), sql`SELECT * FROM blogs ORDER BY created_at DESC`]);
  const blogs = rows.map(mapBlog);
  const cloudName =
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME || "";
  const cloudApiKey =
    process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY || process.env.CLOUDINARY_API_KEY || "";

  return (
    <div>
      <h2 className="text-xl font-bold text-white">Blog</h2>
      <p className="mt-1 text-sm text-slate-400">
        Write, preview, and publish articles. Local drafts stay in this browser.
      </p>
      <div className="mt-6">
        <BlogsManager traffic={traffic} links={links} authorId={session.user.id} blogs={blogs} cloudName={cloudName} cloudApiKey={cloudApiKey} />
      </div>
    </div>
  );
}
