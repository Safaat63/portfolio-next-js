"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { landMask } from "@/components/landMask";
import type { Report } from "@/lib/analytics/report";
import { DAY, dateKey, dhaka } from "@/lib/analytics/types";

export function Panel({title,children,description}:{title:string;children:ReactNode;description?:string}) {
  return <section className="min-w-0 rounded-2xl border border-white/10 bg-zinc-900/60 p-4 sm:p-5">
    <h3 className="text-base font-semibold text-zinc-100">{title}</h3>
    {description && <p className="mt-1 text-xs leading-5 text-zinc-400">{description}</p>}
    <div className="mt-4">{children}</div>
  </section>;
}
export function Empty() { return <p className="py-4 text-sm text-zinc-400">No matching activity yet.</p>; }

type Row = Record<string,string|number|null|boolean>;
export function Table({rows,limit=12}:{rows:Row[];limit?:number}) {
  const [shown,setShown]=useState(limit);
  const [sort,setSort]=useState({key:"",descending:true});
  if (!rows.length) return <Empty/>;
  const keys=Object.keys(rows[0]);
  const sorted=!sort.key?rows:[...rows].sort((a,b)=>String(a[sort.key]??"").localeCompare(String(b[sort.key]??""),"en",{numeric:true})*(sort.descending?-1:1));
  return <>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs tabular-nums">
        <thead><tr>{keys.map(k=><th key={k} className="pb-3 pr-5 font-medium text-zinc-400">
          <button className="whitespace-nowrap capitalize hover:text-yellow-300" onClick={()=>setSort({key:k,descending:sort.key!==k||!sort.descending})}>
            {k} {sort.key===k?(sort.descending?"↓":"↑"):"↕"}
          </button></th>)}</tr></thead>
        <tbody>{sorted.slice(0,shown).map((r,i)=><tr key={i} className="border-t border-white/10 hover:bg-white/[.03]">{keys.map(k=>
          <td key={k} className="max-w-[22rem] whitespace-nowrap py-3 pr-5 text-zinc-200"><div className="truncate" title={String(r[k]??"")}>{String(r[k]??"—")}</div></td>)}</tr>)}</tbody>
      </table>
    </div>
    {rows.length>shown && <button onClick={()=>setShown(shown+limit)} className="mt-2 text-xs text-yellow-300">Show more ({rows.length-shown})</button>}
  </>;
}

export function Bars({rows}:{rows:Report["actions"]}) {
  const [all,setAll]=useState(false);
  const max=Math.max(1,...rows.map(r=>r.value));
  return rows.length ? <div className="grid gap-3">
    {rows.slice(0,all?undefined:7).map(r=><div key={r.label}>
      <div className="mb-1 flex justify-between gap-3 text-xs text-zinc-300"><span className="truncate" title={r.label}>{r.label}</span><span className="font-mono text-white">{r.value}</span></div>
      <div className="h-1.5 rounded-full bg-white/5"><div className="h-full rounded-full bg-yellow-400" style={{width:100*r.value/max+"%"}} /></div>
    </div>)}
    {rows.length>7 && <button onClick={()=>setAll(!all)} className="text-left text-xs text-yellow-300">{all?"Show fewer":"Show all"}</button>}
  </div>:<Empty/>;
}

export function Trend({daily,from,to}:{daily:Report["daily"];from:string;to:string}) {
  const [metric,setMetric]=useState<"visitors"|"views">("visitors");
  const [index,setIndex]=useState<number>();
  const start=Date.parse(from), count=(Date.parse(to)-start)/DAY+1;
  if (!daily.length || !Number.isFinite(count) || count<1 || count>366) return <Empty/>;
  const days=Array.from({length:count},(_,i)=>{
    const date=dateKey(start+i*DAY-dhaka);
    return {date,value:daily.find(r=>r.date===date)?.[metric]||0};
  });
  const max=Math.max(1,...days.map(r=>r.value));
  const day=days[index??days.length-1]??days[0];
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-300">
      <span>{day.date} · <strong className="text-yellow-300">{day.value}</strong></span>
      <button className="rounded-lg border border-white/15 px-3 py-2 capitalize" onClick={()=>setMetric(metric==="views"?"visitors":"views")}>{metric} ⇄</button>
    </div>
    <div className="mt-5 flex h-40 items-end gap-px border-b border-white/10 bg-[linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:100%_25%]">
      {days.map((d,i)=><button key={d.date} title={d.date+" · "+d.value} aria-label={d.date+" "+d.value+" "+metric} onClick={()=>setIndex(i)} onFocus={()=>setIndex(i)} onPointerEnter={()=>setIndex(i)}
        className="flex h-full min-w-0 flex-1 items-end justify-center"><span style={{height:d.value/max*100+"%"}} className={"w-full max-w-16 rounded-t-sm "+(day===d?"bg-yellow-300":"bg-yellow-500/75")} /></button>)}
    </div>
    <div className="mt-2 flex justify-between text-xs text-zinc-400"><span>{from}</span><span>{to}</span></div>
  </>;
}

