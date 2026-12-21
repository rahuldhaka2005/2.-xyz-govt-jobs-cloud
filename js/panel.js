'use strict';
const TABS={dashboard:['Dashboard','layout-dashboard'],...Object.fromEntries(Object.entries(FORM_REGISTRY).map(([k,v])=>[k,[SECTIONS[k][0],v.icon]])),subscribers:['Subscribers','users-round'],messages:['Messages','messages-square'],settings:['Settings','settings'],bot:['Scraper & logs','bot'],social:['Social manager','share-2']};
const adminState={ready:false,tab:'dashboard',term:'',page:1,subs:[],messages:[],sources:[],runs:[],privateError:'',botError:'',social:null};
const A=adminState;
const adminBody=()=>$('#adminBody');
function adminLogin(message=''){
 A.ready=false;A.subs=[];A.messages=[];A.social=null;A.runs=[];A.sources=[];
 $('#adminApp').innerHTML=`<div class="admin-login"><div class="panel sign-card">${brandLink()}<div class="sign-copy"><div class="eyebrow">${icon('lock-keyhole',14)} Restricted access</div><h1>Admin sign in</h1><p>Use your authorised Supabase account.</p></div><form class="stack" data-admin="login">${honey()}${input('email','Email','','email','required maxlength="200" autocomplete="username" placeholder="Your admin email"')}${input('password','Password','','password','required maxlength="256" autocomplete="current-password"')}${submit('Sign in','arrow-right')}<div data-response>${message?formNote(message,'bad'):''}</div></form><div class="between">${link('/','Back to portal','arrow-left','text-link')}${themeButton()}</div></div></div>`;
}
async function syncPrivate(){
 A.privateError='';A.botError='';
 const results=await Promise.allSettled([Cloud.all('subscribers?select=*&order=created_at.desc,email.asc',true),Cloud.all('messages?select=*&order=created_at.desc,id.asc',true),Cloud.request('xyz_bot_sources?select=*',{admin:true}),Cloud.request('xyz_bot_runs?select=*&order=created_at.desc&limit=200',{admin:true})]);
 const fields=['subs','messages','sources','runs'];results.forEach((r,n)=>{A[fields[n]]=r.status==='fulfilled'?r.value:[];if(r.status==='rejected')A[n<2?'privateError':'botError']=n<2?'Private records unavailable. Verify your RLS access.':'Remote controls require supabase-rls-hardening.sql.';});
}
async function syncAdmin(){
 const [ok]=await Promise.all([Cloud.syncAll(),syncPrivate()]);if(!ok)throw Error('Cloud sync failed. Editing requires a current copy of the database.');
}
async function startAdmin(){
 await syncAdmin();A.ready=true;
 $('#adminApp').innerHTML=`<header class="admin-head">${brandLink()}<div class="ops-mark">Command Center</div><div class="actions"><time data-clock>${istClock()}</time>${link('/','View site','external-link','btn small-btn')}${themeButton()}${ib('logout','Sign out','log-out')}</div></header><div class="admin-layout"><aside class="admin-aside"><nav class="admin-nav"></nav><div class="user-identity">${boxIcon('shield-check','green',19)}<div><b>Administrator</b><span>${e(Cloud.auth()?.email)}</span></div></div></aside><main id="adminMain"><div class="admin-top"></div><div id="adminBody"></div><p class="admin-copy">© 2026 XYZ GOVT JOBS PORTAL</p></main></div>`;
 drawAdmin();
}
function drawAdmin(){if(!A.ready)return;const tab=Object.hasOwn(TABS,location.hash.slice(1))?location.hash.slice(1):'dashboard';if(A.tab!==tab){A.term='';A.page=1;}A.tab=tab;
 $('.admin-nav').innerHTML=Object.entries(TABS).map(([key,[label,name]],n)=>`${[1,8,11].includes(n)?`<span class="eyebrow nav-label">${n===1?'Publishing':n===8?'Operations':'Automation'}</span>`:''}<a href="#${key}" class="side-link ${tab===key?'selected':''}">${icon(name)}${label}${key==='messages'&&A.messages.some(m=>!m.read)?`<b>${A.messages.filter(m=>!m.read).length}</b>`:''}</a>`).join('');
 $('.admin-top').innerHTML=`<div><div class="eyebrow">${icon('cloud-check',15)}${Cloud.state.online?'Synced · '+clockFmt.format(Cloud.state.lastSync)+' IST':'Sync needed'}</div><h1>${TABS[tab][0]}</h1></div><div class="actions">${button('sync','Sync','refresh-cw')}${Object.hasOwn(FORM_REGISTRY,tab)?button('new-item','Add '+FORM_REGISTRY[tab].label,'plus','btn primary',tab):''}</div>`;
 if(Object.hasOwn(FORM_REGISTRY,tab))return listingTab();
 ({dashboard:dashTab,subscribers:subTab,messages:messagesTab,settings:settingsTab,bot:botTab,social:socialTab})[tab]();
}
function adminStats(listing){return `<div class="admin-stats">${listing.map(([title,value,name,tone])=>`<div class="panel stat-box">${boxIcon(name,tone)}<div><b>${e(num(value))}</b><span>${e(title)}</span></div></div>`).join('')}</div>`;}
function dashTab(){
 const items=DB.items(),expired=items.filter(i=>Core.closed(i));
 adminBody().innerHTML=`<div class="stack">${A.privateError?formNote(A.privateError,'bad'):''}${adminStats([['All listings',items.length,'layers','indigo'],['Active jobs',activeItems('job').length,'briefcase-business','green'],['Expired jobs',expired.length,'timer','amber'],['Subscribers',A.subs.length,'users-round','cyan']])}
  <section class="panel">${cardTitle('plus','Quick publish')}<div class="quick-grid">${Object.entries(FORM_REGISTRY).map(([k,v])=>`<button type="button" data-do="new-item" data-v="${k}">${boxIcon(v.icon,SECTIONS[k][3],20)}<b>${e(v.label)}</b><span>${items.filter(i=>i.type===k).length} listed</span></button>`).join('')}</div></section>
  <div class="admin-columns"><section class="panel">${cardTitle('history','Recent notices','cyan',link('#job','View jobs','arrow-right','text-link',true))}${tableListings([...items].sort(newest).slice(0,6),false)}</section>
  <div class="stack"><section class="panel pad stack">${boxIcon('bot','cyan')}<h2>Feed automation</h2><p class="dim">${A.botError?e(A.botError):`${A.sources.filter(s=>s.enabled).length} of ${SOURCE_LIST.length} sources enabled.`}</p>${link('#bot','Manage sources','arrow-right','btn',true)}</section><section class="panel pad stack">${boxIcon('share-2','purple')}<h2>Social publishing</h2><p class="dim">Build branded posters and manage your publishing queue.</p>${link('#social','Open social manager','arrow-right','btn',true)}</section></div></div></div>`;
}
function tableListings(items,full=true){
 if(!items.length)return noData('No listings here','Use Add to create a listing.', '', 'files');
 return renderTable(full?['Title','Updated','Status','Actions']:['Title','Actions'],items.map(i=>[
  `<div class="admin-row-title">${dept(i,17)}<div><b>${e(i.title)}</b><small>${e(TYPE_LABELS[i.type])} · ${e(stateName(i.state))}</small></div></div>`,
  ...(full?[e(dateFmt(i.updated)),Core.closed(i)?chip('Closed','red'):chip('Published','green')]:[]),
  `<div class="row-tools"><a class="ib" target="_blank" rel="noopener" aria-label="Preview" href="${detailUrl(i)}">${icon('eye',16)}</a>${ib('edit','Edit','square-pen','ib',i.id)}${ib('delete','Delete','trash-2','ib danger',i.id)}</div>`]));
}
function listingTab(){adminBody().innerHTML=`<section class="panel"><div class="panel-search"><label>${icon('search',17)}<input type="search" id="adminSearch" placeholder="Search by title, board or location" aria-label="Search listings" value="${e(A.term)}"></label>${button('publish-all','Publish all','cloud-upload','btn small-btn')}</div><div id="adminRecords"></div></section>`;listingResults();}
function listingResults(){const hits=DB.items().filter(i=>i.type===A.tab&&termsMatch(i,A.term)).sort(newest),pages=Math.max(1,Math.ceil(hits.length/20));A.page=Math.min(A.page,pages);
 $('#adminRecords').innerHTML=tableListings(hits.slice((A.page-1)*20,A.page*20))+`<div class="between pad"><span class="dim">${num(hits.length)} entries · Page ${A.page} / ${pages}</span><div class="actions">${A.page>1?ib('admin-page','Previous','chevron-left','ib',A.page-1):''}${A.page<pages?ib('admin-page','Next','chevron-right','ib',A.page+1):''}</div></div>`;}
