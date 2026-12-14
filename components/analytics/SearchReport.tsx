"use client";

import { useState } from "react";
import { Panel, Table } from "./Charts";

// Parse quoted commas, quotes and newlines without uploading the file.
function parse(text:string) {
  const rows:string[][]=[];
  let field="",row:string[]=[],quoted=false;
  for(let i=0;i<text.length;i++) {
    const char=text[i];
    if(char==='"') {
      if(quoted && text[i+1]==='"') {field+='"';i++;}
      else quoted=!quoted;
    } else if(!quoted && (char==="," || char==="\n")) {
      row.push(field.trim());field="";
      if(char==="\n"){rows.push(row);row=[];}
    } else field+=char;
  }
  if(quoted) throw Error();
  if(field||row.length) rows.push([...row,field.trim()]);
  const header=rows.shift()||[];
  const keys=["Clicks","Impressions","CTR","Position"];
  if(!header[0] || !keys.every(k=>header.includes(k))) throw Error();
  const valid=rows.filter(r=>r.length===header.length && r[0]);
  if(!valid.length)throw Error();
  return valid.map(r=>({
    [header[0]]:r[0],...Object.fromEntries(keys.map(k=>[k,r[header.indexOf(k)]])),
  }));
}

export function SearchReport(){
  const [rows,setRows]=useState<Record<string,string>[]>([]);
  const [error,setError]=useState("");
  return <Panel title="Google Search Console" description="Search data is imported manually. Open an English Queries or Pages CSV export. The file stays in this tab. Its dates come from Search Console and are independent of the dashboard period.">
    <label className="mb-4 block text-sm">Search performance CSV
      <input type="file" accept=".csv" className="mt-3 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-yellow-400 file:p-2 file:text-black" onChange={async e=>{
        const file=e.target.files?.[0];if(!file)return;
        setError("");setRows([]);
        try { if(file.size>5000000)throw Error();setRows(parse(await file.text())); }
        catch {setError("Choose a non-empty CSV under 5 MB with Clicks, Impressions, CTR and Position columns.");}
      }}/>
    </label>
    {error && <p role="alert">{error}</p>}
    {rows.length>0 && <Table rows={rows}/>}
  </Panel>;
}
