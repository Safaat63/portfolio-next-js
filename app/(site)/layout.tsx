import { Consent } from "@/components/analytics/Consent";
import { auth } from "@/auth";
import "./portfolio.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const adminUntil = session?.user?.id && session.user.role === "ADMIN" ? Date.parse(session.expires) : 0;
  return (
    <div className="public-site relative z-10 flex min-h-screen flex-col">
      <Navbar adminUntil={adminUntil || 0} />
      <main className="flex-1">{children}</main>
      <Footer />
      <Consent />
    </div>
  );
}
