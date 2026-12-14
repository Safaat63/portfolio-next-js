import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/admin/login");
  }

  return (
    <div className="relative z-10 mx-auto flex h-dvh max-w-[1600px] flex-col gap-3 overflow-hidden px-3 pt-3 sm:px-6 md:gap-5 md:pt-6 [@media(max-height:540px)]:gap-2 [@media(max-height:540px)]:pt-2">
      <header className="flex shrink-0 items-center justify-between">
        <div>
          <p className="font-mono text-sm text-teal-300 [@media(max-height:540px)]:hidden">&lt;admin /&gt;</p>
          <h1 className="text-xl font-bold text-white sm:text-3xl [@media(max-height:540px)]:text-xl">
            Control <span className="text-gradient">Center</span>
          </h1>
        </div>
        <Link href="/" className="btn-ghost !px-3 !py-2 text-sm">
          View Site
        </Link>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row md:gap-5">
        <AdminSidebar
          userName={session.user.name ?? "Admin"}
          userEmail={session.user.email ?? ""}
        />
        {children}
      </div>
    </div>
  );
}
