const LiveUI=require('./live-ui.js').startServer();
'use strict';
const fs=require('node:fs');const path=require('node:path');const readline=require('node:readline');const {Writable}=require('node:stream');
const {RS_CLOUD}=require('../js/config.js');const C=require('../js/core.js');
const {sources,SiteReader,browserPool,discover,detail}=require('./sources.js');const {compile}=require('./merge.js');const {files}=require('../scripts/seo.cjs');
const root=path.resolve(__dirname,'..'),runtime=path.join(__dirname,'runtime'),cachePath=path.join(__dirname,'visited_cache.json');
const argv=process.argv.slice(2),has=x=>argv.includes('--'+x),arg=(k,d)=>argv.find(v=>v.startsWith('--'+k+'='))?.split('=').slice(1).join('=')||d;
const bounded=(n,min,max,def)=>Number.isInteger(+n)&&+n>=min&&+n<=max?+n:def;
function writeJSON(file,value){const tmp=file+'.writing';fs.writeFileSync(tmp,JSON.stringify(value,null,2),{mode:0o600});fs.renameSync(tmp,file);}
function readCache(){if(!fs.existsSync(cachePath))return {};try{return JSON.parse(fs.readFileSync(cachePath,'utf8'));}catch{throw Error('Invalid visited_cache.json; move it aside and retry.');}}
async function ask(label,hidden=false){if(!process.stdin.isTTY)throw Error('Supply admin credentials via environment or use an interactive terminal.');let silence=false;
 const out=new Writable({write(chunk,_encoding,cb){if(!silence)process.stdout.write(chunk);cb();}});const rl=readline.createInterface({input:process.stdin,output:out,terminal:true});
 process.stdout.write(label);silence=hidden;return new Promise((ok,no)=>{rl.on('SIGINT',()=>{rl.close();no(Error('Cancelled'));});rl.question('',answer=>{rl.close();if(hidden)process.stdout.write('\n');ok(answer);});});}
