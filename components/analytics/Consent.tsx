"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import type { Measurements } from "@/lib/analytics/types";

const choice = "portfolio.analytics.choice";
const vitals: Measurements = {};
function record({ name, value }: { name: string; value: number }) {
  if (["INP","CLS","LCP","FCP","TTFB"].includes(name)) vitals[name as keyof Measurements] = Number(value.toFixed(3));
}
function Monitor({path}: {path: string}) {
  useReportWebVitals(record);
  useEffect(()=>{
    let cancelled=false;
    let stop: (()=>void) | undefined;
    import("./collect").then(({ recordPage })=>{
      if (!cancelled) stop=recordPage(path, location.pathname===new URL(performance.getEntriesByType("navigation")[0]?.name || location.href).pathname ? vitals : {});
    }).catch(()=>{ /* Keep the site usable when storage is blocked. */ });
    return ()=>{cancelled=true;stop?.();};
  },[path]);
  return null;
}

export function Consent({missing=false}: {missing?:boolean}) {
  const path = usePathname();
  const [status,setStatus]=useState("off");
  const [editing,setEditing]=useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    function sync() { setStatus(localStorage.getItem(choice) || "ask"); }
    if (!crypto.randomUUID || navigator.doNotTrack==="1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    fetch("/api/analytics",{cache:"no-store",signal:controller.signal}).then(r=>r.json()).then(({enabled})=>{
      if (!enabled || controller.signal.aborted) return;
      sync();
      window.addEventListener("storage",sync,{signal:controller.signal});
    }).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  function decide(answer: string) {
    try {
      localStorage.setItem(choice,answer);
      if(answer==="no") {
        localStorage.removeItem("portfolio.analytics.visitor");
        sessionStorage.removeItem("portfolio.analytics.session");
      }
      setStatus(answer);
    } catch { setStatus("off"); }
    setEditing(false);
  }
  if(status==="off") return null;
  return <div data-private="" className="text-sm">
    {status==="yes" && path!=="/privacy" && <Monitor path={missing?"/404":path}/>}
    {!missing && <button type="button" onClick={()=>setEditing(true)} className="block mx-auto py-3 text-zinc-300 underline underline-offset-4">Analytics preferences · {status==="yes"?"On":"Off"}</button>}
    {(editing || (status==="ask" && path!=="/privacy")) && <aside aria-label="Optional analytics" className="fixed bottom-4 left-4 right-4 z-[100] mx-auto max-w-lg rounded-2xl border border-white/20 bg-zinc-950 p-5 text-white shadow-2xl">
      <h2 className="font-bold">Help improve this portfolio?</h2>
      <p className="my-3 leading-relaxed text-zinc-300">Allow random browser IDs, approximate location, device details, page activity and performance measurements? <Link href="/privacy" onClick={()=>setEditing(false)} className="text-yellow-300 underline">Privacy details</Link></p>
      <div className="flex gap-3">{["no","yes"].map(answer=><button key={answer} className="flex-1 rounded-lg border border-white/25 py-3 font-semibold hover:border-yellow-400" onClick={()=>decide(answer)}>{answer==="yes"?"Allow":"Decline"}</button>)}</div>
    </aside>}
  </div>;
}
