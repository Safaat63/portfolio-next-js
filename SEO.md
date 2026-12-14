# Portfolio SEO

## Before release

- Set NEXT_PUBLIC_SITE_URL to the public HTTPS origin at build time. It defaults to https://safaat.miftahcoding.com. Metadata, previews, structured data and the sitemap use the same origin.
- With DATABASE_URL explicitly set to the intended database, run `npm run db:seo`. This applies only scripts/seo-migration.sql. It adds optional edit and first-publication timestamps and JSON settings. It does not run the sample inserts in schema.sql. The migration is repeatable and uses a three-second lock timeout.
- Existing records fall back to the original creation date when no publication or modification history exists. Unmigrated databases support ordinary saves. Saving custom SEO settings requires the migration.
- Run `npm run seo:check -- http://localhost:3000` with the app running. The audit reads the sitemap, tests listed routes, checks titles, descriptions, headings, canonical URLs, structured data types, indexing directives, image alt attributes, internal page links and fragments. It reports unresolved internal routes for review. It does not request third-party websites or validate external links.
- Benchmark the built homepage with Lighthouse on mobile and desktop. Lab results vary with the machine and content. Field INP needs real interaction data.

## Editing

Open **SEO assistant** beneath the image field in Post settings or in the project editor. The score is a local checklist. It does not predict rankings or change publication status. Title and description overrides affect search and social metadata while keeping the visible heading unchanged. Search engines may rewrite snippets.

Cover alt text describes the actual visible image. The article checklist flags empty inline image descriptions so you can decide which images are decorative. Related links are suggestions from published posts and saved projects. Copy the relevant URL and link it from the article editor. The private focus phrase is excluded from rendered metadata and structured data.

## Content priorities

| Page | Search intent | What to include |
| --- | --- | --- |
| Home | Remote React and Next.js developer | Skills, availability, selected work and how to get in touch |
| About | Safaat Munazat and MiftahCoding | Location, services, experience and consistent public profiles |
| Project | Relevant service, industry and technology | The problem, your contribution, constraints, screenshot and verified outcomes |
| Article | A specific technical question | A direct answer, working examples, references and relevant internal links |

Treat these topics as editorial starting points. No search volume or ranking data was assumed. Keep private code links out of public text. Changing an existing slug also changes its URL, so plan a redirect before renaming indexed pages.
