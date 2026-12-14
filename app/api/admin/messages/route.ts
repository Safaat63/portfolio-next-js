import { connected, gmailSend, syncGmail } from "@/lib/gmail";
import { auth } from "@/auth";
import { editorSql as db, type Row } from "@/lib/db";
import { folders, stages, views, pageSize, type Thread } from "@/lib/inbox";
import { mapMessage } from "@/lib/types";
import { replySchema } from "@/lib/validation";
import { checkDelivery, replyEmailHtml, sendEmail } from "@/lib/resend";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

const json = (data: unknown, status=200) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const error = (message:string,status=400) => json({error:message},status);
const ids = z.array(z.uuid()).min(1).max(pageSize);
const action = z.discriminatedUnion("type",[
  z.object({type:z.literal("install")}),
  z.object({type:z.literal("list"),view:z.enum(views),search:z.string().max(150),page:z.number().int().min(1).max(1000000), drafts:z.array(z.uuid()).max(2000)}),
  z.object({type:z.literal("thread"),id:z.uuid()}),
  z.object({type:z.literal("read"),ids,value:z.boolean()}),
  z.object({type:z.literal("star"),ids,value:z.boolean()}),
  z.object({type:z.literal("move"),ids,value:z.enum(folders)}),
  z.object({type:z.literal("stage"),ids,value:z.enum(stages)}),
  z.object({type:z.literal("send"),id:z.uuid(),key:z.uuid(),body:replySchema.shape.body}),
  z.object({type:z.literal("status"),id:z.uuid()}),
]);

function thread(row:Row):Thread {
  return {...mapMessage(row),folder:(row.folder || "Inbox") as Thread["folder"],
    stage:(row.lead_stage || "New lead") as Thread["stage"], starred:!!row.starred, replied:!!row.replied};
}
const accepted = db`EXISTS(SELECT 1 FROM message_replies r WHERE r.message_id=m.id AND r.provider_id IS NOT NULL)`;
const testSender = !process.env.RESEND_FROM_EMAIL?.trim() || /@resend\.dev>?\s*$/i.test(process.env.RESEND_FROM_EMAIL);

async function send(id:string,key:string,body:string) {
  const [row]=await db`SELECT * FROM messages WHERE id=${id} AND folder IN ('Inbox','Archived')`;
  if(!row) return error("Restore this conversation before replying.",409);
  const message=mapMessage(row);
  const gmail=await connected();
  if (!gmail && !process.env.RESEND_API_KEY) return error("Email delivery is not configured. Your draft is safe.",503);
  if (!gmail && testSender) return error("Visitor replies require a verified Resend sender. Open your draft in your email app instead.",403);
  // Reserve the send before calling the provider. A repeated request cannot deliver twice.
  const reserved=await db`
    INSERT INTO message_replies (id,message_id,body) VALUES (${key},${id},${body})
    ON CONFLICT DO NOTHING RETURNING id
  `;
  if(!reserved.length) {
    const [prior]=await db`SELECT provider_id FROM message_replies WHERE id=${key} AND message_id=${id} AND body=${body}`;
    if(prior?.provider_id) return json({ok:true});
    return error("A previous attempt has no confirmed result. Check the provider before sending again.",409);
  }
  let providerId:string;
  try {
    const result=gmail?{id:await gmailSend(message,body)}:await sendEmail({
      to:message.email,subject:"Re: "+message.subject,replyTo:process.env.ADMIN_EMAIL,
      idempotencyKey:"inbox/"+key,
      html:replyEmailHtml({reply:body,originalName:message.name,originalEmail:message.email,originalSubject:message.subject,originalMessage:message.message}),
    });
    if(!result?.id) throw new Error("Missing provider receipt");
    providerId=result.id;
  } catch {
    await db`UPDATE message_replies SET status='unconfirmed' WHERE id=${key}`;
    return error("We could not confirm sending. Check your provider before retrying. The draft was kept.",502);
  }
  try {
    await db.begin(async tx=>{
      await tx`UPDATE message_replies SET status=${gmail?'sent':'accepted'},provider_id=${providerId} WHERE id=${key}`;
      await tx`UPDATE messages SET read=true WHERE id=${id}`;
    });
  } catch {
    return error("The provider accepted your email but history could not be updated. Do not send it again.",503);
  }
  return json({ok:true});
}

