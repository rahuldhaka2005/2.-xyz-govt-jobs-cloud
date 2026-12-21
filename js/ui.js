'use strict';
const $=(sel,el=document)=>el.querySelector(sel), $$=(sel,el=document)=>[...el.querySelectorAll(sel)];
const {esc:e,num,clean,list,valid,today,left}=Core;
const enc=encodeURIComponent;
const stateName=c=>STATES.find(s=>s.c===c)?.n||clean(c)||'All India';
const qualName=k=>QUALS.find(q=>q.k===k)?.n||String(k);
const stateOptions=()=>Object.fromEntries([...STATES].sort((a,b)=>a.n.localeCompare(b.n)).map(s=>[s.c,s.n]));
const qualOptions=()=>Object.fromEntries(QUALS.map(q=>[q.k,q.n]));
const dateFmt=(s,year=true)=>valid(s)?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).format(new Date(s)):clean(s);
const clockFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const istClock=()=>clockFmt.format(new Date())+' IST';
function cleanText(x){const s=clean(x);return /^(?:-|–|—|n\/?a|null|undefined|nil|not (?:available|specified)|0)$/i.test(s)?'':s;}
const hasValue=x=>x!==''&&x!==null&&x!==undefined;
const cash=x=>Number.isFinite(Number(x))&&hasValue(x)?+x===0?'No fee':'₹'+num(x):clean(x);
const subText=s=>`<p class="small dim">${e(s)}</p>`;
const link=(href,label,name='',cls='btn',tail=false)=>`<a class="${cls}" href="${e(href)}">${name&&!tail?icon(name):''}${e(label)}${name&&tail?icon(name,16):''}</a>`;
const outLink=(url,label,name='arrow-up-right',cls='btn')=>Core.url(url)?`<a class="${cls}" href="${e(Core.url(url))}" target="_blank" rel="noopener noreferrer nofollow">${name?icon(name):''}${e(label)}</a>`:'';
function button(action,label,name='',cls='btn',value='',attrs=''){
  return `<button type="button" class="${cls}" data-do="${action}" data-v="${e(value)}" ${attrs}>${name?icon(name):''}${e(label)}</button>`;
}
function ib(action,label,name,cls='ib',value='',pressed=null,size=18){return `<button type="button" class="${cls}" data-do="${action}" data-v="${e(value)}" title="${e(label)}" aria-label="${e(label)}" ${pressed===null?'':`aria-pressed="${!!pressed}"`}>${icon(name,size)}</button>`;}
const boxIcon=(name,tone='indigo',size=21,extra='')=>`<span class="box-icon ${tone} ${extra}">${icon(name,size)}</span>`;
const chip=(label,tone='indigo',name='')=>`<span class="tag ${tone}">${name?icon(name,14):''}${e(label)}</span>`;
const brandLink=()=>`<a class="identity" aria-label="${BRAND} home" href="/"><img src="/assets/emblem.svg" width="43" height="47" alt=""><span>XYZ<small>GOVT JOBS PORTAL</small></span></a>`;
const themeButton=()=>ib('theme','Switch to '+(document.documentElement.dataset.theme==='dark'?'light':'dark')+' mode',document.documentElement.dataset.theme==='dark'?'sun':'moon','ib theme','','',19);
function toggleTheme(){setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');$$('[data-do="theme"]').forEach(el=>el.outerHTML=themeButton());}
function socialLinks(){return Object.entries(DB.settings().social).map(([k,u])=>`<a href="${e(u)}" class="ib ${k}" target="_blank" rel="noopener noreferrer" aria-label="${SOCIALS[k]}" title="${SOCIALS[k]}">${icon('brand-'+k,19)}</a>`).join('');}
function optHtml(data,val='',first=undefined){return (first===undefined?'':`<option value="">${e(first)}</option>`)+Object.entries(data).map(([k,v])=>`<option value="${e(k)}" ${String(val)===k?'selected':''}>${e(v)}</option>`).join('');}
const asOptions=arr=>Object.fromEntries(arr.map(x=>[x,x]));
const field=(label,inner,extra='')=>`<label class="field ${extra}"><span>${e(label)}</span>${inner}</label>`;
const input=(name,label,val='',type='text',attrs='',extra='')=>field(label,`<input name="${name}" type="${type}" value="${e(val)}" ${attrs}>`,extra);
const selectField=(name,label,data,val='',first,attrs='',extra='')=>field(label,`<select name="${name}" ${attrs}>${optHtml(data,val,first)}</select>`,extra);
const area=(name,label,val='',rows=3,attrs='',extra='')=>field(label,`<textarea rows="${rows}" name="${name}" ${attrs}>${e(val)}</textarea>`,extra);
const submit=(label,name='arrow-right',cls='btn primary')=>`<button type="submit" class="${cls}">${e(label)}${name?icon(name):''}</button>`;
const honey=()=>`<label class="hp" aria-hidden="true">Leave blank <input name="fax_code" type="text" tabindex="-1" autocomplete="off"></label>`;
const formNote=(msg,kind='')=>`<div class="notice ${kind}" role="status">${icon(kind==='bad'?'circle-alert':kind==='good'?'circle-check':'info')}${e(msg)}</div>`;
function formData(f){return Object.fromEntries(new FormData(f).entries());}
function showMsg(form,msg,kind='bad'){const el=$('[data-response]',form);if(el)el.innerHTML=formNote(msg,kind);else toast(msg,kind);}
function toast(s,kind=''){
  const el=document.createElement('div');el.className='toast '+kind;el.innerHTML=icon(kind==='bad'?'circle-alert':kind==='info'?'info':'circle-check')+`<span>${e(s)}</span>`;
  const root=$('#modal[open] .dialog-flash')||$('#toasts');root.replaceChildren(el);setTimeout(()=>el.remove(),4200);
}
async function busy(b,fn){if(b?.disabled)return;const prev=b?.innerHTML;if(b){b.disabled=true;b.innerHTML=icon('loader-circle',17,'spin')+' Working…';}
  try{return await fn();}catch(err){toast(err.message||'Request failed. Try again.','bad');}finally{if(b){b.disabled=false;b.innerHTML=prev;}}}
function modal(title,body,cls=''){
  const d=$('#modal');d.className=cls;d.innerHTML=`<header class="dialog-head"><h2 id="dialogTitle">${e(title)}</h2>${ib('close','Close','x')}</header><div class="dialog-flash" role="status"></div><div class="dialog-body">${body}</div>`;
  if(!d.open)d.showModal();d.scrollTop=0;return d;
}
function closeModal(){if($('#modal')?.open)$('#modal').close();}
function noData(title,text,action='',name='search-x'){
  return `<div class="empty"><div class="orbit">${boxIcon(name,'indigo',28)}</div><h3>${e(title)}</h3><p>${e(text)}</p>${action}</div>`;
}
function downloadFile(data,name,type='text/plain'){
  const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
async function copyText(text){try{await navigator.clipboard.writeText(text);return true;}catch{const ta=document.createElement('textarea');ta.value=text;($('#modal[open]')||document.body).append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy');}catch{}ta.remove();return ok;}}
function departmentType(it){
  let k=it.cat;

  if(!k||k==='central'||k==='state'){
    const s=it.title;
    k=/\b(bank|sbi|ibps|rbi|nabard)\b/i.test(s)?'bank':/\b(metro|rrc|rrb|railway|mrvc|rvnl|gmrc)\b/i.test(s)?'railway':/\b(police|constable|defence|rifles|army|navy|bsf|crpf|cisf|air force)\b/i.test(s)?'police':/corporation|ec(il|i)|oil india/i.test(s)?'psu':/\b(education|teacher|university|faculty|professor|lecturer|nit|iit|school)\b/i.test(s)?'teaching':/court|judge/i.test(s)?'court':/\b(doctor|medical|aiims|hospital|nursing|health)\b/i.test(s)?'health':/engineer|technical/i.test(s)?'engineering':k;
  }
  return Object.hasOwn(CAT_ICONS,k)?k:'central';
}
function dept(it,size=22){
  if(it.type!=='job'&&SECTIONS[it.type])return boxIcon(SECTIONS[it.type][2],SECTIONS[it.type][3],size,'dept');
  const [name,tone]=CAT_ICONS[departmentType(it)];
  const logo=Core.image(it.logo);const show=logo&&(/\.(jpe?g|gif|svg|png|webp)(?:[?#]|$)/i.test(logo)||logo.startsWith('data:')||!new URL(logo).pathname.endsWith('/'));
  return `<span class="box-icon ${tone} dept">${icon(name,size)}${show?`<img loading="lazy" referrerpolicy="no-referrer" src="${e(logo)}" alt="">`:''}</span>`;
}
function detailUrl(it){return '/'+(it.type==='news'?'news':'detail')+'/'+enc(it.id);}
const groupLabel=it=>it.type==='news'?it.newsCat:KINDS[it.type]?.[1]?.[it[KINDS[it.type]?.[0]]]||CATS[it.cat]||TYPE_LABELS[it.type];
function deadline(it){const n=left(it.lastDate);return n===null?'':n<0?'Closed':n===0?'Ends today':n===1?'1 day left':`${n} days left`;}
function badgeDate(it){const n=left(it.lastDate);if(n===null)return '';return `<span class="tag ${n===0?'red':n<=3?'amber':'cyan'}"><i class="pulse"></i>${e(deadline(it))}</span>`;}
function bookmark(it,cls='ib'){const saved=DB.bookmarks().includes(it.id);return ib('bookmark',saved?'Remove from saved':'Save '+(it.type==='job'?'job':'update'),saved?'bookmark-check':'bookmark',cls+' bookmark'+(saved?' chosen':''),it.id,saved);}
function compareBtn(it,full=false){const active=DB.compare().includes(it.id);return it.type==='job'&&!Core.closed(it)?full?button('compare',active?'Selected':'Compare','git-compare-arrows','btn small-btn'+(active?' chosen':''),it.id):ib('compare',active?'Remove from comparison':'Compare job','git-compare-arrows','ib compare'+(active?' chosen':''),it.id,active):'';}
function eligBadge(it){return Core.eligibility(it,DB.profile())?.ok?`<span class="tag green" title="Matches your profile on listed criteria. Verify the official notice.">${icon('badge-check',14)}100% Eligible</span>`:'';}
function activeItems(type){const t=today();return DB.items().filter(i=>i&&i.id&&i.title&&Object.hasOwn(SECTIONS,i.type)&&(!type||i.type===type)&&!Core.closed(i,t));}
const findItem=id=>DB.items().find(x=>x.id===id);
function newest(a,b){return clean(b.updated).localeCompare(clean(a.updated))||(+b.vacancies||0)-(+a.vacancies||0)||String(a.title).localeCompare(String(b.title));}
function closing(a,b){return (left(a.lastDate)??1e6)-(left(b.lastDate)??1e6)||newest(a,b);}
function pageHead(title,desc='',action='',parent=''){
  return `<div class="page-head"><div><div class="crumb"><a href="/">Home</a>${icon('chevron-right',14)}${parent}<span>${e(title)}</span></div><h1>${e(title)}</h1>${desc?`<p>${e(desc)}</p>`:''}</div>${action}</div>`;
}
function cardTitle(name,title,tone='indigo',right=''){return `<div class="card-title"><h2>${boxIcon(name,tone,19)}${e(title)}</h2>${right}</div>`;}
function renderTable(head,rows){
  let h=[...head],r=[...rows];
  const generic=h.filter(x=>/^details$/i.test(String(x||'').trim())).length>=2;
  if(generic&&r.length>=2&&r[0].some(x=>/^(ur|general|gen|obc|ews|sc|st|total|male|female|post|vacanc|qualification|age|pay|subject|marks)/i.test(String(x||'').trim()))){
    h=r[0].map(x=>String(x||'').replace(/<[^>]*>/g,'').trim());
    r=r.slice(1);
  } else if(generic&&h.length===7){
    h=['Post Name','UR / Gen','EWS','OBC','SC','ST','Total'];
  } else if(generic&&h.length===6){
    h=['Post Name','UR / Gen','OBC','SC','ST','Total'];
  } else if(generic&&h.length===4){
    h=['Post / Wing','Category 1','Category 2','Total'];
  }
  const desktopTbl=`<div class="scroll-table xyz-desk-tbl"><table><thead><tr>${h.map(s=>`<th scope="col">${e(s)}</th>`).join('')}</tr></thead><tbody>${r.map(row=>`<tr>${row.map(val=>`<td>${val}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if(h.length<=2){
    return `<div class="scroll-table xyz-two-col"><table><thead><tr>${h.map(s=>`<th scope="col">${e(s)}</th>`).join('')}</tr></thead><tbody>${r.map(row=>`<tr>${row.map(val=>`<td>${val}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  const mobileCards=`<div class="xyz-mob-cards">${r.map(row=>`<div class="xyz-mcard"><div class="xyz-mcard-hd">${row[0]||'-'}</div>${row.slice(1).map((val,idx)=>`<div class="xyz-mcard-row"><span class="xyz-mcard-lbl">${e(h[idx+1]&&!/^details$/i.test(h[idx+1])?h[idx+1]:'Field '+(idx+1))}</span><b class="xyz-mcard-val">${val||'-'}</b></div>`).join('')}</div>`).join('')}</div>`;
  return desktopTbl+mobileCards;
}
function urlArgs(params){const out=new URLSearchParams();for(const [k,v] of Object.entries(params))if(hasValue(v))out.set(k,v);return out.size?'?'+out:'';}
function termsMatch(it,q){const text=[it.title,it.org,it.notifNo,it.location,it.official,TYPE_LABELS[it.type],CATS[it.cat],stateName(it.state),...list(it.quals).map(qualName),...list(it.posts).map(p=>p?.name)].join(' ').toLowerCase();return clean(q).toLowerCase().split(/\s+/).every(t=>text.includes(t));}
document.addEventListener('error',ev=>{if(ev.target instanceof HTMLImageElement)ev.target.remove();},true);
$('#modal').addEventListener('click',ev=>{if(ev.target.id==='modal'){const b=ev.target.getBoundingClientRect();if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)closeModal();}});
$('#modal').addEventListener('close',()=>{if(!$('#modal').open)$('#modal').replaceChildren();});
