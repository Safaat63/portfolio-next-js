"use client";

import { useEffect, useState } from "react";
import { Activity, Download, RefreshCw } from "lucide-react";
import { periods, range } from "@/lib/analytics/types";
import type { Report, liveRows } from "@/lib/analytics/report";
import { Bars, Empty, Geography, Heatmap, Panel, Table, Trend } from "./Charts";
import { SearchReport } from "./SearchReport";

const tabs=["Overview","Live","Visitors","Geography","Traffic","Pages","Interactions","Heatmaps","Conversions","Performance","Search","Settings"];
const grid="grid gap-4 xl:grid-cols-2";
const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/15 bg-zinc-900 px-3 text-sm text-zinc-200 hover:border-yellow-400";
type Config={enabled:boolean;retention:number};
type ResponseData={config:Config;limited:boolean;partial:boolean;report:Report};
type Live=ReturnType<typeof liveRows>;
const labels={visitors:"Opted-in browsers",sessions:"Sessions",views:"Page views",engaged:"Active / session",returning:"Returning browsers",bounce:"Bounce rate",submissions:"Inquiries",conversion:"Conversion rate"};

function download(data:ResponseData,from:string,to:string,csv:boolean) {
  const rows=data.report.pages;
  const quote=(x:unknown)=>'"'+String(x??"").replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const content=csv ? [Object.keys(rows[0]||{}),...rows.map(r=>Object.values(r))].map(r=>r.map(quote).join(",")).join("\r\n") :
    JSON.stringify({from,to,...data},null,2);
  const url=URL.createObjectURL(new Blob([content],{type:csv?"text/csv":"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="portfolio-"+from+"-"+to+(csv?".csv":".json");a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

function Preferences({config,refresh}:{config:Config;refresh:()=>void}) {
  const [days,setDays]=useState(config.retention);
  const [enabled,setEnabled]=useState(config.enabled);
  const [status,setStatus]=useState("");
  async function save() {
    if(days<config.retention && !confirm("Delete analytics records older than "+days+" days? This cannot be undone.")) return;
    setStatus("Saving…");
    try {
      const response=await fetch("/api/admin/analytics",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled,retention:days})});
      if(!response.ok) throw Error();
      setStatus("Preferences saved.");refresh();
    } catch {setStatus("Could not save preferences.");}
  }
  return <Panel title="Collection and retention" description="Activity is measured automatically. Recognizing returning browsers requires opt-in. Signed-in admins, known bots and privacy opt-outs are excluded.">
    <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-yellow-400" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Enable automatic activity analytics</label>
    <label className="my-5 flex flex-wrap items-center gap-3 text-sm">Retain visits for
      <select value={days} className={button} onChange={e=>setDays(Number(e.target.value))}>{[30,90,180,365].map(n=><option key={n} value={n}>{n} days</option>)}</select>
    </label>
    <button className="btn-primary" onClick={save}>Save preferences</button><p role="status" className="mt-3 text-sm">{status}</p>
  </Panel>;
}
function Journeys({visits}:{visits:Report["journeys"]}) {
  const [filter,setFilter]=useState("");
  const filtered=visits.filter(v=>[v.visitor,v.device,v.source,v.location,...v.steps.map(s=>s.path)].join(" ").toLowerCase().includes(filter.toLowerCase()));
  return <Panel title="Visitor journeys" description="Latest 250 sessions. IDs are shortened random browser identifiers. First seen is limited to retained history.">
    <input aria-label="Find visits" className="input-field mb-4" placeholder="Filter by ID, location, source, device or page" value={filter} onChange={e=>setFilter(e.target.value)}/>
    {!filtered.length && <Empty/>}
    {filtered.map((v,i)=><details key={v.visitor+v.start+i} className="border-t border-white/10 py-4 text-sm">
      <summary className="cursor-pointer break-words"><span className="font-mono text-yellow-300">#{v.visitor}</span> · {v.location} · {v.device} · {v.active}s {v.converted && " · Inquiry"}
        <span className="mt-1 block text-xs text-zinc-400">{v.start} · {v.steps.length} pages · {v.source}</span>
      </summary>
      <p className="my-3 text-xs leading-6 text-zinc-400">{v.browser} · First seen {v.first} · Last seen {v.last}</p>
      <ol className="space-y-4 border-l border-yellow-400/50 pl-4">{v.steps.map((s,j)=><li key={j} className="break-words">
        <p>{s.path}</p><p className="text-xs text-zinc-400">{s.at} · {s.seconds}s active · {s.depth}% depth</p>
        {s.events.map((e,k)=><p key={k} className="mt-1 text-xs text-zinc-300">+{e.at}s · {e.action} {e.label}</p>)}
      </li>)}</ol>
    </details>)}
  </Panel>;
}
export default function Dashboard() {
  const [tab,setTab]=useState("Overview");
  const [period,setPeriod]=useState("7 days");
  const [[from,to],setDates]=useState(()=>range("7 days"));
  const [data,setData]=useState<ResponseData>();
  const [live,setLive]=useState<Live>();
  const [error,setError]=useState("");
  const [setup,setSetup]=useState(false);
  const [installing,setInstalling]=useState(false);
  async function install() {
    if(installing) return;
    setInstalling(true);
    try {
      const res=await fetch("/api/admin/analytics",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"install"})});
      const result=await res.json();
      if(!res.ok) throw Error(result.error || "Setup failed. Retry in a moment.");
      setSetup(false);
      setVersion(v=>v+1);
    } catch(e) { setError(e instanceof Error ? e.message : "Setup failed."); }
    finally { setInstalling(false); }
  }
  const [version,setVersion]=useState(0);
  const [updated,setUpdated]=useState("");
  const [pageFilter,setPageFilter]=useState("All");
  const refresh=()=>setVersion(v=>v+1);
  useEffect(()=>{
    if(setup || period==="Custom" || period==="Yesterday")return;
    function update(){
      if(document.hidden)return;
      const dates=range(period);
      if(dates[1]!==to)setDates(dates);
      refresh();
    }
    const timer=setInterval(update,60000);
    document.addEventListener("visibilitychange",update);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",update);};
  },[period,to,setup]);
  useEffect(()=>{
    const ctrl=new AbortController();
    setError("");
    if (!from || !to || from>to) {setError("Select a valid date range.");return;}
    fetch("/api/admin/analytics?from="+from+"&to="+to,{signal:ctrl.signal,cache:"no-store"}).then(async r=>{
      const value=await r.json();
      if(ctrl.signal.aborted)return;
      setSetup(Boolean(value.setup));
      if(!r.ok) throw Error(value.error);
      setData(value);
      setUpdated(new Date().toLocaleTimeString("en-GB",{timeZone:"Asia/Dhaka"}));
    }).catch(e=>{if(!ctrl.signal.aborted)setError(e.message);});
    return ()=>ctrl.abort();
  },[from,to,version]);
  useEffect(()=>{
    if (error) return;
    const ctrl=new AbortController();
    async function update(){
      if(document.hidden)return;
      try {
        const response=await fetch("/api/admin/analytics?live=1",{signal:ctrl.signal,cache:"no-store"});
        if(!response.ok)throw Error();
        setLive(await response.json());
      } catch {if(!ctrl.signal.aborted)setLive(undefined);}
    }
    update();
    const timer=setInterval(update,20000);
    return ()=>{ctrl.abort();clearInterval(timer);};
  },[version,error]);
  const r=data?.report;
  const chart=(title:string,rows:Report["actions"])=><Panel title={title}><Bars rows={rows}/></Panel>;
  return <div className="min-w-0 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div><h2 className="text-2xl font-bold tracking-tight">Visitor analytics</h2>
      <p className="mt-1 text-xs text-zinc-400">Bangladesh time · UTC+6 · Automatic activity analytics{updated && !error && " · Reports updated "+updated}</p></div>
      <button className={button} onClick={()=>setTab("Live")}><Activity size={16} className="text-emerald-400"/>{live?.filter(v=>v.state==="active").length??"—"} active now</button>
    </div>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Reporting period" value={period} className={button} onChange={e=>{setPeriod(e.target.value);if(e.target.value!=="Custom"){setData(undefined);setDates(range(e.target.value));}}}>
        {periods.map(t=><option key={t}>{t}</option>)}
      </select>
      {period==="Custom" && <>{[from,to].map((d,i)=><input key={i} className={button+" min-w-0 max-w-full [color-scheme:dark]"} aria-label={i?"To":"From"} type="date" value={d} onChange={e=>{setData(undefined);setDates(i?[from,e.target.value]:[e.target.value,to]);}}/>)}</>}
      <button aria-label="Refresh reports" className={button} onClick={refresh}><RefreshCw size={16}/></button>
      {data && !error && <>{[true,false].map(csv=><button key={String(csv)} className={button} onClick={()=>download(data,from,to,csv)}><Download size={15}/>{csv?"Pages CSV":"JSON"}</button>)}</>}
    </div>
    <nav aria-label="Analytics reports" className="flex flex-wrap gap-1 border-b border-white/10 pb-3">
      {tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)} className="rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5 aria-pressed:bg-yellow-400 aria-pressed:font-semibold aria-pressed:text-black">{t}</button>)}
    </nav>
    {error && <p role="alert" className="rounded-xl border border-yellow-400/25 p-4 text-sm text-yellow-200">{error}</p>}
    {setup && <Panel title="Set up visitor analytics" description="Create the two analytics tables and their indexes on the connected database. Existing posts, projects and messages stay unchanged. New visitors can opt in to collection with 90-day retention.">
      <button className="btn-primary" type="button" disabled={installing} onClick={install}>{installing?"Installing…":"Install analytics"}</button>
    </Panel>}
    {!data && !error && <p role="status">Loading reports…</p>}
    <div hidden={tab!=="Search"}><SearchReport/></div>
    {data && r && !error && <>
      {!data.config.enabled && <p className="text-sm text-amber-200">Collection is paused.</p>}
      {data.config.enabled && !r.now.views && (tab==="Live" || tab==="Overview") &&
        <p className="rounded-xl border border-white/10 p-4 text-sm leading-6 text-zinc-300">
          No recorded views in this period. Activity measurement is on by default.
          Signed-in admins, browsers with Do Not Track or Global Privacy Control, and visitors who turned off analytics are excluded.
          Live refreshes every 20 seconds. Current reports refresh every minute.
        </p>}
      {(data.partial || data.limited) && <p className="text-sm text-amber-200">{data.limited?"Showing the latest 10,000 views across both periods. Comparisons may be incomplete.":"The selected range and comparison exceed the retention window."}</p>}
      {["Visitors","Traffic","Interactions","Heatmaps","Conversions","Geography","Performance"].includes(tab) && !r.now.sessions &&
        <p className="text-sm text-zinc-400">No activity sessions in this period. Older page-only counts have no activity details.</p>}
      {tab==="Overview" && <>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{(Object.keys(labels) as (keyof typeof labels)[]).map(k=>{
          const n=r.now[k],b=r.before[k],delta=b?Math.round((n-b)/b*100):null;
          return <div key={k} className="min-w-0 rounded-2xl border border-white/10 bg-gradient-to-br from-white/[.055] to-transparent p-4">
            <p className="text-xs text-zinc-300">{labels[k]}</p><p className="my-2 break-words text-2xl font-bold tabular-nums">{k==="engaged"?Math.floor(n/60)+"m "+n%60+"s":n.toLocaleString("en")+(k==="bounce"||k==="conversion"?"%":"")}</p>
            <p className="text-xs text-zinc-400">{delta===null?"No baseline":(delta>0?"+":"")+delta+"% vs prior"}</p>
          </div>})}</div>
        <p className="text-xs leading-5 text-zinc-400">Page views include anonymous visits. Sessions include temporary visits. Unique and returning browser counts only include visitors who allow a persistent ID. Compared with the preceding equal period. Bounce means a single page under 10 active seconds without an inquiry. A conversion is a session with a successful contact submission.</p>
        <Panel title="Daily traffic"><Trend daily={r.daily} from={from} to={to}/></Panel>
        <div className={grid}>{chart("Top sources · sessions",r.topSources)}{chart("Most active pages · seconds",r.pages.map(p=>({label:p.path,value:p.total})))}</div>
        <Panel title="Insights and alerts">{r.insights.length?r.insights.map(i=><p className="mb-3 border-l-2 border-yellow-400 pl-3 text-sm leading-6 text-zinc-200" key={i}>{i}</p>):<Empty/>}</Panel>
      </>}
      {tab==="Live" && <Panel title="Live visitors" description="Empty when no recent pages are visible. Temporary sessions are counted separately after a full reload. Refreshes every 20 seconds, independent of the date filter.">{live?<Table rows={live}/>:<p>Live data unavailable.</p>}</Panel>}
      {tab==="Visitors" && <><Journeys visits={r.journeys}/><Panel title="Devices" description="Average active seconds per view and 75th percentile LCP in milliseconds."><Table rows={r.devices}/></Panel><div className={grid}>
        {chart("Browsers",r.browsers)}{chart("Operating systems",r.systems)}{chart("Screen sizes",r.screens)}{chart("Languages",r.languages)}{chart("Time zones",r.zones)}
      </div></>}
      {tab==="Geography" && <><Panel title="Approximate locations" description="Location requires a configured trusted Cloudflare or Vercel proxy. Unknown means no usable location was supplied."><Geography locations={r.locations}/></Panel><Panel title="Countries"><Table rows={r.countries}/></Panel>{chart("Cities",r.cities)}</>}
      {tab==="Traffic" && <div className={grid}><div className="xl:col-span-2"><Panel title="Acquisition and inquiries" description="Campaigns require tagged links such as ?utm_source=newsletter&utm_medium=email&utm_campaign=launch. Direct visits may have no referrer. The table shows average active seconds per session and sessions with an inquiry."><Table rows={r.sources}/></Panel></div>{chart("Sources",r.topSources)}{chart("Referring domains",r.referrers)}{chart("Source / medium / campaign",r.campaigns)}</div>}
      {tab==="Pages" && <>
        <Panel title="Content engagement" description="Total and average active seconds, average depth %, completion % (90% depth and 10 active seconds), assisted inquiries, prior views and LCP in ms. Select a column to sort.">
          <select aria-label="Content type" className={button+" mb-4"} value={pageFilter} onChange={e=>setPageFilter(e.target.value)}><option>All</option><option>Articles</option><option>Projects</option></select>
          <Table rows={r.pages.filter(p=>pageFilter==="All"||p.path.startsWith(pageFilter==="Articles"?"/blog/":"/projects/"))}/>
        </Panel>{chart("Scroll milestones · views",r.milestones)}
      </>}
      {tab==="Interactions" && <>{chart("Interaction counts",r.actions)}
        <Panel title="Animation performance" description="Only the homepage has a hero animation. Views, manual selections, average visible seconds, views shorter than five seconds, recorded FPS and samples below 20 FPS."><Table rows={r.scenes}/></Panel>
        <Panel title="Actions by page" description="Dead clicks indicate possible clicks on noninteractive areas. Three nearby clicks in quick succession count as rapid clicks."><Table rows={r.byPage}/></Panel>
      </>}
      {tab==="Heatmaps" && <Panel title="Activity by page depth" description="Approximate zones across the page, grouped by device. Attention estimates time at the center of the viewport. Form clicks are excluded."><Heatmap rows={r.heat}/></Panel>}
      {tab==="Conversions" && <>
        {chart("Project inquiry funnel · sequential sessions",r.funnel)}
        <Panel title="Assisted inquiries" description="The funnel requires a project detail page followed by Contact and a successful form submission. The table credits sessions with an inquiry on or after each page. One inquiry may involve multiple pages.">
          <Table rows={r.pages.map(p=>({page:p.path,views:p.views,inquiries:p.leads}))}/>
        </Panel>
      </>}
      {tab==="Performance" && <><Panel title="Real visitor performance" description="Page load metrics come from full page loads. Navigating between pages inside the site may produce no new sample. A dash means no measurement. 75th percentile of available measurements. Timings in milliseconds, CLS is unitless. Metrics require supported browsers."><Table rows={r.vitals}/></Panel>
        {chart("Technical issues",r.errors)}
        <Panel title="Page load times"><Table rows={r.pages.map(p=>({path:p.path,views:p.views,"LCP (ms)":p.lcp}))}/></Panel>
      </>}
      {tab==="Settings" && <Preferences config={data.config} refresh={refresh}/>}
    </>}
  </div>;
}
