import{checkOrigin,expiredSession,json,readSession,type Env}from'../../_shared/auth'
export async function onRequestPost({request,env}:{request:Request;env:Env}){if(!checkOrigin(request))return json({error:'درخواست از مبدأ معتبر نیست.'},403);if(!await readSession(request,env))return json({ok:true},200,{'set-cookie':expiredSession});return json({ok:true},200,{'set-cookie':expiredSession})}
