"use client";

import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { CloudImage } from "./ui/CloudImage";

export function ProjectPreview({ desktop, phone, title }: { desktop: string; phone?: string; title: string }) {
  const [mobile, setMobile] = useState(false);
  const src = mobile && phone ? phone : desktop;
  return (
    <figure className="min-w-0 rounded-2xl border border-white/10 bg-zinc-900/60 p-2 sm:p-4">
      {phone && (
        <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="hidden pl-1 text-sm text-zinc-400 sm:inline">Website preview</span>
          <div className="flex rounded-xl border border-white/10 bg-zinc-950 p-1" role="group" aria-label="Preview size">
            {[false, true].map(small => {
              const Icon = small ? Smartphone : Monitor;
              return <button key={String(small)} type="button" data-preview={small ? "mobile" : "desktop"} aria-pressed={small === mobile} onClick={() => setMobile(small)}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:text-white aria-pressed:bg-yellow-400/15 aria-pressed:text-yellow-300">
                <Icon size={16} />{small ? "Mobile" : "Desktop"}
              </button>;
            })}
          </div>
        </figcaption>
      )}
      <div className={mobile ? "relative mx-auto aspect-[390/844] max-h-[75dvh] max-w-[390px] overflow-hidden rounded-2xl" : "relative aspect-[8/5] overflow-hidden rounded-xl"}>
        <CloudImage key={src} src={src} alt={title + (mobile ? " on a phone" : " on desktop")} fill priority
          className="object-contain" sizes={mobile ? "390px" : "(min-width: 1024px) 62vw, 94vw"} />
      </div>
    </figure>
  );
}
