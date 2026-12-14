import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { editorSql as db } from "./db";
import { z } from "zod";

const base = "https://gmail.googleapis.com/gmail/v1/users/me";
const owner = process.env.CONTACT_EMAIL_RECIPIENT?.trim().toLowerCase() || "";
export const scopes = ["gmail.send", "gmail.readonly"].map(s => "https://www.googleapis.com/auth/" + s);
export const clientId = process.env.GMAIL_CLIENT_ID || "";
const secret = process.env.GMAIL_CLIENT_SECRET || "";
const keySecret = process.env.AUTH_SECRET || "";
export const configured = !!(clientId && secret && keySecret && z.email().safeParse(owner).success);
function key() {
  return createHash("sha256").update("portfolio-gmail:" + owner + ":" + clientId + ":" + keySecret).digest();
}
async function google<T>(url:string, options: RequestInit):Promise<T> {
  const result = await fetch(url, {...options,cache:"no-store",signal:AbortSignal.timeout(12000)});
  if (!result.ok) throw new Error("Gmail request failed " + result.status);
  return result.json();
}
export async function exchange(params:Record<string,string>) {
  const result = await google<{access_token:string; refresh_token?:string; scope:string}>(
    "https://oauth2.googleapis.com/token", {method:"POST",body:new URLSearchParams({
      client_id:clientId,client_secret:secret,...params
    })});
  if(!result.access_token) throw new Error("Google authorization failed");
  return result;
}
const headers = (token:string) => ({Authorization:"Bearer "+token});
export async function connect(tokens:Awaited<ReturnType<typeof exchange>>) {
  if(!configured || !tokens.refresh_token || !scopes.every(s=>tokens.scope.split(" ").includes(s)))
    throw new Error("Missing Gmail permissions");
  const profile=await google<{emailAddress:string}>(base+"/profile",{headers:headers(tokens.access_token)});
  if(profile.emailAddress.toLowerCase()!==owner) throw new Error("Wrong mailbox");
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",key(),iv);
  const encrypted=Buffer.concat([iv,cipher.update(tokens.refresh_token,"utf8"),cipher.final(),cipher.getAuthTag()]).toString("base64");
  await db.begin(async tx=>{
    await tx`CREATE TABLE IF NOT EXISTS portfolio_gmail (account text PRIMARY KEY, credential text NOT NULL)`
    await tx`CREATE TABLE IF NOT EXISTS portfolio_threads (message_id uuid PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE, account text NOT NULL, thread_id text NOT NULL, anchor text NOT NULL, UNIQUE(account,thread_id))`
    await tx`INSERT INTO portfolio_gmail(account,credential) VALUES (${owner},${encrypted}) ON CONFLICT(account) DO UPDATE SET credential=excluded.credential`
  });
  cached=undefined;
}
let cached:{credential:string;token:string;until:number}|undefined;
async function credential() {
  if(!configured)return;
  const [table]=await db`SELECT to_regclass('portfolio_gmail') AS name`;
  if(!table.name)return;
  const [row]=await db`SELECT credential FROM portfolio_gmail WHERE account=${owner}`;
  return row?.credential as string|undefined;
}
export async function connected(){return !!(await credential());}
async function token(){
  const value=await credential();
  if(!value)throw new Error("Gmail disconnected");
  if(cached?.credential===value && cached.until>Date.now())return cached.token;
  const bytes=Buffer.from(value,"base64");
  const decrypt=createDecipheriv("aes-256-gcm",key(),bytes.subarray(0,12));
  decrypt.setAuthTag(bytes.subarray(-16));
  const refresh=Buffer.concat([decrypt.update(bytes.subarray(12,-16)),decrypt.final()]).toString();
  const result=await exchange({grant_type:"refresh_token",refresh_token:refresh});
  cached={credential:value,token:result.access_token,until:Date.now()+3000000};
  return result.access_token;
}

