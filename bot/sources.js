'use strict';
const path=require('node:path');const fs=require('node:fs');const cheerio=require('cheerio');const robotsParser=require('robots-parser');
const {setTimeout:wait}=require('node:timers/promises');
const Core=require('../js/core.js');const Extract=require('../js/extract.js');const DeepAI=require('./deep-ai.js');const sources=require('../js/source-list.js');
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';const BOT='Googlebot';
const blocked=html=>/cf-chl-|challenge-platform\/|<title>[^<]*(?:Just a moment|Access Denied|Attention Required|Human Verification|captcha)/i.test(html);
const bare=h=>h.replace(/^www\./,'');
function localURL(raw,base){try{const u=new URL(raw,base),host=new URL(base).hostname;
 if(u.protocol!=='https:'||u.port||u.username||u.password||bare(u.hostname)!==bare(host))return '';
 for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid)/i.test(k))u.searchParams.delete(k);
 u.hash='';return u.href;}catch{return '';}}
function plain(s){return Core.clean(s).replace(/\s+/g,' ');}
function likely(s){if(/\b(?:cbse|icse|isc|ncert|bihar board|up board|rbse|mpbse|class\s*(?:6|7|8|9|10|11|12)(?:th)?\s+(?:maths?|science|biology|physics|chemistry|english|hindi|economics|history|geography|syllabus|time\s*table|date\s*sheet))\b/i.test(s))return false;return /recruit|vacan|result|card|answer[- ]?key|syllabus|admission|exam|jobs?|advt|notifications?|apprentice|merit|walk-in|notice|selection|shortlist|counselling|भर्ती|परिणाम|उत्तर कुंजी/i.test(s);}
function acceptable(u,source){if(!u)return false;const pathname=new URL(u).pathname;return pathname.length>6&&!/\.(?:jpg|gif|png|zip|css|mp4|xlsx?|docx?|json|webp)$/i.test(pathname)&&!/(?:\/tag\/|\/page\/|\/category\/|contact-us|privacy-policy|\/feed\/|\/author\/|advertise|\/wp-json\/|sitemap.*xml|about-us|login\.php)/i.test(pathname)&&(!/\.pdf$/i.test(pathname)||source.official);}
async function bodyText(r,max=4500000){if(!r.body)return '';let size=0;const parts=[];for await(const chunk of r.body){size+=chunk.length;if(size>max)throw Error('Response exceeds size limit');parts.push(chunk);}return Buffer.concat(parts).toString('utf8');}
class SiteReader{
 constructor(source,page,pace=1800){this.s=source;this.page=page;this.interval=Math.max(1500,pace);this.nextAt=0;this.stopped=false;this.robots=new Map();}
 async pause(){const delay=this.nextAt-Date.now();if(delay>0)await wait(delay);this.nextAt=Date.now()+this.interval+Math.floor(Math.random()*850);}
 stop(message){this.stopped=true;throw Error(message);}
 async wire(url){await this.pause();const res=await fetch(url,{headers:{'User-Agent':UA,Accept:'application/rss+xml,application/atom+xml,application/xml,text/html,text/plain;q=0.9'},redirect:'manual',signal:AbortSignal.timeout(27000)});
 if([401,403,429,503].includes(res.status)&&!this.page){await res.body?.cancel();this.stop('HTTP '+res.status);}return res;}
 async policy(target){const origin=new URL(target).origin;if(this.robots.has(origin))return this.robots.get(origin);
  let url=origin+'/robots.txt',text='';
  for(let hop=0;hop<4;hop++){
   const res=await this.wire(url);if([404,410].includes(res.status))break;
   if(res.status>=300&&res.status<400){const t=localURL(res.headers.get('location')||'',url);await res.body?.cancel();if(!t||hop===3)this.stop('Undetermined robots policy');url=t;continue;}
   if(!res.ok)break;text=await bodyText(res,550000);
   if(blocked(text)||/<html\b/i.test(text))break;break;
  }
  const policy=robotsParser(origin+'/robots.txt',text);this.robots.set(origin,policy);
  this.interval=Math.max(this.interval,(policy.getCrawlDelay(BOT)||0)*1000);this.nextAt=Math.max(this.nextAt,Date.now()+this.interval);return policy;
 }
 async read(raw,render=false){if(this.stopped)throw Error('Source paused');let url=localURL(raw,this.s.home);if(!url)return null;
  for(let hop=0;hop<4;hop++){
   const p=await this.policy(url);if(p.isAllowed(url,BOT)===false)return null;
   const r=await this.wire(url);if(r.status>=300&&r.status<400){const location=r.headers.get('location');await r.body?.cancel();url=location?localURL(location,url):'';if(!url)return null;continue;}
   if([401,403,429,503].includes(r.status)&&this.page){await r.body?.cancel();const t=await this.render(url,{isAllowed:()=>true});return t?{url,text:t}:null;}if(!r.ok||/application\/(pdf|octet-stream)/i.test(r.headers.get('content-type')||'')){await r.body?.cancel();return null;}
   let text=await bodyText(r);if(blocked(text)){if(this.page){text=await this.render(url,{isAllowed:()=>true});}else this.stop('Blocked');}
   if(render&&this.page&&((text.match(/<a\s/ig)||[]).length<3||/<(?:app-root|div id="root")>\s*<\//i.test(text))){text=await this.render(url,p);}
   return {url,text};
  }return null;
 }
 async render(url,robots){
  await this.pause();const tab=this.page,origin=new URL(url).origin;
  const gate=async route=>{const request=route.request();const u=new URL(request.url());
    if(u.origin!==origin||request.method()!=='GET'||robots.isAllowed(u.href,BOT)===false||!['document','script','xhr','fetch'].includes(request.resourceType()))return route.abort();
    return route.continue();};
  await tab.route('**/*',gate);
  try{const response=await tab.goto(url,{waitUntil:'domcontentloaded',timeout:30000});if(!response||!response.ok())this.stop('Browser request refused');
   await tab.waitForSelector('article,main,h1,table',{timeout:4500}).catch(()=>{});const text=await tab.content();if(blocked(text))this.stop('Access challenge; stopped');return text;
  }finally{await tab.goto('about:blank').catch(()=>{});await tab.unroute('**/*',gate);}
 }
}
function browserPool(){const {chromium}=require('playwright');let context;
 return {async start(tabs,headless){const dir=path.join(__dirname,'runtime','chrome');fs.mkdirSync(dir,{recursive:true});
   const cfg={headless,userAgent:UA,acceptDownloads:false,serviceWorkers:'block',viewport:null,args:['--start-maximized'],locale:'en-IN'};
   try{context=await chromium.launchPersistentContext(dir,{...cfg,...(process.env.XYZ_CHROME_PATH?{executablePath:process.env.XYZ_CHROME_PATH}:{channel:'chrome'})});}catch(err){if(/profile.*(in use|lock)|ProcessSingleton/i.test(err.message))throw Error('Chrome profile already in use. Close the other run.');context=await chromium.launchPersistentContext(dir,cfg);}
   const pages=context.pages();while(pages.length<tabs)pages.push(await context.newPage());return pages.slice(0,tabs);},
  async close(){if(context)await context.close();}};}
function parseIndex(source,text,base,style){const $=cheerio.load(text,style==='html'?{}:{xmlMode:true});const found=[];
 const add=(url,title='',date='',line='')=>{const u=localURL(plain(url),base);if(acceptable(u,source)&&u!==base&&likely(title+' '+u+' '+line))found.push({url:u,title:plain(title).slice(0,320),date:plain(date).slice(0,50),line:plain(line).slice(0,500),base});};
 if(style==='feed')$('item,entry').each((i,v)=>{const el=$(v),url=el.find('link[rel="alternate"]').attr('href')||el.find('link').first().text()||el.find('link').attr('href');add(url,el.find('title').first().text(),el.find('pubDate,published,updated').first().text());});
 else if(style==='sitemap')$('url').each((i,v)=>add($(v).children('loc').text(),'',$(v).children('lastmod').text()));
 else{
  $('header,footer,nav,aside,.sidebar,form').remove();$('a[href]').each((i,v)=>{const el=$(v),href=el.attr('href');if(!href||/^(#|mailto|tel|javascript)/i.test(href))return;
   const isPDF=/\.pdf(?:\?|$)/i.test(href),tr=el.closest('tr');const line=plain(tr.length?tr.text():el.closest('li').text());
   const title=isPDF&&source.official&&line?line:plain(el.text()||el.attr('title'));
   if(title.length<9||/^(read more|click here|home|view all|login|notifications?)$/i.test(title))return;
   add(href,title,'',line);
  });
 }
 return found;
}
async function discover(reader,budget){
 const s=reader.s,seen=new Map();const add=items=>{for(const a of items)if(!seen.has(a.url))seen.set(a.url,a);};
 const get=async(url,render=false)=>{try{return await reader.read(url,render);}catch(err){if(reader.stopped)throw err;return null;}};
 if(s.feed){const r=await get(s.feed);if(r)add(parseIndex(s,r.text,r.url,'feed'));}
 if(s.sitemap&&seen.size<budget){
  const r=await get(s.sitemap);if(r){const $=cheerio.load(r.text,{xmlMode:true});const children=$('sitemap>loc').toArray().map(el=>plain($(el).text())).filter(u=>/post|article|job|exam|sitemap[.?_-]/i.test(u)&&!/(?:author|image|categories|tags|page-|stories)/i.test(u));
   add(parseIndex(s,r.text,r.url,'sitemap').sort((a,b)=>b.date.localeCompare(a.date)));
   for(const u of [...new Set([children.at(-1),children[0]])].filter(Boolean)){if(seen.size>=budget)break;const child=await get(u);if(child)add(parseIndex(s,child.text,child.url,'sitemap').sort((a,b)=>b.date.localeCompare(a.date)));}
  }
 }
 for(const p of s.paths){const r=await get(p,true);if(r){const items=parseIndex(s,r.text,r.url,'html');for(const a of items)if(!seen.has(a.url))seen.set(a.url,a);}}
 const all=[...seen.values()],jobs=all.filter(x=>!/syllabus|admission|admit|hall-ticket|call-letter|answer-key|result/i.test(x.url+' '+x.title)),admits=all.filter(x=>/admit|hall-ticket|call-letter/i.test(x.url+' '+x.title)),results=all.filter(x=>/result|answer-key/i.test(x.url+' '+x.title)),syl=all.filter(x=>/syllabus|admission/i.test(x.url+' '+x.title)),mix=[];const m=Math.max(jobs.length,admits.length,results.length,syl.length);for(let i=0;i<m;i++){if(jobs[i*2])mix.push(jobs[i*2]);if(jobs[i*2+1])mix.push(jobs[i*2+1]);if(admits[i])mix.push(admits[i]);if(results[i])mix.push(results[i]);if(syl[i])mix.push(syl[i]);}return [...new Set([...mix,...all])].filter(x=>!x.date||!Number.isFinite(Date.parse(x.date))||Date.now()-Date.parse(x.date)<105*86400000);
}
const safeDirect=u=>{try{const h=bare(new URL(u).hostname);return !sources.some(x=>!x.official&&bare(new URL(x.home).hostname)===h)&&!/(^|\.)(t\.me|whatsapp\.com|wa\.me|facebook\.com|instagram\.com|youtube\.com|youtu\.be|twitter\.com|x\.com|bit\.ly|t\.co|tinyurl\.com|googleadservices\.com|doubleclick\.net)$/i.test(h);}catch{return false;}};
function linksFrom(root,$,base){const links={};root.find('a[href]').each((i,a)=>{const el=$(a),raw=el.attr('href');if(!raw||raw.startsWith('#'))return;let u;try{u=Core.url(new URL(raw,base).href,true);}catch{return;}if(!safeDirect(u))return;
 const label=plain(el.text())+' '+plain(el.closest('tr').text()).slice(0,180);let key;
 if(/official (?:website|site|portal)|visit website/i.test(label))key='website';
 else if(/admit card|hall ticket|call letter/i.test(label))key='admit';else if(/result|merit list/i.test(label))key='result';else if(/answer key|response sheet/i.test(label))key='answerKey';else if(/syllabus|exam pattern/i.test(label))key='syllabus';
 else if(/notif|advertis|advt|notice|prospectus/i.test(label)||/\.pdf(\?|$)/i.test(u))key='notification';else if(/apply|registration|application form/i.test(label))key='apply';
 if(key&&!links[key])links[key]=u;});return links;}
function tablePosts(root,$){const posts=[];root.find('table').each((i,table)=>{
 const rows=$(table).find('tr').slice(0,150);let hdr;
 rows.each((j,r)=>{const values=$(r).find('td,th').toArray().map(el=>plain($(el).text()));if(!hdr){const c={name:values.findIndex(s=>/post name|name of (?:the )?post|designation/i.test(s)),vac:values.findIndex(s=>/vacanc|no\.? of posts?/i.test(s)),quals:values.findIndex(s=>/qualification|education/i.test(s)),age:values.findIndex(s=>/age limit/i.test(s)),pay:values.findIndex(s=>/pay|salary/i.test(s))};if(c.name>=0&&c.vac>=0&&c.name!==c.vac)hdr=c;return;}
  if(!values[hdr.name]||/^total/i.test(values[hdr.name])||!/^\d[\d,]*$/.test(values[hdr.vac]))return;
  const p={};for(const k of Object.keys(hdr))p[k]=k==='vac'?Number(values[hdr[k]].replaceAll(',','')):(values[hdr[k]]||'').slice(0,340);if(p.name&&p.vac>0)posts.push(p);
 });});return posts;}
function parseArticle(s,entry,text){
 const $=cheerio.load(text),ld=[];$('script[type="application/ld+json"]').each((i,v)=>{try{const raw=JSON.parse($(v).text());ld.push(...(Array.isArray(raw)?raw:raw['@graph']||[raw]));}catch{}});
 const job=ld.find(x=>x?.['@type']==='JobPosting');
 const h1Text=plain($('article h1,.post-title,.entry-title,main h1').first().text());const ogText=plain($('meta[property="og:title"]').attr('content')||'');const rawTitle=(h1Text&&!/sarkari naukri vacancy job recruitment in india|freejobalert|indgovtjobs|freshersnow/i.test(h1Text))?h1Text:(ogText||entry.title||plain($('h1').first().text())||plain($('title').text()));const title=Core.title(rawTitle).split(/\s+[|\-?]\s+(?:Sarkari|FreeJobAlert|IndGovtJobs|FreshersNow|GovtJobGuru)/i)[0].split(/\s+\|\s+/)[0];if(!title||title.length<9||!likely(title+' '+entry.url))return null;
 $('script,style,form,iframe,noscript,nav,header,footer,aside,.sidebar,.related,.comments,.advertisement,.social-share').remove();let root=$('article,.entry-content,.post-body,.article-body,main').first();if(!root.length)root=$('body');
 const links=linksFrom(root,$,entry.url),posts=tablePosts(root,$);
 const fields=root.find('p,li,h2,h3,h4,tr').toArray().map(el=>el.tagName==='tr'?$(el).find('th,td').toArray().map(v=>plain($(v).text())).join(': '):plain($(el).text())).filter(t=>t&&t.length<1100);
 const data=Extract.parse([title,...fields].join('\n'),{title,org:s.org||job?.hiringOrganization?.name,state:s.state});
 data.deepSections=DeepAI.extractDeepFromHtml(text);data.links={...links};if(s.official)data.links.website??=s.home;
 if(job){const date=String(job.validThrough||'').slice(0,10);if(Core.valid(date))data.lastDate=date;
  const posted=String(job.datePosted||'').slice(0,10);if(Core.valid(posted))data.datePosted=posted;
  if(+job.totalJobOpenings>0)data.vacancies=Number(job.totalJobOpenings);
  if(!data.notifNo&&job.identifier?.value)data.notifNo=Core.clean(job.identifier.value).slice(0,90);
  if(!data.links.website&&safeDirect(job.hiringOrganization?.sameAs))data.links.website=Core.url(job.hiringOrganization.sameAs,true);
 }
 if(posts.length){data.posts=posts;if(!data.vacancies)data.vacancies=posts.reduce((n,p)=>n+p.vac,0);}
 if(['admit','result','answer','syllabus'].includes(data.type)&&data.lastDate&&data.lastDate<Core.today())data.lastDate='';if(['admit','result','answer','syllabus'].includes(data.type)&&data.lastDate&&data.lastDate<Core.today())data.lastDate='';data.sourceUrl=entry.url;data.sourceSite=s.id;data.updated=Core.today();return data;
}
async function detail(reader,entry){
 const s=reader.s;
 if(s.official&&/\.pdf(\?|$)/i.test(entry.url)){
  const d=Extract.parse(entry.line||entry.title,{title:entry.title,org:s.org,state:s.state});const kind={result:'result',admit:'admit',answer:'answerKey',syllabus:'syllabus'}[d.type]||'notification';
  d.links={website:s.home,[kind]:entry.url};d.sourceUrl=entry.base;d.updated=Core.today();d.sourceSite=s.id;return d;
 }
 const response=await reader.read(entry.url,true);if(!response)return null;const it=parseArticle(s,{...entry,url:response.url},response.text);if(it&&it.deepSections){const ai=await DeepAI.nemotronPolish(it,it.deepSections);if(ai){it._aiDone=true;it.summary=ai.overview.join(' | ');if(Array.isArray(ai.intros))it.deepSections.sections.forEach((sec,k)=>{if(ai.intros[k])sec.intro=ai.intros[k];});}}return it;
}
module.exports={sources,SiteReader,browserPool,discover,detail,parseArticle,parseIndex,localURL};
