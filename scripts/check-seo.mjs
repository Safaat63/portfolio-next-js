// Run against a local or deployed build. Only request known public pages.
import { parse } from "parse5";

const base = new URL(process.argv[2] || "http://localhost:3000");
const issues = [];
const pages = new Map();
const links = [];
const titles = new Set();
const descriptions = new Set();
const report = (path, message) => issues.push(path+" — "+message);
const get = path => fetch(new URL(path,base), { signal: AbortSignal.timeout(30000), redirect: "manual" });
const sitemap = await get("/sitemap.xml");
const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]));
if (!sitemap.ok || !urls.length) throw Error("Sitemap unavailable or empty");
const origin = urls[0].origin;
const robots = await get("/robots.txt");
if (!robots.ok || !(await robots.text()).includes(origin+"/sitemap.xml")) report("/robots.txt","Missing sitemap reference");
for (const url of urls) {
  const path = url.pathname;
  if (url.origin !== origin || /^\/(admin|api)(\/|$)/.test(path) || pages.has(path)) {
    report(path,"Unexpected sitemap entry");
    continue;
  }
  const response = await get(path);
  if (!response.ok) { report(path,"HTTP "+response.status); continue; }
  const ids = new Set();
  pages.set(path,ids);
  const nodes = [];
  function walk(node) {
    if (node.tagName) {
      const a = Object.fromEntries(node.attrs.map(({name,value}) => [name,value]));
      if (a.id) ids.add(a.id);
      nodes.push({ tag:node.tagName, a, text:node.childNodes[0]?.value });
    }
    node.childNodes?.forEach(walk);
  }
  walk(parse(await response.text()));
  const meta = name => nodes.find(n => n.tag==="meta" && (n.a.name===name || n.a.property===name))?.a.content;
  const canonical = nodes.find(n=>n.a.rel==="canonical")?.a.href;
  if (!canonical || new URL(canonical).href!==url.href) report(path,"Canonical mismatch");
  if (/noindex/i.test(meta("robots") || "")) report(path,"Indexing disabled");
  if (nodes.filter(n=>n.tag==="h1").length!==1) report(path,"Expected one H1");
  if (!meta("og:image")) report(path,"Missing social image");
  for (const [label,value,set] of [["title",nodes.find(n=>n.tag==="title")?.text,titles],["description",meta("description"),descriptions]]) {
    if (!value || set.has(value)) report(path,"Missing or duplicate "+label);
    set.add(value);
  }
  const types = [];
  for (const {tag,a,text} of nodes) {
    if (tag==="script" && a.type==="application/ld+json") {
      const data = JSON.parse(text);
      types.push(...(data["@graph"] || [data]).map(node=>node["@type"]));
    }
    if (tag==="img" && a.alt===undefined) report(path,"Missing alt attribute");
    if (tag==="a" && a.href) {
      try {
        const dest = new URL(a.href,url);
        if ([origin,base.origin].includes(dest.origin)) links.push({path,dest});
      } catch { report(path,"Malformed link"); }
    }
  }
  const expected = path==="/" ? ["Person","WebSite"] : /^\/(blog|projects)\//.test(path) ?
    ["BreadcrumbList",path.startsWith("/blog/") ? "BlogPosting" : "CreativeWork"] : [];
  for (const type of expected) if (!types.includes(type)) report(path,"Missing "+type);
}
for (const {path,dest} of links) {
  const target = dest.pathname.replace(/\/$/,"") || "/";
  const ids = pages.get(target);
  if (!ids && !/\.\w+$/.test(target)) report(path,"Unlisted internal link "+target);
  if (ids && dest.hash && !ids.has(decodeURIComponent(dest.hash.slice(1)))) report(path,"Missing target "+target+dest.hash);
}
console.log(pages.size+" pages, "+links.length+" internal links, "+issues.length+" findings");
issues.forEach(issue => console.warn(issue));
if (issues.length) process.exitCode = 1;
