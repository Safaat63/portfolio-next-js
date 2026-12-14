Title: How I Built a Two-Way Inbox in Next.js with the Gmail API and OAuth 2.0
Slug: nextjs-gmail-api-oauth-two-way-inbox
Tags: Next.js, Gmail API, OAuth 2.0, TypeScript, PostgreSQL, Google Cloud
Excerpt: My portfolio could receive inquiries, but the first time I tried to reply, the email provider returned a 403. Here’s how I connected Gmail to my Next.js dashboard so I could reply from either inbox and keep each conversation together.

Content:
The first email I sent through my portfolio worked. It landed in my own inbox, exactly where I expected it.

The first reply I tried to send to someone else failed.

On the server, I could see two different status codes for the same click. Resend had returned `403`. My Next.js route had turned that into a `502`. In the dashboard, all I knew was that I couldn’t confirm whether the message had gone out.

That distinction mattered. If I sent the reply again, would the visitor get two copies? Or had the first one never left the application?

In this case, the provider had rejected the request outright. Understanding why changed how I built the rest of the inbox.

## Why the contact form worked and the reply failed

I was using Resend’s test sender, `onboarding@resend.dev`. It allowed me to send a notification to the email address associated with my account. Sending a reply to a visitor required a verified sending domain.

I opened **Resend → Domains → Add domain** and entered the domain my portfolio runs under. Resend warned me that another team was already using it. Claiming it would have revoked their access.

I tried the portfolio subdomain next. Resend accepted the name and generated the DNS records, but Cloudflare stopped me at the authorization screen. I had permission to host the site on that subdomain. Someone else managed its DNS.

I could have asked the administrator to add the records. But even with a verified sender, I still had a second problem. If I answered an inquiry from Gmail on my phone, how would I know about that reply the next time I opened my dashboard?

## Designing around one conversation

Imagine a visitor named Maya submits a contact form with the subject “Booking website”. I want to open the notification on my phone, tap **Reply**, and see Maya’s address in the recipient field. If I open the dashboard later, I want to see what I already told her.

I split the work between PostgreSQL and Gmail.

| Component | Responsibility |
| --- | --- |
| Next.js contact form | Validate and save the inquiry |
| PostgreSQL | Keep the original message, lead stage, folder and reply history |
| Gmail API | Send notifications and replies, and retrieve linked conversations |
| Admin inbox | Display the conversation and recover unfinished replies |

The order is important. I save the inquiry before contacting Gmail. If Google is unavailable, the visitor’s message still appears in the dashboard. A successful form submission means the inquiry was saved. It says nothing about email delivery.

## 1. Create a separate Google Cloud project

