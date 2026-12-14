"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  FolderKanban,
  FileText,
  Inbox,
  LogOut,
} from "lucide-react";
import { logoutAction } from "@/app/actions";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/blogs", label: "Blog", icon: FileText },
  { href: "/admin/messages", label: "Messages", icon: Inbox },
];

export function AdminSidebar({ userName, userEmail }: { userName: string; userEmail: string }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  return (
    <>
      <aside className="glass mb-3 hidden max-h-[calc(100%-0.75rem)] w-52 shrink-0 self-start overflow-y-auto overscroll-contain p-3 md:block lg:w-64 lg:p-4">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-2 pb-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-yellow-400 text-zinc-950">
            <Image
              src="/Three-Bodies-Problem.png"
              alt="Safaat Munazat"
              width={20}
              height={20}
              className="h-5 w-5"
            />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{userName}</p>
            <p className="truncate text-xs font-mono text-zinc-500">{userEmail}</p>
          </div>
        </div>

        <nav className="mt-4 flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                isActive(item.href)
                  ? "border border-yellow-400/40 bg-yellow-400/10 text-yellow-300 font-semibold"
                  : "text-zinc-400 hover:bg-white/5 hover:text-white"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>

        <form action={logoutAction} className="mt-6 border-t border-white/10 pt-4">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 transition-all duration-200 hover:bg-rose-400/10 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </form>
      </aside>

      <div className="shrink-0 md:hidden">
        <div className="glass flex items-center justify-between gap-1 p-1.5">
          <div className="hidden min-w-0 items-center gap-1.5 px-1 min-[480px]:flex">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-yellow-400 text-zinc-950">
              <Image
                src="/Three-Bodies-Problem.png"
                alt="Safaat Munazat"
                width={16}
                height={16}
                className="h-4 w-4"
              />
            </span>
            <span className="truncate text-xs font-semibold text-white">{userName}</span>
          </div>
          <nav className="flex min-w-0 flex-1 items-center justify-evenly gap-1 overflow-x-auto min-[480px]:flex-none">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition-all duration-200",
                  isActive(item.href)
                    ? "border-yellow-400/40 bg-yellow-400/10 text-yellow-300"
                    : "border-white/10 bg-white/5 text-zinc-400"
                )}
              >
                <item.icon className="h-4 w-4" />
              </Link>
            ))}
          </nav>
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Sign Out"
              title="Sign Out"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