class Client{
 constructor(){this.session=null;}
 async call(route,{auth=false,method='GET',body,prefer,retry=true}={}){
  const headers={apikey:RS_CLOUD.anonKey,'Content-Type':'application/json'};if(prefer)headers.Prefer=prefer;
  if(auth){if(!this.session)throw Error('Sign in to publish.');headers.Authorization='Bearer '+this.session.access_token;}
  let res;for(let t=0;t<3;t++){try{res=await fetch(RS_CLOUD.url+route,{headers,method,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(90000),redirect:'error'});break;}catch(e){if(t===2)throw e;}}
  if(res.status===401&&auth&&retry){this.session=await this.token('refresh_token',{refresh_token:this.session.refresh_token});return this.call(route,{auth,method,body,prefer,retry:false});}
  if(!res.ok)throw Error('Supabase HTTP '+res.status+' on '+route.split('?')[0]+'. Check project schema, RLS and account permissions.');
  const text=await res.text();return text?JSON.parse(text):null;
 }
 token(grant,body){return this.call('/auth/v1/token?grant_type='+grant,{method:'POST',body});}
 async signIn(){const email=process.env.XYZ_ADMIN_EMAIL||await ask('Supabase admin email: ');const password=process.env.XYZ_ADMIN_PASSWORD||await ask('Password (hidden): ',true);
  this.session=await this.token('password',{email:email.trim(),password});if(!await this.rpc('xyz_is_admin'))throw Error('The account is not an authorised administrator.');}
 rpc(n){return this.call('/rest/v1/rpc/'+n,{method:'POST',auth:true,body:{}});}
 async all(){const rows=[];for(;;){const batch=await this.call('/rest/v1/listings?select=id,type,cat,state,title,org,updated,data&order=updated.desc,id.asc&limit=200&offset='+rows.length);rows.push(...batch.map(C.fromRow));if(batch.length<200)return rows;}}
 async enabled(){const rows=await this.call('/rest/v1/xyz_bot_sources?select=id,enabled',{auth:true});return new Set(rows.filter(x=>x.enabled).map(r=>r.id));}
 async publish(rows){for(let i=0;i<rows.length;i+=25){const batch=rows.slice(i,i+25);const result=await this.call('/rest/v1/listings?on_conflict=id&select=id',{method:'POST',auth:true,prefer:'resolution=merge-duplicates,return=representation',body:batch.map(C.row)});if(result.length!==batch.length)throw Error('Not every listing was written. Verify access.');}}
 log(entries){return this.call('/rest/v1/xyz_bot_runs',{auth:true,method:'POST',prefer:'return=minimal',body:entries});}
 async close(){if(this.session)await this.call('/auth/v1/logout?scope=local',{method:'POST',auth:true,retry:false}).catch(()=>{});}
}
async function collect(enabled,cache,cap,tabs){
 const work=[...enabled],parsed=[],logs=[],visited=[];const browser=browserPool();let pages=[];
 const allowance=Math.max(1,Math.ceil(cap/enabled.length));let remaining=cap;
 try{
  if(!has('http-only'))pages=await browser.start(tabs,!has('show'));
  async function run(worker){
   while(work.length&&remaining>0){const source=work.shift();const reader=new SiteReader(source,pages[worker]);
    const log={source_id:source.id,scanned:0,published:0,skipped:0,status:'ok',detail:''};logs.push(log);let failed=0,cached=0;
    try{
     const candidates=await discover(reader,Math.max(allowance*3,24));
     for(const entry of candidates){if(remaining<=0||log.scanned>=allowance)break;
      if(cache[entry.url]&&Date.now()-cache[entry.url].at<86400000){cached++;continue;}
      remaining--;log.scanned++;LiveUI.push({scanned:(cap-remaining),currentSite:source.name,currentUrl:entry.url});
      try{const row=await detail(reader,entry);if(row){parsed.push(row);visited.push(entry.url);LiveUI.push({found:parsed.length});LiveUI.addFeed(row.type+(row._aiDone?' ? AI':''),row.title.slice(0,85),source.name);}else failed++;}
      catch(err){if(reader.stopped)throw err;failed++;}
     }
     log.detail=`${candidates.length} candidates; ${cached} cached; ${failed} incomplete.`;
     if(!log.scanned&&!cached||failed&&failed===log.scanned)log.status='review';
    }catch(err){log.status='paused';log.detail=String(err.message).slice(0,230);}
    console.log(`[${source.name}] ${log.status}, ${log.scanned} inspected. ${log.detail}`);
   }
  }
  await Promise.all(Array.from({length:tabs},(_,n)=>run(n)));
 }finally{await browser.close();}
 parsed.sort((a,b)=>Number(!!sources.find(s=>s.id===b.sourceSite)?.official)-Number(!!sources.find(s=>s.id===a.sourceSite)?.official)||a.sourceUrl.localeCompare(b.sourceUrl));
 return {parsed,logs,visited};
}
async function main(){
 const live=has('publish'),cleanup=has('cleanup')||live&&process.env.XYZ_AUTO_CLEANUP==='yes';const admin=live||cleanup||has('remote');
 if(has('help'))return console.log('node bot.js [--publish] [--remote] [--http-only] [--show] [--limit=650] [--tabs=4] [--only=id,id] [--enrich] [--cleanup] [--index]');
 fs.mkdirSync(runtime,{recursive:true});const lock=path.join(runtime,'run.lock');if(fs.existsSync(lock))throw Error('A bot run is already locked. If that process ended, remove runtime/run.lock.');
 const fd=fs.openSync(lock,'wx');fs.writeFileSync(fd,String(process.pid));fs.closeSync(fd);
 const client=new Client();
 try{
  console.log('XYZ GOVT JOBS PORTAL | '+(live?'LIVE PUBLISH':'PREVIEW — no listing writes')+' | '+C.today()+' IST');
  if(admin)await client.signIn();
  const cache=readCache(),day=C.today();const prev=cache._day===day?cache._scanned||0:0;
  if(cleanup&&cache._cleanup!==day){if(has('cleanup')&&process.env.XYZ_AUTO_CLEANUP!=='yes'&&(await ask('Permanently delete expired type=job rows? Type DELETE EXPIRED: '))!=='DELETE EXPIRED')throw Error('Cancelled');
    const n=await client.rpc('xyz_cleanup_expired');console.log('Expired jobs permanently deleted: '+n);cache._cleanup=day;writeJSON(cachePath,cache);files(root,await client.all());}
  if(has('cleanup')&&!live)return;
  const choose=arg('only','').split(',').filter(Boolean),remote=admin?await client.enabled():null;
  const available=sources.filter(i=>(!choose.length||choose.includes(i.id))&&(!remote||remote.has(i.id)));
  if(!available.length)return console.log('No sources enabled. Enable permitted sites in Admin → Scraper & logs.');
  const cap=Math.min(700-(live?prev:0),bounded(arg('limit','650'),1,700,650));if(cap<=0)return console.log('Daily inspection limit reached.');
  const stored=await client.all();LiveUI.push({status:'Scraping Live...',totalTarget:cap});console.log(`Read ${stored.length} existing notices. ${available.length} sources; target up to ${cap} inspections.`);
  const {parsed,logs,visited}=await collect(available,cache,cap,bounded(arg('tabs','4'),4,5,4));
  const plan=compile(stored,parsed,{enrichExisting:has('enrich')});
  for(const row of logs){const duplicates=plan.skips.filter(i=>i.source===row.source_id);row.skipped=duplicates.length;const needs=plan.review.filter(i=>i.item.sourceSite===row.source_id).length;
    row.detail=(row.detail+` Review: ${needs}.`+(duplicates.length?' Skipped IDs: '+duplicates.slice(0,4).map(d=>d.existingId).join(', '):'')).slice(0,1700);}
  writeJSON(path.join(runtime,'last-run.json'),{date:day,live,logs,...plan});
  console.log(`${plan.rows.length} candidates ready, ${plan.skips.length} duplicate matches, ${plan.review.length} held for review. See runtime/last-run.json.`);
  if(!live)return;
  const stillEnabled=await client.enabled();const final=plan.rows.filter(i=>stillEnabled.has(i.sourceSite)||has('enrich')&&!i.sourceSite);
  if(final.length){await client.publish(final);await require('./telegram-poster.js').postToTelegram(final);}
  for(const row of logs)row.published=final.filter(x=>x.sourceSite===row.source_id).length;
  for(const u of visited)cache[u]={at:Date.now()};for(const [u,d] of Object.entries(cache))if(!u.startsWith('_')&&Date.now()-d.at>30*86400000)delete cache[u];
  cache._scanned=prev+logs.reduce((n,l)=>n+l.scanned,0);cache._day=day;writeJSON(cachePath,cache);
  await client.log(logs);files(root,await client.all());LiveUI.push({status:'100% Completed! Uploaded '+final.length+' posts',uploaded:final.length});console.log('Uploaded '+final.length+' listings. Local sitemap refreshed.');
  if(has('index')&&final.length){const {ping}=require('./indexing.js');const sent=await ping(final,process.env.XYZ_SITE_URL,process.env.GOOGLE_APPLICATION_CREDENTIALS,bounded(process.env.XYZ_INDEX_LIMIT,1,200,25));console.log('Indexing notifications accepted: '+sent);}
 }finally{await client.close();fs.rmSync(lock,{force:true});}
}
if(require.main===module)main().catch(error=>{console.error(String(error.message).slice(0,450));process.exitCode=1;});
module.exports={Client,collect,main};
