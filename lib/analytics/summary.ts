import { editorSql as db } from "@/lib/db";
import { DAY, dateKey } from "./types";

export type ContentTraffic = {views:number;visitors:number;average:number;daily:number[]};
export async function contentTraffic(section:"blog"|"projects") {
  const result:Record<string,ContentTraffic>={};
  const now=Date.now();
  const days=Array.from({length:7},(_,i)=>dateKey(now-(6-i)*DAY));
  try {
    const rows=await db`
      SELECT path, count(*)::int AS views, count(DISTINCT visitor) FILTER (WHERE visitor<>session_id AND NOT (details ? 'basic'))::int AS visitors,
        COALESCE(round(avg((details->>'active')::int) FILTER (WHERE NOT (details ? 'basic'))),0)::int AS average,
        array_agg(to_char(started AT TIME ZONE 'Asia/Dhaka','YYYY-MM-DD')) AS days
      FROM analytics_views WHERE started >= ${new Date(days[0]+"T00:00:00+06:00")}
        AND path LIKE ${"/"+section+"/%"} GROUP BY path
    `;
    for(const row of rows) {
      const daily=days.map(day=>row.days.filter((d:string)=>d===day).length);
      result[row.path]={daily,views:row.views,visitors:row.visitors,average:row.average};
    }
    return result;
  } catch { return null; }
}

export async function weekSummary() {
  try {
    const [row]=await db`
      SELECT count(*)::int AS views, count(DISTINCT visitor) FILTER (WHERE visitor<>session_id AND NOT (details ? 'basic'))::int AS visitors,
        count(DISTINCT session_id) FILTER (WHERE NOT (details ? 'basic'))::int AS sessions,
        count(DISTINCT visitor) FILTER (WHERE seen>now()-interval '45 seconds' AND details->>'state'='active')::int AS online
      FROM analytics_views WHERE started >= now()-interval '7 days'
    `;
    return row;
  } catch { return null; }
}
