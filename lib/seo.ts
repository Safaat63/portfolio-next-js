export type Seo = { title: string; description: string; keyword: string; alt: string };
export const emptySeo: Seo = { title: "", description: "", keyword: "", alt: "" };
export type Suggestion = { title: string; path: string };

export function readSeo(value: unknown): Seo {
  const result = { ...emptySeo };
  if (value && typeof value === "object") {
    for (const key of Object.keys(result) as (keyof Seo)[]) {
      const text = (value as Partial<Seo>)[key];
      if (typeof text === "string") result[key] = text.trim();
    }
  }
  return result;
}

export function snippet(title: string, description: string, seo?: Seo) {
  return {
    title: seo?.title.trim() || title.trim(),
    description: seo?.description.trim() || description.trim() || title.trim(),
  };
}