function subTab(){adminBody().innerHTML=`<section class="panel">${cardTitle('users-round',num(A.subs.length)+' subscribers','cyan',button('csv','Export CSV','download','btn small-btn'))}${A.privateError?formNote(A.privateError,'bad'):''}${A.subs.length?renderTable(['Subscriber','Location','Qualification','Interests','Joined','Actions'],A.subs.map(s=>[`<b>${e(s.name)}</b><br>${e(s.email)}`,e(stateName(s.state)),e(qualName(s.qual||'Any')),e(list(s.interests).join(', ')||'All'),e(dateFmt(s.created_at?.slice(0,10))),ib('sub-delete','Remove subscriber','trash-2','ib danger',s.email)])):noData('No subscribers yet','New subscriptions will appear here.','','bell')}</section>`;}
function messagesTab(){adminBody().innerHTML=`<div class="stack">${A.privateError?formNote(A.privateError,'bad'):''}${A.messages.length?A.messages.map(m=>`<article class="panel pad stack"><div class="between"><h3>${e(m.subject||'Message')}</h3>${chip(m.read?'Read':'New',m.read?'indigo':'green')}</div><div class="dim">${e(m.name)} · ${e(m.email)} · ${e(dateFmt(m.created_at?.slice(0,10)))}</div><p class="para">${e(m.msg)}</p><div class="actions">${button('read',m.read?'Mark unread':'Mark read',m.read?'mail':'mail-open','btn small-btn',m.id)}${button('msg-delete','Delete','trash-2','btn danger small-btn',m.id)}</div></article>`).join(''):noData('No messages','Messages from the contact page appear here.','','mail')}</div>`;}
function settingsTab(){const s=DB.settings(),logos=Object.entries(DB.orgLogos());
 adminBody().innerHTML=`<div class="stack"><div class="admin-columns equal"><section class="panel">${cardTitle('settings','Public settings')}
 <form class="pad stack" data-admin="settings">${input('siteName','Site name',BRAND,'text','readonly')}${input('tagline','Tagline',s.tagline,'text','maxlength="120" required')}${input('contactEmail','Contact email',s.contactEmail,'email','maxlength="200"')}<div class="actions">${submit('Save settings','save')}${link('#social','Social links','link','text-link')}</div><div data-response></div></form></section>
 <aside class="panel pad stack">${boxIcon('database','green')}<h2>Cloud workspace</h2><p class="dim">${e(new URL(RS_CLOUD.url).hostname)} · Public project configuration shared across the site and bot.</p><div class="actions">${button('test','Test connection','activity')}${button('export','Export JSON','download')}</div>
 <label class="field"><span>Import listings from a backup (JSON)</span><input type="file" id="importJSON" accept="application/json,.json"></label>${subText('Imports merge by ID. Messages, subscribers, settings and credentials are never overwritten by an import.')}</aside></div>
 <section class="panel">${cardTitle('images','Organisation logo library','cyan')}${logos.length?`<div class="logo-library">${logos.map(([org,url])=>`<div>${dept({org,logo:url,title:org,type:'job'})}<span>${e(org)}</span>${ib('logo-del','Forget logo','x','ib',org)}</div>`).join('')}</div>`:`<p class="pad dim">Save a department logo in a listing to reuse it on this device.</p>`}</section>
 <section class="panel pad stack"><h2>Database maintenance</h2>${subText('Prefer expiry cleanup. The separate reset action removes all listing types, not messages, accounts or subscribers.')}
 <div class="actions">${button('cleanup','Clean expired jobs','timer')}${button('purge','Reset all listings','trash-2','btn danger')}</div></section></div>`;}
