import { dateKey, type Visit, type Measurements } from "./types";

const seconds = (n:number) => Math.floor(n/60)+"m "+Math.round(n%60)+"s";
export const percent = (n:number,total:number) => total ? Math.round(100*n/total) : 0;
const sum = (v: Visit[]) => v.reduce((n,r)=>n+r.details.active,0);
const sent = (r:Visit) => r.details.events.some(e=>e.action==="Contact sent");
const unique = (v:Visit[]) => new Set(v.filter(r=>!r.details.basic && r.visitor!==r.session).map(r=>r.visitor)).size;
function group<T>(rows:T[], key:(r:T)=>string) {
  const map = new Map<string,T[]>();
  for(const row of rows) {
    const name=key(row);
    if (!map.has(name)) map.set(name,[]);
    map.get(name)!.push(row);
  }
  return Array.from(map.entries()).sort((a,b)=>b[1].length-a[1].length);
}
function rank<T>(rows:T[], key:(r:T)=>string) {
  return group(rows,key).map(([label,list])=>({label:label||"Unknown",value:list.length}));
}
function journeys(rows:Visit[]) {
  return group(rows,r=>r.session).map(([,list])=>list.sort((a,b)=>a.started-b.started));
}
function summary(rows:Visit[]) {
  const visits=journeys(rows);
  const conversions=visits.filter(list=>list.some(sent)).length;
  const returning=new Set(rows.filter(r=>r.session!==r.visitor && r.first<r.started && r.firstSession!==r.session).map(r=>r.visitor));
  return {visitors:unique(rows),sessions:visits.length,views:rows.length,
    engaged:Math.round(sum(rows)/(visits.length||1)), returning:returning.size,
    bounce:percent(visits.filter(v=>v.length===1 && sum(v)<10 && !v.some(sent)).length,visits.length),
    submissions:rows.reduce((n,r)=>n+r.details.events.filter(e=>e.action==="Contact sent").length,0),
    conversion:percent(conversions,visits.length)};
}

function percentile(rows:Visit[],key:keyof Measurements) {
  const values=rows.flatMap(r=>r.details.vitals[key] ?? []).sort((a,b)=>a-b);
  return {value:values[Math.ceil(values.length*.75)-1] ?? null, count:values.length};
}
const formatTime=(n:number)=>new Date(n+21600000).toISOString().slice(0,19).replace("T"," ");
export function liveRows(rows:Visit[]) {
  return group(rows.sort((a,b)=>b.seen-a.seen),r=>r.visitor).map(([,list])=>list[0])
    .filter(r=>r.details.state!=="away" && (!r.details.basic || r.seen>=Date.now()-45000))
    .map(r=>({visitor:r.details.basic?"Anonymous":r.visitor.slice(0,8),state:r.details.state==="active" && r.seen<Date.now()-45000?"idle":r.details.state,path:r.path,device:r.details.device,
      location:[r.details.city,r.details.country].filter(Boolean).join(", "),seconds:r.details.basic?null:r.details.active,seen:formatTime(r.seen)}));
}

