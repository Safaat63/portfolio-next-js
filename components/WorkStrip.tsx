"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

export function WorkStrip({ children, item = "project" }: { item?: "article" | "project"; children: React.ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const el = list.current!;
    const update = () => setEdges({
      start: el.scrollLeft < 2,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
    });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => { observer.disconnect(); el.removeEventListener("scroll", update); };
  }, []);
  function move(direction: number) {
    const el = list.current!;
    const step = el.children[1]?.getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;
    if (step) el.scrollBy({ left: direction * step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return (
    <div>
      <div ref={list} className="work-strip no-scrollbar" role="group" aria-label={"Featured " + item + "s"}>{children}</div>
      {!(edges.start && edges.end) && (
        <div className="mt-4 flex items-center justify-between lg:hidden">
          <span className="text-sm text-zinc-400">Swipe or use the arrows</span>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost size-11 !p-0" disabled={edges.start} onClick={() => move(-1)} aria-label={"Previous " + item}><ArrowLeft size={18} /></button>
            <button type="button" className="btn-ghost size-11 !p-0" disabled={edges.end} onClick={() => move(1)} aria-label={"Next " + item}><ArrowRight size={18} /></button>
          </div>
        </div>
      )}
    </div>
  );
}
