"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  ["/", "Home"], ["/projects", "Projects"], ["/#services", "Services"],
  ["/about", "About"], ["/blog", "Blog"], ["/contact", "Contact"],
];

export function Navbar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 900px)");
    const close = () => setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close(); trigger.current?.focus(); }
    };
    const outside = (e: Event) => {
      if (!header.current?.contains(e.target as Node)) close();
    };
    desktop.addEventListener("change", close);
    window.addEventListener("keydown", escape);
    window.addEventListener("pointerdown", outside);
    window.addEventListener("focusin", outside);
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("focusin", outside);
    };
  }, [open]);

  return (
    <header ref={header} className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-zinc-950/95 backdrop-blur-lg">
      <nav aria-label="Main" className="portfolio-width flex h-[68px] items-center justify-between gap-4 sm:h-[76px]">
        <Link href="/" className="inline-flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="grid size-9 place-items-center rounded-xl bg-yellow-400">
            <Image src="/Three-Bodies-Problem.png" alt="" width={22} height={22} />
          </span>
          <span className="font-mono text-base font-bold tracking-tight text-white">Safaat<span className="text-yellow-400">Munazat</span></span>
        </Link>
        <button type="button" ref={trigger} className="grid size-11 place-items-center rounded-xl border border-white/15 min-[900px]:hidden"
          aria-expanded={open} aria-controls="nav-links" aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <div id="nav-links" className={cn("main-links", open && "is-open")}>
          {links.map(([href, label]) => {
            const active = path === href || path.startsWith(href + "/");
            return <Link key={href} href={href} aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={href === "/contact" ? "btn-primary" : "px-3 py-3 text-[15px] font-medium text-zinc-300 transition-colors hover:text-yellow-300 aria-[current=page]:text-yellow-400"}>
              {label}{href === "/contact" && <ArrowUpRight size={16} />}
            </Link>;
          })}
        </div>
      </nav>
    </header>
  );
}
