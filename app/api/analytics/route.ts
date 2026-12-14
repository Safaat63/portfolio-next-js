import { auth } from "@/auth";
import { editorSql as db } from "@/lib/db";
import { actions, type Details } from "@/lib/analytics/types";
import { cleanup, locationFrom, platform, settings } from "@/lib/analytics/store";
import { z } from "zod";

export const dynamic = "force-dynamic";
const tag = z.string().max(60).regex(/^[\p{L}\p{N} ._+-]*$/u);
const count = z.number().int().min(0).max(86400);
const metric = z.number().min(0).max(600000);
const viewSchema = z.object({
  view: z.uuid(), visitor: z.uuid(), session: z.uuid(), revision: count.min(1),
  path: z.string().max(300).regex(/^\/(?:about|contact|404|blog|projects|(?:blog|projects)\/[\p{L}\p{N}\p{M}_.-]+)?$/u),
  active: count, depth: count.max(100), state: z.enum(["active","idle","away"]),
  referrer: z.string().regex(/^[a-z0-9.-]{0,120}$/i),
  campaign: tag, source: tag, medium: tag,
  language: z.string().regex(/^[a-z0-9-]{0,35}$/i), zone: z.string().regex(/^[\w/+.-]{0,50}$/),
  screen: z.string().regex(/^\d{1,6}×\d{1,6}$/), width: count, touch: z.boolean(),
  events: z.array(z.object({ action: z.enum(actions), at: count, label: z.string().max(90).regex(/^[\p{L}\p{M}\p{N}_.-]+$/u).optional() })).max(64),
  heat: z.array(count.max(239)).max(100),
  attention: z.array(count).length(20),
  vitals: z.object({ LCP: metric.optional(), CLS: metric.optional(), INP: metric.optional(), FCP: metric.optional(), TTFB: metric.optional() }),
  scenes: z.array(z.object({ name: tag, seconds: count, fps: count.max(300), manual: z.boolean() })).max(32),
});

const basicSchema=viewSchema.pick({view:true,path:true,revision:true,state:true}).extend({basic:z.literal(true)}).strict();
const empty = () => new Response(null, { status: 204 });
function excluded(req: Request) {
  return req.headers.get("sec-gpc")==="1" || req.headers.get("dnt")==="1" ||
    /bot\b|crawler|spider|headless|lighthouse|preview|slurp|curl\/|wget\//i.test(req.headers.get("user-agent") || "");
}

export async function GET(req: Request) {
  const status=(reason:string)=>Response.json({enabled:reason==="enabled",reason},
    {headers:{"Cache-Control":"private, no-store"}});
  try {
    if(excluded(req))return status("excluded");
    if((await auth())?.user)return status("signed-in");
    return status((await settings()).enabled?"enabled":"paused");
  } catch { return status("unavailable"); }
}

export async function POST(req: Request) {
  if (excluded(req)) return empty();
  if (req.headers.get("sec-fetch-site") !== "same-origin" || !req.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null,{status:403});
  }
  const size = Number(req.headers.get("content-length"));
  if (!size || size > 16384) return new Response(null,{status:413});
  const parsed = z.union([basicSchema,viewSchema]).safeParse(await req.json().catch(()=>null));
  if (!parsed.success) return new Response(null,{status:400});
  if ((await auth())?.user) return empty();
  const {view,path,revision}=parsed.data;
  // A basic view has no reusable browser or session identifier.
  const visitor="visitor" in parsed.data?parsed.data.visitor:view;
  const session="session" in parsed.data?parsed.data.session:view;
  let details:Details;
  if("basic" in parsed.data){
    details={basic:true,state:parsed.data.state,active:0,depth:0,attention:[],events:[],heat:[],scenes:[],vitals:{},
      device:"",os:"",browser:"",city:"",country:"",referrer:"",language:"",zone:"",screen:"",source:"",medium:"",campaign:""};
  }else{
    const {active,depth,state,events,heat,attention,vitals,scenes,referrer,language,zone,screen,source,medium,campaign,width,touch}=parsed.data;
    details={active,depth,state,events,heat,attention,vitals,scenes,referrer,language,zone,screen,source,medium,campaign,
      ...platform(req.headers.get("user-agent") || "", width, touch), ...locationFrom(req.headers)};
  }
  try {
    // Every update is a cumulative snapshot. Late beacons cannot double count time.
    const saved=await db`
      INSERT INTO analytics_views (id, visitor, session_id, path, revision, details)
      SELECT ${view}, ${visitor}, ${session}, ${path}, ${revision}, ${JSON.stringify(details)}::text::jsonb
      FROM analytics_settings WHERE enabled AND id
      ON CONFLICT (id) DO UPDATE SET seen = now(), revision = excluded.revision, details = excluded.details
      WHERE analytics_views.visitor = excluded.visitor AND analytics_views.session_id = excluded.session_id
        AND analytics_views.path = excluded.path AND analytics_views.revision < excluded.revision
      RETURNING id
    `;
    if (revision===1 && saved.length) await cleanup().catch(()=>console.error("Analytics cleanup failed"));
    return new Response(null,{status:204,headers:{"X-Analytics-Recorded":saved.length?"1":"0"}});
  } catch (error) {
    console.error("Analytics write failed",(error as {code?:string}).code);
    return new Response(null,{status:503});
  }
}
