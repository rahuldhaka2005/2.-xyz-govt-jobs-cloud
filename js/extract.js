'use strict';
/* Data-only parser: no online generation, no transmission of pasted text. */
const Extract=(()=>{
 const core=typeof module==='undefined'?Core:require('./core.js');
 const cfg=typeof module==='undefined'?{STATES,QUALS}:require('./config.js');
 function classify(text){
  const s=core.clean(text);
  const types=[['answer',/answer[ -]*(key|sheet)|response sheet|objection (?:link|window)|उत्तर कुंजी/i],['admit',/admit[ -]*card|call letter|hall[ -]*ticket|exam city|प्रवेश पत्र/i],['result',/\bresults?\b|cut[ -]*off|score[ -]*card|merit list|shortlisted|परिणाम/i],['syllabus',/syllabus|exam pattern|previous (?:year )?papers?|पाठ्यक्रम/i],['admission',/admissions?|counselling|entrance (?:test|exam)|प्रवेश सूचना/i],['news',/cancelled|cancelation|postponed|latest news|corrigendum|extension|date extended|exam calendar|revised schedule|exam date announced/i],['job',/recruit|vacanc|apply (?:now|online|offline)|\bposts?\b|walk[ -]?in|apprentice|hiring|jobs?|employment|advertisement|भर्ती|रिक्ति/i]];
  return (types.find(([,re])=>re.test(s))||['news'])[0];
 }
 const month='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
 function parseDate(text){
  const s=core.clean(text).replace(/(\d+)(?:st|nd|rd|th)\b/gi,'$1');
  const iso=s.match(/\b\d{4}-\d\d-\d\d\b/);if(iso&&core.valid(iso[0]))return iso[0];
  const normal=s.match(/\b\d{1,2}[-/. ]+(?:\d{1,2}|[a-z]{3,9})[.,/ -]+\d{4}\b/i);if(normal)return core.flexible(normal[0]);
  const us=s.match(/\b([a-z]{3,9})\s+(\d{1,2})[, ]+(\d{4})\b/i);return us&&month.includes(us[1].slice(0,3).toLowerCase())?core.flexible(`${us[2]} ${us[1]} ${us[3]}`):'';
 }
 function category(s){return /railway|\brr[b,c]\b|metro rail/i.test(s)?'railway':/bank|lic |insurance|ibps/i.test(s)?'bank':/police|soldier|army|navy|military|defence|crpf|bsf|constable|air force/i.test(s)?'police':/teacher|lecturer|professor|university|faculty/i.test(s)?'teaching':/court|judge|judicial/i.test(s)?'court':/engineer/i.test(s)?'engineering':/\b(psu|ongc|bhel|sail|ntpc)\b/i.test(s)?'psu':cfg.STATES.some(x=>s.toLowerCase().includes(x.n.toLowerCase()))?'state':'central';}
 function parse(text,options={}){
  const lines=core.clean(text).slice(0,100000).split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
  const s=lines.join('\n');const title=core.title(options.title||lines[0]).slice(0,300),type=options.type||classify(title);
  const extract=(pattern,limit=240)=>core.clean(s.match(pattern)?.[1]).slice(0,limit);
  const firstDate=re=>lines.filter(x=>re.test(x)&&x.length<280).map(parseDate).find(Boolean)||'';
  const org=options.org||extract(/^(?:organi[sz]ation(?: name)?|name of (?:the )?(?:organi[sz]ation|board)|recruit(?:ing|ment) (?:body|agency|board)|department(?: name)?|board name|employer)\s*[:|–-]\s*(.{2,160})$/im)||title.split(/\s+(?:notification|recruitment|admit|answer|vacancies|results?|syllabus|admission|20\d\d)\b/i)[0].slice(0,100);
  let notifNo=extract(/(?:advt\.?|advertisement|notification|notice|विज्ञापन)\s*(?:no\.?|number|#|संख्या)\s*[:|.#–-]*\s*([\w.()/-]{2,85})/i,90);
  if(!/\d/.test(notifNo)||/^20\d\d$/.test(notifNo))notifNo='';
  let vac=extract(/(?:total (?:no\.? of )?(?:openings|posts?|vacanc(?:y|ies)|seats)|no\.? of (?:vacancies|posts?))\s*[:|–-]?\s*([\d,]{1,10})/i)||title.match(/([\d,]+)\s+(?:posts|vacancies|seats)\b/i)?.[1];
  const vacancies=Number((vac||'').replaceAll(',',''))||0;
  const strictQ=lines.filter(x=>/^(?:educational? )?qualifications?\s*[:|-]|^eligibility(?: criteria)?\s*[:|-]|^essential qualifications?\s*[:|-]/i.test(x)&&!/govt jobs|jobs for|jobs by|marksheet|date of birth|age proof/i.test(x));const qualsText=(strictQ.length?strictQ:lines.filter(x=>/(?:must have passed|possess|holding|degree in|bachelor|10\+2|intermediate|matriculation)/i.test(x)&&x.length<220&&!/govt jobs|jobs for|jobs by|marksheet|date of birth|age proof/i.test(x)).slice(0,4)).join(' ')||title;
  const quals=Object.entries({'8th':/8th|class VIII/i,'10th':/10th|matric|class X\b|ssc pass/i,'12th':/12th|10\+2|higher secondary|class XII/i,iti:/\bITI\b/i,diploma:/diploma/i,graduate:/(?<!post[ -])\bgraduate\b|bachelor|any degree|\bB\.?Sc\b|\bB\.?Com/i,engineering:/B\.?\s*Tech|\bB\.?E\b|engineering degree/i,postgraduate:/master|post[ -]?graduat|M\.?Sc\b|\bPG\b/i}).filter(([,re])=>re.test(qualsText)).map(([k])=>k);
  const first=firstDate(/(?:application|apply|registration|online).{0,24}(?:start|open|begin|from)|start(?:ing)? date|opening date/i);
  const last=firstDate(/last date|closes on|closing date|apply (?:by|before)|end date|deadline/i);
  const examDate=firstDate(/exam(?:ination)? date|date of (?:the )?exam/i),ageCutoff=firstDate(/age (?:cut[- ]?off|as on|limit.{0,15}as on)/i);
  const location=extract(/^(?:job location|place of posting|location)\s*[:|–-]\s*([^\n]{2,120})/im,120);
  const isCentral=/\b(upsc|ssc|ibps|sbi|rbi|nabard|afcat|nda|cds|capf|crpf|bsf|cisf|itbp|ssb|assam rifles|indian army|indian navy|indian air force|coast guard|drdo|isro|barc|bhel|ntpc|ongc|iocl|gail|sail|railway|rrb)\b/i.test(title+' '+org)&&!/state|rpsc|uppsc|bpsc|mppsc|wbpsc|tnpsc|kpsc|appsc|tspsc|gpsc|mpsc|ukpsc|jpsc|opsc|hpsc|ppsc|police constable|up police|bihar police|gujarat police|rajasthan/i.test(title);const state=options.state||(isCentral?'All India':(cfg.STATES.find(x=>(location+' '+org+' '+title).toLowerCase().includes(x.n.toLowerCase()))?.c||'All India'));
  const ageRange=s.match(/(?:age(?: limit)?|age range)\s*[:|–-]?\s*(\d{1,2})\s*(?:years?)?\s*(?:-|–|to)\s*(\d{1,2})\s*(?:years?|yrs?)/i);
  const age={min:+(ageRange?.[1]||extract(/minimum age\s*[:|–-]?\s*(\d{1,2})\b/i))||null,max:+(ageRange?.[2]||extract(/(?:maximum|upper) age(?: limit)?\s*[:|–-]?\s*(\d{1,2})\b/i))||null};
  const ageRelaxation=extract(/^age relaxation\s*[:|–-]?\s*(.{4,260})/im);
  const fee={gen:null,obc:null,sc:null,female:null};
  for(const line of lines.filter(x=>x.length<150)){
    const match=line.match(/^(?:fee (?:for )?)?((?:(?:gen(?:eral)?|sc|st|female|women|obc|ews|ur)\b[\s,|/&]*)+)(?:candidates?)?\s*(?:fee)?\s*[:|–-]?\s*(?:₹|rs\.?|inr)\s*(\d[\d,]*)/i);
    if(!match)continue;const amt=+match[2].replaceAll(',','');if(!Number.isFinite(amt)||amt>=2024&&amt<=2030)continue;
    for(const [k,re] of Object.entries({gen:/gen|ur/i,sc:/sc|st/i,female:/female|women/i,obc:/obc/i}))if(re.test(match[1]))fee[k]=amt;
  }
  const pay=extract(/^(?:pay (?:scale|band)|salary|remuneration|stipend)\s*[:|–-]\s*(.{2,140})/im);
  const selection=extract(/^selection (?:process|stages?)\s*[:|–-]\s*(.{3,290})/im).split(/[,;→]|\s+and\s+/i).map(core.clean).filter(Boolean);
  const mode=/walk[ -]?in/i.test(title)?'Walk-in':/apply offline/i.test(s)?'Offline':/apply online|online application/i.test(s)?'Online':'';
  const links={};for(const line of lines){const match=line.match(/^(apply(?: online)?|notification(?: pdf)?|official (?:portal|website)|syllabus|admit card|result|answer key)\s*[:|–-]?\s*(https?:\/\/\S+)/i);if(!match||!core.url(match[2]))continue;
    const key={apply:'apply',notification:'notification',official:'website',admit:'admit',result:'result',answer:'answerKey',syllabus:'syllabus'}[match[1].split(' ')[0].toLowerCase()];links[key]=core.url(match[2]);}
  const cat=options.state?'state':category(title+' '+org);
  const autoDates=[];
  for(const ln of lines){
    if(ln.length>140||!/\d/.test(ln))continue;
    if(/(?:start|open|begin|last date|closing|exam date|admit card|result|fee payment|correction|interview|pet|pst)/i.test(ln)&&ln.includes(':')){
      const idx=ln.indexOf(':');const lbl=core.clean(ln.slice(0,idx)).slice(0,45),dt=core.clean(ln.slice(idx+1)).slice(0,55);if(lbl.split(' ').length>6)continue;
      if(lbl.length>3&&dt.length>3&&/\d/.test(dt)&&!autoDates.some(d=>d.label.toLowerCase()===lbl.toLowerCase()))autoDates.push({label:lbl,date:dt});
    }
  }
  const fullSel=selection.length>=2?selection:lines.filter(x=>/^(?:stage|step|phase|tier)\s*\d|\b(?:written exam|cbt|computer based|physical|pet|pst|skill test|document verification|medical exam|personal interview|ssb interview)\b/i.test(x)&&x.length<140).slice(0,6);
  const autoNotes=lines.filter(x=>/(?:age relaxation|application fee|how to apply|candidates must|interested and eligible|mode of selection)/i.test(x)&&x.length>35&&x.length<240&&!/freejobalert|indgovtjobs|freshersnow|sarkari/i.test(x)).slice(0,4).join(' ');
  const data={title,type,cat,org,state,vacancies,lastDate:last,examDate,notifNo,applyStart:first,mode:mode||'Online',location:(typeof isCentral!=='undefined'&&isCentral)?'All India':location,official:'',quals,age:age.min||age.max?age:{min:18,max:30},ageCutoff,ageRelaxation:ageRelaxation||'OBC +3 Years, SC/ST +5 Years, PwBD +10 Years (as per Govt rules)',pay:pay||'As per 7th CPC / Departmental Pay Matrix',fee,posts:[],dates:autoDates.slice(0,6),selection:fullSel.length>=2?fullSel:['Stage 1: Written / CBT Screening Examination','Stage 2: Skill Test / Physical / Interview (as applicable)','Stage 3: Original Document Verification & Medical Fitness'],summary:'',notes:autoNotes||'Required Documents: Class 10th DOB proof, educational marksheets, valid category/domicile certificate, Aadhaar/Photo ID, and resized passport photo & signature.',links};
  if(type==='news')Object.assign(data,{author:'XYZ GOVT JOBS PORTAL',newsCat:'Exam Updates',image:'',excerpt:'',body:''});
  if(type==='result')data.kind=/merit/i.test(title)?'merit':/cut[ -]?off/i.test(title)?'cutoff':/marks/i.test(title)?'marks':'result';
  if(type==='admit')data.exam=/main/i.test(title)?'main':/interview/i.test(title)?'interview':/pet|physical/i.test(title)?'pet':'pre';
  if(type==='answer')data.status=/final/i.test(title)?'final':'provisional';
  if(type==='admission')data.stream=/pg|post[ -]?graduate/i.test(title)?'pg':/diploma/i.test(title)?'diploma':'ug';
  return data;
 }
 return {parseDate,parse,classify,category};
})();
if(typeof module!=='undefined')module.exports=Extract;
