import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { auth } from "@/auth";
import { editorSql as db } from "@/lib/db";
import { cleanup, settings } from "@/lib/analytics/store";
import { DAY, dhaka, type Visit } from "@/lib/analytics/types";
import { liveRows, report } from "@/lib/analytics/report";

export const dynamic = "force-dynamic";
function json(value: unknown, status=200) {
  return Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
}
const denied = () => json({error:"Admin sign-in required."},401);
function timestamp(day: string | null) {
  if(!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  return Date.parse(day+"T00:00:00Z")-dhaka;
}
function failure(error: unknown) {
  const code=(error as {code?:string})?.code;
  if(code==="42P01" || code==="MISSING_SETTINGS") {
    return json({setup:true,error:"Visitor analytics needs its database tables."},503);
  }
  console.error("Analytics request failed", code || "unknown");
  const message = code==="42501" ? "The database account lacks permission to access or create analytics tables."
    : code==="55P03" ? "The database is busy. Retry setup in a moment."
    : "Could not load the analytics database. Check the connection and retry.";
  return json({error:message},503);
}

export async function GET(request: Request) {
  if (!(await auth())?.user) return denied();
  const query = new URL(request.url).searchParams;
  try {
    if (query.has("live")) {
      const recent=await db`
        SELECT visitor, path, seen, details FROM analytics_views WHERE seen > now()-interval '90 seconds'
        ORDER BY seen DESC LIMIT 500
      `;
      return json(liveRows(recent.map(r=>({...r,seen:new Date(r.seen).getTime()})) as Visit[]));
    }
    const start = timestamp(query.get("from")), end = timestamp(query.get("to"))+DAY;
    if (!(end>start && end-start<=366*DAY)) return json({error:"Choose a range of 1 to 366 days."},400);
    const config=await settings();
    await cleanup();
    const since=start-(end-start);
    const rows=await db`
      SELECT v.visitor, v.session_id, v.path, v.started, v.seen, v.details,
             initial.started AS first, initial.session_id AS first_session
      FROM analytics_views v
      CROSS JOIN LATERAL (
        SELECT started, session_id FROM analytics_views WHERE visitor=v.visitor ORDER BY started LIMIT 1
      ) initial
      WHERE v.started >= ${new Date(since)} AND v.started < ${new Date(end)}
      ORDER BY v.started DESC LIMIT 10001
    `;
    const list:Visit[]=rows.slice(0,10000).map(r=>({
      visitor:r.visitor,session:r.session_id,path:r.path,details:r.details,firstSession:r.first_session,
      started:new Date(r.started).getTime(),seen:new Date(r.seen).getTime(),first:new Date(r.first).getTime(),
    }));
    return json({config, limited:rows.length>10000, partial:since<Date.now()-config.retention*DAY,
      report:report(list.filter(v=>v.started>=start),list.filter(v=>v.started<start))});
  } catch(error) {
    return failure(error);
  }
}
export async function POST(request:Request) {
  const session=await auth();
  if (!session?.user) return denied();
  if(request.headers.get("sec-fetch-site")!=="same-origin") return json({error:"Invalid origin."},403);
  const data=await request.json().catch(()=>null);
  if (data?.action==="install") {
    if(session.user.role!=="ADMIN") return denied();
    try {
      const migration=await readFile(join(process.cwd(),"scripts","analytics-migration.sql"),"utf8");
      // Use the same fixed migration as the CLI, with rollback managed by postgres.js.
      const statements=migration.trim().replace(/^BEGIN;/,"").replace(/COMMIT;$/,"");
      await db.begin(async tx=>{
        await tx.unsafe(statements).simple();
      });
      return json(await settings());
    } catch(error) { return failure(error); }
  }
  if(typeof data?.enabled!=="boolean" || ![30,90,180,365].includes(data.retention)) return json({error:"Invalid preferences."},400);
  await db`UPDATE analytics_settings SET enabled=${data.enabled}, retention=${data.retention} WHERE id`;
  await cleanup(true);
  return json(await settings());
}
