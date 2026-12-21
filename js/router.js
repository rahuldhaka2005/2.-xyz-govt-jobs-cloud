'use strict';
const navigation=[['/','Home','house'],['/jobs','Latest Jobs','briefcase-business'],['/syllabus','Syllabus','book-open'],['/admit-cards','Admit Card','id-card'],['/answer-keys','Answer Key','key-round'],['/results','Results','trophy'],['/qualification','Qualification','graduation-cap'],['/admissions','Admission','school'],['/tools','Tools','wrench']];
const navQual={ '10th':'10th','12th':'12th',iti:'ITI',diploma:'Diploma',graduate:'Graduate',engineering:'B.Tech',postgraduate:'PG' };
function currentRoute(){
 const hasHash=location.hash.startsWith('#/');const u=hasHash?new URL(location.origin+location.hash.slice(1)):new URL(location.href);
 let path=u.pathname.replace(/\/+$/,'')||'/';if(path==='/index.html')path='/';
 const last=path.split('/')[2];let id='';try{id=last?decodeURIComponent(last):'';}catch{}
 return {path,id,q:Object.fromEntries(u.searchParams)};
}
function go(path,replace=false){const target=new URL(path,location.origin);if(target.origin!==location.origin)return;
 closeModal();const same=location.pathname+location.search===target.pathname+target.search&&!location.hash;
 history[replace||same?'replaceState':'pushState'](null,'',target.pathname+target.search);renderPage(true);
}
function headerHTML(path){
 return `<div class="top-row"><div class="wrap top-inner">${brandLink()}
  <nav class="main-links" aria-label="Main navigation">${navigation.map(([href,label])=>{
    const active=path===href||href!=='/'&&path.startsWith(href+'/');
    if(href==='/qualification')return `<details class="qual-dropdown ${active?'active':''}"><summary>${label}${icon('chevron-down',13)}</summary><div class="qual-menu panel">${Object.entries(navQual).map(([k,l])=>link('/qualification/'+k,l,'graduation-cap','side-link')).join('')}</div></details>`;
    return `<a href="${href}" ${active?'aria-current="page"':''}>${label}</a>`;
  }).join('')}</nav>
  <div class="top-actions"><button type="button" data-do="command" aria-label="Search (Ctrl+K)" class="search-trigger">${icon('search',17)}<span>Search</span><kbd>Ctrl K</kbd></button>
  <a href="/bookmarks" class="saved-link" aria-label="Saved items">${icon('bookmark',18)}<span>Saved</span><b class="saved-num">${DB.bookmarks().length}</b></a>
  ${themeButton()}${ib('menu','Open menu','menu','ib open-menu','','',21)}</div></div></div>
  <nav class="locations" aria-label="Locations"><div class="wrap location-inner"><a href="/jobs?cat=central" class="central">${icon('landmark',16)}Central Govt (All India)</a>
  <div class="states" id="state-rail">${STATES.map(s=>`<a href="/state/${s.c}" ${path==='/state/'+s.c?'aria-current="page"':''}>${e(s.n)}</a>`).join('')}</div>
  <div class="state-scroll">${ib('states-prev','Previous states','chevron-left')}${ib('states-next','More states','chevron-right')}</div></div></nav>`;
}
function bottomHTML(path,q){
 return [['/','Home','house'],['/jobs','Jobs','briefcase-business'],['/jobs?eligible=1','My Eligible','user-round-check'],['/tools','Tools','wrench'],['/bookmarks','Saved','bookmark']].map(([href,label,ic],n)=>{
 const active=n===2?q.eligible==='1':!q.eligible&&(path===href||(n===3&&path.startsWith('/tools/')));
 return `<a href="${href}" ${n===2?'data-do="eligible-profile"':''} ${active?'aria-current="page"':''}>${icon(ic,21)}${label}${n===4?`<b class="saved-num">${DB.bookmarks().length}</b>`:''}</a>`;
 }).join('');
}
function footerHTML(){return `<div class="wrap"><div class="footer-grid"><div>${brandLink()}<p>Independent recruitment updates and student tools. Not a government website.</p><div class="actions socials">${socialLinks()}</div></div>
 ${[['Opportunities',{'/jobs':'Latest jobs','/states':'States & UTs','/qualification':'Qualifications','/closing-soon':'Closing soon','/employment-news':'Employment news'}],['Students',{'/previous-papers':'Previous papers','/tools':'Student tools','/bookmarks':'Applications','/news':'News','/bulletin':'Daily Top 50'}],['Support',{'/about':'About us','/contact':'Contact us','/subscribe':'Get alerts','/privacy-policy':'Privacy policy','/disclaimer':'Disclaimer'}]].map(([title,links])=>`<div class="footgroup"><h3>${title}</h3>${Object.entries(links).map(([k,v])=>link(k,v,'','')).join('')}</div>`).join('')}</div>
 <div class="footer-base"><span>© 2026 XYZ GOVT JOBS PORTAL</span>${link('/sitemap','Sitemap','map','footlink')}${ib('top','Back to top','arrow-up')}</div></div>`;}