type Contact = {id:string;email:string;name:string;subject:string;message:string};
type Part = {mimeType?:string;filename?:string;body?:{data?:string};parts?:Part[];headers?:{name:string;value:string}[]};
type Mail = {id:string;threadId:string;internalDate:string;labelIds?:string[];payload:Part};
function header(mail:Mail,name:string){
  return mail.payload.headers?.find(h=>h.name.toLowerCase()===name)?.value.trim()||"";
}
function address(value:string){
  return (value.match(/<([^<>]+)>$/)?.[1]||value).toLowerCase();
}
function plain(part:Part):string{
  if(part.filename)return "";
  if(part.mimeType==="text/plain" && part.body?.data)return Buffer.from(part.body.data,"base64url").toString("utf8");
  return part.parts?.map(plain).find(Boolean)||"";
}
export function compose(c:Contact, reply?:string, ref?:string){
  const email=z.email().parse(c.email);
  const title=c.subject.replace(/[\r\n\u2028\u2029]+/g," ").trim();
  const display=reply ? "Re: "+title.replace(/^(?:re:\s*)+/i,"") : title;
  const subject=display.match(/.{1,14}/gu)!
    .map(s=>"=?UTF-8?B?"+Buffer.from(s).toString("base64")+"?=").join("\r\n ");
  const body=reply||["New portfolio inquiry",c.name,email,"",c.message].join("\n");
  const lines=["From: "+owner,"To: "+(reply?email:owner),"Reply-To: "+(reply?owner:email),"Subject: "+subject];
  if(ref && /^<[^<>\s]+>$/.test(ref))lines.push("In-Reply-To: "+ref,"References: "+ref);
  lines.push("MIME-Version: 1.0","Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","",
    Buffer.from(body).toString("base64").match(/.{1,76}/g)!.join("\r\n"));
  return Buffer.from(lines.join("\r\n")).toString("base64url");
}
async function link(id:string){
  const [row]=await db`SELECT * FROM portfolio_threads WHERE account=${owner} AND message_id=${id}`;
  return row;
}
async function readThread(id:string,access:string){
  const result=await google<{messages:Mail[]}>(base+"/threads/"+encodeURIComponent(id)+"?format=full",{headers:headers(access)});
  return result.messages.filter(m=>!m.labelIds?.some(l=>["DRAFT","TRASH","SPAM"].includes(l)));
}
export async function gmailSend(c:Contact,reply?:string){
  const access=await token();
  const existing=await link(c.id);
  const last=existing?(await readThread(existing.thread_id,access)).at(-1):undefined;
  // Gmail requires a matching subject for an explicit thread ID. Old
  // notifications used a ticket prefix, so let Gmail assign the clean thread.
  const legacy=last && header(last,"subject").includes("[Portfolio "+c.id.slice(0,12)+"]");
  const threadId=legacy?undefined:existing?.thread_id;
  const raw=compose(c,reply,last && header(last,"message-id"));
  const sent=await google<{id:string;threadId:string}>(base+"/messages/send",{
    method:"POST",headers:{...headers(access),"Content-Type":"application/json"},body:JSON.stringify({raw,threadId})
  });
  if(!sent.id||!sent.threadId)throw new Error("Missing Gmail receipt");
  if(!existing)await db`INSERT INTO portfolio_threads(message_id,account,thread_id,anchor) VALUES (${c.id},${owner},${sent.threadId},${reply?"":sent.id})`;
  else if(sent.threadId!==existing.thread_id){
    // Preserve the old thread for replies to previously delivered mail.
    await db.begin(async tx=>{
      await tx`ALTER TABLE portfolio_threads ADD COLUMN IF NOT EXISTS previous_thread_id text`;
      await tx`UPDATE portfolio_threads SET previous_thread_id=thread_id,thread_id=${sent.threadId}
        WHERE message_id=${c.id} AND account=${owner} AND thread_id=${existing.thread_id}`;
    });
  }
  return "gmail:"+sent.id;
}
export async function syncGmail(c:Contact){
  const row=await link(c.id);
  if(!row)return;
  const access=await token();
  const mails=await readThread(row.thread_id,access);
  if(row.previous_thread_id)mails.push(...await readThread(row.previous_thread_id,access));
  const email=c.email.toLowerCase();
  for(const mail of mails){
    if(mail.id===row.anchor || (mail.threadId!==row.thread_id && mail.threadId!==row.previous_thread_id))continue;
    const from=address(header(mail,"from")),to=address(header(mail,"to"));
    const outgoing=mail.labelIds?.includes("SENT") && from===owner && to===email;
    if(!outgoing && !(from===email && to===owner && !mail.labelIds?.includes("SENT")))continue;
    const body=plain(mail.payload).split(/\r?\nOn [^\n]+ wrote:\s*\r?\n/)[0].trim().slice(0,30000)||"Open Gmail to view this message.";
    const uid=createHash("sha256").update(owner+":"+mail.id).digest("hex").slice(0,32);
    const receipt="gmail:"+mail.id;
    await db`INSERT INTO message_replies(id,message_id,body,status,provider_id,created_at) SELECT ${uid}::uuid,${c.id},${body},${outgoing?"sent":"received"},${outgoing?receipt:null},${new Date(Number(mail.internalDate))} WHERE NOT EXISTS (SELECT 1 FROM message_replies WHERE message_id=${c.id} AND (provider_id=${receipt} OR status='sending')) ON CONFLICT DO NOTHING`;
  }
}
