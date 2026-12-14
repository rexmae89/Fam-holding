import{json,requireAdmin,type Env}from'../../_shared/auth'
import{installationToken,loadCatalog}from'../../_shared/github'
export async function onRequestGet({request,env}:{request:Request;env:Env}){const denied=await requireAdmin(request,env);if(denied)return denied;try{const token=await installationToken(env);const result=await loadCatalog(env,token);return json({catalog:result.catalog,commit:result.commit})}catch(error){return json({error:error instanceof Error?error.message:'خواندن کاتالوگ ناموفق بود.'},502)}}
