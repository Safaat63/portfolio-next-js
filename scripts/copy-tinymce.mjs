import { cpSync, existsSync, mkdirSync, rmSync } from "fs";
import { resolve } from "path";

const src = resolve("node_modules/tinymce");
const dest = resolve("public/tinymce");

if (!existsSync(src)) {
  console.warn("[tinymce] package not found in node_modules, skipping asset copy");
  process.exit(0);
}

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

const items = [
  "tinymce.min.js",
  "skins",
  "plugins",
  "themes",
  "models",
  "icons",
  "license.md",
];

for (const item of items) {
  const from = resolve(src, item);
  if (existsSync(from)) cpSync(from, resolve(dest, item), { recursive: true });
}

console.log("[tinymce] assets copied to public/tinymce");
