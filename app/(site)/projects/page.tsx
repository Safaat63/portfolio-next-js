import { ProjectCard } from "@/components/FeaturedProjects";
import { listProjects } from "@/lib/publicProjects";
import { pageMetadata } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata("/projects", "Projects", "Explore Safaat Munazat’s web projects, individual contributions, technology choices and live websites.");

export default async function ProjectsPage() {
  const projects = await listProjects();
  return (
    <div className="portfolio-width pb-16 pt-32 sm:pt-40">
      <h1 className="mb-10 text-4xl font-extrabold tracking-tight sm:text-6xl">All projects<span className="text-yellow-400">.</span></h1>
      {projects.length ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:gap-9">
          {projects.map(project => <ProjectCard key={project.id} project={project} large />)}
        </div>
      ) : <p className="text-zinc-400">Projects are currently unavailable. Please check back shortly.</p>}
    </div>
  );
}
