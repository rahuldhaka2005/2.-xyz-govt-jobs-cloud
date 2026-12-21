'use strict';
const sectionRoute=t=>'/'+SECTIONS[t][1];
const sectionOf=path=>Object.keys(SECTIONS).find(t=>sectionRoute(t)===path);
function searchForm(value='',compact=false){return `<form class="search-main ${compact?'compact':''}" data-form="search" role="search" autocomplete="off">${icon('search',22)}<input type="search" name="q" placeholder="${innerWidth<=480?'Search jobs, exams or boards':'Search jobs, exams or organisations'}" aria-label="Search jobs, exams or organisations" maxlength="130" value="${e(value)}" aria-autocomplete="list" aria-controls="suggestions">${submit('Search jobs','arrow-right')}<div id="suggestions" class="suggestions" hidden></div></form>`;}
function searchResults(q){return activeItems().filter(i=>termsMatch(i,q)).sort(newest);}
function suggest(input,command=false){
  const query=clean(input.value),results=command?$('#commands'):$('#suggestions');if(!results)return;
  if(!command&&!query){results.hidden=true;return;}
  const data=searchResults(query).slice(0,5);
  results.hidden=false;results.innerHTML=(!query?`<div class="cmd-shortcuts">${link('/jobs','Latest jobs','briefcase-business','tag indigo')}${link('/closing-soon','Closing soon','timer','tag red')}${link('/tools','Student tools','wrench','tag cyan')}</div><h3 class="eyebrow">Recent notifications</h3>`:'')+data.map(i=>`<a class="suggestion" href="${detailUrl(i)}">${dept(i,17)}<div><b>${e(i.title)}</b><small>${e(TYPE_LABELS[i.type])} · ${e(stateName(i.state))}</small></div>${icon('arrow-up-right',15)}</a>`).join('')+
   (data.length?link('/search?q='+enc(query),'View all matches','arrow-right','see-matches',true):'<p class="pad dim">No matches. Try a department name or state.</p>');
}
function commandOpen(){
 const d=modal('Command search',`<form class="command-form" data-form="search" role="search">${icon('search',20)}<input aria-label="Command search" name="q" autofocus autocomplete="off" maxlength="130" placeholder="Search the portal"><kbd>Esc</kbd></form><div id="commands"></div>`,'commands');
 const input=$('input',d);input.focus();suggest(input,true);
}
function heroHTML(jobs){
  const total=jobs.reduce((t,j)=>t+(+j.vacancies>0?+j.vacancies:0),0);
  const live=Cloud.state.online;
  return `<section class="hero"><div class="hero-art" aria-hidden="true"></div><div class="hero-content">
    <div class="hero-top"><span class="live-label" title="Current Indian Standard Time"><i class="pulse"></i>${live?'LIVE':'IST'}</span><span>${icon('calendar-days',14)}${new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date())}</span><i></i><time data-clock>${istClock()}</time></div>
    <h1>Find your next <span>govt job.</span></h1>
    <p>${jobs.length?`Explore <b>${num(jobs.length)} active jobs</b>${total?` and <b>${num(total)} vacancies</b>`:''}<span class="across"> across India</span>.`:'Search government vacancies and exam updates across India.'}</p>
    ${searchForm()}
    <div class="hero-actions">${button('profile',DB.profile()?'My eligibility profile':'Check my eligibility','shield-check','hero-elig')}<i></i>${eligibilitySwitch()}</div>
    </div></section>`;
}
function alertTile(i){
  return `<article class="panel alert-tile"><div class="tile-top">${dept(i)}${badgeDate(i)}${bookmark(i)}</div>
  <h3><a class="stretched" title="${e(i.title)}" href="${detailUrl(i)}">${e(Core.short(i.title))}</a></h3>
  <div class="tile-meta">${+i.vacancies>0?`<span>${icon('briefcase-business',14)}${num(i.vacancies)} posts</span>`:`<span>${icon('map-pin',14)}${e(stateName(i.state))}</span>`}
   ${valid(i.lastDate)?`<span>${icon('calendar-days',14)}${dateFmt(i.lastDate,false)}</span>`:''}${compareBtn(i)}</div>${eligBadge(i)}</article>`;
}
let alertTab='soon';
function alertsHTML(){
  const all=activeItems(),t=today(),soon=all.filter(i=>i.type==='job'&&left(i.lastDate)!==null&&left(i.lastDate)<=7).sort(closing);
  const now=all.filter(i=>i.updated===t||i.lastDate===t||i.examDate===t).sort(newest);
  // Feature one high-vacancy notice per upcoming date, then the complete deadline order.
  const picks=[],covered=new Set();
  for(let d=0;d<=7&&picks.length<4;d++){
    const choices=soon.filter(x=>left(x.lastDate)===d&&+x.vacancies>0);
    const it=choices.find(x=>!covered.has(departmentType(x)))||choices[0];
    if(it){covered.add(departmentType(it));picks.push(it);}
  }
  const current=alertTab==='soon'?[...picks,...soon.filter(x=>!picks.includes(x))]:now;
  return `<div class="section-heading alert-heading"><div class="alert-tabs" role="group" aria-label="Alerts">
  <button type="button" data-do="alert-tab" data-v="soon" aria-pressed="${alertTab==='soon'}">${icon('timer',22)}Closing Soon <span>${num(soon.length)}</span></button>
  <i></i><button type="button" data-do="alert-tab" data-v="today" aria-pressed="${alertTab==='today'}">${icon('bell-ring',19)}Today’s Alerts<span>${num(now.length)}</span></button></div>
  <div class="actions">${link(alertTab==='soon'?'/closing-soon':'/today','View all','arrow-right','text-link',true)}<div class="rail-nav">${ib('rail-prev','Previous alerts','chevron-left')}${ib('rail-next','Next alerts','chevron-right')}</div></div></div>
  ${current.length?`<div class="alert-rail" id="alertsList">${current.slice(0,24).map(alertTile).join('')}</div>`:`<div class="panel brief-empty">${icon('calendar-days',21)}<span>No ${alertTab==='soon'?'deadlines in the next seven days':'alerts today'}.</span>${link('/jobs','Browse active jobs','arrow-right','text-link',true)}</div>`}`;
}
function compactRow(i){
  return `<article class="compact-row">${dept(i,18)}<div><a class="stretched" href="${detailUrl(i)}" title="${e(i.title)}">${e(Core.short(i.title))}</a><div class="mini-meta">${i.type==='job'&&+i.vacancies>0?`<span>${num(i.vacancies)} posts</span>`:`<span>${e(groupLabel(i))}</span>`}${valid(i.type==='job'?i.lastDate:i.updated)?`<span>${i.type==='job'?'Closes ':''}${dateFmt(i.type==='job'?i.lastDate:i.updated,false)}</span>`:''}${eligBadge(i)}</div></div>${bookmark(i)}</article>`;
}
function waiting(type){
  const [name,,ic,tone]=SECTIONS[type];
  const notes={admit:['Waiting for admit cards','Save an exam to keep its dates and application status together.','My applications','/bookmarks','bookmark'],result:['No results published yet','Estimate your score while you wait for official results.','Open mark projector','/tools/mark-projector','chart-no-axes-combined'],syllabus:['No syllabi published yet','Browse previous papers and answer key updates in one place.','Exam resources','/previous-papers','library'],answer:['No answer keys yet','Subscribe to get updates for your exams.','Choose alerts','/subscribe','bell'],admission:['No admission notices yet','Keep your documents ready for the next application window.','Resize documents','/tools/photo-resizer','crop'],news:['No news updates yet','Explore the most recent job notifications.','Latest jobs','/jobs','briefcase-business'],job:['No active jobs','Check back for new notifications.','Choose alerts','/subscribe','bell']};
  const [title,note,cta,href,iconName]=notes[type];
  return `<div class="waiting ${tone}"><div class="stack-symbol">${icon(ic,35)}</div><h3>${title}</h3><p>${note}</p>${link(href,cta,iconName,'btn small-btn')}</div>`;
}
function commandGrid(types,items){return `<div class="command-grid">${types.map(t=>{const [name,path,ic,tone]=SECTIONS[t],rows=items.filter(i=>i.type===t).slice(0,4);return `<section class="panel command-card ${tone}">${cardTitle(ic,name,tone,link('/'+path,'View all','arrow-right','text-link',true))}${rows.length?`<div class="command-items">${rows.map(compactRow).join('')}</div>`:waiting(t)}</section>`;}).join('')}</div>`;}
function home(){
 const items=activeItems().sort(newest),jobs=items.filter(i=>i.type==='job');
 return `<div class="home">${heroHTML(jobs)}<section id="alerts">${alertsHTML()}</section>${commandGrid(['job','admit','result'],items)}${commandGrid(['answer','syllabus','admission'],items)}${toolsHub()}
  <section class="panel categories">${cardTitle('compass','Explore by category','indigo',link('/states','Browse states','map-pin','text-link'))}<div class="category-links">${Object.entries(CATS).map(([k,s])=>link('/jobs?cat='+k,s,CAT_ICONS[k][0],'btn category '+CAT_ICONS[k][1])).join('')}</div></section>
  <div class="more-grid"><section class="panel">${cardTitle('newspaper','News & updates','cyan',link('/news','View all','arrow-right','text-link',true))}${items.some(i=>i.type==='news')?items.filter(i=>i.type==='news').slice(0,4).map(compactRow).join(''):waiting('news')}</section>
  <div class="stack">${items.length?`<div class="panel ticker"><b>${icon('radio',17)}Latest</b><a id="ticker" href="${detailUrl(items[0])}">${e(items[0].title)}</a>${ib('tick-news','Next notification','chevron-right')}</div>`:''}<section class="panel subscribe-call">${boxIcon('bell-ring','indigo',24)}<h2>Follow the exams that matter to you.</h2><p>Choose your state, qualifications and job interests.</p><div class="actions">${link('/subscribe','Get free alerts','bell','btn primary')}${socialLinks()}</div></section></div></div></div>`;
}
function listingRow(i,saved=false){
 const isJob=i.type==='job',expired=Core.closed(i),leftDays=left(i.lastDate),quals=list(i.quals);
 return `<article class="panel listing">${dept(i,25)}<div class="listing-body"><div class="mini-meta"><span>${e(groupLabel(i))}</span>${valid(i.updated)?`<span>${dateFmt(i.updated)}</span>`:''}${expired?chip('Closed','red'):isJob&&leftDays!==null&&leftDays<=7?badgeDate(i):''}${eligBadge(i)}</div>
  <h3><a href="${detailUrl(i)}">${e(i.title)}</a></h3>${i.type==='news'&&i.excerpt?`<p class="dim small">${e(i.excerpt)}</p>`:''}
  <div class="job-attributes">${i.type!=='news'?`<span>${icon('map-pin',15)}${e(stateName(i.state))}</span>`:''}${+i.vacancies>0?`<span>${icon('briefcase-business',15)}${num(i.vacancies)} ${isJob?'posts':'seats'}</span>`:''}${quals.length?`<span>${icon('graduation-cap',16)}${e(quals.slice(0,2).map(qualName).join(', '))}${quals.length>2?' +'+(quals.length-2):''}</span>`:''}${valid(i.lastDate)?`<span>${icon('calendar-days',15)}${isJob?'Apply by ':'Until '}${dateFmt(i.lastDate)}</span>`:''}</div></div>
 <div class="row-controls">${saved?`<select data-stage="${e(i.id)}" aria-label="Application stage">${optHtml(asOptions(STAGES),DB.stage(i.id))}</select>`:''}<div class="actions">${compareBtn(i,true)}${bookmark(i)}</div></div></article>`;
}
const altLists={'/search':'Search','/today':'Today’s Alerts','/employment-news':'Employment News','/previous-papers':'Previous Papers & Answer Keys','/closing-soon':'Closing Soon','/bulletin':'Daily Top 50'};
function feedInfo(path,q){
 const type=sectionOf(path),code=path.split('/')[2];let name=type?SECTIONS[type][0]:altLists[path];
 let items=activeItems(type),jobs=type==='job',subtitle='';const filter={...q};
 if(path.startsWith('/state/')){name=stateName(code)+' Jobs';items=activeItems('job');filter.state=code;jobs=true;}
 if(path.startsWith('/qualification/')){name=qualName(code)+' Jobs';items=activeItems('job');filter.qual=code;jobs=true;}
 if(path==='/search'&&q.q){items=items.filter(i=>termsMatch(i,q.q));name='Search results';}
 if(path==='/previous-papers')items=items.filter(i=>['answer','syllabus'].includes(i.type));
 if(path==='/today'){const t=today();items=items.filter(i=>i.updated===t||i.lastDate===t||i.examDate===t);subtitle='New notices, exams and deadlines today in India.';}
 if(path==='/closing-soon'){items=items.filter(i=>i.type==='job'&&valid(i.lastDate)&&left(i.lastDate)<=7);jobs=true;subtitle='Applications closing in the next seven days, including today.';filter.sort??='closing';}
 if(path==='/employment-news'){items=activeItems('job').sort(newest).slice(0,30);jobs=true;subtitle='A roundup of the latest 30 job notifications.';}
 if(path==='/bulletin'){items=items.sort((a,b)=>Core.priority(b)-Core.priority(a)||newest(a,b)).slice(0,50);subtitle='Today’s top notifications by deadline, openings and recency.';filter.sort??='priority';}
 if(filter.state)items=items.filter(i=>i.state===filter.state);
 if(filter.cat)items=items.filter(i=>i.cat===filter.cat||type==='news'&&i.newsCat===filter.cat);
 if(filter.qual)items=items.filter(i=>list(i.quals).includes(filter.qual));
 if(filter.date&&valid(filter.date))items=items.filter(i=>valid(i.lastDate)&&i.lastDate>=filter.date);
 if(filter.eligible==='1')items=items.filter(i=>Core.eligibility(i,DB.profile())?.ok);
 const subtype=KINDS[type],value=subtype?(filter[subtype[0]]||filter.kind):'';
 if(value)items=items.filter(i=>i[subtype[0]]===value);
 const sorts={new:newest,old:(a,b)=>newest(b,a),vac:(a,b)=>(+b.vacancies||0)-(+a.vacancies||0)||newest(a,b),closing,priority:(a,b)=>Core.priority(b)-Core.priority(a)||newest(a,b)};
 items.sort(Object.hasOwn(sorts,filter.sort)?sorts[filter.sort]:newest);
 const size=12,last=Math.max(1,Math.ceil(items.length/size)),page=Math.max(1,Math.min(Math.floor(+q.page||1),last));
 return {type,name,items,jobs,subtitle,filter,subtype,value,size,last,page};
}
function pagination(page,last,href){if(last===1)return '';
 const btn=(p,label)=>`<a href="${e(href(p))}" class="ib ${p===page?'current':''}" aria-label="Page ${p}" ${p===page?'aria-current="page"':''}>${label}</a>`;
 const lo=Math.max(1,Math.min(page-2,last-4));return `<nav class="pagination" aria-label="Page selection">${page>1?btn(page-1,icon('chevron-left')):''}${Array.from({length:Math.min(5,last)},(_,i)=>btn(lo+i,lo+i)).join('')}${page<last?btn(page+1,icon('chevron-right')):''}</nav>`;
}
function feedPage(path,q){
 const {type,name,items,jobs,subtitle,filter:f,subtype,value,size,last,page}=feedInfo(path,q);
 const reset=path.startsWith('/state/')||path.startsWith('/qualification/')?'/jobs':path;
 const eligible=f.eligible==='1';const isNews=type==='news';const limited=isNews||path==='/bulletin';
 const hasFilters=Object.keys(q).some(k=>!['page','sort'].includes(k))||path!==reset;
 return pageHead(name,subtitle,(jobs||path==='/search')?`<div class="actions">${button('profile',DB.profile()?'My profile':'Check my eligibility','user-round-check','btn')}${eligibilitySwitch(eligible)}</div>`:'')+
   (path==='/search'?searchForm(q.q,true):'')+
   `<details class="panel filters" ${innerWidth>=800?'open':''}><summary>${icon('sliders-horizontal',17)} Filters & sorting ${icon('chevron-down',16)}</summary><form data-form="filters" data-path="${e(reset)}">
    ${!limited?selectField('state','State',{'All India':'All India',...stateOptions()},f.state,'All states'):''}
    ${subtype?selectField(subtype[0],'Type',subtype[1],value,'All types'):selectField('cat','Category',isNews?asOptions(NEWS_CATS):CATS,f.cat,'All categories')}
    ${!limited?selectField('qual','Education',qualOptions(),f.qual,'All qualifications')+input('date','Last date from',f.date,'date'):''}
    ${selectField('sort','Sort by',{new:'Newest first',old:'Oldest first',vac:'Most vacancies',closing:'Closing soon',priority:'Priority'},f.sort)}
    <div class="actions">${submit('Apply','list-filter')}${link(reset,'Reset','','btn ghost')}</div></form></details>
    <div class="between feed-heading"><h2>${num(items.length)} ${items.length===1?'match':'matches'}</h2>${last>1?`<span>Page ${page} of ${last}</span>`:''}</div>
    ${eligible?`<div class="elig-disclaimer">${DB.profile()?subText(eligFoot):button('eligible-profile','Set your profile','user-round-check','btn primary')}</div>`:''}
    <div class="feed">${items.length?items.slice((page-1)*size,page*size).map(i=>listingRow(i)).join(''):type&&!hasFilters?`<div class="panel">${waiting(type)}</div>`:noData('No matching notifications','Try another search, adjust the filters or browse all active jobs.',link(hasFilters?reset:'/jobs',hasFilters?'Clear filters':'Browse jobs','arrow-right','btn',true))}</div>`+
    pagination(page,last,p=>path+urlArgs({...q,page:p}));
}
function directory(key){const states=key==='states';return pageHead(states?'States & union territories':'Jobs by qualification')+`<div class="directory">${Object.entries(states?{'All India':'All India',...stateOptions()}:qualOptions()).map(([k,n])=>`<a class="panel" href="${states?'/state/':'/qualification/'}${enc(k)}">${boxIcon(states?'map-pin':'graduation-cap',states?'cyan':'indigo',19)}<span>${e(n)}</span>${icon('chevron-right',16)}</a>`).join('')}</div>`;}
const infoPages={
 '/about':['About us','XYZ GOVT JOBS PORTAL is an independent career information service for Indian job seekers. Compare vacancies, keep track of application deadlines and prepare documents from one place.','We are not a government department, hiring authority or recruitment agency. Listings summarize public announcements. Always check the employer’s notice for corrections before acting. Using this portal is free.'],
 '/privacy-policy':['Privacy policy','Your eligibility profile, saved jobs, comparison choices and progress are stored on this device. The photo tool processes files in your browser. Clearing site data removes these preferences.','When you subscribe or contact us, the information you submit is stored in our Supabase database for alerts or replies. We use limited technical information to protect against abuse. Contact us to request access, correction, deletion or unsubscription.','Public listings are cached for faster access. External portals and social networks have their own privacy policies. We do not need your exam password, bank details or identity documents.'],
 '/disclaimer':['Disclaimer','This independent website is not affiliated with any government body. All logos, marks and notices belong to their respective owners.','Vacancy counts, dates, fees, eligibility screening and rank estimates are informational. Imported notices can contain errors. Verify the official advertisement, application site, time of closure and changes directly with the recruiting organisation. We do not collect application fees or guarantee results.']
};
function staticPage(path){const [name,...content]=infoPages[path];return pageHead(name)+`<article class="panel pad prose">${content.map(t=>`<p>${e(t)}</p>`).join('')}${link('/contact','Contact us','mail','btn')}</article>`;}
function siteMapPage(){return pageHead('Sitemap')+`<div class="directory">${Object.entries({'/':'Home',...Object.fromEntries(Object.values(SECTIONS).map(([s,p])=>['/'+p,s])),...altLists,'/states':'States & UTs','/qualification':'Qualifications','/tools':'Tools',...Object.fromEntries(Object.entries(TOOLS).map(([k,[v]])=>['/tools/'+k,v])),'/bookmarks':'Saved','/contact':'Contact','/subscribe':'Subscribe',...Object.fromEntries(Object.entries(infoPages).map(([k,[v]])=>[k,v]))}).map(([href,label])=>link(href,label,'arrow-up-right','panel',true)).join('')}</div>`;}
function contactPage(sub){const email=DB.settings().contactEmail;
 return pageHead(sub?'Get job alerts':'Contact us',sub?'Register your interests for job and exam updates.':'Report a correction, share feedback or ask a question.')+
  `<section class="panel pad form-card"><form class="stack" data-form="${sub?'subscribe':'contact'}">${honey()}<div class="form-grid">${input('name','Your name','','text','required maxlength="100" autocomplete="name"')}${input('email','Email address','','email','required maxlength="200" autocomplete="email"')}
  ${sub?selectField('state','State',stateOptions(),'','Any state')+selectField('qual','Qualification',qualOptions(),'','Any qualification'):
  selectField('subject','Subject',asOptions(['General Query','Correction / Error Report','Advertising','Feedback / Suggestion','Unsubscribe / Privacy','Other']),'',undefined,'','wide')+area('msg','Message','',6,'required maxlength="4000"','wide')}</div>
  ${sub?`<fieldset><legend>Interests</legend><div class="check-grid">${['Govt Jobs','Bank Jobs','Railway','Police / Defence','Teaching','Results','Admit Cards','Admissions','Answer Keys','Syllabus'].map((x,i)=>`<label><input name="interest" value="${x}" type="checkbox" ${i===0?'checked':''}>${x}</label>`).join('')}</div></fieldset><label class="check"><input type="checkbox" required>I agree to receive notifications. I can unsubscribe via Contact.</label>`:''}
   <div class="actions">${submit(sub?'Subscribe':'Send message',sub?'bell':'send')}${!sub&&email?link('mailto:'+email,email,'mail','text-link'):''}${link('/privacy-policy','Privacy policy','','text-link')}</div><div data-response></div></form></section>`;
}
async function visitorSubmit(f,sub){const v=formData(f);if(v.fax_code)return;
 const name=clean(v.name),email=clean(v.email).toLowerCase();
 if(!name||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email)||(!sub&&!clean(v.msg)))return showMsg(f,'Enter your details and a valid email address.');
 const interests=new FormData(f).getAll('interest');if(sub&&!interests.length)return showMsg(f,'Select at least one interest.');
 if(!DB.allow(sub?'subscription':'contact',20000))return showMsg(f,'Please wait 20 seconds between submissions.');
 await busy($('[type="submit"]',f),async()=>{
  try{if(sub)await Cloud.pushSub({name,email,interests,state:v.state,qual:v.qual});else await Cloud.pushMsg({name,email,subject:v.subject,msg:clean(v.msg)});
    f.reset();showMsg(f,sub?'Subscription saved.':'Your message has been received.','good');
  }catch(err){showMsg(f,sub&&err.status===409?'This email is already registered.':err.status===429||/too many/i.test(err.message)?'Too many requests. Please wait before retrying.':'Could not submit. Check your connection and try again.');}
 });}
function notFound(){return noData('Page not found','This address is no longer available.',link('/','Go to home','house','btn primary'));}
