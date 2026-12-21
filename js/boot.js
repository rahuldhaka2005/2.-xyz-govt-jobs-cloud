'use strict';
let tickerIndex=0,lastDay=today(),lastRefresh=0;
function tickNews(){const a=$('#ticker');if(!a)return;const items=activeItems().sort(newest).slice(0,10);if(!items.length)return;const i=items[++tickerIndex%items.length];a.textContent=i.title;a.href=detailUrl(i);}
function tick(){
 const t=today();if(t!==lastDay){lastDay=t;const {path}=currentRoute();if(!/^\/(tools|contact|subscribe)/.test(path))renderPage(false);}
 $$('[data-clock]').forEach(x=>x.textContent=istClock());$$('[data-countdown]').forEach(x=>x.textContent=countText(x.dataset.countdown));
}
function routeSafeToRefresh(){return !$('#modal[open]')&&!$('input:focus,textarea:focus,select:focus')&&!$('[data-dirty], [data-form="contact"], [data-form="subscribe"], [data-form="calc"], [data-form="photo"]');}
async function sync(force=false){
 const ok=await Cloud.syncAll();lastRefresh=Date.now();
 if((ok||force)&&routeSafeToRefresh())renderPage(false);else{connection();$('#footer').innerHTML=footerHTML();if($('.join-panel'))$('.join-panel').outerHTML=joinPanel();}
 if(force)toast(ok?'Listings refreshed':'Live data unavailable. Showing last saved data.',ok?'':'info');
}
function rail(el,dir,step){if(!el)return;if(dir===1&&el.scrollLeft+el.clientWidth>=el.scrollWidth-2)el.scrollTo({left:0,behavior:'smooth'});else if(dir===-1&&el.scrollLeft<=1)el.scrollTo({left:el.scrollWidth,behavior:'smooth'});else el.scrollBy({left:dir*step,behavior:'smooth'});}
async function doAction(b){
 const {do:k,v}=b.dataset;const {path,id}=currentRoute();
 switch(k){
 case 'close':return closeModal();case 'command':return commandOpen();case 'theme':return toggleTheme();case 'menu':return mobileMenu();case 'top':return window.scrollTo({top:0,behavior:'smooth'});
 case 'profile':return profileOpen();case 'eligible-profile':return DB.profile()?go('/jobs?eligible=1'):profileOpen('jobs');
 case 'eligible':return onlyEligible(b.getAttribute('aria-checked')!=='true');
 case 'clear-profile':if(confirm('Remove your local eligibility profile?')){DB.set(DB.KEYS.profile,null);closeModal();if(currentRoute().q.eligible)onlyEligible(false);else renderPage(false);}return;
 case 'compare':case 'compare-remove':return compareToggle(v);case 'compare-open':return compareOpen();case 'clear-compare':DB.set(DB.KEYS.compare,[]);updateActions();return;
 case 'bookmark':{const saved=DB.toggleBookmark(v);if(['/bookmarks','/saved'].includes(path))renderPage(false);else updateActions();return toast(saved?'Added to saved applications':'Removed from saved applications');}
 case 'alert-tab':alertTab=v;$('#alerts').innerHTML=alertsHTML();return;
 case 'rail-prev':case 'rail-next':return rail($('#alertsList'),k==='rail-next'?1:-1,($('.alert-tile')?.offsetWidth||250)+16);
 case 'states-prev':case 'states-next':return rail($('#state-rail'),k==='states-next'?1:-1,$('#state-rail').clientWidth*.78);
 case 'tick-news':return tickNews();case 'print':return window.print();case 'event-ics':return calendar(findItem(id),v,b.dataset.label);
 case 'copy-link':return toast(await copyText(sharing(findItem(v)).url)?'Link copied':'Copy the URL from the address bar.');
 case 'native-share':{const {url,text}=sharing(findItem(v));return navigator.share({url,text});}
 case 'sync':return busy(b,()=>sync(true));
 case 'get-photo':{const f=b.closest('form');if(f.output)downloadFile(f.output,`XYZ-${f.elements.preset.value}-${f.elements.w.value}x${f.elements.h.value}.jpg`);return;}
 }
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('a,[data-do]');if(!ev.target.closest('.qual-dropdown'))$('.qual-dropdown')?.removeAttribute('open');
 if(!ev.target.closest('.search-main')&&$('#suggestions'))$('#suggestions').hidden=true;
 if(!el||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||ev.button!==0)return;
 if(el.dataset.do){ev.preventDefault();doAction(el).catch(err=>{if(err.name!=='AbortError')toast(err.message,'bad');});return;}
 if(el.tagName==='A'&&!el.target&&el.origin===location.origin&&el.getAttribute('href').startsWith('/')){ev.preventDefault();go(el.getAttribute('href'));}
});
document.addEventListener('submit',ev=>{
 const f=ev.target;if(!f.dataset.form)return;ev.preventDefault();const {q}=currentRoute();
 switch(f.dataset.form){
 case 'search':return go('/search'+urlArgs({q:f.elements.q.value.trim()}));
 case 'filters':return go(f.dataset.path+urlArgs({...formData(f),q:q.q,eligible:q.eligible}));
 case 'profile':return saveProfile(f);case 'photo':return resizePhoto(f);case 'calc':return calculate(f);
 case 'subscribe':case 'contact':return visitorSubmit(f,f.dataset.form==='subscribe');
 }
});
document.addEventListener('reset',ev=>{const msg=$('[data-response]',ev.target);if(msg)msg.replaceChildren();});
document.addEventListener('input',ev=>{const el=ev.target;if(el.form&&['profile','filters','search'].includes(el.form.dataset.form))el.form.dataset.dirty='1';if(el.name==='q')suggest(el,!!el.closest('.commands'));if(el.closest('.photo-form')){const f=el.form;f.runId=(f.runId||0)+1;f.output=null;$('[data-do="get-photo"]',f).hidden=true;}});
document.addEventListener('change',ev=>{const el=ev.target;if(el.matches('[data-stage]')){DB.setStage(el.dataset.stage,el.value);renderPage(false);toast('Application stage updated');}if(el.closest('.photo-form'))photoChange(el.form,el.name);});
document.addEventListener('keydown',ev=>{
 if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'){ev.preventDefault();commandOpen();}
 if(ev.key==='Escape'){$('.qual-dropdown')?.removeAttribute('open');if($('#suggestions'))$('#suggestions').hidden=true;}
 if(['ArrowDown','ArrowUp'].includes(ev.key)){
   const container=ev.target.closest('.commands,.search-main');if(!container)return;
   const els=$$('input,.suggestion',container).filter(el=>el.offsetWidth);const at=els.indexOf(ev.target);if(at===-1)return;
   ev.preventDefault();els[(at+(ev.key==='ArrowDown'?1:-1)+els.length)%els.length].focus();
 }
});
window.addEventListener('popstate',()=>{closeModal();renderPage(true);});
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#/'))go(location.hash.slice(1),true);});
window.addEventListener('online',()=>sync());
window.addEventListener('storage',ev=>{if(ev.key===DB.KEYS.settings){$('#footer').innerHTML=footerHTML();if($('.join-panel'))$('.join-panel').outerHTML=joinPanel();}else if(ev.key==='rs_theme')setTheme(ev.newValue);else if([DB.KEYS.bookmarks,DB.KEYS.compare,DB.KEYS.profile].includes(ev.key)&&routeSafeToRefresh())renderPage(false);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();if(Date.now()-lastRefresh>120000)sync();}});
(async()=>{
 if(location.hash.startsWith('#/')){const u=new URL(location.origin+location.hash.slice(1));history.replaceState(null,'',u.pathname+u.search);}
 const pending=Cloud.syncAll();await Cloud.preview();renderPage(false);const live=await pending;lastRefresh=Date.now();
 if(live&&routeSafeToRefresh())renderPage(false);else{connection();$('#footer').innerHTML=footerHTML();if($('.join-panel'))$('.join-panel').outerHTML=joinPanel();}
})();

setInterval(tick,1000);setInterval(()=>{if(!document.hidden&&!$('#ticker:hover')&&!$('#ticker:focus'))tickNews();},8500);
setInterval(()=>{if(!document.hidden&&routeSafeToRefresh())sync();},180000);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
