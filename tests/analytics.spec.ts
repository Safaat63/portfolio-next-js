import { expect, test } from "@playwright/test";
import { report, liveRows } from "../lib/analytics/report";
import { range, type Visit } from "../lib/analytics/types";

const base = Date.parse("2026-12-14T10:00:00Z");
function visit(path: string, offset: number, session="one"):Visit {
  return {
    path,session,visitor:"visitor-1",started:base+offset,seen:base+offset+1000,first:base,firstSession:"one",
    details: {
      active:12,depth:95,state:"active",events:[],vitals:{LCP:1600},heat:[12,23],attention:Array(20).fill(0),scenes:[],
      device:"Desktop",browser:"Chrome",os:"Windows",city:"",country:"Unknown",language:"en",zone:"UTC",screen:"1280×900",
      campaign:"",medium:"",source:"LinkedIn",referrer:"",
    },
  };
}

test("sessions, engagement, attribution and repeat visits",()=>{
  const inquiry=visit("/contact",5000);
  inquiry.details.events.push({action:"Contact sent",at:1});
  const result=report([inquiry,visit("/projects/demo",1000),visit("/",0),visit("/about",7000),visit("/blog",8000,"two")],[]);
  expect(result.now).toMatchObject({visitors:1,sessions:2,views:5,engaged:30,returning:1,submissions:1,conversion:50});
  expect(result.funnel.map(step=>step.value)).toEqual([2,1,1,1]);
  expect(result.pages.find(p=>p.path==="/about")?.leads).toBe(0);
  expect(result.sources[0].converted).toBe(1);
  expect(result.heat[0].clicks[12]).toBe(1);
});

test("direct inquiries do not inflate project funnel",()=>{
  const inquiry=visit("/contact",0);
  inquiry.details.events.push({action:"Contact sent",at:1});
  inquiry.details.active=4;
  const result=report([inquiry],[]);
  expect(result.funnel.map(step=>step.value)).toEqual([1,0,0,0]);
  expect(result.now.conversion).toBe(100);
  expect(result.now.bounce).toBe(0);
  expect(report([],[]).now.visitors).toBe(0);
});

test("Dhaka calendar boundaries, inactive visitors and missing measurements",()=>{
  expect(range("Yesterday",Date.parse("2026-12-14T18:01:00Z"))).toEqual(["2026-12-14","2026-12-14"]);
  const away=visit("/blog",5000);
  away.details.state="away";
  expect(liveRows([visit("/",0),away])).toEqual([]);
  const data=report([away],[]);
  expect(data.vitals.find(v=>v.name==="INP")?.value).toBeNull();
  expect(data.pages[0].complete).toBe(100);
});