function botTab(){
 const date=today(),runs=A.runs.filter(r=>r.day===date),total=k=>runs.reduce((t,r)=>t+(+r[k]||0),0);
 const expired=DB.items().filter(i=>Core.closed(i));
 adminBody().innerHTML=`<div class="stack">${A.botError?formNote(A.botError,'bad'):''}${adminStats([['Inspected today',total('scanned'),'scan-text','indigo'],['Published today',total('published'),'cloud-upload','green'],['Duplicate skips',total('skipped'),'git-merge','cyan'],['Expired jobs',expired.length,'timer','amber']])}
 <section class="panel">${cardTitle('power','Remote sources','green',button('cleanup','Clean '+expired.length+' expired jobs','trash-2','btn danger small-btn'))}<p class="pad dim">Switches are read on each CMD run. The local browser needs to be running to collect new data. Only the cloud social queue continues while your PC is off.</p>
 <div class="source-grid">${SOURCE_LIST.map(s=>{
 const row=A.sources.find(r=>r.id===s.id),daily=runs.filter(r=>r.source_id===s.id);
 return `<div class="source"><div class="between"><b>${e(s.name)}</b><button role="switch" aria-label="Enable ${e(s.name)}" class="switchline" type="button" data-do="source" data-v="${s.id}" aria-checked="${!!row?.enabled}" ${!row?'disabled':''}><span class="switch"></span>${row?.enabled?'On':'Off'}</button></div><small>${daily.reduce((n,d)=>n+d.published,0)} published · ${daily.reduce((n,d)=>n+d.skipped,0)} skipped</small></div>`;}).join('')}</div></section>
 <section class="panel">${cardTitle('terminal','Scraper logs','cyan')}${A.runs.length?renderTable(['IST time','Source','Inspected','Published','Skipped','Status & details'],A.runs.slice(0,80).map(r=>[e(dateFmt(r.day)+' · '+clockFmt.format(new Date(r.created_at))),e(r.source_id),num(r.scanned),num(r.published),num(r.skipped),`${chip(r.status,r.status==='ok'?'green':'amber')} ${e(r.detail)}`])):noData('No remote runs yet','Only authenticated runs write logs. Use the CMD preview for local tests.','','terminal')}</section></div>`;
}
const socialSpecs={
 telegram:{fields:{token:'Bot token',chatId:'Channel ID or @username'},guide:['Create a bot with BotFather on Telegram. Keep the returned token private.','Give the bot posting permission on your channel. Add its public @username or numeric chat ID here.','Paste the https://t.me/ channel link, enable publishing and save. Test one reviewed notice.']},
 instagram:{fields:{token:'Graph API access token',businessId:'Professional account ID'},guide:['Connect an Instagram professional account to the correct Facebook Page.','In Meta for Developers, use Facebook Login for Business. Request approved Instagram basic and content publishing permissions. Obtain a valid access token and connected Instagram user ID.','Enter the public profile link, token and ID. Your deployed site must allow public HTTPS access to poster images.']},
 facebook:{fields:{token:'Page access token',pageId:'Page ID'},guide:['Use an authorised Meta app for a Page you manage.','Request the necessary Page permissions including pages_manage_posts. Generate a Page access token and copy the Page ID.','Paste the public Page link and credentials, then save. Renew expiring tokens.']},
 x:{fields:{apiKey:'API key',apiSecret:'API secret',accessToken:'User access token',accessSecret:'User token secret'},guide:['Create an X developer app on a plan permitting post and media creation.','Enable read and write user permissions and OAuth 1.0a. Generate fresh user tokens after changing permissions.','Enter your X profile link and all four credentials. The worker posts as the authorised account.']},
 whatsapp:{fields:{},guide:['Create or open a WhatsApp Channel you manage. Copy its public invite link.','Paste the channel link and enable the manual sharing shortcut. No login token is needed.','Choose a notice, then Safe Push. On supported devices choose the destination in the share sheet. Otherwise attach the downloaded poster and paste the caption in the channel. Review before sending.']}
};
const SAFE_CAPS={telegram:[80,120,96],x:[35,45,40],facebook:[20,25,24],instagram:[12,18,16]};
function socialCards(){const s=DB.settings().social;
 return Object.entries(SOCIALS).map(([k,title])=>{
  const account=A.social?.accounts?.find(a=>a.platform===k);const secure=k!=='whatsapp';const cap=SAFE_CAPS[k];const live=secure?!!account?.enabled:!!s.whatsapp;
  return `<form class="panel social-card" data-admin="social" data-platform="${k}"><div class="card-title"><h2>${boxIcon('brand-'+k,k==='x'?'indigo':k,19)}${e(title)}</h2><div class="actions">${ib('guide','Setup guide for '+title,'circle-question-mark','ib',k)}<label class="switchline"><input type="checkbox" name="enabled" ${live?'checked':''} aria-label="Enable ${title}"><span class="switch"></span></label></div></div>
  <div class="pad stack">${input('url',k==='whatsapp'?'Public channel link':'Public profile or channel link',s[k],'url','maxlength="500" placeholder="https://…"')}
  ${secure?`<details class="credential-details"><summary>Private credentials ${account?.configured?chip('Stored','green','lock-keyhole'):chip('Not set','amber')}</summary><div class="stack">${Object.entries(socialSpecs[k].fields).map(([name,label])=>input(name,label,'','password','autocomplete="new-password" placeholder="Leave blank to keep stored value" maxlength="3000"')).join('')}${input('cap',`Daily cap (${cap[0]}–${cap[1]})`,account?.daily_cap||cap[2],'number',`min="${cap[0]}" max="${cap[1]}" required`)}</div></details>`:subText('Manual, review-before-send only. No unattended WhatsApp posting.')}
  <div class="actions">${submit('Save '+title,'save','btn small-btn primary')}${secure&&account?.configured?button('forget-social','Disconnect','trash-2','btn danger small-btn',k):''}</div><div data-response></div></div></form>`;
 }).join('');}
