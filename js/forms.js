'use strict';
/* A single registry for every editor. Keep non-form JSON on edits, including nested extensions. */
const formDefaults={job:{cat:'central'},result:{kind:'result'},admit:{exam:'pre'},answer:{status:'provisional'},syllabus:{cat:'central'},admission:{stream:'ug'},news:{newsCat:'Exam Updates'}};
const FORM_REGISTRY=Object.fromEntries(Object.keys(TYPE_LABELS).map(type=>[type,{
 label:TYPE_LABELS[type],icon:SECTIONS[type][2],def:{type,...formDefaults[type]},form:it=>listingFields({...it,type}),collect:(f,old)=>collectListing(f,{...old,type})
}]));
const extraDate=(name,label,val)=>input(name,label,val,valid(val)||!val?'date':'text','maxlength="90"');
function postRow(p={}){return `<div class="rep-row post-row"><div class="form-grid">${input('p_name','Post',p.name,'text','maxlength="200" required')}${input('p_vac','Vacancies',p.vac,'number','min="0" max="10000000"')}${input('p_quals','Qualifications',p.quals,'text','maxlength="1000"','wide')}${input('p_age','Age',p.age,'text','maxlength="250"')}${input('p_pay','Pay',p.pay,'text','maxlength="280"')}</div>${ib('remove-row','Remove post','trash-2','ib danger')}</div>`;}
function dateRow(d={}){return `<div class="rep-row date-row">${input('d_label','Event',d.label,'text','maxlength="200" required placeholder="Application opens"')}${input('d_date','Date or schedule',d.date,'text','maxlength="200" required placeholder="12 Jan 2027"')}${ib('remove-row','Remove date','trash-2','ib danger')}</div>`;}
function datesRepeater(dates){return `<fieldset><legend>Important dates</legend><div id="datesRep" class="stack">${list(dates).map(d=>dateRow(d||{})).join('')}</div>${button('add-date','Add date','plus','btn small-btn')}</fieldset>`;}
function postsRepeater(posts){return `<fieldset><legend>Post-wise vacancies</legend><div id="postsRep" class="stack">${list(posts).map(p=>postRow(p||{})).join('')}</div>${button('add-post','Add post','plus','btn small-btn')}</fieldset>`;}
function logoPicker(it){return `<div class="logo-picker wide"><div id="logoView">${dept(it,28)}</div><div class="stack">${input('logo','Department logo URL or uploaded image',it.logo,'text','placeholder="https://…" maxlength="450000"')}<input type="file" name="logoFile" accept="image/png,image/jpeg,image/webp"><label class="check"><input type="checkbox" name="rememberLogo" checked> Remember for this organisation</label></div>${ib('clear-logo','Remove logo','x')}</div>`;}
function listingFields(it){
 const t=it.type,job=t==='job',news=t==='news',admission=t==='admission',kind=KINDS[t];
 return `<fieldset class="form-grid"><legend>Notification</legend>${input('title',news?'News headline':'Notification title',it.title,'text','maxlength="500" required','wide')}
  ${news?selectField('newsCat','Section',asOptions(NEWS_CATS),it.newsCat)+input('author','Author',it.author)+input('image','Image URL',it.image,'url','maxlength="2000"','wide'):
    input('org',admission?'University / Institution':'Organisation / Board',it.org,'text','required maxlength="340"','wide')+logoPicker(it)+selectField('cat','Category',CATS,it.cat,'Not specified')+selectField('state','State or UT',{'All India':'All India',...stateOptions()},it.state||'All India')}
  ${kind?selectField(kind[0],TYPE_LABELS[t]+' type',kind[1],it[kind[0]]):''}
  ${input('updated',news?'Publish date':'Updated date',it.updated||today(),'date','required')}
  ${!news?extraDate('lastDate',job?'Last date to apply':t==='answer'?'Objection deadline':'Last date (optional)',it.lastDate):''}
  ${job||t==='admit'?extraDate('examDate','Exam date',it.examDate):''}
  ${job||admission?input('vacancies',job?'Total vacancies':'Total seats',it.vacancies,'number','min="0" max="10000000"'):''}
  ${job||admission||t==='admit'?input('pay',job?'Pay scale':admission?'Application fee':'Exam date note',it.pay,'text','maxlength="500"'):''}
  ${job?input('notifNo','Notification / advertisement no.',it.notifNo)+input('applyStart','Application start (date or text)',it.applyStart)+input('mode','Application mode',it.mode||'Online')+input('location','Location',it.location)+input('official','Official exam name',it.official,'text','','wide'):''}</fieldset>
  ${!news?`<fieldset><legend>Qualifications</legend><div class="check-grid">${QUALS.map(q=>`<label><input type="checkbox" name="quals" value="${q.k}" ${list(it.quals).includes(q.k)?'checked':''}>${e(q.n)}</label>`).join('')}</div></fieldset>`:''}
  ${job?`<fieldset class="form-grid"><legend>Eligibility</legend>${input('min','Minimum age',it.age?.min,'number','min="0" max="110"')}${input('max','Maximum age',it.age?.max,'number','min="0" max="110"')}${extraDate('ageCutoff','Age cut-off date',it.ageCutoff)}${selectField('gender','Gender criteria',asOptions(['Any','Female','Male','Other']),it.gender||'Any')}${area('ageRelaxation','Age relaxation',it.ageRelaxation,3,'maxlength="2500"','wide')}</fieldset>
  <fieldset class="form-grid"><legend>Fees in INR · leave unpublished amounts blank</legend>${Object.entries({gen:'General',obc:'OBC',sc:'SC / ST',female:'Female'}).map(([k,v])=>input(k,v,it.fee?.[k],'number','min="0" max="1000000" step="0.01"')).join('')}</fieldset>
  ${postsRepeater(it.posts)}${area('selection','Selection process · one step per line',list(it.selection).join('\n'),4,'maxlength="6000"')}`:''}
  ${news?area('excerpt','Short summary',it.excerpt,3,'maxlength="1500"')+area('body','Full news story',it.body,8,'maxlength="40000" required'):datesRepeater(it.dates)+area('summary','Summary / overview',it.summary,5,'maxlength="18000"')}
  ${area('notes','Important notes',it.notes,3,'maxlength="6000"')}
  <fieldset class="form-grid"><legend>Links</legend>${Object.entries(LINK_LABELS).map(([key,label])=>input('url_'+key,label,it.links?.[key],'url','placeholder="https://…" maxlength="2000"')).join('')}${input('sourceUrl','Source reference',it.sourceUrl,'url','maxlength="2000"')}</fieldset>`;
}
function collectListing(f,old){
 const fd=new FormData(f),it={...old};const text=k=>clean(fd.get(k)),number=k=>text(k)===''?null:Number(text(k));
 for(const k of ['title','org','cat','state','pay','updated','lastDate','examDate','ageCutoff','notifNo','applyStart','mode','location','official','gender','ageRelaxation','summary','notes','kind','exam','status','stream','newsCat','author','image','body','excerpt','sourceUrl','logo'])if(fd.has(k))it[k]=text(k);
 it.title=Core.title(it.title);if(!it.title||it.type!=='news'&&!it.org)throw Error('A title and organisation are required.');
 if(fd.has('vacancies'))it.vacancies=number('vacancies')||0;
 if(fd.has('min')){
  it.age={...old.age,min:number('min'),max:number('max')};if(it.age.max&&it.age.min>it.age.max)throw Error('Minimum age exceeds maximum age.');
  it.fee={...old.fee};for(const k of ['gen','obc','sc','female'])it.fee[k]=number(k);
  it.selection=text('selection').split('\n').map(clean).filter(Boolean);
  it.posts=$$('.post-row',f).map(r=>({name:clean($('.field [name=p_name]',r).value),vac:+$('[name=p_vac]',r).value||0,quals:clean($('[name=p_quals]',r).value),age:clean($('[name=p_age]',r).value),pay:clean($('[name=p_pay]',r).value)}));
 }
 if(it.type!=='news'){
  it.quals=[...new Set([...fd.getAll('quals'),...list(old.quals).filter(k=>!Object.hasOwn(qualOptions(),k))])];
  it.dates=$$('.date-row',f).map(r=>({label:clean($('[name=d_label]',r).value),date:clean($('[name=d_date]',r).value)}));
 }
 if(it.lastDate&&it.type==='job'&&!valid(it.lastDate))throw Error('The last date must be a valid ISO date.');
 if(it.logo&&!Core.image(it.logo))throw Error('Choose an uploaded JPEG/PNG/WebP or an HTTPS logo.');
 if(it.image&&!Core.url(it.image,true))throw Error('Use a full HTTPS image URL.');
 if(it.sourceUrl&&!Core.url(it.sourceUrl))throw Error('Invalid source URL.');
 it.links={...old.links};for(const k of Object.keys(LINK_LABELS)){const url=text('url_'+k);if(url){if(!Core.url(url))throw Error('Each link must use HTTP or HTTPS.');it.links[k]=url;}else delete it.links[k];}
 if(!it.id){const slug=it.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,65).replace(/-+$/,'');it.id=(slug||it.type)+'-'+crypto.randomUUID().slice(0,10);}
 return it;
}
function refreshLogo(f,byOrg=false){if(!f.elements.logo)return;const m=DB.orgLogos(),name=f.elements.org.value.trim();if(byOrg&&Object.hasOwn(m,name)&&!f.elements.logo.value)f.elements.logo.value=m[name];$('#logoView',f).innerHTML=dept({type:'job',cat:f.elements.cat.value,logo:f.elements.logo.value.trim(),title:f.elements.title.value},28);}
async function uploadLogo(f){const file=f.elements.logoFile.files[0];if(!file)return;
 if(file.size>5000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Use a JPEG, PNG or WebP of up to 5 MB.');
 const bm=await createImageBitmap(file);const canvas=document.createElement('canvas');const r=Math.min(1,200/Math.max(bm.width,bm.height));canvas.width=Math.max(1,bm.width*r);canvas.height=Math.max(1,bm.height*r);canvas.getContext('2d').drawImage(bm,0,0,canvas.width,canvas.height);bm.close();f.elements.logo.value=canvas.toDataURL('image/webp',.88);refreshLogo(f);
}
let editingListing=null;
function openEditor(type,existing){
 const def=FORM_REGISTRY[type];editingListing=existing||{...def.def};
 modal((existing?.id?'Edit ':'Add ')+def.label,`<form id="editor" data-admin="listing" class="editor stack">${!existing?.id?`<details class="local-extract"><summary>${icon('scan-text')} Fill from notice text</summary>${area('paste','Paste public notification text here','',5,'maxlength="50000"')}${button('parse-paste','Extract locally','file-text','btn small-btn')}<p class="small dim">No external AI. Check every extracted field before publishing.</p></details>`:''}<div class="fields stack">${def.form(editingListing)}</div><div data-response></div><div class="editor-bar actions">${submit('Save to cloud','cloud-upload')}${button('close','Cancel','','btn')}</div></form>`,'editor-modal');
}
function pasteLocal(){const f=$('#editor');const text=clean(f.elements.paste.value);if(!text)return toast('Paste the notice text first.','info');
 const it=Extract.parse(text,{type:editingListing.type});const current=$('.fields',f);editingListing={...editingListing,...it};current.innerHTML=FORM_REGISTRY[it.type].form(editingListing);$('.local-extract',f).open=false;toast('Draft extracted. Review before publishing.','info');}