export function Geography({locations}:{locations:Report["locations"]}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [label,setLabel]=useState("");
  useEffect(()=>{
    const ctx=canvas.current?.getContext("2d");
    if(!ctx)return;
    const bits=atob(landMask);
    ctx.fillStyle="#55555f";
    for(let y=0;y<128;y++) for(let x=0;x<256;x++) {
      if(bits.charCodeAt(y*32+(x>>3)) & (1<<(x%8))) ctx.fillRect(x*3,(127-y)*3,2,2);
    }
  },[]);
  return <>
    <div className="relative overflow-hidden rounded-lg bg-black/30">
      <canvas className="block w-full" ref={canvas} width={768} height={384} aria-hidden="true"/>
      {locations.map((loc,i)=><button key={i} title={loc.label+" · "+loc.count} aria-label={loc.label+" "+loc.count+" sessions"}
        className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-yellow-300 ring-4 ring-yellow-400/20"
        style={{left:(loc.lon+180)/3.6+"%",top:(90-loc.lat)/1.8+"%"}}
        onFocus={()=>setLabel(loc.label+" · "+loc.count)} onClick={()=>setLabel(loc.label+" · "+loc.count)} onPointerEnter={()=>setLabel(loc.label+" · "+loc.count)} />)}
    </div>
    <p className="mt-2 text-xs text-zinc-400">{locations.length ? label||"Select a point to see sessions." : "No approximate coordinates available. Location requires trusted proxy headers."}</p>
  </>;
}

export function Heatmap({rows}:{rows:Report["heat"]}) {
  const [name,setName]=useState("");
  const [mode,setMode]=useState<"clicks"|"attention"|"scroll">("clicks");
  const [hint,setHint]=useState("");
  const row=rows.find(r=>r.name===name)||rows[0];
  if (!row) return <Empty/>;
  const cells=row[mode],max=Math.max(1,...cells);
  return <>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Page and device" className="min-w-0 max-w-full rounded-lg bg-zinc-800 p-2 text-sm" value={row.name} onChange={e=>{setName(e.target.value);setHint("");}}>
        {rows.map(r=><option key={r.name}>{r.name}</option>)}
      </select>
      <select aria-label="Heatmap metric" className="rounded-lg bg-zinc-800 p-2 text-sm" value={mode} onChange={e=>{setMode(e.target.value as typeof mode);setHint("");}}>
        <option value="clicks">Clicks</option><option value="attention">Active seconds</option><option value="scroll">Views reaching depth</option>
      </select>
    </div>
    <p className="my-4 text-xs text-zinc-300">{row.views} views · {hint||"Select a zone. Brighter areas show more activity."}</p>
    <div className="mx-auto grid max-w-md gap-1">{Array.from({length:20},(_,i)=><div className="flex items-center gap-1" key={i}>
      <span className="w-10 text-xs tabular-nums text-zinc-400">{(i+1)*5}%</span>
      {cells.slice(i*cells.length/20,(i+1)*cells.length/20).map((value,j)=>{
        const label=(i*5)+"–"+(i*5+5)+"% · "+value+" "+(mode==="clicks"?"clicks":mode==="attention"?"seconds":"views");
        return <button key={j} title={label} aria-label={label} onPointerEnter={()=>setHint(label)} onClick={()=>setHint(label)}
          className="h-5 flex-1 rounded-sm" style={{backgroundColor:"rgba(250,204,21,"+(.06+.94*value/max)+")"}}/>;
      })}
    </div>)}</div>
  </>;
}