function socialTab(){const items=activeItems().sort(newest);const current=items.find(i=>i.id===A.posterId)||items[0];A.posterId=current?.id;
 adminBody().innerHTML=`<div class="stack"><div id="social-state">${formNote('Checking server-side publishing controls…')}</div><div class="social-layout"><div class="stack" id="social-fields">${socialCards()}</div><aside class="social-preview panel">${cardTitle('image','Poster studio','purple')}
 <div class="pad stack">${items.length?`${selectField('poster','Active notification',Object.fromEntries(items.map(i=>[i.id,i.title])),A.posterId)}<canvas id="poster" width="1080" height="1080" aria-label="Branded 1080 by 1080 social poster"></canvas><textarea class="input" id="caption" rows="4" aria-label="Poster caption" readonly></textarea>
 <div class="actions">${button('poster-save','1080 × 1080','download','btn small-btn')}${button('copy-caption','Copy caption','copy','btn small-btn')}</div>
 ${button('whatsapp','Safe Push to WhatsApp','brand-whatsapp','btn whatsapp')}${button('blast','Instant Blast','send','btn primary')}${subText('Blast queues this notice for enabled, authorised networks. Caps, duplicate checks and the daily bulletin reservation still apply.')}`:subText('Add an active notice to generate a poster.')}</div></aside></div><div id="queue-log"></div></div>`;
 if(current)drawPoster();loadSocial();}
