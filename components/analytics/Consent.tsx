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
function Monitor({path,mode}: {path: string;mode:string}) {
  const [automatic]=useState(mode==="automatic");
  const [result,setResult]=useState<"pending"|"saved"|"failed">("pending");
  useReportWebVitals(record);
  useEffect(()=>{
    let cancelled=false;
    let stop: (()=>void) | undefined;
    import("./collect").then(({ recordPage })=>{
      if (!cancelled) stop=recordPage(path, location.pathname===new URL(performance.getEntriesByType("navigation")[0]?.name || location.href).pathname ? vitals : {},ok=>setResult(ok?"saved":"failed"),automatic);
    }).catch(()=>{if(!cancelled)setResult("failed");});
    return ()=>{cancelled=true;stop?.();};
  },[path,automatic]);
  return <p className="text-center text-xs text-zinc-400">
    {result==="saved"?"Page view recorded":result==="failed"?"Analytics unavailable · This visit couldn’t be recorded.":"Waiting for analytics confirmation…"}
  </p>;
}

export function Consent({missing=false}: {missing?:boolean}) {
  const path = usePathname();
  const [status,setStatus]=useState("off");
  const [editing,setEditing]=useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    function sync() {
      const value=localStorage.getItem(choice);
      if(value==="no")void import("./collect").then(m=>m.forgetSession());
      setStatus(value || "automatic");
    }
    if (navigator.doNotTrack==="1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) {
      setStatus("private");
      return;
    }
    fetch("/api/analytics",{cache:"no-store",signal:controller.signal}).then(r=>r.json()).then(({enabled,reason})=>{
      if (controller.signal.aborted) return;
      if (!enabled) { setStatus(reason||"unavailable"); return; }
      sync();
      window.addEventListener("storage",sync,{signal:controller.signal});
    }).catch(()=>{if(!controller.signal.aborted)setStatus("unavailable");});
    return ()=>controller.abort();
  },[]);
  function decide(answer: string) {
    try {
      localStorage.setItem(choice,answer);
      if(answer==="no") {
        void import("./collect").then(m=>m.forgetSession());
        localStorage.removeItem("portfolio.analytics.visitor");
        sessionStorage.removeItem("portfolio.analytics.session");
      }
      setStatus(answer);
    } catch { setStatus("unavailable"); }
    setEditing(false);
  }
  if(status==="off") return null;
  if(status==="signed-in" || status==="excluded" || status==="paused")return <p className="py-3 text-center text-xs text-zinc-400">
    {status==="signed-in"?"Analytics off · Signed-in admin session":status==="paused"?"Analytics paused":"Analytics off · Browser excluded"}
  </p>;
  if(status==="private" || status==="unavailable")return <p className="py-3 text-center text-xs text-zinc-400">
    {status==="private"?"Analytics off · Browser privacy preference":"Analytics unavailable · This visit isn’t tracked"}
  </p>;
  return <div data-private="" className="text-sm">
    {(status==="yes" || status==="automatic") && path!=="/privacy" && <Monitor mode={status} key={path} path={missing?"/404":path}/>}
    {!missing && <button type="button" aria-expanded={editing} onClick={()=>setEditing(open=>!open)} className="block mx-auto py-3 text-zinc-300 underline underline-offset-4">Analytics preferences · {status==="yes"?"On":status==="automatic"?"Automatic":"Off"}</button>}
    {!missing && editing && <aside aria-label="Optional analytics" className="mx-auto mb-6 max-w-lg rounded-2xl border border-white/20 bg-zinc-950 p-5 text-white">
      <h2 className="font-bold">Optional analytics</h2>
      <p className="my-3 leading-relaxed text-zinc-300">Page activity, device information, approximate location and performance are measured automatically during this visit. A full reload starts a new session. You can also allow a browser ID for up to 90 days to recognize repeat visits. <Link href="/privacy" onClick={()=>setEditing(false)} className="text-yellow-300 underline">Privacy details</Link></p>
      <button type="button" className="w-full rounded-lg border border-white/25 py-3 font-semibold hover:border-yellow-400" onClick={()=>decide(status==="yes"?"no":"yes")}>{status==="yes"?"Turn off analytics":"Allow returning visitor measurement"}</button>
      {status==="automatic" && <button type="button" className="w-full py-3" onClick={()=>decide("no")}>Turn off analytics</button>}
    </aside>}
  </div>;
}
