'use strict';
const {Core,sign,same,fetchItem,bulletin,result,handle}=require('../lib/cloud.cjs');
const {makePoster}=require('../lib/image.cjs');
exports.handler=async event=>{
 try{
  const {id,exp,sig}=event.queryStringParameters||{};
  if(!['GET','HEAD'].includes(event.httpMethod)||!id||id.length>300||!/^\d{13}$/.test(exp)||Date.now()>+exp||!same(sig,sign(id,exp)))return result(403,{error:'Invalid or expired image URL.'});
  const item=id==='@bulletin'?await bulletin():await fetchItem(id);if(!item||Core.closed(item))return result(404,{error:'Unavailable'});
  const file=await makePoster(item);return {statusCode:200,headers:{'Content-Type':'image/jpeg','Cache-Control':'public,max-age=300','Content-Length':String(file.length),'X-Robots-Tag':'noindex'},isBase64Encoded:true,body:event.httpMethod==='HEAD'?'':file.toString('base64')};
 }catch(e){return handle(e);}
};
