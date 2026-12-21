'use strict';
const TOOLS={
 'age-calculator':['Age Calculator','cake','indigo','Age on any cut-off date'],
 'percentage-calculator':['Percentage','percent','cyan','Convert marks into a percentage'],
 'mark-projector':['Mark Projector','chart-no-axes-combined','green','Project a score and rank'],
 'cgpa-calculator':['CGPA Calculator','graduation-cap','amber','Convert grades using your scale'],
 'photo-resizer':['Photo & Signature','crop','purple','Resize and compress form images']
};
function toolsHub(standalone=false){return `<section class="tools-hub">${standalone?'':`<div class="section-heading"><h2>${icon('wrench',22)} Student Tools Hub</h2>${link('/tools','All tools','arrow-right','text-link',true)}</div>`}<div class="tools-grid">${Object.entries(TOOLS).map(([key,[name,ic,tone,copy]])=>`<a href="/tools/${key}" class="panel tool-link">${boxIcon(ic,tone,23)}${icon('arrow-up-right',16)}<h3>${name}</h3><span>${copy}</span></a>`).join('')}</div></section>`;}
function toolPage(key){
  if(!Object.hasOwn(TOOLS,key))return notFound();
  const [name,ic,tone]=TOOLS[key];const number=(k,label,v='',attrs='')=>input(k,label,v,'number',`min="0" step="any" required ${attrs}`);
  const body={
    'age-calculator':input('dob','Date of birth',DB.profile()?.dob,'date',`required min="1900-01-01" max="${today()}"`)+input('cutoff','Cut-off date',today(),'date','required min="1900-01-01" max="2200-01-01"'),
    'percentage-calculator':number('score','Marks obtained','','placeholder="437"')+number('max','Maximum marks','','placeholder="500"'),
    'cgpa-calculator':number('cgpa','CGPA','','placeholder="8.2"')+number('scale','Maximum CGPA',10)+number('factor','Multiplier',9.5)+field('Formula','<select name="formula"><option value="factor">CGPA × multiplier</option><option value="ratio">CGPA ÷ scale × 100</option></select>')+'<p class="dim small wide">Use the conversion formula specified by your board or university.</p>',
    'mark-projector':area('marks','Test scores, separated by commas','',3,'placeholder="142, 155, 138" required maxlength="5000"','wide')+number('max','Maximum marks',200)+input('people','Total candidates (optional)','','number','min="1" step="1" max="100000000"')+input('percentile','Expected percentile (optional)','','number','min="0" max="100" step="any"')+'<p class="small dim wide">The projection uses 60% of the mean and 40% of the best score. Enter a percentile and candidate count for a rank estimate. This is not an official rank.</p>'
  };
  return `${pageHead(key==='mark-projector'?'Mark Projector & Rank Predictor':key==='photo-resizer'?'Photo & Signature Resizer':name,key==='photo-resizer'?'All processing stays in this browser. Your photos are not uploaded.':'',link('/tools','All tools','arrow-left','btn'),'<a href="/tools">Tools</a>'+icon('chevron-right',13))}
    <div class="detail-columns"><section class="panel tool-panel">${cardTitle(ic,name,tone)}${key==='photo-resizer'?photoFields():`<form class="pad stack" data-form="calc" data-key="${key}"><div class="form-grid">${body[key]}</div><div class="actions">${submit('Calculate','calculator')}<button type="reset" class="btn">Reset</button></div><div data-response aria-live="polite"></div></form>`}</section>
    <aside class="panel">${cardTitle('layout-grid','More tools','cyan')}<div class="side-links">${Object.entries(TOOLS).filter(([k])=>k!==key).map(([k,[n,i]])=>link('/tools/'+k,n,i,'side-link')).join('')}</div></aside></div>`;
}
function calculate(f){
  const v=formData(f),key=f.dataset.key,err=msg=>showMsg(f,msg);let total='',summary='';
  if(key==='age-calculator'){
    const a=Core.ageAt(v.dob,v.cutoff);if(!a)return err('The cut-off must be on or after your date of birth.');
    total=`${a.y} years, ${a.m} months, ${a.d} days`;summary=`${num(a.days)} days as of ${dateFmt(v.cutoff)}`;
  }else if(key==='percentage-calculator'){
    if(+v.max<=0||+v.score>+v.max)return err('Use a positive maximum at least as large as your score.');
    total=(v.score/v.max*100).toFixed(2)+'%';summary=`${num(v.score)} out of ${num(v.max)} marks`;
  }else if(key==='cgpa-calculator'){
    if(+v.scale<=0||+v.cgpa>+v.scale||v.formula==='factor'&&+v.factor<=0)return err('Check your scale and multiplier. CGPA cannot exceed the scale.');
    const pct=v.formula==='ratio'?v.cgpa/v.scale*100:v.cgpa*v.factor;
    if(pct>100)return err('This combination exceeds 100%. Check your board’s multiplier.');
    total=pct.toFixed(2)+'%';summary=`${num(v.cgpa)} of ${num(v.scale)} CGPA`;
  }else{
    const marks=v.marks.split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean).map(Number);
    if(+v.max<=0||!marks.length||marks.some(m=>!Number.isFinite(m)||m<0||m>v.max))return err('Check the maximum and each test score.');
    if(Boolean(v.people)!==Boolean(v.percentile))return err('For rank, enter both percentile and number of candidates.');
    const avg=marks.reduce((a,b)=>a+b,0)/marks.length,best=Math.max(...marks);
    total=(avg*.6+best*.4).toFixed(2)+' / '+v.max;summary=`Average: ${num(avg)}  ·  Best: ${num(best)}`+(v.people?'  ·  Estimated rank: '+num(Math.min(+v.people,1+Math.floor((100-v.percentile)*v.people/100))):'');
  }
  $('[data-response]',f).innerHTML=`<div class="calc-result"><b>${e(total)}</b><span>${e(summary)}</span></div>`;
}
function photoFields(){return `<form class="pad photo-form" data-form="photo"><div class="stack"><label class="file-zone">${icon('image-up',34)}Choose a photo or signature<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required><small>JPEG, PNG or WebP · up to 12 MB</small></label>
  <div class="form-grid">${selectField('preset','Form preset',{photo:'Photo · 200 × 230',sign:'Signature · 140 × 60',custom:'Custom dimensions'})}${selectField('fit','Fit',{cover:'Centre crop',contain:'Fit on white'})}
  ${input('w','Width (px)',200,'number','min="10" max="1600" required')}${input('h','Height (px)',230,'number','min="10" max="1600" required')}
  ${input('kb','Target size (KB)',30,'number','min="20" max="50" step="1" required')}${selectField('exact','Compression',{yes:'Exact size',no:'Maximum size'})}</div>
  <p class="small dim">Exact size uses JPEG comment padding if the image is smaller than the target. Use Maximum if the form only sets a file size limit. 1 KB = 1,024 bytes.</p>
  ${submit('Resize image','crop')}</div><div class="photo-output"><div class="photo-preview"><canvas width="200" height="230" hidden></canvas><span>${icon('scan-face',60)}Preview</span></div><div data-response aria-live="polite"></div><button type="button" class="btn primary" data-do="get-photo" hidden>${icon('download')} Download JPEG</button></div></form>`;}