async function loadSocial(){
 try{const state=await Cloud.control({action:'status'});A.social=state;if(!$('#social-state'))return;
  $('#social-state').innerHTML=formNote('Worker configured · 15-minute scheduling via Supabase · Daily Top 50 at 20:00 IST. Only new notices are queued automatically.','good');
  if(!$('#social-fields :focus')&&!A.socialDirty)$('#social-fields').innerHTML=socialCards();
  $('#queue-log').innerHTML=`<section class="panel">${cardTitle('history','Publishing queue','indigo')}${state.events.length?renderTable(['Network','Item','State','Time (IST)','Details'],state.events.map(x=>[e(SOCIALS[x.platform]),e(x.listing_id||'Daily bulletin'),chip(x.status,x.status==='sent'?'green':x.status==='failed'?'red':'amber'),e(clockFmt.format(new Date(x.updated_at))),e(x.last_error||'')])):subText('No publishing attempts yet.')}</section>`;
 }catch(err){A.social=null;if($('#social-state'))$('#social-state').innerHTML=formNote('Public links are available. To enable private credentials and automation, configure the Netlify secrets and supabase-social-cron.sql. No token is stored in public settings.','bad');}
}
const posterImage=new Image();posterImage.src='/assets/emblem.svg';
async function drawPoster(){const i=findItem(A.posterId);if(!i||!$('#poster'))return;
 await Promise.all([posterImage.decode().catch(()=>{}),document.fonts.load('800 40px Jakarta'),document.fonts.load('600 40px Inter'),document.fonts.load('24px Devanagari')]);if(!$('#poster')||i.id!==A.posterId)return;
 Poster.draw($('#poster'),posterImage.naturalWidth?posterImage:null,i,location.origin);$('#caption').value=Poster.caption(i,location.origin);}
