import { contentTraffic } from "@/lib/analytics/summary";
import { seoLinks } from "@/lib/seoLinks";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { sql } from "@/lib/db";
import { mapProject } from "@/lib/types";
import { ProjectsManager } from "@/components/admin/ProjectsManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Projects Manager",
  description: "Create, edit, and delete portfolio projects.",
};

export default async function AdminProjectsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login");
  const [traffic, links, rows] = await Promise.all([contentTraffic("projects"), seoLinks(), sql`SELECT * FROM projects ORDER BY created_at DESC`]);
  const projects = rows.map(mapProject);
  const cloudName =
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME || "";
  const cloudApiKey =
    process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY || process.env.CLOUDINARY_API_KEY || "";

  return (
    <div>
      <h2 className="text-xl font-bold text-white">Projects</h2>
      <p className="mt-1 text-sm text-slate-400">
        Saved projects appear in All Projects. The homepage shows the three newest featured projects.
      </p>
      <div className="mt-6">
        <ProjectsManager traffic={traffic} links={links} authorId={session.user.id} projects={projects} cloudName={cloudName} cloudApiKey={cloudApiKey} />
      </div>
    </div>
  );
}
