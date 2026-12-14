import { readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL to the target database before running the Analytics migration.");
const migration = await readFile(new URL("./analytics-migration.sql", import.meta.url), "utf8");
const db = postgres(url, { max: 1, connect_timeout: 10 });
try {
  await db.unsafe(migration);
  console.log("Analytics tables are ready.");
} finally {
  await db.end();
}
