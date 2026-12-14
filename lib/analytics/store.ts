import { editorSql as db } from "@/lib/db";

export async function settings() {
  const [row] = await db`SELECT enabled, retention FROM analytics_settings WHERE id`;
  if (!row) throw Object.assign(new Error("Missing analytics settings"), {code:"MISSING_SETTINGS"});
  return { enabled: Boolean(row.enabled), retention: Number(row.retention) };
}

export async function cleanup(force = false) {
  await db`
    WITH due AS (
      UPDATE analytics_settings SET cleanup_at = now()
      WHERE id AND (${force} OR cleanup_at IS NULL OR cleanup_at < now()-interval '1 day')
      RETURNING retention
    )
    DELETE FROM analytics_views USING due
    WHERE started < now() - due.retention * interval '1 day'
  `;
}

export function locationFrom(headers: Headers) {
  // Only enable when the proxy overwrites these headers and direct origin access is blocked.
  const vendor = process.env.ANALYTICS_GEO_PROVIDER;
  const cf = vendor === "cloudflare";
  const get = (key: string, vercel: string) => {
    const value = cf ? headers.get("cf-"+key) : vendor === "vercel" ? headers.get("x-vercel-ip-"+vercel) : null;
    try { return decodeURIComponent(value || "").slice(0,64); } catch { return ""; }
  };
  const iso = get("ipcountry","country");
  const country = /^[A-Z]{2}$/.test(iso) && iso !== "XX" ? iso : "Unknown";
  const lat = parseFloat(get("iplatitude","latitude")), lon = parseFloat(get("iplongitude","longitude"));
  return { country, city: get("ipcity","city"),
    ...(Math.abs(lat)<=90 && Math.abs(lon)<=180 ? { latitude: Math.round(lat), longitude: Math.round(lon) } : {}) };
}

export function platform(ua: string, width: number, touch: boolean) {
  const os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch) ? "iOS" :
    /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" :
    /Macintosh/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "Other";
  const browser = /Edg/.test(ua) ? "Edge" : /OPR/.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox" :
    /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Other";
  const device = /iPad|Tablet/.test(ua) || (os==="Android" && !/Mobile/.test(ua)) || (touch && width>=700 && width<1100) ?
    "Tablet" : /Mobile|iPhone/.test(ua) || (touch && width<700) ? "Mobile" : "Desktop";
  return { device, browser, os };
}
