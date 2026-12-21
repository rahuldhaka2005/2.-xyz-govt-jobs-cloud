'use strict';
const crypto=require('node:crypto');
const C=require('../js/core.js');const {rewrite}=require('./rewriter.js');const {TYPE_LABELS}=require('../js/config.js');
const words=s=>C.clean(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const keyFor=s=>words(s).replaceAll(' ','');
const advert=i=>{const value=keyFor(C.clean(i.notifNo).replace(/^(?:advt|advertisement|notification)\.?\s*(?:no\.?|number)?[:\s-]*/i,''));return value.length>=4&&/\d/.test(value)&&!/^20\d\d$/.test(value)?value:'';};
const normTitle=i=>words(C.short(i.title).replace(/\b(?:notification|recruitment|released|apply|online|offline|latest|out|download|vacanc(?:ies|y)|now)\b|\b[\d,]+\s+posts?\b/gi,'')).replace(/\s+/g,' ');
function related(a,b){
 const abbrev=s=>words(s).split(' ').filter(w=>!['and','of','the','for'].includes(w)).map(w=>w[0]).join('');
 const x=keyFor(a.org),y=keyFor(b.org);if(!x||!y)return false;
 if(x===y||x.length>=3&&y.startsWith(x)||y.length>=3&&x.startsWith(y)||abbrev(a.org)===y||abbrev(b.org)===x)return true;
 const ta=words(a.title),tb=words(b.title);return [ta.split(' ')[0],tb.split(' ')[0]].some(w=>w.length>2&&ta.split(' ').includes(w)&&tb.split(' ').includes(w)&&!['indian','state','government','bank','recruitment'].includes(w));
}
const digest=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,24);
function keys(i){const type=i.type+':',n=advert(i),year=String(i.title).match(/20\d{2}/)?.[0]||String(i.updated||C.today()).slice(0,4);
 const key=normTitle(i);const keys=[];
 if(n)keys.push(type+'ad:'+n);if(i.sourceUrl)keys.push(type+'src:'+i.sourceUrl);
 if(i.links?.notification&&/\.pdf(?:[?#]|$)/i.test(i.links.notification))keys.push(type+'pdf:'+i.links.notification.split('#')[0]);
 if(key.length>3)keys.push(type+'title:'+key+':'+year);return keys;}
function empty(v){return v==null||v===''||Array.isArray(v)&&!v.length;}
function enrich(prior,candidate){
 const out=structuredClone(prior);for(const k of ['org','notifNo','lastDate','examDate','ageCutoff','applyStart','mode','location','official','quals','ageRelaxation','pay','selection','sourceUrl','datePosted','posts','dates'])if(empty(out[k])&&!empty(candidate[k]))out[k]=candidate[k];
 if(!(+out.vacancies>0)&&+candidate.vacancies>0)out.vacancies=+candidate.vacancies;
 for(const k of ['links','age','fee']){out[k]={...out[k]};for(const [field,value] of Object.entries(candidate[k]||{}))if(empty(out[k][field])&&!empty(value))out[k][field]=value;}
 if(out.managedBy==='xyz-cmd')out.sources=[...new Set([...(out.sources||[]),candidate.sourceUrl].filter(Boolean))].slice(0,10);
 return out;
}
function publishable(it){
 if(!it||!it.org||!it.title||it.title.length<8||!Object.hasOwn(TYPE_LABELS,it.type))return 'Missing title, board or section';
 if(C.closed(it))return 'Expired job';
 if(it.type==='job'&&(!C.valid(it.lastDate)||!it.links?.notification&&!it.links?.apply))return 'Check deadline and direct application or notice link';
 if(it.type!=='job'&&it.type!=='news'&&!it.links?.notification&&!it.links?.[{result:'result',admit:'admit',syllabus:'syllabus',answer:'answerKey',admission:'apply'}[it.type]])return 'No direct notice or section link';
 if(it.type==='news'&&!/corrigendum|cancel|延期|postpon|calendar|extension|schedule|latest news|date extended/i.test(it.title))return 'Review unclassified headline';
 if(/\b20(?:[01]\d|2[0-9])\b/.test(it.title)&&Number(it.title.match(/\b20\d\d\b/)[0])<Number(C.today().slice(0,4))-1)return 'Check publication year';
 if(!Object.values(it.links||{}).some(u=>C.url(u,true))&&it.type!=='news')return 'No usable link';
 if(it.age?.max&&it.age.min>it.age.max)return 'Inconsistent age range';
 return '';
}
function compile(existing,parsed,{enrichExisting=false}={}){
 const index=new Map(),seen=new Map(),changed=new Map(),review=[],skips=[],oldIds=new Set(existing.map(i=>i.id));
 function register(row){seen.set(row.id,row);for(const k of keys(row)){if(!index.has(k))index.set(k,row.id);}}
 existing.forEach(register);
 for(const row of parsed){if(!row)continue;const i=structuredClone(row);i.updated=i.updated||C.today();i.title=C.title(i.title);
  const kk=keys(i),matched=[...new Set(kk.map(k=>index.get(k)).filter(Boolean))];
  if(matched.length>1){review.push({reason:'Multiple stored identities',item:i});continue;}
  const prev=seen.get(matched[0]);if(prev){
   if(advert(prev)&&advert(i)&&(advert(prev)!==advert(i)||!related(prev,i))||prev.lastDate&&i.lastDate&&prev.lastDate!==i.lastDate||prev.vacancies>0&&i.vacancies>0&&+prev.vacancies!==+i.vacancies){review.push({reason:'Conflicting reference, board, deadline or openings',item:i,existingId:prev.id});continue;}
   skips.push({source:i.sourceSite,title:i.title,existingId:prev.id});
   if(oldIds.has(prev.id)&&prev.managedBy!=='xyz-cmd'&&!enrichExisting)continue;
   const fused=enrich(prev,i);if(JSON.stringify(fused)===JSON.stringify(prev))continue;register(fused);changed.set(prev.id,fused);continue;
  }
  const strong=kk.find(k=>k.includes(':ad:'))||kk.find(k=>k.includes(':title:'))||kk[0];
  if(!strong){review.push({reason:'Insufficient identity',item:i});continue;}
  i.id='xyz-'+i.type+'-'+digest(strong);i.managedBy='xyz-cmd';i.sources=[i.sourceUrl].filter(Boolean);
  if(seen.has(i.id)){review.push({reason:'Duplicate identity',item:i});continue;}
  register(i);changed.set(i.id,i);
 }
 const rows=[];for(const i of changed.values()){
   const reason=publishable(i);if(reason){review.push({reason,item:i});continue;}
   if(i.managedBy==='xyz-cmd'){i.summary=rewrite(i);i.updated=C.today();if(i.type==='news'){i.excerpt=i.summary.split('\n')[0];i.body=i.summary;}}
   rows.push(i);
 }
 return {rows,review,skips};
}
module.exports={keys,advert,enrich,compile,publishable};
