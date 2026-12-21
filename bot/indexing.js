'use strict';
const fs=require('node:fs');const crypto=require('node:crypto');const C=require('../js/core.js');const {locationFor}=require('../scripts/seo.cjs');
const base=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
async function ping(items,site,file,limit){
 if(!C.url(site,true)||!file||!fs.existsSync(file))throw Error('Set XYZ_SITE_URL and GOOGLE_APPLICATION_CREDENTIALS.');
 const credentials=JSON.parse(fs.readFileSync(file,'utf8'));const now=Math.floor(Date.now()/1000);
 const auth='https://oauth2.googleapis.com/token';const data=base({alg:'RS256',typ:'JWT'})+'.'+base({iss:credentials.client_email,scope:'https://www.googleapis.com/auth/indexing',aud:auth,iat:now,exp:now+3500});
 const token=data+'.'+crypto.sign('RSA-SHA256',Buffer.from(data),credentials.private_key).toString('base64url');
 const res=await fetch(auth,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:token}),signal:AbortSignal.timeout(18000)});
 if(!res.ok)throw Error('Indexing authorisation failed.');const {access_token}=await res.json();let count=0;
 for(const item of items.filter(i=>i.type==='job'&&i.datePosted&&i.lastDate&&i.org&&i.location&&i.links?.apply&&!C.closed(i)).slice(0,Math.min(limit,200))){
  const url=locationFor(new URL(site).origin,item);const r=await fetch('https://indexing.googleapis.com/v3/urlNotifications:publish',{method:'POST',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},body:JSON.stringify({url,type:'URL_UPDATED'}),signal:AbortSignal.timeout(18000)});
  if(!r.ok)throw Error('Indexing request rejected: HTTP '+r.status);count++;
 }
 return count;
}
module.exports={ping};
