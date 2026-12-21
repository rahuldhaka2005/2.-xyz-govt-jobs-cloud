'use strict';
const fs=require('node:fs');const path=require('node:path');const cheerio=require('cheerio');
const Core=require('../js/core.js');
(function loadEnv(){const p=path.join(__dirname,'.env');if(!fs.existsSync(p))return;for(const l of fs.readFileSync(p,'utf8').split(/\r?\n/)){const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2].replace(/^['"]|['"]$/g,'');}})();
const plain=s=>Core.clean(s||'').replace(/\s+/g,' ').trim();
const JUNK=/freejobalert|indgovtjobs|freshersnow|sarkariexam|sarkariresult|govtjobguru|assamcareer|join whatsapp|join telegram|preferred source|google news|mock test|daily quiz|download mobile app|about the author|other posts you might/i;
function extractDeepFromHtml(html){
  const $=cheerio.load(html);$('script,style,nav,header,footer,aside,.sidebar,.related,.comments,.advertisement,.social-share,form').remove();
  let root=$('article,.entry-content,.post-body,.article-body,main').first();if(!root.length)root=$('body');
  const sections=[],faqs=[];
  const kindOf=h=>/faq|frequently asked/i.test(h)?'faq':/important dates|schedule/i.test(h)?'dates':/eligibilit|qualification|education|nationality|physical|medical/i.test(h)?'eligibility':/age limit|birth|relaxation|marital/i.test(h)?'age':/application fee|exam fee|payment/i.test(h)?'fee':/exam pattern|marking|negative|syllabus|paper|ssb/i.test(h)?'examPattern':/selection/i.test(h)?'selection':/salary|pay scale|stipend|allowance/i.test(h)?'salary':/how to apply|application process|preference|urn|photograph|signature|correction/i.test(h)?'howToApply':/document|certificate/i.test(h)?'documents':/centre|center|helpdesk|helpline/i.test(h)?'centres':'extra';
  const parseTbl=tbl=>{const rows=[];$(tbl).find('tr').slice(0,55).each((_,tr)=>{const c=$(tr).find('th,td').toArray().map(x=>plain($(x).text())).slice(0,7);if(c.length>=2&&c.some(Boolean)&&!JUNK.test(c.join(' '))&&!/^(?:view official|click here|download here|check details|check here|apply online|apply here|login here|visit official|download pdf|download admit card|check result|available soon|activate soon|link\s*\d*)$/i.test(c[c.length-1].trim()))rows.push(c);});if(rows.length<2)return null;const w=Math.max(...rows.map(r=>r.length)),n=rows.map(r=>Array.from({length:w},(_,i)=>r[i]||''));const hdr=/post|academy|particular|event|category|subject|paper|course|stage|details|qualification|vacanc|fee|salary|age|born/i.test(n[0].join(' '));return {headers:hdr?n[0]:Array.from({length:w},(_,i)=>i===0?'Particulars':'Details'),rows:hdr?n.slice(1):n};};
  let cur=null,inFaq=false;
  root.find('h2,h3,h4,p,ul,ol,table').each((_,el)=>{
    const tag=el.tagName.toLowerCase(),txt=plain($(el).text());
    if(tag==='h2'||tag==='h3'){if(!txt||txt.length<3||JUNK.test(txt)||/(?:important|download|direct|useful|quick|official)\s+links?|apply online$/i.test(txt)){inFaq=false;cur=null;return;}const k=kindOf(txt);if(k==='faq'){inFaq=true;cur=null;return;}inFaq=false;if(tag==='h3'&&cur&&cur.kind===k){cur._sub=txt;return;}cur={kind:k,title:txt,introParts:[],tables:[],steps:[],bullets:[],_sub:''};sections.push(cur);return;}
    if(inFaq){if(tag==='h4'||(tag==='p'&&(/^q\d*[.:)]/i.test(txt)||txt.endsWith('?')))){const q=txt.replace(/^Q\d*[.:)]\s*/i,'');if(q&&!JUNK.test(q))faqs.push({q,a:''});}else if(tag==='p'&&faqs.length&&!faqs[faqs.length-1].a){const a=txt.replace(/^(?:Ans|Answer)[.:)]\s*/i,'');if(a&&!JUNK.test(a))faqs[faqs.length-1].a=a;}return;}
    if(!cur)return;
    if(tag==='h4'&&txt&&!JUNK.test(txt))cur._sub=txt;
    else if(tag==='p'&&txt.length>=25&&txt.length<=650&&!JUNK.test(txt)&&cur.introParts.length<3)cur.introParts.push(txt);
    else if(tag==='ol'||tag==='ul'){const it=$(el).find('>li').toArray().map(li=>plain($(li).text())).filter(t=>t.length>=6&&t.length<=360&&!JUNK.test(t));if(tag==='ol'||cur.kind==='howToApply'||cur.kind==='selection')cur.steps.push(...it.slice(0,15));else cur.bullets.push(...it.slice(0,12));}
    else if(tag==='table'){const t=parseTbl(el);if(t){if(cur._sub){t.subtitle=cur._sub;cur._sub='';}cur.tables.push(t);}}
  });
  const keep=sections.filter(s=>s.kind!=='dates'&&!(s.kind==='fee'&&s.tables.length<=1&&!s.bullets.length)&&(s.introParts.length||s.tables.length||s.steps.length||s.bullets.length)).map(s=>({kind:s.kind,title:s.title,intro:s.introParts.slice(0,2).join(' | '),tables:s.tables.slice(0,4),steps:s.steps.slice(0,14),bullets:s.bullets.slice(0,12)}));
  return {sections:keep.slice(0,12),faqs:faqs.filter(f=>f.q&&f.a).slice(0,12)};
}
async function nemotronPolish(data,deep){
  const key=process.env.NEMOTRON_API_KEY||'';if(!key)return null;
  const isOR=key.startsWith('sk-or-');
  const url=process.env.NEMOTRON_BASE_URL||'https://integrate.api.nvidia.com/v1/chat/completions';
  const models=['qwen/qwen4-35b-a3b','nvidia/llama-3.1-nemotron-nano-8b-v1','meta/llama-3.1-8b-instruct'];
  const facts=JSON.stringify({title:data.title,org:data.org,type:data.type,vacancies:data.vacancies,lastDate:data.lastDate,examDate:data.examDate,pay:data.pay,age:data.age,quals:data.quals,notifNo:data.notifNo,headings:(deep?.sections||[]).map(s=>({title:s.title,intro:s.intro}))}).slice(0,3500);
  const prompt='You are an Indian Govt Exam Editor. Use ONLY exact facts from JSON below (never invent numbers/dates). Return strict JSON: {"overview":["Paragraph 1 (2 clean sentences with org, exam/post, vacancies & last date)","Paragraph 2 (qualification, age limit, pay & selection process)"],"intros":["1 crisp original English sentence per headings item in exact order"]}. English only, no markdown.\nFACTS: '+facts;
  for(const model of models){
    try{
      const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,temperature:0.1,max_tokens:700,messages:[{role:'user',content:prompt}]}),signal:AbortSignal.timeout(18000)});
      if(!r.ok)continue;const j=await r.json();const raw=(j.choices?.[0]?.message?.content||'').replace(/<think>[\s\S]*?<\/think>/gi,'').trim();
      const m=raw.match(/\{[\s\S]*\}/);if(!m)continue;const p=JSON.parse(m[0]);if(Array.isArray(p.overview)&&p.overview.length)return p;
    }catch{}
  }
  return null;
}
module.exports={extractDeepFromHtml,nemotronPolish};
