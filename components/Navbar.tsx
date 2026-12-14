"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight, LayoutDashboard } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  ["/", "Home"], ["/projects", "Projects"], ["/#services", "Services"],
  ["/about", "About"], ["/blog", "Blog"], ["/contact", "Contact"],
];

export function Navbar({ adminUntil }: { adminUntil: number }) {
  const [expires, setExpires] = useState(adminUntil);
  const isAdmin = expires > 0;
  useEffect(() => setExpires(adminUntil), [adminUntil]);
  useEffect(() => {
    if (!expires) return;
    let timer: number;
    function checkExpiry() {
      const remaining = expires - Date.now();
      if (remaining <= 0) setExpires(0);
      else timer = window.setTimeout(checkExpiry, Math.min(remaining, 2_147_483_647));
    }
    checkExpiry();
    return () => window.clearTimeout(timer);
  }, [expires]);
  useEffect(() => {
    let active: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      active?.abort();
      const controller = new AbortController();
      active = controller;
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const session = await response.json();
        if (!controller.signal.aborted) {
          setExpires(session?.user?.id && session.user.role === "ADMIN" ? Date.parse(session.expires) || 0 : 0);
        }
      } catch {
        // An interrupted request is not proof of sign-out. Keep the last verified expiry.
      }
    }
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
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
        {isAdmin && (
          <Link href="/admin" prefetch={false} aria-label="Admin dashboard" title="Admin dashboard"
            onClick={() => setOpen(false)}
            className="ml-auto inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-yellow-400/30 bg-yellow-400/5 text-sm font-semibold text-yellow-300 transition-colors hover:bg-yellow-400/15 focus-visible:outline focus-visible:outline-yellow-400 min-[900px]:order-last min-[900px]:ml-0 min-[1100px]:px-4">
            <LayoutDashboard size={18} aria-hidden="true" />
            <span className="hidden min-[420px]:inline min-[900px]:hidden min-[1100px]:inline">Admin</span>
          </Link>
        )}
        <button type="button" ref={trigger} className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 min-[900px]:hidden"
          aria-expanded={open} aria-controls="nav-links" aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <div id="nav-links" className={cn("main-links", isAdmin && "admin-present", open && "is-open")}>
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
