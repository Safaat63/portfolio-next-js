import Link from "next/link";
import { ArrowRight, ArrowUpRight, PanelsTopLeft } from "lucide-react";
import { CloudImage } from "@/components/ui/CloudImage";
import { contributionLabel } from "@/lib/contributions";
import { projectPath, type PublicProject } from "@/lib/publicProjects";
import { WorkStrip } from "./WorkStrip";

export function ProjectCard({ project, large = false }: { project: PublicProject; large?: boolean }) {
  const Heading = large ? "h2" : "h3";
  const href = projectPath(project.slug);
  const role = contributionLabel(project);
  return (
    <article className="work-card group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121214]">
      <div className="relative aspect-[8/5] overflow-hidden border-b border-white/10 bg-zinc-900">
        {project.imageUrl ? (
          <CloudImage src={project.imageUrl} alt="" fill
            sizes={large ? "(min-width: 1024px) 30vw, (min-width: 768px) 46vw, 92vw" : "(min-width: 1024px) 30vw, (min-width: 700px) 48vw, 85vw"}
            className="object-cover object-top transition-transform duration-500 motion-safe:group-hover:scale-[1.035]" />
        ) : <PanelsTopLeft className="absolute inset-0 m-auto size-14 text-yellow-400" />}
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {role && <p className="mb-3 break-words font-mono text-xs text-yellow-300">{role}</p>}
        <Heading className="text-xl font-bold tracking-tight text-white sm:text-2xl">
          <Link href={href} className="break-words after:absolute after:inset-0 focus-visible:underline">{project.title}</Link>
        </Heading>
        <p className="mb-6 mt-3 line-clamp-3 break-words leading-relaxed text-zinc-400">{project.contribution || project.description}</p>
        <div className="mt-auto flex flex-wrap gap-2">
          {project.techStack.slice(0, 3).map(tech => <span key={tech} className="stack-tag">{tech}</span>)}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm font-semibold">
          <span className="inline-flex items-center gap-2 text-yellow-400">View project <ArrowRight size={16} /></span>
          {project.liveUrl && <a href={project.liveUrl} aria-label={"Visit " + project.title} target="_blank" rel="noopener noreferrer"
            className="relative inline-flex min-h-9 items-center gap-1 text-zinc-300 hover:text-white">Live site <ArrowUpRight size={16} /></a>}
        </div>
      </div>
    </article>
  );
}

export function FeaturedProjects({ projects }: { projects: PublicProject[] }) {
  return (
    <section className="portfolio-width home-section" id="work">
      <div className="section-heading">
        <h2>Selected work<span>.</span></h2>
        <Link className="text-link" href="/projects">All projects <ArrowRight size={18} /></Link>
      </div>
      {projects.length ? <WorkStrip>{projects.map(project => <ProjectCard project={project} key={project.id} />)}</WorkStrip>
        : <Link className="text-zinc-300 underline" href="/projects">Browse the project archive</Link>}
    </section>
  );
}
