"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function CloudImage(props: ImageProps) {
  const { className, alt, ...imageProps } = props;
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={cn(
          "absolute inset-0 grid place-items-center bg-zinc-900 border border-white/5",
          className
        )}
      >
        <ImageOff className="h-10 w-10 text-slate-500" />
      </div>
    );
  }

  const external = typeof imageProps.src === "string" && /^https?:\/\//i.test(imageProps.src)
    && !imageProps.src.startsWith("https://res.cloudinary.com/");
  return <Image {...imageProps} unoptimized={external || imageProps.unoptimized} alt={alt} className={className} onError={() => setFailed(true)} />;
}
