import { Consent } from "@/components/analytics/Consent";
import Link from "next/link";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return <main data-not-found="" className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6">
    <p className="font-mono text-yellow-400">404 · Safaat Munazat</p>
    <h1 className="text-4xl font-bold">Page not found</h1>
    <p className="text-zinc-300">The address may have changed. Try one of these pages.</p>
    <nav className="flex flex-wrap gap-5 text-yellow-400 underline underline-offset-4">
      <Link href="/">Home</Link><Link href="/projects">Projects</Link><Link href="/blog">Blog</Link>
    </nav>
    <Consent missing />
  </main>;
}
