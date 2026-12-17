import { siteUrl } from "@/lib/site";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import "./globals.css";
import { Providers } from "./providers";
import { AmbientBackground } from "@/components/AmbientBackground";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  preload: false,
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});



export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: process.env.BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
      : undefined,
  },
  title: {
    default: "Safaat Munazat — React & Next.js Frontend Developer",
    template: "%s | Safaat Munazat",
  },
  description:
    "Safaat Munazat builds responsive websites and web apps with React, Next.js and TypeScript for remote teams worldwide.",
  keywords: [
    "Frontend Developer",
    "Safaat Munazat",
    "Next.js",
    "React",
    "TypeScript",
    "Tailwind CSS",
    "Portfolio",
  ],
  authors: [{ name: "Safaat Munazat", url: siteUrl }],
  creator: "Safaat Munazat",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Safaat Munazat",
    title: "Safaat Munazat — React & Next.js Frontend Developer",
    description:
      "Safaat Munazat builds responsive websites and web apps with React, Next.js and TypeScript for remote teams worldwide.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Safaat Munazat — React & Next.js Frontend Developer",
    description:
      "Safaat Munazat builds responsive websites and web apps with React, Next.js and TypeScript for remote teams worldwide.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" type="image/png" sizes="96x96" href="/icon1.png?portfolio=e6be27715d" />
        <meta name="apple-mobile-web-app-title" content="Safaat Munazat" />
      </head>
      <body
        suppressHydrationWarning
        className={`${inter.variable} ${jetbrainsMono.variable} min-h-screen font-sans antialiased`}
      >
        <Providers>
          <AmbientBackground />
          {children}
        </Providers>
      </body>
    </html>
  );
}
