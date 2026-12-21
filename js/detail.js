'use strict';
function feeRows(i){
  const f=i.fee||{};
  return Object.entries({gen:'General',obc:'OBC',sc:'SC / ST',female:'Female'}).filter(([k])=>hasValue(f[k])&&+f[k]>=0).map(([k,label])=>[label,cash(f[k])]);
}
function facts(values,cls='metric-list'){
  const fields=Object.entries(values).filter(([,val])=>cleanText(val));
  return fields.length?`<div class="${cls}">${fields.map(([k,val])=>`<div><span>${e(k)}</span><b>${e(val)}</b></div>`).join('')}</div>`:'';
}
const detailSection=(name,title,tone,inside,extra='')=>inside?`<section class="panel ${extra}">${cardTitle(name,title,tone)}${inside}</section>`:'';
function cleanDates(i){
 const rows=[];const add=(label,date)=>{if(!cleanText(label)||!cleanText(date))return;const iso=Core.flexible(date);
   if(!rows.some(r=>r.label.toLowerCase()===label.toLowerCase()&&r.date===date))rows.push({label,date,iso});};
 for(const event of list(i.dates))if(event)add(clean(event.label),clean(event.date));
 for(const [name,d,re] of [['Application opens',i.applyStart,/open|start|begin/i],['Last date',i.lastDate,/last|end|clos/i],['Exam date',i.examDate,/exam|test/i]]){
   if(d&&!rows.some(r=>re.test(r.label)&&(d===r.date||r.iso&&r.iso===Core.flexible(d))))add(name,clean(d));
 }
 if(!rows.length)add('Notification updated',i.updated);
 return rows.sort((a,b)=>(a.iso||'9999').localeCompare(b.iso||'9999'));
}
function timeline(i){
 const rows=cleanDates(i),now=today();if(!rows.length)return '';
 return detailSection('calendar-days','Important dates','indigo',`<div class="timeline">${rows.map(({label,date,iso})=>{
   const closed=iso&&iso<now;const cur=iso===now;return `<details class="event ${closed?'past':cur?'now':''}"><summary><span class="event-dot">${closed?icon('check',12):''}</span><b>${e(label)}</b><span>${e(dateFmt(date))}${cur?chip('Today','green'):''}</span>${icon('chevron-down',16)}</summary>
    <div class="event-extra">${iso?(closed?'This event has passed.':cur?'Scheduled for today.':`${left(iso)} days until this date.`):'Check the official notice for timings.'}${iso&&!closed?button('event-ics','Add to calendar','calendar-plus','text-link',iso,`data-label="${e(label)}"`):''}</div></details>`;
 }).join('')}</div>`);
}
function matrix(it){
 let posts=list(it.posts).filter(p=>p&&(cleanText(p.name)||p.vac>0||cleanText(p.quals)));
 const allQual=list(it.quals).map(qualName).join(', ');
 const ageBand=it.age?.max>0?`${it.age.min||0}–${it.age.max} years`:it.age?.min>0?'Minimum '+it.age.min+' years':'';
 if(!posts.length&&(it.vacancies>0||allQual||ageBand))posts=[{name:Core.short(it.title),vac:it.vacancies,quals:allQual,age:ageBand}];
 if(!posts.length)return '';
 const columns=Object.entries({name:'Post',vac:'Posts',quals:'Qualification',age:'Age',pay:'Pay'}).filter(([k])=>posts.some(p=>k==='vac'?+p.vac>0:cleanText(p[k])));
 const rows=posts.map(p=>columns.map(([k])=>e(k==='vac'?+p.vac>0?num(p.vac):'Check notice':cleanText(p[k])||'Check notice')));
 return detailSection('users-round','Vacancies & qualifications','cyan',renderTable(columns.map(([,v])=>v),rows)+(cleanText(it.ageRelaxation)?`<div class="pad small"><b>Age relaxation</b><p class="dim">${e(it.ageRelaxation)}</p></div>`:''));
}
function fees(it){const rows=feeRows(it);if(!rows.length)return '';
 const suspect=Object.values(it.fee).some(n=>n>=2024&&n<=2030);
 return detailSection('indian-rupee','Application fees','green',suspect?`<div class="pad">${formNote('The imported fee amounts may be incorrect. Check the fee table in the official notice before paying.')}</div>`:renderTable(['Category','Amount'],rows.map(r=>r.map(e))));}
