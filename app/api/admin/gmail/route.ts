import { auth } from "@/auth";
import { clientId, configured, connect, exchange, scopes } from "@/lib/gmail";
import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const path="/api/admin/gmail";
const cookie="portfolio_google_pkce";
const hash=(value:string)=>createHash("sha256").update(value).digest("base64url");

export async function GET(req:NextRequest){
  const session=await auth();
  if(session?.user?.role!=="ADMIN")return new Response(null,{status:403});
  const origin=new URL(process.env.AUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).origin;
  const redirect_uri=origin+path;
  const finish=(status:string)=>{
    const response=NextResponse.redirect(origin+"/admin/messages?gmail="+status);
    response.cookies.set(cookie,"",{path,maxAge:0});
    response.headers.set("Referrer-Policy","no-referrer");
    return response;
  };
  if(!configured)return finish("setup");
  const query=req.nextUrl.searchParams;
  if(query.has("start")){
    const verifier=randomBytes(48).toString("base64url");
    const params=new URLSearchParams({client_id:clientId,redirect_uri,response_type:"code",
      scope:scopes.join(" "),access_type:"offline",prompt:"consent",login_hint:process.env.CONTACT_EMAIL_RECIPIENT!,
      state:hash(session.user.id+":"+verifier),code_challenge:hash(verifier),code_challenge_method:"S256"});
    const response=NextResponse.redirect("https://accounts.google.com/o/oauth2/v2/auth?"+params);
    response.cookies.set(cookie,verifier,{path,httpOnly:true,sameSite:"lax",secure:origin.startsWith("https:"),maxAge:600});
    return response;
  }
  const code=query.get("code"),verifier=req.cookies.get(cookie)?.value;
  if(!verifier || !code || hash(session.user.id+":"+verifier)!==query.get("state"))return finish("failed");
  try{
    await connect(await exchange({code,code_verifier:verifier,redirect_uri,grant_type:"authorization_code"}));
    return finish("connected");
  }catch{return finish("failed");}
}
