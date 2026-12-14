import Link from "next/link";
import type { ContentTraffic } from "@/lib/analytics/summary";

export function MiniStats({traffic}:{traffic?:ContentTraffic}) {
  const days=traffic?.daily??[0,0,0,0,0,0,0];
  const max=Math.max(1,...days);
  return <Link href="/admin/analytics" className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-300 hover:text-yellow-300">
    <span aria-hidden="true" className="flex h-5 items-end gap-0.5">{days.map((n,i)=>
      <span key={i} className="w-1 rounded-sm bg-yellow-400/80" style={{height:Math.max(2,20*n/max)}}/>)}</span>
    7 days · {traffic?.views??0} views · {traffic?.visitors??0} browsers · {traffic?.average??0}s avg
  </Link>;
}
