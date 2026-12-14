import{configOk,json,readSession}from'../../_shared/auth'
export async function onRequestGet({request,env}:{request:Request;env:any}){if(!configOk(env))return json({authenticated:false,configured:false});const login=await readSession(request,env);return json({authenticated:!!login,login:login||null,configured:true})}