async function jpegTarget(canvas,target,exact){
  const encode=q=>new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('Could not encode JPEG.')),'image/jpeg',q));
  let lo=0,hi=1,best=null;
  for(let i=0;i<11;i++){
    const q=i===0?1:(lo+hi)/2,b=await encode(q);if(b.size<=target&&(b.size===target||!exact||target-b.size>=4)){
      best=b;lo=q;if(q===1||b.size===target)break;
    }else hi=q;
  }
  if(!best)throw Error('These dimensions cannot fit. Reduce width or height, or raise the size limit.');
  if(!exact||best.size===target)return best;
  const n=target-best.size,bytes=new Uint8Array(await best.arrayBuffer()),comment=new Uint8Array(n).fill(32);
  comment.set([255,254,(n-2)>>8,(n-2)&255]);
  const afterJFIF=bytes[2]===255&&bytes[3]===224?4+bytes[4]*256+bytes[5]:2;
  return new Blob([bytes.slice(0,afterJFIF),comment,bytes.slice(afterJFIF)],{type:'image/jpeg'});
}
async function resizePhoto(f){
  const flds=f.elements,src=flds.image.files[0],stamp=f.runId=(f.runId||0)+1;
  const canvas=$('canvas',f),dl=$('[data-do="get-photo"]',f);dl.hidden=true;f.output=null;
  if(!src||!f.checkValidity())return;
  if(!/image\/(jpeg|png|webp)$/.test(src.type)||src.size>12*1024*1024)return showMsg(f,'Choose a JPEG, PNG or WebP smaller than 12 MB.');
  try{
    const bitmap=await createImageBitmap(src);if(stamp!==f.runId){bitmap.close();return;}
    const w=canvas.width=+flds.w.value,h=canvas.height=+flds.h.value,ctx=canvas.getContext('2d');
    const r=(flds.fit.value==='contain'?Math.min:Math.max)(w/bitmap.width,h/bitmap.height),a=bitmap.width*r,b=bitmap.height*r;
    ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,(w-a)/2,(h-b)/2,a,b);bitmap.close();
    const jpeg=await jpegTarget(canvas,+flds.kb.value*1024,flds.exact.value==='yes');if(stamp!==f.runId)return;
    const preview=await createImageBitmap(jpeg);if(stamp!==f.runId){preview.close();return;}ctx.drawImage(preview,0,0);preview.close();
    $('.photo-preview span',f).hidden=true;canvas.hidden=false;dl.hidden=false;f.output=jpeg;
    showMsg(f,`${w} × ${h} px · ${num(jpeg.size/1024)} KB`,'good');
  }catch(err){if(stamp===f.runId)showMsg(f,err.message||'Unable to read image. Try another file.');}
}
function photoChange(f,k){const v=f.elements;
  if(k==='preset'&&v.preset.value!=='custom'){const sign=v.preset.value==='sign';v.w.value=sign?140:200;v.h.value=sign?60:230;v.fit.value=sign?'contain':'cover';v.kb.value=sign?20:30;}
  if(['w','h'].includes(k))v.preset.value='custom';resizePhoto(f);
}