function mobileMenu(){
 modal('Explore the portal',`<div class="menu-links">${navigation.map(([href,n,ic])=>link(href,n,ic,'side-link')).join('')}${link('/states','States & UTs','map-pin','side-link')}${link('/news','News','newspaper','side-link')}${link('/subscribe','Get alerts','bell','side-link')}${link('/bookmarks','Saved','bookmark','side-link')}${button('profile','Eligibility profile','user-round','side-link')}</div>`,'menu-dialog');
}
function seo(path,q,it,expired){
 let heading=path==='/'?'Latest government jobs across India':$('#app h1')?.textContent||'Explore';
 const blocked=['/bookmarks','/search','/contact','/subscribe'].includes(path)||expired||heading==='Page not found'||!!q.eligible;
 const title=(expired?'Recruitment Closed — View Latest Active Jobs':heading)+' | '+BRAND;
 const url=location.origin+path;
 const desc=clean((!expired&&it&&(it.summary||it.excerpt))||`${heading}. Browse job openings, eligibility, official notifications, exam dates and results across India on ${BRAND}.`).slice(0,165);
 document.title=title;$('link[rel="canonical"]').href=url;
 for(const [k,content] of Object.entries({description:desc,robots:blocked?'noindex,follow':'index,follow,max-image-preview:large','og:title':title,'og:description':desc,'og:url':url,'og:type':it&&!expired?'article':'website','og:image':location.origin+'/assets/share.png'})){
   const m=$(`meta[${k.startsWith('og:')?'property':'name'}="${k}"]`);if(m)m.content=content;
 }
 const schema=it&&!expired?Core.schema(it,url,BRAND):{'@context':'https://schema.org','@type':path==='/'?'WebSite':'WebPage',name:heading,url};
 $('#structured').textContent=JSON.stringify(schema).replace(/</g,'\\u003c');
}
function connection(){const s=Cloud.state;$('#connection').innerHTML=s.online||s.source==='loading'?'':`<div class="connection-note">${icon('wifi-off',15)}${s.source==='offline'?'Could not load listings.':`Showing saved public data${s.asOf?' · '+dateFmt(s.asOf):''}.`} ${button('sync','Refresh','refresh-cw','text-link')}</div>`;}
let renderedPath='';
function renderPage(scroll=true){
 const {path,id,q}=currentRoute(),app=$('#app');const position=$('#state-rail')?.scrollLeft||0;
 if(renderedPath!==path||!$('#header').children.length){$('#header').innerHTML=headerHTML(path);$('#state-rail').scrollLeft=position;
  if(path.startsWith('/state/')){const node=$('[aria-current]',$('#state-rail'));if(node)$('#state-rail').scrollLeft=node.offsetLeft-$('#state-rail').offsetLeft-35;}
 }
 renderedPath=path;$('#bottom').innerHTML=bottomHTML(path,q);$('#footer').innerHTML=footerHTML();connection();
 let html='',it,expired=false;let detail=path.startsWith('/detail/')||path.startsWith('/news/');
 if(path==='/')html=home();
 else if(detail){it=findItem(id);expired=!it||Core.closed(it);html=!it&&path.startsWith('/news/')?notFound():detailPage(it);}
 else if(sectionOf(path)||Object.hasOwn(altLists,path)||/^\/(state|qualification)\//.test(path))html=feedPage(path,q);
 else if(path==='/states'||path==='/qualification')html=directory(path.slice(1));
 else if(path==='/tools')html=pageHead('Student Tools Hub','Calculate scores, check cut-off dates and prepare your application files.')+toolsHub(true);
 else if(path.startsWith('/tools/'))html=toolPage(id);
 else if(path==='/bookmarks'||path==='/saved')html=savedPage(q);
 else if(path==='/subscribe'||path==='/contact')html=contactPage(path==='/subscribe');
 else if(path==='/sitemap')html=siteMapPage();
 else if(Object.hasOwn(infoPages,path))html=staticPage(path);
 else html=notFound();
 app.innerHTML=html;document.body.classList.toggle('has-dock',detail&&!expired);
 seo(path,q,it,expired);updateActions();if(scroll)window.scrollTo({top:0,behavior:'instant'});
}
