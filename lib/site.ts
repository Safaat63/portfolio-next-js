import type { Metadata } from "next";
import { snippet, type Seo } from "./seo";

export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://safaat.miftahcoding.com").origin;
export const siteName = "Safaat Munazat";
export const profiles = {
  github: "https://github.com/Safaat63",
  linkedin: "https://www.linkedin.com/in/safaat-munajat/",
};
export const person = {
  alternateName: "Safaat Munajat",
  "@type": "Person", "@id": siteUrl + "/#person", name: siteName, url: siteUrl + "/about",
  jobTitle: "Frontend Developer",
  worksFor: { "@type": "Organization", name: "MiftahCoding" },
  sameAs: Object.values(profiles),
  knowsAbout: ["React", "Next.js", "TypeScript", "Frontend development"],
};

export function socialImage(image?: string | null) {
  if (image) {
    try {
      const url = new URL(image, siteUrl);
      if (["https:", "http:"].includes(url.protocol)) return url.href;
    } catch { /* Use the portfolio card for malformed legacy URLs. */ }
  }
  return siteUrl + "/social.png";
}

export function pageMetadata(path: string, name: string, summary: string, image?: string | null, seo?: Seo): Metadata {
  const url = new URL(path, siteUrl);
  const { title, description } = snippet(name, summary, seo);
  const images = [{ url: socialImage(image), alt: seo?.alt || (image ? name : siteName + " — Frontend Developer") }];
  return {
    title: seo?.title ? { absolute: title } : title, description,
    alternates: { canonical: url },
    openGraph: { url, siteName, title, description, images, type: "website" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
