'use strict';
const {Core,workerKey,same,pg,rpc,fetchItem,bulletin,unseal,result,handle}=require('../lib/cloud.cjs');
const {makePoster}=require('../lib/image.cjs');const {publish}=require('../lib/publish.cjs');
async function update(row,patch){await pg(`xyz_social_queue?id=eq.${row.id}&status=eq.processing`,{method:'PATCH',body:{...patch,updated_at:new Date().toISOString()}});}
async function accountRun(account,instant){
 const platform=account.platform;
 for(let n=0;n<(instant?1:2);n++){
  const [row]=await rpc('xyz_claim_social',{p_platform:platform,p_instant:instant||null});if(!row)return;
  let outcome;
  try{
   const key=unseal(platform,account.sealed);
   const item=row.kind==='bulletin'?await bulletin():await fetchItem(row.listing_id);
   if(!item||Core.closed(item))outcome={status:'skipped',last_error:'Expired or unavailable'};
   else{
    const file=platform==='instagram'?null:await makePoster(item);
    const remote=await publish(platform,key,item,file);
    outcome={status:'sent',sent_at:new Date().toISOString(),last_error:null,remote_id:remote};
   }
  }catch(err){
   const retry=!err.uncertain&&row.attempts<3&&!/HTTP (?:400|401|403|404)/.test(err.provider||'');
   outcome={status:err.uncertain?'uncertain':retry?'pending':'failed',last_error:err.provider||'Delivery configuration or database error',next_at:new Date(Date.now()+row.attempts*30*60*1000).toISOString()};
  }
  // A failed acknowledgement is not a failed post. Leave the claim for manual delivery review.
  await update(row,outcome);if(outcome.status!=='sent')return;
 }
}
exports.handler=async event=>{
 try{
  const provided=event.headers?.['x-worker-key'];if(event.httpMethod!=='POST'||!provided||!same(provided,workerKey()))return result(403,{error:'Forbidden.'});
  const parsed=JSON.parse(event.body||'{}'),instant=typeof parsed.id==='string'?parsed.id:null;
  const accounts=await pg('xyz_social_accounts?select=platform,sealed&enabled=eq.true&sealed=not.is.null');
  const done=await Promise.allSettled(accounts.map(account=>accountRun(account,instant)));
  if(done.some(r=>r.status==='rejected'))console.error('A queue claim or acknowledgement failed. Review job state.');
  return result(200,{processed:done.filter(r=>r.status==='fulfilled').length});
 }catch(err){return handle(err);}
};