I opened the [Google Cloud console](https://console.cloud.google.com/) and clicked the project selector in the top bar. The console had already selected a project I used for something else. It would have been easy to enable the API there by mistake.

1. Click **New project**.
2. Enter a descriptive name. I used **Safaat Portfolio Mail**.
3. Click **Create**, then open the notification for the new project and select it.
4. Check the project name in the top bar.
5. Open **APIs & Services → Library**, search for **Gmail API**, and click **Enable**.

I waited until the API page showed **Enabled**. At this point the project could use the Gmail API, but it still had no access to my mailbox.

## 2. Configure Google Auth Platform

From **APIs & Services**, I opened **OAuth consent screen**. Google redirected me to **Google Auth Platform**, where I clicked **Get started**.

I entered the app name, selected my support email, chose **External**, and added my developer contact address. After reviewing the Google API Services User Data Policy, I accepted it and clicked **Create**.

Under **Audience**, I left the app in **Testing**, clicked **Add users**, entered my own Gmail address, and saved it. I checked that the user count showed one test user.

Visitors don’t go through this flow. They can submit the contact form with an address from any email provider. I’m the only person who needs to authorize a mailbox.

> If you’re starting a new project for one Google account, check Google’s [Personal mode and audience options](https://support.google.com/cloud/answer/15549945?hl=en) first. My existing External project can’t be converted to Personal mode.

## 3. Create the OAuth client and register the callback

Under **Google Auth Platform → Clients**, I clicked **Create client**, selected **Web application**, and named it **Safaat Portfolio Local**.

The form had two similar-looking sections. I used **Authorised redirect URIs → Add URI** for the address Google should return to after consent.

```text
http://localhost:3000/api/admin/gmail
```

This is a server route. It receives the authorization code, exchanges it for tokens, and redirects the administrator back to the inbox. Adding the address only under JavaScript origins won’t register that callback.

After creating the client, I saved its ID and secret in the server’s Git-ignored `.env.local` file. Here’s the shape of my local configuration, with placeholders.

```dotenv
AUTH_URL=http://localhost:3000
AUTH_SECRET=replace-with-a-stable-random-secret
CONTACT_EMAIL_RECIPIENT=owner@example.com
GMAIL_CLIENT_ID=your-web-client-id
GMAIL_CLIENT_SECRET=your-web-client-secret
```

If your app already uses Auth.js, keep its existing `AUTH_SECRET`. My implementation derives the token encryption key from that secret, the mailbox address and the OAuth client ID. Changing any of them requires planning for reconnection.

I restarted Next.js after updating the environment. None of the credentials use the `NEXT_PUBLIC_` prefix.

## 4. Connect Gmail from the admin inbox

I opened **Control Center → Messages → Gmail → Connect Gmail**. The application requested two permissions.

- `gmail.send` lets the server send email on my behalf.
- `gmail.readonly` lets it retrieve conversations, including replies I wrote directly in Gmail.

The second permission deserves attention. Google grants read access across the mailbox. The restriction to portfolio conversations comes from my application code. For a separate business project, I’d use a dedicated mailbox to keep that boundary clear.

### What happens after clicking Connect Gmail

The admin route checks the signed-in user’s role, generates a random PKCE verifier, and keeps it in a short-lived HTTP-only cookie. The following excerpt shows how I construct the authorization request. The helper `hash` returns a SHA-256 digest encoded as base64url.

```ts
const verifier = randomBytes(48).toString("base64url");

const params = new URLSearchParams({
  client_id: clientId,
  redirect_uri,
  response_type: "code",
  scope: scopes.join(" "),
  access_type: "offline",
  prompt: "consent",
  state: hash(session.user.id + ":" + verifier),
  code_challenge: hash(verifier),
  code_challenge_method: "S256",
});
```

When Google redirects back, the route checks the session and state, then exchanges the code using the original verifier. I also check the granted scopes and compare the Gmail profile address with `CONTACT_EMAIL_RECIPIENT`. That last check prevents me from accidentally connecting the wrong account when several Google accounts are signed in.

The server encrypts the refresh token with AES-256-GCM before storing it in PostgreSQL. A short-lived access token stays in server memory. Google’s [web server OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server) explains the exchange and offline access.

During testing, Google displayed an unverified-app warning. I checked the project, client and requested permissions before continuing with my own test account. After consent, the browser returned to `/admin/messages?gmail=connected`.

I then used the saved refresh token to obtain a fresh access token and checked the Gmail profile. The address matched, and both requested scopes were present. That proved the connection could survive beyond the first sign-in.

## 5. Make Gmail’s Reply button address the visitor

This was the smallest part of the implementation and the reason I wanted the integration in the first place.

For Maya’s inquiry, the notification uses these headers.

```text
From: owner@example.com
To: owner@example.com
Reply-To: maya@example.org
Subject: Booking website
```

The authenticated mailbox sends the notification to itself. The visitor’s validated address goes into `Reply-To`. When I compose a reply from the dashboard, the addressing changes.

```text
From: owner@example.com
To: maya@example.org
Reply-To: owner@example.com
Subject: Re: Booking website
```

### Why I removed the ticket number

My first version put a short database reference in every subject. I wanted to tell two inquiries called “Booking website” apart. Then I saw the reply from the customer’s side. A personal email looked like an automated support ticket.

I removed the reference from both the notification and the dashboard reply. Changing only the dashboard would have left the old prefix in place whenever I clicked **Reply** in Gmail. Now Maya sees **Re: Booking website** either way on a new inquiry. If she already typed “Re:” in the subject, the dashboard avoids adding it twice.

The dashboard looks up the conversation by the inquiry’s database ID. It never searches the mailbox by subject to decide which customer to reply to.

Before building the email, I validate the address, remove line breaks from the submitted subject, and encode the subject and message body for Unicode. Gmail expects the complete MIME message in a [base64url-encoded raw field](https://developers.google.com/workspace/gmail/api/guides/sending).

## 6. Keep dashboard replies in the same Gmail thread

Gmail returns a message ID and a thread ID when it accepts a send request. I store the notification’s message ID as the anchor and link the thread ID to the original inquiry.

There are three identifiers worth keeping straight.

| Identifier | How I use it |
| --- | --- |
| Gmail message `id` | Recognize a message I’ve already saved |
| Gmail `threadId` | Retrieve the conversation linked to an inquiry |
| Email `Message-ID` header | Reference the previous email when composing a reply |

The Gmail API’s message ID and the email’s `Message-ID` header are easy to confuse. For a dashboard reply, I read the most recent message in the linked thread and use its email header in the outgoing MIME message.

For a new conversation with a matching subject, the send path looks like this.

```ts
const last = (await readThread(threadId, access)).at(-1);
const ref = last && header(last, "message-id");
const raw = compose(contact, reply, ref);

const sent = await google<{
  id: string;
  threadId: string;
}>("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
  method: "POST",
  headers: {
    Authorization: "Bearer " + access,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ raw, threadId }),
});
```

Inside `compose`, I add `In-Reply-To` and `References` when the reference is valid and keep the original subject with its reply prefix. Google documents these requirements in its [Gmail threading guide](https://developers.google.com/workspace/gmail/api/guides/threads).

### What happens to older conversations?

Changing a subject can split a Gmail thread. When the dashboard recognizes an old ticket prefix, it sends the clean subject without forcing the old thread ID. If Gmail assigns a new ID, I keep the previous one too. That way, a reply to an older email can still appear under the same inquiry in the dashboard.

Already delivered emails keep their original subjects. If I reply directly in Gmail to one of those older notifications, I can use **Edit subject** to remove the prefix manually.

## 7. Bring Gmail replies back into the dashboard

When I open an inquiry, the server looks up its saved thread ID. If there’s a match, it fetches that conversation. While the conversation stays open in a visible tab, the dashboard checks again every minute.

The importer skips the original notification, Gmail drafts, spam and trash. It checks the sender and recipient against the owner and visitor addresses. Then it records matching outgoing replies as **Sent** and incoming replies as **Received**.

Suppose I reply to Maya from Gmail on my phone and she answers ten minutes later. The next time I open that inquiry, the importer can pick up both messages. Opening the same inquiry again shouldn’t create another copy.

I use the Gmail receipt to recognize dashboard sends and a stable database key derived from the mailbox and Gmail message ID for imported messages. A database conflict check handles repeated imports.

There are limits to this approach. A fresh email outside the linked thread won’t appear automatically. Closed conversations aren’t continuously monitored. The importer reads plain text, and HTML-only messages may need to be opened in Gmail.

## 8. Handle a failed send without losing the draft

The original 403 taught me to treat a rejected request differently from a request whose outcome is unknown.

Before sending, the dashboard saves a draft locally and the server reserves a reply ID. If the same request arrives again, the server checks that reservation before contacting the provider. A confirmed send clears the draft. An uncertain result leaves it in place.

If Gmail accepts a message and the database write fails immediately afterward, a blind retry could send a duplicate. My first step is to check Gmail’s **Sent** folder. A provider receipt also doesn’t prove that the recipient saw the email.

## What I verified and what still needs a live test

I used a simulated Gmail API and an isolated PostgreSQL database to test the message flow. I checked that the notification used the visitor’s reply address, the dashboard reply targeted the visitor, and the outgoing request included the thread reference. Running the importer twice produced one copy of each matching reply and ignored an unrelated sender.

I verified OAuth separately against my real Google account. I haven’t yet sent a complete live exchange through a second mailbox. My final test is deliberately small.

1. Submit an inquiry from a second address I control.
2. Open the notification in Gmail, click **Reply**, and check the recipient before sending.
3. Confirm the reply arrives in the second mailbox and answer it.
4. Open the inquiry in the dashboard and verify both replies appear once.
5. Reply from the dashboard and check Gmail’s **Sent** folder and the second mailbox.

## Before deploying to a VPS

My local callback only works on the development machine. For deployment, I’ll register the exact HTTPS callback for the live site, set the production origin and secrets on the server, and reconnect Gmail in that environment.

There’s also a deadline that’s easy to miss. With an External OAuth app in Testing and these Gmail permissions, Google issues a refresh token that expires after seven days. A successful refresh on day one doesn’t remove that limit. I’ll need to address the [OAuth publishing requirements](https://support.google.com/cloud/answer/15549945?hl=en) and authorize again before relying on it long term.

The most useful test for this project is still the one I missed at the beginning. I need to sit on the visitor’s side of the conversation, open the email, and reply. Receiving my own notification only tested half the journey.

