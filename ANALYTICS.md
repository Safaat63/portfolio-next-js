# Visitor analytics

## Activation

The authenticated dashboard lives at `/admin/analytics`. An administrator can choose **Install analytics** if the connected database is missing the tables. No setup runs automatically. Alternatively, set DATABASE_URL explicitly and run `npm run db:analytics`. The repeatable migration creates two tables, four indexes and the settings row. Fresh installations also include these tables in schema.sql. Do not run the sample data initialization against a live portfolio.

Collection defaults to enabled after installation, subject to visitor opt-in. Without the tables the consent prompt stays off and the dashboard explains the missing migration. No historical visits are inferred. The existing SEO migration is independent.

Geography is optional. Set ANALYTICS_GEO_PROVIDER to `cloudflare` or `vercel` only if traffic passes exclusively through a trusted proxy that overwrites its location headers. Leave it unset otherwise. Country, city and rounded map points depend on the headers available. City and coordinates may be absent even when country is available. There are no browser geolocation prompts or external IP lookup requests.

## Reports

- Seven-day summaries appear in the admin overview, blog list and project list. Full reports use Dhaka calendar days and compare the preceding equal period. Today and the current year are incomplete periods.
- The dashboard counts opted-in browsers. Clearing storage, using multiple devices, opting out or blocking scripts affects counts. IDs are random, shortened in reports, and expire locally after 90 days. No attempt is made to match analytics with contact identities. Client-reported events can be inaccurate or forged. Confirm actual inquiries in Messages.
- Sessions are tab-scoped and reset after 30 minutes of inactivity. A browser counts as returning when an earlier retained session exists. An active view updates about every 20 seconds. Idle tabs contribute no active time after 30 seconds of inactivity. Hidden tabs stop sending periodic updates. Live reports expire after 90 seconds and use at most 500 recently updated views.
- Each page view has one row. Cumulative updates carry increasing revisions so stale or duplicated updates cannot inflate totals. Forms, raw user agents, IP addresses, arbitrary query strings, full referring URLs, error text and keystrokes are excluded. Hosting logs have separate retention policies.
- Heatmaps are normalized to 12 horizontal zones and 20 depth bands for each page and device. Active time uses the viewport center. They are approximate when page layouts change. Each view retains up to 100 click zones, 64 actions and 32 animation observations. Analytics identifies possible dead clicks and rapid clicks, without inferring intent.
- Use nonpersonal campaign tags such as `?utm_source=linkedin&utm_medium=profile&utm_campaign=portfolio`. Do not include emails, client names or other personal data in URLs. The first visit in a tab sets its source. Unknown referrals include privacy-protected requests.
- Conversions count sessions with an inquiry. The project funnel requires a project detail visit, contact page and successful submission in that order. Direct inquiries count in overall conversions. A single inquiry may be assisted by several pages.
- Timings are browser-reported percentiles when supported. Missing data is left blank. Real visits, page transitions, consent timing and browser support affect coverage. A low frame-rate sample is below 20 FPS.
- Detailed reports cover the latest 10,000 views across both periods with a warning at the cap. Journeys are limited to 250 sessions and heatmaps to 80 page/device groups. Split large ranges for more detail. JSON exports the dashboard report. CSV exports page statistics. Search accepts an English Queries or Pages CSV from Search Console in memory. No Google account is connected.
- Retention defaults to 90 days. Admins may select 30, 90, 180 or 365 days. Reducing retention requires confirmation and triggers deletion of older visits. Daily cleanup is activity-driven during reporting or new visits. No scheduled job, email alert service, external tracking pixel or session recorder is installed.

## Verification

Run `npx playwright test tests/analytics.spec.ts --workers=1 --output build/analytics-tests` for report logic tests. Use a disposable database for browser tests. Check that an unsigned visitor can decline, change preferences, and navigate after accepting. Verify admin requests are excluded, signed-out reports return 401 and withdrawing removes both tracking IDs. Recheck geography on the actual hosting path before relying on it.
