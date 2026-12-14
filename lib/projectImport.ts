import { lookup } from "node:dns/promises";
import { get as httpGet } from "node:http";
import { get as httpsGet } from "node:https";
import ipaddr from "ipaddr.js";
import { parse, type DefaultTreeAdapterMap } from "parse5";

function allowed(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password &&
    !url.port && !/(^|\.)(localhost|internal|local)\.?$/i.test(host) &&
    (!ipaddr.isValid(host) || ipaddr.process(host).range() === "unicast");
}

// Connect to the address we validated, including after a redirect.
async function readPage(url: URL, signal: AbortSignal, redirects = 0): Promise<{ html: string; url: URL }> {
  if (!allowed(url) || redirects > 4) throw new Error("Unsupported destination");
  const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true });
  if (!addresses.length || addresses.some(a => ipaddr.process(a.address).range() !== "unicast")) {
    throw new Error("Public sites only");
  }
  const address = addresses.find(a => a.family === 4) ?? addresses[0];
  const get = url.protocol === "https:" ? httpsGet : httpGet;
  const response = await new Promise<import("node:http").IncomingMessage>((resolve, reject) => {
    get(url, {
      signal, agent: false, family: address.family,
      lookup: (_host, _options, callback) => callback(null, address.address, address.family),
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "PortfolioPreviewBot/1.0" },
    }, resolve).on("error", reject);
  });
  const status = response.statusCode ?? 0;
  const redirect = response.headers.location;
  if (redirect && [301, 302, 303, 307, 308].includes(status)) {
    response.destroy();
    return readPage(new URL(redirect, url), signal, redirects + 1);
  }
  if (status !== 200 || !/^(text\/html|application\/xhtml\+xml)/i.test(response.headers["content-type"] ?? "")) {
    response.destroy();
    throw new Error("HTML unavailable");
  }
  const chunks: Buffer[] = [];
  let remaining = 1_000_000;
  for await (const chunk of response) {
    chunks.push(chunk.subarray(0, remaining));
    remaining -= chunk.length;
    if (remaining <= 0) break;
  }
  return { html: Buffer.concat(chunks).toString("utf8"), url };
}

type Node = DefaultTreeAdapterMap["node"];
function textOf(node: Node) {
  let result = "";
  const stack = [node];
  while (stack.length) {
    const item = stack.pop()!;
    if ("value" in item) result += item.value;
    if ("childNodes" in item) stack.push(...item.childNodes.slice().reverse());
  }
  return result.replace(/\s+/g, " ").trim();
}

export function projectDetails(html: string, url: URL) {
  const meta = new Map<string, string>();
  const tools = new Set<string>();
  const headings = new Set<string>();
  let title = "", heading = "", intro = "", image = "", githubUrl = "";
  const stack: Node[] = [parse(html)];
  while (stack.length) {
    const node = stack.pop()!;
    if ("childNodes" in node) stack.push(...node.childNodes.slice().reverse());
    if (!("tagName" in node)) continue;
    const attr = (name: string) => node.attrs.find(a => a.name === name)?.value.trim() ?? "";
    const tag = node.tagName;
    if (tag === "meta") {
      const key = (attr("property") || attr("name")).toLowerCase();
      if (key && attr("content") && !meta.has(key)) meta.set(key, attr("content"));
    }
    if (tag === "title" && !title) title = textOf(node);
    if (tag === "h1" && !heading) heading = textOf(node);
    if (tag === "h2" && headings.size < 5) {
      const text = textOf(node);
      if (text && text.length <= 95) headings.add(text);
    }
    if (tag === "p" && !intro) {
      const text = textOf(node);
      if (text.length >= 50 && !/cookie|privacy policy/i.test(text)) intro = text;
    }
    if (tag === "link" && attr("rel") === "image_src") image = attr("href");
    if (tag === "a" && !githubUrl && /^(view |see )?(source( code)?|github( repo(sitory)?)?|view on github)$/i.test(textOf(node))) {
      const repo = attr("href").match(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/i);
      if (repo) githubUrl = repo[0];
    }
    if (tag === "script" || tag === "link") {
      const src = attr("src") || attr("href");
      if (src.includes("/_next/static/")) { tools.add("Next.js"); tools.add("React"); }
      if (src.includes("/_nuxt/")) { tools.add("Nuxt"); tools.add("Vue.js"); }
      if (src.includes("/wp-content/")) tools.add("WordPress");
    }
  }
  const generator = meta.get("generator") ?? "";
  for (const name of ["WordPress", "Webflow", "Shopify", "Wix", "Gatsby", "Astro", "Squarespace"]) {
    if (generator.toLowerCase().startsWith(name.toLowerCase())) tools.add(name);
  }
  const first = (...keys: string[]) => keys.map(key => meta.get(key)).find(Boolean) ?? "";
  const projectTitle = first("og:site_name", "application-name", "og:title", "twitter:title") || title || heading || url.hostname;
  const description = first("description", "og:description", "twitter:description") || intro;
  headings.delete(projectTitle);
  const raw = first("og:image:secure_url", "og:image:url", "og:image", "twitter:image", "twitter:image:src") || image;
  const preview = raw && URL.canParse(raw, url) ? new URL(raw, url) : null;
  return {
    title: projectTitle.slice(0, 200),
    description: description.slice(0, 1000),
    content: headings.size ? "Website sections\n" + Array.from(headings, h => "- " + h).join("\n") : description.slice(0, 1000),
    techStack: [...tools].join(", "),
    imageUrl: preview && allowed(preview) ? preview.href : "",
    githubUrl,
  };
}

export async function importProject(url: string) {
  const page = await readPage(new URL(url), AbortSignal.timeout(9000));
  return projectDetails(page.html, page.url);
}
