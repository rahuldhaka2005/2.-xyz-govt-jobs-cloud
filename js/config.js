/* Single public configuration for browsers, the CMD importer and the server.
   Authorization is enforced in Postgres, not by hiding this public key. */
'use strict';
const RS_CLOUD = Object.freeze({
  url: 'https://kypmbldaskxpvwfuswin.supabase.co',
  anonKey: 'sb_publishable_haxTjMlucgjuhBuzxZldlA_BjVHidaT'
});
if (typeof window !== 'undefined') window.RS_CLOUD = RS_CLOUD;
const BRAND = 'XYZ GOVT JOBS PORTAL';
const STATES = [
 {c:'UP',n:'Uttar Pradesh'},{c:'BR',n:'Bihar'},{c:'MP',n:'Madhya Pradesh'},{c:'RJ',n:'Rajasthan'},
 {c:'MH',n:'Maharashtra'},{c:'HR',n:'Haryana'},{c:'PB',n:'Punjab'},{c:'UK',n:'Uttarakhand'},
 {c:'HP',n:'Himachal Pradesh'},{c:'JH',n:'Jharkhand'},{c:'WB',n:'West Bengal'},{c:'OD',n:'Odisha'},
 {c:'CG',n:'Chhattisgarh'},{c:'GJ',n:'Gujarat'},{c:'KA',n:'Karnataka'},{c:'KL',n:'Kerala'},
 {c:'TN',n:'Tamil Nadu'},{c:'AP',n:'Andhra Pradesh'},{c:'TG',n:'Telangana'},{c:'AS',n:'Assam'},
 {c:'JK',n:'Jammu & Kashmir'},{c:'TR',n:'Tripura'},{c:'ML',n:'Meghalaya'},{c:'MN',n:'Manipur'},
 {c:'NL',n:'Nagaland'},{c:'AR',n:'Arunachal Pradesh'},{c:'MZ',n:'Mizoram'},{c:'SK',n:'Sikkim'},
 {c:'GA',n:'Goa'},{c:'DL',n:'Delhi'},{c:'CH',n:'Chandigarh'},{c:'PY',n:'Puducherry'},
 {c:'AN',n:'Andaman & Nicobar Islands'},{c:'DH',n:'Dadra & Nagar Haveli and Daman & Diu'},
 {c:'LA',n:'Ladakh'},{c:'LD',n:'Lakshadweep'}
];
const CATS = {central:'All India / Central',state:'State Govt',bank:'Bank',railway:'Railway',police:'Police / Defence',teaching:'Teaching',engineering:'Engineering',psu:'PSU',court:'Court',female:'Female'};
const QUALS = [
 {k:'8th',n:'8th Pass'},{k:'10th',n:'10th Pass'},{k:'12th',n:'12th Pass'},{k:'iti',n:'ITI'},{k:'diploma',n:'Diploma'},
 {k:'graduate',n:'Graduate'},{k:'engineering',n:'B.Tech / Engineering'},{k:'postgraduate',n:'Post Graduate'}
];
const TYPE_LABELS = {job:'Job Notification',result:'Result',admit:'Admit Card',answer:'Answer Key',syllabus:'Syllabus',admission:'Admission',news:'News'};
const KINDS = {
  result:['kind',{result:'Govt Job Result',marks:'Written Marks',cutoff:'Cut-off Marks',interview:'Interview Result',merit:'Merit List'}],
  admit:['exam',{pre:'Pre / Prelims',main:'Mains',interview:'Interview Call Letter',pet:'PET / Physical Test'}],
  answer:['status',{provisional:'Provisional Key',final:'Final Key'}],
  admission:['stream',{ug:'UG Courses',pg:'PG Courses',diploma:'Diploma / ITI'}]
};
const NEWS_CATS = ['Exam Updates','Result News','Admission News','Policy / Govt Scheme','Study Tips','Other'];
const LINK_LABELS = {apply:'Apply Online',notification:'Official Notification PDF',website:'Official Portal',syllabus:'Syllabus',admit:'Download Admit Card',answerKey:'View Answer Key',result:'Check Result'};
const SOCIALS = {telegram:'Telegram',instagram:'Instagram',facebook:'Facebook',x:'X / Twitter',whatsapp:'WhatsApp'};
const SECTIONS = {
 job:['Latest Jobs','jobs','briefcase-business','indigo'],admit:['Admit Card','admit-cards','id-card','cyan'],result:['Results','results','trophy','green'],
 answer:['Answer Key','answer-keys','key-round','amber'],syllabus:['Syllabus','syllabus','book-open','purple'],admission:['Admissions','admissions','graduation-cap','pink'],news:['News','news','newspaper','cyan']
};
const CAT_ICONS={central:['landmark','indigo'],state:['map-pin','cyan'],bank:['vault','green'],railway:['train-front','amber'],police:['shield-check','blue'],teaching:['graduation-cap','purple'],engineering:['cpu','cyan'],psu:['wrench','orange'],court:['gavel','purple'],female:['venus','pink'],health:['heart-pulse','green']};
const STAGES = ['Bookmarked','Form Filled','Admit Card Out','Exam Done'];
if (typeof module !== 'undefined') module.exports = { RS_CLOUD,BRAND,STATES,QUALS,CATS,TYPE_LABELS,KINDS,NEWS_CATS,LINK_LABELS,SOCIALS,SECTIONS };
