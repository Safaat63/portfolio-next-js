import { LivingKnot } from "./LivingKnot";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Clock3, MapPin } from "lucide-react";
import { DhakaTime } from "./DhakaTime";

export function Hero() {
  return (
    <section className="portfolio-width intro" aria-labelledby="intro-heading">
      <div className="relative z-10">
        <p className="inline-flex items-center gap-3 text-sm font-medium text-zinc-300">
          <span className="size-2 rounded-full bg-emerald-400 ring-4 ring-emerald-400/10" />
          Available for remote work worldwide
        </p>
        <h1 id="intro-heading" className="mt-6 font-extrabold tracking-[-.055em] text-white">
          Safaat Munazat<span className="text-yellow-400">.</span>
          <span className="mt-2 block text-[.77em] font-semibold tracking-[-.045em] text-yellow-400">Frontend Developer</span>
        </h1>
        <p className="mt-6 max-w-[53ch] text-[clamp(1rem,1.3vw,1.24rem)] leading-relaxed text-zinc-300">
          I build responsive websites, web apps and design systems with React, Next.js and TypeScript. I work with teams from the first design to deployment.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="#work" className="btn-primary">View my work <ArrowDown size={17} /></Link>
          <Link href="/contact" className="btn-ghost">Let’s talk <ArrowUpRight size={17} /></Link>
        </div>
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-zinc-400">
          <span className="inline-flex items-center gap-2"><MapPin size={16} /> Bangladesh</span>
          <span className="inline-flex items-center gap-2"><Clock3 size={16} /><DhakaTime /></span>
        </div>
      </div>
      <div className="intro-art">
        <LivingKnot />
        <picture className="block w-full">
          <source media="(max-width: 719px)" srcSet="/globe-small.webp" />
          <Image src="/globe.webp" alt="" width={1206} height={864} loading="eager" fetchPriority="high" quality={60}
            sizes="(max-width: 1756px) 42vw, 735px" />
        </picture>
      </div>
    </section>
  );
}
