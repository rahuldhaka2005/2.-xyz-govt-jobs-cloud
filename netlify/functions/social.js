'use strict';
const {pg,rpc,platformSpecs,requireAdmin,seal,unseal,site,secret,workerKey,result,fail,handle}=require('../lib/cloud.cjs');
exports.handler=async event=>{
 try{
  if(event.httpMethod!=='POST')return result(405,{error:'POST only.'});
  if(!event.body||Buffer.byteLength(event.body)>20000)fail('Invalid request size.');
  await requireAdmin(event);secret();workerKey();site();
  let body;try{body=JSON.parse(event.body);}catch{fail('Invalid JSON.');}
  const {action,platform}=body;
  if(action==='status'){
   const [accounts,events]=await Promise.all([pg('xyz_social_accounts?select=platform,enabled,daily_cap,sealed'),pg('xyz_social_queue?select=platform,listing_id,status,updated_at,last_error&order=updated_at.desc&limit=40')]);
   return result(200,{accounts:accounts.map(({platform,enabled,daily_cap,sealed})=>({platform,enabled,daily_cap,configured:!!sealed})),events});
  }
  if(action==='blast'){
   if(typeof body.id!=='string'||!body.id||body.id.length>300)fail('Invalid notice.');
   const n=await rpc('xyz_enqueue_social',{p_id:body.id,p_instant:true});if(!n)return result(200,{message:'No new delivery: check enabled networks, duplicates and expiry.'});
   let launched=false;
   try{const r=await fetch(site()+'/.netlify/functions/social-background',{method:'POST',headers:{'Content-Type':'application/json','x-worker-key':workerKey()},body:JSON.stringify({id:body.id}),redirect:'error',signal:AbortSignal.timeout(8000)});launched=r.status===202;}catch{}
   return result(202,{message:`Queued for ${n} networks. `+(launched?'Dispatch requested. Check the queue for delivery status.':'The scheduled worker will pick this up.')});
  }
  if(!Object.hasOwn(platformSpecs,platform)||!['save','disconnect'].includes(action))fail('Unknown action or network.');
  const spec=platformSpecs[platform];const path='xyz_social_accounts?platform=eq.'+platform;
  const account=(await pg(path+'&select=platform,sealed,daily_cap'))[0];if(!account)fail('Install the social queue schema first.',503);
  const next={updated_at:new Date().toISOString()};
  if(action==='disconnect')Object.assign(next,{enabled:false,sealed:null});
  else{
   if(typeof body.enabled!=='boolean'||!Number.isInteger(body.cap)||body.cap<spec.min||body.cap>spec.max)fail('Check the daily cap and switch.');
   const creds=unseal(platform,account.sealed);
   for(const k of spec.fields){const value=body.secrets?.[k];if(value!==undefined){if(typeof value!=='string'||value.length>3000||/[\r\n]/.test(value))fail('Invalid credential format.');creds[k]=value.trim();}}
   if(body.enabled||Object.keys(creds).length){if(spec.fields.some(k=>!creds[k]))fail('Enter all required credentials.');
    if(platform==='telegram'&&(!/^\d+:[A-Za-z0-9_-]+$/.test(creds.token)||!/^(@[A-Za-z0-9_]{4,}|-?\d+)$/.test(creds.chatId)))fail('Check your bot token and chat ID.');
    if(['instagram','facebook'].includes(platform)&&!/^\d+$/.test(creds.businessId||creds.pageId))fail('Account ID must be numeric.');
    next.sealed=seal(platform,creds);
   }
   next.enabled=body.enabled;next.daily_cap=body.cap;
  }
  await pg(path,{method:'PATCH',body:next});
  if(action==='disconnect')await pg('xyz_social_queue?platform=eq.'+platform+'&status=eq.pending',{method:'PATCH',body:{status:'skipped',last_error:'Account disconnected',updated_at:next.updated_at}});
  return result(200,{ok:true});
 }catch(e){return handle(e);}
};