function selection(i){
 const stages=list(i.selection).map(cleanText).filter(Boolean);return stages.length?detailSection('workflow','Selection process','purple',`<ol class="flowchart">${stages.map((s,j)=>`<li><span>${String(j+1).padStart(2,'0')}</span>${e(s)}</li>`).join('')}</ol>`):'';
}
function getLinks(i){
 const result={};
 for(const [k,label] of Object.entries(LINK_LABELS)){
   const url=Core.url(i.links?.[k]);if(!url)continue;
   const h=new URL(url).hostname;
   const aggregator=/(^|\.)(freejobalert\.com|sarkariresult\.com|sarkariexam\.com|sarkariresult\.com\.cm|sarkariresult\.com\.im|resultbharat\.com|sarkariexam\.info|jobriya\.in)$/.test(h);
   if(aggregator&&(!/\.pdf(\?|$)/i.test(url)||k!=='notification'))continue;
   if(k==='apply'&&i.mode?.toLowerCase?.()==='offline')continue;
   result[k]={url,label:k==='notification'&&(!/\.pdf(\?|$)/i.test(url)||aggregator)?'View notification':k==='apply'&&!['job','admission'].includes(i.type)?'Related page':label};
 }
 return result;
}
function linkPanel(i){
 const links=getLinks(i);const primary={job:'apply',result:'result',admit:'admit',answer:'answerKey',syllabus:'syllabus',admission:'apply',news:'website'}[i.type];
 const keys=[...new Set([primary,'notification','website',...Object.keys(links)])].filter(k=>links[k]);
 const ref=Core.url(i.sourceUrl);
 return detailSection('external-link',i.type==='news'?'Sources':'Application links','cyan',`<div class="pad stack links-panel">${keys.length?keys.map(k=>outLink(links[k].url,links[k].label,k==='notification'?'file-text':'arrow-up-right',k===primary?'btn primary':'btn')).join(''):chip('Expected soon','amber','clock')}${ref&&!keys.some(k=>links[k].url===ref)?outLink(ref,'Source reference','link','text-link'):''}${subText('Verify the recruiting body, advertisement, fees and cut-off times on the official portal before applying.')}</div>`);
}
function sharing(i){
 const url=location.origin+detailUrl(i),body=`${Core.title(i.title)}${+i.vacancies>0?' · '+num(i.vacancies)+' openings':''}${valid(i.lastDate)?' · '+dateFmt(i.lastDate):''}\n${BRAND}`;
 return {url,text:body,whatsapp:'https://wa.me/?text='+enc(body+'\n'+url),telegram:'https://t.me/share/url?url='+enc(url)+'&text='+enc(body),facebook:'https://www.facebook.com/sharer/sharer.php?u='+enc(url),x:'https://twitter.com/intent/tweet?text='+enc(body)+'&url='+enc(url)};
}
function shareButtons(i,types=['whatsapp','telegram','facebook','x']){const s=sharing(i);
 return types.map(k=>`<a class="ib ${k}" href="${e(s[k])}" target="_blank" rel="noopener noreferrer" title="Share on ${SOCIALS[k]}" aria-label="Share on ${SOCIALS[k]}">${icon('brand-'+k,20)}</a>`).join('');}