const posterBlob=()=>new Promise((ok,no)=>$('#poster').toBlob(blob=>blob?ok(blob):no(Error('Could not generate the poster.')),'image/jpeg',.94));
async function safePush(){const url=DB.settings().social.whatsapp;if(!url)throw Error('Save a WhatsApp channel link and enable manual sharing first.');
 const text=$('#caption').value,file=new File([await posterBlob()],'XYZ-notice.jpg',{type:'image/jpeg'});
 if(navigator.canShare?.({files:[file],text})){await navigator.share({files:[file],text});return;}
 const copied=await copyText(text);downloadFile(file,file.name);
 const opened=window.open(url,'_blank');if(opened)opened.opener=null;
 modal('Review your WhatsApp post',`<div class="stack">${formNote(copied?'Caption copied and poster downloaded. Attach the JPEG in your channel, paste the caption and review before sending.':'Poster downloaded. Copy the caption below and attach the JPEG in WhatsApp.')}${area('whats','Caption and public link',text,6,'readonly')}${outLink(url,'Open channel','brand-whatsapp','btn primary')}</div>`);}
async function saveSocial(f){
 const k=f.dataset.platform,v=formData(f),enabled=!!v.enabled,url=Core.socialUrl(k,clean(v.url));
 if((enabled||clean(v.url))&&!url)throw Error('Enter a valid HTTPS link for '+SOCIALS[k]+'.');
 const secrets={};for(const field of Object.keys(socialSpecs[k].fields))if(clean(v[field]))secrets[field]=clean(v[field]);
 const needsControl=k!=='whatsapp'&&(enabled||Object.keys(secrets).length||A.social?.accounts?.some(a=>a.platform===k));
 if(needsControl&&!A.social)throw Error('Private publishing is not configured. Clear credentials and turn OFF to save only a public link.');
 const settings=await Cloud.pullSettings();
 if(needsControl)await Cloud.control({action:'save',platform:k,enabled,cap:+v.cap,secrets});
 for(const node of $$('input[type=password]',f))node.value='';
 if(k==='whatsapp'&&!enabled)delete settings.social.whatsapp;else if(url)settings.social[k]=url;else delete settings.social[k];
 await Cloud.saveSettings(settings);A.socialDirty=false;showMsg(f,'Saved. The public site refreshes links on sync.','good');await loadSocial();toast('Saved '+SOCIALS[k]);
}
function csvExport(){const cell=value=>'"'+String(value??'').replace(/^([\s]*[=+\-@])/g,"'$1").replaceAll('"','""')+'"';
 const rows=[['Name','Email','State','Qualification','Interests','Created'],...A.subs.map(s=>[s.name,s.email,s.state,s.qual,list(s.interests).join('; '),s.created_at])];downloadFile('\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n'),'XYZ-subscribers-'+today()+'.csv','text/csv;charset=utf-8');}
function exportBackup(){downloadFile(JSON.stringify({exportedAt:new Date().toISOString(),app:BRAND,items:DB.items(),settings:DB.settings(),subs:A.subs,msgs:A.messages},null,2),'XYZ-backup-'+today()+'.json','application/json');}
async function importBackup(file){if(!file||file.size>30*1024*1024)throw Error('Choose a JSON backup of at most 30 MB.');const d=JSON.parse(await file.text());const items=Array.isArray(d)?d:d.items,ids=new Set();
 if(!Array.isArray(items)||!items.length)throw Error('The backup has no listings.');
 for(const it of items){if(!it||!Object.hasOwn(FORM_REGISTRY,it.type)||!clean(it.title)||!it.id||typeof it.id!=='string'||ids.has(it.id)||!(/^[a-zA-Z0-9_.-]{1,200}$/.test(it.id)))throw Error('Invalid listing type, title or duplicate ID.');
  if(it.links&&Object.values(it.links).some(u=>u&&!Core.url(u)))throw Error('Unsafe URL in backup. Review before importing.');
  if(it.type==='job'&&it.lastDate&&!valid(it.lastDate))throw Error('Invalid last date.');ids.add(it.id);}
 const existing=DB.items().filter(i=>ids.has(i.id)).length;
 if(confirm(`Merge ${items.length} listings into production? ${existing} existing IDs will be replaced. No other listings will be deleted.`)){await Cloud.publish(items);await refreshAdmin('Import complete.');}}
