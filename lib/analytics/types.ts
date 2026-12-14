export const actions = [
  "View work", "Contact CTA", "Project details", "All projects", "Live website",
  "Desktop preview", "Mobile preview", "GitHub", "LinkedIn", "Twitter", "Email",
  "Article", "Contents", "Internal link", "External link", "Section reached", "Contact sent", "Contact failed",
  "Script error", "Failed request", "Image error", "404", "Dead click", "Rapid clicks",
] as const;
export type Action = typeof actions[number];
export type EventItem = { action: Action; at: number; label?: string };
export type Measurements = Partial<Record<"LCP" | "INP" | "CLS" | "FCP" | "TTFB", number>>;
export type Scene = { name: string; seconds: number; fps: number; manual: boolean };
export type Stats = {
  active: number; depth: number; state: "active" | "idle" | "away";
  events: EventItem[]; heat: number[]; attention: number[];
  vitals: Measurements; scenes: Scene[];
};
export type ClientView = Stats & {
  view: string; visitor: string; session: string; path: string; revision: number;
  referrer: string; source: string; campaign: string; medium: string;
  language: string; zone: string; screen: string; width: number; touch: boolean;
};
export type Details = Omit<ClientView, "view" | "visitor" | "session" | "path" | "revision" | "width" | "touch"> & {
  basic?:boolean; country: string; city: string; device: string; os: string; browser: string;
  latitude?: number; longitude?: number;
};
export type Visit = {
  visitor: string; session: string; path: string;
  started: number; seen: number; first: number; firstSession: string; details: Details;
};
export const periods = ["Today","Yesterday","7 days","30 days","90 days","This year","Custom"] as const;
export const DAY = 86400000;
export const dhaka = 6 * 3600000;
export const dateKey = (time: number) => new Date(time + dhaka).toISOString().slice(0,10);
export function range(period: string, now = Date.now()) {
  const end = dateKey(now);
  if (period === "Yesterday") return [dateKey(now-DAY), dateKey(now-DAY)];
  if (period === "This year") return [end.slice(0,4)+"-01-01",end];
  const days = parseInt(period) || 1;
  return [dateKey(now-(days-1)*DAY), end];
}