export async function POST(req: Request) {
  const session=await auth();
  if(session?.user?.role!=="ADMIN") return error("Sign in as an administrator to access messages.",401);
  if(req.headers.get("sec-fetch-site")!=="same-origin") return error("Invalid origin.",403);
  const input=action.safeParse(await req.json().catch(()=>null));
  if(!input.success) return error("Check your selection or reply length and try again.");
  const a=input.data;
  try {
    if(a.type==="install") {
      const sql=await readFile(join(process.cwd(),"scripts/messages-migration.sql"),"utf8");
      await db.begin(async tx=>{
        await tx`SET LOCAL lock_timeout='3s'`;
        await tx.unsafe(sql).simple();
      });
      return json({ok:true});
    }
    const [schema]=await db`SELECT to_regclass('message_replies') IS NOT NULL AS ready`;
    const ready=!!schema.ready;
    const folder=ready ? db`m.folder` : db`'Inbox'::text`;
    const replied=ready ? accepted : db`false`;
    if(a.type==="list") {
      const q=a.search.trim();
      const filter=a.view==="Drafts" ? db`m.id=ANY(${a.drafts}::uuid[])` :
        a.view==="Unread" ? db`${folder}='Inbox' AND NOT m.read` :
        a.view==="Starred" ? (ready ? db`m.starred AND m.folder IN ('Inbox','Archived')` : db`false`) :
        a.view==="Sent" || a.view==="Replied" ? db`${replied} AND ${folder} IN ('Inbox','Archived')` :
        db`${folder}=${a.view}`;
      const where=db`${filter} AND (strpos(lower(concat_ws(' ',m.name,m.email,m.subject,m.message)),lower(${q}::text))>0
        ${ready && q ? db`OR EXISTS(SELECT 1 FROM message_replies r WHERE r.message_id=m.id AND strpos(lower(r.body),lower(${q}::text))>0)` : db``})`;
      const order=ready && a.view==="Sent" ? db`(SELECT max(created_at) FROM message_replies r WHERE r.message_id=m.id AND r.provider_id IS NOT NULL)` : db`m.created_at`;
      const [rows,[counts]]=await Promise.all([
        db`SELECT m.*, ${replied} AS replied FROM messages m WHERE ${where} ORDER BY ${order} DESC,m.id DESC LIMIT ${pageSize} OFFSET ${(a.page-1)*pageSize}`,
        db`SELECT count(*) FILTER(WHERE ${where})::int AS total,
          count(*) FILTER(WHERE ${folder}='Inbox' AND NOT m.read)::int AS unread,
          max(m.created_at) AS latest FROM messages m`,
      ]);
      return json({ready,items:rows.map(thread),...counts,latest:counts.latest || ""});
    }
    if(a.type==="thread") {
      const [row]=await db`SELECT m.*, ${replied} AS replied FROM messages m WHERE m.id=${a.id}`;
      if(!row)return error("Message no longer available.",404);
      const gmail=ready && await connected();
      let syncError=false;
      if(gmail){try{await syncGmail(thread(row));}catch{syncError=true;}}
      const replies=ready?await db`SELECT id,body,status,created_at AS "createdAt",provider_id IS NOT NULL AND provider_id NOT LIKE 'gmail:%' AS tracked
        FROM message_replies WHERE message_id=${a.id} ORDER BY created_at`:[];
      return json({message:thread(row),replies,testSender:!gmail && testSender,syncError,gmail});
    }
    if(a.type==="read") {
      await db`UPDATE messages SET read=${a.value} WHERE id=ANY(${a.ids}::uuid[])`;
      return json({ok:true});
    }
    if(!ready) return error("Enable inbox features first.",409);
    if(a.type==="send")return await send(a.id,a.key,a.body);
    if(a.type==="status") {
      const [reply]=await db`SELECT provider_id FROM message_replies WHERE id=${a.id}`;
      if(!reply?.provider_id || reply.provider_id.startsWith("gmail:"))return error("No provider receipt available.");
      const status=await checkDelivery(reply.provider_id).catch(()=>null);
      if(!status)return error("Could not refresh delivery status.",502);
      await db`UPDATE message_replies SET status=${status} WHERE id=${a.id}`;
      return json({ok:true});
    }
    if(a.type==="star")await db`UPDATE messages SET starred=${a.value} WHERE id=ANY(${a.ids}::uuid[])`;
    if(a.type==="stage")await db`UPDATE messages SET lead_stage=${a.value} WHERE id=ANY(${a.ids}::uuid[])`;
    if(a.type==="move")await db`UPDATE messages SET folder=${a.value} WHERE id=ANY(${a.ids}::uuid[])`;
    return json({ok:true});
  } catch(e) {
    console.error("Inbox operation failed",a.type,(e as {code?:string}).code);
    return error("Could not complete the inbox request. Check your connection and try again.",503);
  }
}
