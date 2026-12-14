export interface Env {
  GITHUB_CLIENT_ID: string
  GITHUB_CLIENT_SECRET: string
  GITHUB_APP_ID: string
  GITHUB_APP_PRIVATE_KEY: string
  GITHUB_APP_INSTALLATION_ID: string
  GITHUB_OWNER: string
  GITHUB_REPO: string
  ADMIN_ALLOWED_GITHUB_USERS: string
  SESSION_SECRET: string
  SITE_URL: string
}

export const json=(data:unknown,status=200,headers:HeadersInit={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...Object.fromEntries(new Headers(headers))}})
const enc=new TextEncoder()
const b64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
const fromB64url=(text:string)=>{const s=text.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(s+'='.repeat((4-s.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
const cookie=(request:Request,name:string)=>request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''
const hmacKey=(secret:string)=>crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
export function configOk(env:Env){return !!(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET&&env.GITHUB_APP_ID&&env.GITHUB_APP_PRIVATE_KEY&&env.GITHUB_APP_INSTALLATION_ID&&env.GITHUB_OWNER&&env.GITHUB_REPO&&env.ADMIN_ALLOWED_GITHUB_USERS&&env.SESSION_SECRET&&env.SITE_URL)}
export async function makeSession(login:string,env:Env){const payload=b64url(enc.encode(JSON.stringify({login,exp:Date.now()+8*60*60*1000})));const signature=await crypto.subtle.sign('HMAC',await hmacKey(env.SESSION_SECRET),enc.encode(payload));return payload+'.'+b64url(new Uint8Array(signature))}
export async function readSession(request:Request,env:Env){try{const [payload,sig]=cookie(request,'fam_admin').split('.');if(!payload||!sig||!env.SESSION_SECRET)return null;const valid=await crypto.subtle.verify('HMAC',await hmacKey(env.SESSION_SECRET),fromB64url(sig),enc.encode(payload));if(!valid)return null;const value=JSON.parse(new TextDecoder().decode(fromB64url(payload)));if(!value.login||value.exp<Date.now())return null;const allowed=env.ADMIN_ALLOWED_GITHUB_USERS.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);if(!allowed.includes(String(value.login).toLowerCase()))return null;return value.login as string}catch{return null}}
export async function requireAdmin(request:Request,env:Env){if(!configOk(env))return json({error:'تنظیمات امن پنل کامل نشده است. راهنمای ADMIN_SETUP.md را ببین.'},503);if(!await readSession(request,env))return json({error:'برای انجام این کار ابتدا وارد پنل شو.'},401);return null}
export function checkOrigin(request:Request){const origin=request.headers.get('Origin');return !!origin&&origin===new URL(request.url).origin}
export const sessionCookie=(value:string)=>`fam_admin=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`
export const stateCookie=(value:string)=>`fam_oauth_state=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Lax; Max-Age=600`
export const expiredSession='fam_admin=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0'
export const expiredState='fam_oauth_state=; Path=/api/admin; HttpOnly; Secure; SameSite=Lax; Max-Age=0'
