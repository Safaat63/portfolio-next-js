import { Plus, ArrowRight } from "lucide-react";
import Link from "next/link";

const services = [
  {
    title: "Websites & publishing",
    text: "I turn designs into responsive sites for businesses, professionals, communities and publishers. I build editing tools so teams can update their own content.",
    tools: ["Next.js", "TypeScript", "Tailwind CSS", "Cloudinary"],
  },
  {
    title: "Applications & dashboards",
    text: "I build web applications with sign-in, data entry, search and reporting. I connect interfaces to APIs and databases and handle loading, empty and error states.",
    tools: ["React", "NextAuth", "Node.js", "PostgreSQL"],
  },
  {
    title: "Design systems & interaction",
    text: "I translate Figma designs into reusable components, document how they behave at different widths and test navigation with touch and keyboard controls.",
    tools: ["Figma", "React", "Framer Motion"],
  },
  {
    title: "Performance & deployment",
    text: "I review page loading, optimize images and set up repeatable builds and deployments for Next.js projects.",
    tools: ["Docker", "GitHub Actions", "Dokploy", "Neon DB"],
  },
];

export function TechStack() {
  return (
    <section className="portfolio-width home-section grid items-start gap-8 lg:grid-cols-[2fr_3fr]" id="services">
      <div className="section-heading !mb-0 !block">
        <h2>What I do<span>.</span></h2>
        <p className="my-5 max-w-md text-lg leading-relaxed text-zinc-400">
          I’m Safaat Munazat, also spelled Safaat Munajat. At MiftahCoding, I build websites from scratch and join existing teams to develop specific features.
        </p>
        <Link className="text-link" href="/about">More about me <ArrowRight size={18} /></Link>
      </div>
      <div className="divide-y divide-white/10 border-y border-white/10">
        {services.map(service => (
          <details key={service.title} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-5 text-lg font-semibold text-zinc-100 hover:text-yellow-300 sm:text-xl [&::-webkit-details-marker]:hidden">
              {service.title}
              <Plus size={20} className="shrink-0 text-yellow-400 transition-transform group-open:rotate-45" />
            </summary>
            <p className="max-w-[64ch] leading-relaxed text-zinc-300">{service.text}</p>
            <div className="flex flex-wrap gap-2 py-5">{service.tools.map(tool => <span key={tool} className="stack-tag">{tool}</span>)}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