function joinPanel(){
 const channels=DB.settings().social,keys=Object.keys(channels);return `<section class="panel pad stack join-panel">${boxIcon('bell-ring','indigo',22)}<h2>${keys.length?'Join our channels':'Get job alerts'}</h2><p class="dim">Follow new openings and exam updates.</p>${keys.map(k=>outLink(channels[k],'Join '+SOCIALS[k],'brand-'+k,'btn '+k)).join('')}${link('/subscribe','Choose email alerts','mail','btn')}</section>`;
}
function dock(i){
 const links=getLinks(i),key={job:'apply',result:'result',admit:'admit',answer:'answerKey',syllabus:'syllabus',admission:'apply',news:'website'}[i.type];
 const primary=links[key]||links.website;
 return `<div class="detail-dock"><div class="wrap dock-inner">${primary?outLink(primary.url,primary.label,'arrow-up-right','btn primary'):!links.notification?chip('Expected soon','amber','clock'):''}
   ${links.notification&&links.notification.url!==primary?.url?outLink(links.notification.url,links.notification.label,'file-text','btn'):''}
   ${valid(i.lastDate)&&left(i.lastDate)>=0?button('event-ics','Add last date','calendar-plus','btn',i.lastDate,'data-label="Last date"'):''}
   ${link('/tools/photo-resizer','Photo / Sign Resizer','crop','btn')}<div class="share-row">${shareButtons(i,['whatsapp','telegram'])}</div></div></div>`;
}
function countText(date){
 const total=Math.max(0,Math.floor((Core.expires(date)-Date.now())/1000));const nn=t=>String(Math.floor(t)).padStart(2,'0');
 return `${nn(total/86400)}d  ${nn(total/3600%24)}h  ${nn(total/60%60)}m  ${nn(total%60)}s`;
}
function detailHeader(i){const isJob=i.type==='job',pay=cleanText(i.pay)||cleanText(list(i.posts).find(p=>p?.pay)?.pay);
 return `<div class="crumb detail-crumb"><a href="/">Home</a>${icon('chevron-right',14)}${link(sectionRoute(i.type),SECTIONS[i.type][0],'','')}${icon('chevron-right',14)}<span>${e(i.org||TYPE_LABELS[i.type])}</span></div>
  <section class="panel detail-hero"><div class="detail-title">${dept(i,32)}<div class="detail-main"><div class="mini-meta">${chip(groupLabel(i),'indigo')}${valid(i.updated)?`<span>Updated ${dateFmt(i.updated)}</span>`:''}${eligBadge(i)}</div><h1>${e(i.title)}</h1>${cleanText(i.org)?`<p>${e(i.org)}</p>`:''}</div><div class="actions">${compareBtn(i,true)}${bookmark(i)}${ib('print','Print notice','printer')}</div></div>
  <div class="detail-stats">${i.vacancies>0?`<div><span>${i.type==='admission'?'Total seats':'Total vacancies'}</span><strong>${num(i.vacancies)}</strong></div>`:''}
   ${pay?`<div><span>${isJob?'Pay scale':i.type==='admit'?'Exam note':i.type==='admission'?'Application fee':'Note'}</span><b>${e(pay)}</b></div>`:''}
   ${cleanText(i.notifNo)?`<div><span>Advt. number</span><b>${e(i.notifNo)}</b></div>`:''}
   ${valid(i.lastDate)?`<div class="deadline-stat"><span>${isJob?'Closes':'Last date'} · ${dateFmt(i.lastDate)}</span>${left(i.lastDate)>=0?`<b data-countdown="${i.lastDate}">${countText(i.lastDate)}</b>`:'<b>Window closed</b>'}</div>`:''}
  </div></section>`;}

function cleanParas(txt){
  const raw=String(txt||'').split(/\s*\|\s*|\n{2,}/).map(cleanText).filter(Boolean);
  return raw.map(p=>`<p class="para">${e(p)}</p>`).join('');
}
function deepTablesHtml(listArr){
  return list(listArr).filter(t=>t&&list(t.headers).length&&list(t.rows).length).map(t=>{
    const hdrs=list(t.headers).map(cleanText);
    const rws=list(t.rows).filter(r=>list(r).some(cleanText)).map(r=>hdrs.map((_,idx)=>e(cleanText(r[idx])||'?')));
    if(!rws.length)return '';
    return (cleanText(t.subtitle)?`<div class="pad small"><b>${e(cleanText(t.subtitle))}</b></div>`:'')+renderTable(hdrs,rws)+(cleanText(t.note)?`<div class="pad small"><p class="dim">${e(cleanText(t.note))}</p></div>`:'');
  }).join('');
}
function deepBulletsHtml(items,ordered=false){
  const arr=list(items).map(cleanText).filter(Boolean);
  if(!arr.length)return '';
  return ordered
    ? `<ol class="flowchart">${arr.map((s,j)=>`<li><span>${String(j+1).padStart(2,'0')}</span>${e(s)}</li>`).join('')}</ol>`
    : `<div class="pad stack">${arr.map(s=>`<div style="display:flex;gap:10px;align-items:flex-start"><span style="color:var(--cyan,#06b6d4);font-weight:700">?</span><span class="para" style="margin:0">${e(s)}</span></div>`).join('')}</div>`;
}
function renderDeepSections(i){
  const ds=i.deepSections;
  if(!ds||typeof ds!=='object')return '';
  const iconMap={eligibility:'graduation-cap',age:'calendar-days',examPattern:'file-text',salary:'indian-rupee',howToApply:'check',documents:'layers',centres:'external-link',extra:'info'};
  const toneMap={eligibility:'cyan',age:'indigo',examPattern:'purple',salary:'green',howToApply:'indigo',documents:'amber',centres:'cyan',extra:'indigo'};
  let out='';
  for(const sec of list(ds.sections)){
    if(!sec||!cleanText(sec.title))continue;
    const body=(cleanText(sec.intro)?`<div class="pad">${cleanParas(sec.intro)}</div>`:'')
      +deepTablesHtml(sec.tables)
      +deepBulletsHtml(sec.steps,true)
      +deepBulletsHtml(sec.bullets,false);
    if(body)out+=detailSection(iconMap[sec.kind]||'layers',cleanText(sec.title),toneMap[sec.kind]||'indigo',body);
  }
  const faqs=list(ds.faqs).filter(f=>f&&cleanText(f.q)&&cleanText(f.a));
  if(faqs.length){
    out+=detailSection('info','Frequently Asked Questions (FAQs)','cyan',`<div class="timeline">${faqs.map(f=>`<details class="event"><summary><span class="event-dot">?</span><b>${e(cleanText(f.q))}</b>${icon('chevron-down',16)}</summary><div class="event-extra">${e(cleanText(f.a))}</div></details>`).join('')}</div>`);
  }
  return out;
}

