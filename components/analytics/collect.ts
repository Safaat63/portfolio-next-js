import type { Action, ClientView, Measurements, Scene } from "@/lib/analytics/types";

const choice = "portfolio.analytics.choice";
const visitorKey = "portfolio.analytics.visitor";
const sessionKey = "portfolio.analytics.session";
const timeout = 1800000;
// randomUUID requires a secure context. Phones testing a LAN HTTP address
// still have access to the browser's cryptographic random number generator.
function uuid() {
  if (typeof crypto.randomUUID==="function") return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  return Array.from(bytes,(b,i)=>([4,6,8,10].includes(i)?"-":"")+b.toString(16).padStart(2,"0")).join("");
}
function identifier() {
  const saved = localStorage.getItem(visitorKey);
  if (saved && Date.now()-Number(saved.slice(37)) < 90*86400000) return saved.slice(0,36);
  const id = uuid();
  localStorage.setItem(visitorKey, id+"."+Date.now());
  return id;
}
function tag(key: string) {
  const value = new URLSearchParams(location.search).get("utm_"+key) || "";
  return /^[\p{L}\p{N} ._+-]{1,60}$/u.test(value) ? value : "";
}
type Origin = {session:string;time:number;referrer:string;source:string;medium:string;campaign:string};
let temporary:Origin|undefined;
export function forgetSession(){temporary=undefined;}
function attribution(automatic:boolean):Origin {
  const saved = automatic ? null : sessionStorage.getItem(sessionKey);
  const last:Origin|undefined = automatic ? temporary : saved ? JSON.parse(saved) : undefined;
  if (last && Date.now()-last.time < timeout) return last;
  let referrer = "";
  if (document.referrer) {
    const ref = new URL(document.referrer);
    if (ref.hostname !== location.hostname) referrer = ref.hostname.slice(0,120);
  }
  return { session: uuid(), time:Date.now(), referrer, source: tag("source"), medium: tag("medium"), campaign: tag("campaign") };
}

function clickAction(el: Element): [Action, string?] | undefined {
  if(el.matches("[data-preview]")) return [el.getAttribute("data-preview")==="mobile"?"Mobile preview":"Desktop preview"];
  if (!(el instanceof HTMLAnchorElement)) return;
  const url=new URL(el.href);
  if(el.closest("nav[aria-label='On this page']")) {
    const id=decodeURIComponent(url.hash.slice(1)).slice(0,90);
    return ["Contents",/^[\p{L}\p{M}\p{N}_.-]+$/u.test(id)?id:undefined];
  }
  if(url.protocol==="mailto:") return ["Email"];
  if(url.origin!==location.origin) {
    if(el.closest(".work-card") || location.pathname.startsWith("/projects/")) return ["Live website",url.hostname.slice(0,90)];
    return [({"github.com":"GitHub","www.linkedin.com":"LinkedIn","twitter.com":"Twitter"} as Record<string,Action>)[url.hostname] || "External link"];
  }
  if(url.hash==="#work") return ["View work"];
  if(url.pathname==="/contact") return ["Contact CTA"];
  if(url.pathname==="/projects") return ["All projects"];
  if(url.pathname.startsWith("/projects/")) return ["Project details"];
  if(url.pathname.startsWith("/blog/")) return ["Article"];
  return ["Internal link"];
}

