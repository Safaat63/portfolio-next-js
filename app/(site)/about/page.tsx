import { pageMetadata, person } from "@/lib/site";
import { User, GraduationCap, Briefcase } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Timeline, type Milestone } from "@/components/Timeline";
import { SkillSlider, type Skill } from "@/components/SkillSlider";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const profileTitle = `${person.alternateName} (${person.name}) — Frontend Developer`;
export const metadata = {
  ...pageMetadata("/about", profileTitle,
    `Meet ${person.alternateName}, also known as ${person.name}. Explore my frontend development experience with React, Next.js and TypeScript in Bangladesh.`),
  title: { absolute: profileTitle },
};

const profile = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: person.url,
  mainEntity: person,
};

const milestones: Milestone[] = [
  {
    year: "2024",
    title: "The Portfolio Is Born",
    description:
      "Launched my portfolio as a digital ecosystem: a content hub and admin suite built on a serverless stack.",
    icon: "rocket",
  },
  {
    year: "2025",
    title: "Nexus Admin Ecosystem",
    description:
      "Shipped a unified glassmorphic control plane with messaging, content pipelines, and cloud media workflows.",
    icon: "code",
  },
  {
    year: "2026",
    title: "Client Projects & Recognition",
    description:
      "Delivered production web experiences for clients, focused on performance budgets and accessible design systems.",
    icon: "award",
  },
  {
    year: "Now",
    title: "Building the Next Chapter",
    description:
      "Exploring realtime collaboration, edge rendering, and AI-assisted design tooling for the open web.",
    icon: "globe",
  },
];

const skills: Skill[] = [
  {
    name: "React / Next.js",
    level: 95,
    blurb: "Server components, streaming, and app router architecture.",
  },
  {
    name: "TypeScript",
    level: 92,
    blurb: "Strict typing, generics, and type-safe server actions.",
  },
  {
    name: "Tailwind CSS",
    level: 94,
    blurb: "Design tokens, glassmorphic systems, and responsive layouts.",
  },
  {
    name: "PostgreSQL / Neon",
    level: 86,
    blurb: "Serverless Postgres, raw SQL, and data modeling.",
  },
  {
    name: "Motion & Interaction",
    level: 88,
    blurb: "Framer Motion page transitions and micro-interactions.",
  },
  {
    name: "Cloud & Email",
    level: 82,
    blurb: "Cloudinary media pipelines and Resend transactional email.",
  },
];

export default async function AboutPage() {
  const [projectRows] = await Promise.all([
    sql`SELECT count(*)::int AS count FROM projects`,
  ]);
  const projectCount = projectRows[0]?.count ?? 0;

  return (
    <div className="portfolio-width pb-16 pt-28 sm:pt-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profile).replace(/</g, "\\u003c") }} />
      <div className="mb-14 text-center">
        <span className="code-tag">&lt;about-me /&gt;</span>
        <h1 className="mt-3 text-4xl font-extrabold text-white sm:text-5xl">
          About <span className="text-yellow-400">Safaat Munazat</span>
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <GlassCard className="p-6 lg:col-span-2">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-yellow-400/20 bg-yellow-400/10 text-yellow-400">
              <User className="h-5 w-5" />
            </span>
            <h2 className="text-xl font-semibold text-white">Who I Am</h2>
          </div>
          <p className="mt-4 leading-relaxed text-zinc-300">
            I’m {person.name}, a frontend developer based in Bangladesh. I also spell my name {person.alternateName}. I work remotely with clients and teams worldwide through MiftahCoding.
          </p>
          <p className="mt-4 leading-relaxed text-zinc-400">
            I build responsive websites and web applications with React, Next.js and TypeScript. I can take a design from Figma to a working site or join an existing team to build a specific feature.
          </p>
          <p className="mt-4 leading-relaxed text-zinc-400">
            My portfolio includes {projectCount} projects. Each project describes my role so you can see which parts I worked on.
          </p>
        </GlassCard>

        <div className="flex flex-col gap-6">
          <GlassCard className="p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-yellow-400/20 bg-yellow-400/10 text-yellow-400">
                <GraduationCap className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-semibold text-white">Focus Areas</h2>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-zinc-300">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-yellow-400" />
                Frontend Architecture
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-yellow-400" />
                Design Systems & UI Engineering
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-yellow-400" />
                Full-Stack Product Work
              </li>
            </ul>
          </GlassCard>

          <GlassCard className="p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-yellow-400/20 bg-yellow-400/10 text-yellow-400">
                <Briefcase className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-semibold text-white">Currently</h2>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">
              Open to freelance projects and full-time frontend engineering
              roles. Let&apos;s build something worth shipping.
            </p>
          </GlassCard>
        </div>
      </div>

      <section className="mt-20">
        <div className="mb-10 text-center">
          <span className="code-tag">&lt;journey /&gt;</span>
          <h2 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
            Milestone <span className="text-yellow-400">Timeline</span>
          </h2>
        </div>
        <Timeline milestones={milestones} />
      </section>

      <section className="mt-20">
        <div className="mb-10 text-center">
          <span className="code-tag">&lt;skills /&gt;</span>
          <h2 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
            Mastery <span className="text-yellow-400">Levels</span>
          </h2>
        </div>
        <SkillSlider skills={skills} />
      </section>
    </div>
  );
}
