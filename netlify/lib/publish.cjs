'use strict';
const crypto=require('node:crypto');
const {site,Core,BRAND,imageURL}=require('./cloud.cjs');
const Poster=require('../../js/poster.js');
const trunc=(s,max)=>Array.from(String(s)).length>max?Array.from(String(s)).slice(0,Math.max(0,max-1)).join('')+'…':s;
function message(platform,item){
 const base=site(),caption=Poster.caption(item,base),lines=caption.split('\n'),url=lines.pop();lines.pop();
 const extra=item.bulletin?'\n'+item.items.slice(0,6).map((v,n)=>`${n+1}. ${trunc(Core.short(v.title),74)}`).join('\n'):'';
 if(platform==='x')return `${trunc(lines[0],89)}\n${BRAND}\n${url}`;
 return `${trunc(lines.join('\n')+extra,platform==='telegram'?620:1400)}\n${BRAND}\n${url}`;
}
function deliveryError(code,uncertain=false){const e=Error('Provider request failed');e.provider=code;e.uncertain=uncertain;throw e;}
async function api(url,options,final=false){
 let r;try{r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(45000)});}catch{deliveryError('Connection or timeout',final);}
 const data=await r.json().catch(()=>({}));if(!r.ok||data.ok===false||data.error||data.errors?.length&&!data.data)deliveryError('Provider HTTP '+r.status,final&&r.status>=500);
 return data;
}
const fileForm=(key,file,fields={})=>{const f=new FormData();for(const [k,v] of Object.entries(fields))f.set(k,v);f.set(key,new Blob([file],{type:'image/jpeg'}),'XYZ.jpg');return f;};
const pct=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
function oauthHeader(url,key){
 const values={oauth_consumer_key:key.apiKey,oauth_nonce:crypto.randomBytes(15).toString('hex'),oauth_signature_method:'HMAC-SHA1',oauth_timestamp:String(Math.floor(Date.now()/1000)),oauth_token:key.accessToken,oauth_version:'1.0'};
 const params=Object.keys(values).sort().map(k=>pct(k)+'='+pct(values[k])).join('&');
 const base=['POST',url,params].map(pct).join('&');values.oauth_signature=crypto.createHmac('sha1',pct(key.apiSecret)+'&'+pct(key.accessSecret)).update(base).digest('base64');
 return 'OAuth '+Object.entries(values).map(([k,v])=>`${k}="${pct(v)}"`).join(', ');
}
async function publish(platform,key,item,jpeg){
 const caption=message(platform,item);let id;
 const version=/^v\d+\.0$/.test(process.env.META_GRAPH_VERSION||'')?process.env.META_GRAPH_VERSION:'v24.0';
 const graph=`https://graph.facebook.com/${version}/`;
 if(platform==='telegram'){
  const data=await api('https://api.telegram.org/bot'+key.token+'/sendPhoto',{method:'POST',body:fileForm('photo',jpeg,{chat_id:key.chatId,caption})},true);id=data.result?.message_id;
 }else if(platform==='facebook'){
  const data=await api(graph+key.pageId+'/photos',{method:'POST',headers:{Authorization:'Bearer '+key.token},body:fileForm('source',jpeg,{message:caption,published:'true'})},true);id=data.post_id||data.id;
 }else if(platform==='instagram'){
  const headers={Authorization:'Bearer '+key.token};
  const media=await api(graph+key.businessId+'/media',{method:'POST',headers,body:new URLSearchParams({image_url:imageURL(item),caption})});
  if(!/^\d+$/.test(media.id))deliveryError('Container rejected');
  let ready=false;for(let round=0;round<10;round++){
   await new Promise(resolve=>setTimeout(resolve,3500));const check=await api(graph+media.id+'?fields=status_code',{headers});
   if(check.status_code==='FINISHED'){ready=true;break;}if(['ERROR','EXPIRED'].includes(check.status_code))deliveryError('Container processing failed');
  }
  if(!ready)deliveryError('Container not ready');
  id=(await api(graph+key.businessId+'/media_publish',{method:'POST',headers,body:new URLSearchParams({creation_id:media.id})},true)).id;
 }else if(platform==='x'){
  const mediaURL='https://api.x.com/2/media/upload',postURL='https://api.x.com/2/tweets';
  const media=await api(mediaURL,{method:'POST',headers:{Authorization:oauthHeader(mediaURL,key)},body:fileForm('media',jpeg,{media_category:'tweet_image'})});
  if(!media.data?.id)deliveryError('Media rejected');
  const r=await api(postURL,{method:'POST',headers:{Authorization:oauthHeader(postURL,key),'Content-Type':'application/json'},body:JSON.stringify({text:caption,media:{media_ids:[String(media.data.id)]}})},true);
  id=r.data?.id;
 }else deliveryError('Unsupported platform');
 if(!id)deliveryError('Unknown provider response',true);return String(id).slice(0,150);
}
module.exports={publish,message,oauthHeader};