export function recordPage(pathname: string, initialVitals: Measurements, onResult:(ok:boolean)=>void, automatic=false) {
  const decoded = decodeURIComponent(pathname);
  const path = document.querySelector("[data-not-found]") || !/^\/(?:about|contact|blog|projects|(?:blog|projects)\/[\p{L}\p{N}\p{M}_.-]+)?$/u.test(decoded) ? "/404" : decoded;
  const origin = attribution(automatic);
  if(automatic)temporary=origin;
  const data: ClientView = {
    view: uuid(), visitor: automatic?origin.session:identifier(), session: origin.session, path, revision: 0,
    source: origin.source, medium: origin.medium, campaign: origin.campaign, referrer: origin.referrer,
    language: navigator.language, zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    screen: screen.width+"×"+screen.height, width: innerWidth, touch: navigator.maxTouchPoints>0,
    state: "active", active: 0, depth: 0, events: [], heat: [], attention: Array(20).fill(0),
    vitals: initialVitals, scenes: [],
  };
  const abort = new AbortController();
  const options = { signal: abort.signal, passive: true };
  let last = Date.now(), input = last, start = last, active = 0, lastSent = 0;
  let scene: Scene | undefined;
  let sceneTime = 0;
  const readSections=new Set<string>();
  const sections = Array<number>(20).fill(0);
  function event(action: Action, label?: string) {
    if(action==="Contact sent" && data.events.length===64) data.events.pop();
    if (data.events.length<64) data.events.push({action, at: Math.min(86400,Math.floor((Date.now()-start)/1000)), label});
  }
  function measure() {
    const now = Date.now();
    const height = Math.max(1,document.documentElement.scrollHeight);
    const delta = Math.max(0,Math.min(2000,now-last));
    if (data.state==="active" && now-input<32000) {
      active+=delta;
      data.active=Math.min(86400,Math.floor(active/1000));
      const index = Math.min(19,Math.max(0,Math.floor((scrollY+innerHeight/2)*20/height)));
      sections[index]+=delta;
      data.attention[index]=Math.min(86400,Math.floor(sections[index]/1000));
      if(path.startsWith("/blog/") && readSections.size<24) {
        const section=document.querySelector("nav[aria-label='On this page'] [aria-current=location]")?.getAttribute("href");
        const id=section && decodeURIComponent(section.slice(1)).slice(0,90);
        if(id && /^[\p{L}\p{N}\p{M}_.-]+$/u.test(id) && !readSections.has(id)){
          readSections.add(id);event("Section reached",id);
        }
      }
      const art=scene && document.querySelector(".intro-art")?.getBoundingClientRect();
      if (scene && art && art.bottom>0 && art.top<innerHeight) {
        sceneTime+=delta;
        scene.seconds=Math.min(86400,Math.floor(sceneTime/1000));
      }
    }
    last=now;
    data.state=document.hidden ? "away" : now-input>30000 ? "idle" : "active";
    data.depth=Math.max(data.depth,Math.min(100,Math.floor((scrollY+innerHeight)*100/height)));
  }
  function send(final=false) {
    const preference=localStorage.getItem(choice);
    if (preference==="no" || (!automatic && preference!=="yes")) return;
    if (data.state==="active") {
      origin.time=Date.now();
      if (!automatic) sessionStorage.setItem(sessionKey,JSON.stringify(origin));
    }
    data.revision++;
    lastSent=Date.now();
    const body=JSON.stringify(data);
    if (final && navigator.sendBeacon?.("/api/analytics",new Blob([body],{type:"application/json"}))) return;
    const revision=data.revision;
    void fetch("/api/analytics",{method:"POST",headers:{"Content-Type":"application/json"},body,keepalive:true})
      .then(r=>r.ok && r.headers.get("X-Analytics-Recorded")==="1",()=>false)
      .then(ok=>{if(!abort.signal.aborted && revision===data.revision)onResult(ok);});
  }
  function activity() {
    const now=Date.now();
    if (now-input>timeout) {
      origin.session=uuid();
      data.session=origin.session;
      if(automatic)data.visitor=origin.session;
      data.view=uuid();
      data.revision=active=data.active=sceneTime=data.depth=0;
      scene=undefined;
      data.scenes=[]; data.events=[]; data.heat=[]; data.vitals={};
      readSections.clear();sections.fill(0); data.attention.fill(0);
      start=now;
      lastSent=0;
    }
    input=now;
  }
  const tick=window.setInterval(()=>{
    if (document.hidden) return;
    measure();
    if (Date.now()-lastSent >= (data.state==="active" ? 20000 : 60000) && Date.now()-input<timeout) send();
  },1000);
  for(const type of ["pointermove","pointerdown","keydown","scroll","touchstart"]) {
    window.addEventListener(type,activity,options);
  }
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden) activity();
    measure(); send(document.hidden);
  },options);
  window.addEventListener("pagehide",()=>{measure(); data.state="away";send(true);},options);

  let prior = { t:0,x:0,y:0,n:0 };
  document.addEventListener("click",e=>{
    if (!(e.target instanceof Element) || e.target.closest("form,input,textarea,select,[contenteditable],[data-private]")) return;
    const el=e.target.closest("a,button,summary");
    if (e.detail && data.heat.length<100) {
      const col=Math.max(0,Math.min(11,Math.floor(e.clientX*12/innerWidth)));
      const row=Math.max(0,Math.min(19,Math.floor(e.pageY*20/document.documentElement.scrollHeight)));
      data.heat.push(row*12+col);
      const nearby=Date.now()-prior.t<650 && Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<36;
      prior={t:Date.now(),x:e.clientX,y:e.clientY,n:nearby ? prior.n+1 : 1};
      if (prior.n===3) event("Rapid clicks");
    }
    if (!el) { if(e.detail) event("Dead click"); return; }
    const action=clickAction(el);
    if(action) event(...action);
  },{...options,capture:true});
  window.addEventListener("error",e=>{
    if(e.target instanceof HTMLImageElement) event("Image error");
    else if(e instanceof ErrorEvent) event("Script error");
  },{...options,capture:true});
  window.addEventListener("unhandledrejection",()=>event("Script error"),options);
  window.addEventListener("portfolio-contact",e=>{
    event((e as CustomEvent).detail?"Contact sent":"Contact failed");send();
  },options);
  function setScene(name: string, manual: boolean) {
    scene=undefined;
    if(data.scenes.length>=32) return;
    sceneTime=0;
    scene={name,manual,seconds:0,fps:0};
    data.scenes.push(scene);
  }
  const current=document.querySelector<HTMLButtonElement>(".art-switch")?.title.split(" — ")[0];
  if(current && current!=="Switch animation") setScene(current,false);
  window.addEventListener("portfolio-scene",e=>{
    const {name,manual,fps}=(e as CustomEvent).detail;
    if(fps) { if(scene) scene.fps=fps; }
    else setScene(name,manual);
  },options);
  const resources=typeof PerformanceObserver!=="undefined" ? new PerformanceObserver(list=>{
    for(const entry of list.getEntries() as PerformanceResourceTiming[]) {
      if (entry.responseStatus>=400 && entry.name.startsWith(location.origin+"/") && !entry.name.includes("/api/analytics")) event("Failed request");
    }
  }) : null;
  resources?.observe({entryTypes:["resource"]});
  if(path==="/404") event("404");
  measure();
  const first=setTimeout(()=>{measure();send();},200);
  return ()=>{
    clearTimeout(first);clearInterval(tick);abort.abort();resources?.disconnect();
    if(data.revision || Date.now()-start>100) { measure();data.state="away";send(true); }
  };
}
