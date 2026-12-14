// Only use a captured preview for the matching live site.
const captures = new Map([
  ["drzobairrheuma.com", "dr-s-m-zobair-hossain"],
  ["erp.miftahcoding.com", "erp-miftahcoding"],
  ["silm.qarabic.app", "silm-magazine"],
  ["abuhammadshahid.com", "abu-hammad-shahid"],
]);

// Respect replacement covers uploaded through the project editor.
const originalCovers = new Set([
  "/opengraph-image", "/social-image",
  "/dhmk5gejq/image/upload/v1796160903/portfolio/digectuudcfs2m6khwhz.png",
  "/dhmk5gejq/image/upload/v1792864719/portfolio/sijdaz1bgniplhfj6ohk.png",
]);

function website(value: string | null) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
  return url;
}

export function previewImages(liveUrl: string | null, imageUrl: string | null) {
  const live = website(liveUrl);
  const cover = website(imageUrl);
  const capture = (!cover || originalCovers.has(cover.pathname)) && live?.pathname === "/" && captures.get(live.hostname.replace(/^www\./, ""));
  return {
    liveUrl: live?.href ?? null,
    imageUrl: capture ? "/work/" + capture + ".webp" : cover?.href ?? null,
    phoneImage: capture ? "/work/" + capture + "-mobile.webp" : undefined,
  };
}
