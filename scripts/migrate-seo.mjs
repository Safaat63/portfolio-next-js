import { readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL to the target database before running the SEO migration.");
const migration = await readFile(new URL("./seo-migration.sql", import.meta.url), "utf8");
const db = postgres(url, { max: 1, connect_timeout: 10 });
try {
  await db.unsafe(migration);
  console.log("SEO columns are ready.");
} finally {
  await db.end();
}
