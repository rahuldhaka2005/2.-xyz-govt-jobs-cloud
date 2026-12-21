/* Pure rules shared by the site, admin, bot, SEO renderer and worker. No local timezone assumptions. */
'use strict';
const Core = (()=>{
  const day=86400000, ist=19800000, iso=d=>d.toISOString().slice(0,10);
  const today=(now=Date.now())=>iso(new Date(+now+ist));
  function valid(s){return typeof s==='string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && iso(new Date(s))===s;}
  function flexible(s){
    if(valid(s))return s;
    const m=String(s||'').trim().match(/^(\d{1,2})[\s.\/-]+([a-z]+|\d{1,2})[\s.,\/-]+(\d{4})\b/i);
    if(!m)return '';
    const month=+m[2]||'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[2].slice(0,3).toLowerCase())+1;
    const v=`${m[3]}-${String(month).padStart(2,'0')}-${m[1].padStart(2,'0')}`;return valid(v)?v:'';
  }
  const list=v=>Array.isArray(v)?v:[];
  const num=n=>Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
  const left=(date,on=today())=>valid(date)?Math.round((Date.parse(date)-Date.parse(on))/day):null;
  const expires=date=>valid(date)?Date.parse(date)+day-ist:NaN;
  const closed=(it,on=today())=>it.type==='job' && valid(it.lastDate) && it.lastDate<on;
  const clean=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim();
  const title=s=>clean(s).replace(/^([A-Z])\1(?=[a-z]{2})/,'$1').replace(/\s+/g,' ');
  const short=s=>title(s).replace(/\s+(?:Recruitment\s*(?:20\d\d(?:-\d\d)?)?|Notification Out)\s*(?:(?:Notification Out|[–—,:-]|Apply (?:Online|Offline)).*)?$/i,'').replace(/\s+[–—-]\s+Apply (?:Online|Offline).*$/i,'')||title(s);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function url(s,httpsOnly=false){try{const u=new URL(String(s));return !u.username&&!u.password&&(u.protocol==='https:'||!httpsOnly&&u.protocol==='http:')?u.href:'';}catch{return '';}}
  function socialUrl(k,s){
    const u=url(s,true);if(!u)return '';
    const sets={whatsapp:['whatsapp.com','wa.me'],telegram:['t.me','telegram.me'],instagram:['instagram.com'],facebook:['facebook.com','fb.me'],x:['x.com','twitter.com']};
    const {hostname:h,pathname}=new URL(u);
    return pathname!=='/'&&Object.hasOwn(sets,k)&&sets[k].some(x=>h===x||h.endsWith('.'+x))?u:'';
  }
  function image(s){return /^data:image\/(?:png|jpeg|webp);base64,[\w+/=]+$/i.test(s||'')?s:url(s,true);}
  function addMonths(isoDate,m){
    const [y,mo,d]=isoDate.split('-').map(Number);
    const end=new Date(Date.UTC(y,mo+m,0)).getUTCDate();
    return iso(new Date(Date.UTC(y,mo-1+m,Math.min(d,end))));
  }
  function ageAt(dob,cutoff=today()){
    if(!valid(dob)||!valid(cutoff)||dob>cutoff)return null;
    let n=(+cutoff.slice(0,4)-dob.slice(0,4))*12+(+cutoff.slice(5,7)-dob.slice(5,7));
    if(addMonths(dob,n)>cutoff)n--;
    return {y:Math.floor(n/12),m:n%12,d:left(cutoff,addMonths(dob,n)),days:left(cutoff,dob)};
  }
  function relax(it,cat){
    if(!['OBC','SC','ST','EWS'].includes(cat))return 0;
    const t=clean(it.ageRelaxation);
    if(/no (?:upper or lower |age |upper age )?relaxation|relaxation (?:is )?not (?:allowed|applicable)/i.test(t))return 0;
    const key=cat==='SC'||cat==='ST'?`(?:SC\\s*[/&]\\s*ST|${cat})`:cat;
    const match=t.match(new RegExp('\\b'+key+'\\b(?:\\s*\\(NCL\\))?\\s*(?:(?:up to|years?|yrs?|by|for)\\s*|[+–—:=\\- ]+)*(\\d{1,2})(?:\\s*(?:y|yr|years?)\\b|(?=\\s*(?:,|;|$)))','i'));
    return match?Math.min(30,Number(match[1])):({OBC:3,SC:5,ST:5}[cat]||0);
  }
  function eligibility(it,p){
    if(!p||it.type!=='job')return null;
    const event=list(it.dates).find(d=>/age (?:as (?:on|of)|cut[ -]?off|limit.*as on)/i.test(d?.label));
    const cutoff=flexible(it.ageCutoff)||flexible(event?.date)||(valid(it.lastDate)?it.lastDate:today());
    const age=ageAt(p.dob,cutoff),extra=relax(it,p.category),min=+it.age?.min||0,max=+it.age?.max||0;
    const quals=list(it.quals),q=p.qual;
    const equivalents={postgraduate:['graduate','12th','10th','8th'],engineering:['graduate','12th','10th','8th'],graduate:['12th','10th','8th'],'12th':['10th','8th'],'10th':['8th']};
    const extent=it.state&&it.state!=='All India'&&it.cat!=='central';
    const criteria={
      'Age limit': !age||!max||max<min?null:age.y>=min&&age.y<=max+extra,
      'Qualification': !quals.length||!q?null:quals.some(k=>k===q||equivalents[q]?.includes(k)),
      'State': !extent||it.state===p.state,
      'Gender': it.cat==='female'?p.gender==='Female':!it.gender||it.gender==='Any'||it.gender===p.gender
    };
    const values=Object.values(criteria);
    return {ok:values.every(v=>v===true)&&!closed(it),unknown:values.includes(null)&&!values.includes(false),age,extra,min,max,cutoff,criteria};
  }
  function fromRow(row){
    const d=typeof row.data==='object'&&row.data?row.data:{};
    return {...d,id:String(row.id),type:row.type||d.type,cat:row.cat||d.cat||'',org:row.org||d.org||'',state:row.state||d.state||'',title:title(row.title||d.title),updated:String(row.updated||d.updated||'').slice(0,10)};
  }
  function row(it){return {id:it.id,type:it.type,cat:it.cat||'',state:it.state||'',title:title(it.title),org:it.org||'',updated:it.updated||null,data:{...it,title:title(it.title)}};}
  function priority(it){const d=left(it.lastDate);return Math.min(100,Math.max(1,Math.round(12+Math.log10(Math.max(1,+it.vacancies||0))*10+(d!==null&&d>=0&&d<=3?22:0)+({result:26,admit:24,job:17,admission:13,answer:15,syllabus:11,news:8}[it.type]||0)+(it.updated===today()?10:0))));}
  function schema(it,canonical,brand){
    if(closed(it))return null;
    const org={ '@type':'Organization',name:clean(it.org)||brand};
    if(url(it.links?.website,true))org.sameAs=url(it.links.website,true);
    const desc=clean(it.summary||it.excerpt||it.body||it.title);
    const data={'@context':'https://schema.org','@type':'WebPage',name:title(it.title),description:desc,url:canonical};
    if(it.type==='job'&&it.org&&valid(it.updated)){
      const posting={...data,'@type':'JobPosting',title:title(it.title),datePosted:valid(it.datePosted)?it.datePosted:it.updated,hiringOrganization:org,jobLocation:{'@type':'Place',address:{'@type':'PostalAddress',addressCountry:'IN'}}};
      if(valid(it.lastDate))posting.validThrough=it.lastDate+'T23:59:59+05:30';
      if(it.location&&it.location!=='All India')posting.jobLocation.address.addressRegion=clean(it.location);
      if(it.notifNo)posting.identifier={'@type':'PropertyValue',name:it.org,value:it.notifNo};
      if(+it.vacancies>0)posting.totalJobOpenings=+it.vacancies;
      return posting;
    }
    if(it.type==='news')Object.assign(data,{'@type':'NewsArticle',headline:title(it.title),datePublished:it.updated,author:{'@type':'Organization',name:it.author||brand}});
    return data;
  }
  return {day,today,valid,flexible,num,left,expires,closed,list,ageAt,relax,eligibility,url,image,socialUrl,clean,esc,title,short,fromRow,row,priority,schema};
})();
if(typeof module!=='undefined')module.exports=Core;
