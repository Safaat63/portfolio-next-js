import { ContentSchema } from "@/components/ContentSchema";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ProjectPreview } from "@/components/ProjectPreview";
import { contributionLabel } from "@/lib/contributions";
import { findProject, projectPath } from "@/lib/publicProjects";
import { pageMetadata } from "@/lib/site";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const project = await findProject((await params).slug);
  if (!project) return { title: "Project not found" };
  return pageMetadata(projectPath(project.slug), project.title, project.description || project.title, project.imageUrl, project.seo);
}

export default async function ProjectPage({ params }: Props) {
  const project = await findProject((await params).slug);
  if (!project) notFound();
  const role = contributionLabel(project);
  const overview = project.content.trim();
  return (
    <article className="portfolio-width pb-20 pt-28 sm:pt-36">
      <ContentSchema item={project} />
      <Link className="text-link mb-7" href="/projects"><ArrowLeft size={18} /> All projects</Link>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)] xl:gap-16">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          {role && <p className="mb-4 break-words font-mono text-sm text-yellow-300">{role}</p>}
          <h1 className="break-words text-[clamp(2rem,3.6vw,3.75rem)] font-extrabold leading-[1.1] tracking-tight">{project.title}</h1>
          <p className="mt-5 break-words text-lg leading-relaxed text-zinc-300">{project.description}</p>
          {project.contribution && <section className="mt-7">
            <h2 className="mb-2 font-semibold text-white">My contribution</h2>
            <p className="whitespace-pre-line break-words leading-relaxed text-zinc-300">{project.contribution}</p>
          </section>}
          {project.techStack.length > 0 && <ul className="mt-6 flex flex-wrap gap-2">
            {project.techStack.map(tech => <li className="stack-tag" key={tech}>{tech}</li>)}
          </ul>}
          {project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="btn-primary mt-8">
            Visit live site <ArrowUpRight size={18} />
          </a>}
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {project.imageUrl && <ProjectPreview title={project.seo?.alt || project.title + " website preview"} desktop={project.imageUrl} phone={project.phoneImage} />}
          {overview && overview !== project.description.trim() && <section className="mt-9 max-w-[72ch]">
            <h2 className="mb-4 text-2xl font-bold">Project overview</h2>
            <p className="whitespace-pre-wrap break-words text-lg leading-relaxed text-zinc-300">{overview}</p>
          </section>}
        </div>
      </div>
    </article>
  );
}
