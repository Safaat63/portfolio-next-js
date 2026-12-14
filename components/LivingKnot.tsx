"use client";

import { useEffect, useRef } from "react";

export function LivingKnot() {
  const toggle = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | undefined;
    let visible = false;
    let generation = 0;
    function reset() {
      generation++;
      stop?.();
      stop = undefined;
    }
    function update() {
      reset();
      if (motion.matches || !visible) return;
      const request = generation;
      import("./heroRenderer").then(({ animate }) => {
        if (request === generation && toggle.current) stop = animate(canvas, toggle.current);
      }).catch(() => { /* Keep the server-rendered globe if the chunk fails. */ });
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        visible = true;
        observer.disconnect();
        update();
      }
    });
    function lost(event: Event) { event.preventDefault(); reset(); }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", update);
    observer.observe(canvas);
    motion.addEventListener("change", update);
    return () => {
      observer.disconnect();
      reset();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", update);
      motion.removeEventListener("change", update);
    };
  }, []);
  return (
    <>
      <canvas ref={ref} aria-hidden="true" />
      <button ref={toggle} type="button" className="art-switch" aria-label="Switch animation" title="Switch animation">
        <span>Next →</span>
      </button>
    </>
  );
}
