import type{Env}from'./auth'

const enc=new TextEncoder()
const toB64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
const jsonB64=(value:unknown)=>toB64url(enc.encode(JSON.stringify(value)))
function derLength(n:number){if(n<128)return Uint8Array.of(n);const out:number[]=[];while(n){out.unshift(n&255);n>>=8}return Uint8Array.of(0x80|out.length,...out)}
function der(tag:number,body:Uint8Array){return Uint8Array.from([tag,...derLength(body.length),...body])}
function pkcs8(privatePem:string){const bytes=Uint8Array.from(atob(privatePem.replace(/-----[^-]+-----/g,'').replace(/\s/g,'')),c=>c.charCodeAt(0));if(privatePem.includes('BEGIN PRIVATE KEY'))return bytes;const oid=Uint8Array.of(0x30,0x0d,0x06,0x09,0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x01,0x05,0x00);const inner=der(0x30,Uint8Array.from([0x02,0x01,0x00,...oid,...der(0x04,bytes)]));return inner}
async function appJwt(env:Env){const key=await crypto.subtle.importKey('pkcs8',pkcs8(env.GITHUB_APP_PRIVATE_KEY),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);const now=Math.floor(Date.now()/1000);const data=jsonB64({alg:'RS256',typ:'JWT'})+'.'+jsonB64({iat:now-30,exp:now+8*60,iss:env.GITHUB_APP_ID});const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(data));return data+'.'+toB64url(new Uint8Array(sig))}
const headers=(token:string)=>({'authorization':`Bearer ${token}`,'accept':'application/vnd.github+json','content-type':'application/json','x-github-api-version':'2022-11-28','user-agent':'FAM-Holding-Admin'})
async function github<T>(url:string,token:string,init:RequestInit={}):Promise<T>{const response=await fetch(url,{...init,headers:{...headers(token),...(init.headers||{})}});const data=await response.json().catch(()=>({}));if(!response.ok){const err=new Error(response.status===409||response.status===422?'مخزن سایت هم‌زمان تغییر کرده؛ دوباره بارگیری و تلاش کن.':`خطای GitHub (${response.status}). تنظیم GitHub App و دسترسی مخزن را بررسی کن.`);(err as any).status=response.status;throw err}return data as T}
export async function installationToken(env:Env){const jwt=await appJwt(env);const result=await github<{token:string}>(`https://api.github.com/app/installations/${encodeURIComponent(env.GITHUB_APP_INSTALLATION_ID)}/access_tokens`,jwt,{method:'POST',body:'{}'});return result.token}
export async function loadCatalog(env:Env,token:string){const ref=await github<{object:{sha:string}}>(`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/git/ref/heads/main`,token);const response=await fetch(`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/public/catalog.json?ref=main`,{headers:headers(token)});const file=await response.json() as {content:string;sha:string};if(!response.ok||!file.content)throw new Error('خواندن public/catalog.json از مخزن ناموفق بود.');const bytes=Uint8Array.from(atob(file.content.replace(/\s/g,'')),c=>c.charCodeAt(0));return{catalog:JSON.parse(new TextDecoder().decode(bytes)),commit:ref.object.sha,catalogSha:file.sha}}
export async function publishFiles(env:Env,token:string,catalog:string,uploads:{path:string;base64:string}[]){
  const repo=`${env.GITHUB_OWNER}/${env.GITHUB_REPO}`
  const head=await github<{object:{sha:string}}>(`https://api.github.com/repos/${repo}/git/ref/heads/main`,token)
  const parent=head.object.sha
  const base=await github<{tree:{sha:string}}>(`https://api.github.com/repos/${repo}/git/commits/${parent}`,token)
  const catalogBlob=await github<{sha:string}>(`https://api.github.com/repos/${repo}/git/blobs`,token,{method:'POST',body:JSON.stringify({content:catalog,encoding:'utf-8'})})
  const fileBlobs=await Promise.all(uploads.map(async file=>({path:file.path,mode:'100644',type:'blob',sha:(await github<{sha:string}>(`https://api.github.com/repos/${repo}/git/blobs`,token,{method:'POST',body:JSON.stringify({content:file.base64,encoding:'base64'})})).sha})))
  const tree=await github<{sha:string}>(`https://api.github.com/repos/${repo}/git/trees`,token,{method:'POST',body:JSON.stringify({base_tree:base.tree.sha,tree:[{path:'public/catalog.json',mode:'100644',type:'blob',sha:catalogBlob.sha},...fileBlobs]})})
  const commit=await github<{sha:string;html_url:string}>(`https://api.github.com/repos/${repo}/git/commits`,token,{method:'POST',body:JSON.stringify({message:'Update FAM Holding inventory from admin panel',tree:tree.sha,parents:[parent]})})
  await github(`https://api.github.com/repos/${repo}/git/refs/heads/main`,token,{method:'PATCH',body:JSON.stringify({sha:commit.sha,force:false})})
  return{commit:commit.sha,url:commit.html_url}
}