function detailPage(i){
 if(!i||Core.closed(i))return `<section class="panel closed">${boxIcon('calendar-clock','amber',34)}<p class="eyebrow">Application window ended</p><h1>Recruitment Closed</h1><p>${e(i?.title||'This recruitment is no longer available.')}</p>${valid(i?.lastDate)?subText('Applications closed on '+dateFmt(i.lastDate)+' (IST).'):''}${link('/jobs','View Latest Active Jobs','arrow-right','btn primary',true)}</section>`;
 const job=i.type==='job',related=activeItems(i.type).filter(a=>a.id!==i.id).sort((a,b)=>Number(b.cat===i.cat)-Number(a.cat===i.cat)||newest(a,b)).slice(0,4);
 const desc=cleanText(i.summary||i.excerpt),info=facts({'Exam':i.official,'Location':i.location||i.state&&stateName(i.state),'Application mode':i.mode,'Eligibility':list(i.quals).map(qualName).join(' · '),'By':i.author});
 const overview=desc||info||i.body||Core.image(i.image)?detailSection('file-text',i.type==='news'?'News story':'Overview','indigo',`<div class="pad stack overview">${Core.image(i.image)?`<img src="${e(Core.image(i.image))}" alt="" referrerpolicy="no-referrer">`:''}${desc?cleanParas(desc):''}${info}${i.body?`<p class="para">${e(i.body)}</p>`:''}</div>`):'';
 return `${detailHeader(i)}<div class="detail-columns"><div class="stack sections">${overview}${timeline(i)}${job?matrix(i)+fees(i)+selection(i):matrix(i)+selection(i)}${renderDeepSections(i)}${cleanText(i.notes)?detailSection('info','Important instructions & checklist','amber',`<div class="pad stack">${cleanParas(i.notes)}</div>`):''}
  ${related.length?detailSection('layers','Related updates','indigo',related.map(compactRow).join('')):''}</div>
  <aside class="stack">${job?eligibilityCard(i):''}${linkPanel(i)}${joinPanel()}
  ${detailSection('share-2','Share this update','indigo',`<div class="pad actions">${shareButtons(i)}${ib('copy-link','Copy link','copy','ib',i.id)}${navigator.share?ib('native-share','Share','share-2','ib',i.id):''}</div>`)}</aside></div>${dock(i)}`;
}
function calendar(i,date,label){
 if(!i||!valid(date))return;
 const dayKey=s=>s.replaceAll('-','');const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
 const safe=s=>clean(s).replaceAll('\\','\\\\').replace(/[\r\n]+/g,'\\n').replace(/[,;]/g,c=>'\\'+c);
 const wrap=s=>{let n=0,out='';const encoder=new TextEncoder();for(const c of s){const len=encoder.encode(c).length;if(n+len>73){out+='\r\n ';n=1;}n+=len;out+=c;}return out;};
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//XYZ GOVT JOBS PORTAL//Alerts//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${enc(i.id)}-${dayKey(date)}-${enc(label)}@${location.hostname}`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${dayKey(date)}`,`DTEND;VALUE=DATE:${dayKey(new Date(Date.parse(date)+Core.day).toISOString().slice(0,10))}`,`SUMMARY:${safe(label)} - ${safe(i.title)}`,`DESCRIPTION:${safe(BRAND+' · Verify closing time on the official portal.')}`,`URL:${location.origin+detailUrl(i)}`,'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:Application reminder','END:VALARM','END:VEVENT','END:VCALENDAR'];
 downloadFile(lines.map(wrap).join('\r\n')+'\r\n',`XYZ-${dayKey(date)}.ics`,'text/calendar;charset=utf-8');
}
