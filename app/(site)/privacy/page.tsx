import { pageMetadata } from "@/lib/site";
import { settings } from "@/lib/analytics/store";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata("/privacy","Privacy","How Safaat Munazat’s portfolio handles optional audience measurements, browser preferences and contact inquiries.");
export default async function Privacy() {
  const config = await settings().catch(()=>null);
  return <article className="mx-auto max-w-3xl space-y-6 px-6 pb-24 pt-32 text-base leading-8 text-zinc-300">
    <h1 className="text-4xl font-bold text-white">Privacy and visitor analytics</h1>
    <p>You can browse and contact me without accepting analytics. {config?.enabled ? "Activity is measured automatically during a visit. A temporary random ID links pages as you navigate this site. It is kept in memory and resets on a full reload or after 30 minutes of inactivity. Use Analytics preferences below the footer to turn off measurement or allow returning visitor recognition." : "Optional analytics is currently disabled."} Browsers that send Global Privacy Control or Do Not Track are excluded.</p>
    <h2 className="text-2xl font-semibold text-white">What gets measured</h2>
    <p>With permission, this site uses a random browser ID for up to 90 days and a tab session that resets after 30 minutes of inactivity. The choice stays in local storage until changed or cleared. Withdrawing consent stops future tracking and removes the browser and session IDs.</p>
    <p>Automatic analytics records visited pages, timestamps, active time, scrolling, coarse click and attention zones, selected actions, form success or failure, animation performance and technical errors. It also records the referring domain, campaign tags, browser and device categories, screen size, language, time zone and approximate geography when available.</p>
    <p>Measurements are stored in the portfolio database. They exclude form text, keystrokes, raw IP addresses, exact street addresses and session recordings. Hosting providers may process network addresses to serve requests. Analytics records are kept for {config?.retention ?? 90} days with cleanup on subsequent site activity. They are not used for advertising.</p>
    <h2 className="text-2xl font-semibold text-white">Contact inquiries</h2>
    <p>Your name, email address, subject and message are stored separately to respond to your request. Messages may be delivered by email. For privacy questions, email <a className="text-yellow-300 underline" href="mailto:safaatmunajat63@gmail.com">safaatmunajat63@gmail.com</a>.</p>
  </article>;
}
