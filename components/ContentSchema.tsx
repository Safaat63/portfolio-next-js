import { person, siteUrl, socialImage } from "@/lib/site";
import type { Blog, Project } from "@/lib/types";

export function ContentSchema({ item }: { item: Blog | Omit<Project, "githubUrl"> }) {
  const article = "excerpt" in item;
  const section = article ? "Blog" : "Projects";
  const parent = siteUrl + "/" + section.toLowerCase();
  const url = parent + "/" + encodeURIComponent(item.slug);
  const image = article ? item.coverImage : item.imageUrl;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      person,
      {
        "@type": article ? "BlogPosting" : "CreativeWork",
        "@id": url + "#content", url, mainEntityOfPage: url, name: item.title,
        headline: item.title, description: item.seo?.description || (article ? item.excerpt : item.description),
        author: { "@id": person["@id"] }, inLanguage: "en",
        image: image ? socialImage(image) : undefined,
        datePublished: (article && item.publishedAt) || item.createdAt || undefined,
        dateModified: item.updatedAt || undefined,
        keywords: article ? item.tags : item.techStack,
      },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl + "/" },
        { "@type": "ListItem", position: 2, name: section, item: parent },
        { "@type": "ListItem", position: 3, name: item.title, item: url },
      ] },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
