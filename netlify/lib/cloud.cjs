'use strict';
const crypto=require('node:crypto');
const {RS_CLOUD,BRAND}=require('../../js/config.js');
const Core=require('../../js/core.js');
const platformSpecs={
 telegram:{fields:['token','chatId'],min:80,max:120},instagram:{fields:['token','businessId'],min:12,max:18},
 facebook:{fields:['token','pageId'],min:20,max:25},x:{fields:['apiKey','apiSecret','accessToken','accessSecret'],min:35,max:45}
};
function fail(message,status=400){const ex=new Error(message);ex.status=status;throw ex;}
function env(k){const value=process.env[k];if(!value)fail('Server configuration incomplete.',503);return value;}
function site(){const raw=process.env.XYZ_SITE_URL||process.env.URL||'';if(!Core.url(raw,true))fail('Set the public HTTPS site URL.',503);return new URL(raw).origin;}
function secret(){const s=env('SOCIAL_ENCRYPTION_KEY');if(s.length<32)fail('Use an encryption key of at least 32 characters.',503);return crypto.createHash('sha256').update(s).digest();}
function workerKey(){const s=env('XYZ_WORKER_TOKEN');if(s.length<32)fail('Use a worker key of at least 32 characters.',503);return s;}
const same=(a,b)=>crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(),crypto.createHash('sha256').update(String(b)).digest());
function seal(platform,value){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',secret(),iv);cipher.setAAD(Buffer.from(platform));const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return {iv:iv.toString('base64'),ct:data.toString('base64'),tag:cipher.getAuthTag().toString('base64')};}
function unseal(platform,value){if(!value)return {};const dec=crypto.createDecipheriv('aes-256-gcm',secret(),Buffer.from(value.iv,'base64'));dec.setAAD(Buffer.from(platform));dec.setAuthTag(Buffer.from(value.tag,'base64'));return JSON.parse(Buffer.concat([dec.update(Buffer.from(value.ct,'base64')),dec.final()]).toString('utf8'));}
const result=(statusCode,body,headers={})=>({statusCode,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers},body:JSON.stringify(body)});
function handle(e){return result(e.status||500,{error:e.status?e.message:'Publishing service unavailable. Check configuration and SQL.'});}
async function rest(path,{method='GET',body,service=false,token,prefer}={}){
 const key=service?env('SUPABASE_SERVICE_ROLE_KEY'):RS_CLOUD.anonKey;
 const headers={apikey:key,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;else if(service&&key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 if(prefer)headers.Prefer=prefer;
 const r=await fetch(RS_CLOUD.url+'/rest/v1/'+path,{headers,method,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)fail(r.status===401||r.status===403?'Access denied.':'Database request failed. Verify the schema and permissions.',r.status===401?401:r.status===403?403:502);
 const text=await r.text();return text?JSON.parse(text):null;
}
const pg=(path,opts={})=>rest(path,{...opts,service:true});
const rpc=(name,body)=>pg('rpc/'+name,{method:'POST',body});
async function requireAdmin(event){const h=event.headers||{};const val=(h.authorization||h.Authorization||'').match(/^Bearer ([\w.=-]+)$/i);if(!val)fail('Sign in required.',401);
 const allowed=await rest('rpc/xyz_is_admin',{method:'POST',token:val[1],body:{}});if(allowed!==true)fail('Admin access required.',403);
}
const columns='id,type,cat,state,title,org,updated,data';
async function fetchItem(id){if(typeof id!=='string'||!id||id.length>300)return null;
 const a=await rest(`listings?select=${columns}&id=eq.${encodeURIComponent(id)}&limit=1`);return a[0]?Core.fromRow(a[0]):null;}
async function everyItem(max=49000){let data=[];for(;data.length<max;){const rows=await rest(`listings?select=${columns}&order=updated.desc,id.asc&limit=500&offset=${data.length}`);if(!rows.length)break;data.push(...rows.map(Core.fromRow));if(rows.length<500)break;}return data.slice(0,max);}
async function bulletin(){
 const top=(await everyItem()).filter(i=>!Core.closed(i)).sort((a,b)=>Core.priority(b)-Core.priority(a)||b.updated.localeCompare(a.updated)||(+b.vacancies||0)-(+a.vacancies||0)||a.title.localeCompare(b.title)).slice(0,50);
 if(!top.length)return null;
 return {id:'bulletin-'+Core.today(),type:'news',title:`Daily Top ${top.length} · Government jobs & exam updates`,bulletin:true,vacancies:top.length,pay:'20:00 IST',items:top};
}
const sign=(id,exp)=>crypto.createHmac('sha256',secret()).update(`poster:${id}:${exp}`).digest('base64url');
function imageURL(i){const key=i.bulletin?'@bulletin':i.id;const until=Date.now()+4*3600000;return site()+'/.netlify/functions/poster?'+new URLSearchParams({id:key,exp:String(until),sig:sign(key,until)});}
module.exports={BRAND,Core,platformSpecs,env,site,secret,workerKey,same,seal,unseal,result,fail,handle,rest,pg,rpc,requireAdmin,fetchItem,everyItem,bulletin,sign,imageURL};
