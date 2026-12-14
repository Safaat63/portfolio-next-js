"use client";

import { useEffect, useRef, useState } from "react";

export function ArticleContents() {
  const aside = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [sections, setSections] = useState<HTMLElement[]>([]);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const body = aside.current?.closest("article")?.querySelector(".prose-blog");
    if (!body) return;
    const headings = Array.from(body.querySelectorAll<HTMLElement>("h1,h2,h3"))
      .filter((el) => el.textContent?.trim() && !el.closest("pre"));
    const ids = new Set<string>();
    headings.forEach((el, i) => {
      if (!el.id || ids.has(el.id)) {
        let id = "section-" + (i + 1);
        while (document.getElementById(id)) id += "-1";
        el.id = id;
      }
      ids.add(el.id);
    });
    setSections(headings);

    function track() {
      const line = Math.max(100, window.innerHeight * 0.2);
      let index = headings.length - 1;
      if (window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 2) {
        while (index > 0 && headings[index].getBoundingClientRect().top > line) index--;
      }
      setActive(index);
    }

    track();
    const observer = new ResizeObserver(track);
    observer.observe(body);
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("resize", track);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", track);
      window.removeEventListener("resize", track);
    };
  }, []);

  useEffect(() => {
    const list = nav.current;
    const link = list?.children[active];
    if (!list || !link) return;
    const bounds = list.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > bounds.bottom) {
      list.scrollTop += item.top - bounds.top - (bounds.height - item.height) / 2;
    }
  }, [active, sections]);

  return (
    <aside ref={aside} className="hidden min-w-0 lg:block">
      {sections.length > 0 && (
        <div className="glass sticky top-28 flex max-h-[calc(100dvh-8.5rem)] flex-col p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            On this page
          </h2>
          <nav ref={nav} aria-label="On this page" className="mt-3 overflow-y-auto overscroll-contain pr-2">
            {sections.map((heading, i) => (
              <a
                key={heading.id}
                href={"#" + encodeURIComponent(heading.id)}
                aria-current={active === i ? "location" : undefined}
                className="block break-words border-l-2 border-white/10 py-1.5 pl-3 text-sm leading-snug text-zinc-400 transition-colors hover:text-yellow-400 aria-[current=location]:border-yellow-400 aria-[current=location]:bg-yellow-400/5 aria-[current=location]:text-yellow-400"
                style={{ paddingLeft: heading.tagName === "H3" ? "1.5rem" : undefined }}
              >
                {heading.textContent}
              </a>
            ))}
          </nav>
        </div>
      )}
    </aside>
  );
}