async function refreshAdmin(s='Synced'){await syncAdmin();drawAdmin();toast(s);}
async function submitAdmin(f){const k=f.dataset.admin,v=formData(f),btn=$('[type=submit]',f);
 if(v.fax_code)return;if(k!=='login'&&(!A.ready||!Cloud.auth()))throw Error('Sign in first.');
 await busy(btn,async()=>{try{
  if(k==='login'){
   if(!DB.allow('login',2500))throw Error('Wait a few seconds before trying again.');
   await Cloud.login(clean(v.email),v.password);f.elements.password.value='';await startAdmin();
  }else if(k==='listing'){
   const it=FORM_REGISTRY[editingListing.type].collect(f,editingListing);
   if(!editingListing.id&&DB.items().some(x=>x.type===it.type&&(Core.title(x.title).toLowerCase()===it.title.toLowerCase()||it.notifNo&&x.notifNo===it.notifNo&&x.org===it.org)))throw Error('An existing notice has this title or advertisement number. Edit that listing instead.');
   if(Core.closed(it)&&!confirm('This job already expired. Save it as a closed notice?'))return;
   await Cloud.publish([it]);if(v.rememberLogo&&it.org&&it.logo)DB.rememberOrgLogo(it.org,it.logo);
   closeModal();await refreshAdmin('Listing saved.');
  }else if(k==='settings'){
   const current=await Cloud.pullSettings();await Cloud.saveSettings({...current,tagline:clean(v.tagline),contactEmail:clean(v.contactEmail)});showMsg(f,'Saved settings.','good');
  }else if(k==='social')await saveSocial(f);
 }catch(err){if(f.isConnected)showMsg(f,err.message);else toast(err.message,'bad');}});
}
async function adminClick(b){const {do:k,v}=b.dataset;const it=()=>findItem(v);
 switch(k){
 case 'close':return closeModal();case 'theme':return toggleTheme();case 'logout':await Cloud.logout();return adminLogin();case 'sync':return busy(b,()=>refreshAdmin());
 case 'new-item':return openEditor(v);case 'edit':return openEditor(it().type,it());case 'admin-page':A.page=+v;listingResults();return window.scrollTo(0,0);
 case 'add-date':$('#datesRep').insertAdjacentHTML('beforeend',dateRow());return;case 'add-post':$('#postsRep').insertAdjacentHTML('beforeend',postRow());return;case 'remove-row':b.closest('.rep-row').remove();return;
 case 'parse-paste':return pasteLocal();case 'clear-logo':{const f=$('#editor');f.elements.logo.value='';f.elements.logoFile.value='';return refreshLogo(f);}
 case 'logo-del':DB.forgetOrgLogo(v);return settingsTab();case 'csv':return csvExport();case 'export':return exportBackup();
 case 'test':return busy(b,async()=>{await Cloud.test();await Cloud.verify();toast('Connected and authorised.');});
 case 'publish-all':if(!Cloud.state.online)throw Error('Sync first.');if(confirm(`Re-publish all ${DB.items().length} loaded records to the current project by ID?`))return busy(b,async()=>{await Cloud.publish(DB.items());await refreshAdmin('All records published.');});return;
 case 'delete':if(confirm('Permanently delete “'+it().title+'”?'))return busy(b,async()=>{await Cloud.remove('listings','id',v);await refreshAdmin('Listing deleted.');});return;
 case 'sub-delete':if(confirm('Remove this subscription?'))return busy(b,async()=>{await Cloud.remove('subscribers','email',v);await refreshAdmin('Subscriber removed.');});return;
 case 'msg-delete':if(confirm('Delete this message permanently?'))return busy(b,async()=>{await Cloud.remove('messages','id',v);await refreshAdmin('Message removed.');});return;
 case 'read':return busy(b,async()=>{const msg=A.messages.find(m=>String(m.id)===v);await Cloud.write('messages?id=eq.'+enc(v),'PATCH',{read:!msg.read});await refreshAdmin('Message updated.');});
 case 'source':return busy(b,async()=>{const enabled=b.getAttribute('aria-checked')!=='true';await Cloud.write('xyz_bot_sources?id=eq.'+enc(v),'PATCH',{enabled});await syncPrivate();botTab();toast('Source '+(enabled?'enabled':'disabled'));});
 case 'cleanup':{const count=DB.items().filter(i=>Core.closed(i)).length;if(!count)return toast('No expired jobs found.');if(!confirm(`Permanently delete expired jobs from Supabase? ${count} in the current view. Server time in India is authoritative. Non-jobs and undated notices will remain. Export a backup first.`))return;
  return busy(b,async()=>{try{const removed=await Cloud.cleanup();await refreshAdmin('Removed '+removed+' expired jobs.');}catch(err){if(err.status===404)throw Error('Install supabase-auto-cleanup.sql first.');throw err;}});}
 case 'purge':{const count=DB.items().length;if(!count)return toast('No listings.');const phrase='DELETE ALL '+count;if(prompt('Permanent production reset. This removes every loaded listing type. A backup will download. To continue, type '+phrase)!==phrase||!confirm('Final confirmation: permanently remove all '+count+' loaded listings?'))return;
  exportBackup();return busy(b,async()=>{const ids=DB.items().map(i=>i.id);if(ids.some(id=>!/^[\w.-]+$/.test(id)))throw Error('One or more IDs need manual review.');for(let j=0;j<ids.length;j+=30)await Cloud.write('listings?id=in.('+ids.slice(j,j+30).map(enc).join(',')+')','DELETE');await refreshAdmin('Loaded listings removed.');});}
 case 'guide':return modal(SOCIALS[v]+' setup',`<ol class="guide">${socialSpecs[v].guide.map(t=>`<li>${e(t)}</li>`).join('')}</ol>${formNote('Store private credentials here only on your trusted HTTPS deployment. Never paste access tokens into a public URL.')}`);
 case 'copy-caption':return toast(await copyText($('#caption').value)?'Caption copied.':'Select the caption and copy manually.');
 case 'poster-save':return downloadFile(await posterBlob(),'XYZ-poster.jpg');case 'whatsapp':return safePush();
 case 'forget-social':if(confirm('Remove stored credentials and disable '+SOCIALS[v]+' publishing?'))return busy(b,async()=>{await Cloud.control({action:'disconnect',platform:v});A.socialDirty=false;await loadSocial();toast('Account disconnected.');});return;
 case 'blast':if(!A.social)throw Error('Set up cloud publishing first.');if(!confirm('Queue this poster now for every enabled network? WhatsApp stays manual.'))return;
  return busy(b,async()=>{const r=await Cloud.control({action:'blast',id:A.posterId});await loadSocial();toast(r.message,'info');});
 }
}
const reportError=err=>{if(err.name!=='AbortError')toast(err.message,'bad');};
document.addEventListener('submit',ev=>{ev.preventDefault();if(ev.target.dataset.admin)submitAdmin(ev.target).catch(reportError);});
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-do]');if(b)adminClick(b).catch(reportError);});
document.addEventListener('input',ev=>{const el=ev.target;if(el.id==='adminSearch'){A.term=el.value;A.page=1;listingResults();}if(el.name==='logo')refreshLogo(el.form);if(el.closest('.social-card'))A.socialDirty=true;});
document.addEventListener('change',ev=>{const el=ev.target;if(el.name==='org')refreshLogo(el.form,true);if(el.name==='logoFile')uploadLogo(el.form).catch(reportError);if(el.name==='poster'){A.posterId=el.value;drawPoster().catch(reportError);}if(el.id==='importJSON')importBackup(el.files[0]).catch(reportError);});
window.addEventListener('hashchange',()=>{closeModal();A.socialDirty=false;drawAdmin();window.scrollTo(0,0);});
setInterval(()=>{const t=$('[data-clock]');if(t)t.textContent=istClock();},1000);
setInterval(()=>{if(!A.ready||document.hidden||$('#modal[open]')||$('input:focus,textarea:focus')||['social','settings'].includes(A.tab))return;syncAdmin().then(drawAdmin).catch(reportError);},300000);
(async()=>{if(!Cloud.auth())return adminLogin();try{await Cloud.verify();await startAdmin();}catch(err){await Cloud.logout();adminLogin(err.message);}})();
