'use strict';
function profileFields(p=DB.profile()||{}){
  return `<div class="form-grid profile-fields">${input('dob','Date of birth',p.dob,'date',`min="1900-01-01" max="${today()}" required`)}${selectField('qual','Highest qualification',qualOptions(),p.qual,'Select qualification','required')}
  ${selectField('category','Category',{Gen:'General',OBC:'OBC',SC:'SC',ST:'ST',EWS:'EWS'},p.category||'Gen',undefined,'required')}
  ${selectField('gender','Gender',asOptions(['Female','Male','Other']),p.gender,'Select gender','required')}
  ${selectField('state','Home state or UT',stateOptions(),p.state,'Select your state','required','wide')}</div>`;
}
const eligFoot='Based on listed age, education, state and gender criteria only. We use the stated age cut-off, else the last date or today. Check the official notice for domicile, category validity, specific degrees and other conditions.';
function profileForm(mode='edit'){
  const p=DB.profile();return `<form data-form="profile" data-mode="${mode}" class="stack">${mode==='inline'?'':`<div class="note-line">${icon('shield-check',20)}Your details stay on this device. They aren’t sent to employers.</div>`}
  ${profileFields()}<p class="small dim">Default upper-age allowance: OBC +3 years, SC/ST +5 years, unless the listing specifies otherwise.</p>
  <div class="actions">${submit(mode==='inline'?'Save & check eligibility':mode==='edit'?'Save profile':'Show eligible jobs','user-round-check')}${p?button('clear-profile','Clear profile','trash-2','btn ghost'):''}</div><div data-response></div></form>`;
}
function profileOpen(mode='edit'){modal(DB.profile()?'Your eligibility profile':'Check your eligibility',profileForm(mode));}
function saveProfile(form){
  const v=formData(form);if(!Core.ageAt(v.dob)||!Object.hasOwn(stateOptions(),v.state)||!Object.hasOwn(qualOptions(),v.qual))return showMsg(form,'Enter a valid date, qualification and state.');
  DB.set(DB.KEYS.profile,v);const mode=form.dataset.mode;closeModal();
  if(mode==='filter')onlyEligible(true);else if(mode==='jobs')go('/jobs?eligible=1');else renderPage(false);toast('Profile saved on this device');
}
function onlyEligible(on){
  if(on&&!DB.profile())return profileOpen('filter');
  const route=currentRoute();const useHere=['/jobs','/search','/closing-soon','/employment-news'].includes(route.path)||/^\/(qualification|state)\//.test(route.path);
  const f=useHere?{...route.q}:{};if(on)f.eligible='1';else delete f.eligible;delete f.page;go((useHere?route.path:'/jobs')+urlArgs(f));
}
function eligibilitySwitch(on=false){return `<button type="button" role="switch" aria-label="Show only my eligible jobs" aria-checked="${!!on}" class="switchline" data-do="eligible"><span class="switch"></span>Only eligible jobs</button>`;}
function eligibilityCard(it){
  const p=DB.profile(),s=Core.eligibility(it,p);
  const body=!s?`<p class="dim">Check your age and qualifications without creating an account.</p>${profileForm('inline')}`:
   `<div class="elig-state ${s.ok?'green':s.unknown?'amber':'red'}">${icon(s.ok?'badge-check':'circle-alert',26)}<div><strong>${s.ok?'100% Eligible':s.unknown?'Review required':'Not a profile match'}</strong><small>${s.ok?'For the listed screening criteria':s.unknown?'Some criteria are not published':'Check the criteria below'}</small></div></div>
    <div class="metric-list"><div><span>Age on ${e(dateFmt(s.cutoff))}</span><b>${s.age?`${s.age.y}y ${s.age.m}m ${s.age.d}d`:'Not born yet'}</b></div>
    <div><span>${e(p.category)} allowance</span><b>+${s.extra} years</b></div>
    ${s.max?`<div><span>Adjusted age band</span><b>${s.min||'Up to'}${s.min?'–':' '}${s.max+s.extra} years</b></div>`:''}
    ${Object.entries(s.criteria).map(([k,v])=>`<div><span>${e(k)}</span>${chip(v===null?'Check notice':v?'Match':'No match',v===null?'amber':v?'green':'red')}</div>`).join('')}</div>`;
  return `<section class="panel eligibility">${cardTitle('user-round-check','Am I eligible?','green',p?button('profile','Edit','square-pen','text-link'):'')}<div class="pad stack">${body}${subText(eligFoot)}</div></section>`;
}
function comparison(){return DB.compare().map(findItem).filter(x=>x?.type==='job'&&!Core.closed(x));}
function compareToggle(id){
  const x=findItem(id);if(!x||Core.closed(x)||x.type!=='job')return;
  const current=comparison().map(x=>x.id),remove=current.includes(id);
  if(!remove&&current.length>=3)return toast('You can compare up to 3 jobs. Remove one first.','info');
  DB.set(DB.KEYS.compare,remove?current.filter(k=>k!==id):[...current,id]);
  updateActions();if($('#modal.compare-drawer[open]')){if(comparison().length)compareOpen();else closeModal();}
}
function updateActions(){
  const list=comparison();
  for(const b of $$('[data-do="compare"]')){const it=findItem(b.dataset.v);if(it)b.outerHTML=compareBtn(it,!b.classList.contains('ib'));}
  for(const b of $$('[data-do="bookmark"]')){const it=findItem(b.dataset.v);if(it)b.outerHTML=bookmark(it);}
  for(const b of $$('.saved-num'))b.textContent=DB.bookmarks().length;
  $('#utility').innerHTML=list.length?`<div class="compare-tray">${button('compare-open',`Compare ${list.length}/3`,'git-compare-arrows','btn primary')}${ib('clear-compare','Clear comparison','x')}</div>`:'';
  document.body.classList.toggle('comparing',!!list.length);
}
function compareOpen(){
  const jobs=comparison();if(!jobs.length)return;
  const rows={Vacancies:i=>+i.vacancies>0?num(i.vacancies):'',Salary:i=>cleanText(i.pay),Age:i=>+i.age?.max>0?`${+i.age?.min||0}–${i.age.max} years`:'',
    'Relaxation':i=>i.ageRelaxation,'Fee':i=>feeRows(i).map(([x,y])=>x+': '+y).join(' · '),Qualification:i=>list(i.quals).map(qualName).join(', '),
    'Selection stages':i=>list(i.selection).join(' → '),'Last date':i=>dateFmt(i.lastDate)};
  modal('Compare jobs',`<div class="between"><p class="dim">${jobs.length} of 3 selected</p>${link('/jobs','Find another job','plus','btn small-btn')}</div>
    <div class="scroll-table comparison"><table><thead><tr><th scope="col">Criteria</th>${jobs.map(i=>`<th scope="col">${ib('compare-remove','Remove job','x','ib',i.id)}${link(detailUrl(i),Core.short(i.title),'','text-link')}</th>`).join('')}</tr></thead><tbody>
    ${Object.entries(rows).map(([label,fn])=>`<tr><th scope="row">${label}</th>${jobs.map(j=>`<td>${e(fn(j)||'Check notice')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    ${subText('Compare listed criteria only. Verify all amounts and dates in the official notification.')}`,'compare-drawer');
}
function savedPage(q){
  const ids=DB.bookmarks(),all=ids.map(findItem).filter(Boolean),missing=ids.filter(id=>!findItem(id));
  const items=all.filter(i=>!q.stage||DB.stage(i.id)===q.stage);
  return pageHead('Saved applications','Your bookmarks and application progress stay on this device.',link('/jobs','Browse jobs','briefcase-business','btn primary'))+
   `<div class="stages">${['All saved',...STAGES].map((s,n)=>`<a class="stage ${!n&&!q.stage||s===q.stage?'active':''}" href="/bookmarks${n?'?stage='+enc(s):''}">${icon(['bookmark','bookmark-check','clipboard-check','id-card','trophy'][n],19)}${s}<strong>${n?all.filter(i=>DB.stage(i.id)===s).length:ids.length}</strong></a>`).join('')}</div>
   <div class="feed">${items.map(i=>listingRow(i,true)).join('')}${!q.stage?missing.map(id=>`<div class="listing between"><span>Listing no longer available · ${e(id)}</span>${ib('bookmark','Remove saved item','trash-2','ib',id)}</div>`).join(''):''}
   ${!items.length&&(!missing.length||q.stage)?noData('No saved items here','Use the bookmark icon on a job to start tracking it.',link('/jobs','Explore jobs','arrow-right','btn',true),'bookmark'):''}</div>`;
}