export function report(all:Visit[], priorViews:Visit[]) {
  const rows=all.filter(v=>!v.details.basic),previous=priorViews.filter(v=>!v.details.basic);
  const now=summary(rows), before=summary(previous);
  now.views=all.length;before.views=priorViews.length;
  const sessions=journeys(rows).sort((a,b)=>b[0].started-a[0].started);
  const arrivals=sessions.map(v=>v[0]);
  const events=rows.flatMap(r=>r.details.events.map(e=>({...e,path:r.path})));
  const tally=(list:Visit[])=>new Map(group(list,r=>r.path).map(([path,items])=>[path,items.length]));
  const entries=tally(arrivals);
  const exits=tally(sessions.map(v=>v[v.length-1]));
  const prior=tally(priorViews);
  const assisted=new Map<string,number>();
  for(const session of sessions) {
    let converted=false;
    const credited=new Set<string>();
    for(let i=session.length-1;i>=0;i--) {
      const view=session[i];
      if(sent(view)) converted=true;
      if(!converted || credited.has(view.path))continue;
      credited.add(view.path);
      assisted.set(view.path,(assisted.get(view.path)||0)+1);
    }
  }
  const pages=group(all,r=>r.path).map(([path,views])=>{
    const v=views.filter(r=>!r.details.basic);
    return {
    path, views:views.length, visitors:unique(v), total:sum(v), avg:Math.round(sum(v)/(v.length||1)),
    depth:Math.round(v.reduce((n,r)=>n+r.details.depth,0)/(v.length||1)),
    complete:percent(v.filter(r=>r.details.depth>=90 && r.details.active>=10).length,v.length),
    actions:v.reduce((n,r)=>n+r.details.events.length,0),
    entries:entries.get(path)||0, exits:exits.get(path)||0,
    leads:assisted.get(path)||0, prior:prior.get(path)||0,
    lcp:percentile(v,"LCP").value,
    };
  }).sort((a,b)=>b.total-a.total || b.views-a.views);
  const source=(r:Visit)=>r.details.source || r.details.referrer || "Direct / unknown";
  const devices=group(rows,r=>r.details.device).map(([device,v])=>({
    device,views:v.length,average:Math.round(sum(v)/(v.length||1)),lcp:percentile(v,"LCP").value,
    converted:group(v,r=>r.session).filter(([,list])=>list.some(sent)).length,
  }));
  const scenes=group(rows.flatMap(r=>r.details.scenes.map(scene=>({...scene,device:r.details.device}))),s=>s.name).map(([name,v])=>{
    const measured=v.filter(s=>s.fps);
    return {name,views:v.length,selected:v.filter(s=>s.manual).length,
      average:Math.round(v.reduce((n,s)=>n+s.seconds,0)/(v.length||1)),
      short:v.filter(s=>s.seconds<5).length,
      fps:measured.length?Math.round(measured.reduce((n,s)=>n+s.fps,0)/measured.length):null,
      slow:measured.filter(s=>s.fps<20).length};
  });
  const milestones=[25,50,75,90,100].map(n=>({label:n+"%",value:rows.filter(r=>r.details.depth>=n).length}));
  const countries=group(arrivals,r=>r.details.country).map(([country,v])=>({
    country,sessions:v.length,visitors:unique(v),lcp:percentile(v,"LCP").value,
  }));
  const locations=group(arrivals.filter(r=>r.details.latitude!=null),r=>[r.details.city,r.details.country,r.details.latitude,r.details.longitude].join("|"))
    .map(([,list])=>({label:[list[0].details.city,list[0].details.country].filter(Boolean).join(", "),lat:list[0].details.latitude!,lon:list[0].details.longitude!,count:list.length}));
  const heat=group(rows,r=>r.path+" · "+r.details.device).slice(0,80).map(([name,v])=>{
    const clicks=Array<number>(240).fill(0), attention=Array<number>(20).fill(0), scroll=Array<number>(20).fill(0);
    for(const r of v) {
      for(const i of r.details.heat) clicks[i]++;
      r.details.attention.forEach((n,i)=>{attention[i]+=n;if(r.details.depth>i*5)scroll[i]++;});
    }
    return {name,clicks,attention,scroll,views:v.length};
  });
  const issues=events.filter(e=>["Script error","Image error","404","Contact failed","Failed request"].includes(e.action));
  const funnel=[{label:"All sessions",value:sessions.length}];
  let step=sessions;
  for(const [label,test] of [
    ["Project details",(r:Visit)=>r.path.startsWith("/projects/")],
    ["Contact page",(r:Visit)=>r.path==="/contact"],
    ["Inquiry sent",sent],
  ] as const) {
    step=step.flatMap(v=>{const i=v.findIndex(test);return i<0?[]:[v.slice(i)];});
    funnel.push({label,value:step.length});
  }
  const insights:string[]=[];
  if (issues.length) insights.push(issues.length+" technical or submission failures recorded. Check the affected pages in Performance.");
  if (pages[0]) insights.push((pages[0].path==="/"?"Homepage":pages[0].path)+" leads by total active time ("+seconds(pages[0].total)+").");
  const opportunity=pages.find(p=>p.views>=10 && !p.leads && p.path!=="/contact" && p.path!=="/404");
  if(opportunity) insights.push(opportunity.path+" has "+opportunity.views+" views without a later inquiry. Review its next step and contact link.");
  const slow=pages.find(p=>p.lcp && p.lcp>2500);
  if(slow) insights.push("Review the largest visible element on "+slow.path+". Its 75th percentile load time exceeds 2.5 seconds.");
  if(before.sessions>=10 && now.sessions<before.sessions*.7) insights.push("Sessions are down by more than 30% compared with the previous period. Check referral and search traffic.");
  if(scenes.some(s=>s.slow)) insights.push("Some animation samples fell below 20 FPS. Review the animation table.");
  return {now,before,pages,devices,scenes,milestones,countries,locations,heat,insights,funnel,
    daily:group(all,r=>dateKey(r.started)).map(([date,v])=>({date,views:v.length,visitors:unique(v)})).sort((a,b)=>a.date.localeCompare(b.date)),
    sources:group(sessions,v=>source(v[0])).map(([name,v])=>({
      source:name,sessions:v.length,converted:v.filter(list=>list.some(sent)).length,
      average:Math.round(v.reduce((n,list)=>n+sum(list),0)/(v.length||1)),
    })),
    topSources:rank(arrivals,source), referrers:rank(arrivals,r=>r.details.referrer||"Direct / unknown"),
    campaigns:rank(arrivals.filter(r=>r.details.campaign || r.details.medium),r=>[source(r),r.details.medium,r.details.campaign].filter(Boolean).join(" / ")),
    cities:rank(arrivals,r=>r.details.city),browsers:rank(arrivals,r=>r.details.browser),systems:rank(arrivals,r=>r.details.os),
    screens:rank(arrivals,r=>r.details.screen),languages:rank(arrivals,r=>r.details.language),zones:rank(arrivals,r=>r.details.zone),
    actions:rank(events,e=>e.action),byPage:rank(events,e=>[e.path,e.action,e.label].filter(Boolean).join(" · ")),
    errors:rank(issues,e=>e.path+" · "+e.action),
    vitals:(["LCP","INP","CLS","TTFB","FCP"] as const).map(name=>({name,...percentile(rows,name)})),
    journeys:sessions.slice(0,250).map(v=>({
      visitor:v[0].visitor.slice(0,8),first:formatTime(v[0].first),last:formatTime(v[v.length-1].seen),
      start:formatTime(v[0].started),device:v[0].details.device,browser:v[0].details.browser,
      location:[v[0].details.city,v[0].details.country].filter(Boolean).join(", "),source:source(v[0]),
      active:sum(v),converted:v.some(sent),steps:v.map(r=>({path:r.path,at:formatTime(r.started),seconds:r.details.active,depth:r.details.depth,events:r.details.events})),
    })),
  };
}
export type Report = ReturnType<typeof report>;
