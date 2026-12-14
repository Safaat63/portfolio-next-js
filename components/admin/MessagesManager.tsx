"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Archive, ArrowLeft, ChevronLeft, ChevronRight, Inbox as InboxIcon, Mail, MailOpen, RefreshCw, Reply as ReplyIcon, Search, Send, ShieldAlert, Star, Trash2, X } from "lucide-react";
import { folders, pageSize, stages, views, type Inbox, type Reply, type Thread, type View } from "@/lib/inbox";
import "./inbox.css";

type Draft = { body:string; key:string };
type Conversation = { message: Thread; replies: Reply[]; testSender:boolean; gmail:boolean; syncError:boolean };
const date = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Dhaka",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
const when = (s:string)=>date.format(new Date(s));
const reason = (e:unknown)=>e instanceof Error ? e.message : "Please try again.";
async function request<T>(data:object,signal?:AbortSignal):Promise<T> {
  const res=await fetch("/api/admin/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal,cache:"no-store"});
  const result=await res.json().catch(()=>null);
  if(!res.ok || !result) throw new Error(result?.error || "The inbox is unavailable. Try refreshing.");
  return result;
}
const empty:Inbox={items:[],ready:false,total:0,latest:"",unread:0};
const iconSize=16;

export function MessagesManager({authorId,gmailState,result}:{authorId:string;gmailState:"setup"|"connect"|"connected";result?:string}) {
  const [settings,setSettings]=useState(!!result);
  const storageKey="inbox-drafts:"+authorId;
  const [drafts,setDrafts]=useState<Record<string,Draft>>({});
  const [recovered,setRecovered]=useState(false);
  const [unsafe,setUnsafe]=useState(false);
  const [list,setList]=useState<Inbox>(empty);
  const [view,setView]=useState<View>("Inbox");
  const [query,setQuery]=useState("");
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(1);
  const [id,setId]=useState("");
  const [thread,setThread]=useState<Conversation>();
  const [checked,setChecked]=useState<string[]>([]);
  const [busy,setBusy]=useState("");
  const [loading,setLoading]=useState(true);
  const [problem,setProblem]=useState("");
  const [listError,setListError]=useState("");
  const [notice,setNotice]=useState("");
  const [revision,setRevision]=useState(0);
  const [listWidth,setListWidth]=useState(35);
  const [writing,setWriting]=useState(false);
  const latest=useRef("");
  const mounted=useRef(false);
  const listArea=useRef<HTMLDivElement>(null);
  const reader=useRef<HTMLDivElement>(null);
  const textarea=useRef<HTMLTextAreaElement>(null);
  const draftIds=view==="Drafts"?Object.keys(drafts).join(","):"";
  const current=thread?.message.id===id ? thread.message : undefined;
  const draft=drafts[id];
  const pages=Math.max(1,Math.ceil(list.total/pageSize));
  const refresh=useCallback(()=>setRevision(n=>n+1),[]);

  useEffect(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(storageKey)||"{}");
      if(saved && typeof saved==="object") setDrafts(saved);
    } catch {setUnsafe(true);}
    setRecovered(true);
  },[storageKey]);
  useEffect(()=>{
    if(!unsafe)return;
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue="";}
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[unsafe]);
  function saveDraft(body:string) {
    const next={...drafts};
    if(body)next[id]={body,key:crypto.randomUUID()};
    else delete next[id];
    setDrafts(next);
    try {localStorage.setItem(storageKey,JSON.stringify(next));setUnsafe(false);}
    catch {setUnsafe(true);}
  }
  function close() {
    if(busy)return;
    setWriting(false);setId("");setThread(undefined);setProblem("");
  }
  function navigate(next:View,n=1) {
    if(busy)return;
    close();setChecked([]);setPage(n);setView(next);setNotice("");
    listArea.current?.scrollTo(0,0);
  }
  useEffect(()=>{
    const timer=setTimeout(()=>{setPage(1);setSearch(query.trim());},240);
    return ()=>clearTimeout(timer);
  },[query]);
  useEffect(()=>{
    if(!recovered)return;
    const controller=new AbortController();
    const {signal}=controller;
    let running=false;
    async function load(poll=false){
      if(running || (poll && document.hidden))return;
      running=true;
      if(!poll)setLoading(true);
      try {
        const data=await request<Inbox>({type:"list",view,search,page,drafts:draftIds?draftIds.split(","):[]},signal);
        if(signal.aborted)return;
        if(mounted.current && data.latest && data.latest>latest.current)setNotice("New message received in Inbox.");
        mounted.current=true;latest.current=data.latest;
        setList(data);setListError("");
        setChecked(prev=>prev.filter(key=>data.items.some(m=>m.id===key)));
        if(page>1 && data.total<=(page-1)*pageSize)setPage(Math.max(1,Math.ceil(data.total/pageSize)));
      } catch(e){if(!signal.aborted)setListError(reason(e));}
      finally {running=false;if(!signal.aborted)setLoading(false);}
    }
    load();
    const timer=setInterval(()=>load(true),30000);
    return ()=>{clearInterval(timer);controller.abort();};
  },[recovered,view,search,page,draftIds,revision]);
  useEffect(()=>{
    if(!id)return;
    const ctrl=new AbortController();
    const reloadThread=()=>request<Conversation>({type:"thread",id},ctrl.signal).then(data=>{
      if(!ctrl.signal.aborted)setThread(data);
    }).catch(e=>{if(!ctrl.signal.aborted)setProblem(reason(e));});
    void reloadThread();
    const timer=gmailState==="connected"?setInterval(()=>{if(!document.hidden)void reloadThread();},60000):undefined;
    return ()=>{ctrl.abort();clearInterval(timer);};
  },[id,revision,gmailState]);
  useEffect(()=>{
    if(writing)textarea.current?.focus();
  },[writing,current?.id]);
  useEffect(()=>{
    if(!id || busy)return;
    function escape(e:KeyboardEvent){
      if(e.key!=="Escape" || e.defaultPrevented)return;
      if(writing)setWriting(false);
      else {setId("");setThread(undefined);setProblem("");}
    }
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[id,busy,writing]);
  async function run(type:string,payload:object,success:string) {
    if(busy)return;
    setBusy(type);setProblem("");setNotice("");
    try {
      await request({type,...payload});
      if(type==="send"){saveDraft("");setWriting(false);}
      if(type==="move" && "ids" in payload && Array.isArray(payload.ids) && payload.ids.includes(id)){
        setId("");setThread(undefined);setWriting(false);
      }
      setChecked([]);setNotice(success);refresh();
    } catch(e){setProblem(reason(e));}
    finally{setBusy("");}
  }
  function open(item:Thread) {
    if(busy)return;
    setProblem("");setNotice("");setChecked([]);setId(item.id);
    setWriting(!!drafts[item.id]);
    if(id!==item.id)setThread(undefined);
    if(!item.read)void run("read",{ids:[item.id],value:true},"");
  }
  function move(ids:string[],value:string) {
    void run("move",{ids,value},value==="Inbox"?"Restored to Inbox.":"Moved to "+value+".");
  }
  const tools=(ids:string[],read:boolean,starred:boolean,folder:string)=>(
    <div className="mail-tools">
      <button title={read?"Mark unread":"Mark read"} aria-label={read?"Mark unread":"Mark read"} disabled={!!busy} onClick={()=>run("read",{ids,value:!read},read?"Marked unread.":"Marked read.")}>{read?<Mail size={iconSize}/>:<MailOpen size={iconSize}/>}</button>
      <button title={starred?"Remove star":"Star"} aria-label={starred?"Remove star":"Star"} disabled={!list.ready||!!busy} onClick={()=>run("star",{ids,value:!starred},starred?"Star removed.":"Starred.")}><Star size={iconSize} fill={starred?"currentColor":"none"}/></button>
      {list.ready && folders.filter(f=>f!==folder).map(f=>{
        const Icon=f==="Inbox"?InboxIcon:f==="Archived"?Archive:f==="Spam"?ShieldAlert:Trash2;
        const label=f==="Inbox"?"Restore to Inbox":"Move to "+f;
        return <button key={f} title={label} aria-label={label} disabled={!!busy} onClick={()=>move(ids,f)}><Icon size={iconSize}/></button>;
      })}
    </div>
  );
  const selected=list.items.filter(m=>checked.includes(m.id));
  return <div className="mail-shell" data-reading={!!id}>
    <div className="mail-top">
      <h2 className="text-xl font-bold">Messages <span className="ml-1 rounded-full bg-yellow-400/10 px-2 py-1 text-xs font-medium text-yellow-300">{list.unread} unread</span></h2>
      <label className="mail-width ml-auto items-center gap-2 text-xs text-zinc-400">List width
        <input type="range" className="w-24 accent-yellow-400" min={28} max={46} value={listWidth} onChange={event=>setListWidth(event.target.valueAsNumber)} />
      </label>
      <button className="text-xs text-yellow-300" aria-expanded={settings} onClick={()=>setSettings(!settings)}>{gmailState==="connected"?"Gmail ✓":"Gmail"}</button>
      <button className="mail-icon" title="Refresh inbox" aria-label="Refresh inbox" onClick={()=>{setProblem("");refresh();}}><RefreshCw size={16} className={loading?"animate-spin":""}/></button>
    </div>
    {settings && <div className="mail-note">
      {gmailState==="setup"?<span>Enable Gmail API in <a className="underline" target="_blank" rel="noopener noreferrer" href="https://console.cloud.google.com/apis/library/gmail.googleapis.com">Google Cloud</a>. Configure GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET on the server. Use this site’s /api/admin/gmail as the redirect URI.</span>:
        <><span>{result==="failed"?"Connection failed. Choose your configured contact account and grant both permissions.":gmailState==="connected"?"Gmail connected. Open a conversation to sync its replies.":"Connect your contact mailbox to send replies and read linked conversations."}</span>
          <a className="underline" href="/api/admin/gmail?start=1">{gmailState==="connected"?"Reconnect":"Connect Gmail"}</a></>}
    </div>}
    {!loading && !listError && !list.ready && <div className="mail-note">
      <span>Enable folders, lead tracking and saved replies on this database. Existing messages stay intact.</span>
      <button disabled={!!busy} onClick={()=>run("install",{},"Inbox features enabled.")}>Enable inbox features</button>
    </div>}
    {(problem||listError||unsafe||notice||busy) && <div role={problem||listError||unsafe?"alert":"status"} className="mail-note">
      {unsafe?"Browser storage unavailable. Copy your reply before leaving.":problem||listError||(busy?(busy==="send"?"Sending…":"Updating…"):notice)}
      {(problem||listError)&&<button onClick={()=>{setProblem("");refresh();}}>Refresh</button>}
      {notice&&!problem&&!listError&&<button aria-label="Dismiss" onClick={()=>setNotice("")}><X size={16}/></button>}
    </div>}
    <div className="mail-panes" style={{ "--list-width": listWidth + "%" } as React.CSSProperties}>
      <section className="mail-list" aria-label="Message list">
        <div className="mail-filters">
          <label className="mail-search"><Search size={16}/><input type="search" aria-label="Search messages" placeholder="Search messages…" value={query} maxLength={150} disabled={!!busy} onChange={e=>{setQuery(e.target.value);close();setChecked([]);}}/></label>
          <div className="flex items-center gap-2">
            <input type="checkbox" aria-label="Select this page" className="size-4 accent-yellow-400" disabled={loading||!list.items.length||!!busy} checked={!!list.items.length&&checked.length===list.items.length}
              onChange={e=>setChecked(e.target.checked?list.items.map(m=>m.id):[])}/>
            <select aria-label="Message folder" className="min-w-0 flex-1" value={view} disabled={!!busy} onChange={e=>navigate(e.target.value as View)}>
              {views.map(f=><option key={f} value={f}>{f}{f==="Drafts"?" ("+Object.keys(drafts).length+")":""}</option>)}
            </select>
            <span className="text-xs text-zinc-400">{list.total} total</span>
          </div>
          {!!selected.length&&<div className="flex flex-wrap items-center justify-between gap-1 text-xs">{selected.length} selected {tools(checked,selected.every(m=>m.read),selected.every(m=>m.starred),selected.every(m=>m.folder===selected[0].folder)?selected[0].folder:"")}</div>}
        </div>
        <div ref={listArea} className="mail-scroll">
          {!list.items.length&&!listError&&<p className="p-6 text-center text-sm text-zinc-400">{loading?"Loading messages…":search?"No matching messages.":"No messages in "+view+"."}</p>}
          {list.items.map(m=><div className="mail-row" key={m.id} data-selected={id===m.id}>
            <input type="checkbox" aria-label={"Select "+m.subject} disabled={!!busy} checked={checked.includes(m.id)} className="mt-1 size-4 shrink-0 accent-yellow-400"
              onChange={e=>setChecked(e.target.checked?[...checked,m.id]:checked.filter(key=>key!==m.id))}/>
            <button disabled={!!busy} className="min-w-0 flex-1 text-left" onClick={()=>open(m)}>
              <span className="flex items-center gap-2 text-sm">
                {!m.read&&<span aria-label="Unread" className="size-2 shrink-0 rounded-full bg-yellow-400"/>}
                <span className="truncate font-semibold">{m.name}</span>
                {m.starred&&<Star className="shrink-0 text-yellow-300" size={13} fill="currentColor"/>}
              </span>
              <span className={"mt-1 block truncate text-sm "+(m.read?"text-zinc-300":"font-semibold text-white")}>{m.subject}</span>
              <span className="mt-1 block truncate text-xs text-zinc-400">{drafts[m.id]?.body||m.message}</span>
              <span className="mt-2 flex flex-wrap gap-2 text-[11px] text-zinc-400">{when(m.createdAt)}
                {drafts[m.id]&&<span className="text-yellow-300">Draft</span>}{m.replied&&<span className="text-emerald-300">Replied</span>}
                {m.stage!=="New lead"&&<span className="text-sky-300">{m.stage}</span>}
              </span>
            </button>
          </div>)}
        </div>
        <div className="mail-pagination">
          <button disabled={page<=1||!!busy} onClick={()=>navigate(view,page-1)} aria-label="Previous page"><ChevronLeft size={17}/></button>
          <span>{page} / {pages} · UTC+6</span>
          <button disabled={page>=pages||!!busy} onClick={()=>navigate(view,page+1)} aria-label="Next page"><ChevronRight size={17}/></button>
        </div>
      </section>
      <section aria-label="Conversation" className="mail-reader">
        {!id ? <div className="m-auto max-w-xs p-6 text-center">
          <MailOpen className="mx-auto mb-4 text-yellow-400" size={32}/>
          <h3 className="font-semibold">Select a conversation</h3>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Open a message to see its history, update the lead stage or write a reply.</p>
        </div>:<>
          <div className="mail-toolbar">
            <button className="mail-icon" title="Back to messages" aria-label="Back to messages" disabled={!!busy} onClick={close}><ArrowLeft size={18}/></button>
            {current && tools([id],current.read,current.starred,current.folder)}
          </div>
          {current && thread ? <>
            <div className="mail-scroll mail-history" key={current.id} ref={reader}>
              <h3 className="text-lg font-semibold leading-snug">{current.subject}</h3>
              <p className="mt-3 text-sm font-medium">{current.name}</p>
              <a className="text-sm text-yellow-300" href={"mailto:"+current.email}>{current.email}</a>
              <p className="mt-1 text-xs text-zinc-400">{when(current.createdAt)} · UTC+6</p>
              {list.ready&&<label className="mt-4 flex flex-wrap items-center gap-2 text-xs text-zinc-400">Lead stage
                <select value={current.stage} disabled={!!busy} onChange={e=>run("stage",{ids:[id],value:e.target.value},"Lead stage updated.")}>
                  {stages.map(s=><option key={s}>{s}</option>)}
                </select>
              </label>}
              <p className="my-5 whitespace-pre-wrap border-t border-white/10 pt-5 text-sm leading-7 text-zinc-200">{current.message}</p>
              {thread.syncError&&<p role="alert" className="text-sm text-amber-300">Gmail sync failed. Showing saved messages. Refresh or reconnect Gmail.</p>}
              {thread.replies.map(reply=><article key={reply.id} className="mt-4 rounded-xl border border-yellow-400/15 bg-yellow-400/[.035] p-4">
                <header className="flex flex-wrap items-center gap-2 text-xs text-zinc-400"><strong className="text-white">{reply.status==="received"?current.name:"You"}</strong>{when(reply.createdAt)}
                  <span className="capitalize text-yellow-300">{reply.status.replaceAll("_"," ")}</span>
                  {reply.tracked&&<button className="underline" disabled={!!busy} onClick={()=>run("status",{id:reply.id},"Delivery status refreshed.")}>Check delivery</button>}
                </header>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{reply.body}</p>
              </article>)}
            </div>
            {list.ready && (current.folder==="Trash" || current.folder==="Spam" ?
              <div className="mail-compose"><button className="btn-ghost" onClick={()=>move([id],"Inbox")} disabled={!!busy}>Restore to reply</button></div> :
              <div className="mail-compose">
                {writing?<div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="reply-body" className="truncate text-sm">To {current.email}</label>
                    <button className="mail-icon" aria-label="Minimize reply" disabled={!!busy} onClick={()=>setWriting(false)}><X size={16}/></button>
                  </div>
                  <textarea id="reply-body" ref={textarea} value={draft?.body||""} disabled={!!busy} onChange={e=>saveDraft(e.target.value)} maxLength={5000}
                    placeholder="Write a reply…" className="input-field block resize-y" rows={4}/>
                  {thread.testSender && <p className="text-xs leading-5 text-yellow-200">
                    Resend is in test mode. <a className="underline" target="_blank" rel="noopener noreferrer" href="https://resend.com/domains">Verify a domain</a> and set RESEND_FROM_EMAIL to enable direct replies. For now, send from your email app. This draft stays here and delivery won’t be tracked.
                  </p>}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-zinc-400">{draft&&!unsafe?"Saved locally · ":""}{draft?.body.length||0}/5000</span>
                    <div className="flex items-center gap-2">
                      <button className="mail-icon" title="Discard draft" aria-label="Discard draft" disabled={!!busy||!draft} onClick={()=>{if(confirm("Discard this local reply draft?"))saveDraft("");}}><Trash2 size={16}/></button>
                      {thread.testSender ?
                        <a className="btn-primary !px-3 !py-2" href={"mailto:"+encodeURIComponent(current.email).replace("%40","@")+"?subject="+encodeURIComponent("Re: "+current.subject.replace(/[\r\n]/g," "))+"&body="+encodeURIComponent(draft?.body||"")}>Open email app</a> :
                        <button className="btn-primary !px-4 !py-2" disabled={!!busy||!draft?.body.trim()} onClick={()=>run("send",{id,key:draft.key,body:draft.body},thread.gmail?"Sent through Gmail.":"Reply accepted by the email provider.")}><Send size={15}/>{busy==="send"?"Sending…":"Send reply"}</button>}
                    </div>
                  </div>
                </div>:<button className="btn-primary !py-2" disabled={!!busy} onClick={()=>{setWriting(true);reader.current?.scrollTo({top:reader.current.scrollHeight});}}><ReplyIcon size={16}/>{draft?"Resume draft":"Reply"}</button>}
              </div>)}
          </>:<p className="p-5 text-sm text-zinc-400">{problem?"Could not open the conversation.":"Loading conversation…"}</p>}
        </>}
      </section>
    </div>
  </div>;
}
